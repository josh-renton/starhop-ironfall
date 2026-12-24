// One room: one to four players, its own course, clock and shared world.
// Every room is private for now: the only way in is its invite link.
// The server routes each socket's messages to the room it joined or is viewing.
import {randomBytes} from 'node:crypto'
import {LIVES,MODES,SIDES,spawnPoint,onPad,downTime} from '../rules.js'
import {SHIELD,RESPAWN,WEAPONS} from '../arsenal.js'
import {platforms} from '../obstacles.js'
import {reinforce,creaturePose} from '../creatures.js'
import {blocked} from '../solids.js'
import {advanceGuards,guardFrame,exposed} from '../guards.js'
import {arenas,advance,deployment,swarmFrame,cache,detonate,SAFE} from '../survival.js'
import {strike,bossPose} from '../duel.js'
import {generate,courses,newSeed} from '../levels.js'

const vector=([x,y,z],height=0)=>({x,y:y+height,z})
const point=a=>Array.isArray(a)&&a.length===3&&a.every(n=>Number.isFinite(n)&&Math.abs(n)<350)
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const send=(ws,data)=>{if(ws?.readyState===1)ws.send(JSON.stringify(data))}
const safeName=(name,id)=>{
  const clean=String(name??'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().replace(/\s+/g,' ')
  return [...clean].slice(0,14).join('')||'Player '+(id+1)
}
const spawn=id=>[[-.94,0,.94],[.94,0,.94],[-2.45,0,1.2],[2.45,0,1.2]][id]
function initPlayer(p){
  p.kills=0;p.lives=LIVES;p.ready=p.helps=p.healUntil=p.lastMove=0;p.side=1
  p.finish=null;p.check=false;p.post=0;p.lastBlast=0;p.tagUntil=0
  p.state={pos:spawn(p.id),yaw:0,pitch:0,speed:0,ground:true,aim:0,heart:3,points:0,down:false,shield:0,weapon:0}
}

export function createRoom(code,{onEmpty=()=>{},visibility='private'}={}){
  let round=0,course=0,phase='lobby',leader=null,start=0,end=0,world=null,tags=true
  // seed reshapes each round's map for everyone; tier rises with each co-op clear.
  let map=0,lastTick=0,mode='coop',result=null,turn=null,seed=0,tier=0
  const players=new Map()
  const current=()=>[...players.values()]
  const live=()=>current().filter(p=>p.ws)
  const cap=()=>4
  // Co-op and race can be played alone; a battle needs at least two soldiers.
  const enough=()=>live().length>=(mode==='battle'?2:1)&&live().length===players.size
  // Sockets viewing this room: players plus anyone looking at an invite.
  const watchers=new Set()
  const broadcast=(data,onlyPlayers=false)=>{
    const json=JSON.stringify(data)
    for(const s of watchers){
      if(s.readyState===1&&(!onlyPlayers||s.player)&&s.bufferedAmount<128000)s.send(json)
    }
  }
  function room(){
    return {type:'room',code,visibility,course,map,seed,tier,mode,phase,round,start,end,result,turn,tags:mode==='race'?tags:mode==='battle',host:leader,now:Date.now(),
      players:current().map(p=>({id:p.id,name:p.name,connected:!!p.ws,finish:p.finish,check:p.check,post:p.post,
        side:p.side,lives:p.lives,heart:p.state.heart,ready:p.ready,helps:p.helps,kills:p.kills})),
      gates:world?.gates.map(g=>({linked:g.linked,pads:g.pads})),
      boss:world?{stage:world.boss.stage,mask:world.boss.mask,max:world.boss.max}:null,
      swarm:world?.horde?swarmFrame(world):undefined,
      patrols:world&&!world.horde?world.foes.flatMap((f,i)=>f.generation?[[i,f.p.i,f.dx,f.dz,f.generation]]:[]):undefined,
      hp:world?.foes.map(f=>f.hp),used:world?.blocks.map(b=>!!b.used),
      // 0 = waiting to be collected, -1 = gone for good, otherwise the race-clock respawn time.
      items:world?.items.map(a=>a.got?(a.back||-1):0)}
  }
  const emit=()=>broadcast(room())
  function lobby(){
    phase='lobby';start=end=0;world=result=turn=null
    for(const p of players.values())initPlayer(p)
  }
  function begin(){
    round++;phase='racing';start=Date.now()+3850;end=0;turn=result=null
    seed=mode==='battle'?0:newSeed()
    if(mode!=='coop')tier=0
    world=generate(course,players.size,mode,{seed,tier,map});lastTick=start
    for(const [i,p] of current().entries()){
      initPlayer(p)
      if(mode==='battle'||world.horde){
        p.side=SIDES[i]
        const {x,y,z,yaw}=world.flat?deployment(p.side,!!world.horde):spawnPoint(p.side)
        Object.assign(p.state,{pos:[x,y,z],yaw})
        p.tagUntil=start+1200
      }
    }
    emit()
  }
  function endCheck(){
    if(phase!=='racing')return false
    const team=current(),standing=team.filter(p=>p.lives>0)
    if(world.horde){
      if(standing.length)return false
      result={win:false,wave:world.horde.wave,kills:world.horde.kills}
    }else if(mode==='battle'){
      if(standing.length>1)return false
      result={winner:standing[0]?.id,win:true}
    }else if(mode==='coop'){
      if(team.length&&standing.length===team.length&&team.some(p=>p.finish===null))return false
      result={win:team.length>0&&team.every(p=>p.finish!==null),failed:team.find(p=>!p.lives)?.id}
    }else{
      if((!end||Date.now()<end)&&standing.some(p=>p.finish===null))return false
      const first=team.filter(p=>p.finish!==null).sort((a,b)=>a.finish-b.finish)[0]
      result={win:!!first,winner:first?.id}
    }
    phase='results';return true
  }
  function drop(p){
    if(!p||players.get(p.id)!==p)return
    if(p.ws)p.ws.player=null
    clearTimeout(p.expire);players.delete(p.id)
    if(leader===p.id)leader=(live()[0]??current()[0])?.id??null
    if(!players.size){lobby();emit();onEmpty();return}
    else if(phase==='racing'&&start>Date.now()&&mode==='battle'&&players.size<2)lobby()
    else endCheck()
    emit()
  }
  function join(ws,m){
    const error=message=>send(ws,{type:'error',message})
    if(ws.player)return
    let p=m.token&&current().find(x=>!x.ws&&m.token===x.token)
    if(!p){
      if(players.size>=cap())return error('All spots are taken.')
      if(phase==='racing')return error('This round is under way. You can join as soon as it ends.')
      const id=[0,1,2,3].find(n=>!players.has(n))
      p={id,name:safeName(m.name,id),token:randomBytes(24).toString('hex')}
      initPlayer(p)
      players.set(id,p)
      if(leader===null)leader=id
    }
    clearTimeout(p.expire);p.ws=ws;ws.player=p
    send(ws,{type:'you',id:p.id,token:p.token,room:code,restore:p.state})
    emit()
  }
  function checkPads(now){
    if(mode!=='coop'||now<start)return
    const gate=world.gates.find(g=>!g.linked)
    if(!gate)return
    const standing=live().filter(p=>p.ready<=now&&p.state.ground&&p.lives&&!p.state.down&&now-p.lastMove<600)
    const pads=[-1,1].reduce((mask,side,i)=>mask|(standing.some(p=>onPad(p.state.pos,gate.p,side))?1<<i:0),0)
    // A lone soldier only has to hold one pad.
    const linked=players.size===1?pads>0:pads===3
    if(linked&&gate.guard.hp===0){
      gate.since??=now
      if(now-gate.since>=450)gate.linked=true
    }else gate.since=null
    if(gate.pads!==pads||gate.linked){gate.pads=pads;emit()}
  }
  function lose(p,now){
    p.lives--;p.state.heart=0;p.state.down=true;p.state.shield=0
    p.ready=now+downTime(mode)*1000
    p.tagUntil=p.ready+(mode==='battle'?1700:1300)
    endCheck();emit()
  }
  function handle(ws,m){
    const now=Date.now()
    const p=ws.player
    if(!p)return
    if(m.type==='leave'){drop(p);send(ws,{type:'left'});return}
    if(p.id===leader){
      if(m.type==='select'&&phase==='lobby'){
        if(typeof m.mode==='string'&&Object.hasOwn(MODES,m.mode))mode=m.mode
        if(Number.isInteger(m.map)&&arenas[m.map])map=m.map
        if(mode==='zombies'&&!map)map=1
        if(Number.isInteger(m.course)&&courses[m.course])course=m.course
        tier=0
        if(typeof m.tags==='boolean')tags=m.tags
        emit();return
      }
      if(m.type==='start'&&phase==='lobby'&&enough()){
        tier=0;begin();return
      }
      if(m.type==='again'&&phase==='results'&&enough()){
        if(mode==='coop'&&result.win){course=(course+1)%courses.length;tier++}
        begin();return
      }
      if(m.type==='return'&&phase!=='lobby'){lobby();emit();return}
    }
    if(phase!=='racing'||m.round!==round||p.finish!==null||now<start||!p.lives||p.ready>now)return
    const state=p.state,battle=mode==='battle',coop=mode==='coop'
    if(m.type==='lost'){
      if(m.lives!==p.lives||(battle&&!m.fall))return
      // Zombies: a fallen player's weapons stay where the host last saw them,
      // capped at what each weapon can hold.
      if(world.horde&&m.stock&&typeof m.stock==='object'){
        const stock=Object.fromEntries(WEAPONS.slice(1).map(w=>[w.id,Math.max(0,Math.min(w.max,Math.floor(Number(m.stock[w.id])||0)))]))
        cache(world,vector(state.pos),stock)
      }
      lose(p,now)
      return
    }
    if(m.type==='move'){
      const {pos,yaw,pitch,speed,aim,heart,points}=m
      if(!point(pos)||![yaw,pitch,speed,aim,heart,points].every(Number.isFinite)||
          Math.abs(pos[0])>50||pos[1]<-22||pos[1]>45||pos[2]>(world.flat?30:25)||pos[2]<world.goal.z-25)return
      if(world.flat&&pos[1]<-.02)return
      if(world.operation){
        if(Math.abs(pos[0])>world.level.width/2||pos[2]>6.5||pos[2]<world.goal.z-6.5)return
        if(world.solids.some(b=>pos[1]<b.top-.01&&pos[1]+1.95>b.bottom&&
          Math.abs(pos[0]-b.x)<b.w/2&&Math.abs(pos[2]-b.z)<b.l/2))return
      }else if(world.flat&&(Math.abs(pos[0])>24||Math.abs(pos[2])>29))return
      if(world.gates.some(g=>(g.guard.hp>0||(coop&&!g.linked))&&pos[2]<g.p.z-2.15))return
      p.lastMove=now
      // A player who has just come back may ask the horde or the guards to hang back,
      // but only for a few seconds after they reappear.
      if(state.down&&!m.down)p.upAt=now
      const safe=!!((world.horde||world.guards)&&m.safe&&!m.down&&now-(p.upAt??-Infinity)<SAFE.time*1000+1500)
      p.state={pos,safe,yaw:yaw%6.28318530718,pitch:Math.max(-1.5,Math.min(1.5,pitch)),
        speed:Math.min(1,Math.abs(speed)),ground:!!m.ground,aim:Math.min(1,Math.abs(aim)),
        heart:battle?(state.heart||3):Math.min(3,Math.max(0,Math.round(heart))),points:Math.round(Math.min(999999,Math.abs(points))),down:!!m.down,
        // In battle the host owns shields. Elsewhere they only decorate teammates.
        shield:battle?(state.down&&!m.down?0:state.shield):Math.min(SHIELD,Math.max(0,Math.round(m.shield)||0)),
        weapon:WEAPONS[m.weapon]?m.weapon:0}
      if(battle||world.horde)return
      if(!p.check&&Math.abs(pos[2]-world.checkpoint.z)<6.5&&Math.abs(pos[0]-world.checkpoint.x)<6)p.check=true
      if(p.check&&m.ground)for(const q of world.platforms){
        if((q.check||q.end)&&p.post<q.i&&Math.abs(pos[0]-q.x)<q.w/2+.3&&
           Math.abs(pos[2]-q.z)<q.l/2+.3&&Math.abs(pos[1]-q.y)<.4)p.post=q.i
      }
    }else if(m.type==='finish'&&!battle&&!world.horde){
      const gate=world.goal
      if(!p.check||Math.abs(state.pos[0]-gate.x)>3||Math.abs(state.pos[2]-gate.z)>1.7||
         Math.abs(state.pos[1]-gate.y)>4.2||world.boss.hp>0||world.gates.some(g=>g.guard.hp||(coop&&!g.linked)))return
      p.finish=now-start
      if(!coop&&!end)end=now+30000
      endCheck();emit()
    }else if(m.type==='item'&&Number.isInteger(m.i)){
      // Coins, crystals and power-ups are shared. The first valid claim wins.
      const a=world.items[m.i]
      if(!a)return
      const clock=4+(now-start)/1000
      if(a.got&&a.back&&clock>=a.back){a.got=false;a.back=0}
      const slack=3.6+Math.abs(a.p.move||0)+Math.abs(a.p.lift||0)+Math.abs(a.p.slide||0)
      if(a.got||dist([a.p.x+a.dx,a.p.y+a.h,a.p.z+a.dz],state.pos)>slack){
        send(ws,{type:'item',round,i:m.i,id:null,got:!!a.got,back:a.back||0});return
      }
      a.got=true
      a.back=a.power?clock+(battle?RESPAWN.battle:a.arena?RESPAWN.arena:RESPAWN.course):0
      if(battle&&a.type==='shield')state.shield=SHIELD
      broadcast({type:'item',round,i:m.i,id:p.id,back:a.back},true)
    }else if(m.type==='blast'){
      // Rockets report where they burst, which can be far from the shooter by then.
      const kind=['bubble','scatter','lance','rocket','punch'].includes(m.kind)?m.kind:'bubble'
      if(!point(m.from)||!point(m.to)||dist(m.from,state.pos)>(kind==='rocket'?32:5)||dist(m.from,m.to)>48||now-p.lastBlast<58)return
      p.lastBlast=now
      const other=players.get(m.target)
      const contact=!world.horde&&other&&other!==p&&other.ws&&other.lives&&other.finish===null&&!other.state.down&&
        other.ready<=now&&dist(other.state.pos,m.to)<(kind==='rocket'?3.9:3.1)
      const clear=contact&&!blocked(world,kind==='rocket'?vector(m.from):vector(state.pos,1.95),
        kind==='rocket'?vector(m.to):vector(other.state.pos,1.35))&&
        (kind!=='rocket'||!blocked(world,vector(m.to),vector(other.state.pos,1)))
      const heal=coop&&clear&&other.state.heart<3&&p.healUntil<=now
      const hit=!coop&&clear&&(battle||tags&&now-start>2500)&&other.tagUntil<now
      if(heal){other.state.heart++;p.healUntil=now+5000;p.helps++}
      let absorbed=false
      if(hit){
        other.tagUntil=now+(battle?740:1580)
        if(battle&&other.state.shield>0){other.state.shield--;absorbed=true}
        else if(battle)other.state.heart=Math.max(0,other.state.heart-Math.max(1,Math.min(2,Math.floor(m.power)||1)))
      }
      broadcast({type:'blast',id:p.id,from:m.from,to:m.to,target:hit||heal?other.id:null,kind,absorbed,
        heal:!!heal,heart:hit||heal?other.state.heart:null,shield:hit?other.state.shield:null,round},true)
      if(battle&&hit&&other.state.heart<=0)lose(other,now)
    }else if(!battle&&m.type==='damage'&&Number.isInteger(m.i)){
      const f=world.foes[m.i]
      if(!f||f.generation!==m.generation)return
      const orb=Number.isInteger(m.orb)?m.orb:-1
      if(!world.horde){
        const time=4+(now-start)/1000
        if(f.spec)bossPose({time,pos:vector(state.pos),heat:course+.4*tier},f)
        else if(!f.soldier)creaturePose(f,time)
      }
      const target=f.spec&&orb>=0&&orb<=2?f.orbs[orb]:{x:f.x,y:f.y+f.r,z:f.z}
      // A moving soldier is judged by where the shooter could have seen it: now
      // or a moment ago, body or head.
      const eye=vector(state.pos,1.95)
      if(!m.stomp&&(f.soldier?![[f.x,f.z],...f.trail].some(([x,z])=>exposed(world,eye,{x,z})):blocked(world,eye,target)))return
      if(dist([f.x,f.y,f.z],state.pos)>(f.spec?(m.stomp?10:29):(m.stomp?10:49)))return
      if(coop&&orb>=0&&turn===p.id&&players.size>1)return
      if(f.spec&&world.gates.some(g=>g.guard.hp||(coop&&!g.linked)))return
      if(!strike(f,!!m.stomp,orb,Math.max(1,Math.min(5,Math.floor(m.power)||1))))return
      if(coop&&orb>=0)turn=f.mask?p.id:null
      if(!f.hp){
        f.dead=true;p.kills++
        if(world.horde){world.horde.kills++;detonate(world,f)}
      }
      broadcast({type:'damage',generation:f.generation,i:m.i,stomp:!!m.stomp,id:p.id,hp:f.hp,stage:f.stage,mask:f.mask,orb,turn,round},true)
    }else if(m.type==='block'&&Number.isInteger(m.i)){
      const b=world.blocks[m.i]
      if(!b||b.used||dist([b.x,b.y,b.z],state.pos)>46)return
      b.used=true;broadcast({type:'block',id:p.id,i:m.i,round},true)
    }
  }
  function watch(ws){
    if(ws.room&&ws.room!==api)ws.room.unwatch(ws)
    ws.room=api;watchers.add(ws);send(ws,room())
  }
  // A dropped connection keeps its seat for nine seconds so a refresh can rejoin.
  function unwatch(ws){
    watchers.delete(ws)
    if(ws.room===api)ws.room=null
    const p=ws.player
    if(!p||ws!==p.ws)return
    p.ws=null;ws.player=null;emit()
    p.expire=setTimeout(()=>drop(p),9000)
    p.expire.unref?.()
  }
  function tick(){
    if(phase!=='racing')return
    if(endCheck()){emit();return}
    const now=Date.now()
    checkPads(now)
    if(now>lastTick&&!world.battle){
      const team=live().filter(p=>p.lives&&!p.state.down&&p.finish===null).map(p=>({id:p.id,...vector(p.state.pos),safe:p.state.safe}))
      if(world.horde)advance(world,Math.min(.12,(now-lastTick)/1000),team)
      else{
        // Match the moving platforms and timed shutters seen by the clients.
        platforms({course:world,time:4+(now-start)/1000,pos:team[0]||{x:0,z:0}},0)
        const data=reinforce(world,(now-start)/1000,team)
        if(data)broadcast({type:'patrol',round,data},true)
        if(world.guards)advanceGuards(world,Math.min(.12,(now-lastTick)/1000),team)
      }
      lastTick=now
    }
    broadcast({type:'frame',round,now,guards:world.guards?guardFrame(world,live().map(p=>vector(p.state.pos))):undefined,swarm:world.horde?swarmFrame(world):undefined,racers:live().map(p=>({id:p.id,...p.state,lives:p.lives,safeUntil:p.tagUntil}))},true)
  }
  function close(){
    for(const p of players.values())clearTimeout(p.expire)
    for(const s of watchers){send(s,{type:'closed',code});s.room=null;s.player=null}
    watchers.clear()
  }
  const api={code,watch,unwatch,join,handle,tick,close,get size(){return players.size},
    get open(){return phase==='lobby'&&players.size<cap()}}
  return api
}
