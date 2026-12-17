// A single set of vertex-coloured parts per toy. Only moving pieces need their own draw call.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const PI = Math.PI, TAU = 2 * PI
const navy = 0x2a1741, ivory = 0xfffcea, gold = 0xffba09
const sugar = new T.MeshPhongMaterial({vertexColors:true, specular:0x313039, shininess:36})
const enamel = new T.MeshPhongMaterial({vertexColors:true, emissive:0x743600, specular:0x776641, shininess:26})
const sparkle = new T.MeshBasicMaterial({vertexColors:true})
const cache = new Map()
const v = new T.Vector3(), n = new T.Vector3(), c = new T.Color()
const transform = (x,y,z,rx=0,ry=0,rz=0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).setPosition(x,y,z)
function gradient(low,high) {
  const a = new T.Color(low), b = new T.Color(high)
  return (x,y) => c.lerpColors(a,b,.5+.5*y)
}

class Parts {
  positions = []
  normals = []
  colors = []
  indices = []
  frame = new T.Matrix4()
  add(g, tint, x=0,y=0,z=0, rx=0,ry=0,rz=0, sx=1,sy=1,sz=1) {
    const base = this.positions.length/3
    const m = transform(x,y,z,rx,ry,rz).scale(v.set(sx,sy,sz)).premultiply(this.frame)
    const normal = new T.Matrix3().getNormalMatrix(m)
    const {position,normal:normals} = g.attributes
    const shade = typeof tint==='function'
    if (!shade) c.set(tint)
    for(let i=0;i<position.count;i++) {
      v.fromBufferAttribute(position,i)
      if(shade) c.set(tint(v.x,v.y,v.z,i))
      v.applyMatrix4(m)
      n.fromBufferAttribute(normals,i).applyNormalMatrix(normal)
      this.positions.push(v.x,v.y,v.z)
      this.normals.push(n.x,n.y,n.z)
      this.colors.push(c.r,c.g,c.b)
    }
    if(g.index) for(const i of g.index.array) this.indices.push(base+i)
    else for(let i=0;i<position.count;i++) this.indices.push(base+i)
  }
  orb(tint,x,y,z,w,h,d,rz=0,ry=0,rx=0,segments=12) {
    this.add(new T.SphereGeometry(1,segments,Math.ceil(segments*.66)),tint,x,y,z,rx,ry,rz,w,h,d)
  }
  box(tint,x,y,z,w,h,d,r=0,rz=0,ry=0,rx=0) {
    this.add(r?new RoundedBoxGeometry(w,h,d,r>.1?3:1,r):new T.BoxGeometry(w,h,d),tint,x,y,z,rx,ry,rz)
  }
  disk(tint,x,y,z,r,h,top=r,rx=0,rz=0,segments=24) {
    this.add(new T.CylinderGeometry(top,r,h,segments),tint,x,y,z,rx,0,rz)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setIndex(this.indices)
    return g
  }
}
function piece(key,make,material=sugar) {
  if(!cache.has(key)) {
    const p = new Parts()
    make(p)
    cache.set(key,p.geometry())
  }
  const mesh = new T.Mesh(cache.get(key),material)
  mesh.castShadow = mesh.receiveShadow = material!==sparkle
  return mesh
}
function toy(...meshes) {
  const t = new T.Group()
  t.add(...meshes)
  return t
}

// Round off the corners of the raised appliqués before bevelling their edges.
function badge(p,points,tint,x,y,z,depth,bevel,round=.15) {
  const shape = new T.Shape()
  points.forEach(([u,w],i)=>{
    const a = points[(i+points.length-1)%points.length], b = points[(i+1)%points.length]
    shape[i?'lineTo':'moveTo'](u+(a[0]-u)*round,w+(a[1]-w)*round)
    shape.quadraticCurveTo(u,w,u+(b[0]-u)*round,w+(b[1]-w)*round)
  })
  shape.closePath()
  const g = depth ? new T.ExtrudeGeometry(shape,{depth,curveSegments:2,bevelThickness:bevel,
    bevelSize:bevel,bevelSegments:1}) : new T.ShapeGeometry(shape,2)
  p.add(g,tint,x,y,z)
}
function star(p,tint,r,y,z,bevel) {
  const points = Array.from({length:10},(_,i)=>{
    const a = PI*i/5, d = i%2?r*.53:r
    return [d*Math.sin(a),d*Math.cos(a)]
  })
  badge(p,points,tint,0,y,z,bevel,bevel,.22)
}

// Scrap: a heavy brass hex nut with a dark bore and worn chamfers.
const scrapBrass = 0x9a7a3a, scrapDark = 0x2a2218, iron = 0x3d4043, gunmetal = 0x575b5f, steel = 0x80868b, char = 0x252220, bone = 0xc2b694
function doubloon(p) {
  p.disk((x,y)=>y>0?0xb8924a:scrapBrass,0,0,0,.39,.16,.39,PI/2,0,6)
  for(const z of [-.085,.085]) {
    p.disk(0x7a5e2c,0,0,z,.33,.02,.33,PI/2,0,6)
    p.disk(scrapDark,0,0,z*1.05,.15,.03,.15,PI/2,0,12)
  }
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    p.box(0x6a5228,.3*Math.cos(a),.3*Math.sin(a),.09,.04,.1,.02,0,a)
  }
}
export function coin() { return toy(piece('coin',doubloon,enamel)) }

// Power core: a hard-edged crimson crystal clamped in iron bands.
export function gem() {
  return toy(piece('gem',p=>{
    const ring = (r,y,offset=0)=>Array.from({length:6},(_,i)=>{
      const angle = TAU*i/6+offset
      return [r*Math.cos(angle),y,r*Math.sin(angle)]
    })
    const top = ring(.2,.32), waist = ring(.3,.05), base = ring(.2,-.25)
    const f = [], colors = []
    function triangle(a,b,d,color) { f.push(...a,...b,...d); colors.push(color) }
    const facets = [new T.Color(1,.2,.06),new T.Color(.7,.08,.04),new T.Color(1.6,.5,.12),new T.Color(.5,.05,.03),new T.Color(.9,.15,.05),new T.Color(2,.8,.3)]
    for(let i=0;i<6;i++) {
      const j=(i+1)%6
      triangle([0,.5,0],top[j],top[i],facets[(i+2)%6])
      triangle(waist[i],top[i],waist[j],facets[i])
      triangle(top[i],top[j],waist[j],facets[(i+3)%6])
      triangle(base[i],waist[i],waist[j],facets[(i+4)%6])
      triangle(base[i],waist[j],base[j],facets[(i+1)%6])
      triangle(base[i],base[j],[0,-.45,0],facets[(i+5)%6])
    }
    const geom = new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(f,3))
    geom.computeVertexNormals()
    p.add(geom,(x,y,z,i)=>colors[Math.floor(i/3)])
    for(const y of [.26,-.2]) p.disk(0x2c2e30,0,y,0,.27,.05,.27,0,0,6)
    for(let i=0;i<3;i++) p.box(0x3a3c3f,.3*Math.cos(i*TAU/3),.03,.3*Math.sin(i*TAU/3),.05,.5,.05,0,0,-i*TAU/3)
  },sparkle))
}

// Supply crate: olive planks, steel corners and a stencilled cross.
export function bonus() {
  return toy(piece('bonus',p=>{
    p.box(0x4c5234,0,0,0,1.34,1.34,1.34,.03)
    for(const [rx,ry] of [[0,0],[0,PI/2],[0,PI],[0,-PI/2],[PI/2,0],[-PI/2,0]]) {
      p.frame = transform(0,0,0,rx,ry)
      for(let i=0;i<4;i++) p.box((x,y)=>y>0?0x5a6140:0x474d30,0,(i-1.5)*.31,.66,1.2,.28,.04,.01)
      for(const s of [-1,1]) p.box(0x3a3f26,s*.6,0,.69,.13,1.34,.04,.01)
      p.box(0x3a3f26,0,0,.69,1.5,.13,.04,.01,PI/4)
      p.box(0xb5ad92,0,0,.71,.48,.13,.01,0)
      p.box(0xb5ad92,0,0,.71,.13,.48,.01,0)
      for(const u of [-.6,.6]) for(const w of [-.6,.6]) p.box(steel,u,w,.68,.2,.2,.06,.02)
    }
  }))
}

// Launch pad: an iron plate ringed with hazard stripes and amber arrows.
export function spring() {
  return toy(piece('spring',p=>{
    p.disk(char,0,.062,0,.886,.124,.925,0,0,12)
    p.disk(iron,0,.21,0,.702,.19,.702,0,0,12)
    for(const h of [.16,.245]) p.add(new T.TorusGeometry(.733,.041,6,12),steel,0,h,0,PI/2)
    p.disk(gunmetal,0,.33,0,.89,.1,.925,0,0,12)
    for(let i=0;i<12;i++){
      const a=TAU*i/12
      p.box(i%2?char:0x9a7426,.78*Math.cos(a),.39,.78*Math.sin(a),.32,.04,.16,0,0,-a)
    }
    p.disk(0x2a2c2e,0,.39,0,.62,.06,.62,0,0,12)
    p.frame = transform(0,.43,0,-PI/2)
    for (const y of [.187,-.187]) badge(p,[[-.4,-.22],[0,.05],[.4,-.22],[.4,-.03],[0,.24],[-.4,-.03]],new T.Color(1.9,1,.2),0,y,0,.005,.005,.02)
  }))
}

// Armoured grunts: an iron helmet band over a scarred hide, glowing slits and a jagged jaw.
function face(p,bee) {
  const body = bee?0x6a5228:0x4a3f52
  p.orb(bee?gradient(0x2a231c,0x8a6a35):gradient(0x241e2a,0x5e5268),0,0,0,.535,.458,.458,0,0,0,18)
  for(const s of [-1,1]) {
    p.orb(0x42213b,s*.172,.021,.406,.135,.174,.074,-s*.17,s*.23)
    p.orb(0x1b1311,s*.172,.017,.425,.124,.14,.071,-s*.17,s*.23)
    p.orb(new T.Color(2.3,.42,.08),s*.155,-.005,.481,.08,.04,.041,0,s*.22)
    p.orb(navy,s*.19,.11,.44,.215,.075,.06,s*.55,s*.28)
    p.orb(body,s*.46,-.178,.11,.104,.103,.134)
  }
  p.orb(navy,0,-.153,.433,.094,.052,.017)
  p.orb(0x4a0d10,0,-.178,.445,.048,.02,.011)
  for(const s of [-1,1]) p.disk(0xc2b694,s*.04,-.15,.455,.006,.07,.026,0,s*.1,5)
  if(!bee) {
    // Riveted helmet band and a crown of thorns instead of leaves.
    p.add(new T.TorusGeometry(.47,.06,6,20),0x3d4043,0,.2,0,PI/2.3)
    p.orb(0x3d4043,0,.3,0,.42,.2,.4,0,0,0,10)
    for(let i=0;i<5;i++){
      const a=i*TAU/5
      p.add(new T.ConeGeometry(.05,.24,5),0x252220,.25*Math.sin(a),.5,.25*Math.cos(a),.35*Math.cos(a),0,-.35*Math.sin(a))
    }
  } else {
    for(const s of [-1,1]) {
      p.disk(navy,s*.184,.445,.04,.022,.217,.021,0,-s*.45,8)
      p.add(new T.ConeGeometry(.05,.2,5),0x252220,s*.236,.58,.04,0,0,-s*.3)
      p.orb(0x2a231c,s*.191,-.394,.072,.111,.106,.112)
    }
    // Dark bands on the back keep the face silhouette readable.
    for(const [z,w] of [[-.072,.126],[-.3,.105]]) {
      const band = new T.SphereGeometry(1,18,5,0,TAU,Math.acos((z+w/2)/.458),Math.acos((z-w/2)/.458)-Math.acos((z+w/2)/.458))
      p.add(band,0x1e1a16,0,0,0,PI/2,0,0,.541,.462,.462)
    }
    p.add(new T.ConeGeometry(.09,.3,6),0x252220,0,-.031,-.56,-PI/2)
  }
}
export function enemy(kind='sprout') {
  const bee = kind==='bee'
  const head = piece(bee?'bee':'sprout',p=>face(p,bee))
  const t = toy(head)
  const pair = [-1,1].map(s=>{
    const limb = piece(bee?'wing':'shoe',p=>{
      if(bee) {
        p.orb(gradient(0x2a2a28,0x77756c),0,.253,0,.162,.31,.04,0,0,0,10)
        p.orb(0x252220,-.02,.25,.03,.012,.26,.012)
        p.orb(0x4a4844,.139,.136,-.03,.112,.193,.035,-.74)
      } else {
        p.orb(0x1e1c1a,0,-.034,.067,.177,.083,.229)
        p.box(gradient(0x2e3033,0x5a5e62),0,.014,.079,.34,.2,.44,.05)
      }
    })
    limb.position.set(s*(bee?.35:.225),bee?.14:.117,bee?-.167:.011)
    if(bee) {
      limb.scale.x=s
      head.add(limb)
    } else {
      limb.rotation.y=s*.256
      t.add(limb)
    }
    return limb
  })
  t.userData.animate = time=>{
    const stride = Math.sin(time*10)
    head.position.y = bee ? .53+Math.sin(time*6)*.031 : .558+Math.abs(stride)*.047
    head.rotation.z = stride*(bee?.042:.085)
    for(let i=0;i<2;i++) {
      const s=i===0?-1:1
      if(bee) pair[i].rotation.z = -s*(.888+Math.sin(time*41)*.52)
      else {
        pair[i].position.y=.117+Math.max(0,s*Math.cos(time*10))*.087
        pair[i].position.z=.011+s*stride*.106
      }
    }
  }
  t.userData.animate(0)
  return t
}

export function arch(goal=false) {
  // Steel gantry: I-beam posts, hazard-striped feet, a truss crossbar and signal lamps.
  return toy(piece(goal?'finish':'checkpoint',p=>{
    const lamp = goal?new T.Color(2.3,.3,.1):new T.Color(.4,2,1.2)
    const beam = 0x4a4e52, dark = 0x232527
    for(const s of [-1,1]) {
      const x=s*2.6
      p.box(dark,x,.12,0,1.0,.24,.9,.03)
      for(let i=0;i<4;i++)p.box(i%2?dark:0x9a7426,x,.45+i*.2,0,.62,.2,.62,.01)
      p.box(beam,x,2.4,0,.18,3.9,.5,.02)
      for(const z of [-.24,.24])p.box(beam,x,2.4,z,.5,3.9,.06,.01)
      for(let y=1.4;y<4;y+=.7)p.orb(steel,x,y,.3,.04,.04,.03,0,0,0,6)
      p.box(dark,x,4.6,0,.5,.3,.5,.03)
      p.orb(lamp,x,4.9,0,.17,.17,.17,0,0,0,10)
      p.add(new T.TorusGeometry(.2,.03,4,12),dark,x,4.9,0,PI/2)
    }
    // Truss crossbar.
    for(const y of [3.9,4.55])p.box(beam,0,y,0,5.6,.14,.4,.02)
    for(let i=0;i<10;i++)p.box(dark,(i-4.5)*.55,4.22,0,.07,.75,.07,0,(i%2?1:-1)*.65)
    for(const a of [0,PI]) {
      p.frame=transform(0,4.22,0,0,a)
      if(goal) for(let i=0;i<18;i++) for(let j=0;j<2;j++)
        p.box((i+j)%2?dark:0xb5ad92,(i-8.5)*.256,(j-.5)*.256,.26,.256,.256,.019)
      else {
        p.box(dark,0,0,.25,2.2,.5,.04,.01)
        for(let i=0;i<3;i++)badge(p,[[-.16,-.2],[0,0],[.16,-.2],[.16,-.08],[0,.12],[-.16,-.08]],lamp,(i-1)*.5,0,.28,.01,.005,.02)
      }
      p.disk(dark,0,0,.284,.6,.12,.6,PI/2,0,8)
      p.disk(lamp,0,0,.35,.18,.04,.18,PI/2,0,8)
    }
  }))
}

// Warlord Bramm's spiked iron helm: a riveted bowl ringed with thorns.
function crown(p) {
  p.orb(gradient(0x3a3c40,0x80848a),0,.98,0,.66,.42,.64,0,0,0,16)
  p.add(new T.TorusGeometry(.6,.07,6,20),0x3d4043,0,.84,0,PI/2)
  for(let i=0;i<9;i++) {
    const a=TAU*i/9, h=i%2?.42:.6
    p.add(new T.ConeGeometry(.07,h,5),i%2?0x3d4043:0x80868b,.56*Math.sin(a),1.05+h*.4,.56*Math.cos(a),.3*Math.cos(a),0,-.3*Math.sin(a))
  }
  for(let i=0;i<12;i++)p.orb(0x80868b,.6*Math.sin(i*TAU/12),.84,.6*Math.cos(i*TAU/12),.035,.035,.035,0,0,0,6)
}

function regalia(p) {
  p.orb(gradient(0x3e3c38,0x7e7a70),0,0,0,.953,.921,.881,0,0,0,22)
  // Riveted armour bands around the hull.
  for(const [y,r] of [[-.25,.92],[.42,.84]]){
    p.add(new T.TorusGeometry(r,.06,6,28),0x4e5256,0,y,0,PI/2)
    for(let i=0;i<14;i++)p.orb(0x9aa0a4,r*Math.sin(i*TAU/14),y,r*Math.cos(i*TAU/14),.035,.035,.035,0,0,0,6)
  }
  // A T-shaped faceplate with two burning slits and bone tusks.
  p.box(0x2a2c2e,0,.08,.8,1.1,.46,.22,.06)
  p.box(0x2a2c2e,0,-.2,.82,.36,.5,.2,.05)
  for(const s of [-1,1])p.add(new T.ConeGeometry(.06,.34,6),0xd2c6a2,s*.3,-.3,.86,.3,0,s*.4)
  p.box(0x7a1e16,0,.5,.82,.16,.5,.06,.02)
  for(const s of [-1,1]) {
    p.box(new T.Color(2.3,.42,.08),s*.24,.1,.92,.28,.07,.02,.01,s*-.12)
    p.box(0x3d4043,s*.3,.3,.92,.44,.09,.08,.02,s*-.35)
    // Spiked pauldrons and iron boots.
    p.frame = transform(s*.935,-.178,.053,0,0,-s*.38)
    p.orb(0x3d4043,0,-.077,0,.3,.2,.36,0,0,0,10)
    p.box(0x575b5f,0,.02,0,.62,.14,.7,.04)
    for(let i=0;i<3;i++)p.add(new T.ConeGeometry(.06,.36,5),0x80868b,(i-1)*.18,.25,0)
    p.orb(0x2e3033,.075*s,-.362,.163,.204,.219,.221,0,0,0,10)
    p.frame = transform(s*.425,-.881,.018,-.24,s*.412,0)
    p.box(0x2a2c2e,0,0,.02,.5,.3,.62,.05)
    p.frame.identity()
  }
  // Jaw grille and a spiked gorget in place of a collar.
  for(let i=-3;i<=3;i++)p.box(0x1a1b1d,i*.08,-.3,.86,.04,.2,.06,.01)
  for(let i=-6;i<=6;i++){
    const a = i*.227
    p.add(new T.ConeGeometry(.07,.26,5),i%2?0x3d4043:0x575b5f,.843*Math.sin(a),-.66,.656*Math.cos(a),PI/2-.3,a)
  }
  p.add(new T.TorusGeometry(.75,.08,6,24),0x3d4043,0,-.7,.05,PI/2)
  p.disk(0x2a2c2e,0,-.703,.748,.2,.1,.2,PI/2,0,6)
  p.orb(new T.Color(2.2,.35,.08),0,-.703,.81,.08,.08,.04)
  crown(p)
}

function royalCape(p) {
  // A tattered war banner: pleated, with a ragged, uneven hem.
  const cloth = new T.PlaneGeometry(2,1,38,14)
  const pos = cloth.attributes.position
  for(let i=0;i<pos.count;i++) {
    const u=pos.getX(i), h=.5-pos.getY(i)
    const fold = Math.cos(4*PI*u), rag = h>.8 ? .25*Math.abs(Math.sin(u*23))*(h-.8)*5 : 0
    pos.setXYZ(i,u*(.907+.456*h),-(h-rag)*(1.129+.06*fold)+u*u*h*.036,
      (.68*u*u-.59)*(1-.34*h)-h*.514+.089*fold)
  }
  cloth.computeVertexNormals()
  const side = cloth.index.array
  cloth.setIndex([...side,...side.slice().reverse()])
  p.add(cloth,(x,y,z,i)=>{
    const u=cloth.attributes.uv.getX(i),h=cloth.attributes.uv.getY(i)
    return h>.92||u<.03||u>.97?0x3a3632:Math.abs(u-.5)<.06?0x9a7426:0x7a1e16
  })
}

export function captain() {
  const head = piece('captain',regalia)
  const cape = piece('cape',royalCape)
  const t = toy(head)
  head.add(cape)
  cape.position.set(0,-.015,-.062)
  t.userData.animate = time=>{
    head.position.y=1.11+.065*Math.sin(4.7*time)
    head.rotation.z=.046*Math.cos(3.7*time)
    head.rotation.x=.031*Math.cos(4.7*time)
    cape.rotation.x=.102+.113*Math.sin(6.4*time)
    cape.rotation.y=.118*Math.cos(4.7*time)
  }
  t.userData.animate(0)
  return t
}

let glow
export function glob() {
  const ball = piece('glob',p=>{
    // A molten slug: white-hot core cooling to a dark crust.
    const core = new T.Color(2.4,1.5,.4), rim = new T.Color(1.2,.18,.04)
    p.orb((x,y,z)=>c.lerpColors(rim,core,Math.max(0,Math.min(1,(z-.4)*2))),0,0,0,.26,.26,.26,0,0,0,20)
    for(let i=0;i<5;i++)p.orb(0x2a1a12,.2*Math.cos(i*1.3),.2*Math.sin(i*1.3),.12,.07,.05,.03,i,0,0,6)
  },sparkle)
  if(!glow) {
    const data = new Uint8Array(64*64*4)
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      const f=Math.max(0,1-Math.hypot(x-31.5,y-31.5)/32)
      data.set([255,90,20,Math.min(255,Math.round(800*f*f))],4*(y*64+x))
    }
    const map = new T.DataTexture(data,64,64)
    map.magFilter=map.minFilter=T.LinearFilter
    map.needsUpdate=true
    glow = new T.SpriteMaterial({map,transparent:true,depthWrite:false})
  }
  const halo = new T.Sprite(glow)
  halo.scale.setScalar(.986)
  return toy(ball,halo)
}

// Shared procedural modelling helpers for the arena bosses.
export { piece, toy, transform, gradient, badge, star, sparkle }
