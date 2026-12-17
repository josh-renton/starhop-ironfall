import * as T from 'three'
import {piece,sparkle,star} from './toys.js'
import {padX,padZ} from './rules.js'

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
