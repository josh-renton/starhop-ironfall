// Small pieces are instanced together. World units are metres, with +Y up.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { realmtints, realmBackdrop, decorate, deck } from './realms.js'
const pi=Math.PI, tau=2*pi, white=0xa9a290, bark=0x553824
const paint=new T.MeshPhongMaterial({vertexColors:true,specular:0x0e0b0d,shininess:14})
function tint(g,base=.74) {
  const a=g.attributes.position,colors=[]
  for(let i=0;i<a.count;i++) {
    const v=base+(1-base)*Math.min(1,Math.max(0,(a.getY(i)+.7)*.74))
    colors.push(v,v,.08+v*.92)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}
const orb=tint(new T.SphereGeometry(1,14,10),.6),bud=tint(new T.SphereGeometry(1,8,6),.63),
  board=tint(new RoundedBoxGeometry(1,1,1,1,.105)),brick=tint(new T.BoxGeometry(1,1,1)),
  post=tint(new T.CylinderGeometry(1,1,1,12)), taper=tint(new T.CylinderGeometry(.76,1,1,20)),
  tip=tint(new T.ConeGeometry(1,1,18)), point=tint(new T.ConeGeometry(1,1,3)),
  leaf=tint(new T.ConeGeometry(1,1,5),.56)
const tmp=new T.Object3D(), col=new T.Color()
export class Batch {
  parts=new Map()
  put(g,c,x,y,z,w,h,d,rz=0,ry=0,rx=0){
    tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix()
    if(!this.parts.has(g))this.parts.set(g,[])
    this.parts.get(g).push([tmp.matrix.clone(),c])
  }
  ball(...a){this.put(orb,...a)}
  bud(...a){this.put(bud,...a)}
  box(...a){this.put(board,...a)}
  rod(c,x,y,z,r,h,rz=0,rx=0){this.put(post,c,x,y,z,r,h,r,rz,0,rx)}
  join(c,x,y,z,u,v,w,r){
    const dy=v-y,dx=u-x,dz=w-z,L=Math.hypot(dx,dy,dz)
    this.put(post,c,x+dx/2,y+dy/2,z+dz/2,r,L,r,-Math.acos(dy/L),-Math.atan2(dz,dx))
  }
  flush(parent,shadow=true,mat=paint){
    for(const [g,items] of this.parts){
      const mesh=new T.InstancedMesh(g,mat,items.length)
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,col.set(c))})
      mesh.castShadow=mesh.receiveShadow=shadow
      parent.add(mesh)
    }
    this.parts.clear()
  }
}
function rng(seed){
  return ()=>{seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}
}

export const themes=[
  {top:'#0787ed',mid:'#41c1ff',base:'#cbf9ff',fog:0xb8edff,cloud:0xffffff,cap:'#89dc36',edge:0x70c82c,grass:[0x45b732,0x8add22,0xb9e937],bush:[0x0fa960,0x29c85a,0x9cde22],canopy:[0x10ae63,0x49cf37,0x95e430],earth:['#b95625','#df7933'],hill:[0x42cfaf,0x76dc74,0x2ebbba,0x64dfd9,0xa2e34d],sun:0xfffaee,hemi:0xfffbf3,bounce:0xffdbdd},
  {top:'#7662dc',mid:'#ff9485',base:'#ffefad',fog:0xffc799,cloud:0xffdfd7,cap:'#ffc951',edge:0xf29a37,grass:[0xffae22,0xffdd41,0xfff168],bush:[0xe23c73,0xff6956,0xff9736],canopy:[0x00afa3,0x25dd83,0xa3ef58],earth:['#a74439','#d35a35'],hill:[0xe77372,0xf4846c,0xbb5588,0xffb372,0xd56595],sun:0xffe5be,hemi:0xffedf4,bounce:0xffcfef},
  {top:'#141454',mid:'#5644bf',base:'#fcabd9',fog:0xb392ef,cloud:0xceafff,cap:'#61e2bd',edge:0x2ebfb2,grass:[0x29bbbc,0x4ff2c9,0xabf5a2],bush:[0x3348c9,0x6d54eb,0xe881fb],canopy:[0x8737ec,0xdb45e9,0xff85e1],earth:['#54369a','#7641b2'],hill:[0x4753c7,0xb753cc,0x584bc2,0x9c44c2,0x494ab6],sun:0xffedfb,hemi:0xd7d9ff,bounce:0xc49dff}
]
themes.push(...realmtints)
// Weather every palette: drain the candy colour, darken it and pull it toward dust and rust.
const dust=new T.Color(0x5b5146),lights=new Set(['sun','hemi','bounce'])
function weather(value,key){
  if(Array.isArray(value))return value.map(v=>weather(v,key))
  const css=typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)
  if(typeof value!=='number'&&!css)return value
  const c=new T.Color(value),l=c.r*.3+c.g*.59+c.b*.11
  if(lights.has(key))c.lerp(new T.Color(l,l,l),.55).lerp(new T.Color(0xffe2bc),.15)
  else c.lerp(new T.Color(l,l,l),.5).lerp(dust,.2).multiplyScalar(.9)
  return css?'#'+c.getHexString():c.getHex()
}
for(const t of themes)for(const key of Object.keys(t))if(key!=='realm')t[key]=weather(t[key],key)
function canvas(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  return canvas.getContext('2d')
}
function texture(ctx){
  const tex=new T.CanvasTexture(ctx.canvas)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function tartan(t){
  const c=canvas(512,512),rand=rng(2354)
  for(let i=0;i<4;i++)for(let j=0;j<4;j++) {
    const x=i*128,y=j*128
    c.fillStyle=t.earth[(i+j)%2];c.fillRect(x,y,128,128)
    c.fillStyle='#ffdc9228';c.fillRect(x,y,128,5)
    c.fillStyle='#66281629';c.fillRect(x,y+123,128,5)
    for(let n=0;n<7;n++){
      c.fillStyle=n%2?'#ffdb9817':'#41141b17'
      const r=rand()*8+3
      c.beginPath();c.roundRect(x+rand()*100+4,y+rand()*94+8,r*1.6,r,3);c.fill()
    }
  }
  return texture(c)
}
function turf(t,r,trail){
  const c=canvas(768,768)
  if(t.realm)return texture(deck(c,t,r,trail))
  c.fillStyle=t.cap;c.fillRect(0,0,768,768)
  function dash(x,y,w,h,a,col) {
    c.save();c.translate(x,y);c.rotate(a);c.fillStyle=col
    c.beginPath();c.roundRect(-w/2,-h/2,w,h,h/2);c.fill();c.restore()
  }
  for(let k=0;k<8;k++)for(let j=0;j<8;j++)if((k+j)%2)c.fillStyle='#fffac312',c.fillRect(k*96,j*96,96,96)
  for(let i=0;i<1400;i++){
    const x=r()*768,y=r()*768,w=3+r()*10
    const dark=i%2?'#33871227':'#feffac4a'
    dash(x,y,w,w*.4,(r()-.5)*1.4,dark)
    if(i%8===1)dash(x+7,y+7,w*.65,w*.34,-.4,dark)
  }
  if(trail) {
    const center=y=>384+Math.sin(y/103)*33
    for(let i=0;i<3;i++) {
      c.fillStyle=['#91b730','#f4c26c','#ffdb83'][i]
      c.beginPath()
      for(let u=0;u<2;u++)for(let k=-1;k<=102;k++){
        const y=(u?100-k:k)*7.68
        c.lineTo(center(y)+(u?1:-1)*(104+Math.sin(y/71)*12-i*6+r()*7),y)
      }
      c.closePath();c.fill()
    }
    for(let i=0;i<320;i++){
      const y=r()*768,x=center(y)+(r()-.5)*184
      dash(x,y,4+r()*11,4+r()*3,r()-.5,i%2?'#c3703538':'#fffab869')
    }
  }
  return texture(c)
}
function island(parent,p,t,dirt,lawn) {
  const {w,l}=p
  const moving=p.move||p.lift||p.slide
  const h=p.extra?2.05:moving?1.45:Math.min(5.5,l*.65)
  const sides=new RoundedBoxGeometry(w-.16,h,l-.16,2,.32)
  const uv=sides.attributes.uv,colors=[]
  for(let i=0;i<uv.count;i++){
    const u=i/(uv.count/6)|0
    uv.setXY(i,uv.getX(i)*Math.round((u<2?l:w)/1.8)/2,uv.getY(i)*Math.round(h/1.8)/2)
    const y=sides.attributes.position.getY(i)/h+.5,v=(.55+y*.45)*(y>.49?.78:1)
    colors.push(v,v,v+.036)
  }
  sides.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const body=new T.Mesh(sides,dirt);body.position.y=-.26-h*.5;body.castShadow=body.receiveShadow=true;parent.add(body)
  const top=new RoundedBoxGeometry(w,.55,l,3,.24)
  const cap=new T.Mesh(top,[lawn.edge,lawn.edge,lawn.grass,lawn.edge,lawn.edge,lawn.edge])
  cap.position.y=-.275;cap.receiveShadow=cap.castShadow=true;parent.add(cap)
  const b=new Batch(),r=rng(11+p.i*237)
  for(const sign of [1,-1]){
    for(let i=0,n=Math.round(w/.81);i<n;i++){
      b.bud(t.edge,(i+.5-n*.5)*(w-.28)/n,-.408,sign*(l/2-.21),.58,.19+r()*.21,.184)
    }
    for(let i=0,n=Math.round(l/.81);i<n;i++){
      b.bud(t.edge,sign*(w/2-.21),-.412,(i+.5-n*.5)*(l-.28)/n,.184,.19+r()*.22,.58)
    }
  }
  if(moving){
    b.box(0xff8d24,0,-1,0,w+.03,.3,l+.03)
    for(const x of [-1,1])for(let i=0;i<2;i++)for(const s of [-1,1]){
      b.box(white,x*(.45+i*.5),-.99,l/2+.042,.35,.1,.05,s*x*.58)
    }
  }
  if(p.extra)b.box(0xffae1e,0,-.65,0,w,.18,l)
  b.flush(parent)
}
function plant(b,x,y,z,s,k=0){
  // Withered, sun-scorched blooms.
  const c=[0x8c8068,0x6a3a2b,0x86703c,0x5d4a3e,0x676c62][k]
  b.rod(0x4a5631,x,y+.18*s,z,.024*s,.36*s)
  for(const side of [-1,1])b.bud(0x55602f,x+.086*side*s,y+.13*s,z,.132*s,.047*s,.066*s,side*.63)
  for(let i=0;i<6;i++){
    const a=i*tau/6,dy=Math.cos(a)*.122*s
    b.bud(c,x-Math.sin(a)*.122*s,y+s*.415+dy*.91,z-dy*.41,.081*s,.115*s,.055*s,a,0,-.42)
  }
  b.bud(k===2?0x3a2414:0x4a3520,x,y+.444*s,z+.043*s,.091*s,.091*s,.074*s)
}
function hedge(b,t,x,y,z,s){
  for(const [dx,dy,dz,r,i] of [[0,.38,-.063,.86,0],[-.59,.19,0,.59,1],[.5,.21,.2,.61,1],[-.18,.14,.51,.5,2]])b.ball(t.bush[i],x+dx*s,y+dy*s,z+dz*s,s*r,s*r*.93,s*r)
}
function tree(b,t,x,y,z,s){
  const put=(g,c,u,v,w,a,h,d,rz=0,ry=0)=>b.put(g,c,x+u*s,y+v*s,z+w*s,a*s,h*s,d*s,rz,ry)
  put(taper,bark,0,1.44,0,.313,3,.313,-.055)
  put(taper,0xb65d2b,-.39,1.93,0,.177,1.49,.177,.79)
  for(let i=0;i<4;i++){
    const a=pi*i/2+.18
    put(orb,bark,Math.cos(a)*.21,.09,-Math.sin(a)*.21,.42,.16,.19,-.45,a)
  }
  if(t===themes[1]){
    for(let i=0;i<9;i++){
      const a=i*2.5
      put(orb,t.canopy[i%3],1.3*Math.cos(a),3.2+i*.085,-1.3*Math.sin(a),1.85,.258,.61,-.53+i*.127,a)
    }
    for(let i=-1;i<2;i++)put(orb,0xa34123,.412*i,2.89,.469-i*i*.114,.32,.39,.3,i*.4)
    return
  }
  for(const [u,v,w,r,k] of [[.18,3.1,0,1.58,0],[-.93,2.95,0,1.03,1],[1.12,3.14,.06,1.03,1],[.14,3.7,.54,1.24,1],[-.42,4.14,-.12,1.21,2],[.66,4.2,-.15,1,2]]){
    put(orb,t.canopy[k],u,v,w,r,r*.99,r)
  }
  for(const [u,v,w] of [[-1.58,2.77,.78],[-.81,3.48,1.36],[.76,3.2,1.47],[1.68,3.46,.86],[.04,4.33,1.62]]){
    put(orb,0xff4830,u,v,w,.194,.201,.182)
    put(bud,0xa4e823,u+.064,v+.197,w,.151,.067,.09,.6)
  }
}
function fence(b,x,z,len){
  const n=Math.ceil(len/1.51)
  for(let j=0;j<=n;j++){
    const d=z+j*len/n
    b.box(0xc06327,x,.446,d,.2,.923,.236)
    b.box(0xffce71,x,.936,d,.243,.13,.277)
    b.bud(0x8a4124,x,.71,d+.132,.039,.039,.023)
  }
  for(const y of [.27,.66])b.box(0xf99947,x,y,z+len/2,.135,.205,len+.23)
}
function sign(b,x,z,rot){
  b.box(0x97481c,x,.61,z,.216,1.24,.193,.05)
  b.box(0x8d3918,x,1.08,z,1.75,1.03,.203,.073,rot)
  b.box(0xfbbc52,x,1.1,z+.056,1.698,.971,.18,.073,rot)
  b.box(0xffda81,x,1.11,z+.117,1.53,.81,.09,.073,rot)
  for(let s of [-1,1])b.bud(0x994416,x+.746*s*Math.cos(rot),1.11+.053*s,z+.161-.746*s*Math.sin(rot),.045,.045,.045)
  // Raised, painted arrow
  for(let i=0;i<2;i++){
    const c=i?0xfa3718:white,D=i?.21:.34
    const piece=(u,v,w,h,r)=>b.box(c,x+u*Math.cos(rot),1.12+v,z+.195+i*.038-u*Math.sin(rot),w,h,.05,r,rot)
    piece(-.025,0,i?.96:1.03,D,.09)
    for(let s of [1,-1])piece(.28,.033+s*.141,.47,D,-s*.735+.09)
  }
}
export function makePlatforms(parent,level,t) {
  const r=rng(5773),dirt=new T.MeshLambertMaterial({map:tartan(t),vertexColors:true})
  const edge=new T.MeshPhongMaterial({color:t.edge})
  const grass=new T.MeshLambertMaterial({map:turf(t,r,false)})
  const start=new T.MeshLambertMaterial({map:turf(t,r,true)})
  for(const p of level.platforms){
    const holder=new T.Group(),b=new Batch()
    parent.add(holder);p.mesh=holder;holder.position.set(p.x,p.y,p.z)
    island(holder,p,t,dirt,{edge,grass:p.start?start:grass})
    if(t.realm){
      decorate(b,p,t,r)
      b.flush(holder)
      continue
    }
    const X=p.w/2,Z=p.l/2
    for(let j=0;j<p.w*p.l*.89;j++){
      const x=(r()-.5)*(p.w-.67),z=(r()-.5)*(p.l-.69)
      if(Math.abs(x)<(p.start?2:Math.min(1.6,X-.66)))continue
      const size=.45+r()*.68
      if(r()<.25&&!p.move)plant(b,x,0,z,size*.86,Math.floor(r()*4))
      else for(let i=-1;i<2;i++){
        const h=(.125+r()*.194)*size
        b.put(leaf,t.grass[Math.floor(r()*3)],x+i*h*.35,.35*h,z+.032*i,.053*size,h,.055*size,-.51*i,.12*i,-.14)
      }
    }
    if(p.start){
      fence(b,-X+.55,-Z+.4,6.52);fence(b,X-.52,-Z+.4,5.02)
      tree(b,t,X-.92,0,-Z+2.4,1.19)
      hedge(b,t,X-1.3,0,-Z+2.6,.84);hedge(b,t,-X+1.15,0,-Z+1.12,1.1)
      hedge(b,t,-X+.85,0,-Z+3.88,.74)
      sign(b,-3.08,-3.7,.31)
      for(const side of [-1,1])for(const [x,z,s,k] of [[2.57,-3,1.36,0],[3.08,-2.83,1.53,2],[2.9,-2.6,.99,1],[2.12,-2.14,1.19,0],[2.38,-2.02,1.05,3],[2.54,-1.68,.83,2],[2.18,-4.65,1.07,2]])plant(b,side*x,0,z,s,k)
      for(let i=0;i<20;i++){
        const z=3-r()*8,x=(i%2?-1:1)*(1.68+r()*.54)+Math.sin(z)*.32
        b.bud(i%2?0xfff0bc:0xe8a751,x,.009,z,.052+r()*.08,.025,.04+r()*.04)
      }
    }else if(p.end||p.check){
      for(const s of [-1,1]){
        fence(b,s*(X-.39),-Z+.42,p.l-.84)
        hedge(b,t,s*(X-1),0,Z-1,.68)
        if(p.end||p.tree===s)tree(b,t,s*(X-1.34),0,-Z+1.6,1.1)
      }
    }else if(!p.move&&!p.extra&&!p.spring){
      const side=p.tree||(p.i%2?1:-1)
      if(p.tree)tree(b,t,side*(X-.86),0,-Z+1,.78)
      if(!p.block||p.block*side<0)hedge(b,t,side*(X-.76),0,-Z+.87,.55)
      if(p.i===1)fence(b,-X+.29,-Z+.34,p.l-.84)
    }
    b.flush(holder)
  }
}
export function makeBrick(){
  const g=new T.Group(),b=new Batch()
  // Cracked concrete blocks set in dark mortar.
  b.box(0x2e2c2a,0,0,0,1.326,1.314,1.326)
  for(let j=-1;j<=1;j++){
    const n=j?2:3
    for(let i=0;i<n;i++){
      const w=j?.68:i===1?.68:.34
      const x=j?.34*(2*i-1):(i-1)*.51
      b.box([0x6b6a66,0x77746e,0x5f5d59][(j+1+i)%3],x,j*.45,0,w-.04,.41,1.36)
    }
  }
  b.flush(g);return g
}
function mill(scene,b,spinners,x,y,z,s,roof){
  b.put(taper,white,x,y+2.85*s,z,1.85*s,5.8*s,1.85*s)
  b.put(taper,roof,x,y+.38*s,z,1.91*s,.885*s,1.91*s)
  b.put(tip,roof,x,y+6.95*s,z,2.06*s,2.66*s,2.06*s)
  b.rod(0xffab22,x,y+5.65*s,z,1.99*s,.21*s)
  b.ball(0xffcc1d,x,y+8.32*s,z,.32*s,.32*s,.32*s)
  for(let i=0;i<7;i++) {
    const a=i*tau/7
    b.box(0x813323,x+Math.sin(a)*1.686*s,y+2.33*s,z+Math.cos(a)*1.686*s,.78*s,1.24*s,.15*s,0,a)
    b.box(0x3ba2d7,x+Math.sin(a)*1.76*s,y+2.37*s,z+Math.cos(a)*1.76*s,.57*s,.91*s,.15*s,0,a)
  }
  const g=new T.Group(),rot=new Batch()
  g.position.set(x,y+5.59*s,z+2*s);g.scale.setScalar(s);scene.add(g);spinners.push(g)
  for(let j=0;j<4;j++){
    const a=j*pi/2,A=Math.cos(a),B=Math.sin(a)
    rot.box(0x9c4d2b,-B*2.31,A*2.31,0,.2,4.64,.24,a)
    rot.box(0xfffadb,-B*2.98+A*.56,A*2.98+B*.56,-.075,1.02,3.08,.11,a)
    for(let k=0;k<2;k++)rot.box(roof,-B*(4.32-k*.42)+A*.56,A*(4.32-k*.42)+B*.56,0,1.05,.26,.08,a)
  }
  rot.rod(roof,0,0,.1,.51,.5,0,pi/2)
  rot.rod(0xffcc14,0,0,.39,.34,.11,0,pi/2)
  rot.flush(g,false)
}
function float(b,x,y,z,r,color){
  for(let i=0;i<12;i++){
    const a=tau*i/12
    b.ball(i%2?white:color,x+Math.cos(a)*.58*r,y+.11*r,z-Math.sin(a)*.58*r,.43*r,1.09*r,.323*r,0,a)
  }
  b.put(taper,color,x,y-.69*r,z,.66*r,.62*r,.66*r,pi)
  b.rod(0x4d473d,x,y-.99*r,z,.453*r,.153*r)
  for(let i of [-1,1])for(let j of [-1,1])b.rod(bark,x+.212*i*r,y-1.27*r,z+.209*j*r,.026*r,.56*r)
  b.box(0x5a4a35,x,y-1.673*r,z,.554*r,.466*r,.554*r)
  b.box(0x6b5a40,x,y-1.49*r,z,.599*r,.085*r,.599*r)
}
function stringFlags(b,x,y,z,u,v,w){
  const L=Math.hypot(x-u,z-w),slices=Math.ceil(L/.925),angle=-Math.atan2(w-z,u-x)
  let last=[x,y,z]
  for(let j=1;j<=slices;j++){
    const f=j/slices,X=x+(u-x)*f,Y=y+(v-y)*f-Math.sin(f*pi)*1.07,Z=z+(w-z)*f
    b.join(0x3d3326,...last,X,Y,Z,.028)
    b.put(point,[0x5e241c,0x5c5640,0x37403f,0x6a4d2c][j%4],(X+last[0])/2,(Y+last[1])/2-.458,(Z+last[2])/2,.507,.903,.088,pi,angle,.19)
    last=[X,Y,Z]
  }
}
const skyVertex='varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
const skyFragment=`
varying vec3 v;uniform vec3 horizon,mid,blue;uniform float night;uniform vec3 sun;
void main(){
vec3 d=normalize(v);
vec3 col=mix(horizon,mid,smoothstep(-.075,.32,d.y));
col=mix(col,blue,smoothstep(.12,.77,d.y));
float r=length(d-sun);
col+=vec3(.72,.57,.24)*.34*exp(-r*4.);
col+=vec3(1.,.91,.62)*1.05*(1.-smoothstep(.072,.076,r));
if(night>.5){
  vec3 q=d*95.; vec3 pt=fract(q)-.5;
  float a=fract(sin(dot(floor(q),vec3(9.42,47.33,121.126)))*1547.174);
  col+=step(.60,a)*(1.-smoothstep(0.,.205,length(pt)))*smoothstep(.04,.24,d.y)*vec3(2.,1.8,1.65);
}
gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`
export function backdrop(scene,t,index,seed=0,margin=0) {
  if(t.realm)return realmBackdrop(scene,t,Batch,rng,seed,margin)
  scene.fog=new T.FogExp2(t.fog,.0195)
  const sky=new T.Mesh(new T.SphereGeometry(205,40,24),new T.ShaderMaterial({
    side:T.BackSide,vertexShader:skyVertex,fragmentShader:skyFragment,depthWrite:false,
    uniforms:{mid:{value:new T.Color(t.mid)},blue:{value:new T.Color(t.top)},horizon:{value:new T.Color(t.base)},
      night:{value:index===2?1:0},sun:{value:new T.Vector3(...[[-.75,.63,-.87],[-.36,.235,-1],[.39,.37,-1]][index]).normalize()}}
  }))
  sky.renderOrder=-2;scene.add(sky)
  const sun=new T.DirectionalLight(t.sun,2.6)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-18,right:18,bottom:-18,top:18,near:.5,far:87})
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00021;sun.shadow.normalBias=.025
  scene.add(sun,sun.target,new T.HemisphereLight(t.hemi,t.bounce,1.55))
  const b=new Batch(),r=rng(156+index*45+seed%100003),spinners=[]
  const puff=tint(new T.SphereGeometry(1,10,8),.6)
  const clouds=new T.Group(),balloons=new T.Group();scene.add(clouds,balloons)
  // Scattered banks below the islands and a high ring of puffs.
  for(let i=-5;i<27;i++){
    for(const s of [-1,1]){
      const z=-i*7,x=s*(r()*19+3)
      for(let j=0;j<6;j++){
        const size=3+r()*6
        b.put(puff,t.cloud,x+r()*12-6,-12-r()*4,z+r()*5,size,size*.71,size*.9)
      }
    }
    if(i%6===0)b.flush(scene,false)
  }
  b.flush(scene,false)
  for(let i=0;i<38;i++) {
    const a=tau*i/38,x=Math.sin(a)*72,z=-Math.cos(a)*72,y=3+r()*36,s=3+r()*4
    for(const [dx,dy,f] of [[-.94,.14,.58],[-.26,.34,.83],[.48,.2,.67],[1.11,.07,.393],[.11,-.18,.59]]){
      b.ball(t.cloud,x+Math.cos(a)*dx*s,y+dy*s,z+Math.sin(a)*dx*s,s*f*(dy<0?2:1.18),s*f*(dy<0?.39:1),s*f,0,-a)
    }
  }
  const cloudsPaint=new T.MeshLambertMaterial({vertexColors:true,fog:false,emissive:index===0?0x989eae:0x675f7e})
  b.flush(clouds,false,cloudsPaint)
  for(let i=0;i<15;i++){
    const s=i%2?1:-1
    float(b,i===1?7.2:s*(13+r()*19),i===1?10.1:7+r()*14,i===1?-23:i===2?-29:5-i*13,i===1?1.81:1.15+r()*1.6,[0x575c53,0x4a4e47,0x66645a,0x3e4440][i%4])
  }
  b.flush(balloons,false)
  // Rounded, patterned peaks of varying sizes.
  const peak=tint(new T.CapsuleGeometry(1,2,5,16),.67)
  for(const s of [-1,1])for(let i=-6;i<32;i++){
    const c=t.hill[Math.floor(r()*t.hill.length)]
    const x=s*(19+r()*23),z=-i*7,w=3.4+r()*5,h=10+r()*20
    const y=-13+h/2
    b.put(peak,c,x,y,z,w,h/4,w)
    const a=-s*.64
    for(let k=0;k<6;k++) {
      const a1=a+k%3*.44
      b.bud(0xedfff2,x+w*.991*Math.sin(a1),y+(k>2?.153:.064)*h,z+w*.991*Math.cos(a1),.053*w,.027*h,.024*w,.24,a1)
    }
  }
  // Decorative, unreachable islands frame the playable route.
  for(const [x,y,d,w] of [[11.8,-1.16,21,8],[-16,-3,23,9],[-13,-2.9,5,6],[12,-2.5,38,8],[-13,1,49,7],[16,.2,63,10],[-16,1.4,73,8],[14,1,87,7],[-15,1,101,12],[17,2,111,10],[-16,4,132,9],[14,3,141,10],[0,1,168,14]]){
    const z=-d
    b.put(taper,t.earth[0],x,y-5,z,w*.59,9,w*.55,pi)
    b.rod(t.edge,x,y-.61,z,w*.615,1.25)
    if([21,63,101,141].includes(d))mill(scene,b,spinners,x,y,z,1.11,[0x5a2a20,0x3c494a,0x4b2a2a][index])
    else tree(b,t,x,y,z,1.21)
    for(let i=0;i<5;i++)hedge(b,t,x+(r()-.5)*w*.8,y,z+w*.24,r()+.72)
  }
  b.flush(scene,false)
  for(const side of [-1,1]){
    const y=side<0?5.9:5.7
    b.rod(0x564b3e,side*5.12,y/2,-5.43,.108,y+.15)
    b.ball(0x6b5f4a,side*5.12,y+.12,-5.43,.243,.243,.243)
    function mast(x,base,z,height){
      b.rod(0x564b3e,side*x,base+height/2,z,.079,height)
      b.ball(0x6b5f4a,side*x,base+height,z,.184,.184,.184)
      return [side*x,base+height,z]
    }
    const at=[side*5.12,y,-5.43]
    const forward=side===1?mast(9,-1.18,-18,6.4):mast(12.54,-3.1,-20,8.4)
    stringFlags(b,...at,...forward)
    stringFlags(b,...at,...mast(5.12,0,4.5,5.3))
    const points=side===1?[[12,-2.5,-38],[16,.2,-63],[14,1,-87],[17,2,-111],[14,3,-141]]:
      [[-13,1,-49],[-16,1.4,-73],[-15,1,-101],[-16,4,-132]]
    let previous=forward
    for(const [x,h,z] of points){
      const next=mast(Math.abs(x)-2.8,h,z+1.72,7.8)
      stringFlags(b,...previous,...next)
      previous=next
    }
  }
  b.flush(scene,false)
  const p=new T.Vector3()
  return function update(camera,time){
    sky.position.copy(camera.position);clouds.position.copy(camera.position)
    clouds.rotation.y=time*.002
    balloons.position.set(Math.sin(time*.172)*.94,Math.sin(time*.83)*.41,0)
    spinners.forEach((g,i)=>g.rotation.z=.45+i-time*.37)
    p.copy(camera.position);p.y-=1;p.z-=7
    sun.target.position.copy(p);sun.position.set(p.x-17,p.y+30,p.z+12)
  }
}
