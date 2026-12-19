import {blocked} from './solids.js'
// Each entry defines a readable silhouette, a distinct threat and a counter.
export const species={
  sprout:['Grunt',2,.57,'Stomp or shoot'],
  bee:['Stinger',3,.57,'Shoot down its darts'],
  hare:['Stomper',4,.69,'Jump the landing shock wave'],
  shell:['Bunker',4,.72,'Stomp it or wait for it to open'],
  bat:['Diver',3,.63,'Sidestep the dive'],
  cap:['Spore Mine',4,.67,'Leave the marked ground'],
  owl:['Frostwing',4,.69,'Shoot the ice before it slows you'],
  puffer:['Voltfin',4,.73,'Shoot down its tracking sparks'],
  salamander:['Scorcher',5,.73,'Dodge the falling fire'],
  eye:['Watcher',5,.71,'Dodge the charged spread'],
  ghost:['Shade',3,.64,'Wait until it turns solid']
}
const decks=[
  'sprout bee hare sprout bee cap bee hare',
  'bee shell bat bee cap hare shell sprout',
  'hare ghost eye bee bat shell cap',
  'owl shell hare owl ghost bat bee',
  'eye shell hare bat eye cap shell',
  'puffer bat owl puffer ghost hare shell',
  'salamander cap bat shell salamander hare eye',
  'eye ghost puffer bat owl eye shell',
  'puffer hare ghost salamander eye owl cap shell bat'
].map(row=>row.split(' '))

export function populate(index,foes,platforms,players){
  // Keep wire indices stable, assigning species in the order encountered.
  const deck=decks[index],order=[...foes].sort((a,b)=>a.p.i-b.p.i)
  for(const [i,f] of order.entries()){
    f.kind=deck[i%deck.length]
    f.dx??=f.p.i===1?1.5:0;f.dz??=-1
    f.cool=1.05+f.p.i%3*.19
    const [name,hp,r,tip]=species[f.kind]
    Object.assign(f,{name,hp,max:hp,r,tip,charge:0,cycle:0})
  }
  const gates=[]
  let start=0
  for(const p of platforms.filter(p=>p.check)){
    const guards=order.filter(f=>f.p.i>start&&f.p.i<p.i&&!f.p.crumble&&!f.p.spring)
    const guard=guards.at(-1)
    if(!guard)throw Error('Checkpoint requires a keeper')
    guard.keeper=true
    guard.hp=guard.max+=1+Math.max(0,players-1)
    gates.push({p,guard,linked:false,pads:0})
    start=p.i
  }
  return gates
}
const clamp=x=>Math.max(0,Math.min(1,x))
// Time-based movement keeps everyone looking at the same enemy, even on rejoin.
export function creaturePose(f,time){
  const p=f.p,k=f.kind,t=time+f.phase,a=t*1.72
  const sway=Math.max(.18,Math.min(1.42,p.w*.5-.69-Math.abs(f.dx)))
  const u=(t%3.2)/3.2
  let dx=Math.sin(a)*sway,dz=0,h=0
  f.closed=false
  if(f.soldier){
    dx=.8*Math.sin(t*1.3)
    f.stride=.49*Math.abs(Math.cos(t*1.3))
  }
  if(k==='sprout')h=.09*Math.abs(Math.cos(t*6))
  if(k==='bee'||k==='owl'||k==='eye'||k==='puffer'){
    h=1.17+.49*Math.cos(t*2.1);dz=.54*Math.cos(a)
    if(k==='eye')dx=sway*Math.tanh(2.1*Math.sin(a))
  }
  if(k==='shell'){
    f.closed=u<.4
    dx=sway*Math.sin(t*1.9635)
  }
  if(k==='ghost'){
    f.closed=u<.34;h=.94+.71*Math.sin(t*2.7)
    dx=1.14*sway*Math.sin(t*2.8);dz=Math.cos(a)*1.12
  }
  if(k==='hare'){
    h=2.34*Math.sin(Math.PI*clamp((u-.65)/.35))
    dx=sway*Math.sin(u*Math.PI*2)
  }
  if(k==='bat'){
    const dive=Math.sin(Math.PI*clamp((u-.49)/.46))
    dz=5.6*dive;h=2.03-1.74*dive+.21*Math.cos(t*3);dx*=1-dive
  }
  if(k==='cap')dx*=.54
  if(k==='salamander'){dz=.72*Math.sin(a);dx*=.78}
  f.x=p.x+f.dx+dx;f.y=p.y+h;f.z=p.z+f.dz+dz
  f.beat=u
}
export function creatureAttack(g,f,dt,distance){
  const k=f.kind
  if(f.soldier){
    f.firing=Math.max(0,(f.firing||0)-dt*6)
    if(distance>28||g.pos.z<f.p.z-13||
      blocked(g.course,{x:f.x,y:1.45,z:f.z},{x:g.pos.x,y:g.pos.y+1.25,z:g.pos.z})){
      f.charge=0;f.cool=Math.max(.63,f.cool);return
    }
    f.cool-=dt;f.charge=clamp(1-f.cool/.53)
    if(f.cool>0)return
    f.cool=(f.keeper?1.8:f.kind==='gunner'?2.75:2.45)-Math.min(.5,g.tier*.045)
    f.charge=0;f.firing=1
    const from=g.pos.clone().set(f.x,1.45,f.z)
    const spread=f.kind==='gunner'?[-.115,0,.115]:f.keeper?[-.047,.047]:[0]
    for(const a of spread){
      const v=g.pos.clone().sub(from)
      v.y+=1.2
      v.normalize().applyAxisAngle(g.pos.clone().set(0,1,0),a).multiplyScalar(f.keeper?17:14)
      g.shots.push({pos:from.clone(),v,life:2.4})
    }
    g.sound.play('danger')
    return
  }
  if(k==='sprout'||distance>15+Math.min(3,g.heat)||g.pos.z<f.p.z-6.2)return
  if(k==='hare'){
    f.charge=clamp((f.beat-.63)/.37)
    if(f.lastBeat>.95&&f.beat<.1){
      g.zones.push({type:'wave',x:f.x,y:f.p.y,z:f.z,radius:.2,speed:6.9,age:0,limit:1.6})
      g.sound.play('wave')
    }
    f.lastBeat=f.beat
    return
  }
  if(k==='bat'){f.charge=clamp((f.beat-.33)/.16)*(f.beat<.5);return}
  if(f.closed)return
  f.cool-=dt;f.charge=clamp(1-f.cool/.62)
  if(f.cool>0)return
  f.cool=Math.max(.95,(k==='eye'?2.3:k==='cap'?3.35:2.85)-g.heat*.086)
  f.charge=0;f.cycle++
  const floor=g.below?.y??g.lastFloor
  if(k==='cap'||k==='salamander'){
    const n=k==='cap'?1:3
    for(let i=0;i<n;i++){
      g.zones.push({type:'drop',boss:k,x:g.pos.x+(i===0?0:i===1?-1.94:1.94),
        y:floor,z:g.pos.z-i*.92,age:-1.08-i*.24,radius:k==='cap'?1.86:1.48,limit:k==='cap'?2.1:.3})
    }
    g.sound.play('warn')
    return
  }
  const from=g.pos.clone().set(f.x,f.y+f.r,f.z)
  const spread=k==='eye'?[-.28,-.14,0,.14,.28]:k==='owl'?[-.085,.085]:k==='puffer'?[-.4,.4]:[0]
  for(const angle of spread){
    const v=g.pos.clone().sub(from)
    v.y+=1
    if(k==='eye')v.addScaledVector(g.vel.clone().setY(0),.29)
    const speed=k==='puffer'?5.8:k==='eye'?12.3+.2*Math.max(0,g.heat-8):Math.min(11.5,7+.35*g.heat)
    v.normalize().applyAxisAngle(g.pos.clone().set(0,1,0),angle).multiplyScalar(speed)
    g.shots.push({pos:from.clone(),v,life:3.7,seek:k==='puffer',speed,ice:k==='owl'})
  }
  g.sound.play('danger')
}

// Recycle ordinary patrols. Keepers, checkpoints and boss health never reset.
// A deployment tuple also lets a reconnecting client restore the same patrol.
export function deployPatrol(c,[i,index,dx,dz,id]){
  const f=c.foes[i],p=c.platforms[index]
  Object.assign(f,{p,dx,dz,x:p.x+dx,y:p.y,z:p.z+dz,generation:id,dead:false,hp:f.max,
    cool:1.6,charge:0,cycle:0,flash:0,closed:false,lastBeat:0})
}
// Patrol respawns: none for the first 25 seconds, then one at a time with a
// 16-second gap solo. More players and a higher threat tier shorten the gap,
// never below 10 seconds, and only a few respawned enemies are around at once.
export const PATROL={first:25,gap:16,perPlayer:2,perTier:.6,least:10,extra:1}
export const patrolGap=(players,tier=0)=>Math.max(PATROL.least,PATROL.gap-PATROL.perPlayer*(players-1)-PATROL.perTier*tier)
export function reinforce(c,time,team){
  if((c.flat&&!c.operation)||c.battle||c.bossOnly||!team.length||time<(c.nextPatrol??PATROL.first))return
  c.nextPatrol=time+1
  const alive=c.foes.filter(f=>f.hp>0)
  if(alive.filter(f=>f.generation&&team.some(p=>Math.abs(p.z-f.p.z)<24)).length>=PATROL.extra+team.length)return
  const available=c.foes.filter(f=>!f.hp&&!f.keeper&&!f.spec)
  if(!available.length)return
  const front=team.reduce((a,b)=>a.z<b.z?a:b)
  const locked=c.gates.find(g=>g.guard.hp>0||c.coop&&!g.linked)
  const sites=c.platforms.filter(p=>(!c.operation||p.patrol)&&!p.extra&&!p.start&&!p.spring&&!p.crumble&&!p.check&&!p.lock&&
    (!locked||p.i<locked.p.i)&&!alive.some(f=>f.p===p&&!f.spec)&&
    !p.sunk&&Math.abs(front.z-p.z)<19)
  for(const p of sites.sort((a,b)=>Math.abs(front.z-10-a.z)-Math.abs(front.z-10-b.z))){
    // Prefer close-range fighters while a boss is already firing volleys.
    const melee=p.end?available.filter(f=>['sprout','bat','shell'].includes(f.kind)):[]
    const options=melee.length?melee:available
    const i=c.foes.indexOf(options[(c.deployments||0)%options.length])
    const dx=c.operation?0:(i%2?1:-1)*(p.end?4.4:Math.min(1.4,p.w/2-.9)),dz=p.end?-2:0
    if(team.some(pos=>Math.hypot(pos.x-p.x-dx,pos.z-p.z-dz)<6))continue
    const data=[i,p.i,dx,dz,(c.foes[i].generation||0)+1]
    deployPatrol(c,data)
    c.deployments=(c.deployments||0)+1
    c.nextPatrol=time+patrolGap(team.length,c.tier||0)
    return data
  }
}
