// The soldiers on the ground missions. They patrol, spot you, call out to each
// other, strafe, flank, duck behind cover and hunt you through doorways.
// Solo runs this locally. Online the host runs it and sends everyone the result.
import {blocked} from './solids.js'

// speed: metres a second at a run. near/far: the range they like to fight at.
// burst, gap, rest: rounds, seconds between them, seconds between bursts.
// spread: aim error in radians. leash: how far from their post they will chase.
export const GUARDS={
  rifleman:{speed:4.9,near:6,far:14,burst:3,gap:.13,rest:[1.2,2.1],bullet:24,spread:.045,leash:52},
  gunner:{speed:3.7,near:5,far:11,burst:6,gap:.1,rest:[2,2.9],bullet:21,spread:.095,leash:44},
  officer:{speed:5.1,near:8,far:17,burst:2,gap:.17,rest:[1.1,1.7],bullet:28,spread:.026,leash:30}
}
// They see ahead of them out to `sight`, and notice anyone within `hear` even
// through a wall. A guard who spots you alerts others within `shout`.
export const SENSES={sight:31,hear:6.5,shout:14,forget:11}
const PAD=.45,EYE=1.5,MUZZLE=1.41
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const turn=(from,to,max)=>{
  const d=Math.atan2(Math.sin(to-from),Math.cos(to-from))
  return from+clamp(d,-max,max)
}
function stream(seed){
  let a=seed>>>0
  return ()=>{
    a=a+0x6d2b79f5|0
    let t=Math.imul(a^a>>>15,1|a)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}

// --- Finding a way around. A metre grid per map, shared by every round on it.
const W=81,L=280,left=-40,back=10
const cell=(x,z)=>Math.round(x)-left+(back-Math.round(z))*W
const grids=new Map()
function grid(c){
  if(grids.has(c.operation))return grids.get(c.operation)
  const free=new Uint8Array(W*L),bands=[]
  // Walls by eight-metre band, so movement only looks at what is close.
  for(let i=0;i<=L/8;i++){
    const z=back-i*8
    bands.push(c.walls.filter(b=>b.z+b.l/2+1>z-8&&b.z-b.l/2-1<z))
  }
  for(let j=0;j<L;j++)for(let i=0;i<W;i++){
    const x=i+left,z=back-j
    if(Math.abs(x)<c.level.width/2&&z<6&&z>c.goal.z-6&&
      c.walls.every(b=>Math.abs(x-b.x)>b.w/2+.5||Math.abs(z-b.z)>b.l/2+.5))free[i+j*W]=1
  }
  const g={free,bands}
  grids.set(c.operation,g)
  return g
}
const shut=(c,g)=>g.guard.hp>0||c.coop&&!g.linked
function walls(c,z){
  const near=grid(c).bands[clamp(Math.floor((back-z)/8),0,L/8)]
  return near
}
// Can a guard stand here?
function open(c,x,z){
  for(const b of walls(c,z))if(Math.abs(x-b.x)<b.w/2+PAD&&Math.abs(z-b.z)<b.l/2+PAD)return false
  for(const g of c.gates)if(Math.abs(z-g.p.z+2.53)<1&&Math.abs(x-g.p.x)<3&&shut(c,g))return false
  return true
}
// Can a guard walk straight from a to b?
function straight(c,a,b){
  const n=Math.max(1,Math.ceil(flat(a,b)/.3))
  for(let i=1;i<=n;i++)if(!open(c,a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false
  return true
}
const reach=(c,a,v)=>!blocked(c,{x:a.x,y:.5,z:a.z},{x:v%W+left,y:.5,z:back-Math.floor(v/W)})
// Steps to a goal from everywhere around it. All the guards after the same
// player share one of these.
function field(c,key,goal){
  const h=c.guards,at=cell(goal.x,goal.z),old=h.fields.get(key)
  if(old&&(h.time-old.made<.3||old.at===at&&h.time-old.made<1.5))return old.steps
  const {free}=grid(c),steps=old?.steps??new Int16Array(W*L),queue=[]
  steps.fill(-1)
  const closed=new Set()
  for(const g of c.gates)if(shut(c,g))closed.add(back-Math.round(g.p.z-2.53))
  // Only squares on the goal's own side of a wall count as having arrived.
  for(const o of [0,1,-1,W,-W,W+1,W-1,1-W,-W-1])if(free[at+o]&&reach(c,goal,at+o)){steps[at+o]=0;queue.push(at+o)}
  for(let q=0;q<queue.length&&q<9000;q++){
    const v=queue[q]
    for(const o of [1,-1,W,-W]){
      const n=v+o
      if(n<0||n>=W*L||!free[n]||steps[n]>=0||closed.has(Math.floor(n/W)))continue
      steps[n]=steps[v]+1;queue.push(n)
    }
  }
  h.fields.set(key,{at,made:h.time,steps})
  return steps
}
// The next point to walk to: as far along the way as can be reached directly.
function next(c,f,key,goal){
  if(flat(f,goal)<16&&straight(c,f,goal))return {x:goal.x,z:goal.z}
  const steps=field(c,key,goal)
  let v=-1,best=Infinity
  for(const o of [0,1,-1,W,-W,W+1,W-1,1-W,-W-1]){
    const n=cell(f.x,f.z)+o
    if(steps[n]>=0&&steps[n]<best&&reach(c,f,n)){best=steps[n];v=n}
  }
  if(v<0)return null
  let spot=null
  for(let i=0;i<9;i++){
    const p={x:v%W+left,z:back-Math.floor(v/W)}
    if(!spot||straight(c,f,p))spot=p
    else break
    const n=[1,-1,W,-W].map(o=>v+o).find(n=>steps[n]>=0&&steps[n]<steps[v])
    if(n===undefined)break
    v=n
  }
  return spot
}

// --- What a guard can see. Low cover hides the body but not the head.
const visible=(c,f,t)=>{
  const eye={x:f.x,y:EYE,z:f.z}
  return !blocked(c,eye,{x:t.x,y:t.y+1.2,z:t.z})||!blocked(c,eye,{x:t.x,y:t.y+1.85,z:t.z})
}
// The same from the other side: can this player hit that guard?
export function exposed(c,eye,f){
  return !blocked(c,eye,{x:f.x,y:1,z:f.z})||!blocked(c,eye,{x:f.x,y:1.72,z:f.z})
}

export function garrison(c,seed){
  c.guards={time:0,shots:[],serial:0,roll:stream(seed||1),fields:new Map(),tracks:new Map()}
  for(const f of c.foes)if(f.soldier)brief(f)
}
// A fresh guard at a post. Reinforcements arrive already looking for you.
export function brief(f,hunting=false){
  Object.assign(f,{alert:hunting,target:null,seen:false,lost:0,think:0,cool:1.2,burst:0,shotIn:0,
    plan:null,planFor:0,hide:0,ducking:false,flinch:0,steady:0,was:f.hp,wait:1,firing:0,charge:0,yaw:f.yaw??f.phase,
    run:0,stride:0,step:0,tx:null,tz:null,trail:[]})
}

export function advanceGuards(c,dt,team){
  const h=c.guards
  if(!h||dt<=0)return
  const roll=h.roll
  h.time+=dt
  h.shots=h.shots.filter(o=>h.time-o.born<.6)
  const between=(a,b)=>a+(b-a)*roll()
  // Later maps and higher tiers bring sharper soldiers.
  const skill=['Regular','Veteran','Elite'].indexOf(c.level.difficulty)+.25*(c.tier||0)
  // Which way each player is moving, for leading shots.
  for(const p of team){
    const t=h.tracks.get(p.id)??{x:p.x,z:p.z,vx:0,vz:0}
    const k=1-Math.exp(-7*dt),vx=(p.x-t.x)/dt,vz=(p.z-t.z)/dt
    if(Math.hypot(vx,vz)<16){t.vx+=(vx-t.vx)*k;t.vz+=(vz-t.vz)*k}
    t.x=p.x;t.z=p.z;h.tracks.set(p.id,t)
  }
  const targets=team.filter(p=>!p.safe)
  const squad=c.foes.filter(f=>f.soldier&&f.hp>0)
  const shooting=id=>squad.reduce((n,f)=>n+(f.burst>0&&f.target===id?1:0),0)
  const limit=2+(skill>=1.75?1:0)
  function spot(f,t,call=true){
    if(!f.alert){f.alert=true;f.cool=Math.max(.35,between(.55,.95)-.1*skill);f.plan=null}
    f.target=t.id;f.lost=0
    if(call)for(const o of squad)if(o!==f&&!o.alert&&flat(o,f)<SENSES.shout){spot(o,t,false);o.cool+=.3}
  }
  for(const f of squad){
    const kind=GUARDS[f.kind]
    f.flinch=Math.max(0,f.flinch-dt);f.steady=Math.max(0,f.steady-dt)
    f.trail.push([f.x,f.z]);if(f.trail.length>6)f.trail.shift()
    if(!team.some(p=>Math.abs(p.z-f.z)<70))continue
    const nearest=targets.length?targets.reduce((a,b)=>flat(a,f)<flat(b,f)?a:b):null
    // Being shot staggers them for a moment, spoils their aim and gives you away.
    if(f.hp<f.was){
      if(nearest)spot(f,nearest)
      if(!f.steady){f.flinch=f.keeper||f.kind==='gunner'?.16:.3;f.steady=1.3;f.burst=0;f.cool=Math.max(f.cool,.45)}
      if(!f.hide&&roll()<.45)takeCover(f,nearest)
    }
    f.was=f.hp
    f.think-=dt
    if(f.think<=0){
      f.think=.14+.08*roll()
      f.seen=false
      for(const t of [...targets].sort((a,b)=>flat(a,f)-flat(b,f))){
        const d=flat(t,f)
        if(d>SENSES.sight+4*skill)break
        const ahead=Math.sin(f.yaw)*(t.x-f.x)+Math.cos(f.yaw)*(t.z-f.z)
        if(!f.alert&&d>SENSES.hear&&(ahead<d*.25||!visible(c,f,t)))continue
        if(f.alert&&!visible(c,f,t))continue
        spot(f,t);f.seen=visible(c,f,t);break
      }
    }
    const target=targets.find(t=>t.id===f.target)??(f.alert?nearest:null)
    if(target)f.target=target.id
    if(f.alert){
      f.lost=f.seen?0:f.lost+dt
      if(!target?f.lost>1:f.lost>SENSES.forget){f.alert=false;f.seen=false;f.burst=0;f.plan=null;f.wait=0}
    }
    let goal=null,pace=1,look=null
    if(!f.alert){
      // On patrol: stroll around the post, stopping to look about.
      if(flat(f,f.p)>5.5)goal=next(c,f,'post'+f.p.i,f.p),pace=.75
      else if(f.plan&&flat(f,f.plan)>.25)goal=f.plan,pace=.36
      else if((f.wait-=dt)<=0){
        f.plan=null
        const a=roll()*Math.PI*2,r=between(1.5,4.5),p={x:f.p.x+Math.sin(a)*r,z:f.p.z+Math.cos(a)*r}
        if(straight(c,f,p)){f.plan=p;f.wait=between(1,3)}
        else{f.wait=.4;f.glance=f.yaw+between(-1.2,1.2)}
      }else if(f.glance!=null)look=f.glance
    }else if(target){
      const d=flat(f,target)
      if(f.seen||d<9)look=Math.atan2(target.x-f.x,target.z-f.z)
      f.planFor-=dt
      // Reaching cover, or being cut off from it, ends the dash.
      if(f.ducking&&(!f.plan||flat(f,f.plan)<.3)){f.ducking=false;f.plan=null;f.planFor=0;f.seen=false;f.think=0}
      if(f.plan&&flat(f,f.plan)<.3){f.plan=null;f.planFor=Math.min(f.planFor,.15)}
      // Behind cover they wait a moment, unless you come round after them.
      if(!f.ducking)f.hide=f.seen?0:Math.max(0,f.hide-dt)
      if(f.ducking)goal=f.plan,pace=1.15
      else if(f.hide>0)goal=null
      else if(!f.seen){
        // Lost sight of you: come and find you, unless that leads too far from the post.
        f.plan=null;f.planFor=0
        if(flat(target,f.p)<kind.leash)goal=next(c,f,target.id,target),pace=1.1
        else if(flat(f,f.p)>kind.leash)goal=next(c,f,'post'+f.p.i,f.p)
      }else{
        if(!f.plan&&f.planFor<=0)manoeuvre(f,target,d)
        goal=f.plan;pace=f.burst?.5:.92
      }
      shoot(f,target,d)
    }
    if(f.flinch)goal=null
    walk(f,goal,kind.speed*pace,look)
  }
  // Pick somewhere to go that keeps them moving and at the range they like.
  function manoeuvre(f,t,d){
    const kind=GUARDS[f.kind],a=Math.atan2(f.x-t.x,f.z-t.z)
    f.planFor=between(.7,1.5);f.side??=roll()<.5?1:-1
    if(roll()<.35)f.side*=-1
    const near=d<kind.near,far=d>kind.far
    for(const side of [f.side,-f.side]){
      // Circle around you, closing in or backing off on the way.
      const swing=side*between(2.4,4.8)/Math.max(4,d)
      const r=far?d-between(2.5,5):near?d+between(1.5,3.5):d+between(-2.2,1.2)
      const p={x:t.x+Math.sin(a+swing)*r,z:t.z+Math.cos(a+swing)*r}
      if(straight(c,f,p)){f.side=side;f.plan=p;return}
    }
    if(far)f.plan=next(c,f,t.id,t)
    f.planFor=.35
  }
  // The closest spot out of your sight that they can run straight to.
  function takeCover(f,t){
    if(!t)return false
    let best=null,cost=Infinity
    const eye={x:t.x,y:t.y+1.95,z:t.z},start=roll()*6.3
    for(let i=0;i<14;i++){
      const a=start+i*2.4,r=1.6+i*.38,p={x:f.x+Math.sin(a)*r,z:f.z+Math.cos(a)*r}
      const price=r-.25*Math.min(8,flat(p,t))
      if(price>=cost||!straight(c,f,p)||exposed(c,eye,p))continue
      best=p;cost=price
    }
    if(!best)return false
    f.plan=best;f.ducking=true;f.hide=between(1,1.9);f.planFor=0;f.burst=0
    return true
  }
  function shoot(f,t,d){
    const kind=GUARDS[f.kind]
    if(f.flinch)return
    if(!f.burst){
      if(!f.seen||f.ducking)return
      f.cool-=dt
      const facing=Math.cos(Math.atan2(t.x-f.x,t.z-f.z)-f.yaw)
      if(f.cool>0||facing<.94||d>SENSES.sight+2||shooting(t.id)>=limit)return
      f.burst=kind.burst;f.shotIn=0
      f.lead=between(.25,1.05)
    }
    f.shotIn-=dt
    if(f.shotIn>0)return
    f.shotIn+=kind.gap;f.burst--
    const from={x:f.x+Math.sin(f.yaw)*.5,y:MUZZLE,z:f.z+Math.cos(f.yaw)*.5}
    const track=h.tracks.get(t.id),time=d/kind.bullet*f.lead
    const spread=kind.spread*(1-.13*Math.min(3,skill)),wide=()=>(roll()+roll()-1)*spread
    const x=t.x+track.vx*time-from.x,z=t.z+track.vz*time-from.z,y=t.y+1.2-from.y
    const a=Math.atan2(x,z)+wide(),up=Math.atan2(y,Math.hypot(x,z))+wide()*.6
    h.shots.push({id:++h.serial,i:c.foes.indexOf(f),...from,
      vx:Math.sin(a)*Math.cos(up)*kind.bullet,vy:Math.sin(up)*kind.bullet,vz:Math.cos(a)*Math.cos(up)*kind.bullet,born:h.time})
    if(!f.burst){
      f.cool=between(...kind.rest)*(1-.09*Math.min(4,skill))
      // Some duck out of sight to reload; the rest move to a new angle.
      f.planFor=0;f.plan=null
      if(roll()<.3)takeCover(f,t)
    }
  }
  function walk(f,goal,speed,look){
    let dx=0,dz=0
    if(goal){
      dx=goal.x-f.x;dz=goal.z-f.z
      const d=Math.hypot(dx,dz)
      speed=Math.min(speed,d/dt)
      if(d>1e-6){dx/=d;dz/=d}else dx=dz=0
    }
    // Keep out of each other's way and off the players.
    let push=0
    for(const o of squad)if(o!==f){
      const gap=flat(f,o)
      if(gap>.001&&gap<1.3){dx+=(f.x-o.x)/gap*(1.3-gap);dz+=(f.z-o.z)/gap*(1.3-gap);push=1}
    }
    // They keep a little distance once they see you, but will come right round a
    // corner to get there.
    const room=f.seen||!f.alert?2.1:1.25
    for(const p of team){
      const gap=flat(f,p)
      if(gap>.001&&gap<room&&p.y<1.8){dx+=(f.x-p.x)/gap*(room-gap)*1.6;dz+=(f.z-p.z)/gap*(room-gap)*1.6;push=1}
    }
    const size=Math.hypot(dx,dz)
    if(size>1){dx/=size;dz/=size}
    const step=(goal?speed:push?1.8:0)*dt,x=f.x+dx*step,z=f.z+dz*step
    const ox=f.x,oz=f.z
    if(step&&size){
      if(open(c,x,z)){f.x=x;f.z=z}
      else if(open(c,x,f.z))f.x=x
      else if(open(c,f.x,z))f.z=z
      else{f.plan=null;f.planFor=0}
    }
    if(goal&&flat(f,{x:ox,z:oz})<step*.2){f.plan=null;f.planFor=Math.min(f.planFor,.1)}
    if(look==null&&goal)look=Math.atan2(dx,dz)
    if(look!=null)f.yaw=turn(f.yaw,look,dt*(f.alert?8:3.5))
  }
}

// --- Over the wire. Everyone near the action gets the same guards and rounds.
const cm=n=>Math.round(n*100)
export function guardFrame(c,team){
  const h=c.guards,rows=[]
  c.foes.forEach((f,i)=>{
    if(f.soldier&&f.hp>0&&(!team.length||team.some(p=>Math.abs(p.z-f.z)<75)))
      rows.push([i,f.generation||0,cm(f.x),cm(f.z),cm(Math.atan2(Math.sin(f.yaw),Math.cos(f.yaw))),f.alert?1:0])
  })
  return {rows,shots:h.shots.map(o=>[o.id,o.i,cm(o.x),cm(o.y),cm(o.z),cm(o.vx),cm(o.vy),cm(o.vz),cm(h.time-o.born)])}
}
export function syncGuards(c,{rows,shots}){
  for(const [i,id,x,z,yaw,alert] of rows){
    const f=c.foes[i]
    if(!f?.soldier||(f.generation||0)!==id)continue
    // First sight of this guard, or a big jump: go straight there.
    if(f.tx==null||Math.hypot(x/100-f.x,z/100-f.z)>4){f.x=x/100;f.z=z/100;f.yaw=yaw/100}
    f.tx=x/100;f.tz=z/100;f.tyaw=yaw/100;f.alert=!!alert
  }
  c.guards.shots=shots.map(([id,i,x,y,z,vx,vy,vz,age])=>({id,i,x:x/100,y:y/100,z:z/100,vx:vx/100,vy:vy/100,vz:vz/100,age:age/100}))
}
