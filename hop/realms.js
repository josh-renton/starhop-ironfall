// The six later courses share the island shape and use different paving,
// distant silhouettes, animated skies and light sources.
import * as T from 'three'
const pi=Math.PI, tau=2*pi
const snow=0xf3fcff, gold=0xffba32, brass=0xc45a20, navy=0x26163c, cyan=0x55ffff, pink=0xff47bf
function realm(id,top,mid,base,fog,cap,edge,rock,trim,accent,sun,hemi,bounce){
  return {realm:id,top,mid,base,fog,cap,edge,earth:rock,trim,accent,sun,hemi,bounce}
}
export const realmtints=[
  realm(3,'#160d56','#1564a1','#95edff',0x8dcdfd,'#dbf6ff',0x8cdff9,['#1478b8','#2aa2de'],0x268ab8,0xffffff,0xe5ffff,0xe8faff,0x97bcff),
  realm(4,'#771b49','#fe7140','#ffe9a4',0xffb25c,'#f09a44',0xffc758,['#99412d','#6e3432'],0x653348,0xffe496,0xffecb6,0xfff8d9,0xffbf96),
  realm(5,'#251f63','#1b6290','#65e3df',0x64bace,'#f7cb7b',0xffba69,['#126590','#1685ab'],0xe14653,0xfafac4,0xd8f3ff,0xd7fcff,0x9fe7f4),
  realm(6,'#170e36','#981841','#ff6533',0xdd472e,'#625473',0xff8440,['#34233c','#512942'],0x922635,0xffdb4e,0xffedd5,0xffdee5,0xff927d),
  realm(7,'#160a48','#7723ad','#ff839b',0xbd5bcd,'#334889',0x28e9ff,['#242466','#452471'],0xd12fb9,0x8affff,0xffecff,0xe2e5ff,0xc791ff),
  realm(8,'#070623','#311573','#954ac0',0x6a44ad,'#8968cc',0xffcb48,['#342266','#572d91'],0x402471,0xffe08e,0xffefcb,0xeadeff,0xb58afa)
]
function tint(g){
  const p=g.attributes.position, cols=[]
  for(let i=0;i<p.count;i++){
    const b=.875+.235*p.getY(i)
    cols.push(b,b,b)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
  return g
}
const cube=tint(new T.BoxGeometry()), cone=tint(new T.ConeGeometry(1,1,8))
const shaft=tint(new T.CylinderGeometry(1,1,1,8)), taper=tint(new T.CylinderGeometry(.45,1,1,8))
const rock=tint(new T.DodecahedronGeometry(1)), shard=tint(new T.OctahedronGeometry(1))
const ring=tint(new T.TorusGeometry(1,.126,6,28))
const css=c=>'#'+c.toString(16).padStart(6,'0')
const line=(b,c,x,y,z,w,h,d,rz=0,ry=0,rx=0)=>b.put(cube,c,x,y,z,w,h,d,rz,ry,rx)
export function deck(c,t,r,trail){
  const id=t.realm
  c.fillStyle=t.cap;c.fillRect(0,0,768,768)
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const u=x*96,v=y*96
    if((x+y)%2){c.fillStyle='#fffbee16';c.fillRect(u,v,96,96)}
    if(id===4||id===6||id===7||id===8){
      c.strokeStyle=id===7?'#3ec4ed75':'#2d1b4b41';c.lineWidth=3;c.strokeRect(u+1,v+1,94,94)
      for(let j=0;j<2;j++){
        c.fillStyle=j?'#fff8e568':'#53274c47'
        c.fillRect(u+7,v+9-j*2,6,6)
      }
      if(id===8){
        c.strokeStyle='#eabbfa4b';c.beginPath()
        for(const [i,j] of [[48,0],[96,48],[48,96],[0,48],[48,0]])c.lineTo(u+i,v+j)
        c.stroke()
      }
    }
  }
  for(let j=0;j<(id===3||id===5?790:124);j++){
    const x=r()*768,y=r()*768
    c.fillStyle=j%2?'#2b66842d':'#fffccb6a'
    c.beginPath();c.ellipse(x,y,2+r()*6,2,r()*.84,0,tau);c.fill()
    if(id===3&&j%8===0){c.fillStyle='white';c.fillRect(x-7,y-1,14,2);c.fillRect(x-1,y-7,2,14)}
  }
  if(trail){
    for(const s of [-1,1]){
      c.fillStyle=css(t.trim)+'a6';c.fillRect(378+s*147,0,14,768)
      c.fillStyle=css(t.accent);c.fillRect(382+s*138,0,5,768)
    }
    for(let y=48;y<768;y+=128){
      c.strokeStyle=css(t.realm===3?t.trim:t.accent)+'83'
      c.lineWidth=16;c.lineJoin='round';c.beginPath()
      c.moveTo(322,y+24);c.lineTo(384,y-13);c.lineTo(446,y+24);c.stroke()
    }
  }
  return c
}
function fir(b,x,y,z,s){
  b.rod(0x704045,x,y+.35*s,z,.119*s,.78*s)
  for(let i=0;i<3;i++){
    const a=.85-i*.137
    b.put(cone,[0x086975,0x0a9896,0x2ab39a][i],x,y+(.98+i*.48)*s,z,a*s,1.36*s,a*s)
    b.put(cone,snow,x,y+(1.162+i*.48)*s,z,a*.854*s,1.16*s,a*.854*s)
  }
}
function coral(b,x,y,z,s,c){
  const branch=(u,v,U,V,r)=>{
    b.join(c,x+s*u,y+s*v,z,x+s*U,y+s*V,z,s*r)
    b.bud(c,x+s*U,y+s*V,z,s*r,s*r,s*r)
  }
  branch(0,0,0,2.1,.22)
  for(const sign of [-1,1]){
    const a=sign===1?.95:.63
    branch(0,a,sign*.71,a+.33,.156)
    branch(sign*.71,a+.33,sign*.72,a+.95,.156)
    branch(sign*.71,a+.49,sign*1.09,a+.76,.102)
    branch(sign*1.09,a+.76,sign*1.15,a+1.06,.102)
    branch(0,1.59,sign*.348,1.91,.122)
    branch(sign*.348,1.91,sign*.33,2.32,.122)
  }
}
function finial(b,x,y,z,s,t){
  if(t.realm===3)return fir(b,x,y,z,s)
  if(t.realm===5)return coral(b,x,y,z,s*.69,0xff535b)
  if(t.realm===7){
    b.box(navy,x,y+.644*s,z,.38*s,1.34*s,.39*s)
    for(let i=0;i<3;i++)
      b.box(i===1?pink:cyan,x,y+(.113+.486*i)*s,z,.397*s,.183*s,.403*s)
    b.put(shard,pink,x,y+1.743*s,z,.314*s,.545*s,.324*s)
    return
  }
  if(t.realm===6){
    for(let i=-1;i<=1;i++){
      const h=s*(2.48-.97*i*i)
      b.put(shard,i===0?0xff6c25:0xbc2f38,x+i*.46*s,y+h*.32,z,.33*s,h*.65,.27*s,-.25*i)
    }
    return
  }
  const metal=t.realm===4?brass:navy
  b.rod(metal,x,y+1.02*s,z,.16*s,2.1*s)
  for(const h of [.23,1.91,2.72])b.rod(t.trim,x,y+h*s,z,.32*s,.187*s)
  b.rod(t.accent,x,y+2.32*s,z,.26*s,.73*s)
  b.put(cone,gold,x,y+2.98*s,z,.394*s,.58*s,.397*s)
}
export function decorate(b,p,t,r){
  const X=p.w/2,Z=p.l/2
  if(p.start||p.check||p.end){
    for(const s of [-1,1]){
      const x=s*(X-.32)
      for(let j=0;j<3;j++){
        const z=-Z+.45+j*1.65
        b.rod(t.trim,x,.395,z,.115,.79)
        b.bud(t.accent,x,.808,z,.15,.15,.15)
      }
      for(const y of [.26,.59])line(b,t.trim,x,y,-Z+2.1,.106,.107,3.32)
      const scale=t.realm===3||t.realm===6?1:.74
      finial(b,s*(X-.58),0,-Z+.53,(s===1?1.12:.67)*scale,t)
    }
  }
  if(!p.extra&&!p.move&&!p.lift&&!p.slide){
    const n=p.start?12:3
    for(let j=0;j<n;j++){
      const x=(j%2?-1:1)*(X-.28-r()*.38),z=(r()-.5)*(p.l-.61)
      const h=.11+r()*.16
      if(t.realm===4||t.realm===7||t.realm===8){
        b.put(shaft,t.trim,x,.018,z,.09,.066,.09)
        b.put(shaft,t.accent,x,.054,z,.052,.031,.052)
      }else for(let k=-1;k<=1;k++)b.put(shard,k?t.edge:t.accent,x+.103*k,h*.38,z,.082,h,.075,-k*.443)
    }
  }
  for(const s of [-1,1]){
    if(t.realm===3)for(let j=1;j<Math.floor(p.w);j++)
      b.put(cone,0x94edff,j-X,-.718,s*(Z-.082),.169,.54+r()*.47,.135,pi)
    else if(t.realm!==5)line(b,t.trim,0,-.715,s*(Z-.069),p.w-.385,.138,.054)
  }
}

// Render far water, molten rock and the light grid in the sky pass. Positions
// come from world-space ray intersections, so these surfaces stay put on turns.
const horizonVertex=`
varying vec3 ray;
void main(){
  ray=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const horizonFragment=`
varying vec3 ray;
uniform vec3 dusk, sky, high;
uniform float time;
float seed(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(seed(i),seed(i+vec2(1.,0.)),f.x),mix(seed(i+vec2(0.,1.)),seed(i+1.),f.x),f.y);
}
float disc(float r,float a){return 1.-smoothstep(a-.0015,a+.0015,r);}
void main(){
  vec3 d=normalize(ray);
  vec3 col=mix(dusk,sky,smoothstep(-.081,.27,d.y));
  col=mix(col,high,smoothstep(.17,.68,d.y));
  #if WORLD==3 || WORLD==7 || WORLD==8
    vec3 dots=d*87.;
    float key=seed(floor(dots.xy)+floor(dots.z)*.37);
    vec3 f=fract(dots)-.5+.51*(fract(vec3(7.,29.,43.)*key)-.5);
    col+=vec3(.86,.95,1.)*step(.525,key)*(1.-smoothstep(.031,.211,length(f)))*smoothstep(.035,.24,d.y)*(1.+.4*sin(80.*key+time*1.8));
  #endif
  #if WORLD==3
    for(int j=0;j<2;j++){
      float u=d.x*3.1+d.z*2.3+float(j)*1.2;
      float v=d.y-.26-.074*sin(u*1.67+time*.236)-.055*cos(u*2.4-time*.18)-float(j)*.126;
      float a=smoothstep(-.018,.018,v)*exp(-max(0.,v)*8.);
      col+=a*(.61+.14*sin(93.*u+time)+.19*sin(53.*u))*mix(vec3(.0,.8,.42),vec3(.33,.21,.91),.5+.49*sin(u+time*.34));
    }
    float r=length(d-normalize(vec3(-.115,.285,-1.)));
    col+=vec3(.51,.87,1.)*.39*exp(-r*8.);
    col=mix(col,vec3(.81,.98,1.),disc(r,.061));
  #elif WORLD==4
    float r=length(d-normalize(vec3(.065,.256,-1.)));
    col+=vec3(1.,.69,.17)*(.85*exp(-r*6.)+disc(r,.123));
  #elif WORLD==5
    vec2 p=d.xz*4.3/(.25+max(0.,d.y));
    float cloud=noise(p+.042*time)*.67+.33*noise(p*2.1+.025*time);
    col=mix(col,vec3(.032,.048,.151),smoothstep(.26,.43,cloud)*smoothstep(.07,.26,d.y)*.64);
    col+=vec3(.06,.14,.25)*pow(max(0.,cos(time*.81)),80.)*smoothstep(.37,.54,cloud);
  #elif WORLD==6
    float r=length(d-normalize(vec3(.198,.262,-1.)));
    col=mix(col,high,.73*smoothstep(.22,.56,d.y));
    col+=vec3(1.,.19,.034)*(.83*exp(-r*4.)+disc(r,.075));
    col+=vec3(.29,.021,.019)*noise(d.xz*5./(.2+max(0.,d.y))+time*.048)*smoothstep(.1,.25,d.y);
  #elif WORLD==7
    float r=length(d-normalize(vec3(.047,.236,-1.)));
    col+=vec3(.89,.026,.17)*exp(-r*3.8);
    float stripe=1.-smoothstep(.19,.235,d.y);
    float gap=stripe*(1.-smoothstep(-.039,.039,fract(d.y*49.)-stripe*clamp(.74-3.2*d.y,.04,.45)));
    col=mix(col,mix(vec3(1.,.015,.34),vec3(1.,.881,.091),smoothstep(.043,.36,d.y)),disc(r,.167)*(1.-gap));
  #elif WORLD==8
    float p=d.y-.244-d.x*.32+.079*sin(d.z*5.8+d.x*3.);
    float cloud=noise(d.xy*8.+d.z*7.)*.7+.3*noise(d.xy*32.);
    col+=vec3(.34,.064,.49)*smoothstep(.18,.84,cloud)*exp(-abs(p)*8.);
    float r=length(d-normalize(vec3(.106,.261,-1.)));
    col+=vec3(.77,.34,.66)*exp(-abs(r-.131)*16.);
    col=mix(col,vec3(1.,.91,.49),disc(r,.136));
    col=mix(col,vec3(.012,.005,.059),disc(r,.124));
  #endif
  if(d.y<-.022){
    vec2 p=cameraPosition.xz+d.xz*(-9.-cameraPosition.y)/d.y;
    float t=smoothstep(.022,.294,-d.y);
    #if WORLD==3 || WORLD==5
      float wave=sin(p.x*.64+p.y*.19+time)*.61+sin(p.y*.87-time*.7)*.36;
      float crest=sin(4.*p.y+wave*3.2+time);
      vec3 sea=mix(vec3(.014,.153,.332),vec3(.008,.659,.709),.49+.35*wave+.095*crest);
      sea+=vec3(.49,.88,.74)*smoothstep(.72,1.,crest)*smoothstep(.42,.57,wave)*smoothstep(.19,.47,-d.y);
      #if WORLD==3
        sea*=vec3(.83,.52,.88);
      #endif
      col=mix(col,sea,t);
    #elif WORLD==4 || WORLD==8
      vec2 uv=p*.057+vec2(time*.034,0.);
      float billows=noise(uv)+.39*noise(uv*2.27);
      #if WORLD==4
        col=mix(col,mix(vec3(.88,.22,.085),vec3(1.,.79,.43),smoothstep(.3,.85,billows)),t);
      #else
        col=mix(col,mix(vec3(.045,.008,.175),vec3(.57,.124,.828),smoothstep(.26,1.32,billows)),t);
      #endif
    #elif WORLD==6
      float lava=noise(.244*p+vec2(.093*time,0.))+.23*noise(.78*p-.119*time);
      vec3 fire=mix(vec3(1.,.119,.003),vec3(1.,.678,.09),smoothstep(.1,.66,lava));
      col=mix(col,mix(fire,vec3(.211,.012,.023),smoothstep(.72,.8,lava)),t);
    #elif WORLD==7
      vec2 lines=abs(fract(p*.182+.5)-.5);
      float grid=1.-smoothstep(.004,.019+.02*(1.-t),min(lines.x,lines.y));
      col=mix(col,mix(vec3(.019,.004,.077),vec3(.93,.04,.71),grid),t);
    #endif
  }
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`

function makeSky(scene,t){
  const sky=new T.Mesh(new T.SphereGeometry(200,36,22),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,defines:{WORLD:t.realm},vertexShader:horizonVertex,fragmentShader:horizonFragment,
    uniforms:{dusk:{value:new T.Color(t.base)},sky:{value:new T.Color(t.mid)},high:{value:new T.Color(t.top)},time:{value:0}}
  }))
  sky.renderOrder=-2;scene.add(sky)
  return sky
}

function ice(b,x,y,z,s){
  b.put(cone,0x3987b9,x,y-.4*s,z,s*.48,s,s*.45)
  b.put(cone,0xbce7fc,x,y-.041*s,z,s*.204,.407*s,s*.197)
  for(const sign of [-1,1])b.put(shard,sign===1?0x67bddc:0x2a73a8,x+sign*.21*s,y-.52*s,z+.14*s,s*.14,s*.51,s*.113,sign*-.24)
}
function fjord(b,x,y,z){
  b.put(taper,0x298bba,x,y-8,z,5.3,15,4.9)
  b.put(shaft,0x76d0ed,x,y-1.42,z,4.23,2.48,4.29)
  b.put(shaft,snow,x,y-.24,z,4.39,.776,4.45)
  for(const [dx,dz,k] of [[-1,.09,2.35],[1,2,1.55],[2.2,-.86,1.9],[-2.67,1.39,1.21]])
    fir(b,x+dx,y,z+dz,k)
  for(let i=-2;i<=2;i++)
    b.put(cone,0xbbf6ff,x+i*1.2,y-1.32,z+4.26-.2*i*i,.49,3.28-.39*i*i,.465,pi)
}

function cog(scene,Batch,motions,x,y,z,s,spin){
  const axle=new T.Group(),b=new Batch()
  axle.position.set(x,y,z);axle.scale.setScalar(s);scene.add(axle)
  b.put(ring,gold,0,0,0,1,1,1.45)
  b.put(ring,brass,0,0,-.084,1.082,1.082,1.51)
  for(let i=0;i<12;i++){
    const a=i*pi/6,dx=Math.cos(a),dy=Math.sin(a)
    line(b,gold,dx*1.18,dy*1.18,-.056,.36,.28,.22,a)
    if(i%2)line(b,brass,dx*.578,dy*.578,0,.67,.12,.127,a)
  }
  b.rod(gold,0,0,0,.347,.33,0,pi/2)
  b.rod(navy,0,0,.2,.182,.093,0,pi/2)
  b.flush(axle,false)
  motions.push(time=>axle.rotation.z=spin*time)
}
function clockwork(b,lit,x,y,z){
  line(b,0x693343,x,y-18.41,z,8.1,10.74,7.4)
  line(b,brass,x,y-12.88,z,8.34,.35,7.84)
  line(b,0x8d4034,x,y-6,z,5,21,4.8)
  for(const s of [-1,1])line(b,brass,x+s*2.49,y-6,z,1.06,22,5.5)
  for(const h of [-6.2,-2.1,.67,6.32])line(b,gold,x,y+h,z,6.47,.38,6)
  for(let i=-1;i<=1;i++)for(const h of [-10.5,-7.88,-4.1,-.77]){
    line(lit,0xffdb79,x+i*1.34,y+h,z+2.443,.64,1.7,.18)
    line(lit,0xffdb79,x-Math.sign(x)*3.04,y+h,z+i*1.43,.16,1.7,.69)
  }
  line(b,navy,x,y+3.5,z,5.98,5.43,5.87)
  b.rod(gold,x,y+3.5,z+3,2.55,.52,0,pi/2)
  lit.rod(0xffebb0,x,y+3.5,z+3.3,2.24,.167,0,pi/2)
  for(let k=0;k<12;k++){
    const a=k*pi/6
    line(b,navy,x+1.92*Math.cos(a),y+3.5+1.92*Math.sin(a),z+3.46,.37,.144,.19,a)
  }
  b.join(navy,x,y+3.5,z+3.49,x+1.18,y+4.2,z+3.49,.119)
  b.join(navy,x,y+3.5,z+3.49,x-.24,y+5.31,z+3.49,.089)
  b.rod(brass,x,y+3.5,z+3.54,.221,.261,0,pi/2)
  b.put(cone,0x85324a,x,y+8.95,z,4.38,5.2,4.38,0,.392)
  b.bud(gold,x,y+11.77,z,.52,.52,.52)
}
function stack(b,x,y,z,r){
  const width=3+2.4*r()
  line(b,0x85404c,x,y-24,z,2*width,23,2*width)
  line(b,brass,x,y-12.45,z,2.2*width,.54,2.2*width)
  for(const h of [-11.8,-10.5,-9,-7.85])b.rod(0x803441,x,y+h,z,1.94,.54)
  b.put(taper,0x9d3237,x,y-11,z,1.9,22,1.9)
  for(const dy of [-6,-4,-2,0])b.rod(dy===0?0x4c3145:0xf68a37,x,y+dy,z,1.13-dy*.052,.71)
  for(let j=0;j<4;j++){
    const s=1+j*.445
    b.bud(0xf9d298,x+j*1.26+r(),y+j*1.79+1.07,z,s,s*.91,s)
  }
}

function sail(r){
  const p=new T.BufferGeometry()
  p.setAttribute('position',new T.Float32BufferAttribute([0,0,0,r,0,0,0,1,0,0,1,0,r,0,0,0,0,0],3))
  p.computeVertexNormals()
  return tint(p)
}
const port=sail(-1),starboard=sail(1)
function ship(b,x,y,z,s,c){
  b.put(taper,0x932e35,x,y,z,5.19*s,2.53*s,2.28*s,pi)
  b.put(shaft,0xffd981,x,y+1.22*s,z,5.22*s,.37*s,2.36*s)
  for(let j=-2;j<=2;j++)
    b.rod(0xffc85c,x+j*1.23*s,y+.36*s,z+(1.9-.108*j*j)*s,.28*s,.57*s,0,pi/2)
  b.rod(0x70402b,x,y+8.31*s,z,.18*s,14.8*s)
  for(const k of [-1,1]){
    const a=k<0?port:starboard, w=k<0?5.24:4.77, h=k<0?10.81:9.32
    b.put(a,k<0?snow:c,x+k*.28*s,y+3*s,z,w*s,h*s,1)
    b.put(a,k<0?c:snow,x+k*.287*s,y+3.49*s,z+.06,w*.778*s,h*.781*s,1)
    b.put(a,k<0?snow:c,x+k*.29*s,y+4.53*s,z+.12,w*.578*s,h*.578*s,1)
  }
  b.put(starboard,c,x,y+14.39*s,z,3.28*s,1.45*s,1)
  b.bud(gold,x,y+15.94*s,z,.31*s,.31*s,.31*s)
  for(let i=-5;i<=5;i++)b.bud(0xa2fcff,x+i*.985*s,y-1.07*s,z+1.7*s,.92*s,.41*s,1.03*s)
}

function volcano(b,lit,x,y,z,r){
  b.put(taper,0x3d1739,x,y-9,z,6.15,18,5.8)
  b.rod(0x812333,x,y-.92,z,3.26,1.89)
  lit.rod(0xff7114,x,y+.018,z,3.34,.63)
  lit.rod(0xffdf52,x,y+.34,z,2.88,.28)
  for(let i=0;i<14;i++){
    const a=i*tau/14,h=1.33+r()*4.26
    lit.put(cone,i%2?0xff4913:0xffac22,x+Math.sin(a)*3.16,y+.016-h/2,z+Math.cos(a)*3.16,.61,h,.343,pi,a,-.175)
  }
  for(let j=0;j<12;j++){
    const a=r()*tau,D=1+r()*2.48
    lit.put(shard,j%2?0xffac35:0xff5323,x+Math.cos(a)*D,y+1.06+r()*4.19,z+Math.sin(a)*D,.214,.566,.278,r()*.71)
  }
  for(let j=0;j<5;j++)b.bud(0x53203e,x+j*.94,y+2.34+j*1.88,z-2,1.81+j*.38,1.74+j*.19,2.47)
}

function skyline(b,lit,x,y,z,r,near){
  const w=3+r()*3.05,h=y+12, tint=r()>.52?cyan:pink
  line(b,0x231948,x,y-h/2,z,w,h,w)
  for(const s of [-1,1])line(lit,tint,x+s*(.5*w-.04),y-h/2,z+w*.5,.094,h,.091)
  line(lit,tint,x,y,z,w+.06,.12,w+.08)
  for(let j=0;j<18;j++){
    const a=y-1-j
    if(a<-10)break
    const c=j%5===0?0xffc52f:tint
    if(r()>.29)line(lit,c,x,a,z+w*.508,w*.68,.128,.041)
    line(lit,c,x-Math.sign(x)*w*.509,a,z,.044,.127,w*(.36+.4*r()))
  }
  if(r()>.42){
    line(b,0x551498,x,y+.77,z,w*.58,1.6,w*.58)
    line(lit,tint,x,y+2.5,z,.116,4.48,.117)
    lit.bud(snow,x,y+4.76,z,.174,.174,.174)
  }
  if(!near)return
  line(b,navy,x,y-3.65,z+3.53,6.316,3.965,.48)
  for(const s of [-1,1]){
    line(lit,tint,x,y-3.65+s*1.9,z+3.8,6.28,.129,.109)
    line(lit,tint,x+s*3.064,y-3.65,z+3.8,.121,3.8,.122)
    for(let j=-1;j<=1;j++)line(lit,tint,x+j*1.61,y-3.65+s*.523,z+3.83,1.67,.418,.127,s*.774*Math.sign(x))
  }
}
function citadel(b,lit,x,y,z,k){
  b.put(cone,0x3c236d,x,y-4,z,5.09,8.63,5.09,pi)
  b.rod(gold,x,y,z,5.16,.32)
  b.rod(0x6a3e9b,x,y+.49,z,5.15,.69)
  for(let i=-1;i<2;i++){
    const u=x+i*2.93,h=i?4.56:8.329+k*1.5,w=i?1.26:1.9
    b.rod(0xa88ddc,u,y+h*.5,z,w,h)
    for(const v of [-1,1]){
      line(lit,0xffe575,u+w*v*.312,y+h-1.44,z+w*.96,.267,1.34,.116)
      line(b,0x613895,u+w*v*.713,y+h*.5,z+w*.707,.17,h,.163)
    }
    b.rod(gold,u,y+h,z,w*1.22,.446)
    b.put(cone,0x4c208f,u,y+h+w*1.71,z,1.37*w,3.46*w,1.34*w)
    lit.put(shard,0xffdb69,u,y+h+w*3.6,z,.294,.814,.298)
  }
  for(let j=-3;j<=3;j++)line(b,0xd7bfff,x+j*1.18,y+1.03,z+4.42-j*j*.147,.749,1.23,.75)
  lit.put(shard,0xb367ff,x,y-8.125,z,.724,1.86,.728)
}

function drifters(scene,t,r){
  const snowing=t.realm===3, ash=t.realm===6, rain=t.realm===5
  if(!snowing&&!ash&&!rain)return ()=>{}
  const data=[]
  for(let i=0;i<(rain?745:436);i++)data.push(r(),r(),r())
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(data,3))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time:{value:0},rate:{value:rain?-.43:snowing?-.043:.118},
      tone:{value:new T.Color(ash?0xff9631:rain?0x98ebff:snow)},rain:{value:rain?1:0}},
    vertexShader:`
      uniform float time,rate,rain;varying float fade;
      void main(){
        vec3 p=position*vec3(44.,24.,44.);
        p.x+=1.4*sin(time*.53+p.y);
        p.y+=24.*time*rate;
        p=mod(p-cameraPosition+vec3(22.,12.,22.),vec3(44.,24.,44.))-vec3(22.,12.,22.);
        vec4 v=viewMatrix*vec4(cameraPosition+p,1.);
        fade=smoothstep(2.,6.,-v.z)*(1.-smoothstep(15.,21.,-v.z));
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((31.+71.*rain)/max(1.,-v.z),1.,14.);
      }`,
    fragmentShader:`
      uniform vec3 tone;uniform float rain;varying float fade;
      void main(){
        vec2 p=gl_PointCoord-.5;p.x=(p.x+p.y*.2*rain)*(1.+6.*rain);
        gl_FragColor=vec4(tone,fade*(.8-rain*.35)*(1.-smoothstep(.2,.5,length(p))));
        #include <colorspace_fragment>
      }`
  })
  const points=new T.Points(g,mat)
  points.frustumCulled=false;scene.add(points)
  return time=>mat.uniforms.time.value=time
}

export function realmBackdrop(scene,t,Batch,rng,seed=0,margin=0){
  const id=t.realm,r=rng(id*17435+seed%100003),sky=makeSky(scene,t),weather=drifters(scene,t,r)
  const lamp=new T.DirectionalLight(t.sun,2.6)
  lamp.castShadow=true
  Object.assign(lamp.shadow.camera,{left:-18,right:18,bottom:-18,top:18,near:.5,far:87})
  lamp.shadow.mapSize.set(2048,2048);lamp.shadow.bias=-.00021;lamp.shadow.normalBias=.025
  scene.add(lamp,lamp.target,new T.HemisphereLight(t.hemi,t.bounce,1.55))
  scene.fog=new T.FogExp2(t.fog,id===8?.015:.017)
  const litMat=new T.MeshBasicMaterial({vertexColors:true})
  const motions=[],sectors=[]
  const climb=[0,0,0,.036,.097,.031,.05,.039,.061][id]
  // Chunk distant scenery along the route. The tightest landmark sits beyond
  // x=15 on each bank, outside moving side routes and secret platforms.
  for(let k=-1;k<=5;k++){
    const group=new T.Group(),b=new Batch(),lit=new Batch()
    scene.add(group)
    sectors.push([group,-k*60-30])
    for(const s of [-1,1]){
      for(let j=0;j<5;j++){
        const z=-60*k-j*12-r()*6,x=s*(31+margin+r()*14),y=-z*climb
        if(id===3)ice(b,x,y+5+r()*11,z,19+r()*11)
        if(id===4)stack(b,x,y+3+r()*12,z,r)
        if(id===5){
          b.put(rock,0x255879,x,-5,z,6.4,6.75,5.4)
          coral(b,x,-1,z,2.75+r()*2.7,[0xff495e,0xfb9674,0xff64b4][j%3])
        }
        if(id===6){
          const h=y+15+r()*12
          b.put(taper,0x451b42,x,-11+h*.5,z,4.65,h,4.58,s*.17)
          b.put(shard,0x85304a,x-1.9*s,-12+h,z,2.77,4.51,2.54,s*.14)
        }
        if(id===7)skyline(b,lit,x,y+6+r()*19,z,r,false)
        if(id===8){
          b.put(shard,0x452481,x,y+1+r()*10,z,4,7.56+r()*5,4,s*.17)
          lit.put(ring,0xe8b95d,x,y+7,z,4.57,4.57,1.09,.3,s*.24,1.43)
        }
      }
      for(let j=0;j<2;j++){
        const z=-60*k-33-j*30-(s<0?4:0),x=s*(23.21+margin+r()),y=-z*climb
        const alt=(j===0)===(s===1)
        if(id===3){
          fjord(b,x,alt?y+1:y-1,z)
          ice(b,s*(27+margin),y+4+r()*6,z-5,17)
        }
        if(id===4){
          if(alt)clockwork(b,lit,x,y-1,z-4.51)
          else {
            stack(b,x+s*3.1,y+7,z-6,r)
            line(b,0x803441,x,y-7,z-1,1.75,23,1.88)
            line(b,brass,x,y-9,z-1,4.23,.512,2.69)
            line(b,0x763242,x,y-18,z-1,3.88,18,2.73)
          }
          cog(group,Batch,motions,x+(alt?s*3.22:0),y+(alt?-.655:3.47),z+(alt?-1.11:3.4),alt?1.79:3.68,s*.44)
        }
        if(id===5){
          if(alt)ship(b,x,-7.69,z,1.089+r()*.22,0xff4566)
          else{
            b.put(rock,0x2c5a81,x,-5.71,z,5.56,5.58,5.65)
            coral(b,x,-1,z,3.88,0xf84461)
            coral(b,x-3*s,-2.74,z+1.9,2.63,0xffb232)
          }
        }
        if(id===6)volcano(b,lit,x,y+(alt?6.13:2.51),z,r)
        if(id===7)skyline(b,lit,x,y+(alt?7.78:11.42),z,r,alt)
        if(id===8)citadel(b,lit,x,y+(alt?-2.35:-5.45),z,j)
      }
    }
    b.flush(group,false)
    lit.flush(group,false,litMat)
  }
  return (cam,time)=>{
    sky.position.copy(cam.position)
    sky.material.uniforms.time.value=time
    weather(time)
    for(const [group,z] of sectors)group.visible=Math.abs(cam.position.z-z)<149
    for(const move of motions)move(time)
    lamp.target.position.copy(cam.position)
    lamp.target.position.y-=1;lamp.target.position.z-=7
    const p=lamp.target.position
    lamp.position.set(p.x-17,p.y+30,p.z+12)
  }
}
