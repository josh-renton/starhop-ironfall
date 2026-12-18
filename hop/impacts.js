// Bullet hits on the campaign's creatures, sentries and bosses: a muzzle-hot
// flash where the round lands, sparks off iron, dark ichor out of the far side,
// a smoking wound left on the body and a flinch. Kills blow out chunks and smoke.
import * as T from 'three'

const ICHOR=[0x3a0a06,0x5a1208,0x1e0a05,0x6b1a0c,0x2a1a10]
const CHIPS=[0x3d4043,0x5a5148,0x2a2826,0x6a5a48]
const SPARK=[new T.Color(5,3.4,1.4),new T.Color(4,2.2,.7),new T.Color(3,3,2.6)]
const WOUNDS=36,FLASHES=6,PUFFS=14

function radial(stops){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
  for(const [at,color] of stops)g.addColorStop(at,color)
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
  return tex
}

export function createImpacts(scene,view){
  const flashMap=radial([[0,'#fff'],[.25,'#ffe2a0'],[.55,'#ff8a2a88'],[1,'#ff400000']])
  const smokeMap=radial([[0,'#ffffffaa'],[.5,'#ffffff44'],[1,'#ffffff00']])
  // The wound: a black hole with a scorched, glowing rim that cools down.
  const woundMap=radial([[0,'#050302'],[.42,'#1a0a06'],[.52,'#c8501a'],[.62,'#3a1408cc'],[.85,'#1a0a0544'],[1,'#00000000']])
  const flashes=Array.from({length:FLASHES},()=>{
    const s=new T.Sprite(new T.SpriteMaterial({map:flashMap,blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false}))
    s.visible=false;s.userData.t=1;scene.add(s);return s
  })
  const puffs=Array.from({length:PUFFS},()=>{
    const s=new T.Sprite(new T.SpriteMaterial({map:smokeMap,color:0x4a4440,depthWrite:false,transparent:true}))
    s.visible=false;s.userData.t=1;scene.add(s);return s
  })
  const disc=new T.CircleGeometry(.5,14)
  const wounds=Array.from({length:WOUNDS},()=>{
    const m=new T.Mesh(disc,new T.MeshBasicMaterial({map:woundMap,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}))
    m.visible=false;m.userData={foe:null,age:0};return m
  })
  let nextFlash=0,nextPuff=0,nextWound=0
  const caster=new T.Raycaster(),point=new T.Vector3(),dir=new T.Vector3(),normal=new T.Vector3()
  const scale=new T.Vector3(),centre=new T.Vector3()
  const kicks=new Map()

  function flash(p,size){
    const s=flashes[nextFlash++%FLASHES]
    s.position.copy(p);s.scale.setScalar(size);s.material.rotation=Math.random()*6.3
    s.userData={t:0,size};s.visible=true
  }
  function puff(p,size,dark=false){
    const s=puffs[nextPuff++%PUFFS]
    s.position.copy(p);s.material.color.setHex(dark?0x2a2624:0x6a625a)
    s.userData={t:0,size,rise:.5+Math.random()*.5,drift:(Math.random()-.5)*.4};s.visible=true
  }
  function bits(p,count,palette,{speed,up,back,size,life,along}){
    for(let i=0;i<count;i++){
      const a=Math.random()*Math.PI*2,spread=speed*(.25+Math.random()*.75)
      const push=along*(1+Math.random()*2.5)
      view.bits.push({x:p.x,y:p.y,z:p.z,
        vx:dir.x*push+Math.sin(a)*spread,vy:dir.y*push+(Math.random()*up),vz:dir.z*push+Math.cos(a)*spread,
        life:life*(.5+Math.random()*.8),spin:a,h:size*(.6+Math.random()*.8),
        col:palette[i%palette.length].isColor?palette[i%palette.length]:new T.Color(palette[i%palette.length])})
    }
    if(view.bits.length>360)view.bits.splice(0,view.bits.length-360)
  }
  // Find where the round actually met the model, so the wound sits on its skin.
  function surface(f,from,way){
    if(!f.mesh)return null
    f.mesh.updateMatrixWorld(true)
    caster.set(from,way);caster.far=8;caster.camera=view.cam
    const hit=caster.intersectObject(f.mesh,true).find(h=>h.object.visible&&!h.object.isSprite&&!wounds.includes(h.object))
    if(!hit)return null
    normal.copy(hit.face?.normal??way.clone().negate()).transformDirection(hit.object.matrixWorld)
    return {point:hit.point,normal}
  }
  function wound(f,at){
    const m=wounds[nextWound++%WOUNDS]
    m.parent?.remove(m)
    f.mesh.add(m)
    f.mesh.getWorldScale(scale)
    const local=f.mesh.worldToLocal(at.point.clone().addScaledVector(at.normal,.015))
    m.position.copy(local)
    m.scale.setScalar((.11+Math.random()*.05)/scale.x)
    m.lookAt(at.point.clone().add(at.normal))
    m.rotateZ(Math.random()*6.3)
    m.material.opacity=1;m.material.color.setRGB(1,1,1)
    m.userData={foe:f,generation:f.generation,age:0};m.visible=true
  }
  function hit(f,at,kill,eye){
    centre.set(f.x,f.y+f.r,f.z)
    // A hit from someone else has no shot line here: show it on the side facing you.
    if(at){point.set(at.x,at.y,at.z);dir.set(at.dx,at.dy,at.dz)}
    else{dir.subVectors(centre,eye).normalize();point.copy(centre).addScaledVector(dir,-f.r*.8)}
    const skin=surface(f,point.clone().addScaledVector(dir,-2),dir)
    const p=skin?skin.point.clone():point.clone().lerp(centre,.45)
    kicks.set(f,{t:1,x:dir.x,z:dir.z})
    flash(p,kill?1.5:.62)
    // Sparks glance back towards the shooter; ichor leaves through the far side.
    dir.negate()
    bits(p,kill?10:7,SPARK,{speed:5,up:4,back:0,size:.035,life:.22,along:4})
    dir.negate()
    bits(p,kill?40:9,ICHOR,{speed:kill?4.2:1.6,up:kill?6:2.5,size:kill?.13:.07,life:kill?1.1:.6,along:kill?2.4:1.6})
    if(kill){
      // Blown apart: hide and iron chunks, a gout of ichor and a cloud of dark smoke.
      bits(centre,26,CHIPS,{speed:5,up:7,size:.22,life:1.3,along:1.4})
      bits(centre,20,ICHOR,{speed:5.5,up:5,size:.1,life:.9,along:0})
      flash(centre,f.r*2.6)
      for(let i=0;i<6;i++)puff(centre.clone().add(new T.Vector3((Math.random()-.5)*f.r*1.4,(Math.random()-.3)*f.r,(Math.random()-.5)*f.r*1.4)),f.r*2.2,true)
      for(const m of wounds)if(m.userData.foe===f)m.visible=false
    }else{
      bits(p,3,CHIPS,{speed:2,up:2.5,size:.06,life:.5,along:.6})
      puff(p,.45)
      if(skin)wound(f,skin)
    }
  }
  function update(game,dt){
    for(const s of flashes){
      const u=s.userData;if(!s.visible)continue
      u.t+=dt/.075;s.visible=u.t<1
      s.scale.setScalar(u.size*(1+.6*u.t));s.material.opacity=1-u.t
    }
    for(const s of puffs){
      const u=s.userData;if(!s.visible)continue
      u.t+=dt/.8;s.visible=u.t<1
      s.position.y+=u.rise*dt;s.position.x+=u.drift*dt
      s.scale.setScalar(u.size*(.4+.9*u.t));s.material.opacity=.55*(1-u.t)*(1-u.t)
    }
    for(const m of wounds){
      const u=m.userData;if(!m.visible)continue
      const f=u.foe
      // A wound goes when its creature does, or when the slot is reused for a new one.
      if(!f||f.dead||f.generation!==u.generation||!m.parent){m.visible=false;m.parent?.remove(m);continue}
      u.age+=dt
      // The glowing rim cools to a dark scorch.
      const heat=Math.max(0,1-u.age/.6)
      m.material.color.setRGB(.35+.65*heat,.25+.75*heat,.22+.78*heat)
    }
    for(const [f,k] of kicks){
      k.t-=dt*7
      if(k.t<=0||f.dead||!f.mesh){if(f.mesh)f.mesh.rotation.x=0;kicks.delete(f);continue}
      f.mesh.position.x+=k.x*.14*k.t;f.mesh.position.z+=k.z*.14*k.t
      f.mesh.rotation.x=-.28*k.t
    }
  }
  return {hit,update}
}
