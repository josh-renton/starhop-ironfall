// Gore for zombies and soldiers: blood bursts on every hit, splats on the ground, and bodies
// that are knocked back, fall, bleed out and sink away. Driven from what the
// renderer sees (hit flashes and deaths), so it works the same for every
// player's shots in solo and online play.
import * as T from 'three'
import {zombie,ZOMBIE_SCALE} from './mode-art.js'
import {sentry} from './operation-art.js'

export const BLOOD=[0x5a0303,0x7a0808,0x9e0f0f,0x3d0202,0xb3161a]
const BILE=[0x6b7a1a,0x9cff3a,0x4a3a12,0xff9a1a,0x5a0303]
const SPLATS=72,BODIES=12
const sizeOf=f=>f.soldier?(f.keeper||f.kind==='gunner'?1.12:1):ZOMBIE_SCALE[f.type]
const ease=t=>t*t*(3-2*t)

export function createGore(scene,view){
  // Flat blood decals in a ring buffer; old ones are reused.
  const disc=new T.CircleGeometry(1,12)
  const splats=[]
  let nextSplat=0
  for(let i=0;i<SPLATS;i++){
    const m=new T.Mesh(disc,new T.MeshBasicMaterial({color:BLOOD[i%2],transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))
    m.rotation.x=-Math.PI/2;m.visible=false;m.renderOrder=1
    scene.add(m);splats.push(m)
  }
  function splat(x,y,z,size,grow=0,color=null){
    const m=splats[nextSplat++%SPLATS]
    m.material.color.setHex(color??BLOOD[nextSplat%2])
    m.position.set(x,y+.015+Math.random()*.01,z)
    m.rotation.z=Math.random()*Math.PI*2
    const stretch=.65+Math.random()*.7
    m.userData={size,stretch,grow,age:0}
    m.scale.set(grow?.05:size*stretch,grow?.05:size,1)
    m.material.opacity=.9;m.visible=true
    return m
  }
  // Blood leaving a wound: most of it sprays away from the shooter.
  function burst(x,y,z,dx,dz,count,power,palette=BLOOD){
    const bits=view.bits
    for(let i=0;i<count;i++){
      const a=Math.random()*Math.PI*2,spread=(.6+Math.random()*2.2)*power
      const push=(1.5+Math.random()*4.5)*power
      bits.push({x,y,z,vx:dx*push+Math.sin(a)*spread,vy:(.4+Math.random()*3.6)*power,vz:dz*push+Math.cos(a)*spread,
        life:.3+Math.random()*.55,spin:a,h:.07+Math.random()*.12*power,col:new T.Color(palette[i%palette.length])})
    }
    if(bits.length>360)bits.splice(0,bits.length-360)
  }
  const bodies=[],spare={}
  function body(f,dx,dz){
    if(bodies.length>=BODIES)retire(bodies[0])
    const kind=f.soldier?f.kind:f.type
    // A soldier hangs inside a second group, so the body can roll onto its side
    // as it falls instead of landing flat with the rifle pointing at the sky.
    const mesh=spare[kind]?.pop()??(f.soldier?new T.Group().add(sentry({kind:f.kind,keeper:f.keeper,stride:0,firing:0})):zombie(f.type))
    const parts=f.soldier?mesh.children[0]:mesh
    mesh.visible=true;scene.add(mesh)
    // Dead eyes go dark: the glowing eye piece is the second child of the toy.
    if(parts.children[1])parts.children[1].visible=false
    parts.userData.animate?.(f.phase||0)
    mesh.rotation.order='YXZ'
    // Limbs go slack: arms drop along the body instead of reaching out.
    for(const [i,limb] of parts.children.entries()){
      if(i<2)continue
      if(f.soldier){
        // The third piece is the muzzle flash, then two legs that buckle.
        if(i>2)limb.rotation.set((Math.random()-.5)*.9,0,(Math.random()-.5)*.5)
      }else if(i%2===0)limb.rotation.set(1.25+Math.random()*.5,(Math.random()-.5)*.6,0)
      else limb.rotation.set((Math.random()-.5)*.5,0,0)
    }
    mesh.position.set(f.x,f.y||0,f.z);mesh.rotation.set(0,f.yaw||0,0)
    // Fall away from the shot, backwards or forwards depending on the facing.
    const facing=Math.sin(f.yaw||0)*dx+Math.cos(f.yaw||0)*dz
    bodies.push({mesh,parts,kind,roll:f.soldier?(Math.random()<.5?-1:1)*(1.3+Math.random()*.25):0,age:0,x:f.x,y:f.y||0,z:f.z,dx,dz,tip:facing>0?1:-1,
      pool:null,scale:sizeOf(f)})
  }
  function retire(b){
    b.mesh.visible=false;scene.remove(b.mesh)
    if(b.parts.children[1])b.parts.children[1].visible=true
    b.parts.scale.setScalar(b.scale)
    ;(spare[b.kind]??=[]).push(b.mesh)
    bodies.splice(bodies.indexOf(b),1)
  }
  // Per-zombie state the renderer cannot keep on the shared foe objects.
  const seen=new WeakMap()
  function update(game,dt,shooter){
    for(const f of game.course.foes){
      if(game.course.operation&&!f.soldier)continue
      const s=seen.get(f)??{alive:false,flash:0,generation:-1,kick:0}
      seen.set(f,s)
      const alive=!f.dead&&f.hp>0
      let dx=f.x-shooter.x,dz=f.z-shooter.z
      const n=Math.hypot(dx,dz)||1;dx/=n;dz/=n
      const chest=(f.y||0)+1.25*sizeOf(f)
      // A headshot sprays from the head instead, and a kill shot bursts it.
      const head=!!f.head&&f.head.generation===f.generation&&game.time-f.head.at<1.5
      const skull=(s.y??f.y??0)+1.68*sizeOf(f)
      if(s.alive&&(!alive||f.generation!==s.generation)&&f.type===4){
        // An exploder leaves nothing to fall over: just a wide spray of blood and bile.
        burst(s.x,chest,s.z,0,0,60,1.5,BILE)
        burst(s.x,chest,s.z,0,0,30,1.2)
        for(let i=0;i<5;i++){
          const a=Math.random()*Math.PI*2,r=.6+Math.random()*2.2
          splat(s.x+Math.sin(a)*r,s.y,s.z+Math.cos(a)*r,.3+Math.random()*.45,0,i%2?0x3a4a0a:null)
        }
      }else if(s.alive&&(!alive||f.generation!==s.generation)){
        // Killed: a heavy spray, a body that drops, and a spreading pool.
        burst(s.x,chest,s.z,dx,dz,f.type===5?110:f.type===2?46:34,f.type===5?1.7:1.15)
        burst(s.x,chest+.35,s.z,dx,dz,10,.7)
        if(head){burst(s.x,skull,s.z,dx,dz,f.type===5?60:44,1.35);burst(s.x,skull+.15,s.z,0,0,16,.8)}
        splat(s.x+dx*1.1,s.y,s.z+dz*1.1,.55+Math.random()*.3)
        body({...f,x:s.x,y:s.y,z:s.z,yaw:s.yaw,type:f.type},dx,dz)
      }else if(alive&&f.flash>s.flash+.05&&f.generation===s.generation){
        // Hit: blood out of the far side and a flinch.
        burst(f.x-dx*.25,head?(f.y||0)+1.68*sizeOf(f):chest,f.z-dz*.25,dx,dz,head?30:22,head?1.1:.95)
        if(Math.random()<.7)splat(f.x+dx*(.6+Math.random()*.9),f.y||0,f.z+dz*(.6+Math.random()*.9),.16+Math.random()*.2)
        s.kick=1
      }
      s.kick=Math.max(0,s.kick-dt*7)
      if(alive&&f.mesh){
        f.mesh.rotation.x=-.42*s.kick
        f.mesh.position.x-=dx*.12*s.kick;f.mesh.position.z-=dz*.12*s.kick
      }
      Object.assign(s,{alive,flash:f.flash||0,generation:f.generation,x:f.x,y:f.y||0,z:f.z,yaw:f.yaw||0})
    }
    for(const b of [...bodies]){
      b.age+=dt
      const m=b.mesh,t=b.age
      // Knocked back for a moment, then the body pitches over and lands.
      const slide=Math.min(1,t/.35)
      m.position.x=b.x+b.dx*.9*ease(slide);m.position.z=b.z+b.dz*.9*ease(slide)
      const fall=Math.min(1,Math.max(0,(t-.08)/.5))
      const bounce=t>.58&&t<.78?Math.sin((t-.58)/.2*Math.PI)*.08:0
      m.rotation.x=b.tip*(Math.PI/2-.08)*fall*fall-b.tip*bounce
      m.position.y=b.y+(b.roll?.36:.22)*b.scale*fall
      if(b.roll)b.parts.rotation.y=b.roll*ease(Math.min(1,t/.62))
      if(t>.6&&!b.pool){
        const lie=1.05*b.scale
        b.pool=splat(m.position.x+Math.sin(m.rotation.y)*b.tip*lie,b.y,m.position.z+Math.cos(m.rotation.y)*b.tip*lie,
          (1.05+Math.random()*.4)*b.scale,1)
      }
      // After lying a while, the body sinks into the ground and is gone.
      if(t>8)m.position.y-=Math.min(1,(t-8)/1.6)*1.2*b.scale
      if(t>9.6)retire(b)
    }
    for(const m of splats){
      if(!m.visible)continue
      const u=m.userData
      u.age+=dt
      if(u.grow){
        const g=Math.min(1,u.age/2.6)
        m.scale.set(u.size*u.stretch*Math.sqrt(g),u.size*Math.sqrt(g),1)
      }
      if(u.age>22)m.material.opacity=Math.max(0,.9-(u.age-22)/4)
      if(u.age>26)m.visible=false
    }
  }
  return {update,burst,splat}
}
