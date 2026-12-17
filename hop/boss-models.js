// Starhop arena cast: war machines and battle-scarred beasts. Mesh geometry is
// baked once per moving part and reused. Colours above 1 mark glowing parts.
import * as T from 'three'
import { piece, toy, transform, gradient, badge, star, sparkle } from './toys.js'

const PI=Math.PI, TAU=PI*2, sin=Math.sin, cos=Math.cos
const ink=0x151413, bone=0xd2c6a2, brass=0xa07a3a, rust=0x8e4426, iron=0x52565a, gunmetal=0x6e7276, steel=0x9aa0a4, char=0x302c29
const glow=(r,g,b)=>new T.Color(r,g,b)
const emberHot=glow(2.3,.72,.12), blood=glow(2.3,.3,.08)
const sides=[-1,1]
function mount(parent,mesh,x=0,y=0,z=0) {
  parent.add(mesh)
  mesh.position.set(x,y,z)
  return mesh
}
function pair(parent,id,make,x,y,z) {
  return sides.map(s=>{
    const m=mount(parent,piece(id,make),x*s,y,z)
    m.scale.x=s
    return m
  })
}
function rim(p,col,x,y,z,r,w,rx=0,ry=0) {
  p.add(new T.TorusGeometry(r,w,7,28),col,x,y,z,rx,ry)
}
function taper(p,col,start,end,r,q=.005,n=12) {
  const a=new T.Vector3(...start), b=new T.Vector3(...end)
  const d=b.clone().sub(a), mid=a.add(b).multiplyScalar(.5)
  const g=new T.CylinderGeometry(q,r,d.length(),n)
  const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
  g.applyQuaternion(rot)
  p.add(g,col,mid.x,mid.y,mid.z)
}
function curve(p,col,points,r) {
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
  p.add(new T.TubeGeometry(path,points.length*4,r,7),col)
}
// Riveted armour plate.
function plate(p,col,x,y,z,w,h,d,rz=0,ry=0,rx=0) {
  p.box(col,x,y,z,w,h,d,Math.min(w,h,d)*.18,rz,ry,rx)
}
function rivets(p,x,y,z,w,n=4,col=steel) {
  for(let i=0;i<n;i++)p.orb(col,x+(i-(n-1)/2)*w/(n-1||1),y,z,.035,.035,.025,0,0,0,6)
}
// Alternating amber and black warning stripes.
function hazard(p,x,y,z,w,h,n=6,rz=0) {
  p.frame=transform(x,y,z,0,0,rz)
  for(let i=0;i<n;i++)p.box(i%2?char:0x9a7426,(i-(n-1)/2)*w/n,0,0,w/n*1.02,h,.03,0,.5)
  p.frame.identity()
}
function eye(p,s,x,y,z,r,iris,brow=ink) {
  p.frame=transform(s*x,y,z,0,s*.14).scale(new T.Vector3(r,r,r))
  p.orb(ink,0,0,0,.32,.377,.161,-s*.17)
  // Dark sclera, a burning iris and a slit pupil under a low, heavy brow.
  p.orb(0x1b1412,0,-.011,.03,.298,.3,.154,-s*.17,0,0,16)
  p.orb(new T.Color(iris).multiplyScalar(1.9),-s*.044,-.03,.143,.2,.17,.096)
  p.orb(ink,-s*.06,-.03,.204,.045,.15,.061)
  p.orb(brow,s*.042,.19,.15,.45,.13,.12,s*.55,s*.14)
  p.frame.identity()
}
function mouth(p,y,z,r,fangs=true) {
  p.frame=transform(0,y,z).scale(new T.Vector3(r,r,r))
  p.orb(ink,0,0,0,.348,.175,.075,0,0,0,20)
  p.orb(0x3a0c0c,0,-.066,.056,.165,.074,.036)
  if(fangs)for(const s of sides)for(const x of [.08,.192])p.disk(bone,x*s,.032,.077,.012,.171,.077,0,-s*.132)
  p.frame.identity()
}
function fireflies(body,id,col,radius,depth,offset=0) {
  const flares=mount(body,piece(id,p=>{
    for(let i=0;i<8;i++) {
      const a=i*PI/4+PI/8
      p.frame=transform(radius*sin(a),radius*cos(a),cos(2*a)*depth,0,0,-a)
      p.add(new T.OctahedronGeometry(.153),i%2?col:emberHot,0,0,0,0,0,0,.36,1.45,.36)
    }
  },sparkle),0,offset)
  return (t,h,c)=>{
    flares.visible=h>1||c>.25
    flares.scale.setScalar(.78+.13*h+.18*c+.03*sin(t*6))
    flares.rotation.z=t*(.42+.21*h)
  }
}

// Ironclaw: a siege crab plated in rusted scrap, armoured stalks and hydraulic crushers.
function crab() {
  const body=piece('siege-crab',p=>{
    p.orb(gradient(0x3a1c14,0x7a3a22),0,.17,0,1.364,.972,.957,0,0,0,18)
    p.orb(gradient(char,iron),0,-.281,.085,1.137,.604,.898,0,0,0,16)
    // Overlapping deck plates and a dorsal ridge.
    plate(p,gunmetal,0,.92,-.05,1.5,.22,1.25,0,0,-.18)
    plate(p,iron,0,1.08,-.1,.34,.26,1.2,0,0,-.18)
    for(const s of sides){
      plate(p,gunmetal,s*.82,.62,.12,.6,.2,1.05,s*-.55,0,-.1)
      rivets(p,s*.82,.73,.62,.4,3)
      // Armoured eye stalks with hooded pods.
      taper(p,iron,[s*.357,.58,.269],[s*.473,1.31,.432],.197,.161)
      p.orb(gunmetal,s*.472,1.327,.406,.427,.478,.387,0,0,0,14)
      plate(p,iron,s*.472,1.66,.48,.55,.14,.5,s*.25,0,.2)
      eye(p,s,.469,1.342,.649,1.135,0xff5a1a)
      for(const [x,y,l] of [[.823,.646,.477],[1.038,.385,.44],[1.187,.145,.31]])
        taper(p,char,[s*x,y,-.04],[s*(x+.8*l),y+l,-.026],.13)
      for(let i=0;i<3;i++){
        const z=(i-1)*.54,x=1.33-i*.176
        taper(p,iron,[s*.695,-.476,z],[s*x,-.721,z],.168,.135)
        p.orb(rust,s*x,-.721,z,.169,.16,.164,0,0,0,8)
        taper(p,char,[s*x,-.718,z],[s*(x+.214),-1.239,z+.069],.147,.03,6)
      }
    }
    // Hazard band and a mouth full of jagged mandibles.
    hazard(p,0,-.47,.97,1.3,.11,10)
    mouth(p,.185,.929,.934)
    plate(p,iron,0,.6,.93,.5,.12,.1)
    rivets(p,0,.6,.99,.4,4)
  })
  const fists=pair(body,'siege-claw',p=>{
    taper(p,iron,[-.184,-.311,-.578],[.327,.04,.089],.143,.196)
    p.disk(steel,.12,-.12,-.18,.07,.5,.07,.9)
    p.disk(char,.248,-.085,.154,.317,.254,.312,0,0,10)
    p.disk(gunmetal,.248,.04,.154,.33,.12,.356,0,0,10)
    // Upper and lower crusher jaws lined with teeth.
    plate(p,rust,.3,.62,.2,.62,.34,.5,.35)
    plate(p,iron,.28,.25,.24,.56,.26,.46,-.25)
    for(let i=0;i<4;i++){
      taper(p,bone,[.08+i*.14,.47+i*.05,.38],[.1+i*.14,.36+i*.05,.4],.04,.004,5)
      taper(p,bone,[.1+i*.13,.36-i*.03,.42],[.1+i*.13,.46-i*.03,.42],.04,.004,5)
    }
    rivets(p,.3,.8,.46,.4,3)
    taper(p,char,[.5,.82,.2],[.62,1.15,.2],.12,.01,6)
  },1.289,.026,.609)
  const glints=fireflies(body,'crab-sparks',glow(2,.5,.1),1.686,.573,.18)
  return model(body,1.24,(t,h,c)=>{
    glints(t,h,c)
    body.rotation.z=.053*sin(t*4)
    fists.forEach((m,i)=>{
      m.rotation.z=sides[i]*(.173*cos(t*4+i*PI)+.052*h-.361*c)
      m.position.y=.121*h+.143*sin(t*5+i*PI)+.467*c
      m.position.z=.598+.182*cos(t*(3+h)+i*PI)+.27*c
    })
  })
}

function crystal(p,base,tip,r) {
  const a=new T.Vector3(...base), d=new T.Vector3(...tip).sub(a)
  const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize())
  const g=new T.LatheGeometry([new T.Vector2(r,0),new T.Vector2(.795*r,.636*d.length()),new T.Vector2(0,d.length())],5).toNonIndexed()
  g.computeVertexNormals()
  g.applyQuaternion(rot)
  const shades=[0x6fa6c0,0xb4e2f2,0x86bcd4,0x5a90aa,0x9cd0e4,0xd2f0fa]
  p.add(g,(x,y,z,i)=>i%12>=6?i>48?0xe6f6fc:0xb8dcec:shades[Math.floor(i/12)%6],...base)
}
// Frostfang: matted grey fur, a scarred face, an iron pauldron and ice-crusted gauntlets.
function frost() {
  const fur=gradient(0x34404a,0x7d8c96)
  const body=piece('frost-brute',p=>{
    p.orb(fur,0,-.143,0,1.167,1.186,.861,0,0,0,20)
    p.orb(fur,0,.511,0,1.052,.973,.832,0,0,0,20)
    for(let i=0;i<16;i++){
      const a=i*TAU/16
      p.orb(fur,.835*sin(a),.514+.713*cos(a),.505,.278,.287,.327,a,0,0,7)
    }
    p.orb(gradient(0x22262c,0x4a525c),0,.502,.685,.822,.718,.342,0,0,0,18)
    for(const s of sides) {
      eye(p,s,.328,.605,.946,.834,0x7fd0ff,0x1a1d22)
      p.orb(char,.521*s,-1.188,.154,.446,.276,.502)
      for(let i=-1;i<=1;i++)p.orb(iron,(.512+i*.231)*s,-1.24,.536,.154,.16,.217)
      crystal(p,[s*.581,1.021,.038],[s*1.106,2.067,.025],.265)
      crystal(p,[s*.918,1.03,.068],[s*1.349,1.61,.035],.139)
      p.orb(fur,.693*s,1.056,.225,.321,.166,.249)
    }
    // Scar across the brow and a jaw with heavy tusks.
    taper(p,0x6b4a44,[-.45,.95,.98],[.05,.55,1.02],.025,.025,5)
    mouth(p,.154,1.003,.764,false)
    for(const s of sides)taper(p,bone,[s*.228,.057,1.041],[s*.32,.36,1.1],.085,.01)
    p.orb(0x14171b,0,.362,1.063,.138,.085,.067)
    // Iron pauldron with spikes on the left shoulder, a leather belt and buckle.
    plate(p,iron,-.82,.95,.1,.7,.28,.85,.45)
    // Icicle armour hanging from the brow and chest.
    for(let i=-3;i<=3;i++)crystal(p,[i*.17,.98,.86-Math.abs(i)*.04],[i*.19,.8-.05*(3-Math.abs(i)),.98],.06)
    for(let i=-2;i<=2;i++)crystal(p,[i*.3,-.25,.98-Math.abs(i)*.08],[i*.32,-.6,1.02-Math.abs(i)*.08],.08)
    for(let i=0;i<3;i++)taper(p,steel,[-.72-i*.16,1.1+i*.04,.1],[-.85-i*.2,1.5+i*.08,.1],.07,.004,6)
    p.orb(0x4a3828,0,-.383,0,1.212,.213,.982)
    p.orb(0x33261b,0,-.496,0,1.14,.166,.969)
    p.disk(iron,0,-.432,1.012,.245,.105,.245,PI/2,0,8)
    rivets(p,0,-.432,1.075,.3,3,bone)
    p.box(0x4a3828,.475,-.844,.882,.374,.742,.129,.061,.293)
  })
  const arms=pair(body,'frost-gauntlets',p=>{
    p.orb(fur,.092,-.267,0,.462,.666,.521,.269,0,0,14)
    plate(p,iron,.225,-.711,.22,.78,.62,.7)
    for(let i=-1;i<=1;i++)plate(p,steel,.225+i*.22,-.76,.58,.17,.22,.14)
    for(let i=0;i<7;i++)p.orb(fur,.197+.318*sin(i*TAU/7),-.437,.117+.338*cos(i*TAU/7),.183,.176,.163,0,0,0,7)
    crystal(p,[.22,.011,.048],[.616,.648,.065],.185)
  },1.008,.207,.006)
  const snow=fireflies(body,'blizzard',glow(.9,1.5,1.9),1.58,.658,.179)
  return model(body,1.452,(t,h,c)=>{
    snow(t,h,c)
    arms.forEach((m,i)=>{
      m.rotation.x=-.174-.416*c
      m.rotation.z=sides[i]*(.233+.139*sin(4*t+i*PI)+.19*h+1.483*c)
    })
    body.rotation.y=.081*sin(3*t)
  })
}

// Gearhulk: a riveted clockwork war automaton with a radar mast, scanning visor and drive cogs.
function gear() {
  const hull=0x4a4e52, armour=0x6e5a44, plateLight=0x8a8478
  const body=piece('iron-major',p=>{
    p.box(hull,0,-.181,0,2.277,1.862,1.578,.08)
    p.box(armour,0,.253,0,2.455,1.588,1.809,.1)
    p.box(plateLight,0,.271,.684,2.26,1.331,.543,.06)
    p.box(hull,0,.237,.863,2.035,1.103,.358,.05)
    p.box(0x0d0f10,0,.232,.994,1.903,.899,.219,.04)
    for(const s of sides) {
      rivets(p,s*.95,.95,.96,.3,3)
      rivets(p,s*.95,-.45,.96,.3,3)
      p.disk(hull,s*1.201,.165,0,.409,.205,.432,0,PI/2,8)
      p.disk(plateLight,s*1.321,.165,0,.323,.182,.327,0,PI/2,8)
      // Side-mounted autocannons.
      p.disk(char,s*1.38,.165,.5,.09,1.1,.09,PI/2,0,8)
      p.disk(iron,s*1.38,.165,1.08,.12,.12,.12,PI/2,0,8)
      p.disk(hull,.612*s,-1.063,.015,.229,.598,.231,0,0,8)
      p.box(armour,s*.632,-1.309,.127,.948,.387,1.148,.05)
      p.box(char,s*.632,-1.448,.127,.931,.127,1.129,.02)
      for(let j=0;j<3;j++)p.box(char,s*(.609+.116*j),-.807,.798,.06,.273,.054,.01,-.379)
    }
    // Exhaust grille and warning stripes in place of a badge.
    hazard(p,0,-.5,1.0,1.7,.16,12)
    p.disk(armour,0,-.728,.811,.421,.178,.426,PI/2,0,8)
    for(let i=-2;i<=2;i++)p.box(char,i*.12,-.728,.93,.06,.5,.05,.01)
    rim(p,iron,0,-.728,.928,.342,.046)
    for(const s of sides)p.disk(char,s*.6,1.25,-.4,.13,.55,.15,0,0,8)
  })
  const key=mount(body,piece('radar-mast',p=>{
    p.disk(iron,0,.147,0,.07,.37,.07,0,0,8)
    p.box(steel,0,.42,0,.9,.06,.14,.02)
    for(const s of sides)p.box(hull,s*.45,.48,0,.08,.22,.2,.02)
    p.orb(blood,0,.52,0,.06,.06,.06)
  }),0,1.111,0)
  const face=mount(body,piece('visor',p=>{
    // One round optic with a hot pupil and a scan bar.
    p.disk(0x8a8a8a,0,0,0,.34,.04,.34,PI/2,0,20)
    p.disk(0xffffff,0,0,.02,.2,.04,.2,PI/2,0,20)
    for(const s of sides)p.box(0xb0b0b0,s*.55,0,0,.36,.05,.03,.01)
  },sparkle),0,.307,1.119)
  mount(body,piece('optic-housing',p=>{
    rim(p,iron,0,0,0,.4,.07)
    for(let i=0;i<8;i++)p.orb(steel,.4*sin(i*TAU/8),.4*cos(i*TAU/8),.06,.035,.035,.03,0,0,0,6)
  }),0,.307,1.12)
  // Scan colour changes are local to this visor instance.
  face.material=face.material.clone()
  const wheels=pair(body,'drive-cogs',p=>{
    p.disk(hull,0,0,0,.49,.415,.49,PI/2,0,10)
    for(let i=0;i<10;i++){
      const a=TAU*i/10
      p.box(i%2?armour:rust,.453*sin(a),.453*cos(a),0,.17,.259,.374,.02,-a)
    }
    rim(p,iron,0,0,.196,.405,.085)
    p.disk(rust,0,0,.204,.329,.123,.329,PI/2,0,10)
    p.disk(plateLight,0,0,.274,.238,.163,.238,PI/2,0,6)
    p.disk(char,0,0,.371,.124,.066,.124,PI/2,0,6)
  },1.349,-.499,.232)
  const flare=new T.Color(0xffffff)
  return model(body,1.51,(t,h,c)=>{
    key.rotation.y=t*(2+h*1.43)
    face.position.x=.193*sin(t*(1.73+.223*h))*(1-c)
    face.scale.y=1+.412*c
    face.material.color.set(h===1?0xff3a1a:h===2?0xff2410:0xff0a08).lerp(flare,c)
    wheels.forEach((m,i)=>{
      m.rotation.z=sides[i]*t*(1.318+h)
      m.position.y=-.457+.072*sin(6*t+i*PI)+.219*c
      m.position.z=.232+.435*c
    })
  })
}

// Riptide: an armoured stingray with charged gills and a barbed tail.
function manta() {
  const slate=0x34464f, charge=glow(.7,1.6,1.5)
  const body=piece('storm-ray',p=>{
    p.orb(gradient(0x1e282e,0x557078),0,0,0,1.331,1.022,1.148,0,0,0,20)
    p.orb(gradient(0x4a5356,0x8e9188),0,-.278,.124,1.125,.706,1.066,0,0,0,18)
    plate(p,iron,0,.82,-.1,1.2,.2,1.3,0,0,-.2)
    for(const s of sides){
      eye(p,s,.528,.159,.985,.968,0x4fd8c8,0x101418)
      for(let i=0;i<3;i++)p.orb(charge,s*(.801+i*.128),-.183+i*.026,.907-i*.125,.07,.03,.04,-.16,s*.521)
      curve(p,slate,[[s*.659,.471,.404],[s*1.057,.853,.464],[s*.934,1.391,.328]],.12)
      taper(p,char,[s*.934,1.337,.328],[s*.703,1.634,.27],.13,.004,6)
      for(let i=0;i<4;i++)p.orb(steel,s*(.297+i*.176),.825-.05*i,.536-.029*i,.05,.045,.05,0,0,0,6)
    }
    mouth(p,-.286,1.159,.732)
    // Armoured crest with a charged strip.
    p.box(iron,0,.62,.92,.36,.3,.12,.03,0,0,-.3)
    p.box(charge,0,.62,.985,.06,.22,.02,.005,0,0,-.3)
    curve(p,char,[[0,0,-.75],[.473,-.426,-1.573],[.358,.239,-2.419],[0,.618,-2.402]],.12)
    taper(p,bone,[0,.618,-2.402],[-.643,.849,-2.21],.159,.004,6)
    for(const s of sides) {
      curve(p,char,[[s*.316,-.549,.238],[s*.798,-1.031,.632],[s*.583,-1.528,.638]],.1)
      p.orb(iron,s*.583,-1.528,.638,.159,.199,.168,0,0,0,8)
    }
  })
  const fins=pair(body,'storm-fins',p=>{
    // Broad, swept wings with a charged leading edge and riveted armour.
    const g=new T.SphereGeometry(1,24,16), pos=g.attributes.position
    const cols=[]
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i)
      const f=(x+1)/2
      pos.setXYZ(i,2.133*f,.711*y*(1-.661*f)+1.17*f*f-.22*f,.344*z-.713*f)
      cols.push(y>.78?charge:y>.33?0x557078:y>-.41?0x34464f:y>-.63?0x66706e:0x222c31)
    }
    g.computeVertexNormals()
    p.add(g,(x,y,z,i)=>cols[i])
    for(let i=0;i<4;i++)p.orb(steel,.614+i*.261,.144+i*.107,.109-i*.083,.045,.045,.04,0,0,0,6)
  },.78,.038,-.118)
  const lights=fireflies(body,'ray-lights',charge,1.52,.651)
  return model(body,1.568,(t,h,c)=>{
    lights(t,h,c)
    body.rotation.z=.073*sin(t*2)
    fins.forEach((m,i)=>{
      m.rotation.z=sides[i]*(.366*sin(t*(3.28+.327*h))-.216+.638*c)
      m.rotation.y=sides[i]*(.141+.182*sin(t*3.28)-c*.25)
    })
  })
}

// Cinderjaw: charred scales split by glowing magma, bone horns and tattered wings.
function ember() {
  const scale=gradient(0x221a18,0x5e3a2a), magma=glow(2.4,.65,.1)
  const body=piece('cinderjaw',p=>{
    p.orb(scale,0,-.319,-.076,1.041,.994,.942,0,0,0,18)
    p.orb(scale,0,.425,.094,1.111,.939,.918,0,0,0,20)
    for(let i=0;i<3;i++)p.orb(i%2?char:iron,0,-.681-i*.163,.651,.639-i*.066,.178,.246,0,0,0,10)
    // Magma cracks across the hide.
    for(const s of sides){
      curve(p,magma,[[s*.2,.95,.85],[s*.5,.7,.95],[s*.45,.35,1.03],[s*.7,.1,.9]],.022)
      curve(p,magma,[[s*.3,-.1,.95],[s*.65,-.35,.82],[s*.9,-.2,.6]],.02)
    }
    for(const s of sides) {
      curve(p,char,[[s*.593,.832,-.011],[s*1.021,1.173,-.127],[s*.923,1.642,-.213]],.197)
      taper(p,bone,[s*.923,1.642,-.213],[s*.65,2.05,-.176],.17,.004,8)
      eye(p,s,.41,.622,.915,1.021,0xff6a00,char)
      for(let i=0;i<3;i++){
        const y=.508-i*.197
        taper(p,char,[s*.797,y,.114],[s*(1.481-i*.109),y+.252,-.14],.16,.004,6)
      }
      p.orb(iron,s*.663,-1.119,.222,.416,.326,.486,0,0,0,10)
      p.orb(char,s*.934,-.462,.34,.319,.465,.336,s*.408)
      for(let i=-1;i<=1;i++){
        taper(p,bone,[s*(.684+.207*i),-1.177,.57],[s*(.693+.207*i),-1.293,.896],.1,.004,5)
        taper(p,bone,[s*(.963+i*.158),-.647,.49],[s*(.944+i*.201),-.863,.704],.08,.004,5)
      }
    }
    p.orb(0x2a1612,0,-.239,.971,.684,.337,.381,0,0,0,16)
    mouth(p,-.239,1.231,1.557)
    p.orb(magma,0,-.26,1.24,.3,.05,.05)
    p.orb(0x3a2018,0,.091,1.034,.662,.268,.366,0,0,0,16)
    for(const s of sides)p.orb(magma,s*.214,.182,1.365,.06,.035,.03,s*.32)
    for(let i=0;i<4;i++)taper(p,i%2?char:bone,[0,1.119-i*.121,.327-i*.426],[0,1.597-i*.124,.092-i*.452],.16,.004,6)
    curve(p,char,[[0,-.606,-.622],[-.768,-.991,-.978],[-1.385,-.956,-.948],[-1.609,-.591,-.903]],.184)
  })
  const wings=pair(body,'cinder-wings',p=>{
    const path=[[0,-.16],[.261,.838],[.742,1.193],[1.406,.876],[1.736,.357],[1.812,-.416],[1.45,-.1],[1.302,-.428],[1.1,-.2],[1.004,-.561],[.7,-.3],[.525,-.364],[.121,-.779]]
    badge(p,path,(x,y)=>y>.15?0x4a2018:0x2a1410,0,0,-.122,.12,.03,.08)
    curve(p,char,[[0,-.174,0],[.31,.88,0],[.742,1.193,0],[1.423,.854,0],[1.815,-.412,0]],.08)
    for(const [x,y] of [[1.026,-.54],[.14,-.691]]) {
      curve(p,char,[[.742,1.144,.031],[(.741+x)/2+.168,.456,.048],[x,y,.04]],.05)
      taper(p,bone,[x,y+.112,.043],[x+.027,y-.176,.04],.06,.004,5)
    }
    taper(p,bone,[.733,1.154,.008],[.718,1.48,.042],.1,.004,6)
  },.852,.113,-.428)
  const flame=mount(body,piece('tail-fire',p=>{
    p.orb(glow(2.2,.5,.05),0,0,0,.347,.417,.359)
    for(const s of sides)taper(p,glow(2.2,.6,.08),[s*.16,.134,0],[s*.312,.688,0],.172)
    taper(p,glow(2.4,1.2,.2),[0,.058,.107],[0,.978,0],.225)
    p.orb(glow(2.4,1.5,.5),0,-.042,.217,.202,.311,.181)
  },sparkle),-1.671,-.546,-.91)
  const sparks=fireflies(body,'cinders',magma,1.676,1.08)
  return model(body,1.444,(t,h,c)=>{
    sparks(t,h,c)
    flame.scale.y=.873+.131*sin(17*t)+.437*c
    wings.forEach((m,i)=>{
      m.rotation.z=sides[i]*(.186*sin(t*4)+.266*c)
      m.rotation.y=sides[i]*(.401+.379*sin(t*(4+h*.377))-.218*c)
    })
    body.rotation.x=-.119*c
  })
}

// Umbra: a void knight in blackened plate, horned helm, ember core and a ring of blades.
function eclipse() {
  const plateDark=0x3a3844, bronze=0x8a704a, voidGlow=glow(1.3,.5,2.2)
  const body=piece('umbra',p=>{
    p.orb(gradient(0x302e3a,0x76747f),0,.056,0,1.146,1.20,.913,0,0,0,22)
    p.orb(gradient(0x0e0d12,0x24222c),0,.124,.317,1.02,1.034,.694,0,0,0,18)
    for(const s of sides) {
      // Layered cloak plates and bronze-edged cheek guards.
      badge(p,[[s*.633,.479],[s*1.09,.213],[s*1.062,-.409],[s*1.306,-1.223],[s*.9,-1.0],[s*.524,-.947],[s*.25,-1.25],[0,-1.391],[0,-.671]],0x2e2c36,0,0,.082,.221,.043)
      curve(p,bronze,[[s*.976,.467,.619],[s*.892,-.137,.719],[s*.508,-.614,.588],[s*.052,-.874,.513]],.06)
      taper(p,bone,[s*.97,.467,.619],[s*.95,.95,.6],.085,.004,6)
      // Pauldrons with smouldering cores.
      p.orb(plateDark,s*1.194,-.602,.283,.281,.313,.312,0,0,0,10)
      rim(p,bronze,s*1.194,-.602,.413,.258,.035)
      p.orb(blood,s*1.194,-.602,.588,.1,.11,.07)
      for(let i=0;i<3;i++)taper(p,iron,[s*(1.1+i*.08),-.4,.3-i*.15],[s*(1.35+i*.1),-.05,.3-i*.15],.06,.004,5)
    }
    // Ember core in the chest plate.
    p.box(iron,0,-.788,.66,.5,.42,.16,.05,PI/4)
    p.add(new T.OctahedronGeometry(.2),voidGlow,0,-.788,.75,0,0,0,1,1.2,.5)
    // Horned helm: two swept horns and a central blade.
    for(const s of sides)curve(p,bone,[[s*.45,1.05,.4],[s*.85,1.4,.3],[s*1.0,1.85,.1],[s*.85,2.15,-.1]],.07)
    for(const s of sides)taper(p,bone,[s*.85,2.1,-.08],[s*.72,2.35,-.2],.06,.004,5)
    badge(p,[[-.5,1.1],[0,1.75],[.5,1.1],[.3,.95],[0,1.05],[-.3,.95]],iron,0,0,.42,.15,.04,.05)
    for(let i=0;i<22;i++) {
      const a=2.39996*i,r=.613+.225*(i%4)/3
      p.orb(i%3?0x24222a:blood,r*sin(a),r*cos(a)+.114,1.018-.29*r*r,.016,.018,.016,0,0,0,6)
    }
  })
  const eyes=mount(body,piece('eclipse-eyes',p=>{
    for(const s of sides) {
      p.orb(glow(2.4,.35,.08),s*.36,0,0,.24,.07,.06,-s*.35,s*.22)
      p.orb(glow(2.4,1.1,.4),s*.35,0,.03,.15,.03,.05,-s*.32,s*.25)
    }
  },sparkle),0,.107,.911)
  const halo=mount(body,piece('blade-ring',p=>{
    rim(p,iron,0,0,0,1.669,.07)
    rim(p,voidGlow,0,0,0,1.533,.016)
    for(let i=0;i<16;i++) {
      const a=TAU*i/16
      p.frame=transform(1.659*sin(a),1.659*cos(a),0,0,0,-a)
      p.add(new T.OctahedronGeometry(.142),i%2?steel:gunmetal,0,.035,0,0,0,0,.36,i%2?1.5:2.6,.2)
    }
  }),0,.139,-.546)
  const planets=mount(body,piece('void-orbit',p=>{
    rim(p,0x3a2a2a,0,0,0,1.893,.02,PI/2)
    for(let i=0;i<4;i++){
      const a=TAU*i/4
      p.frame=transform(1.893*cos(a),0,1.893*sin(a))
      p.orb(gradient(0x0e0d12,0x34323c),0,0,0,.214,.214,.214,0,0,0,10)
      rim(p,voidGlow,0,0,0,.25,.025,1.180)
    }
  }))
  return model(body,1.628,(t,h,c)=>{
    halo.rotation.z=t*(.237+.234*h)
    halo.scale.setScalar(.896+.056*h+.142*c)
    eyes.scale.y=1+.226*c+.091*sin(3*t)
    planets.rotation.set(.31+.089*h,t*(.671+.538*h),.267*cos(t*.806),'ZXY')
    body.rotation.z=.065*sin(t*2.3)
  })
}

// Hive Matriarch: an armoured war wasp with banded abdomen, mandibles and acid sacs.
function queen() {
  const chitin=gradient(0x3a2e22,0x8a6a3a), amber=0xa07a2a, acid=glow(1.5,1.6,.2)
  const body=piece('hive-matriarch',p=>{
    // Banded, plated abdomen.
    p.orb(char,0,-.991,-.204,.758,.424,.753,0,0,0,16)
    p.orb(amber,0,-.784,-.164,.964,.426,.907,0,0,0,16)
    p.orb(char,0,-.567,-.066,1.068,.393,.971,0,0,0,16)
    p.orb(amber,0,-.382,-.018,1.146,.415,1.028,0,0,0,16)
    p.orb(char,0,-.189,.032,1.168,.421,1.045,0,0,0,16)
    taper(p,char,[0,-1.25,-.3],[0,-1.75,-.55],.18,.004,6)
    p.orb(chitin,0,.309,.117,1.174,.919,1.008,0,0,0,20)
    // Helmet plates and a crest of spines.
    plate(p,iron,0,1.0,.2,1.3,.22,1.0,0,0,-.2)
    for(let i=0;i<5;i++)taper(p,char,[(i-2)*.22,1.1,.1-Math.abs(i-2)*.05],[(i-2)*.3,1.55-Math.abs(i-2)*.12,-.1],.08,.004,5)
    for(const s of sides) {
      eye(p,s,.431,.436,1.011,1.132,0xd8a020,char)
      // Compound side eyes, antennae horns, mandibles and armoured limbs.
      p.orb(glow(1.4,.9,.15),s*.82,.6,.75,.1,.12,.08)
      curve(p,char,[[s*.5,.95,.6],[s*.8,1.35,.55],[s*1.0,1.6,.35]],.045)
      taper(p,bone,[s*.3,-.05,1.05],[s*.08,-.3,1.25],.08,.004,6)
      p.orb(iron,s*.542,-1.188,.224,.237,.196,.297,0,0,0,10)
      p.orb(char,s*1.032,-.373,.351,.216,.477,.219,s*.52)
      plate(p,iron,s*1.189,-.534,.429,.32,.16,.3,s*.482)
      taper(p,char,[s*1.236,-.62,.477],[s*1.3,-.95,.65],.1,.004,6)
    }
    mouth(p,.047,1.102,.661,true)
    hazard(p,0,-.38,1.05,.8,.1,8)
  })
  const wings=pair(body,'matriarch-wings',p=>{
    const smoke=gradient(0x2a2a28,0x77756c)
    p.orb(smoke,.388,.046,-.033,.74,.348,.08,-.286,0,0,12)
    p.orb(smoke,.672,.624,.021,1.043,.439,.08,.734,0,0,14)
    for(const [a,b] of [[[.1,0,.05],[1.1,.2,.05]],[[.1,.1,.08],[1.3,1.1,.08]],[[.4,.4,.09],[.9,1.2,.09]]])taper(p,char,a,b,.02,.02,4)
  },.864,.067,-.302)
  const bubbles=pair(body,'acid-sacs',p=>{
    p.orb(acid,0,0,0,.31,.31,.31,0,0,0,14)
    rim(p,iron,0,0,0,.3,.03,PI/2)
    rim(p,iron,0,0,0,.3,.03)
  },1.24,-.504,.927)
  for(const b of bubbles)b.material=sparkle
  return model(body,1.418,(t,h,c)=>{
    body.rotation.z=.069*sin(t*4)
    wings.forEach((m,i)=>{
      const flutter=sin(t*(17+2*h))
      m.rotation.z=sides[i]*(.261*flutter-.139+.219*c)
      m.rotation.y=sides[i]*(.277+.397*flutter)
      const b=bubbles[i],r=.15*(h-1)+c
      b.visible=r>.018
      b.scale.set(sides[i]*r,r,r)
      b.position.y=-.57+.464*c+.089*sin(t*7+i*PI)
      b.position.x=sides[i]*(1.203+.198*c)
    })
  })
}

// Overload: a riot-armoured sound-cannon mech with capacitor pods, a slit visor and sonic cannons.
function neon() {
  const shell=gradient(0x2e3034,0x6a6e74), arc=glow(1.2,.9,2.4), hot=glow(2.2,.45,1.5)
  const body=piece('voltage',p=>{
    p.orb(shell,0,0,.012,1.114,1.104,.826,0,0,0,18)
    // Angular chest armour with warning stripes.
    badge(p,[[-.9,.55],[.9,.55],[1.0,-.2],[.55,-.75],[-.55,-.75],[-1.0,-.2]],gunmetal,0,.02,.45,.14,.04,.05)
    hazard(p,0,-.5,.66,1.0,.1,10)
    p.orb(gradient(0x18191c,0x3a3c40),0,.144,.563,.916,.752,.379,0,0,0,16)
    // Power conduit over the head and capacitor pods at the sides.
    curve(p,char,[[-1.008,.37,.28],[-.882,.999,.284],[0,1.306,.318],[.882,.999,.284],[1.008,.37,.28]],.106)
    curve(p,arc,[[-1.042,.37,.295],[-.942,1.024,.289],[0,1.369,.319],[.942,1.024,.289],[1.042,.37,.295]],.03)
    for(const s of sides) {
      p.frame=transform(s*1.058,.292,.38,0,s*.33,-s*.145)
      p.box(iron,0,0,0,.402,.856,.806,.05)
      for(let i=-1;i<=1;i++)p.disk(arc,s*.21,i*.24,0,.06,.05,.06,0,PI/2,8)
      p.box(gunmetal,s*.12,0,.42,.2,.7,.06,.02)
      p.frame.identity()
      p.orb(char,.569*s,-1.049,.076,.224,.29,.229,0,0,0,10)
      p.box(gunmetal,.623*s,-1.244,.192,.614,.354,.807,.05,.11*s,.196*s)
      p.box(char,.624*s,-1.395,.192,.608,.109,.821,.02,.11*s,.196*s)
      p.box(iron,s*1.119,-.417,-.055,.659,.227,.288,.03,-s*.331)
    }
    // Slit visor across the face.
    p.box(ink,0,.311,.991,1.856,.2,.15,.03)
    for(const s of sides)p.box(hot,s*.42,.31,1.07,.55,.05,.02,.01,s*-.08)
    // Mouth grille and a charge meter.
    for(let j=-3;j<=3;j++)p.box(char,j*.096,-.25,.93,.05,.22,.05,.01)
    for(let j=-3;j<=3;j++)p.box(arc,j*.096,-.669,.778,.061,.105+.056*((j+3)%3),.061,.015)
  })
  const boxes=pair(body,'sonic-cannon',p=>{
    p.box(iron,0,0,0,.787,.948,.586,.05)
    p.box(gunmetal,0,.012,.231,.751,.863,.171,.03)
    p.box(char,0,.012,.293,.687,.795,.112,.02)
    p.disk(iron,0,-.036,.356,.296,.104,.29,PI/2,0,10)
    rim(p,arc,0,-.036,.414,.275,.025)
    p.disk(ink,0,-.036,.417,.257,.041,.239,PI/2,0,10)
    p.disk(char,0,-.036,.5,.12,.2,.08,PI/2,0,8)
    rivets(p,0,.38,.36,.55,4)
  },1.369,-.668,.333)
  const disco=mount(body,piece('speaker-stack',p=>{
    // A rotating turret of stacked speaker cabinets on a riot-armoured mount.
    p.disk(iron,0,-.32,0,.2,.2,.2,0,0,8)
    for(const [y,w] of [[-.08,.72],[.32,.58]]){
      p.box(gunmetal,0,y,0,w,.38,w*.7,.03)
      for(const a of [0,PI]){
        p.frame=transform(0,y,0,0,a)
        for(const x of [-w/4,w/4]){
          p.disk(char,x,0,w*.35+.01,.13,.03,.13,PI/2,0,12)
          p.disk(ink,x,0,w*.35+.025,.07,.03,.07,PI/2,0,10)
        }
        p.frame.identity()
      }
    }
    hazard(p,0,.53,.21,.58,.05,8)
  }),0,1.527,.379)
  const rays=mount(body,piece('arc-bolts',p=>{
    for(let i=0;i<12;i++){
      const a=i*TAU/12
      p.frame=transform(1.529*sin(a),1.529*cos(a),-.48,0,0,-a)
      // Zigzag lightning.
      p.box(i%2?arc:hot,0,0,0,.05,.26,.04,.01,.5)
      p.box(i%2?arc:hot,.06,.22,0,.05,.26,.04,.01,-.5)
      p.box(0xffffff,0,.38,0,.04,.1,.03,.01)
    }
  },sparkle))
  return model(body,1.486,(t,h,c)=>{
    body.rotation.z=.127*sin(4.73*t)
    disco.rotation.y=t*(2.12+h)
    disco.rotation.z=.226*sin(3.46*t)
    const beat=Math.pow(.5+.5*sin(t*9.46),3)
    rays.scale.setScalar(.821+.053*h+.116*beat+.167*c)
    rays.rotation.z=t*(.331+.131*h)
    boxes.forEach((m,i)=>{
      const s=sides[i], r=1+.106*beat+.191*c
      m.scale.set(s*r,r,r)
      m.position.y=-.659+.194*sin(4.73*t+i*PI)+.154*c
      m.rotation.z=s*(.137+.221*sin(t*4.73+i*PI))
      m.position.z=.334+.453*c
    })
  })
}

function model(body,height,action) {
  const group=toy(body)
  group.userData.animate=(time,phase=1,charge=0)=>{
    body.position.y=height+.053*sin(time*4)+charge*.123
    body.scale.setScalar(1+.037*charge)
    action(time,phase,charge)
  }
  group.userData.animate(0)
  return group
}

const models={queen,crab,frost,gear,manta,ember,neon,eclipse}
export function bossModel(kind) {
  return models[kind]()
}
