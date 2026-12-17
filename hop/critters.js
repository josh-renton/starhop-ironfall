import * as T from 'three'
import {enemy,gradient,piece,toy,sparkle} from './toys.js'
// Scarred hides, iron and bone, with hot glows for eyes and weak points.
const ink=0x151413,white=0xb9ae8e,gold=0x8a6a33,red=0x4a0d10,cyan=new T.Color(1.9,.6,.12)
const colors={
  hare:[0x3a2a26,0x7a5a4a],shell:[0x1f2a24,0x56664a],bat:[0x1e1a26,0x4a3f5a],
  cap:[0x4a3a22,0x8a7a5a],owl:[0x26323a,0x6a808a],puffer:[0x4a3418,0x8a6a2a],
  salamander:[0x2a1410,0x7a2a18],eye:[0x1e1a2a,0x4a4060],ghost:[0x2a3836,0x7a948e]
}
const tau=Math.PI*2
const rage=new T.Color(2.3,.42,.08)
function eye(b,x,y,z,size,s){
  const dot=(c,dx,dy,dz,w,h,d)=>b.orb(c,x+size*dx,y+size*dy,z+size*dz,size*w,size*h,size*d,0,s*.17)
  // Sunken sockets, a glowing slit and a heavy scowl.
  dot(ink,0,0,0,.184,.212,.079)
  dot(0x1a1311,0,0,.029,.16,.17,.075)
  dot(rage,-s*.02,-.02,.086,.11,.055,.047)
  b.orb(ink,x+s*.013,y+size*.11,z+size*.09,size*.24,size*.08,size*.06,s*.5,s*.25)
}
function body(b,k){
  const [lo,hi]=colors[k],shade=gradient(lo,hi),foot=k==='owl'||k==='cap'?0x2e3033:lo
  const airborne=['ghost','eye','puffer','bat'].includes(k)
  const width=k==='puffer'?.665:k==='cap'?.47:.59
  b.orb(shade,0,.69,0,width,.576,.534,0,0,0,22)
  if(k!=='eye'){
    for(const s of [-1,1]){
      if(k==='owl')b.orb(white,.226*s,.75,.4,.294,.316,.13,0,.34*s)
      eye(b,.193*s,.723,k==='owl'?.527:.484,k==='cap'?.83:1,s)
      // Riveted cheek plates in place of blush.
      if(k!=='cap')b.box(0x3d4043,s*.36,.56,.43,.14,.1,.05,.02,0,s*.5)
      if(!airborne)b.orb(foot,s*.279,.135,.082,.188,.133,.27,0,s*.28)
    }
    if(k==='owl')b.disk(gold,0,.536,.64,.015,.238,.135)
    else{
      b.orb(ink,0,.478,.488,.153,.081,.04)
      b.orb(red,0,.445,.52,.077,.037,.023)
      for(const s of [-1,1])b.disk(white,.089*s,.498,.532,.006,.109,.043)
    }
  }
  switch(k){
    case 'hare':
      for(const s of [-1,1]){
        b.orb(shade,.29*s,1.41,0,.175,.54,.146,-s*.27)
        b.orb(white,.29*s,1.42,.091,.103,.426,.088,-s*.27)
        b.orb(0x3d4043,.465*s,.41,.27,.194,.207,.187)
        b.disk(0x6e7276,.465*s,.42,.27,.205,.078)
      }
      b.orb(white,0,.405,-.517,.255,.255,.255)
      break
    case 'cap':
      b.orb(0x2a1e14,0,1.109,0,.82,.397,.775)
      b.orb(gradient(0x3a2a18,0x6a5232),0,1.218,0,.802,.473,.76)
      b.orb(white,0,1.39,.657,.176,.145,.08,-.16,0,-.39)
      for(let i=0;i<8;i++){
        const a=i*tau/8+.41
        // Toxic blisters on the cap.
        b.orb(i%2?new T.Color(1.2,1.5,.2):0x5a4a2a,.72*Math.sin(a),1.28,.686*Math.cos(a),.13,.124,.089,0,a)
      }
      break
    case 'shell':
      b.orb(gradient(0x1a201c,0x4a5640),0,.76,-.19,.715,.657,.546)
      b.disk(gold,0,.549,-.14,.739,.106,.732)
      for(const s of [-1,1]){
        b.disk(white,.39*s,1.247,-.09,.184,.46,.02,0,-s*.56)
        b.orb(ink,s*.564,.355,.113,.162,.24,.184)
      }
      break
    case 'bat':
      for(const s of [-1,1]){
        b.disk(0x1e1a26,.337*s,1.203,0,.26,.626,.013,0,-s*.39)
        b.orb(0x3a2a30,.345*s,1.188,.131,.103,.214,.039,-s*.39)
        b.disk(white,.128*s,.437,.487,.013,.224,.056)
      }
      break
    case 'owl':
      for(const s of [-1,1]){
        b.orb(0x1e282e,.39*s,1.173,0,.143,.332,.171,-s*.8)
        b.orb(white,.421*s,1.201,.08,.097,.27,.093,-s*.8)
      }
      b.add(new T.OctahedronGeometry(.153),cyan,0,1.185,.28)
      break
    case 'puffer':
      for(let i=0;i<12;i++){
        const a=i*tau/12
        b.disk(i%2?0x2a1e10:0x6a5228,-Math.sin(a)*.656,.69+Math.cos(a)*.626,0,.135,.367,.012,0,a)
      }
      b.add(new T.TorusGeometry(.127,.044,6,16),0x3a2a18,0,.484,.515)
      break
    case 'salamander':
      for(const s of [-1,1]){
        b.disk(ink,.37*s,1.14,-.009,.186,.49,.041,0,-s*.47)
        b.disk(gold,.451*s,1.314,-.009,.105,.211,.005,0,-s*.47)
        for(let i=0;i<3;i++)b.orb(i===1?new T.Color(2.2,.6,.1):0x3a1a10,.561*s,.92-i*.168,-.103,.353,.101,.093,s*(.64-.32*i))
      }
      b.orb(red,0,.393,-.64,.2,.171,.551,0,0,.33)
      b.disk(gold,0,.832,-1.073,.213,.721,.014)
      break
    case 'eye':
      b.add(new T.TorusGeometry(.377,.089,8,28),ink,0,.714,.419)
      b.orb(ink,0,.714,.404,.419,.42,.16)
      b.add(new T.TorusGeometry(.305,.04,8,28),cyan,0,.714,.535)
      b.orb(new T.Color(2.3,.35,.1),0,.71,.554,.206,.08,.084)
      b.disk(ink,0,1.345,0,.048,.33)
      b.orb(cyan,0,1.53,0,.119,.119,.119)
      break
    case 'ghost':
      for(let i=0;i<7;i++){
        const a=i*tau/7
        b.orb(shade,.396*Math.cos(a),.287,.38*Math.sin(a),.214,.27,.219)
      }
      b.orb(hi,.094,1.215,-.046,.158,.255,.113,-.55)
  }
}
export function creature(f){
  const k=f.kind
  if(!colors[k])return enemy(k)
  const face=piece('body-'+k,b=>body(b,k))
  const root=toy(face)
  const parts=[1,-1].map(s=>{
    const part=piece('arms-'+k,b=>{
      if(k==='bat'){
        b.orb(0x1e1a26,.35,.077,0,.568,.196,.075,.32)
        for(let i=0;i<3;i++)b.disk(i===1?0x2a2430:0x3a2e3a,.26+i*.21,-.024+i*.076,0,.02,.656-i*.068,.206,0,-.24)
      }else if(k==='owl'||k==='puffer'){
        for(let i=0;i<3;i++)b.orb(k==='owl'?[0x2e3a42,0x4a5a62,0x6a7a80][i]:0x4a3418,.237,.121-i*.144,0,.379-i*.047,.114,.126,.23-.37*i)
      }else if(k==='eye'){
        b.box(ink,.134,0,0,.34,.58,.51,.089)
        for(let i=-1;i<=1;i++)b.box(cyan,.156,i*.124,.258,.189,.059,.024,.01)
        b.orb(gold,.313,0,0,.059,.126,.126)
      }else if(k==='shell'){
        b.box(0x2a2e30,0,0,0,.68,1.09,.244,.06)
        b.box(0x4a5056,0,0,.097,.61,.985,.175,.04)
        for(const y of [-1,1])b.box(gold,0,.175*y,.183,.355,.095,.07,.027,y*.47)
      }else b.orb(colors[k][0],.048,0,0,.13,.17,.177)
    })
    part.scale.x=s;root.add(part)
    return part
  })
  root.userData.animate=(t,_,charge)=>{
    const closed=f.closed
    if(k==='ghost'){
      root.scale.setScalar(closed?.68:1)
      face.visible=!closed||Math.sin(t*24)>-.14
    }
    face.scale.y=1+.038*Math.sin(t*4)+.085*charge
    for(const [i,part] of parts.entries()){
      const s=i?-1:1
      if(k==='shell'){
        part.position.set(s*(closed?.334:.653),.673,closed?.693:-.11)
        part.rotation.y=s*(closed?0:1.29)
      }else{
        const wing=k==='bat'||k==='owl'
        part.position.set(s*(k==='puffer'?.651:.507),wing?.756:.564,.046)
        part.rotation.z=s*(wing?.73*Math.sin(t*15):.24*Math.sin(t*5)+charge*.7)
      }
    }
  }
  return root
}
export function keeperBadge(){
  return piece('gold-key',b=>{
    b.add(new T.TorusGeometry(.193,.069,7,24),gold,0,.209,0)
    b.box(gold,0,-.179,0,.11,.49,.113,.026)
    for(let i=0;i<2;i++)b.box(gold,.098,-.19-.162*i,0,.203,.082,.123,.014)
  },sparkle)
}
