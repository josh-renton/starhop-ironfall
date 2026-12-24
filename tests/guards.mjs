import assert from 'node:assert/strict'
import {Game,STAMINA} from '../hop/game.js'
import {courses,platformCount,generate} from '../hop/levels.js'
import {advanceGuards,guardFrame,syncGuards,exposed,GUARDS} from '../hop/guards.js'
import {reinforce,deployPatrol} from '../hop/creatures.js'
import {blocked} from '../hop/solids.js'

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const soldiers=c=>c.foes.filter(f=>f.soldier)
const sees=(c,f,p)=>!blocked(c,{x:f.x,y:1.5,z:f.z},{x:p.x,y:1.2,z:p.z})
const inWall=(c,f)=>c.walls.some(b=>Math.abs(f.x-b.x)<b.w/2+.3&&Math.abs(f.z-b.z)<b.l/2+.3)
const clear=(c,x,z)=>c.walls.every(b=>Math.abs(x-b.x)>b.w/2+.7||Math.abs(z-b.z)>b.l/2+.7)
// Only the listed soldiers take part.
function only(c,...keep){for(const f of soldiers(c))if(!keep.includes(f)){f.hp=0;f.dead=true}}
const run=(c,seconds,team,each=()=>{})=>{
  for(let i=0;i<seconds*30;i++){advanceGuards(c,1/30,team);each(i)}
}

for(let index=platformCount;index<courses.length;index++){
  const name=courses[index].name,make=(seed=5)=>generate(index,1,'solo',{seed})
  // Unaware, they stroll around their post without firing, and never into walls.
  let c=make()
  const far={id:0,x:0,y:0,z:-60,safe:true}
  const start=soldiers(c).map(f=>({x:f.x,z:f.z})),strolled=new Set()
  run(c,12,[far],()=>soldiers(c).forEach((f,i)=>{
    assert.ok(!inWall(c,f),name+': patrol stays out of walls')
    if(gap(f,start[i])>.8)strolled.add(i)
    if(gap(f,far)>8)assert.ok(gap(f,f.p)<6.5,'stays near the post')
  }))
  assert.ok(strolled.size>=4,name+': guards stroll, '+strolled.size+' moved')
  assert.equal(c.guards.serial,0,'nobody fires at a protected player')

  // Find a guard and an open spot in front of them, then step out.
  c=make()
  let f,me
  search:for(const s of soldiers(c))for(let a=0;a<6.2;a+=.2){
    const p={x:s.x+Math.sin(a)*11,z:s.z+Math.cos(a)*11}
    if(p.z<4&&Math.abs(p.x)<c.level.width/2-2&&clear(c,p.x,p.z)&&sees(c,s,p)&&!s.keeper){f=s;me={id:0,...p,y:0};break search}
  }
  assert.ok(f,name+' has an open firing lane')
  only(c,f);f.yaw=Math.atan2(me.x-f.x,me.z-f.z)
  const from={x:f.x,z:f.z};let travelled=0,last={...from},first=0
  run(c,8,[me],i=>{
    travelled+=gap(f,last);last={x:f.x,z:f.z}
    if(!first&&c.guards.serial)first=(i+1)/30
    assert.ok(!inWall(c,f))
  })
  assert.ok(f.alert,'spots a player in plain view')
  assert.ok(travelled>8,name+': keeps moving in a fight, '+travelled.toFixed(1)+' m')
  assert.ok(first>.3&&first<3,'opens fire soon but not at once: '+first.toFixed(2)+'s')
  assert.ok(c.guards.serial>=GUARDS[f.kind].burst*2,'fires in bursts')
  assert.equal(f.charge,0,'no warning ring before a shot')

  // Break line of sight: they come looking, around corners and through doorways.
  c=make(9)
  let hunter,hide
  hunt:for(const s of soldiers(c))for(let r=14;r<20;r+=2)for(let a=0;a<6.2;a+=.15){
    const p={x:Math.round(s.x+Math.sin(a)*r),z:Math.round(s.z+Math.cos(a)*r)}
    if(s.keeper||p.z>4||Math.abs(p.x)>c.level.width/2-3||!clear(c,p.x,p.z)||sees(c,s,p))continue
    // Both on the same side of every closed gate.
    if(c.gates.some(g=>(p.z<g.p.z-2.5)!==(s.z<g.p.z-2.5)))continue
    hunter=s;hide={id:0,...p,y:0};break hunt
  }
  assert.ok(hunter,name+' has somewhere to hide')
  for(const s of soldiers(c))if(s!==hunter&&!s.keeper){s.hp=0;s.dead=true}
  Object.assign(hunter,{alert:true,target:0})
  let found=false
  run(c,14,[hide],()=>{assert.ok(!inWall(c,hunter));found||=sees(c,hunter,hide)&&gap(hunter,hide)<18})
  assert.ok(found,name+': hunts down a hidden player')

  // Pressed against a wall with a guard right behind it, you are not safe either.
  c=make(4)
  let pair=null
  wall:for(const b of c.walls){
    if(b.top<2.5||Math.min(b.w,b.l)>1.2||Math.max(b.w,b.l)<3||Math.max(b.w,b.l)>14)continue
    const thin=b.w<b.l?'x':'z',off=Math.min(b.w,b.l)/2+.75
    const a={x:b.x,z:b.z},o={x:b.x,z:b.z};a[thin]+=off;o[thin]-=off
    if(clear(c,a.x,a.z)&&clear(c,o.x,o.z)&&!sees(c,o,a)&&a.z<3&&!c.gates.some(g=>Math.abs(g.p.z-2.5-b.z)<4)){pair=[a,o];break wall}
  }
  assert.ok(pair,name+' has a wall to press against')
  f=soldiers(c)[0];only(c,f);Object.assign(f,{...pair[1],alert:true,target:0,p:{...f.p,x:pair[1].x,z:pair[1].z}})
  let around=false
  run(c,12,[{id:0,...pair[0],y:0}],()=>{around||=sees(c,f,pair[0])})
  assert.ok(around,name+': comes round the wall')

  // Shut gates hold them back.
  for(const g of c.gates)assert.ok(g.guard.z>g.p.z-2.53,'officers stay on their side of the gate')

  // A hit staggers them and gives you away, even from behind.
  c=make();f=soldiers(c)[0];only(c,f)
  me={id:0,x:f.x,y:0,z:f.z+14};f.yaw=Math.PI
  advanceGuards(c,1/30,[me]);f.hp--
  advanceGuards(c,1/30,[me])
  assert.ok(f.alert&&f.flinch>0&&!f.burst,'being shot staggers and alerts')

  // Ducking for cover ends somewhere you cannot shoot them.
  let ducked=0
  for(let seed=1;seed<14;seed++){
    c=make(seed);f=soldiers(c)[seed%4];only(c,f)
    me={id:0,x:f.x,y:0,z:Math.min(3,f.z+10)}
    if(!sees(c,f,me))continue
    f.yaw=Math.atan2(me.x-f.x,me.z-f.z)
    run(c,9,[me],()=>{if(f.hide>0&&!f.ducking&&!exposed(c,{x:me.x,y:1.95,z:me.z},f))ducked++})
  }
  assert.ok(ducked>0,name+': guards use cover')

  // Reinforcements arrive out of sight and already hunting.
  c=make();c.nextPatrol=0
  const body=soldiers(c).find(s=>!s.keeper);body.hp=0;body.dead=true
  const team=[{id:0,x:0,y:0,z:-24}]
  const data=reinforce(c,60,team)
  if(data){
    const back=c.foes[data[0]]
    assert.ok(back.hp===back.max&&back.alert&&blocked(c,{x:0,y:1.95,z:-24},{x:back.x,y:1.5,z:back.z}),'arrives unseen and alert')
  }

  // The same guards and rounds reach every client.
  const host=make(3),client=make(3)
  me={id:0,x:0,y:0,z:-14}
  run(host,10,[me],()=>syncGuards(client,JSON.parse(JSON.stringify(guardFrame(host,[me])))))
  for(const [i,h] of host.foes.entries())if(h.soldier&&gap(h,me)<74){
    const k=client.foes[i]
    assert.ok(Math.hypot(k.tx-h.x,k.tz-h.z)<.02&&k.alert===h.alert,'client target matches the host')
  }
  assert.deepEqual(client.guards.shots.map(s=>s.id),host.guards.shots.map(s=>s.id))
  console.log('Guards on',name,'patrol, strafe, hunt, duck and stay in sync')
}

// In the game: tracers hurt, there is no stock hit effect, and a fresh life is safe.
const cues=[],impacts=[]
const g=new Game({load(){},spray(){},pulse(){},impact(...a){impacts.push(a)}},{setLevel(){},play(n){cues.push(n)}},()=>{})
g.load(platformCount);g.active=true
const target=soldiers(g.course)[0]
g.damage(target);assert.equal(cues.at(-1),'flesh')
g.damage(target,false,null,-1,9);assert.ok(target.dead&&cues.includes('splatter'))
assert.equal(impacts.length,0,'soldiers bleed instead of sparking')
const shooter=soldiers(g.course)[1]
g.course.guards.shots=[{id:1e6,i:g.course.foes.indexOf(shooter),x:g.pos.x,y:1.4,z:g.pos.z-3,vx:0,vy:0,vz:24,born:g.course.guards.time}]
g.iFrames=0;g.heart=1
for(let i=0;i<30&&!g.delay;i++)g.step(1/60)
assert.ok(cues.includes('gunfire')&&!cues.includes('danger'),'a rifle report, not a klaxon')
assert.ok(g.delay>0&&/^Killed by an? (Rifleman|Gunner|Officer)$/.test(g.cause),'names the killer: '+g.cause)
for(let i=0;i<60*8&&g.delay>0;i++)g.step(1/60)
assert.ok(g.safe>3&&!g.delay,'protected after a respawn')
const fired=g.course.guards.serial
for(let i=0;i<120;i++)g.step(1/60)
assert.equal(g.course.guards.serial,fired,'guards hold fire while you get your bearings')
console.log('Guard shots, blood, death screen and respawn protection work in the game')
