import * as T from 'three'
import {doorHalfWidth} from './operations.js'
import {Batch} from './garden.js'
import {piece,toy,sparkle} from './toys.js'

const concrete=0x86857b,iron=0x333b41,black=0x171e23,gold=0xffb226,white=0xeaece6
const cube=new T.BoxGeometry(),pipe=new T.CylinderGeometry(1,1,1,12)
const dish=new T.SphereGeometry(1,20,9,0,Math.PI*2,Math.PI*.56,Math.PI*.44)
const materials={
  paint:new T.MeshPhongMaterial({shininess:8}),
  light:new T.MeshBasicMaterial({toneMapped:false}),
  antenna:new T.MeshPhongMaterial({side:T.DoubleSide})
}
function surface(w,h){
  const el=document.createElement('canvas');el.width=w;el.height=h
  const g=el.getContext('2d'),texture=new T.CanvasTexture(el)
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  return {g,texture}
}
function pavement(scene,c,ice,city){
  const {g,texture}=surface(768,768)
  g.fillStyle=ice?'#bfcdd2':city?'#414550':'#6a675f'
  g.fillRect(0,0,768,768)
  let seed=71
  const rnd=()=>((seed=Math.imul(48271,seed)>>>0)/4294967296)
  for(let i=0;i<42000;i++){
    g.fillStyle=i%2?'#ffffff10':'#00000015'
    g.fillRect(rnd()*768,rnd()*768,1+rnd()*2,1+rnd()*4)
  }
  for(let i=0;i<2;i++){
    g.fillStyle=ice?'#53667825':'#0a0d1680'
    g.fillRect(i*384,0,2,768);g.fillRect(0,i*384,768,2)
    g.fillStyle='#ffffff21'
    g.fillRect(i*384+2,0,1,768);g.fillRect(0,i*384+2,768,1)
  }
  for(let i=0;i<14;i++){
    const x=rnd()*768,y=rnd()*768
    g.strokeStyle='#151b202e';g.lineWidth=1.6;g.beginPath();g.moveTo(x,y)
    for(let j=0;j<7;j++)g.lineTo(x+8*j,y+rnd()*14+j*3)
    g.stroke()
  }
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  const p=c.platforms[0]
  texture.repeat.set(p.w/12,p.l/12)
  const road=new T.Mesh(new T.PlaneGeometry(p.w,p.l),new T.MeshLambertMaterial({map:texture}))
  road.rotation.x=-Math.PI/2;road.position.z=p.z;road.receiveShadow=true;scene.add(road)
}

// A few instanced batches per street block keep the cost of windows, lights,
// structural steel and furniture independent of the number of individual props.
export function buildOperation(scene,c){
  const {width,finish,buildings}=c.level,city=c.operation==='city',ice=c.operation==='arctic'
  const wall=ice?0xd4d7cf:city?0x655967:0xb6ab91
  const accent=ice?0xcb3724:city?0x00859d:0xe18028
  const light=ice?0x6feaff:city?0x41f4eb:0xffc052
  const dark=ice?0x384c61:city?0x202636:0x3e4d51
  scene.fog=new T.FogExp2(ice?0x88a2b1:city?0x6a587c:0xb59379,.0135)
  pavement(scene,c,ice,city)
  for(const p of c.platforms){
    p.mesh=new T.Group()
    p.mesh.position.set(p.x,p.y,p.z);scene.add(p.mesh)
  }
  const sectors=new Map()
  function batch(z,type){
    const id=Math.floor(-z/36)
    if(!sectors.has(id))sectors.set(id,{paint:new Batch(),light:new Batch(),antenna:new Batch()})
    return sectors.get(id)[type]
  }
  const rect=(color,x,y,z,w,h,d,rz=0,ry=0,rx=0)=>batch(z,'paint').put(cube,color,x,y,z,w,h,d,rz,ry,rx)
  const lamp=(color,x,y,z,w,h,d,rz=0,ry=0,rx=0)=>batch(z,'light').put(cube,color,x,y,z,w,h,d,rz,ry,rx)
  const rod=(color,x,y,z,r,h,rz=0,rx=0)=>batch(z,'paint').put(pipe,color,x,y,z,r,h,r,rz,0,rx)
  const strut=(color,x,y,z,u,v,t,r)=>batch(z,'paint').join(color,x,y,z,u,v,t,r)
  const signs=new Map()
  function sign(text,x,y,z,w,h,color='#ffe3a1',rotation=0){
    const key=text+color
    if(!signs.has(key)){
      const {g,texture}=surface(768,160)
      g.fillStyle='#111619';g.fillRect(0,0,768,160)
      g.fillStyle=color;g.fillRect(4,5,760,5);g.fillRect(4,150,760,5)
      g.font='bold 104px Impact, Arial, sans-serif';g.textAlign='center';g.textBaseline='middle'
      g.fillText(text,384,87,715)
      signs.set(key,new T.MeshBasicMaterial({map:texture,toneMapped:false}))
    }
    const m=new T.Mesh(new T.PlaneGeometry(w,h),signs.get(key))
    m.position.set(x,y,z);m.rotation.y=rotation;scene.add(m)
  }
  // Panels in the solid plan define all physically accessible openings.
  for(const b of c.solids){
    const {style,x,z,w,l,top,bottom}=b,h=top-bottom,y=bottom+h/2
    switch(style){
      case 'wall':
        rect(bottom>3?dark:wall,x,y,z,w,h,l)
        if(!bottom){
          rect(dark,x,.21,z,w+.025,.42,l+.025)
          rect(accent,x,.83,z,w+.03,.16,l+.03)
        }
        if(top===1.08)rect(iron,x,1.08,z,w+.1,.08,l+.1)
        break
      case 'upper':
        rect(city?dark:wall,x,y,z,w,h,l)
        break
      case 'edge':case 'bunker':{
        rect(style==='edge'?dark:concrete,x,y,z,w,h,l)
        rect(iron,x,top,z,w+.2,.35,l+.2)
        if(bottom)break
        const along=w>l
        for(let i=1;i<(along?w:l);i+=4){
          const u=along?x-w/2+i:x,t=along?z:z-l/2+i
          rect(iron,u,y,t,along?.26:w+.23,h,along?l+.23:.26)
          if(i%12===1)lamp(0xffedbd,u,top-.73,t,along?1.42:w+.27,.14,along?l+.27:1.42)
        }
        if(style==='bunker'){
          rect(accent,x,1.2,z,w,.36,l+.06)
          rect(iron,x,.39,z,w,.78,l+.05)
        }
        break
      }
      case 'desk':
        rect(iron,x,.6,z,w,1.2,l)
        rect(concrete,x,1.2,z,w+.12,.08,l+.12)
        rect(black,x,1.55,z,1.05,.66,.12)
        lamp(0x6ecfce,x,1.55,z+.066,.88,.48,.025)
        for(let j=0;j<4;j++)lamp(0x142f38,x-.12,1.41+j*.083,z+.083,.48,.043,.02)
        break
      case 'rack':
        rect(black,x,y,z,w,h,l)
        for(const s of [-1,1])for(let i=0;i<5;i++){
          const u=x+s*w*.5
          rect(iron,u,.36+i*.59,z,.055,.48,l-.16)
          for(let j=0;j<3;j++)lamp(j?0x63c69a:gold,u+s*.04,.33+i*.59,z+j*.2,.025,.055,.12)
        }
        break
      case 'truck':{
        rect(black,x,.55,z,w-.6,.8,l)
        rect(ice?0xb2b9b9:0x55614f,x,1.77,z-.98,w,2.16,l-2.08)
        rect(iron,x,1.15,z+l/2-1.1,w,1.28,2.1)
        rect(0x172931,x,2.06,z+l/2-1.24,w-.27,.75,1.25)
        rect(iron,x,2.51,z+l/2-1.18,w,.18,1.71)
        rect(black,x,1.05,z+l/2,1.4,.47,.13)
        for(const s of [-1,1]){
          lamp(0xffdb8a,x+s*1.05,1.23,z+l/2,.52,.22,.14)
          for(const j of [-2,-.9,2])rod(black,x+s*1.28,.55,z+j,.55,.41,Math.PI/2)
        }
        break
      }
      case 'crate':case 'cargo':{
        rect(style==='cargo'?0x884029:0x656547,x,y,z,w,h,l)
        for(const s of [-1,1]){
          for(const a of [.12,h-.12])rect(iron,x,a,z,w+.06,.21,l+.06)
          for(let j=.25;j<w;j+=style==='cargo'?.59:1.23)rect(dark,x-w/2+j,y,z+s*l/2,.09,h,.1)
          for(let j=.25;j<l;j+=style==='cargo'?.59:1.23)rect(dark,x+s*w/2,y,z-l/2+j,.1,h,.09)
          rect(gold,x+s*(w/2-.24),h-.51,z+l/2,.29,.28,.13)
        }
        break
      }
      case 'bar':
        rect(concrete,x,y,z,w,h,l)
        rect(iron,x,.85,z,w,.42,l+.05)
        for(let i=.4;i<w-.2;i+=.5)rect(gold,x-w/2+i,.85,z,.22,.44,l+.06,-.43)
    }
  }
  // Road striping, crossing lines, checkpoint identifiers and a painted LZ.
  for(let d=0;d<finish;d+=5){
    for(const s of [-1,1])rect(ice?iron:0xf4cd68,s*.14,.008,-d,.09,.012,2.65)
    for(const s of [-1,1])rect(ice?iron:0xf7f1d2,s*5,.008,-d,.12,.012,4.99)
  }
  for(const [i,g] of [...c.gates,null].entries()){
    const x=g?g.p.x:0,z=g?g.p.z-2.53:-finish
    const title=g?'GATE   0'+(i+1):'EXTRACTION'
    for(const s of [-1,1]){
      sign(title,x,5.23,z+s*.57,6.2,1.18,'#ffe39a',s===1?0:Math.PI)
      for(let j=0;j<6;j++)rect(gold,x+s*(3.5+j*.64),3.4,z,.32,1.24,1.09,-.52)
      for(let j=0;j<4;j++)lamp(light,x+s*.54,.026,z+4.7+j*1.23,1.23,.024,.22,0,-s*.54)
    }
  }
  for(const a of c.items)if(a.power){
    const x=a.p.x+a.dx,z=a.p.z+a.dz
    rod(iron,x,.023,z,1,.04)
    lamp(light,x,.05,z,1.18,.02,.15);lamp(light,x,.05,z,.15,.02,1.18)
  }
  for(const [i,[x,d,w,l,h,title]] of buildings.entries()){
    const z=-d,front=z+l/2,gap=doorHalfWidth(c.level,d),trim=city&&i%2?0xff4978:light
    rect(ice?white:dark,x,h+.12,z,w+.9,.32,l+.9)
    rect(iron,x,h+.82,z,4,1.5,3)
    for(let j=0;j<4;j++)rect(black,x,h+.42+j*.25,z+1.51,3.72,.1,.06)
    if(ice){
      // Rooftop microwave antennas.
      rod(iron,x,h+2.3,z,.23,2)
      batch(z,'antenna').put(dish,white,x,h+4.3,z,2.42,1.7,2.42,.6,0,.68)
      strut(black,x,h+3.1,z,x-1.1,h+5.8,z+1.2,.086)
      lamp(0xff3a24,x-1.1,h+5.8,z+1.2,.32,.23,.32)
    }
    // Continuous floor through the four doorways, with an overhead truss grid.
    rect(city?0x60535a:ice?0x687583:0x877c69,x,.012,z,w,.022,l)
    for(let j=2;j<l;j+=4.5){
      const at=front-j
      rect(dark,x,4.07,at,w,.42,.28)
      for(const side of [-1,1]){
        const u=x+side*w*.24
        rect(black,u,3.81,at,3.3,.19,.49)
        lamp(city?trim:0xfff1cc,u,3.7,at,3.06,.11,.32)
        rect(iron,x+side*(w/2-.42),2.08,at,.3,4,.34)
      }
    }
    for(const s of [-1,1]){
      const edge=z+s*(l/2+.25),side=x+s*(w/2+.25)
      for(const a of [-1,1]){
        rect(iron,x+a*(gap+.07),1.63,edge,.23,3.26,.25)
        rect(iron,side,1.63,z+a*1.74,.24,3.26,.21)
        rect(dark,x+a*(w/2-.11),2.16,edge,.49,4.32,.28)
      }
      lamp(trim,x,3.14,edge,gap*2+.05,.11,.28)
      lamp(trim,side,3.14,z,.28,.11,3.4)
      rect(iron,x,3.52,edge+s*.57,gap*2+1.65,.24,1.68)
      rect(iron,side+s*.49,3.54,z,1.48,.24,4.76)
      lamp(trim,x,3.51,edge+s*1.42,gap*2+1.65,.072,.03)
      lamp(trim,side+s*1.25,3.51,z,.03,.072,4.74)
      rect(accent,x,4.79,edge,w,.8,.08)
      rect(accent,side,4.79,z,.08,.8,l)
      if(!city&&!ice){
        for(let j=.32;j<w;j+=.76)rect(dark,x-w/2+j,(h+5)/2,edge,.12,h-5,.12)
        for(let j=.32;j<l;j+=.76)rect(dark,side,(h+5)/2,z-l/2+j,.12,h-5,.12)
      }
      for(let floor=6.52;floor<h-.65;floor+=3.3){
        for(let j=1.65;j<w-.65;j+=2.65){
          const u=x+j-w/2
          rect(black,u,floor,edge,2.16,1.72,.22)
          lamp(city&&(j+floor+i*4)%4>2.5?(i%2?0xffb35b:0x5cd1df):0x293642,u,floor,edge+s*.13,1.94,1.46,.06)
          rect(iron,u,floor,edge+s*.18,.089,1.55,.06)
        }
        for(let j=1.65;j<l-.65;j+=2.65){
          const at=z+j-l/2
          rect(black,side,floor,at,.22,1.72,2.16)
          lamp(city&&(j+floor)%3>1.77?0xf6bc6d:0x263240,side+s*.13,floor,at,.06,1.44,1.91)
        }
      }
      if(city){
        for(let y=5;y<h;y+=6.6){
          lamp(trim,x,y,edge+s*.2,w,.097,.12)
          lamp(trim,side+s*.2,y,z,.12,.097,l)
        }
        lamp(trim,x+s*(w/2-.21),h/2+2,front+.57,.19,h-4,.14)
        for(let j=1;j<l-1;j+=2.4){
          const lx=side+s*.73,lz=z-l/2+j
          rod(black,lx,3.58,lz,.04,.88)
          batch(lz,'light').bud(i%2?0xf8523a:0xffa838,lx,3.06,lz,.31,.45,.31)
          rod(black,lx,2.64,lz,.14,.082)
        }
      }
      const color=city?(i%2?'#ff7292':'#67ffff'):ice?'#dcfcff':'#ffd372'
      sign(title,x,4.94,edge+s*.32,Math.min(w-.9,8.4),1.49,color,s>0?0:Math.PI)
      sign(title,side+s*.34,4.95,z,6.92,1.31,color,s*Math.PI/2)
    }
    if(city){
      // Illuminated projecting marquee at the street corner.
      const s=x>0?-1:1,u=x+s*(w/2+.78)
      rect(black,u,7.32,front-1.2,1.22,5.32,.32)
      lamp(trim,u,7.32,front-1,1.1,5.13,.1)
      rect(black,u,7.32,front-.92,.94,4.93,.09)
      for(let j=0;j<3;j++)for(const a of [-1,1])
        lamp(trim,u+a*.17,6.19+1.35*j,front-.86,.52,.117,.06,a*.65)
    }
  }
  // Gantry cranes spanning the port, with lattice booms and hoist cables.
  if(c.operation==='harbor')for(const [x,z] of [[-16,-23],[13,-49],[0,-92],[-16,-121],[16,-160]]){
    const h=18,s=x<0?1:-1
    rect(accent,x,14,z,1.15,8,1.15)
    rect(iron,x,17,z,3.6,2.4,3)
    rect(0x6395a9,x,17.32,z+1.52,3.2,1.12,.1)
    for(const y of [h,h+1.85])rect(accent,x+s*8,y,z,34,.27,.88)
    for(let i=0;i<17;i++){
      const x0=x+s*(i*2-9)
      strut(accent,x0,h+1.85*(i%2),z,x0+2*s,h+1.85*(1-i%2),z,.145)
    }
    for(const a of [-1,1])rod(iron,x+s*20+a*.53,13.4,z,.046,9.2)
    rect(gold,x+s*20,8.9,z,1.44,.66,.78)
    rect(iron,x-s*7,17.37,z,3.68,1.32,2.6)
    lamp(0xff3924,x+s*25,19.95,z,.31,.27,.31)
  }
  for(const [id,types] of sectors){
    const group=new T.Group();scene.add(group)
    for(const [type,b] of Object.entries(types))b.flush(group,type!=='light',materials[type])
    sectors.set(id,group)
  }
  return pos=>{
    for(const [id,group] of sectors)group.visible=Math.abs(pos.z+id*36+18)<126
  }
}

// Armored sentries use a separate silhouette and red optics, so co-op
// players can identify hostiles even at the other end of a room.
export function sentry(f){
  const officer=f.keeper,heavy=f.kind==='gunner',key='sentry-'+f.kind
  const cloth=officer?0x87413a:heavy?0x998364:0x77806e
  const plate=officer?0xd03f21:heavy?0x94744a:0x4e5c66
  const body=piece(key,b=>{
    b.box(cloth,0,1.1,0,.68,.83,.46,.084)
    b.box(plate,0,1.19,.12,.73,.54,.41,.061)
    b.box(black,0,1.15,-.26,.57,.72,.31,.04)
    for(let j=-2;j<=2;j++)b.box(cloth,j*.132,1.11,.354,.111,.23,.09,.012)
    b.box(black,0,.8,0,.75,.18,.46,.018)
    b.box(iron,0,1.72,.04,.52,.56,.49,.09)
    b.box(black,0,1.76,.25,.56,.24,.136,.04)
    b.box(plate,0,1.96,.04,.61,.23,.59,.061)
    for(const s of [-1,1]){
      b.box(cloth,s*.41,1.27,.125,.248,.46,.43,.066)
      b.box(plate,s*.41,1.44,.092,heavy?.39:.28,.27,.46,.04)
      b.box(black,s*.26,1.29,.435,.23,.23,.53,.04,0,-s*.48,.21)
      b.box(black,s*.14,1.31,.62,.21,.227,.22,.06)
    }
    b.box(black,0,1.41,.65,.24,.274,.91,.025)
    b.box(iron,0,1.56,.67,.126,.08,.39)
    b.disk(iron,0,1.41,1.19,heavy?.11:.078,.46,.083,Math.PI/2)
    if(officer)b.box(gold,0,1.98,.345,.237,.067,.04)
  })
  const eyes=piece(key+'-lights',b=>{
    b.box(officer?0xffb021:0xff2915,0,1.75,.33,.43,.079,.032)
    for(const s of [-1,1])b.box(0xff3216,.41*s,1.47,.33,.166,.071,.025)
  },sparkle)
  const flash=piece('sentry-flash',b=>b.orb(0xffb54e,0,1.41,1.46,.16,.16,.39),sparkle)
  const legs=[-1,1].map(side=>{
    const leg=piece('sentry-boot',b=>{
      b.box(iron,0,-.32,0,.295,.64,.34,.046)
      b.box(black,0,-.738,.076,.31,.29,.51,.034)
    })
    leg.position.set(.21*side,.88,0)
    return leg
  })
  const group=toy(body,eyes,flash,...legs)
  if(heavy||officer)group.scale.setScalar(1.12)
  group.userData.animate=()=>{
    const step=Math.sin(f.step||0)*f.stride
    legs[0].rotation.x=step;legs[1].rotation.x=-step
    body.position.y=eyes.position.y=.075*Math.abs(step)
    flash.visible=f.firing>.34
  }
  return group
}
