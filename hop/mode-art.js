import * as T from 'three'
import {piece,sparkle,toy} from './toys.js'
import {padX,padZ} from './rules.js'
import {ZOMBIE_SCALE} from './survival.js'

const dark=0x172044,gold=0xffd22b,cyan=0x00efff,pink=0xff3085,white=0xfffbda
const half=Math.PI/2
function attach(parent,part,x=0,y=0,z=0){
  parent.add(part);part.position.set(x,y,z);return part
}
function ring(b,c,r,w,x,y,z){
  b.add(new T.TorusGeometry(r,w,8,48),c,x,y,z,half)
}
function plate(side){
  return piece('team-pad'+side,b=>{
    const color=side<0?cyan:pink
    b.disk(dark,0,.057,0,1.16,.14)
    b.disk(color,0,.126,0,1.04,.058)
    b.disk(dark,0,.165,0,.83,.025)
    ring(b,white,1.1,.029,0,.129,0)
    for(const s of [-1,1])b.box(color,.13*s,.19,.083,.16,.044,.718,.02,0,-s*.54)
  },sparkle)
}
export function gateArt(gate,coop){
  const {p}=gate
  const rail=attach(p.mesh,piece('team-rail'+p.w,b=>{
    for(let j=0;j<7;j++)b.box(0xff3d57,0,.51+j*.51,0,p.w,.102,.079,.034)
    for(const side of [-1,1]){
      b.box(dark,side*(p.w/2-.18),2,0,.3,4,.39,.055)
      b.orb(gold,side*(p.w/2-.18),4,0,.221,.221,.221)
    }
    b.box(dark,0,2,0,1.43,1.4,.21,.24)
    b.add(new T.TorusGeometry(.269,.085,6,24),gold,0,2.26,.155)
    b.box(gold,0,1.907,.176,.81,.56,.154,.073)
    b.orb(dark,0,1.925,.263,.102,.132,.044)
  },sparkle),0,0,-2.53)
  const pads=coop?[-1,1].map(s=>{
    const base=attach(p.mesh,plate(s),s*padX,0,padZ)
    const active=attach(base,piece('power-live',b=>{
      b.disk(0x04ed8b,0,.219,0,1.012,.06)
      b.box(white,.113,.258,0,.172,.018,.9,0,0,-.66)
      b.box(white,-.261,.258,.108,.172,.018,.53,0,0,.72)
    },sparkle))
    const indicator=attach(base,piece('pointer'+s,b=>{
      for(const side of [-1,1])b.box(s<0?cyan:pink,.15*side,0,0,.444,.133,.142,.038,.68*side)
    },sparkle))
    return {active,indicator}
  }):[]
  return t=>{
    rail.visible=!gate.guard.dead||(coop&&!gate.linked)
    for(const [i,{active,indicator}] of pads.entries()){
      active.visible=gate.linked||!!(gate.pads&(1<<i))
      indicator.visible=!active.visible
      indicator.position.y=.78+.18*Math.sin(t*4)
    }
  }
}

export function buildArena(scene,course){
  for(const p of course.platforms){
    p.mesh=attach(scene,new T.Group(),p.x,p.y,p.z)
    const accent=p.z>0?pink:cyan
    attach(p.mesh,piece('plaza-'+p.i,b=>{
      const h=p.cover?p.y:2.8
      b.box(0x161535,0,-h/2,0,p.w,h,p.l,.16)
      b.box(p.cover?0x413b81:0x253572,0,-.138,0,p.w,.278,p.l,.109)
      if(p.start){
        for(let i=-7;i<=7;i++)b.box(0x5166a0,0,.009,i*2,22.6,.012,.037)
        for(let i=-5;i<=5;i++)b.box(0x5166a0,i*2,.009,0,.037,.012,29.6)
        for(const s of [-1,1]){
          const c=s>0?pink:cyan
          ring(b,c,1.68,.084,0,.051,12.2*s)
          ring(b,white,1.42,.032,0,.051,12.2*s)
          for(let j=0;j<3;j++)for(const r of [-1,1])
            b.box(c,r*.32,.027,s*(10.1-j*.69),.86,.04,.214,.026,0,-s*r*.58)
        }
        ring(b,gold,4,.071,0,.032,0)
      }
      if(p.cover){
        for(const s of [-1,1]){
          b.box(0x524eab,0,-h*.51,s*(p.l*.5-.012),p.w-.19,h-.5,.087,.041)
          for(let i=0;i<3;i++)b.box(dark,(i-1)*.33,-h*.52,s*p.l*.5,.165,.62,.146,.024,-.42)
          for(const r of [-1,1])b.box(0x9b91f8,r*(p.w/2-.31),-h*.53,s*p.l*.5,.114,h-.59,.152,.031)
        }
      }
    }))
    attach(p.mesh,piece('prism-light-'+p.i,b=>{
      for(const s of [-1,1]){
        const color=p.start?(s===1?pink:cyan):accent
        for(const y of [-.204,-(p.cover?p.y-.138:1.15)]){
          b.box(color,0,y,s*p.l/2,p.w-.13,.142,.046)
          b.box(color,s*p.w/2,y,0,.046,.142,p.l-.13)
        }
        b.box(color,0,.02,s*(p.l/2-.126),p.w-.25,.03,.104)
        if(p.start){
          b.box(color,0,.019,s*14.38,22.45,.021,.152)
          for(const r of [-1,1]){
            b.box(color,r*11.24,.019,s*7.14,.147,.028,14.25)
            // Tall luminous team markers, beyond the edges of the floor.
            for(let i=0;i<4;i++)b.box(color,r*(3.04+i*.72),1.75,s*16,.24,3.84+i*.81,.25,.07)
          }
        }
      }
    },sparkle))
  }
}

// The same slabs define movement, bullet impacts and the arena scenery.
export function buildField(scene,c){
  const ice=c.map===2,key='field-'+c.map
  const paint=ice?0x69ccdb:0xf09a3c,steel=0x293338,base=ice?0x71878e:0x675f54
  for(const p of c.platforms){
    const {w,l,y,edge}=p
    p.mesh=attach(scene,new T.Group(),p.x,y,p.z)
    if(!p.cover){
      attach(p.mesh,piece(key+'-apron',b=>{
        b.box(base,0,-1,0,w,2,l)
        for(let x=-24;x<=24;x+=4)b.box(steel,x,.004,0,.024,.008,59)
        for(let z=-28;z<=28;z+=4)b.box(steel,0,.004,z,49,.008,.024)
        for(const s of [-1,1]){
          b.box(paint,s*22,.012,0,.14,.012,54)
          b.box(paint,0,.012,s*27,44,.012,.14)
          for(let i=-12;i<=12;i++)b.box(0xd2c4a2,s*2.2,.013,i*2,.094,.012,1.12)
          for(let i=-9;i<=9;i++)b.box(steel,i*2,.017,s*18,1.2,.014,.1)
        }
        ring(b,paint,4,.05,0,.02,0)
        ring(b,steel,3.77,.032,0,.02,0)
        for(const a of c.items){
          b.disk(steel,a.dx,.024,a.dz,1.02,.045)
          ring(b,paint,.93,.044,a.dx,.062,a.dz)
        }
      }))
      continue
    }
    const id=key+'-'+p.i
    const panel=edge?steel:ice?0xabbcc2:[0x933d26,0x48626a,0x977130][p.i%3]
    attach(p.mesh,piece(id,b=>{
      b.box(panel,0,-y/2,0,w,y,l,.055)
      for(const s of [-1,1]){
        for(const h of [-.13,-y+.16]){
          b.box(steel,0,h,s*l/2,w,.28,.1)
          b.box(steel,s*w/2,h,0,.1,.28,l)
        }
        const pitch=edge?3:ice?1.85:.59
        for(let i=pitch/2;i<w;i+=pitch)b.box(edge?base:panel,i-w/2,-y/2,s*l/2,edge?.24:.13,y-.46,.15)
        for(let i=pitch/2;i<l;i+=pitch)b.box(edge?base:panel,s*w/2,-y/2,i-l/2,.15,y-.46,edge?.24:.13)
        for(const t of [-1,1]){
          const x=s*(w/2-.14),z=t*(l/2-.14)
          b.box(steel,x,-y/2,z,.36,y,.36)
          b.box(paint,x,-.72,z,.39,.48,.39)
        }
        if(!edge){
          b.box(steel,0,-1.28,s*(l/2+.08),1.56,.63,.04)
          for(let i=-2;i<=2;i++)b.box(paint,i*.28,-1.28,s*(l/2+.11),.165,.54,.04,0,.42)
        }
      }
    }))
    attach(p.mesh,piece(id+'-lights',b=>{
      for(const s of [-1,1]){
        b.box(paint,0,-.32,s*(l/2+.081),w-.38,.074,.035)
        b.box(paint,s*(w/2+.081),-.32,0,.035,.074,l-.38)
        if(edge){
          for(let j=3;j<w;j+=6)b.box(0xffefbe,j-w/2,-1,s*.61,1.3,.19,.08)
          for(let j=3;j<l;j+=6)b.box(0xffefbe,s*.61,-1,j-l/2,.08,.19,1.3)
        }
      }
    },sparkle))
  }
}

// Ragged uniforms, luminous eyes and outstretched arms. Feet pivot at the hip.
// Six kinds of dead: walker, runner, brute, spitter, exploder and the Abomination boss.
export {ZOMBIE_SCALE}
const SKIN=[0x819c6b,0x98b6a6,0x7d8970,0xa3ad5c,0x8f8a62,0x6f7a5e]
const COAT=[0x465741,0x9d3c27,0x313c47,0x4f5228,0x5a3a22,0x3a1714]
const EYES=[0xffd029,0xff4126,0xffd029,0x9cff3a,0xff9a1a,0xff2a12]
export function zombie(type){
  const id='undead-'+type,skin=SKIN[type],coat=COAT[type],boots=0x201d1b
  const heavy=type===2||type===5
  const body=piece(id,b=>{
    b.box(coat,0,1.06,0,.65,.77,.4,.072,0,0,.16)
    b.box(boots,0,.81,-.04,.69,.13,.43,.016)
    b.box(0x312e27,0,1.15,.21,.46,.45,.07,.02)
    for(let i=0;i<3;i++)b.box(0x843225,-.12+i*.09,1.14,.26,.035,.32-i*.05,.025,0,-.45)
    b.box(skin,0,1.65,.17,.49,.51,.48,.09,-.12)
    // A spitter's jaw hangs open over a swollen throat.
    if(type===3){
      b.box(0x1a0f0c,0,1.43,.36,.3,.2,.12,.02,-.2)
      b.box(skin,0,1.33,.32,.36,.09,.3,.03,-.3)
    }else b.box(0x281c19,0,1.51,.406,.32,.119,.035,.01,-.08)
    for(let i=-1;i<2;i++)b.box(0xe6d1a6,i*.083,1.54,.43,.055,.056,.02)
    for(const s of [-1,1]){
      b.box(boots,.12*s,1.71,.401,.19,.14,.052,.022,s*.17)
      if(heavy)b.box(0x6d7470,.39*s,1.39,.03,.29,.32,.58,.05)
    }
    if(heavy)b.disk(boots,0,1.89,.16,.36,.23,.29)
    else b.box(boots,-.05,1.911,.12,.41,.08,.4,.03,.1)
    // A bloated, split belly on the exploder.
    if(type===4){
      b.orb(0x7a6a4a,0,1.02,.16,.5,.47,.42)
      b.orb(0x4a2a1a,0,1.02,.5,.18,.26,.05)
    }
    // Bone spurs along the Abomination's back and shoulders.
    if(type===5)for(let i=0;i<5;i++){
      b.box(0xd8cba6,(i-2)*.13,1.42+Math.abs(i-2)*-.05,-.26,.06,.34-Math.abs(i-2)*.06,.06,.01,0,0,-.6)
      if(i<2)for(const s of [-1,1])b.box(0xd8cba6,s*(.36+i*.08),1.6,.03,.05,.26,.05,.01,s*.5)
    }
  })
  const eyes=piece(id+'-eyes',b=>{
    for(const s of [-1,1])b.box(EYES[type],s*.119,1.71,.436,.127,.067,.045,.016,s*.19)
    // Glowing acid in the spitter's throat; hot sores across the exploder's belly.
    if(type===3)b.orb(0x9cff3a,0,1.4,.28,.17,.15,.16)
    if(type===4)for(let i=0;i<7;i++){
      const a=i*2.4,r=.18+.1*(i%3)
      b.orb(i%2?0xff9a1a:0xffd27a,Math.sin(a)*r,1.02+Math.cos(a)*r*.9,.45+.05*(i%2),.07,.07,.05)
    }
  },sparkle)
  const root=toy(body,eyes),limbs=[]
  for(const s of [-1,1]){
    const arm=attach(root,piece(id+'arm',b=>{
      b.box(coat,0,0,.19,.21,.22,.49,.05)
      b.box(skin,0,0,.59,.16,.16,.42,.04)
      b.box(skin,0,-.05,.82,.18,.23,.16,.04)
      if(type===5)for(let i=0;i<3;i++)b.box(0xd8cba6,(i-1)*.06,-.12,.95,.035,.05,.12,.01)
    }),s*.391,1.31,.08)
    const leg=attach(root,piece(id+'leg',b=>{
      b.box(coat,0,-.29,0,.245,.61,.28,.04)
      b.box(boots,0,-.64,.042,.254,.23,.39,.035)
    }),s*.173,.76,0)
    limbs.push({arm,leg,s})
  }
  const size=ZOMBIE_SCALE[type]
  root.scale.setScalar(size)
  // While climbing, arms reach up over the lip in turn and the legs scrabble.
  // charge winds up an attack: a spitter rears back, an exploder swells and
  // shudders, and the boss raises both arms for a slam.
  root.userData.animate=(t,_,climb=0,charge=0)=>{
    const stride=Math.sin(t*[6,10,5,6,7,4][type]*(climb?1.7:1))*(charge&&type!==4?.2:1)
    body.rotation.z=eyes.rotation.z=stride*.043
    body.rotation.x=eyes.rotation.x=type===3?-.32*charge:0
    if(type===4)root.scale.setScalar(size*(1+charge*(.2+.06*Math.sin(t*47))))
    for(const {arm,leg,s} of limbs){
      if(climb){
        leg.rotation.x=s*stride*.75-.35
        arm.rotation.x=-1.6+s*stride*.4
        arm.rotation.y=0
      }else if(type===5&&charge){
        leg.rotation.x=s*stride*.48
        arm.rotation.x=.24-2.9*charge;arm.rotation.y=s*.25*charge
      }else{
        leg.rotation.x=s*stride*.48
        arm.rotation.x=.24+s*(.19+.25*stride)
        arm.rotation.y=s*.11
      }
    }
  }
  return root
}
