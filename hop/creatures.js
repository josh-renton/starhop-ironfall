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
    g.shots.push({pos:from.clone().addScaledVector(v,.06),v,life:3.7,seek:k==='puffer',speed,ice:k==='owl'})
  }
  g.sound.play('danger')
}
