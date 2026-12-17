// Remote soldiers face -Z. Geometry is shared, including the team-colour
// areas marked in the vertex data. Only the articulated sections draw separately.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {grit} from './grit.js'

const pi=Math.PI, suit=new T.Color(-1,0,0)
// Battle-worn plate over olive fatigues. Team colour only marks the stripes.
const plate=0x7a8187, dark=0x42464a, steel=0x9ca3a8, olive=0x6a6e4b, leather=0x5c4835, black=0x26282a
const visorGlow=new T.Color(1.9,.82,.18), flash=new T.Color(2.4,1.35,.42), ember=new T.Color(1.4,.45,.08)
let model
function buildRunner(){
  const pieces={}, parts=[]
  const ball=(w,h,d,n=12)=>new T.SphereGeometry(1,n,Math.round(.66*n)).scale(w,h,d)
  const box=(w,h,d,r=.02)=>new RoundedBoxGeometry(w,h,d,r>.05?2:1,r)
  const tube=(r,d,n=12)=>new T.CylinderGeometry(r,r,d,n).rotateX(pi/2)
  function part(geom,paint,x=0,y=0,z=0){
    const attr=geom.attributes.position
    const colors=new Float32Array(attr.count*3)
    const tint=new T.Color()
    if(typeof paint!=='function')tint.set(paint)
    for(let i=0;i<attr.count;i++){
      if(typeof paint==='function')tint.set(paint(attr.getX(i),attr.getY(i),attr.getZ(i),i))
      tint.toArray(colors,i*3)
    }
    geom.setAttribute('color',new T.BufferAttribute(colors,3))
    if(!geom.index)geom.setIndex(Array.from({length:attr.count},(_,i)=>i))
    parts.push(geom.translate(x,y,z))
  }
  function finish(name){
    pieces[name]=mergeGeometries(parts)
    parts.length=0
  }

  // Squared combat helmet: dome, brow ridge, jaw guard and a breathing grille.
  part(ball(.235,.205,.255,16),plate,0,.07,.01)
  part(box(.5,.07,.1,.02).scale(.98,1,1),dark,0,.105,-.205)
  part(box(.31,.19,.15,.04),dark,0,-.075,-.17)
  part(box(.27,.035,.05,.012),steel,0,-.035,-.255)
  for(let i=0;i<4;i++)part(box(.16,.014,.03,.006),black,0,-.06-i*.032,-.248)
  for(const s of [-1,1]){
    part(box(.06,.2,.2,.02),plate,s*.235,-.02,-.02)
    part(tube(.045,.07).rotateY(pi/2),steel,s*.27,.0,.0)
    part(box(.035,.11,.04,.01),suit,s*.247,.07,-.12)
  }
  part(box(.06,.05,.24,.015),suit,0,.27,.0)
  part(box(.2,.1,.12,.02),dark,0,.04,.22)
  finish('helmet')
  part(box(.27,.045,.03,.01),visorGlow,0,.025,-.27)
  finish('eyes')

  // Armoured torso: plate, collar, back rig, belt and pouches.
  part(box(.4,.2,.28,.04),olive,0,.63)
  part(box(.46,.075,.31,.02),leather,0,.735)
  for(const x of [-.15,0,.15])part(box(.11,.1,.06,.02),leather,x,.72,-.17)
  part(box(.62,.46,.38,.07),plate,0,.99)
  part(box(.54,.3,.09,.035),steel,0,1.03,-.19)
  part(box(.07,.27,.02,.01),suit,.15,1.03,-.24)
  part(box(.07,.27,.02,.01),suit,-.15,1.03,-.24)
  for(let i=0;i<2;i++)part(box(.4-i*.06,.045,.05,.015),dark,0,.85-i*.055,-.19)
  part(box(.36,.13,.33,.04),dark,0,1.25)
  part(box(.5,.44,.17,.05),dark,0,1.0,.25)
  for(const s of [-1,1]){
    part(new T.CylinderGeometry(.05,.05,.3,10),steel,s*.17,1.02,.35)
    part(new T.CylinderGeometry(.03,.03,.04,8),ember,s*.17,.85,.35)
    // Heavy pauldrons with the team stripe along the rim.
    part(box(.32,.2,.38,.07).rotateZ(-s*.32),plate,s*.43,1.2,0)
    part(box(.33,.045,.39,.015).rotateZ(-s*.32),suit,s*.47,1.11,0)
  }
  finish('body')

  part(box(.2,.3,.22,.05),olive,0,-.15)
  part(box(.17,.13,.09,.03),plate,0,-.27,-.1)
  finish('leg')
  part(box(.25,.08,.4,.03),black,0,-.14,-.06)
  part(box(.24,.17,.37,.05),leather,0,-.04,-.05)
  part(box(.2,.24,.1,.03),plate,0,.07,-.13)
  part(box(.21,.04,.32,.01),dark,0,.06,-.02)
  finish('boot')

  // Off hand: armoured sleeve, bracer and glove.
  part(ball(.12,.12,.12),olive)
  part(box(.17,.24,.18,.04),olive,0,-.13)
  part(box(.19,.2,.2,.04),plate,0,-.3)
  part(ball(.1,.1,.11),black,0,-.43,-.02)
  finish('mitten')

  // Gun arm and a heavy rifle with a top rail, drum magazine and long shroud.
  part(ball(.12,.12,.13),olive)
  part(ball(.11,.11,.21).rotateX(-.29),plate,.016,-.118,-.146)
  part(ball(.1,.1,.1),black,.03,-.13,-.3)
  part(box(.13,.17,.52,.03),dark,.032,.008,-.46)
  part(box(.135,.06,.2,.015),suit,.032,.02,-.33)
  part(box(.05,.05,.38,.01),steel,.032,.115,-.48)
  part(box(.07,.08,.09,.02),black,.032,.16,-.36)
  part(new T.CylinderGeometry(.09,.09,.08,14).rotateZ(pi/2),plate,.032,-.14,-.42)
  part(box(.16,.15,.32,.03),plate,.032,.0,-.8)
  for(let i=0;i<4;i++)part(box(.17,.02,.03,.005),black,.032,.03,-.7-i*.06)
  part(tube(.035,.3),steel,.032,-.01,-1.05)
  part(tube(.048,.07),black,.032,-.01,-1.2)
  finish('blaster')
  // Muzzle flash: a hot core and four blades.
  part(ball(.07,.07,.07,8),flash)
  for(let i=0;i<4;i++)part(new T.ConeGeometry(.045,.32,4).rotateZ(pi/2+i*pi/2).translate(.16*Math.cos(i*pi/2),.16*Math.sin(i*pi/2),0),flash)
  part(new T.ConeGeometry(.06,.4,5).rotateX(-pi/2),flash,0,0,-.2)
  finish('pop')
  return pieces
}

export function createRacer(color){
  model??=buildRunner()
  const root=new T.Group(), runner=new T.Group()
  root.add(runner)
  const paint=new T.MeshPhongMaterial({vertexColors:true,specular:0x2e3033,shininess:14})
  // A screen-door fade samples the same threshold on all parts. Intersecting
  // layers disappear together even when the camera passes through the shell.
  paint.onBeforeCompile=shader=>{
    shader.uniforms.team={value:new T.Color(color)}
    shader.vertexShader='uniform vec3 team;\n'+shader.vertexShader.replace('#include <color_vertex>',
      '#include <color_vertex>\n if(vColor.r < 0.) vColor=team;')
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
      if(opacity<1.0 && fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>opacity) discard;
      #include <alphatest_fragment>
    `)
  }
  // The visor and muzzle flash glow regardless of light, with the same screen-door fade.
  const lit=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  lit.onBeforeCompile=paint.onBeforeCompile
  grit(paint)
  function limb(parent,name,cast=false,material=paint){
    const o=new T.Mesh(model[name],material)
    o.castShadow=cast
    parent.add(o)
    return o
  }
  const body=limb(runner,'body',true)
  const head=limb(body,'helmet',true), eyes=limb(head,'eyes',false,lit)
  const legs=[-1,1].map(s=>{
    const leg=limb(runner,'leg'),boot=limb(runner,'boot',true)
    return {leg,boot,s}
  })
  const left=limb(body,'mitten'),right=limb(body,'blaster'),pop=limb(right,'pop',false,lit)
  let phase=0
  root.userData.animate=({time=0,dt=0,speed=0,grounded=true,shot=0,pitch=0,aim=0,fade=1})=>{
    runner.visible=fade>0
    paint.opacity=lit.opacity=fade
    if(!runner.visible)return
    const run=grounded?speed:0, kick=shot**2
    phase+=dt*(5+10*speed)
    const stride=Math.sin(phase)*run
    body.position.set(.02*stride,.01*Math.sin(time*2.6)+.054*Math.abs(stride),0)
    body.rotation.set(-.073*run,.095*stride,.036*stride)
    head.position.set(0,1.5,0)
    head.rotation.set(.65*pitch+.035*kick+.05*run,-.07*stride,-.046*stride)
    // The visor flickers now and then.
    eyes.scale.y=Math.abs((time*.37)%4.1-2)<.04?.35:1
    for(const {leg,boot,s} of legs){
      const step=grounded ? s*stride : s*.87
      const up=grounded ? run*Math.max(0,s*Math.cos(phase)) : .68+.245*s
      const ankle=.186+.148*up+.013*Math.abs(step), height=.488+.05*Math.abs(step)
      boot.position.set(.172*s,ankle,-.286*step)
      boot.rotation.set(.17*step-.41*up,-.105*s,0)
      leg.position.set(s*.156,height,0)
      leg.rotation.set(Math.atan2(.286*step,height-ankle),0,.052*s)
      leg.scale.y=Math.hypot(.286*step,height-ankle)/.302
    }
    left.position.set(-.4,1.1,0)
    left.rotation.set(.28+.65*stride+.77*aim,0,grounded?-.17+aim*.58:-.99)
    right.position.set(.42-.13*aim,1.1+.05*aim,-.064*aim+.071*kick)
    right.rotation.set(.9*pitch+.14*kick-.072*stride+.052*run,-.087*stride,-.072)
    pop.visible=shot>.19
    pop.scale.setScalar(pop.visible ? .55+1.55*(1-shot) : 0)
    pop.position.set(.032,-.01,-1.3+.19*shot)
    pop.rotation.z=shot*7
  }
  root.userData.animate({})
  return root
}
