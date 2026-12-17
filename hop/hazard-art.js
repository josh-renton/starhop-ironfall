import * as T from 'three'
import {piece,sparkle,toy} from './toys.js'

const red=0xff2454,orange=0xff8921,gold=0xffdf34,navy=0x212149,metal=0x6876a3,white=0xfffbdd,cyan=0x42fff9
const pi=Math.PI
function mount(parent,child,x=0,y=0,z=0){
  parent.add(child);child.position.set(x,y,z);return child
}
function signal(color){
  return new T.MeshBasicMaterial({color,vertexColors:true})
}
function sides(b,w,h){
  for(const s of [-1,1]){
    const x=s*(w/2-.14)
    b.box(navy,x,h*.5,0,.31,h,.38,.06)
    b.box(metal,x,h*.49,.165,.19,h*.94,.09,.034)
    for(const y of [.12,h-.14])b.box(orange,x,y,0,.42,.26,.48,.054)
    b.orb(gold,x,h,0,.22,.22,.22)
  }
}
export function lockModel(w) {
  const frame=piece('gate'+w,b=>{
    sides(b,w,4.12)
    for(let i=0;i<8;i++)b.box(red,0,.38+.49*i,0,w-.3,.113,.13,.04)
  },sparkle)
  const target=piece('bullseye',b=>{
    for(const [i,c] of [navy,gold,red,white,red,white,red].entries()){
      const radius=[.96,.91,.82,.648,.475,.335,.18][i]
      b.disk(c,0,0,i*.044,radius,.15,radius,pi/2)
    }
  })
  frame.position.set(0,-2.08,-.55)
  return toy(target,frame)
}
function decorate(p,tasks){
  const {w,l,mesh}=p
  function shape(key,build,mat){return mount(mesh,piece('trap-'+key+'-'+w+'-'+l,build,mat))}
  if(p.spin){
    const arm=shape('sweep',b=>{
      b.disk(navy,0,.32,0,.4,.65)
      b.disk(gold,0,.65,0,.41,.15)
      b.box(red,0,.6,0,w-.12,.41,.39,.09)
      for(let i=1;i<w*.5-.15;i+=.81)for(const s of [1,-1])b.box(white,i*s,.6,0,.22,.427,.406,.057)
      for(const s of [1,-1]){
        b.orb(orange,s*(w*.5-.2),.6,0,.36,.36,.36)
        b.disk(navy,s*(w*.5-.2),.6,0,.372,.092)
      }
    })
    tasks.push(()=>arm.rotation.y=p.angle||0)
  }
  if(p.ice){
    shape('ice',b=>{
      b.box(0x65dafa,0,.015,0,w-.27,.056,l-.27,.023)
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
        b.box((i+j)%2?0xc2faff:0x99edff,i*w*.275,.049,j*l*.276,w*.266,.014,l*.266,.007)
        b.box(white,i*w*.275,.058,j*l*.276,.095,.01,1,.005,0,.6)
      }
      for(let i=-2;i<=2;i++)b.disk(0x86eaff,i*w*.19,-.42,l*.5,.025,.72+.27*(i%2),.22)
    })
  }
  if(p.crumble){
    const floor=shape('crumble',b=>{
      b.box(navy,0,.026,0,w-.16,.08,l-.16,.039)
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const x=i*(w-.15)/3,z=j*(l-.15)/3
        b.box((i+j)%2?0xff6523:orange,x,.071,z,(w-.3)/3,.085,(l-.3)/3,.04)
        for(const side of [1,-1])b.box(gold,x+side*.15,.118,z,.12,.01,.47,0,0,-.57)
      }
      for(let i=-3;i<=3;i++)b.box(i%2?gold:navy,i*w/7,-.19,l*.5,w/7,.39,.064)
    })
    tasks.push(t=>floor.position.x=p.touched!=null?.047*Math.sin(t*54):0)
  }
  if(p.gust||p.belt){
    const direction=Math.sign(p.belt||p.gust),belt=!!p.belt
    if(belt)shape('conveyor',b=>{
      b.box(navy,0,.051,0,w-.18,.13,l-.2,.056)
      for(let i=-5;i<=5;i++)b.box(metal,i*(w-.36)/11,.12,0,(w-.55)/11,.029,l-.35,.014)
      for(const side of [-1,1])b.box(gold,0,.14,side*(l*.5-.25),w-.21,.079,.12)
    })
    else shape('blower'+direction,b=>{
      const x=-direction*(w/2-.28)
      b.box(navy,x,.86,0,.54,1.76,2.22,.08)
      b.box(metal,x,.91,0,.59,1.55,2.03,.095)
      for(let i=0;i<5;i++)b.box(cyan,x,.38+i*.25,0,.615,.127,1.64,.046)
    })
    const marks=shape('arrows'+direction+belt,b=>{
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let s of [-1,1]){
        const z=j*l*.258+s*.199
        b.box(belt?gold:cyan,i*w*.228,.149+(belt?0:.26+.34*(j+1)),z,.187,.073,.552,.032,0,-direction*s*.71)
      }
    },sparkle)
    tasks.push(t=>marks.position.x=direction*((t*1.57)%1-.5)*w*.223)
  }
  if(p.swing){
    shape('swing',b=>{
      sides(b,w,4.55)
      b.box(navy,0,4.41,0,w,.39,.46,.082)
      b.disk(orange,0,4.35,0,.35,.66,.35,pi/2)
    })
    const swing=shape('pendulum',b=>{
      b.disk(metal,0,-1.61,0,.111,3.33)
      for(let i=0;i<6;i++)b.disk(gold,0,-.42-i*.44,0,.137,.158)
      b.orb(red,0,-3.52,0,.82,.82,.82,0,0,0,18)
      b.disk(navy,0,-3.52,0,.843,.32)
      for(const y of [-3.68,-3.36])b.disk(gold,0,y,0,.825,.083)
      for(const s of [-1,1])b.box(white,0,-3.52,.835,.163,.822,.076,.03,s*.79)
    })
    swing.position.y=4.35
    tasks.push(()=>swing.rotation.z=p.angle||0)
  }
  if(p.jet||p.spikes||p.pulse||p.piston){
    const hot=p.jet?'geyser':p.spikes?'spike':p.piston?'piston':'shutter'
    shape(hot+'base',b=>{
      if(p.pulse||p.piston)sides(b,w,4.76)
      if(p.piston)b.box(navy,0,4.77,0,w,.4,1.42,.087)
      if(p.jet)b.disk(navy,0,.04,0,1.32,.13)
      else b.box(navy,0,.04,0,w-.08,.13,1.34,.044)
    })
    const lamp=shape(hot+'led',b=>{
      if(p.jet)b.add(new T.TorusGeometry(1.19,.088,7,36),white,0,.12,0,pi/2)
      else for(const z of [-.537,.537])b.box(white,0,.116,z,w-.21,.058,.166)
      for(const s of [-1,1])b.orb(white,s*(p.jet?1.26:w*.5-.18),.23,.64,.155,.155,.155)
    },signal(0x38ff93))
    const moving=shape(hot,b=>{
      if(p.spikes){
        const n=Math.floor(w/.52)
        for(let i=0;i<n;i++){
          const x=(i-(n-1)*.5)*(w-.26)/n
          b.disk(red,x,.48,0,.296,.92,.01)
          b.disk(white,x,.82,0,.096,.32,.006)
        }
      }else if(p.jet){
        for(let i=0;i<7;i++){
          const a=i*2*pi/7
          b.disk(i%2?orange:red,.655*Math.sin(a),1.37,.655*Math.cos(a),.497,2.82+Math.sin(3*a)*.51,.063)
        }
        b.disk(0xfff598,0,1.94,0,.63,3.88,.08)
      }else if(p.pulse){
        for(let j=0;j<3;j++){
          b.box(red,0,.42+j*.687,0,w-.3,.181,.16)
          b.box(white,0,.42+j*.687,.081,w-.44,.056,.02)
        }
      }else{
        b.box(orange,0,.46,0,w-.42,.92,1.62,.09)
        b.box(navy,0,.09,0,w-.43,.155,1.69)
        for(let j=-3;j<=3;j++)b.box(navy,j*w/8,.47,.822,.262,.68,.036,0,.42)
        for(const s of [-1,1])b.disk(metal,s*w*.26,2.24,0,.247,3.67)
      }
    },p.pulse||p.jet?sparkle:undefined)
    tasks.push(t=>{
      const progress=p.ext||0
      lamp.material.color.setHex(progress>.06?red:p.warn?(Math.sin(t*29)>0?orange:white):0x12ff83)
      if(p.piston)moving.position.y=p.lower??3.96
      else{
        moving.visible=progress>.04
        moving.scale.y=p.pulse?1:progress
        if(p.jet)moving.rotation.y=t*4.6
      }
    })
  }
}
function barrier(){
  const g=new T.Group()
  mount(g,new T.Mesh(new T.SphereGeometry(2.13,28,20),new T.MeshBasicMaterial({color:0x00c8ff,transparent:true,opacity:.18,depthWrite:false})))
  mount(g,piece('shield-bands',b=>{
    for(let i=-1;i<=1;i++)b.add(new T.TorusGeometry(i?1.868:2.12,.036,5,50),cyan,0,i,0,pi/2)
  },sparkle))
  return g
}
function shieldOrb(){
  return toy(piece('shield-node',b=>{
    b.add(new T.OctahedronGeometry(.59),0x00cffa)
    b.add(new T.TorusGeometry(.61,.06,8,28),navy)
    b.add(new T.TorusGeometry(.66,.038,8,28),gold)
    b.orb(white,-.12,.19,.39,.074,.143,.045,-.55)
  }),piece('neon-node',b=>{
    b.add(new T.TorusGeometry(.526,.023,6,26),white)
  },sparkle))
}
function disk(mat,r,inside=0){
  return new T.Mesh(new T.RingGeometry(inside,r,56),mat).rotateX(-pi/2)
}
function blastZone(){
  const root=new T.Group()
  const light=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:true,opacity,side:T.DoubleSide,depthWrite:false})
  mount(root,disk(light(red,.34),1))
  mount(root,disk(light(0xff3330),1.025,.92),0,.023)
  mount(root,disk(light(white),.91,.886),0,.026)
  const meteor=mount(root,piece('meteor',b=>{
    b.add(new T.IcosahedronGeometry(.37,1),orange)
    b.disk(gold,0,.67,0,.38,1.29,.018)
  }))
  return {root,meteor}
}
function ringWave(){
  const root=new T.Group()
  const ring=mount(root,new T.Mesh(new T.CylinderGeometry(1,1,.62,76,1,true),new T.MeshBasicMaterial({color:red,side:T.DoubleSide,transparent:true,opacity:.52,depthWrite:false})))
  for(const h of [-.25,.25])mount(root,new T.Mesh(new T.TorusGeometry(1,.009,6,72),new T.MeshBasicMaterial({color:0xfffb66})),0,h).rotation.x=pi/2
  return {root,ring}
}
export function initHazards(scene,course){
  const tasks=[],pools={wave:[],drop:[]},boss=course.boss
  for(const p of course.platforms)decorate(p,tasks)
  const shield=mount(scene,barrier()),nodes=[0,1,2].map(()=>mount(scene,shieldOrb()))
  const fence=mount(scene,piece('boss-barrier',b=>{
    for(const s of [-1,1])b.box(red,0,1.97,0,.24,4.81,.15,.061,s*.87)
  },sparkle),course.goal.x,course.goal.y,course.goal.z)
  const aura=mount(scene,piece('charge-boss',b=>{
    b.add(new T.TorusGeometry(1.92,.085,6,46),gold)
    b.add(new T.TorusGeometry(2.04,.031,6,46),white)
  },sparkle))
  return (game,camera)=>{
    for(const step of tasks)step(game.time)
    fence.visible=!game.bossOnly&&!boss.dead
    shield.visible=!boss.dead&&!!boss.mask
    shield.position.set(boss.x,boss.y+boss.r,boss.z)
    aura.visible=!boss.dead&&boss.charge>0
    aura.position.copy(shield.position);aura.quaternion.copy(camera.quaternion)
    aura.scale.setScalar(1.48-.64*boss.charge)
    for(const [i,node] of nodes.entries()){
      node.visible=shield.visible&&!!(boss.mask&(1<<i))
      if(!node.visible)continue
      const o=boss.orbs[i]
      node.position.set(o.x,o.y,o.z);node.quaternion.copy(camera.quaternion)
      node.rotation.z+=game.time
    }
    const count={wave:0,drop:0}
    for(const a of game.zones){
      if(a.type==='wave'&&a.age<0)continue
      const pool=pools[a.type],i=count[a.type]++
      if(!pool[i]){
        pool[i]=a.type==='wave'?ringWave():blastZone()
        scene.add(pool[i].root)
      }
      const fx=pool[i],r=fx.root
      r.visible=true;r.position.set(a.x,a.y+(fx.ring?.36:.09),a.z)
      r.scale.set(a.radius,1,a.radius)
      if(fx.meteor){
        fx.meteor.visible=a.age<0
        fx.meteor.position.y=.19+10*Math.max(0,-a.age)
        fx.meteor.rotation.y=game.time*5
        r.children[0].material.opacity=a.age<0?.28+.15*Math.sin(game.time*27):.85
        r.children[1].material.color.setHex(a.boss==='frost'?cyan:orange)
      }
    }
    for(const type of ['wave','drop'])for(let i=count[type];i<pools[type].length;i++)pools[type][i].root.visible=false
  }
}
