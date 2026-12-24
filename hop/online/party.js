import {MODES,VERSION,obstructed,OUT_HOLD} from '../rules.js'
import {Vector3,Mesh,SphereGeometry,MeshPhongMaterial} from 'three'
import {createRacer} from '../racer.js'
import {blocked,solidHit} from '../solids.js'
import {arenas,syncSwarm} from '../survival.js'
import {syncGuards} from '../guards.js'
import {deployPatrol} from '../creatures.js'
import {courses,courseNumber} from '../levels.js'
import {portraits} from '../portraits.js'

const colors=['#ff4c25','#008dff','#ac45ff','#11c488']
const $=id=>document.getElementById(id)
function text(id,value){if($(id).textContent!==value)$(id).textContent=value}
const timeText=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(Math.floor(ms/10)%100).padStart(2,'0')
const suit=id=>'<span class="suit" style="--suit:'+colors[id]+'"></span>'
const nameOf=p=>p?.name||'Soldier'
const round=n=>Math.round(n*1000)/1000
const countdownColors=['#64ffb4','#ffe518','#ffe518','#ffe518']

// Room codes match the server's alphabet: no vowels or look-alike characters.
// Private rooms are reached only by invite link; the code is long and unguessable.
const CODE=/^[BCDFGHJKLMNPQRSTVWXZ2-9]{12}$/
const empty=()=>({players:[],phase:'lobby',host:null,course:0,tags:true,mode:'coop',code:null})
const seat={
  get(){try{return JSON.parse(sessionStorage.getItem('hop-seat'))}catch{return null}},
  set(v){try{v?sessionStorage.setItem('hop-seat',JSON.stringify(v)):sessionStorage.removeItem('hop-seat')}catch{}}
}
function address(code){
  const url=new URL(location.href);url.hash=''
  if(code)url.search='?room='+code;else url.search=''
  return url
}

export function createParty({game:g,view,sound,load,play,release,unlockMouse,closeMenu,feedback,mobile,paused,locked,toSolo,teamBest=()=>0}){
  let ws,offset=0,room=empty()
  let me=null,token,restore=null,current=null,joining=false,lastUpdate=0,lastCount,prevRank='',showAt=0
  let healUntil=0,online=false,lastFrames=[],hasClock=false,pingSeen=false
  // The lobby is a screen of its own. Closing it disconnects and returns to solo.
  let opened=false,wanted=null,notice=''
  const runners=[],labelPoint=new Vector3()
  // Out of lives in team Zombies or Battle, you watch someone still fighting.
  let watch=null,watchYaw=0
  // A banner holds the game on screen when your run or the round ends, instead
  // of cutting straight to the lobby. resultShown marks the round's own result.
  let resultShown=false
  const END_HOLD=4000,FINISH_HOLD=2800
  const chase=new Vector3(),look=new Vector3(),toCam=new Vector3()
  const app={inLobby:false,racing:false,tick,finish,leave,exit:()=>close(),returnToLobby,pauseMenu,open,
    get opened(){return opened},
    get watching(){return watch!==null},
    get ended(){return !$('roundEnd').hidden},
    nextWatch(step=1){
      const team=fighters()
      if(!team.length)return
      const i=team.findIndex(p=>p.id===watch)
      watch=team[(i+step+team.length)%team.length].id;sound.play('select')
    },
    lost:fall=>send('lost',{fall,lives:g.lives,stock:g.zombies?{...g.stock}:undefined}),
    shieldTurn:()=>g.coop&&room.turn===me&&room.players.length>1,
    alone:()=>room.players.length===1,
    damage:(foe,stomp,orb,power=1)=>send('damage',{i:g.course.foes.indexOf(foe),generation:foe.generation,stomp,orb,power}),
    item:a=>send('item',{i:g.course.items.indexOf(a)}),
    block:b=>send('block',{i:g.course.blocks.indexOf(b)}),
    blast:(from,to,target,power=1,kind='bubble')=>send('blast',{from:from.toArray(),to:to.toArray(),target,power,kind}),
    allies:()=>runners.filter(r=>r.body.visible&&r.player!==me).map(r=>r.pos),
    // Other players' bodies, for keeping everyone out of each other's space.
    bodies:()=>runners.filter(r=>r.body.visible&&r.player!==me&&!r.data?.down).map(r=>r.pos),
    targets(){
      if(g.coop){
        if(healUntil>serverNow())return []
        return runners.filter(r=>r.body.visible&&r.player!==me&&r.data?.heart<3&&!r.data.down&&player(r.player)?.finish===null)
      }
      if(!room.tags||(!g.battle&&serverNow()-room.start<2500))return []
      return runners.filter(r=>r.body.visible&&r.player!==me&&!r.data?.down&&player(r.player)?.finish===null)
    }
  }
  const player=id=>room.players.find(p=>p.id===id)
  const fighters=()=>room.players.filter(p=>p.id!==me&&p.connected&&p.lives>0)
  // Start or stop watching. Team Zombies and Battle keep a fallen player in the game.
  function spectate(on){
    const team=on&&(room.mode==='zombies'||room.mode==='battle')?fighters():[]
    if(team.length&&!team.some(p=>p.id===watch))watch=team[0].id
    if(!team.length)watch=null
    view.spectating=watch!==null
    document.body.classList.toggle('spectating',watch!==null)
    $('watching').hidden=watch===null
    return watch!==null
  }
  const isHost=()=>me!==null&&room.host===me
  const serverNow=()=>performance.now()+offset
  const emitPing=()=>send('ping',{echo:performance.now()})
  let kit=null
  function send(type,payload={}){
    if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type,round:room.round,...payload}))
  }
  function makeRunners(){
    runners.length=0;$('names').replaceChildren()
    for(const [id,color] of colors.entries()){
      const body=createRacer(parseInt(color.slice(1),16))
      const label=document.createElement('span')
      body.visible=false;view.scene.add(body)
      // A see-through bubble around teammates and rivals carrying a shield.
      const guard=new Mesh(new SphereGeometry(1.08,22,14),new MeshPhongMaterial({color:0x8ffcff,emissive:0x0b6f9a,
        shininess:90,transparent:true,opacity:.24,depthWrite:false}))
      guard.position.y=1.02;guard.scale.y=1.14;guard.visible=false;body.add(guard)
      label.style.setProperty('--suit',color);label.hidden=true;$('names').append(label)
      runners.push({player:id,body,guard,pos:body.position,label,shot:0,data:null})
    }
  }
  function announce([kicker,title,info,lost],hold){
    text('endKicker',kicker);text('endTitle',title);text('endInfo',info)
    $('roundEnd').classList.toggle('lost',!!lost);$('roundEnd').hidden=false
    document.body.classList.add('ended')
    showAt=performance.now()+hold
  }
  function clearBanner(){
    $('roundEnd').hidden=true;document.body.classList.remove('ended');resultShown=false
  }
  // What the round's result means for you.
  function verdict(m){
    const r=m.result||{},mine=player(me),winner=player(r.winner)
    if(m.mode==='battle'){
      if(r.winner===me)return ['Battle','Victory','Last soldier standing',false]
      return ['Battle',winner?nameOf(winner)+' wins':'Draw',mine?.lives?'':'You were eliminated',true]
    }
    if(m.mode==='zombies')return ['Zombies','Overrun','Wave '+r.wave+'   ·   '+r.kills+' team kills',true]
    if(m.mode==='coop'){
      if(r.win)return ['Co-op',m.course===courses.length-1?'District secured':'Sector clear','Everyone made it out',false]
      const who=player(r.failed)
      return ['Co-op','Mission failed',who?(who.id===me?'You ran out of lives':nameOf(who)+' ran out of lives'):'A teammate left the game',true]
    }
    if(r.winner===me)return ['Race','You win',mine?.finish!=null?timeText(mine.finish):'',false]
    return ['Race',winner?nameOf(winner)+' wins':'Time up',mine?.finish!=null?'Your time  ·  '+timeText(mine.finish):'',true]
  }
  // After your own run ends, before the round does. Out of lives holds the death
  // screen for a moment; then a Battle or Zombies player watches the others and
  // anyone else heads to the lobby. Reaching the finish shows a banner first.
  function settle(){
    const mine=player(me)
    if(!mine||room.phase!=='racing'||resultShown||app.inLobby)return
    if(!mine.lives&&g.out&&g.time-(g.downAt??-99)<OUT_HOLD)return
    if(!mine.lives&&watch===null&&g.out&&spectate(true)){showAt=0;return}
    if(watch!==null){if(!spectate(true)&&!showAt)showAt=performance.now()+630;return}
    if(showAt)return
    if(mine.finish!==null){
      sound.play('checkpoint')
      announce(room.mode==='coop'?['Co-op','Extracted','Waiting for the rest of your team',false]:
        ['Race','Finished','Your time  ·  '+timeText(mine.finish),false],FINISH_HOLD)
    }else if(!mine.lives)showAt=performance.now()+300
  }
  function showLobby(){
    spectate(false);clearBanner()
    if(!opened||(app.inLobby&&view.overview))return
    app.inLobby=true;app.racing=false;g.net=null
    closeMenu();release();unlockMouse()
    g.active=false;view.overview=true
    document.body.classList.remove('playing')
    $('hud').hidden=$('raceDisplay').hidden=true
    $('lobby').hidden=false
    sound.setPaused(true)
  }
  function ordered(){
    return [...room.players].sort((a,b)=>{
      if(room.mode!=='race')return a.id-b.id
      if(!a.lives||!b.lives)return b.lives-a.lives
      if(a.finish!==null||b.finish!==null)return (a.finish??Infinity)-(b.finish??Infinity)
      const z=p=>p.id===me?g.pos.z:runners[p.id]?.data?.pos[2]??0
      return z(a)-z(b)
    })
  }
  function paintRoom(){
    const joined=!!player(me),ended=room.phase==='results',after=ended||room.phase==='racing'
    const coop=room.mode==='coop',battle=room.mode==='battle',race=room.mode==='race',zombies=room.mode==='zombies'
    const capacity=4
    $('enter').hidden=joined;$('waiting').hidden=!joined
    $('lobby').classList.toggle('joined',joined)
    $('options').hidden=after
    $('returnRoom').hidden=true
    let info=''
    const invited=!joined&&!!room.code
    $('share').hidden=!joined
    if(!joined){
      const full=room.players.length>=capacity,racing=room.phase==='racing'
      // An invite link makes joining the main action. Otherwise creating a room is.
      $('join').hidden=!invited
      $('create').className=invited?'secondary':'gold'
      text('join',racing?'Round in progress':full?'Room full':joining?'Joining…':'Join squad')
      text('create',joining&&!invited?'Creating…':invited?'Make my own room instead':'Create a private room')
      $('join').disabled=!online||joining||racing||full
      $('create').disabled=!online||joining
      info=invited?(racing?'This round is under way. The Join button wakes up when it ends.':
        MODES[room.mode]+'   ·   '+room.players.length+' of '+capacity+' spots filled'):'Play alone or with up to 3 friends   ·   '+courses.length+' courses'
      text('roomHeading',invited?(nameOf(room.players.find(p=>p.id===room.host))+'’s squad'):'Squad up')
      text('caption',invited&&room.players.length?room.players.map(p=>p.name).join('  ·  '):
        'Rooms are private. Create one, then send its invite link to the friends you want in.')
      if(notice)info=notice
    }else{
      const link=address(room.code).href
      if($('addr').value!==link){$('addr').value=link;$('qr').src='/invite.svg?room='+room.code}
      const host=isHost(),mine=player(me),r=room.result
      const list=after&&race?ordered():room.players
      let title=MODES[room.mode]+'  ·  '+list.length+'/'+capacity
      if(ended){
        if(coop)title=!r.win?'Team game over':room.course===courses.length-1?'District secured!':'Sector clear!'
        else title=zombies?'Overrun · Wave '+r.wave:battle?(r.winner===me?'You win!':'You lost'):r.win?'Race results':'Game over'
      }else if(after)title=mine.lives===0?'Out of lives':coop?'At the gate':'Finish order'
      text('roomTitle',title)
      $('slots').replaceChildren()
      for(const [index,p] of list.entries()){
        const row=document.createElement('div')
        row.className='runner'
        row.innerHTML=(after&&race?'<span>'+(index+1)+'.</span>':'')+suit(p.id)+'<b></b><small></small>'
        row.querySelector('b').textContent=p.name+(me===p.id?' (you)':'')
        row.querySelector('small').textContent=!p.connected?'Rejoining…':!after?room.host===p.id?'Host':'Ready':
          zombies?p.kills+' kills':!p.lives?'Out':battle?p.lives+(p.lives===1?' life':' lives'):p.finish!==null?timeText(p.finish):
          ended?'DNF':coop?'On course':'Racing'
        $('slots').append(row)
      }
      for(const b of $('modes').children){
        b.disabled=!host
        b.setAttribute('aria-pressed',String(b.dataset.mode===room.mode))
      }
      $('stageName').hidden=$('stages').hidden=battle||zombies
      $('arenaInfo').hidden=$('arenaMaps').hidden=!battle&&!zombies
      if(battle||zombies){
        const arena=arenas[room.map]
        $('arenaInfo').querySelector('strong').textContent=arena.name
        $('arenaInfo').querySelector('span').textContent=room.map?'Ground combat · Jump optional':'Spring islands · Double jump'
        $('arenaInfo').querySelector('i').textContent=zombies?'Z':'FFA'
        for(const [i,b] of [...$('arenaMaps').children].entries()){
          b.hidden=zombies&&!i;b.disabled=!host
          b.setAttribute('aria-pressed',String(i===room.map))
        }
      }
      const c=courses[room.course]
      text('stageName',courseNumber(room.course)+'  '+c.name+'  ·  '+(c.operation?'Ground · Jump optional':c.difficulty))
      for(const [i,b] of [...$('stages').children].entries()){
        b.disabled=!host
        b.classList.toggle('selected',i===room.course)
        b.setAttribute('aria-pressed',String(i===room.course))
      }
      $('tags').hidden=!race
      $('tags').disabled=!host;$('tags').setAttribute('aria-pressed',String(room.tags))
      $('teamInfo').hidden=!coop
      // Co-op and race start with just you; a battle needs a second soldier.
      const canStart=list.length>=(battle?2:1)&&list.every(p=>p.connected)
      const solo=list.length===1
      $('startRace').disabled=!online||!host||((!after||ended&&!race)&&!canStart)
      if(after){
        $('returnRoom').hidden=!host||!ended||race
        const action=race?'Back to lobby':zombies?'Restart waves':battle?'Rematch':r?.win?
          (room.course===courses.length-1?'Play from the start':'Next · '+courses[room.course+1].name):'Retry course'
        text('startRace',!host?'Waiting for host':ended?action:'End for all')
        if(ended){
          if(coop)info=r.win?c.name+'  ·  '+list.reduce((n,p)=>n+p.helps,0)+' team heals':
            (player(r.failed)?player(r.failed).name+' ran out of lives.':'A teammate left the game.')
          else info=zombies?r.kills+' team kills on '+arenas[room.map].name:r.win?nameOf(player(r.winner))+' wins!':'No one reached the finish.'
        }else info=mine.lives===0?(battle||zombies?'The others are still fighting.':'The remaining players are still racing.'):coop?'Waiting for everyone to reach the finish.':'Your time  ·  '+timeText(mine.finish)
      }else{
        text('startRace',host?(canStart?zombies?'Start survival':battle?'Start battle':solo?(coop?'Play solo':'Solo time trial'):coop?'Start co-op':'Start race':'Waiting for an opponent'):'Waiting for host')
        info=zombies?'Hold off the horde. Three lives each. Survive together until the last player falls.'+(teamBest(room.map)?'  ·  Team best here: wave '+teamBest(room.map):''):host&&!canStart?'Send the invite link to up to three friends to battle.':
          solo?'Play now, or send the invite link. Friends can join between rounds.':
          coop?'Everyone must reach the finish.':battle?'Three lives each. Last soldier standing wins.':c.name+'  ·  '+(room.tags?'Friendly fire on':'Friendly fire off')
      }
    }
    text('roomInfo',online?info:location.protocol==='file:'?'Multiplayer runs on the hosted Ironfall site.':'Connecting…')
  }
  function restoreRace(m){
    const p=player(me)
    app.racing=true;app.inLobby=false;view.overview=false
    lastCount=null;prevRank='';showAt=0;lastFrames=[];healUntil=0
    current=m.round;clearBanner()
    $('lobby').hidden=true;$('raceDisplay').hidden=false
    // A co-op team that cleared the last course brings its weapons along.
    const carry=m.mode==='coop'&&kit&&m.round===kit.round+1&&m.tier===kit.tier+1?kit:null
    kit=null
    load(m.mode==='battle'||m.mode==='zombies'?arenas[m.map].theme:m.course,false,false,m.mode,m.players.length,p.side,{seed:m.seed,tier:m.tier,map:m.map,carry})
    if(m.swarm)g.wave=m.swarm.wave
    makeRunners()
    g.net=app;g.time=Math.max(.01,(serverNow()-m.start)/1000+4)
    if(!g.battle&&!g.zombies){
      g.pos.x=[-.94,.94,-2.45,2.45][me]
      g.pos.z=[.94,.94,1.2,1.2][me]
    }
    g.post=!!p.check
    // Pickups other players already took stay gone after a refresh or rejoin.
    m.items?.forEach((v,i)=>{
      const a=g.course.items[i]
      if(a&&v){a.got=true;a.back=v>0?v:0}
    })
    if(restore&&serverNow()>m.start){
      if(p.post)g.respawn=g.course.platforms[p.post]
      if(p.check)g.reset()
      g.score=restore.points
      if(restore.heart>0)g.heart=restore.heart
      if((g.battle||g.zombies)&&restore.heart>0&&restore.pos[1]>=0){
        g.pos.fromArray(restore.pos);g.yaw=restore.yaw;g.pitch=restore.pitch
      }
      if(p.ready>serverNow())g.delay=(p.ready-serverNow())/1000
    }
    restore=null
    play(false);g.active=false;g.lives=p.lives;g.out=!p.lives
    if(g.out&&spectate(true))showAt=0
    else if(p.finish!==null||g.out){g.won=!g.out;showAt=performance.now()+100}
    text('aimTip','');text('lastLap','');text('mission','')
    $('standings').innerHTML=''
  }
  function roomUpdate(m){
    if(!opened)return
    room=m
    if(!hasClock){offset=m.now-performance.now();hasClock=true}
    if(me!==null&&!player(me)){me=null;token=null;current=null}
    if(me!==null&&m.phase==='racing'){
      if(current!==m.round)restoreRace(m)
      const mine=player(me)
      if(mine.lives<g.lives&&!g.delay)g.die(false,true)
      g.lives=mine.lives
      Object.assign(g.boss,m.boss)
      m.gates.forEach((gate,i)=>{
        const local=g.course.gates[i]
        if(gate.linked&&!local.linked&&app.racing){
          sound.play('checkpoint');feedback('notice','Pads linked! Gate open',1.65)
          view.spray(local.p.x,local.p.y+2,local.p.z-2,44)
        }
        Object.assign(local,gate)
      })
      if(m.swarm){syncSwarm(g.course,m.swarm);g.pops=mine.kills}
      for(const data of m.patrols||[]){
        if(g.course.foes[data[0]].generation!==data[4])deployPatrol(g.course,data)
      }
      for(const [i,hp] of m.hp.entries()){
        const f=g.course.foes[i];f.hp=hp;f.dead=hp===0
      }
      for(const [i,used] of m.used.entries()){
        const b=g.course.blocks[i];if(used)b[b.prize?'used':'gone']=true
      }
      settle()
      if(app.inLobby)paintRoom()
    }else{
      if(m.phase==='results'&&m.mode==='coop'&&m.result?.win&&g.coop&&g.won&&!kit)
        kit={round:m.round,tier:m.tier,...g.loadout()}
      if(m.phase==='lobby')kit=null
      // Still in the game when the round ends: show who won before the lobby.
      if(m.phase==='results'&&app.racing&&!app.inLobby){
        if(!resultShown){
          const v=verdict(m)
          spectate(false);release();g.active=false
          announce(v,END_HOLD);resultShown=true
          sound.play(v[3]?'defeat':'clear')
        }
        return
      }
      current=null;showAt=0
      showLobby()
      if(m.course!==g.index||g.won||g.out||g.mode!=='solo'||g.pos.z!==0||!runners.length){
        load(m.course);makeRunners();$('hud').hidden=true;sound.setPaused(true)
      }
      paintRoom()
    }
  }
  function updateFrame(m){
    if(!app.racing||m.round!==current)return
    if(m.type==='frame'){
      if(m.swarm)syncSwarm(g.course,m.swarm)
      if(m.guards)syncGuards(g.course,m.guards)
      lastFrames=m.racers
      for(const s of m.racers)if(s.id!==me)runners[s.id].data=s
    }else if(m.type==='blast'){
      const a=new Vector3(...m.from),b=new Vector3(...m.to)
      if(m.id!==me){
        runners[m.id].shot=1
        if(m.kind!=='punch')view.pulse(a,b,m.kind)
      }
      if(m.target!=null){
        view.spray(...m.to,12,m.heal?[0x43ff86,0xfaffef]:[0x21f4ff,0xffcf36,0xff94df],.67)
        if(m.heal){
          if(m.target===me&&!g.delay&&!g.out&&!g.won){
            g.heart=Math.min(3,g.heart+1);sound.play('bonus')
            feedback('notice',nameOf(player(m.id))+' healed you!',1)
          }
          if(m.id===me){
            healUntil=serverNow()+5000;sound.play('bonus')
            feedback('notice','Healed '+nameOf(player(m.target))+'!',.9)
          }
        }else if(m.target===me&&!g.won&&!g.delay&&!g.out){
          if(g.battle){
            g.shield=m.shield??0
            if(m.absorbed){g.shieldFlash=1;sound.play('shieldHit')}
            else{
              g.heart=m.heart;g.hurtFlash=1
              if(g.heart===0){g.cause='Killed by '+nameOf(player(m.id));g.die(false,true)}
              else sound.play('hurt')
            }
          }else g.hurt()
          if(!g.delay&&!g.out)feedback('notice',nameOf(player(m.id))+' hit you!',.64)
        }else if(m.id===me){
          g.hit=.15;g.popped=m.heart===0;g.score+=25;sound.play('hit')
          feedback('points',g.battle?(g.popped?'KILL!':'HIT'):'+25  TAG')
        }
      }
    }else if(m.type==='patrol'){
      deployPatrol(g.course,m.data)
    }else if(m.type==='damage'){
      if(g.course.foes[m.i].generation!==m.generation)return
      room.turn=m.turn
      g.damage(g.course.foes[m.i],m.stomp,{hp:m.hp,mine:m.id===me,stage:m.stage,mask:m.mask,orb:m.orb})
    }else if(m.type==='block')g.bonus(g.course.blocks[m.i],{mine:m.id===me})
    else if(m.type==='item'){
      const a=g.course.items[m.i]
      if(!a)return
      if(m.id===me&&!g.out&&!g.delay){g.take(a);a.back=m.back}
      else{
        a.got=m.id!=null||m.got;a.back=m.back;a.pending=0
        if(m.id!=null&&a.mesh?.visible)view.spray(a.p.x+a.dx,a.p.y+a.h,a.p.z+a.dz,7,[0xffffff,0xffe066],.5)
      }
    }
  }
  function connect(){
    if(!opened||ws||!/^https?:$/.test(location.protocol))return
    const s=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/play')
    s.onopen=()=>{
      online=true;hasClock=false;pingSeen=false
      $('reconnect').hidden=true;emitPing()
      const saved=seat.get()
      if(token&&saved?.room){joining=true;send('join',{v:VERSION,token,room:saved.room,name:$('nickname').value})}
      else if(wanted)send('peek',{v:VERSION,room:wanted})
      paintRoom()
    }
    s.onmessage=({data})=>{
      const m=JSON.parse(data)
      if(m.type==='pong'){
        const delta=m.now-(performance.now()+m.echo)*.5
        offset=pingSeen?offset*.8+delta*.2:delta;pingSeen=hasClock=true
      }else if(m.type==='you'){
        me=m.id;token=m.token;restore=m.restore;joining=false;notice='';wanted=m.room
        seat.set({room:m.room,token})
        history.replaceState(null,'',address(m.room))
      }else if(m.type==='left'){
        current=me=token=null;joining=false;seat.set(null);showLobby();paintRoom()
      }else if(m.type==='missing'||m.type==='closed'){
        if(m.type==='missing'||me===null){
          joining=false;room=empty();wanted=null
          if(m.type==='missing'){
            if(token){me=token=null;seat.set(null)}
            notice='That invite link has expired or the room has closed. Ask your friend for a new one.'
            history.replaceState(null,'',address(null))
          }
          paintRoom()
        }
      }else if(m.type==='error'){
        joining=false;me=token=null;seat.set(null)
        showLobby();notice=m.message;paintRoom()
      }else if(m.type==='room')roomUpdate(m)
      else updateFrame(m)
    }
    s.onclose=()=>{
      if(ws===s)ws=null
      online=false;joining=false
      if(!opened)return
      release();$('reconnect').hidden=false
      if(app.inLobby)paintRoom()
      setTimeout(connect,970)
    }
  }
  function report(){
    if(!app.racing||!online||ws.bufferedAmount>10000)return
    send('move',{pos:g.pos.toArray().map(round),yaw:round(g.yaw),pitch:round(g.pitch-g.tilt),
      ground:!!g.ground,speed:round(Math.min(1,Math.hypot(g.vel.x,g.vel.z)/7.25)),
      aim:round(g.aim),heart:g.heart,points:g.score,down:g.delay>0,shield:g.shield,weapon:g.weapon,safe:g.safe>0})
  }
  function finish(){
    report();send('finish')
  }
  function forget(){
    seat.set(null);token=null
  }
  function leave(){
    send('leave');forget();me=null;current=null;room=empty();wanted=null
    history.replaceState(null,'',address(null))
    showLobby();paintRoom()
  }
  // Open the multiplayer screen, optionally straight onto an invite code.
  function open(code=null){
    const saved=seat.get()
    wanted=CODE.test(code??'')?code:saved?.room??null
    token=saved?.token??null
    opened=true;notice='';room=empty();document.body.classList.add('party')
    app.inLobby=false;showLobby()
    load(0);makeRunners();$('hud').hidden=true;sound.setPaused(true)
    paintRoom();connect()
    if(ws&&online&&wanted)send('peek',{v:VERSION,room:wanted})
  }
  function close(){
    if(me!==null)send('leave')
    forget();me=current=null;opened=false;wanted=null;room=empty();document.body.classList.remove('party')
    app.inLobby=app.racing=false;g.net=null;view.overview=false
    for(const r of runners)r.data=null
    const s=ws;ws=null;online=false;s?.close()
    $('lobby').hidden=$('raceDisplay').hidden=$('reconnect').hidden=true
    history.replaceState(null,'',address(null))
    toSolo()
  }
  function returnToLobby(){send('return')}
  function pauseMenu(settings){
    return '<small>Room '+room.code+' · '+MODES[room.mode]+'</small><h1 id="heading">Game menu</h1><p>The game keeps running for everyone.</p>'+
      '<button class="gold" data-act="resume">Resume</button><div class="row">'+
      (isHost()?'<button class="secondary" data-act="end-race">End for all</button>':'')+
      '<button class="secondary" data-act="help">Controls</button><button class="secondary" data-act="leave-room">Leave</button></div>'+
      settings+'<button class="back" data-act="exit-room">‹ Main menu</button>'
  }
  function tick(){
    if(!app.racing)return
    if(showAt&&performance.now()>showAt){
      if(resultShown)current=null
      showLobby();paintRoom();return
    }
    settle()
    const t=(serverNow()-room.start)*.001
    g.active=t>=0&&online&&!g.out&&!g.won&&!resultShown
    g.time=Math.max(.001,4+t)
    g.elapsed=Math.max(0,t)
    if(!g.active){g.jumpBuffer=0;g.fireBuffer=false}
    const count=Math.min(3,Math.max(0,Math.ceil(-t)))
    if(count!==lastCount){
      lastCount=count
      sound.play(count?'select':'checkpoint')
      $('countdown').style.color=countdownColors[count]
    }
    text('countdown',t<-.01?String(Math.max(1,count)):t<.74?'GO!':'')
    $('intro').hidden=t>=1.8||mobile.matches
    text('aimTip',!locked()&&!mobile.matches&&t<5&&!g.won?'Click to use mouse look':'')
    let mission=''
    if(g.coop){
      const gate=g.course.gates.find(a=>!a.linked)
      if(!g.won&&gate&&g.pos.z-gate.p.z<13){
        mission=!gate.guard.dead?'Gold key  ·  Kill '+gate.guard.name:
          room.players.length===1?(gate.pads?'Hold the pad…':'Stand on a pad'):
          gate.pads===3?'Hold the pads…':(gate.pads?'1 / 2':'0 / 2')+'   ·   Stand on both pads'
      }else if(t<6&&room.players.length>1)mission='Shoot a teammate to heal them'
      else if(healUntil>serverNow())mission='Heal ready in '+Math.ceil((healUntil-serverNow())/1000)+'s'
      else if(lastFrames.some(s=>s.id!==me&&!s.down&&s.heart<3))mission='Shoot a teammate to heal them'
      else if(!g.boss.dead&&g.boss.distance<24)mission=''
      else if(g.boss.dead)mission='Everyone through the gate!'
      else if(gate)mission='Find the gold key  ·  '+gate.guard.name
    }else if(g.battle){
      // Point at the nearest rival still in the fight.
      const rival=lastFrames.filter(s=>s.id!==me&&!s.down&&s.lives>0)
        .sort((a,b)=>Math.hypot(a.pos[0]-g.pos.x,a.pos[2]-g.pos.z)-Math.hypot(b.pos[0]-g.pos.x,b.pos[2]-g.pos.z))[0]
      if(rival){
        const bearing=Math.atan2(g.pos.x-rival.pos[0],g.pos.z-rival.pos[2])-g.yaw
        const dir=Math.atan2(Math.sin(bearing),Math.cos(bearing))
        mission=Math.abs(dir)>1.04?(dir>0?'‹ Rival to your left':'Rival to your right ›'):
          rival.safeUntil>serverNow()?'Rival protected':t<6?'Last soldier standing wins':''
      }
    }
    text('mission',mission)
    text('lastLap',room.end&&!g.won?'Finish in '+Math.max(0,Math.ceil((room.end-serverNow())/1000))+'s':'')
    $('raceDisplay').hidden=paused()
    if(watch!==null){
      const p=player(watch),s=lastFrames.find(s=>s.id===watch)
      const hearts=s?'♥'.repeat(s.heart)+'♡'.repeat(Math.max(0,3-s.heart)):''
      const html='Watching '+nameOf(p).replace(/[&<>]/g,'')+'  '+hearts+'<small>'+(fighters().length>1?(mobile.matches?'Tap':'Click')+' to switch teammate':'Last one standing')+'</small>'
      if($('watching').innerHTML!==html)$('watching').innerHTML=html
    }
    if(online&&t>=0&&(!g.out||watch!==null)&&performance.now()-lastUpdate>=32){
      lastUpdate=performance.now()
      if(!g.out){
        if(!g.won)report()
        else if(!showAt&&player(me)?.finish==null)finish()
      }
      const rows=ordered().map((p,i)=>{
        const state=lastFrames.find(s=>s.id===p.id)
        const z=me===p.id?g.pos.z:(state?.pos[2]??0)
        const pct=Math.max(0,Math.min(99,Math.round(z/g.course.goal.z*100)))
        const health=p.id===me?g.heart:state?.heart??p.heart
        const status=!p.connected?'Offline':p.finish!==null?'Done':!p.lives?'Out':room.mode==='race'?pct+'%':
          '♥'.repeat(health)+'♡'.repeat(3-health)+'  ·  '+p.lives+'L'
        return '<div class="'+(p.id===me?'me':'')+'">'+(room.mode==='race'?i+1:'')+suit(p.id)+'<em>'+(p.id===me?'You':p.name)+'</em><small>'+status+'</small></div>'
      }).join('')
      if(prevRank!==rows){$('standings').innerHTML=rows;prevRank=rows}
    }
  }
  function render(game,cam,dt){
    if(!opened)return
    if(view.overview){
      const portrait=cam.aspect<1,compact=cam.aspect<1.38
      cam.position.set(0,1.49,portrait?4.96:3.88)
      cam.rotation.set(portrait?-.441:-.087,0,0)
      cam.zoom=1;cam.updateProjectionMatrix()
      const people=room.players.length?room.players:[{id:0},{id:1}]
      const n=people.length
      for(const r of runners){
        const i=people.findIndex(p=>p.id===r.player)
        r.body.visible=i>=0;r.label.hidden=true
        if(i<0)continue
        const scale=portrait?Math.min(.99,cam.aspect*5.4/n):n>2?(compact?.66:.84):1.23
        const x=(portrait?0:cam.aspect*1.07)+(i-(n-1)*.5)*1.36*scale
        r.pos.set(x,0,(portrait?.15:.47)-Math.abs(i-(n-1)*.5)*.17)
        r.body.rotation.y=Math.PI-Math.atan2(x,cam.position.z-r.pos.z)+(i%2?-.12:.09)
        r.body.scale.setScalar(scale)
        r.body.userData.animate({time:g.time+i*1.61,dt,speed:.012,grounded:true,aim:.35,fade:1})
      }
      return
    }
    if(watch!==null)follow(cam,dt)
    cam.updateMatrixWorld()
    for(const r of runners){
      const s=r.data,p=player(r.player)
      if(!s||r.player===me||!p?.connected||s.down||!p.lives||p.finish!==null){
        r.body.visible=false;r.label.hidden=true;continue
      }
      const target=labelPoint.fromArray(s.pos)
      const f=1-Math.exp(-22*dt)
      if(!r.body.visible||r.pos.distanceTo(target)>4.3)r.pos.copy(target)
      else r.pos.lerp(target,f)
      r.body.visible=true;r.body.scale.setScalar(1)
      const delta=s.yaw-r.body.rotation.y
      r.body.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*f
      const d=cam.position.distanceTo(labelPoint.copy(r.pos).setY(r.pos.y+1.51))
      // Players are solid, so this only hides a model the camera briefly ends up
      // inside while network smoothing catches up.
      const fade=Math.min(1,Math.max(0,(d-.32)/.3))
      r.guard.visible=s.shield>0&&fade>.3
      r.shot=Math.max(0,r.shot-dt*5)
      r.body.userData.animate({time:g.time,dt,speed:s.speed,grounded:s.ground,shot:r.shot,pitch:s.pitch,aim:s.aim,fade})
      labelPoint.copy(r.pos);labelPoint.y+=2.23;labelPoint.project(cam)
      r.label.hidden=(g.course.operation&&blocked(g.course,cam.position,{x:s.pos[0],y:s.pos[1]+1.65,z:s.pos[2]}))||(g.battle&&obstructed(g.course.platforms,cam.position.toArray(),[s.pos[0],s.pos[1]+1.65,s.pos[2]]))||labelPoint.z>=1||labelPoint.z<0||Math.abs(labelPoint.x)>.95||Math.abs(labelPoint.y)>.87||d>29||fade<.21
      if(!r.label.hidden){
        r.label.textContent=p.name+(g.coop?'  '+'♥'.repeat(s.heart):g.battle&&s.safeUntil>serverNow()?'  ◈':'')+(s.shield?'  ⛨'+s.shield:'')
        r.label.style.left=(50+labelPoint.x*50)+'%';r.label.style.top=(50-labelPoint.y*50)+'%'
      }
    }
  }
  // A chase camera over the watched teammate's shoulder, pulled in when a wall is in the way.
  function follow(cam,dt){
    const s=lastFrames.find(s=>s.id===watch),r=runners[watch]
    if(!s||!r)return
    const at=r.body.visible?r.pos:labelPoint.fromArray(s.pos)
    const turn=s.yaw-watchYaw
    watchYaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*6)
    look.set(at.x,at.y+1.75,at.z)
    toCam.set(Math.sin(watchYaw)*3.8,1.1,Math.cos(watchYaw)*3.8)
    const span=toCam.length()
    const wall=solidHit(g.course,look,toCam.clone().divideScalar(span),span)
    chase.copy(look).addScaledVector(toCam,wall?Math.max(.2,wall.d-.3)/span:1)
    cam.position.copy(chase)
    cam.lookAt(at.x-Math.sin(watchYaw)*5,at.y+1.2,at.z-Math.cos(watchYaw)*5)
    if(cam.zoom!==1){cam.zoom=1;cam.updateProjectionMatrix()}
  }
  $('copy').onclick=async()=>{
    const input=$('addr')
    try{
      if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(input.value)
      else{input.select();if(!document.execCommand('copy'))throw Error()}
      text('copy','Copied!')
    }catch{input.select();text('copy','Link selected')}
    setTimeout(()=>text('copy','Copy link'),2200)
  }
  function enter(code){
    if(!online||joining)return
    const name=$('nickname').value.trim()
    try{localStorage.setItem('hop-name',name)}catch{}
    notice='';sound.unlock();joining=true;send('join',{v:VERSION,name,room:code});paintRoom()
  }
  $('enter').onsubmit=e=>{
    e.preventDefault()
    enter(CODE.test(room.code??'')?room.code:'NEW')
  }
  $('join').onclick=()=>{if(CODE.test(room.code??''))enter(room.code)}
  $('create').onclick=()=>{
    // Leaving an invite behind for a room of your own.
    if(CODE.test(room.code??'')){wanted=null;room=empty();history.replaceState(null,'',address(null))}
    enter('NEW')
  }
  $('backSolo').onclick=$('exitRoom').onclick=close
  for(const b of $('modes').children)b.onclick=()=>send('select',{mode:b.dataset.mode})
  $('returnRoom').onclick=returnToLobby
  $('leave').onclick=leave
  $('startRace').onclick=()=>{
    if(room.phase==='results'&&room.mode!=='race')send('again')
    else if(room.phase!=='lobby')returnToLobby()
    else{sound.unlock();send('start')}
  }
  $('tags').onclick=()=>send('select',{tags:!room.tags})
  for(const [map,a] of arenas.entries()){
    const b=document.createElement('button')
    b.dataset.map=map;b.textContent=a.name
    b.onclick=()=>send('select',{map})
    $('arenaMaps').append(b)
  }
  for(const [i,c] of courses.entries()){
    const button=document.createElement('button')
    button.dataset.stage=i
    button.title=c.name+' — '+(c.operation?'Ground · Jump optional':c.boss.name)
    if(c.operation)button.classList.add('groundMission')
    button.setAttribute('aria-label',button.title)
    const icon=new Image()
    icon.src=portraits[c.boss.kind];icon.alt=''
    button.append(icon,c.short)
    button.onclick=()=>send('select',{course:i})
    $('stages').append(button)
  }
  try{$('nickname').value=localStorage.getItem('hop-name')||''}catch{}
  view.beforeRender=render
  setInterval(()=>{if(online)emitPing()},3500)
  return app
}
