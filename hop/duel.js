// Deterministic damage/phase changes shared by the simulation and LAN host.
// A bit in mask represents one live shield crystal. Excess damage cannot
// skip a new shield, including when several players shoot in the same tick.
export function strike(f,stomp=false,orb=-1,power=1){
  if(f.hp<=0)return false
  if(f.mask){
    if(!Number.isInteger(orb)||orb<0||orb>2||!(f.mask&(1<<orb)))return false
    f.mask&=~(1<<orb)
    return true
  }
  if(orb>=0)return false
  f.hp=Math.max(0,f.hp-(stomp?(f.spec?6:3):Math.max(1,Math.min(5,Math.floor(power)||1))))
  if(!f.spec)return true
  const next=Math.ceil(f.max*(f.stage===1?.66:.33))
  if(f.stage<3&&f.hp<=next){
    f.stage++
    const k=f.spec.kind
    if((f.team&&f.stage===2)||k==='eclipse'||k==='neon'||(f.stage===2&&!['queen','crab'].includes(k))){
      f.hp=next
      f.mask=k==='eclipse'&&f.stage===3?7:3
    }
  }
  return true
}

const patterns={
  queen:['honey','pair','honey','fan'],
  crab:['slam','fan','claws','double'],
  captain:['fan','roots','fan','double'],
  frost:['hail','fan','hail','slam'],
  gear:['double','wall','slam','wall'],
  manta:['seek','pair','seek','honey'],
  ember:['rain','claws','roots','rain'],
  neon:['wall','double','wall','seek'],
  eclipse:['hail','seek','double','rain','wall','claws']
}
const groundPatterns={
  gear:['pair','wall','claws','wall'],
  frost:['hail','fan','hail','seek'],
  neon:['wall','claws','wall','seek']
}
const warning={
  honey:'Dodge the rising fan',pair:'Double burst',fan:'Strafe the volley',
  slam:'Jump the shock wave',double:'Two shock waves',claws:'Dodge sideways',
  roots:'Move off the marks',hail:'Icefall • Keep moving',rain:'Meteor shower',
  seek:'Shoot down the seekers',wall:'Find the gap'
}
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))
const pi=Math.PI
function aim(g,f,angle,speed,vertical=0,seek=false,offset=0){
  const from=g.pos.clone().set(f.x+offset,f.y+f.r,f.z)
  const v=g.pos.clone().sub(from)
  v.x+=offset
  v.y+=1
  const a=Math.atan2(v.x,v.z)+angle
  v.set(Math.sin(a)*Math.hypot(v.x,v.z),v.y+vertical,Math.cos(a)*Math.hypot(v.x,v.z)).normalize().multiplyScalar(speed)
  g.shots.push({pos:from,v,life:seek?4.4:3.7,seek,speed,boss:true})
}
function mark(g,f,type,x,y,z,delay,radius,speed=0){
  g.zones.push({type,x,y,z,age:-delay,radius,speed,boss:f.spec.kind})
}
function groundY(g){
  return g.below?.y??g.lastFloor
}
function attack(g,f,move){
  const s=f.stage,k=f.spec.kind,d=7.3+Math.min(11,g.heat)*.39+s*.74
  const {x,y,z}=f
  if(move==='double'||move==='slam'){
    mark(g,f,'wave',x,groundY(g),z,0,.1,7.65+s*.78)
    if(move==='double')mark(g,f,'wave',x,groundY(g),z,1.07,.1,7.65+s*.78)
    g.sound.play('wave')
  }else if(move==='hail'||move==='rain'||move==='roots'){
    const count=(move==='roots'?2:move==='rain'?4:3)+s-1
    for(let i=0;i<count;i++){
      const a=f.cycle*1.67+i*2.4
      const offset=i===0?0:2.5+(i%2)
      mark(g,f,'drop',g.pos.x+offset*Math.sin(a),groundY(g),g.pos.z+offset*Math.cos(a),1+i*.14,move==='rain'?2.08:1.72)
    }
    if(s===3)aim(g,f,0,d)
  }else if(move==='wall'){
    const gap=(f.cycle%3)-1
    for(let i=-3;i<=3;i++)if(i!==gap)aim(g,f,0,d*.87,0,false,i*1.36)
  }else if(move==='seek'){
    for(const side of [-1,1])aim(g,f,side*.48,5.3+s*.68,.4,true)
    if(s>1)aim(g,f,0,d)
  }else if(move==='claws'){
    for(const offset of [-1,1])for(let j=0;j<s;j++)aim(g,f,-offset*.115,d-j*1.4,0,false,offset*1.55)
  }else{
    const w=move==='pair'?1:s===3?3:move==='honey'?2:1
    for(let i=-w;i<=w;i++){
      if(move==='pair'&&i===0)continue
      aim(g,f,i*(move==='pair'?.085:.162),d,move==='honey'?Math.abs(i)*.61:0)
    }
  }
  if(s===3&&k==='eclipse'&&move!=='double')mark(g,f,'wave',x,groundY(g),z,.54,.1,8.9)
  g.sound.play('danger')
}
export function bossPose(g,f){
  const t=g.time,k=f.spec.kind,p=f.p,s=f.stage
  // A phase change should speed up attacks without teleporting the boss.
  const speed=Math.min(1.55,1.16+g.heat*.027)
  let dx=Math.sin(t*speed)*3,dz=.9*Math.cos(t*1.34),h=.66+.4*Math.cos(t*1.85)
  if(k==='queen'){dx=Math.sin(t*1.56)*2.46;h=1.12+.74*Math.sin(t*2.05)}
  if(k==='crab'){dx=Math.tanh(Math.sin(t*speed)*2)*3.2;h=.08*Math.abs(Math.sin(t*4));dz+=1.1}
  if(k==='gear'){dx=Math.sin(t*.98)*2;h=.05+.39*Math.abs(Math.cos(t*1.9));dz=1.67*Math.sin(t*.97)}
  if(k==='frost'){dx=3.45*Math.sin(t*.98);h=Math.max(0,Math.sin(t*2))*1.42}
  if(k==='manta'){dx=3.7*Math.cos(t*1.52);h=1.6+1.23*Math.sin(t*1.4);dz=1.48*Math.sin(t*1.51)}
  if(k==='ember'){dx=Math.sin(t*speed)*2.75;h=.4+Math.max(0,Math.sin(t*1.6))*1.65}
  if(k==='neon'){dx=Math.tanh(Math.cos(t*1.51)*2.65)*3.4;h=1.2+.67*Math.cos(t*3.1)}
  if(k==='eclipse'){dx=3.36*Math.cos(t*speed);dz=1.43*Math.sin(t*speed);h=1.46+Math.sin(t*2.45)}
  f.x=p.x+dx;f.z=p.z+dz;f.y=p.y+h
  f.distance=Math.hypot(g.pos.x-f.x,g.pos.z-f.z)
  for(let i=0;i<3;i++){
    const a=t*.86+i*(f.spec.kind==='eclipse'&&s===3?2*pi/3:pi)
    const o=f.orbs[i]??={}
    o.x=f.x+Math.cos(a)*2.68;o.y=p.y+2.8+1.75*Math.sin(a);o.z=f.z+1.16
    o.orb=i
  }
}
export function duel(g,f,dt){
  if(f.distance>23||!g.active||g.delay)return
  if(!f.awake){
    f.awake=true
    if(!g.bossOnly)g.event('notice',f.spec.name+'!',1.36)
  }
  g.sound.setBoss?.(f.stage)
  // Use the same move for the warning and the attack. Ground missions
  // replace jump-only shock waves with dodgeable fire.
  const deck=(g.course.operation?groundPatterns:patterns)[f.spec.kind]
  const move=deck[f.cycle%deck.length]
  if((f.cool-=dt)<0){
    attack(g,f,move)
    f.cycle++
    f.cool=Math.max(.85,2.75-g.heat*.077-f.stage*.235)*(f.mask?1.24:1)
    f.charge=0;f.alert=''
  }else{
    if(f.cool<.84&&!f.alert){f.alert=warning[move];g.sound.play('warn')}
    f.charge=clamp(1-f.cool/.84,0,1)
  }
}
export function stepZones(g,dt){
  for(const a of g.zones){
    a.age+=dt
    if(a.age<0)continue
    const d=Math.hypot(g.pos.x-a.x,g.pos.z-a.z)
    if(a.type==='wave'){
      a.radius=.15+a.age*a.speed
      if(Math.abs(d-a.radius)<.5&&g.pos.y>=a.y-1.6&&g.pos.y<a.y+.86)g.hurt(1,undefined,undefined,a)
    }else{
      if(!a.popped){
        a.popped=true
        g.view.spray(a.x,a.y+.6,a.z,18,a.boss==='frost'?[0xb5fcff,0x24aaff]:[0xff7a08,0xff2a48])
        g.sound.play('pop')
      }
      if(d<a.radius+.12&&g.pos.y<a.y+3.32&&g.pos.y>a.y-1.95)g.hurt(1,undefined,undefined,g.boss)
    }
  }
  if(g.zones.length)g.zones=g.zones.filter(a=>a.age<(a.limit??(a.type==='wave'?3.18:.26)))
}
