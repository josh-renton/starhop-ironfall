import {radar} from './radar.js'
import {createParty} from './online/party.js'
import {Vector3} from 'three'
import {Screen} from './renderer.js'
import {Game,CAPACITY} from './game.js'
import {arenas,deployment,bossWave,BOSS} from './survival.js'
import {blocked} from './solids.js'
import {spawnPoint,OUT_HOLD} from './rules.js'
import {courses,platformCount,courseNumber,newSeed} from './levels.js'
import {portraits,streets} from './portraits.js'
import {createAudio} from './sound.js'
import {WEAPONS,SHIELD} from './arsenal.js'

const $=id=>document.getElementById(id)
const num=n=>String(n).padStart(2,'0')
const clock=sec=>num(Math.floor(sec/60))+':'+num(Math.floor(sec%60))
const label=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
const canvas=$('world'),sound=createAudio()
const mobile=matchMedia('(pointer:coarse), (hover:none) and (max-width:1100px)')
const prefs={last:0,muted:false,sensitivity:1,music:.8,effects:1,results:[],bossTimes:[]}
try{Object.assign(prefs,JSON.parse(localStorage.getItem('starhop-1')||'{}'))}catch{}
function save(){try{localStorage.setItem('starhop-1',JSON.stringify(prefs))}catch{}}
sound.setMuted(prefs.muted);sound.setVolume(prefs)
let game,view,party,modal='',locked=false,noticeUntil=0,pointUntil=0,finishAt=0,overAt=0,drawPaused=true
let drag=null,stickId=null,finger=null,grabFailed=false
// Touches on the open screen: a quick tap that barely moves is a shot.
const taps=new Map()
let rushMode=false
// Zombies records: the best wave reached on each map, solo and as a team.
let oldBest=0,beaten=false
// The solo campaign run: each course gets a fresh map, and clearing one raises
// the threat tier and carries the loadout to the next.
let run={seed:0,tier:0,carry:null}
function feedback(type,text,duration){
  if(type==='notice'){noticeUntil=game.time+duration;label('notice',text)}
  if(type==='points'){pointUntil=game.time+.78;label('points',text)}
  if(type==='over'){
    if(party?.racing){unlockMouse();return}
    // Let the last life lost sink in before the results card.
    overAt=game.time+OUT_HOLD;return
  }
  if(type==='finish'){
    if(party?.racing){party.finish();unlockMouse();return}
    finishAt=game.time+.86
    if(game.bossOnly){
      prefs.bossTimes[game.index]=Math.min(prefs.bossTimes[game.index]??Infinity,game.elapsed)
      save();unlockMouse();return
    }
    const g=game,r=prefs.results[g.index]||{}
    prefs.results[g.index]={
      best:Math.min(r.best??Infinity,g.elapsed),score:Math.max(r.score||0,g.score),
      gems:Math.max(r.gems||0,g.gems)
    }
    prefs.last=Math.min(courses.length-1,g.index+1);save()
    unlockMouse()
  }
}
function unlockMouse(){
  if(document.pointerLockElement)document.exitPointerLock?.()
}
function release(){
  game.release();drag=null;finger=null;stickId=null
  $('stick').firstElementChild.style.transform=''
}
function grab(){
  if(!mobile.matches&&!document.pointerLockElement) {
    if(!canvas.requestPointerLock){grabFailed=true;return}
    try{canvas.requestPointerLock()?.catch(()=>grabFailed=true)}catch{grabFailed=true}
  }
}
function play(capture=true){
  if(game.won||game.out)return
  if(modal)closeMenu()
  game.active=true
  document.body.classList.add('playing');$('intro').hidden=true
  sound.unlock();sound.setPaused(false)
  if(capture)grab()
}
function load(index,autostart=false,bossOnly=false,mode='solo',players=1,side=1,next=null){
  if(mode==='solo')run=next??(bossOnly?{seed:0,tier:0,carry:null}:{seed:newSeed(),tier:0,carry:null})
  else run=next??{seed:0,tier:0,carry:null}
  release();game.load(index,bossOnly,mode,players,side,run);noticeUntil=pointUntil=finishAt=overAt=0
  oldBest=game.zombies?records(!!party?.racing)[game.course.map]||0:0;beaten=false
  label('location',game.course.map?arenas[game.course.map].name:game.battle?'The Crucible':bossOnly?'Boss Rush':courses[index].name)
  label('level',game.zombies?'WAVE 1':game.battle?'FFA':courseNumber(index)+(game.tier?'  ·  THREAT '+(game.tier+1):''))
  $('hud').classList.toggle('battle',game.battle)
  $('radar').hidden=!game.course.operation&&!game.zombies
  $('hud').classList.toggle('mapped',!$('radar').hidden);$('hud').classList.toggle('yard',game.zombies)
  $('track').hidden=bossOnly||game.battle||game.zombies
  $('score').hidden=bossOnly||game.battle
  $('loot').hidden=bossOnly||game.battle||game.zombies
  $('track').querySelectorAll('span').forEach(s=>s.remove())
  for(const p of game.course.platforms)if(p.check){
    const mark=document.createElement('span')
    mark.style.left=100*(p.z/game.course.goal.z)+'%'
    $('track').insertBefore(mark,$('marker'))
  }
  $('intro').hidden=false
  if(mobile.matches)$('play').lastChild.textContent='Tap to play'
  document.body.classList.remove('playing')
  if(!bossOnly&&mode==='solo'&&!party?.opened){prefs.last=index;save()}
  closeMenu()
  if(autostart)play()
}
function show(kind,markup){
  release();modal=kind
  if(!game.won)sound.setPaused(true)
  unlockMouse()
  $('card').dataset.menu=kind
  $('card').innerHTML=markup;$('card').scrollTop=0
  $('overlay').hidden=false;$('hud').hidden=true;drawPaused=true
  $('card').querySelector('button')?.focus({preventScroll:true,focusVisible:false})
}
function closeMenu(){
  modal='';$('overlay').hidden=true;$('hud').hidden=false;document.activeElement?.blur()
  sound.setPaused(false)
}
function records(team){
  const key=team?'teamWaves':'waves'
  return prefs[key]??={}
}
// Save a new best wave the moment it is reached, and say so once per run.
function record(g){
  if(!g.zombies||!g.net&&!g.active)return
  const best=records(!!g.net),map=g.course.map,wave=g.course.horde.wave
  if(wave<=(best[map]||0))return
  best[map]=wave;save()
  if(oldBest&&!beaten){
    beaten=true
    feedback('notice','Wave '+wave+(bossWave(wave)?'  ·  Boss wave':'')+'  ·  New record!',2.4)
  }
}
function pickSurvival(){
  show('zombies',`<small>Survival &nbsp; / &nbsp; Solo</small>
    <h1 id="heading">Zombies</h1>
    <p>Survive endless waves on foot. Three lives. Each kill returns three rifle rounds. Health, weapons and ammo come in airdrops for clean, fast waves. Every fifth wave brings a boss. Aim for heads. After you lose a life, the horde gives you four seconds to get your bearings.</p>
    <div class="sectors">${arenas.slice(1).map((a,i)=>`<button data-act="survive" data-map="${i+1}">
      <small>0${i+1} · Best wave ${prefs.waves?.[i+1]||'—'}</small>
      <strong>${a.name}</strong><span>${a.detail}</span></button>`).join('')}</div>
    <p>For team survival, choose Zombies in Multiplayer.</p>
    <button class="back" data-act="back">‹ Back</button>`)
}
function gameOver(){
  if(game.zombies){
    const map=game.course.map
    const best=records(false);best[map]=Math.max(best[map]||0,game.wave);save()
    show('over',`<small>${arenas[map].name} · ${clock(game.elapsed)}</small>
      <h1 id="heading">Overrun</h1>
      <div class="result"><div>${game.wave}<small>Wave</small></div><div>${game.course.horde.kills}<small>Kills</small></div><div>${best[map]}<small>Best wave</small></div></div>
      ${beaten?'<p>New record on '+arenas[map].name+'!</p>':''}
      <button class="gold" data-act="restart">Try again</button>
      <div class="row"><button class="secondary" data-act="zombies">Change map</button><button class="secondary" data-act="menu">Main menu</button></div>`)
    return
  }
  show('over',`<small>${courses[game.index].name} · ${clock(game.elapsed)}</small>
    <h1 id="heading">Game over</h1>
    <div class="result"><div>${game.score}<small>Points</small></div><div>${game.pops}<small>Kills</small></div><div>0<small>Lives left</small></div></div>
    <p>All three lives spent. Redeploy from the ${game.bossOnly?'start of the fight':'drop zone'}.</p>
    <button class="gold" data-act="restart">Try again</button>
    <div class="row"><button class="secondary" data-act="courses">Choose a course</button><button class="secondary" data-act="menu">Main menu</button></div>`)
}
function pause(){
  if(modal||game.won||game.out||party?.inLobby)return
  if(party?.racing){
    show('paused',party.pauseMenu(settings()))
    return
  }
  show('paused',`
    <small>Ironfall &nbsp; / &nbsp; ${game.zombies?arenas[game.course.map].name:courses[game.index].name}</small>
    <h1 id="heading">Paused</h1>
    <p>${game.zombies?'Wave '+game.wave+' · '+game.pops+' kills':game.course.operation?'Clear both checkpoints and eliminate '+game.boss.spec.name+'.':game.bossOnly?'Win the fight on three hearts.':'Beat '+game.boss.spec.name+' to open the finish gate.'} ${game.boss.spec?.tip||''}</p>
    <button class="gold" data-act="resume">Resume</button>
    <div class="row"><button class="secondary" data-act="restart">Restart</button><button class="secondary" data-act="${game.zombies?'zombies':'courses'}">${game.zombies?'Maps':'Courses'}</button><button class="secondary" data-act="help">Controls</button></div>
    ${settings()}
    <button class="back" data-act="menu">‹ Main menu</button>`)
}
// Music, effects and look speed each have a slider; M or the button mutes everything.
function settings(){
  const slider=(name,key,min,max,step)=>`<label>${name}<input type="range" data-pref="${key}" min="${min}" max="${max}" step="${step}" value="${prefs[key]}" aria-label="${name}"></label>`
  return `<div class="settings">${slider('Music','music',0,1,.05)}${slider('Effects','effects',0,1,.05)}
    ${slider('Look speed','sensitivity',.3,2.3,.1)}<button data-act="sound" aria-pressed="${prefs.muted}">${prefs.muted?'Sound muted':'Mute all'}</button></div>`
}
function help(){
  const bindings=mobile.matches?[['Stick','Move'],['Swipe','Look'],['Arrows','Jump twice'],['Trigger','Hold to fire'],['Sight','Toggle aim'],['R','Reload'],['⇄','Switch weapon']]:
    [['WASD','Move'],['Mouse','Look'],['Space','Jump twice'],['W twice','Sprint (or Shift)'],['Left click','Fire'],['Right click','Aim'],['R','Reload'],['1–4','Weapons'],['Wheel','Next weapon'],['Q','Last weapon'],['Esc','Pause'],['F','Fire'],['C','Aim'],['M','Sound'],['X','Face forward']]
  show('help',`<small>Ironfall &nbsp; / &nbsp; Field manual</small><h1 id="heading">Controls</h1>
    <div class="ctrl">${bindings.map(([k,v])=>'<span><kbd>'+k+'</kbd>'+v+'</span>').join('')}</div>
    ${mobile.matches?'':'<p>If your pointer stays free, drag to look or use the arrow keys.</p>'}
    <p>Three hearts per life. Falling or losing all your hearts costs a life. Each course starts with three lives.</p>
    ${game.course.operation?'<p>Follow the gold marker to each officer. Head to the gate once the officer falls. In Co-op, hold separate pads together and take turns shooting shield nodes. Each elimination returns three rifle rounds.</p>':game.flat?'<p>Jump onto cover or sprint around it. Look for weapons and armor on the marked pads.</p>':`<p>${game.battle?'In the Crucible, use the cover and spring islands to flank your rivals. Up to four fight at once; the last soldier standing wins.':'Kill each keeper marked with a gold key to unlock its checkpoint.'}</p>
    ${game.coop?'<p>Stand on both pads together. Shoot your partner to heal one heart every five seconds. Take turns breaking shield crystals. Everyone must reach extraction.</p>':''}
    <p>Jump again in midair for extra distance. Red springs launch you automatically. The teal gate restores your hearts and saves your place for this run.</p>
    <p>Hold fire to keep shooting. Shoot down enemy projectiles before they hit you. Hit a supply crate for three scrap and a heart. Chain three kills for six seconds of Adrenaline: an instant reload, rapid fire and quicker reloads.</p>
    <p>Grab gear on the course. An Armor Plate blocks ${SHIELD} hits. The Breacher hits hard up close. The Arc Lance pierces bunkers and shades. The Rocket Launcher deals splash damage. Fire one at your feet to rocket-jump. Losing a life drops your gear, but the pickups return.</p>
    <p>Hit targets to lift barriers. Cross timed traps on green and keep moving across orange tiles. Bosses have three phases. Shoot the blue crystals to break their shield.</p>`}
    <button class="gold" data-act="back">Back</button>`)
}
const tones=['#0a9663','#e04531','#7a40c7','#047ebb','#b65516','#008994','#b9223d','#922dbb','#423496','#aa5124','#5788a2','#763778']
const cleared=()=>prefs.results.filter(Boolean).length
const crystals=()=>prefs.results.reduce((n,r)=>n+(r?.gems||0),0)
function choose(bosses=game.bossOnly){
  rushMode=bosses
  const levels=courses.map((c,i)=>({c,i}))
  // Put the three ground routes together at the top of the course picker.
  const selection=bosses?levels.slice(0,platformCount):[...levels.slice(platformCount),...levels.slice(0,platformCount)]
  const tally=bosses?prefs.bossTimes.filter(Boolean).length+' / '+platformCount+' defeated':
    cleared()+' / '+courses.length+' cleared   ·   '+crystals()+' / '+courses.length*3+' crystals'
  show('courses',`
    <div class="selectHead"><button class="back" data-act="back">‹ Back</button>
      <h1 id="heading">${bosses?'Boss Rush':'Choose a course'}</h1><span>${tally}</span></div>
    <div class="modeSwitch"><button data-act="routes" aria-pressed="${!bosses}">Full courses</button><button data-act="bosses" aria-pressed="${bosses}">Boss Rush</button></div>
    ${bosses?'<div class="rushRule">Pick any boss. Lose all three hearts and that fight starts over.</div>':''}
    <div class="coursesGrid">${selection.map(({c,i})=>{
      const r=prefs.results[i],time=bosses?prefs.bossTimes[i]:r?.best
      const record=time?(bosses?'Best '+clock(time)+'.'+num(Math.floor(time*100)%100):clock(time)+' · '+r.gems+'/3 crystals'):''
      return `<button class="courseBtn${c.operation?' groundMission':''}" data-act="level" data-level="${i}" style="--tone:${tones[i]}">
        <span class="badge">${courseNumber(i)}</span><span class="difficulty">${c.operation?'Ground · Jump optional':c.difficulty}</span>
        <strong>${bosses?c.boss.name:c.name}</strong>
        <span class="subtitle">${bosses?c.name:c.detail??c.boss.name}</span>
        <span class="best">${record}</span><img src="${streets[c.operation]??portraits[c.boss.kind]}" alt="">
      </button>`
    }).join('')}</div>`)
}
function result(){
  const {index,score,elapsed,coins,total,gems,pops}=game,final=index===(game.bossOnly?platformCount:courses.length)-1
  if(game.bossOnly){
    const fmt=t=>clock(t)+'.'+num(Math.floor(t*100)%100)
    show('clear',`<small>Boss Rush &nbsp; / &nbsp; ${courseNumber(index)}</small>
      <h1 id="heading">${game.boss.spec.name} defeated!</h1>
      <div class="result"><div>${fmt(elapsed)}<small>Time</small></div><div>${fmt(prefs.bossTimes[index])}<small>Best</small></div><div>${game.falls}<small>Falls</small></div></div>
      <button class="gold" data-act="${final?'courses':'next'}">${final?'Choose a boss':'Next up · '+courses[index+1].boss.name}</button>
      <div class="row"><button class="secondary" data-act="restart">Rematch</button><button class="secondary" data-act="routes">Full courses</button><button class="secondary" data-act="menu">Main menu</button></div>`)
    return
  }
  const values=[[clock(elapsed),'Time'],[coins+'/'+total,'Scrap'],[gems+'/3','Crystals'],[pops,'Kills']]
  show('clear',`<small>${courses[index].name} &nbsp; / &nbsp; ${score} points</small>
    <h1 id="heading">${final?'District secured!':'Sector clear!'}</h1>
    <div class="result">${values.map(([v,k])=>'<div>'+v+'<small>'+k+'</small></div>').join('')}</div>
    <p>${final?cleared()+' of '+courses.length+' courses cleared · '+crystals()+' of '+courses.length*3+' crystals':'Next up · '+courses[index+1].name+'  ·  Threat '+(game.tier+2)+'  ·  Loadout kept'}</p>
    <button class="gold" data-act="${final?'courses':'next'}">${final?'Choose a course':'Next course'}</button>
    <div class="row"><button class="secondary" data-act="restart">Play again</button>
      <button class="secondary" data-act="${final?'first':'courses'}">${final?'Back to start':'Courses'}</button><button class="secondary" data-act="menu">Main menu</button></div>`)
}
function back(){
  if(game.out){gameOver();return}
  if(!game.active&&!game.won&&(modal==='courses'||modal==='online'||modal==='zombies')){closeMenu();return}
  modal=''
  if(game.won)result()
  else pause()
}
// Back to the title screen. A solo campaign keeps its threat tier and loadout,
// so Play picks the run up at the start of the same course.
function mainMenu(){
  if(game.zombies)return load(prefs.last||0)
  if(game.won&&!game.bossOnly&&game.index<courses.length-1)
    load(game.index+1,false,false,'solo',1,1,{seed:newSeed(),tier:game.tier+1,carry:game.loadout()})
  else load(game.index,false,game.bossOnly,'solo',1,1,game.bossOnly?null:run)
}
function mute(){
  prefs.muted=!prefs.muted;sound.setMuted(prefs.muted);save()
}
$('card').addEventListener('input',ev=>{
  const key=ev.target.dataset.pref
  if(!Object.hasOwn(prefs,key))return
  prefs[key]=+ev.target.value;sound.setVolume(prefs);save()
})
$('card').addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return
  switch(b.dataset.act){
    case 'leave-room':party.leave();break
    case 'exit-room':party.exit();break
    case 'menu':mainMenu();break
    case 'end-race':party.returnToLobby();break
    case 'resume':play();break
    case 'zombies':pickSurvival();break
    case 'survive':load(arenas[b.dataset.map].theme,true,false,'zombies',1,1,{map:+b.dataset.map});break
    case 'restart':load(game.index,true,game.bossOnly,game.zombies?'zombies':'solo',1,1,game.bossOnly?null:run);break
    case 'courses':choose();break
    case 'routes':choose(false);break
    case 'bosses':choose(true);break
    case 'help':help();break
    case 'back':back();break
    case 'first':load(0);break
    case 'level':load(+b.dataset.level,true,rushMode);break
    case 'next':load(game.index+1,true,game.bossOnly,'solo',1,1,game.bossOnly?null:{seed:newSeed(),tier:game.tier+1,carry:game.loadout()});break
    case 'sound':mute();b.textContent=prefs.muted?'Sound muted':'Mute all';b.setAttribute('aria-pressed',prefs.muted);break
  }
})
function targetHint(g){
  if(g.battle||g.won||g.out)return ''
  const co=Math.cos(g.yaw),si=Math.sin(g.yaw),up=Math.tan(g.pitch-g.tilt)
  let best=.117,target=null
  for(const f of g.course.foes){
    if(f.dead||!f.name)continue
    const x=f.x-g.pos.x,z=f.z-g.pos.z,along=-si*x-co*z
    if(along<.3||along>31)continue
    const error=Math.hypot(x*co-z*si,f.y+f.r-g.pos.y-1.95-along*up)/(along+3)
    if(error<best&&(!g.flat||!blocked(g.course,{x:g.pos.x,y:g.pos.y+1.95,z:g.pos.z},{x:f.x,y:f.y+f.r,z:f.z}))){best=error;target=f}
  }
  if(!target)return ''
  return (target.keeper&&!target.soldier?'Keeper · ':'')+target.name+'   '+target.hp+'/'+target.max+'   ·   '+(target.closed?'Shielded':target.tip)
}
const slots=WEAPONS.map((w,i)=>{
  const el=document.createElement('div')
  el.className='slot';el.style.setProperty('--tone',w.css)
  el.innerHTML='<kbd>'+(i+1)+'</kbd><span class="nm"></span><b></b>'
  el.querySelector('.nm').textContent=w.short
  $('arsenal').append(el)
  return el
})
function arsenal(g){
  const w=WEAPONS[g.weapon]
  slots.forEach((el,i)=>{
    const id=WEAPONS[i].id,owned=g.owned(i)
    el.classList.toggle('owned',owned);el.classList.toggle('on',i===g.weapon)
    const count=i?String(g.stock[id]):String(g.ammo+g.reserve)
    if(el.lastChild.textContent!==count)el.lastChild.textContent=count
  })
  $('ammo').dataset.weapon=w.id
  $('reticle').className=g.weapon?w.id:''
  for(let i=0;i<SHIELD;i++)$('guards').children[i].classList.toggle('empty',i>=g.shield)
  $('guards').hidden=!g.shield&&!g.shieldFlash
  $('guards').classList.toggle('flash',g.shieldFlash>.6)
  $('shieldGlow').style.opacity=g.shield?Math.min(1,.42+g.shieldFlash):g.shieldFlash*.8
}
const drawRadar=radar($('plan'),$('objective'))
function hud(g){
  if(g.course.operation||g.zombies)drawRadar(g)
  const {time,course,shot,aim,boss,won}=g
  for(let i=0;i<3;i++)$('hp').children[i].classList.toggle('empty',i>=g.heart)
  label('stocks',g.lives===1?'1 LIFE':g.lives+' LIVES')
  $('stocks').classList.toggle('last',g.lives===1)
  label('threat',targetHint(g))
  label('coins',num(g.coins));label('gems',String(g.gems));label('timer',clock(g.elapsed))
  if(g.zombies){
    const h=course.horde
    record(g)
    label('level','WAVE '+h.wave+(h.wave>oldBest&&oldBest?'  ·  NEW BEST':oldBest?'  ·  BEST '+oldBest:''))
    const left=h.left+course.foes.filter(f=>!f.dead).length
    label('location',h.rest?'Next wave in '+Math.ceil(h.wait)+'s':left+' left · '+h.kills+' kills')
    label('score',arenas[course.map].name)
  }else label('score',String(g.score).padStart(6,'0'))
  arsenal(g)
  const special=g.weapon?WEAPONS[g.weapon]:null,left=special?g.stock[special.id]:g.ammo
  label('rounds',num(left));label('reserve',special?String(special.max):g.ammo||g.reserve?String(g.reserve):'MELEE')
  const perc=Math.min(100,Math.max(0,g.pos.z/course.goal.z*100))+'%'
  $('progress').style.width=perc;$('marker').style.left=perc
  $('charge').style.width=100*(special?left/special.max:g.reload?1-g.reload:g.ammo/CAPACITY)+'%'
  $('ammo').classList.toggle('loading',!special&&!!g.reload);$('ammo').classList.toggle('low',special?left<=1:g.ammo<=5||g.reserve<CAPACITY)
  $('rush').hidden=g.rush<=0||won
  if(g.rush>0)label('rush','ADRENALINE  '+Math.ceil(g.rush)+'s')
  // The death screen: what got you, lives left and a countdown back in. The last
  // life lost holds for a moment before the results or spectating.
  const dead=!won&&!party?.watching&&!party?.ended&&(g.delay>0&&!g.out||g.out&&g.time-(g.downAt??-99)<OUT_HOLD)
  document.body.classList.toggle('down',dead)
  $('death').hidden=!dead
  if(dead){
    label('deathTitle',g.out?(g.battle?'Eliminated':'Out of lives'):g.downFall?'Off the edge':'You died')
    label('deathCause',g.downFall?'':g.cause||'')
    label('deathBack',g.out?(party?.racing&&(g.battle||g.zombies)?'Watching the others…':''):
      g.lives+(g.lives===1?' life left':' lives left')+'   ·   Back in '+Math.max(1,Math.ceil(g.delay)))
  }
  $('safe').hidden=!(g.safe>0)||won
  if(g.safe>0)label('safe','PROTECTED  '+Math.ceil(g.safe)+'s')
  // Stamina shows only while it is being used or coming back.
  $('stamina').style.opacity=g.stamina<.995&&!won&&!g.out?'1':'0'
  $('stamina').firstElementChild.style.transform='scaleX('+(g.stamina??1).toFixed(3)+')'
  $('stamina').classList.toggle('winded',!!g.winded)
  $('ammo').classList.toggle('charged',g.rush>0)
  $('touchAim').classList.toggle('selected',!!g.down.aim)
  $('damage').style.opacity=g.hurtFlash
  // Point each arrow at its attacker, relative to where you are facing now.
  const arrows=$('threats').children
  for(let i=0;i<arrows.length;i++){
    const t=g.threats?.[i],el=arrows[i]
    if(!t||g.out){if(el.style.opacity!=='0')el.style.opacity='0';continue}
    const sx=t.x-g.pos.x,sz=t.z-g.pos.z
    const ahead=-sx*Math.sin(g.yaw)-sz*Math.cos(g.yaw),right=sx*Math.cos(g.yaw)-sz*Math.sin(g.yaw)
    el.style.setProperty('--a',Math.atan2(right,ahead).toFixed(3)+'rad')
    el.style.opacity=Math.min(1,t.t*1.6).toFixed(2)
  }
  $('hit').style.opacity=Math.min(1,Math.max(g.hit*13,g.headHit*1.6));$('hit').classList.toggle('popped',!!g.popped)
  $('hit').classList.toggle('head',g.headHit>0)
  $('reticle').style.transform='scale('+(1+shot*.33-aim*.29+g.sprint*.14)+')'
  $('reticle').hidden=$('ammo').hidden=$('arsenal').hidden=won
  // The Abomination in Zombies uses the same boss bar.
  const brute=g.zombies&&course.foes.find(f=>f.type===BOSS&&!f.dead)
  $('boss').hidden=brute?false:boss.dead||boss.distance>24
  if(brute){
    label('bossName','Abomination');$('life').style.width=100*brute.hp/(brute.max||1)+'%'
    $('boss').classList.remove('shielded')
    label('bossHint',brute.charge>0?'Jump!':'Jump its ground slam')
  }else if(!$('boss').hidden){
    label('bossName',boss.spec.name+'  ·  Phase '+boss.stage)
    $('life').style.width=100*boss.hp/boss.max+'%'
    $('boss').classList.toggle('shielded',!!boss.mask)
    label('bossHint',boss.alert||(boss.mask?(g.coop?(g.net?.shieldTurn()?'Partner’s turn':'Shoot a blue crystal'):'Shoot the blue crystals'):''))
  }
  $('points').style.opacity=Math.min(1,Math.max(0,(pointUntil-time)*4))
  $('points').style.transform='translateY('+Math.max(-25,(pointUntil-time-.78)*29)+'px)'
  $('notice').hidden=time>noticeUntil||won
  let tip=''
  if(g.active&&!won&&!g.delay){
    if(!g.weapon&&g.reload)tip='Reloading…'
    else if(!g.weapon&&g.ammo<=5)tip='R   Reload'
    else if(g.swap>.05&&g.weapon)tip=WEAPONS[g.weapon].tip
    else if(g.iceTime>0)tip='Chilled • Movement slowed'
    else if(g.hazardHint)tip=g.hazardHint
    else if(boss.mask&&!$('boss').hidden&&boss.alert)tip=g.net?.shieldTurn()?'Partner’s turn':'Shoot the blue crystals'
    else if(!locked&&grabFailed&&!mobile.matches&&g.elapsed<3.5)tip='Drag or use arrow keys to look'
    else if(g.ground?.spring)tip='Step on the spring'
    else if(g.zombies){
      const near=course.foes.filter(f=>!f.dead).sort((a,b)=>Math.hypot(a.x-g.pos.x,a.z-g.pos.z)-Math.hypot(b.x-g.pos.x,b.z-g.pos.z))[0]
      if(near){
        const angle=Math.atan2(g.pos.x-near.x,g.pos.z-near.z)-g.yaw
        const bearing=Math.atan2(Math.sin(angle),Math.cos(angle))
        if(Math.abs(bearing)>.93)tip=bearing>0?'‹ Horde to your left':'Horde to your right ›'
      }
    }
    else if(g.battle||course.operation)tip=''
    else if(!g.bossOnly&&g.pos.z<course.goal.z-1)tip='Turn back to the gate'
    else if(Math.cos(g.yaw)<-.66&&(boss.dead||boss.distance>24))tip=mobile.matches?'Gate behind you':'X   Face forward'
    else if(!g.ground&&g.spare&&g.vel.y<-1&&g.pos.z>-19&&!g.post)tip=mobile.matches?'Jump again!':'Space   Jump again'
  }
  label('tip',tip)
}
function setupControls(){
  $('pause').onclick=pause
  $('play').onclick=()=>play()
  $('zombies').onclick=pickSurvival
  $('selectCourse').onclick=()=>choose(false)
  $('multiplayer').onclick=()=>{
    if(/^https?:$/.test(location.protocol))party.open()
    else show('online',`<small>Ironfall &nbsp; / &nbsp; Multiplayer</small><h1 id="heading">Squad up</h1>
      <p>Co-op, Race, Battle and Zombies for up to four run on the hosted Ironfall site, where you can create a room and share its code.</p>
      <p>This copy was opened as a file. To play on your own Wi-Fi instead, double-click Start Starhop Wi-Fi.command and open the address it shows.</p>
      <button class="gold" data-act="back">Back</button>`)
  }
  document.addEventListener('pointerlockerror',()=>{grabFailed=true})
  document.addEventListener('pointerlockchange',()=>{
    const prev=locked;locked=document.pointerLockElement===canvas
    if(locked){drag=null;grabFailed=false;if(modal||game.won)unlockMouse()}
    else if(prev&&!modal&&!game.won&&game.active)pause()
  })
  document.addEventListener('contextmenu',e=>e.preventDefault())
  document.addEventListener('mousemove',e=>{
    if(game.won||modal||!game.active||!locked)return
    // Ignore single-event jumps when the OS recentres the pointer across displays.
    if(Math.hypot(e.movementX,e.movementY)>750)return
    const mult=.00225*prefs.sensitivity*(1-.45*game.aim)
    game.look(e.movementX*mult,e.movementY*mult)
  })
  canvas.addEventListener('pointerdown',e=>{
    if(modal||game.won||party?.inLobby)return
    if(party?.watching){e.preventDefault();party.nextWatch();return}
    if(e.pointerType==='touch'){
      e.preventDefault()
      if(game.active)taps.set(e.pointerId,{x:e.clientX,y:e.clientY,at:performance.now()})
      else play(false)
      if(!finger)finger={x:e.clientX,y:e.clientY,id:e.pointerId}
    }
  })
  // Mouse events include chords. Pointer events alone miss the second button
  // when the player holds aim and then squeezes fire.
  canvas.addEventListener('mousedown',e=>{
    if(modal||game.won||party?.inLobby||e.sourceCapabilities?.firesTouchEvents)return
    e.preventDefault()
    if(party?.watching)return
    if(!game.active){play();return}
    if(!locked){
      grab()
      drag={x:e.clientX,y:e.clientY}
    }
    if(e.button===2)game.down.aim=true
    if(e.button===0)game.down.fire=game.fireBuffer=true
  })
  addEventListener('pointermove',e=>{
    if(!game.active||game.won||modal)return
    if(e.pointerId===stickId){moveStick(e);return}
    const from=e.pointerType==='touch'?finger:drag
    if(!from||locked||(from===finger&&from.id!==e.pointerId))return
    const mult=(e.pointerType==='touch'?.0051:.004)*prefs.sensitivity*(1-.48*game.aim)
    game.look((e.clientX-from.x)*mult,(e.clientY-from.y)*mult)
    from.x=e.clientX;from.y=e.clientY
  })
  const up=e=>{
    const tap=taps.get(e.pointerId)
    if(tap){
      taps.delete(e.pointerId)
      if(e.type==='pointerup'&&game.active&&!game.won&&!modal&&performance.now()-tap.at<280&&
        Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<16){
        const b=canvas.getBoundingClientRect()
        const ray=new Vector3((tap.x-b.x)/b.width*2-1,1-(tap.y-b.y)/b.height*2,.5).unproject(view.cam)
        game.tapShot(ray.sub(view.cam.position).normalize())
      }
    }
    if(e.pointerId===finger?.id)finger=null
    if(e.pointerId===stickId){
      stickId=null;game.stick.x=game.stick.y=0;game.dashing=false;$('stick').firstElementChild.style.transform=''
    }
  }
  addEventListener('mouseup',e=>{
    if(!e.buttons)drag=null
    if(e.button===2)game.down.aim=false
    if(e.button===0)game.down.fire=false
  })
  addEventListener('pointerup',up);addEventListener('pointercancel',up)
  function moveStick(e){
    const b=$('stick').getBoundingClientRect(),x=e.clientX-b.x-b.width*.5,y=e.clientY-b.y-b.height*.5
    const length=Math.max(b.width*.33,Math.hypot(x,y))
    game.stick.x=x/length;game.stick.y=y/length
    $('stick').firstElementChild.style.transform='translate('+game.stick.x*82+'%,'+game.stick.y*82+'%)'
  }
  function hold(id,on,off){
    const btn=$(id)
    btn.onpointerdown=e=>{
      e.preventDefault();btn.setPointerCapture(e.pointerId);on(e)
    }
    if(off)btn.onlostpointercapture=off
  }
  // Double-tap the stick and push forward to sprint, like double-tapping W.
  let stickTap=-1e9
  hold('stick',e=>{
    stickId=e.pointerId
    if(e.timeStamp-stickTap<320)game.dashing=true
    stickTap=e.timeStamp;moveStick(e)
  })
  hold('touchFire',e=>{
    game.down.fire=game.fireBuffer=true
    if(!finger)finger={x:e.clientX,y:e.clientY,id:e.pointerId}
  },()=>game.down.fire=false)
  hold('touchJump',()=>game.jump())
  hold('touchAim',()=>game.down.aim=!game.down.aim)
  hold('touchReload',()=>game.refill())
  hold('touchSwap',()=>game.cycle(1))
  // One flick, one switch. A trackpad keeps sending ever smaller events for a
  // second after the fingers lift, so a switch needs a fresh push: after a pause,
  // the other way, or clearly harder than the scroll it follows. A mouse wheel
  // rolled steadily keeps switching, at a pace the swap animation can follow.
  let wheelAt=-1e9,wheelLast=-1e9,wheelSize=0,wheelWay=0
  addEventListener('wheel',e=>{
    const now=performance.now(),size=Math.abs(e.deltaY),way=Math.sign(e.deltaY)
    const fresh=now-wheelLast>150||way!==wheelWay&&size>=4||size>wheelSize*1.5+8
    const steady=size>=40&&size===wheelSize
    wheelLast=now;wheelSize=size
    if(way)wheelWay=way
    if(modal||!game.active||game.won||party?.inLobby||size<4)return
    if(!(fresh||steady)||now-wheelAt<320)return
    wheelAt=now;game.cycle(way)
  },{passive:true})
  const bound=new Set('Space KeyW KeyA KeyS KeyD KeyX KeyF KeyC KeyR KeyQ Digit1 Digit2 Digit3 Digit4 ArrowLeft ArrowRight ArrowUp ArrowDown ShiftLeft ShiftRight Enter'.split(' '))
  addEventListener('keydown',e=>{
    if(party?.inLobby||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
    const k=e.code
    if(k==='Escape'||k==='KeyP'){
      e.preventDefault()
      if(modal==='paused')play(false)
      else if(modal==='help'||modal==='courses'||modal==='zombies')back()
      else if(!modal)pause()
      return
    }
    if(modal||game.won)return
    if(k==='KeyM'){mute();feedback('notice',prefs.muted?'Sound off':'Sound on',1.2);return}
    if(party?.watching&&['Space','Enter','ArrowRight','KeyD','ArrowLeft','KeyA'].includes(k)){
      e.preventDefault();party.nextWatch(k==='ArrowLeft'||k==='KeyA'?-1:1);return
    }
    if(!bound.has(k))return
    e.preventDefault()
    if(!game.active)play(k==='Enter')
    game.keys.add(k)
    game.press(k)
    if(k==='Space')game.jump()
    if(k==='KeyX'){game.yaw=game.course.map?deployment(game.side,game.zombies).yaw:game.battle?spawnPoint(game.side).yaw:0;game.pitch=-.13}
    if(k==='KeyR')game.refill()
    if(k==='KeyQ')game.quick()
    if(k.startsWith('Digit'))game.select(+k.slice(5)-1)
    if(k==='KeyF')game.down.fire=game.fireBuffer=true
    if(k==='KeyC')game.down.aim=true
  })
  addEventListener('keyup',e=>{
    game.keys.delete(e.code)
    if(e.code==='KeyW')game.dashing=false
    if(e.code==='KeyC')game.down.aim=false
    if(e.code==='KeyF')game.down.fire=false
  })
  const blur=()=>{release();if(game.active&&!game.won)pause()}
  addEventListener('blur',blur)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()})
}
function start(){
  view=new Screen(canvas)
  game=new Game(view,sound,feedback)
  load(prefs.last||0)
  party=createParty({
    game,view,sound,load,play,release,unlockMouse,closeMenu,feedback,mobile,
    paused:()=>!!modal,locked:()=>locked,teamBest:map=>records(true)[map]||0,
    toSolo:()=>{load(prefs.last||0);$('hud').hidden=false;sound.setPaused(true)}
  })
  // An invite link or a refreshed game in progress goes straight to the room.
  const invite=new URLSearchParams(location.search).get('room')
  let resume=null
  try{resume=JSON.parse(sessionStorage.getItem('hop-seat'))?.room}catch{}
  if(invite||resume)party.open((invite||resume).toUpperCase())
  setupControls()
  addEventListener('resize',()=>{view.resize();drawPaused=true})
  let last=0,carry=0,n=0,budget=0
  function tick(now){
    const elapsed=(now-last)*.001;last=now
    const dt=Math.min(elapsed,.086)
    party?.tick(dt)
    if(!modal||party?.racing){
      carry+=dt
      while(carry>=1/120){game.step(1/120);carry-=1/120}
      hud(game)
      if(game.won&&!party?.racing&&!party?.inLobby&&game.time>=finishAt)result()
      if(overAt&&!party?.racing&&game.time>=overAt){overAt=0;unlockMouse();gameOver()}
    }
    if(!modal||drawPaused||party?.racing){
      view.draw(game,modal?0:dt);drawPaused=false
      $('boot')?.remove()
      if(now>2300&&!modal&&elapsed<.2){
        budget+=elapsed;n++
        if(n>=90){
          if(budget>2.8&&view.quality>.69){view.quality-=.115;view.resize()}
          n=0;budget=0
        }
      }
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
try{start()}catch(err){
  console.error(err)
  $('boot').querySelector('span').textContent='Open Starhop: Ironfall in a browser with WebGL 2 enabled.'
}
