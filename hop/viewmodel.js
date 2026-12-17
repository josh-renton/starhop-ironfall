// First person weapon in a separate layer so the glove never clips through the level.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WEAPONS } from './arsenal.js';

const pi = Math.PI;
// Orange marks the housing and sleeve; the shader repaints them as gunmetal and fatigues.
const ink = 0x1b1d1f, plum = 0x34383b, steel = 0x5a6065, orange = 0xff3719;
const gold = 0x7d6638, yellow = 0x9a8240, ivory = 0x5f5b50, white = 0x2f2924;

// Soft studio lights, tinted bounce and two narrow reflections in the plastic.
const vertexShader = `
  varying vec3 N, V, C, P;
  uniform vec3 accent;
  uniform bool toy;
  void main() {
    vec4 view = modelViewMatrix * vec4(position,1.);
    V = -view.xyz;
    N = normalMatrix * normal;
    P = position;
    // The housing is gunmetal with a hint of the equipped weapon's colour. The sleeve is olive.
    bool marked = color.r>.9 && color.g<.25 && color.b<.12;
    bool housing = toy && marked && position.y>-.7;
    vec3 worn = mix(vec3(dot(color,vec3(.3,.59,.11))),color,.5);
    C = housing ? mix(vec3(.2,.21,.22),accent,.2) : marked ? vec3(.27,.28,.19) : (color.g>1.||color.r>1.) ? color : worn;
    gl_Position = projectionMatrix * view;
  }
`;
const fragmentShader = `
  varying vec3 N, V, C, P;
  uniform float pulse, depleted;
  uniform bool toy;
  void main(){
    vec3 n = normalize(N);
    vec3 v = normalize(V);
    vec3 r = reflect(-v,n);
    float fresnel = 1.-clamp(dot(n,v),0.,1.);
    float light = dot(n,vec3(-.48,.8,.36))*.5+.5;
    vec3 base = mix(vec3(.05,.055,.06),vec3(1.2,1.13,1.02),light*light);
    base += vec3(.08,.05,.03)*max(.0,-n.y);
    vec3 c = C*base;
    float cap = smoothstep(.83,.96,P.z) * (1.-smoothstep(.23,.4,length(P.xy)));
    c += C*vec3(.61,.57,.25)*cap;
    c += max(vec3(0.),C-1.)*.75;
    // Scuffed metal: grime blotches and tight, broken highlights.
    vec3 q = P*7.3;
    float grime = fract(sin(dot(floor(q),vec3(12.9,78.2,37.7)))*43758.5);
    grime = mix(grime, fract(sin(dot(floor(q*2.7),vec3(39.3,11.1,83.9)))*24634.6), .45);
    c *= mix(.62,1.,grime);
    float shine = max(0., dot(r,vec3(-.65,.76,.025)));
    c += vec3(1.,.93,.8)*(.06*pow(shine,8.)+.5*pow(shine,90.))*mix(.35,1.,grime);
    c += vec3(.35,.4,.45)*.4*pow(max(0., dot(r,vec3(.8,.12,-.588))),24.);
    c += vec3(.3,.18,.08)*.5*pow(fresnel,3.)*smoothstep(-.45,.23,n.y);
    // Contact shadows under the toy and inside the cuff.
    if (toy && P.y<-.28 && P.z>-.51 && C.b>.78) {
      float grip = 1.-smoothstep(.5,.84,length(P.xy));
      grip *= 1.-smoothstep(.5,.83,P.z);
      c *= 1.-grip*vec3(.70,.76,.58);
      c *= 1.-.43*exp(-23.*abs(P.z-.38))*(1.-smoothstep(-.86,-.70,P.y));
    }
    if(toy && P.y>.37 && P.z<.60) {
      vec2 delta = abs(vec2(P.x+.134,P.z-.213))-vec2(.106,.217);
      c *= 1.-.43*(1.-smoothstep(.047,.115,length(max(delta,vec2(0.)))))*(1.-smoothstep(.57,.59,P.y));
      if (C.g>1.) c *= 1.-.86*step(.82-P.z*2.,max(pulse,depleted));
    }
    if (!toy) {
      if (C.r>.87 && C.b>.7) c *= 1.-.41*(1.-smoothstep(.32,.53,length(P)))*smoothstep(.2,.8,depleted);
      if (P.z>.31 && C.r>.88 && C.b<.2) c += C*.36;
    }
    c += vec3(.7,.35,.05)*pulse*max(0.,-n.z);
    gl_FragColor = vec4(c,1.);
    #include <colorspace_fragment>
  }
`;
const glassShader = `
  varying vec3 N, V, C, P;
  uniform float pulse;
  void main(){
    vec3 n = normalize(N);
    vec3 v = normalize(V);
    float f = 1.-clamp(dot(n,v),0.,1.);
    vec3 col = mix(vec3(.04,.04,.035),vec3(.16,.12,.06),P.y+.5);
    col += vec3(.35,.3,.22) * pow(f,3.);
    float glint = length(vec2(P.y-.291,(P.z+.955)*.225));
    float gleam = 1.-smoothstep(.043,.053,glint);
    gleam += 1.-smoothstep(.016,.039,length(vec2(P.y-.28,P.z+.63)));
    gleam *= smoothstep(0.,.2,-P.x);
    gleam += .22*exp(-19.*abs(P.y+.14));
    col += .45*gleam + pulse*vec3(.9,.55,.15);
    gl_FragColor = vec4(col, .3+.6*f+.5*gleam);
    #include <colorspace_fragment>
  }
`;
const energyShader = `
  varying vec3 N, V, C, P;
  uniform float pulse, depleted;
  void main(){
    vec3 n = normalize(N);
    float glow = max(0.,dot(n,normalize(V)));
    float line = abs(P.y-.026);
    vec3 col = mix(vec3(.2,.04,.0),vec3(1.,.5,.08),glow*.89+P.y+.15);
    col += vec3(1.,.62,.2)*exp(-18.*line) + pulse*vec3(1.,.8,.5);
    col *= 1.-.72*depleted;
    gl_FragColor = vec4(col,1.);
    #include <colorspace_fragment>
  }
`;

function lathe(profile,segments=40) {
  const points = profile.map(([r,z]) => new T.Vector2(r,z));
  return new T.LatheGeometry(points,segments).rotateX(pi/2);
}

export function createViewmodel() {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(55,16/9,.1,15);
  const rig = new T.Group();
  scene.add(rig);
  const pulse = {value:0}, depleted = {value:0}, accent = {value:new T.Color(orange)};
  const enamel = toy => new T.ShaderMaterial({vertexColors:true,uniforms:{pulse,depleted,accent,toy:{value:toy}},vertexShader,fragmentShader});
  const plastic = enamel(true), accents = enamel(false);
  const parts = [];
  function tint(geometry,hex) {
    const c = new T.Color(hex), colors = new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3) c.toArray(colors,i);
    geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    return geometry;
  }
  function part(g,hex,x=0,y=0,z=0) {
    const mesh = g.index ? g.toNonIndexed() : g;
    parts.push(tint(mesh.translate(x,y,z),hex));
    return mesh;
  }
  function finish(material=accents) {
    const mesh = new T.Mesh(mergeGeometries(parts),material);
    parts.length = 0;
    return mesh;
  }
  function ring(hex,z,r,d,b,x=0,y=0) {
    const a = d/2 - b;
    const profile = [[0,-d/2]];
    for(const sign of [-1,1]){
      for(let i=0;i<=3;i++) {
        const u=(sign<0?i-3:i)*pi/6;
        profile.push([r-b+b*Math.cos(u),a*sign+b*Math.sin(u)]);
      }
    }
    profile.push([0,d/2]);
    return part(lathe(profile),hex,x,y,z);
  }
  const capsule = (x,y,z) => new T.SphereGeometry(1,x<.1?14:22,x<.1?10:14).scale(x,y,z);
  const box = (w,h,d,r) => new RoundedBoxGeometry(w,h,d,2,r);

  // Rounded front bell with an enamel band.
  ring(ink,-1.68,.36,.54,.07);
  ring(gold,-2.05,.416,.138,.054);
  ring(orange,-1.84,.477,.33,.102);
  ring(ivory,-1.628,.441,.144,.041);
  ring(plum,-1.54,.403,.086,.019);
  ring(gold,-1.476,.39,.094,.038);

  // Sealed clear reservoir. Bubbles rise behind the highlight on the glass.
  const bottle = new T.Mesh(tint(lathe([[.31,-1.47],[.355,-1.39],[.392,-1.25],
    [.413,-.96],[.419,-.76],[.413,-.56],[.388,-.38]]),0xffffff),
    new T.ShaderMaterial({vertexColors:true,uniforms:{pulse},vertexShader,fragmentShader:glassShader,transparent:true,depthWrite:false}));
  rig.add(bottle);
  const core = new T.Mesh(tint(lathe([[.25,-1.45],[.299,-1.28],[.328,-.89],[.32,-.46]]),white),
    new T.ShaderMaterial({vertexColors:true,uniforms:{pulse,depleted},vertexShader,fragmentShader:energyShader}));
  rig.add(core);
  const bubbles = new T.InstancedMesh(new T.SphereGeometry(1,12,10),
    new T.MeshPhongMaterial({color:0xffc070,emissive:0xb04800,shininess:32,toneMapped:false}),15);
  bubbles.frustumCulled = false;
  rig.add(bubbles);
  scene.add(new T.HemisphereLight(0xd8d2c4,0x2a2622,1.6));
  const sun = new T.DirectionalLight(0xffffff,2);
  sun.position.set(-3,4,2);
  scene.add(sun);
  const bubble = new T.Object3D();

  // Orange engine housing, lacquered trim and inset vents.
  ring(ink,-.39,.447,.17,.044);
  ring(gold,-.448,.462,.078,.021);
  ring(ivory,-.24,.533,.274,.085);
  ring(plum,-.11,.506,.08,.023);
  part(lathe([[0,-.1],[.475,-.1],[.51,-.086],[.54,-.056],[.558,-.01],[.568,.07],
    [.568,.32],[.553,.426],[.505,.53],[.43,.609],[.36,.622],[0,.622]]),orange);
  for(let i=0;i<3;i++){
    const a = .28 + i*.252;
    part(box(.072,.103,.293,.04).rotateZ(-a),plum,-.549*Math.cos(a),.549*Math.sin(a),.173);
    part(box(.072,.071,.26,.036).rotateZ(-a),ink,-.552*Math.cos(a),.552*Math.sin(a),.172);
  }
  // Amber charge gauge.
  part(box(.306,.137,.54,.067).translate(0,.557,.214).rotateZ(.23),plum);
  part(box(.286,.138,.512,.068).translate(0,.578,.214).rotateZ(.23),ink);
  for(let i=0;i<3;i++) {
    part(box(.193,.068,.091,.029).translate(0,.626,.093+i*.122).rotateZ(.23),new T.Color(1.75,1.05,.18));
  }
  part(capsule(.034,.098,.094),plum,-.538,-.06,.319);
  part(capsule(.038,.083,.081),gold,-.548,-.06,.319);
  for(let i=0;i<5;i++){
    const a = i*2*pi/5+.36;
    const x = Math.sin(a), y = Math.cos(a);
    part(capsule(.064,.023,.063).rotateZ(-a),steel,x*.531,y*.531,-.237);
    part(capsule(.05,.027,.05).rotateZ(-a),gold,x*.535,y*.535,-.237);
  }
  // Armoured end cap with bolts.
  ring(plum,.589,.443,.092,.041);
  ring(ink,.647,.443,.117,.045);
  ring(ivory,.753,.472,.214,.076);
  ring(gold,.839,.382,.084,.03);
  ring(ink,.859,.338,.074,.031);
  ring(steel,.882,.296,.061,.025);
  ring(plum,.896,.26,.055,.024);
  for(let i=0;i<6;i++){
    const a=i*pi/3+.26;
    part(new T.CylinderGeometry(.045,.045,.05,6).rotateX(pi/2),steel,.36*Math.cos(a),.36*Math.sin(a),.87);
  }
  part(box(.34,.06,.05,.012),ink,0,0,.915);

  // Glove wrapped round the handle, thumb resting on the left.
  part(box(.38,.88,.49,.095).rotateX(-.23),ink,.012,-.791,.196);
  part(capsule(.414,.381,.456).rotateX(-.29),white,.057,-.737,.18);
  for(let i=0;i<3;i++)
    part(capsule(.294,.15,.213).rotateY(.19),white,-.238,-.519-.181*i,-.251+i*.063);
  part(capsule(.179,.193,.425).rotateX(.67).rotateY(.32),white,-.401,-.62,.225);
  part(capsule(.406,.397,1.664).rotateX(.49),orange,.149,-1.636,1.674);
  part(capsule(.395,.379,.194).rotateX(.62),steel,.075,-1.036,.626);
  part(capsule(.407,.41,.158).rotateX(.62),gold,.047,-.997,.541);
  part(capsule(.411,.404,.225).rotateX(.62),white,.041,-.928,.445);
  rig.add(finish(plastic));

  // The open hologram unfolds from the charge gauge. The HUD supplies the dot.
  const neon = new T.Color(1.7,1.04,.22);
  const arc = (r,t,a,b) => new T.TorusGeometry(r,t,10,42,b-a).rotateZ(a);
  part(arc(.454,.069,pi,2*pi),ink);
  part(arc(.454,.042,pi,2*pi),ivory,0,0,.044);
  part(arc(.405,.012,pi,2*pi),neon,0,0,.048);
  part(box(.375,.11,.166,.05),ink,0,-.44,0);
  part(box(.254,.025,.044,.012),neon,0,-.44,.077);
  for(const side of [-1,1]) {
    part(box(.15,.183,.16,.055),ink,.454*side,-.052,0);
    part(box(.12,.143,.122,.05),gold,.454*side,-.049,.035);
    part(box(.107,.036,.052,.018),neon,.452*side,.023,.052);
    part(new T.ConeGeometry(.034,.067,4).rotateZ(side*pi/2),neon,.362*side,0,.034);
    const a = side===1 ? .07 : pi-1.23;
    part(arc(.454,.016,a,a+1.16),0x3b3326);
    part(arc(.454,.01,a,a+1.16),neon,0,0,.018);
    const b=side===1 ? .17 : pi-.41;
    part(arc(.492,.009,b,b+.24),neon);
  }
  const halo = finish();
  halo.rotation.z = .23;
  rig.add(halo);

  // The free glove slams a fresh energy cell into the reservoir.
  const refill = new T.Group();
  rig.add(refill);
  part(capsule(.3,.3,.345),new T.Color(1.5,.62,.1));
  for(const z of [-.24,0,.24]) part(new T.CylinderGeometry(.33,.33,.06,16).rotateX(pi/2),ink,0,0,z);
  part(new T.CylinderGeometry(.18,.18,.08,6).rotateX(pi/2),steel,0,0,.32);
  const orb = finish();
  refill.add(orb);
  part(capsule(.48,.42,1.4).rotateX(.67).rotateY(-.628),orange,-1.03,-1.367,.812);
  for(const [r,c,x,y,z] of [[.46,steel,-.69,-.87,.37],[.46,gold,-.628,-.803,.312],[.48,white,-.562,-.718,.247]])
    part(capsule(r,r,.185).rotateX(.67).rotateY(-.628),c,x,y,z);
  part(capsule(.444,.34,.364).rotateZ(.34),white,-.32,-.427,.054);
  for(let i=0;i<3;i++)
    part(capsule(.161,.162,.236).rotateX(-.61),white,.137-i*.203,-.412-i*.009,.046-i*.1);
  part(capsule(.165,.282,.155).rotateZ(-.41),white,-.38,-.139,.2);
  const glove = finish();
  refill.add(glove);

  // Muzzle flash and sparks when firing.
  const foam = new T.MeshBasicMaterial({color:0xffc46b,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
  const burst = [new T.TorusGeometry(.42,.046,8,32)];
  for(let i=0;i<7;i++){
    const a = i*2*pi/7;
    burst.push(new T.SphereGeometry(.056+.04*(i%2),10,8).translate(.54*Math.cos(a),.54*Math.sin(a),-.23*(i%3)));
  }
  const splash = new T.Mesh(mergeGeometries(burst),foam);
  splash.position.z = -2.18;
  rig.add(splash);
  const fizz = new T.Mesh(splash.geometry,foam.clone());
  refill.add(fizz);

  // Weapon attachments clip onto the same blaster body.
  const glow = hex => new T.Color(hex).multiplyScalar(1.6);
  const lime = WEAPONS[1].color, violet = WEAPONS[2].color, cobalt = WEAPONS[3].color;
  const fit = (geometry,hex,x,y,z) => part(geometry,hex,x,y,z);
  // Splash Scatter: a flared horn with three nozzles and a pump grip.
  fit(lathe([[.33,-1.98],[.4,-2.16],[.53,-2.36],[.6,-2.47],[.57,-2.53],[.46,-2.5],[.3,-2.32],[0,-2.3]]),lime);
  ring(ink,-2.0,.43,.1,.04);
  for(let i=0;i<3;i++){
    const a = i*2*pi/3+pi/2;
    fit(lathe([[0,-2.38],[.12,-2.38],[.135,-2.45],[.12,-2.6],[0,-2.6]],18),gold,.24*Math.cos(a),.24*Math.sin(a),0);
    fit(capsule(.07,.07,.02),ink,.24*Math.cos(a),.24*Math.sin(a),-2.61);
  }
  fit(box(.3,.22,.7,.09),lime,0,-.5,-1.05);
  for(let i=0;i<4;i++) fit(box(.32,.05,.06,.02),ink,0,-.5,-.82-i*.15);
  const scatter = finish();
  // Star Lance: a long rifled barrel, glowing coils and a sight on top.
  fit(lathe([[0,-1.95],[.16,-1.95],[.13,-2.1],[.11,-3.25],[.16,-3.3],[.17,-3.46],[.1,-3.5],[0,-3.5]],22),steel);
  for(const z of [-2.35,-2.7,-3.05]) ring(glow(violet),z,.17,.07,.03);
  for(const side of [-1,1]){
    fit(box(.08,.12,2.1,.03),violet,.43*side,.25,-1.25);
    fit(box(.04,.04,1.9,.015),glow(violet),.47*side,.25,-1.25);
  }
  fit(lathe([[0,-.35],[.13,-.35],[.13,.3],[0,.3]],18),ink,0,.78,-.6);
  fit(capsule(.1,.1,.03),glow(0xe0b3ff),0,.78,-.97);
  fit(box(.08,.22,.12,.03),ink,0,.62,-.6);
  const lance = finish();
  // Fizz Rocket: a launch tube slung over the top with a rocket ready to go.
  fit(lathe([[.3,-2.25],[.34,-2.2],[.34,.55],[.3,.6],[.24,.6],[.24,-2.2],[.27,-2.25]],26),cobalt,0,.86,0);
  for(const z of [-2.05,-.9,.35]) ring(gold,z,.355,.1,.035,0,.86);
  fit(lathe([[0,-2.72],[.08,-2.6],[.19,-2.4],[.23,-2.2],[.23,-1.9]],20),0xff3d5e,0,.86,0);
  fit(lathe([[.23,-1.9],[.23,-1.2],[0,-1.2]],20),ivory,0,.86,0);
  for(const side of [-1,1]) fit(box(.08,.3,.36,.03),ink,.3*side,.6,-.3);
  fit(box(.18,.4,.22,.05),ink,0,.42,-.9);
  const rocket = finish();
  const attachments = [null,scatter,lance,rocket];
  for(const m of attachments) if(m){ m.visible=false; rig.add(m); }

  let run=0, lift=0;
  const smooth = T.MathUtils.smoothstep;
  function update({bash=0,time=0,dt=0,aspect=16/9,speed=0,grounded=true,vy=0,shot=0,land=0,walk=0,visible=true,aim=0,reload=0,sprint=0,weapon=0,swap=0}) {
    rig.visible = visible;
    if(!visible) return;
    attachments.forEach((m,i)=>{ if(m) m.visible = i===weapon; });
    accent.value.setHex(weapon ? WEAPONS[weapon].color : 0x3a3e42);
    const phase=1-reload, tilt=smooth(phase,0,.24)*smooth(reload,0,.29);
    const focus=aim*(1-tilt), hip=1-focus, dash=sprint*(1-tilt);
    camera.aspect = aspect;
    const width=aspect/(16/9), baseZoom=Math.min(1,width*1.205);
    camera.zoom=baseZoom*hip+Math.min(1,aspect*1.43)*focus;
    camera.updateProjectionMatrix();
    // Aiming removes the portrait offset so the open arc always frames the reticle.
    camera.projectionMatrix.elements[8] = .79 * Math.max(0,baseZoom/width-1)*hip;
    camera.projectionMatrix.elements[9] = .865 * (1-baseZoom)*hip;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const ease = 1-Math.exp(-12*dt);
    run += ((grounded?speed:0)-run)*ease;
    lift += (T.MathUtils.clamp(vy*.012,-.118,.118)-lift)*ease;
    const kick = shot*shot, dip = land*Math.sin(land*pi);
    const sway = run*Math.cos(walk), bounce = run*Math.sin(walk*2);
    const pop=smooth(phase,.504,.554)*smooth(reload,.28,.446);
    rig.position.set((1.977+(.044+dash*.048)*sway-.89*tilt-.24*dash)*hip,
      -1.087+hip*((.032+dash*.033)*bounce+.014*Math.sin(time*2.5)-lift-.1*dip+.138*tilt-.197*dash),
      -4.2+.155*kick-.22*focus+.24*tilt);
    rig.rotation.set((.101+.14*kick-.13*lift-.07*dip+.096*tilt+.098*pop-.11*dash)*hip,
      (.253+.014*sway+.53*tilt+.18*dash)*hip,
      (.09+.025*sway+.038*kick+.305*tilt-.51*dash)*hip-.23*focus,'YXZ');
    // A rifle-butt strike: jab forward and in towards the reticle, then recover.
    const jab=Math.sin(pi*Math.min(1,(1-bash)*1.6))*(bash>0)
    rig.position.x -= .7*jab;rig.position.z -= 1.05*jab;rig.position.y += .12*jab
    rig.rotation.y += .55*jab;rig.rotation.z -= .35*jab
    // Lower the blaster out of view, swap attachments, then raise it again.
    const swing = swap>.5 ? (1-swap)*2 : swap*2;
    rig.position.y -= 1.55*swing;
    rig.rotation.x -= .55*swing;
    const deploy=smooth(focus,.22,.98);
    halo.visible=deploy>0;
    halo.scale.setScalar(deploy);
    const offset=.64+.447*deploy;
    halo.position.set(-Math.sin(.23)*offset,Math.cos(.23)*offset,.214);
    pulse.value = Math.max(kick,pop);
    depleted.value = smooth(phase,.02,.17)*smooth(reload,.19,.47);
    refill.visible=reload>0;
    if(refill.visible) {
      const reach=smooth(phase,.115,.53);
      const retract=smooth(phase,.562,.864);
      refill.position.set(-.568,.024,-.928);
      refill.quaternion.copy(rig.quaternion).invert();
      const arrive=1-reach;
      orb.position.set(-1.57*arrive,-3.61*arrive*arrive+.224*arrive,.47*arrive);
      orb.scale.setScalar(1-smooth(phase,.481,.565));
      orb.visible=phase<.565;
      glove.position.set(-1.57*arrive-2.32*retract,-3.61*arrive*arrive+.224*arrive-3.88*retract,.47*arrive);
      glove.rotation.z=.29*arrive+.257*pop-.56*retract;
      fizz.visible=phase>.49&&phase<.71;
      fizz.scale.setScalar(.57+1.91*smooth(phase,.49,.75));
      fizz.material.opacity=.91*smooth(phase,.49,.55)*smooth(reload,.29,.448);
    }
    for(let i=0;i<bubbles.count;i++){
      const a=(time*(.06+.015*(i%4))+i*.618)*2*pi;
      const r = i%11===0 ? .331 : .349;
      bubble.position.set(-r*Math.cos(a),r*Math.sin(a),-1.285+.070*(i%11));
      bubble.scale.setScalar(.02+.009*(i%4));
      bubble.updateMatrix();
      bubbles.setMatrixAt(i,bubble.matrix);
    }
    bubbles.instanceMatrix.needsUpdate=true;
    splash.visible = shot>.36&&focus<.75;
    splash.scale.setScalar(.96+(1-shot)*1.24);
    foam.opacity = Math.max(0,(shot-.36)*1.56);
  }
  return {scene,camera,update};
}
