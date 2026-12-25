import {buildOperation,sentry} from './operation-art.js'
import {creature,keeperBadge} from './critters.js'
import {buildArena,gateArt,buildField,zombie} from './mode-art.js'
import {createGore} from './gore.js'
import {createImpacts} from './impacts.js'
import * as T from 'three'
import {backdrop,makePlatforms,themes,makeBrick} from './garden.js'
import {coin,gem,bonus,spring,arch,captain,glob} from './toys.js'
import {initHazards,lockModel} from './hazard-art.js'
import {bossModel} from './boss-models.js'
import {createViewmodel} from './viewmodel.js'
import {pickup,rocketModel,airdrop} from './pickup-art.js'
import {CRATES} from './survival.js'

const dummy=new T.Object3D(),forward=new T.Vector3(0,0,1),up=new T.Vector3(0,1,0),span=new T.Vector3()
function shadowTex(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
  g.addColorStop(0,'#fff');g.addColorStop(.53,'#ffffffba');g.addColorStop(1,'#ffffff00')
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
  return new T.CanvasTexture(canvas)
}
function add(scene,obj,x,y,z){
  obj.position.set(x,y,z);scene.add(obj);return obj
}
function disposeScene(scene) {
  const all=new Set()
  scene.traverse(o=>{
    if(o.isInstancedMesh)all.add(o)
    if(o.shadow)all.add(o.shadow)
    if(o.geometry)all.add(o.geometry)
    if(o.material)for(const m of [o.material].flat()){
      all.add(m);if(m.map)all.add(m.map)
    }
  })
  all.forEach(o=>o.dispose())
}
// Sparks, grit and scorched debris.
const confetti=[0x2a2826,0x5a5148,0x8a7a62,0xd6a03c,0xff8a2a,0x3d3a36]
import {gritScene,createGrade} from './grit.js'
const size=new T.Vector2()
export class Screen {
  constructor(canvas){
    this.r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
    this.r.shadowMap.enabled=true;this.r.shadowMap.type=T.PCFSoftShadowMap
    this.r.autoClear=false;this.r.info.autoReset=false
    this.cam=new T.PerspectiveCamera(68,1,.045,255)
    this.hand=createViewmodel()
    // Everything renders into one target, then the grade pass draws it to the screen.
    this.target=new T.WebGLRenderTarget(1,1,{samples:4,type:T.HalfFloatType})
    this.grade=createGrade()
    this.quality=1
    this.resize()
  }
  resize(){
    this.cam.aspect=innerWidth/innerHeight
    this.cam.fov=Math.max(63,Math.min(86,75-(this.cam.aspect-1.56)*12))
    this.cam.updateProjectionMatrix()
    this.r.setPixelRatio(Math.max(.6,Math.min(1.85,devicePixelRatio,Math.sqrt(2750000/(innerWidth*innerHeight)))*this.quality))
    this.r.setSize(innerWidth,innerHeight,false)
    this.r.getDrawingBufferSize(size)
    this.target.setSize(size.x,size.y)
    this.grade.material.uniforms.res.value.copy(size)
  }
  load(game){
    if(this.scene)disposeScene(this.scene)
    const scene=this.scene=new T.Scene(),theme=game.course.level?.themeIndex??game.index
    this.sky=backdrop(scene,themes[theme],theme,game.course.seed||0,game.course.operation?35:game.flat?15:0)
    this.street=null
    if(game.course.operation)this.street=buildOperation(scene,game.course)
    else if(game.flat)buildField(scene,game.course)
    else if(game.battle)buildArena(scene,game.course)
    else makePlatforms(scene,game.course,themes[theme])
    this.hazards=game.battle||game.zombies?()=>{}:initHazards(scene,game.course)
    this.gates=game.course.gates.map(g=>gateArt(g,game.coop))
    const mat=new T.MeshBasicMaterial({color:0x2a132d,opacity:.25,transparent:true,depthWrite:false,map:shadowTex()})
    const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
    const shade=(size)=>{
      const sh=new T.Mesh(plane,mat);sh.scale.set(size,1,size);scene.add(sh);return sh
    }
    this.shade=shade(1)
    this.pads=[]
    const {platforms,items,blocks,foes}=game.course
    for(const p of platforms) {
      if(p.spring)this.pads.push(add(p.mesh,spring(),0,0,-.95))
      if(p.check||(p.end&&!game.bossOnly))add(p.mesh,arch(!!p.end),0,0,p.end?game.course.goal.z-p.z:-2.53)
    }
    // Zombies can call in more crates than the yard started with.
    this.addCrate=a=>{
      a.mesh=add(scene,airdrop(),a.p.x+a.dx,a.p.y+a.h,a.p.z+a.dz);a.sh=shade(.66);gritScene(a.mesh)
    }
    for(const a of items) {
      if(a.drop){this.addCrate(a);continue}
      a.mesh=add(scene,a.type==='coin'?coin():a.type==='gem'?gem():pickup(a.type),a.p.x+a.dx,a.p.y+a.h,a.p.z+a.dz)
      if(Math.abs(a.dz)<a.p.l/2) a.sh=shade(.66)
    }
    for(const a of blocks)a.mesh=add(scene,a.lock?lockModel(a.p.w):a.prize?bonus():makeBrick(),a.x,a.y,a.z)
    for(const f of foes) {
      f.mesh=add(scene,f.soldier?sentry(f):game.zombies?zombie(f.type):f.spec?(f.spec.kind==='captain'?captain():bossModel(f.spec.kind)):creature(f),f.x,f.y,f.z)
      f.sh=shade(f===game.boss?3.8:1.37)
      if(f.keeper)f.key=add(scene,keeperBadge(),f.x,f.y+2.3,f.z)
      if(f.name&&!f.soldier)f.warn=add(scene,new T.Mesh(new T.TorusGeometry(.866,.058,6,32),new T.MeshBasicMaterial({color:0xff4634})),f.x,f.y,f.z)
      if(game.zombies||f.soldier)f.mesh.rotation.order='YXZ'
      f.materials=[]
      f.mesh.traverse(obj=>{
        if(obj.material?.emissive){obj.material=obj.material.clone();f.materials.push([obj.material,obj.material.emissive.clone()])}
      })
    }
    this.fragments=new T.InstancedMesh(new T.BoxGeometry(1,1,.28),new T.MeshBasicMaterial(),360)
    this.fragments.frustumCulled=false;scene.add(this.fragments);this.bits=[]
    this.gore=game.zombies||game.course.operation?createGore(scene,this):null
    this.impacts=game.zombies?null:createImpacts(scene,this)
    this.shake=0
    // Acid in flight: a glowing green glob.
    this.globules=Array.from({length:12},()=>{
      const m=new T.Mesh(new T.SphereGeometry(.16,10,8),new T.MeshBasicMaterial({color:0x9cff3a,toneMapped:false}))
      m.add(new T.Mesh(new T.SphereGeometry(.3,10,8),new T.MeshBasicMaterial({color:0x5fd11a,transparent:true,opacity:.35,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})))
      m.visible=false;scene.add(m);return m
    })
    this.bubbles=[]
    // Enemy rounds: thin white-hot streaks along their flight.
    this.streaks=Array.from({length:24},()=>{
      const m=new T.Mesh(new T.CylinderGeometry(.035,.012,1.5,6,1).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:0xfff2c4,toneMapped:false}))
      m.add(new T.Mesh(new T.CylinderGeometry(.09,.03,1.8,6,1).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:0xff6a1e,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})))
      m.visible=false;scene.add(m);return m
    })
    for(let i=0;i<18;i++) {
      // A hot tracer: white-gold core inside an orange glow.
      const bubble=new T.Group()
      bubble.add(new T.Mesh(new T.SphereGeometry(.16,12,8),new T.MeshBasicMaterial({color:0xff7a1a,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})))
      bubble.add(new T.Mesh(new T.SphereGeometry(.07,10,8),new T.MeshBasicMaterial({color:0xfff0c0,toneMapped:false})))
      scene.add(bubble);this.bubbles.push(bubble)
    }
    this.bubbleIndex=0;this.globs=[]
    // Lance beams, rocket blasts and rockets in flight.
    const glowing=color=>new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})
    this.beams=Array.from({length:4},()=>{
      const m=new T.Mesh(new T.CylinderGeometry(.075,.075,1,10,1,true).translate(0,.5,0),glowing(0xb277ff))
      const core=new T.Mesh(new T.CylinderGeometry(.025,.025,1,6,1,true).translate(0,.5,0),glowing(0xffffff))
      m.add(core);m.visible=false;m.userData.t=1;scene.add(m);return m
    })
    this.booms=Array.from({length:5},()=>{
      const m=new T.Mesh(new T.SphereGeometry(1,24,16),glowing(0xff7a1a))
      const ring=new T.Mesh(new T.TorusGeometry(1,.08,8,36).rotateX(Math.PI/2),glowing(0x8a7a62))
      m.add(ring);m.visible=false;m.userData.t=1;scene.add(m);return m
    })
    this.beamIndex=this.boomIndex=0;this.rocketMeshes=[]
    gritScene(scene)
  }
  beam(from,to,color=0xb277ff){
    const m=this.beams[this.beamIndex++%this.beams.length]
    span.subVectors(to,from)
    m.position.copy(from);m.scale.set(1,Math.max(.01,span.length()),1)
    m.quaternion.setFromUnitVectors(up,span.normalize())
    m.material.color.setHex(color);m.userData.t=0;m.visible=true
  }
  impact(f,at,kill){
    if(this.impacts)this.impacts.hit(f,at,kill,this.cam.position)
    else this.spray(f.x,f.y+f.r,f.z,kill?24:6,undefined,kill?1:.42)
  }
  // An acid glob bursting: a green puddle where it lands on the ground.
  acid(x,y,z,wall){
    if(!wall||y<.3)this.gore?.splat(x,y,z,.35+Math.random()*.25,0,0x5f8a12)
  }
  // An exploder bursting (0) or the Abomination's ground slam (1).
  blast(x,y,z,kind){
    const d=this.cam.position.distanceTo(span.set(x,y,z))
    this.shake=Math.max(this.shake,Math.max(0,1-d/(kind?16:12))*(kind?1:.8))
    if(kind){
      // A shockwave of dust and grit rolling out across the ground.
      this.boom(x,y+.2,z,4.4)
      for(let i=0;i<36;i++){
        const a=i/36*Math.PI*2,n=7+Math.random()*3
        this.bits.push({x:x+Math.sin(a)*1.2,y:y+.15,z:z+Math.cos(a)*1.2,vx:Math.sin(a)*n,vy:1+Math.random()*2.5,vz:Math.cos(a)*n,
          life:.4+Math.random()*.3,spin:a,h:.09+Math.random()*.1,col:new T.Color([0x6b5a3c,0x8a7a5a,0x4a4030][i%3])})
      }
      this.gore?.splat(x,y,z,1.6,0,0x2a2418)
    }else{
      this.boom(x,y,z,3.4)
      this.spray(x,y,z,30,[0xff9a1a,0xffd27a,0x2a2826,0x9cff3a],1.2)
    }
    if(this.bits.length>360)this.bits.splice(0,this.bits.length-360)
  }
  boom(x,y,z,radius=2.9){
    const m=this.booms[this.boomIndex++%this.booms.length]
    m.position.set(x,y,z);m.userData={t:0,radius};m.visible=true
  }
  spray(x,y,z,count,palette=confetti,power=1){
    for(let i=0;i<count;i++){
      const a=Math.random()*Math.PI*2,n=(1.35+Math.random()*3.8)*power
      this.bits.push({x,y,z,vx:Math.sin(a)*n,vy:(1+Math.random()*6.5)*power,vz:Math.cos(a)*n,life:.36+Math.random()*.48*power,
        spin:a,h:.067+Math.random()*.082,col:new T.Color(palette[i%palette.length])})
    }
    if(this.bits.length>360)this.bits.splice(0,this.bits.length-360)
  }
  pulse(from,to,kind='bubble'){
    if(kind==='lance')return this.beam(from,to)
    if(kind==='rocket'){
      this.beam(from,to,0xff8a2a);this.boom(to.x,to.y,to.z)
      this.spray(to.x,to.y,to.z,30,[0x2a2826,0xffd27a,0xff7a1a,0x5a5148],1.1);return
    }
    const b=this.bubbles[this.bubbleIndex++%this.bubbles.length]
    b.scale.setScalar(kind==='scatter'?.62:1)
    b.userData={from,to,t:0,duration:Math.min(.35,.045+from.distanceTo(to)*(kind==='scatter'?.008:.011))}
  }
  draw(game,dt) {
    const {pos,yaw,pitch,time,course,walk,land,shot,vel,ground,won}=game,cam=this.cam
    const speed=Math.min(1,Math.hypot(vel.x,vel.z)/7.3)
    cam.position.copy(pos);cam.position.y+=1.95+(ground?.028*Math.sin(walk*2)*speed:0)-.087*land*Math.sin(land*Math.PI)
    cam.rotation.set(pitch-game.tilt+.013*shot*shot,yaw,0,'YXZ')
    // Losing a life: the view drops to the floor and rolls onto its side.
    if((game.delay>0||game.out)&&!game.downFall&&!this.spectating&&!this.overview){
      const k=1-(1-Math.min(1,Math.max(0,(time-(game.downAt??-99))/.6)))**3
      cam.position.y-=1.45*k;cam.rotation.z+=.52*k;cam.rotation.x+=.1*k
    }
    // Blasts nearby shake the view.
    if(this.shake>0){
      const k=this.shake*this.shake*.12
      cam.position.x+=(Math.random()-.5)*k;cam.position.y+=(Math.random()-.5)*k
      cam.rotation.z+=(Math.random()-.5)*k*.5
      this.shake=Math.max(0,this.shake-dt*2.2)
    }
    const zoom=1+(game.weapon===2?1.25:.56)*game.aim-.074*game.sprint
    if(zoom!==cam.zoom){cam.zoom=zoom;cam.updateProjectionMatrix()}
    this.beforeRender?.(game,cam,dt)
    this.sky(cam,time)
    this.street?.(pos)
    this.hazards(game,cam)
    for(const update of this.gates)update(time)
    for(const p of course.platforms){
      p.mesh.position.set(p.x,p.y,p.z);p.mesh.visible=!p.sunk&&Math.abs(p.z-pos.z)<75
    }
    const nearby=a=>Math.abs(a.z-pos.z)<54
    course.items.forEach((a,i)=>{
      if(!a.mesh)this.addCrate(a)
      const m=a.mesh,p=a.p
      m.visible=!a.got&&!a.pending&&!p.sunk&&(a.drop||nearby(m.position))
      if(a.sh){
        a.sh.visible=m.visible;a.sh.position.set(p.x+a.dx,p.y+.013,p.z+a.dz)
      }
      if(!m.visible)return
      if(a.drop){
        // Swinging under the canopy on the way down, then sitting still with a blinking beacon.
        const air=a.h>a.floor+.02,u=m.userData
        if(u.shown!==a.kind){u.kind(CRATES[a.kind]);u.shown=a.kind}
        m.position.set(p.x+a.dx,p.y+a.h-.62,p.z+a.dz)
        m.rotation.set(air?.12*Math.sin(time*1.7+i):0,air?time*.4:m.rotation.y,air?.1*Math.cos(time*1.3+i):0)
        u.chute.visible=air
        u.beacon.visible=air||Math.sin(time*6)>0
        return
      }
      m.position.set(p.x+a.dx,p.y+a.h+.069*Math.sin(3*time+i),p.z+a.dz)
      m.rotation.y=a.type==='coin'?.3+.58*Math.sin(time*2.3-i*.54):time*1.82
      m.rotation.z=.085*Math.cos(i+time*3)
    })
    for(const f of course.foes){
      f.mesh.visible=f.sh.visible=!f.dead&&nearby(f)
      if(f.key){
        f.key.visible=f.mesh.visible
        f.key.position.set(f.x,f.y+2.37+.127*Math.sin(time*4),f.z)
        f.key.quaternion.copy(cam.quaternion)
      }
      if(f.warn){
        f.warn.visible=f.mesh.visible&&f.charge>.12&&!f.closed
        f.warn.quaternion.copy(cam.quaternion)
        f.warn.position.set(f.x,f.y+f.r,f.z)
        f.warn.scale.setScalar(1.7-.74*f.charge)
        f.warn.material.color.setHex(f.charge>.63?0xff2549:0xffde30)
      }
      if(!f.mesh.visible)continue
      f.mesh.position.set(f.x,f.y,f.z)
      f.mesh.rotation.y=game.zombies||f.soldier?f.yaw||0:Math.atan2(pos.x-f.x,pos.z-f.z)
      f.mesh.userData.animate?.(time+f.phase,f.stage||1,game.zombies?f.climb||0:f.charge||0,game.zombies?f.charge||0:0)
      // Zombies flash blood-red when hit; everything else glows hot for a moment
      // around the wound rather than turning white.
      for(const [m,base] of f.materials){
        if(game.zombies||f.soldier)m.emissive.setRGB(3.6*f.flash,.1*f.flash,.06*f.flash).add(base)
        else m.emissive.setRGB(1.5*f.flash,.42*f.flash,.16*f.flash).add(base)
      }
      f.sh.position.set(f.x,(game.zombies?f.y||0:f.p.y)+.018,f.z)
    }
    this.gore?.update(game,dt,pos)
    this.impacts?.update(game,dt)
    const spits=game.spits||[]
    this.globules?.forEach((m,i)=>{
      const s=spits[i];m.visible=!!s
      if(!s)return
      m.position.copy(s.pos);m.scale.setScalar(1+.15*Math.sin(time*30+i))
      if(dt&&Math.random()<.6)this.spray(s.pos.x,s.pos.y,s.pos.z,1,[0x9cff3a,0x5fd11a],.12)
    })
    for(const a of course.blocks){
      a.mesh.visible=!a.gone&&nearby(a)
      a.mesh.position.y=a.y+.24*Math.sin((a.bump||0)*Math.PI)
      a.mesh.scale.setScalar(a.used?.87:1)
      if(a.used)a.mesh.rotation.y=Math.PI/4
    }
    const floor=game.below
    this.shade.visible=!!floor
    if(floor)this.shade.position.set(pos.x,floor.y+.016,pos.z)
    for(const m of this.pads)m.scale.y=1+.28*Math.sin((m.parent===game.pad?.mesh?game.squish:0)*Math.PI*2)
    const slugs=game.shots.filter(s=>!s.tracer),rounds=game.shots.filter(s=>s.tracer)
    this.streaks?.forEach((m,i)=>{
      const s=rounds[i];m.visible=!!s
      if(!s)return
      m.position.copy(s.pos);m.quaternion.setFromUnitVectors(forward,span.copy(s.v).normalize())
    })
    while(slugs.length>this.globs.length){
      const o=glob()
      o.add(new T.Mesh(new T.TorusGeometry(.34,.042,5,22),new T.MeshBasicMaterial()))
      this.globs.push(o);this.scene.add(o)
    }
    this.globs.forEach((o,i)=>{
      const shot=slugs[i];o.visible=!!shot
      if(shot){
        o.position.copy(shot.pos);o.quaternion.copy(cam.quaternion)
        const ring=o.children.at(-1)
        ring.visible=!!(shot.ice||shot.seek)
        ring.material.color.setHex(shot.ice?0x78ffff:0xffdf12)
      }
    })
    const rockets=game.rockets||[]
    while(rockets.length>this.rocketMeshes.length){
      const m=rocketModel();this.rocketMeshes.push(m);this.scene.add(m)
    }
    this.rocketMeshes.forEach((m,i)=>{
      const r=rockets[i];m.visible=!!r
      if(!r)return
      m.position.copy(r.pos);m.quaternion.setFromUnitVectors(forward,span.copy(r.v).normalize())
      if(dt)this.spray(r.pos.x-span.x*.35,r.pos.y-span.y*.35,r.pos.z-span.z*.35,1,[0xffe36b,0xff8a1e,0xffffff],.16)
    })
    for(const m of this.beams){
      const d=m.userData;m.visible=d.t<1
      if(!m.visible)continue
      d.t+=dt/.24;m.material.opacity=Math.max(0,1-d.t);m.children[0].material.opacity=m.material.opacity
      m.scale.x=m.scale.z=1+1.4*d.t
    }
    for(const m of this.booms){
      const d=m.userData;m.visible=d.t<1
      if(!m.visible)continue
      d.t+=dt/.38
      const grow=1-Math.pow(1-Math.min(1,d.t),3)
      m.scale.setScalar(d.radius*(.25+.8*grow))
      m.material.opacity=.55*(1-d.t);m.children[0].material.opacity=.9*(1-d.t)
    }
    for(const b of this.bubbles){
      const bdata=b.userData;b.visible=bdata.t<=1
      if(b.visible){
        b.position.copy(bdata.from).lerp(bdata.to,bdata.t)
        b.quaternion.copy(cam.quaternion);bdata.t+=dt/bdata.duration
      }
    }
    let n=0
    for(const piece of this.bits){
      piece.life-=dt
      if(piece.life<=0)continue
      piece.x+=dt*piece.vx;piece.y+=dt*piece.vy;piece.z+=dt*piece.vz;piece.vy-=dt*16
      dummy.position.set(piece.x,piece.y,piece.z)
      dummy.rotation.set(piece.life*10,piece.spin+time*6,piece.spin*2+time*9)
      const w=piece.h*Math.min(1,piece.life*6)
      dummy.scale.set(w,1.48*w,w);dummy.updateMatrix()
      this.fragments.setMatrixAt(n,dummy.matrix)
      this.fragments.setColorAt(n,piece.col);this.bits[n++]=piece
    }
    this.bits.length=this.fragments.count=n
    if(n){
      this.fragments.instanceMatrix.needsUpdate=true;this.fragments.instanceColor.needsUpdate=true
    }
    this.hand.update({bash:game.bash||0,weapon:game.shown||0,swap:game.swap||0,aim:game.aim,sprint:game.sprint,reload:game.shown?0:game.reload,time,dt,aspect:cam.aspect,speed,grounded:!!ground,vy:vel.y,shot,land,walk,visible:!won&&!this.overview&&!this.spectating&&!(game.delay>0||game.out)})
    this.r.info.reset()
    this.r.setRenderTarget(this.target)
    this.r.clear();this.r.render(this.scene,cam);this.r.clearDepth();this.r.render(this.hand.scene,this.hand.camera)
    this.r.setRenderTarget(null)
    this.grade.material.uniforms.tDiffuse.value=this.target.texture
    this.grade.material.uniforms.time.value=time
    this.r.render(this.grade.scene,this.grade.camera)
  }
}
