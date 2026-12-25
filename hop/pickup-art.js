// Floating power-ups. Each sits above a glowing ring in its weapon colour.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {piece,toy,transform} from './toys.js'
import {WEAPONS,weaponIndex} from './arsenal.js'

const PI=Math.PI
// Gunmetal bodies with the weapon colour kept as a stripe so each still reads at a glance.
const ink=0x1a1b1d,ivory=0xb5ad92,gold=0x8a6a33,steel=0x80868b,gun=0x4a4e52,dark=0x2a2c2e
const halo=new Map()
function ring(color){
  if(!halo.has(color))halo.set(color,[new T.TorusGeometry(.5,.045,8,40).rotateX(PI/2),
    new T.MeshBasicMaterial({color,toneMapped:false,transparent:true,opacity:.9})])
  const [g,m]=halo.get(color),mesh=new T.Mesh(g,m)
  mesh.position.y=-.78
  return mesh
}
const models={
  scatter(p,c){
    p.box(gun,0,0,0,.6,.32,.34,.04)
    p.box(c,0,.02,0,.62,.06,.36,.01)
    p.box(0x4a3a2a,-.16,-.27,0,.16,.36,.18,.03,-.35)
    p.box(dark,.12,-.2,0,.3,.13,.2,.02)
    p.disk(dark,.5,0,0,.15,.14,.26,0,-PI/2,8)
    for(let i=0;i<3;i++){
      const a=i*2*PI/3+PI/2
      p.disk(steel,.62,.12*Math.sin(a),.12*Math.cos(a),.055,.14,.055,0,-PI/2,8)
      p.disk(ink,.7,.12*Math.sin(a),.12*Math.cos(a),.035,.02,.035,0,-PI/2,8)
    }
    p.box(dark,-.06,.18,0,.26,.05,.24,.01)
  },
  lance(p,c){
    p.box(gun,-.1,0,0,.6,.3,.26,.04)
    p.box(c,-.1,.03,0,.62,.05,.28,.01)
    p.disk(dark,.5,0,0,.065,.78,.065,0,-PI/2,8)
    for(const x of [.3,.5,.7])p.disk(new T.Color(c).multiplyScalar(1.8),x,0,0,.095,.05,.095,0,-PI/2,8)
    p.disk(ink,-.08,.25,0,.07,.4,.07,0,-PI/2,8)
    p.orb(new T.Color(2.2,.4,.1),.13,.25,0,.03,.04,.04)
    p.box(0x4a3a2a,-.28,-.25,0,.15,.32,.16,.03,-.3)
    for(const s of [-1,1])p.box(steel,.15,.02,.15*s,.6,.05,.04,.01)
  },
  rocket(p,c){
    p.disk(0x4c5234,0,0,0,.2,.95,.2,0,-PI/2,10)
    for(const x of [-.38,.1,.4])p.disk(x===.1?c:dark,x,0,0,.215,.06,.215,0,-PI/2,10)
    p.disk(ink,.62,0,0,.17,.3,.02,0,-PI/2,10)
    p.disk(new T.Color(2.2,.5,.1),.47,0,0,.17,.05,.17,0,-PI/2,10)
    for(const s of [-1,1]){
      p.box(dark,-.45,.15*s,0,.18,.16,.04,.01,0,0,0)
      p.box(dark,-.45,0,.15*s,.18,.04,.16,.01)
    }
    p.box(0x4a3a2a,-.05,-.27,0,.14,.3,.15,.03,-.3)
  }
}
function shield(){
  // A curved ceramic armour plate in an olive carrier, with a glowing charge strip.
  const core=piece('pickup-shield',p=>{
    const plate=new T.CylinderGeometry(.55,.55,.62,16,1,true,-.62,1.24)
    p.add(plate,0x6a6e66,0,0,-.38)
    p.add(new T.CylinderGeometry(.5,.5,.66,16,1,true,-.62,1.24),0x3e4230,0,0,-.33)
    for(const y of [-.24,.24])p.box(0x2e3224,0,y,.2,.66,.08,.06,.01)
    for(const s of [-1,1])p.box(steel,s*.27,0,.17,.06,.5,.06,.01)
    p.box(new T.Color(.5,1.8,2.2),0,0,.19,.36,.06,.02,.01)
    for(const x of [-.18,0,.18])p.orb(steel,x,.24,.24,.03,.03,.02,0,0,0,6)
  })
  return toy(core,ring(0x62fffa))
}
export function pickup(type){
  if(type==='shield')return shield()
  const w=WEAPONS[weaponIndex[type]]
  const model=piece('pickup-'+type,p=>models[type](p,w.color))
  model.scale.setScalar(1.02)
  return toy(model,ring(w.color))
}
// A small rocket that flies point first along +Z.
export function rocketModel(){
  const flame=new T.Mesh(new T.SphereGeometry(.13,10,8),new T.MeshBasicMaterial({color:0xffa040,toneMapped:false}))
  flame.position.z=-.3
  return toy(piece('rocket-shot',p=>{
    p.disk(0x4c5234,0,0,0,.11,.46,.11,PI/2,0,10)
    p.disk(dark,0,0,.31,.11,.18,.01,PI/2,0,10)
    p.disk(WEAPONS[weaponIndex.rocket].color,0,0,.12,.115,.05,.115,PI/2,0,10)
    for(const s of [-1,1]){
      p.box(dark,0,.11*s,-.2,.03,.1,.12,.01)
      p.box(dark,.11*s,0,-.2,.1,.03,.12,.01)
    }
  }),flame)
}
// An airdrop crate under a parachute. The emblem panels change colour with
// what is inside: red cross for health, brass for ammo, cyan for armor and
// the weapon's own colour for a weapon crate.
export const crateTint=name=>CRATE_TINT[name]??WEAPONS[weaponIndex[name]]?.color??0xffffff
const CRATE_TINT={health:0xd8262e,ammo:0xd9a227,armor:0x3fd8e0,cache:0xff7a1a}
let signs
export function airdrop(){
  const box=piece('airdrop-crate',p=>{
    p.box(0x5b4a32,0,0,0,.95,.8,.95,.04)
    for(const y of [-.33,.33])p.box(0x2d2f31,0,y,0,1,.08,1,.01)
    for(const s of [-1,1])for(const t of [-1,1])p.box(0x2d2f31,s*.45,0,t*.45,.1,.82,.1,.01)
    p.box(0x3a3d40,0,.43,0,.5,.06,.5,.01)
  })
  const emblem=new T.MeshStandardMaterial({color:0xd8262e,emissive:0xd8262e,emissiveIntensity:.35,roughness:.6})
  const white=new T.MeshStandardMaterial({color:0xf2eee2,roughness:.7})
  // The same mark on all four sides, merged so a yard full of crates stays cheap.
  signs??=[[.5,.5,.481],[.36,.11,.483],[.11,.36,.483],[.47,.11,.483]].map(([w,h,out])=>
    mergeGeometries([0,1,2,3].map(i=>new T.PlaneGeometry(w,h).translate(0,0,out).rotateY(i*PI/2))))
  const panels=new T.Group(),[plate,bar,post,stripe]=signs.map((geometry,i)=>new T.Mesh(geometry,i?emblem:white))
  panels.add(plate,bar,post,stripe)
  // The canopy: an olive dome on shroud lines, lit from inside so it reads against the sky.
  const chute=new T.Group()
  const canopy=new T.Mesh(new T.SphereGeometry(1.5,16,8,0,PI*2,0,PI*.42),
    new T.MeshStandardMaterial({color:0x6d7a4a,roughness:.85,side:T.DoubleSide,emissive:0x2a3018}))
  canopy.position.y=2.6;canopy.scale.y=.75
  chute.add(canopy)
  const cords=[]
  for(let i=0;i<6;i++){
    const a=i*PI/3,line=new T.Object3D()
    const top=new T.Vector3(Math.cos(a)*1.35,2.05,Math.sin(a)*1.35),bottom=new T.Vector3(Math.cos(a)*.35,.42,Math.sin(a)*.35)
    line.position.copy(top).add(bottom).multiplyScalar(.5)
    line.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),top.clone().sub(bottom).normalize())
    line.updateMatrix();cords.push(new T.CylinderGeometry(.012,.012,2.5,4).applyMatrix4(line.matrix))
  }
  chute.add(new T.Mesh(mergeGeometries(cords),new T.MeshBasicMaterial({color:0x2a2a22})))
  // A beacon on top so a grounded crate is easy to spot across the yard.
  const beacon=new T.Mesh(new T.SphereGeometry(.09,8,6),new T.MeshBasicMaterial({color:0xff5030,toneMapped:false}))
  beacon.position.y=.5
  const crate=toy(box,panels,chute,beacon)
  crate.userData={chute,beacon,emblem,
    kind(name){
      const color=crateTint(name)
      emblem.color.set(color);emblem.emissive.set(color)
      // Only the health crate keeps the cross; the others show a solid stripe.
      bar.visible=post.visible=name==='health';stripe.visible=name!=='health'
    }}
  return crate
}
