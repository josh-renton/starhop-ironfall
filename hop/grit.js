// Battle-worn surfaces: blotchy grime in object space and duller highlights.
// Applied to every lit material, chaining any shader edits a material already has.
import * as T from 'three'

const noise=`
varying vec3 vGrit;
float gritHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float gritNoise(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(gritHash(i),gritHash(i+vec3(1,0,0)),f.x),mix(gritHash(i+vec3(0,1,0)),gritHash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(gritHash(i+vec3(0,0,1)),gritHash(i+vec3(1,0,1)),f.x),mix(gritHash(i+vec3(0,1,1)),gritHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}`
const done=new WeakSet()
export function grit(material){
  if(done.has(material)||material.transparent||material.isMeshBasicMaterial||material.isShaderMaterial)return material
  if(!(material.isMeshPhongMaterial||material.isMeshLambertMaterial||material.isMeshStandardMaterial))return material
  done.add(material)
  if(material.isMeshPhongMaterial){
    material.shininess=Math.min(material.shininess,16)
    material.specular.multiplyScalar(.55)
  }
  const before=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.onBeforeCompile=(shader,renderer)=>{
    before.call(material,shader,renderer)
    shader.vertexShader='varying vec3 vGrit;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vGrit=position;')
    shader.fragmentShader=noise+'\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 gq=vGrit*2.1;
      float gn=gritNoise(gq)*.55+gritNoise(gq*4.3)*.3+gritNoise(gq*13.)*.15;
      diffuseColor.rgb*=mix(.64,1.06,gn);
      float gl=dot(diffuseColor.rgb,vec3(.3,.59,.11));
      diffuseColor.rgb=mix(vec3(gl),diffuseColor.rgb,.72);`)
  }
  material.customProgramCacheKey=()=>key+'|grit'
  material.needsUpdate=true
  return material
}
export function gritScene(root){
  root.traverse(o=>{
    if(!o.material)return
    for(const m of Array.isArray(o.material)?o.material:[o.material])grit(m)
  })
}

// Final pass: bleach-bypass contrast, cool shadows and dusty highlights,
// a heavy vignette and film grain.
export function createGrade(){
  const material=new T.ShaderMaterial({
    uniforms:{tDiffuse:{value:null},time:{value:0},res:{value:new T.Vector2(1,1)}},
    depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D tDiffuse;uniform float time;uniform vec2 res;varying vec2 vUv;
      void main(){
        vec3 c=linearToOutputTexel(texture2D(tDiffuse,vUv)).rgb;
        float l=dot(c,vec3(.299,.587,.114));
        vec3 overlay=mix(2.*c*l,1.-2.*(1.-c)*(1.-l),step(.5,l));
        c=mix(c,overlay,.38);
        l=dot(c,vec3(.299,.587,.114));
        c=mix(vec3(l),c,.55);
        c*=mix(vec3(.84,.92,1.03),vec3(1.08,1.,.86),smoothstep(.05,.85,l));
        c=clamp((c-.5)*1.1+.5,0.,1.);
        // Lift the shadows so dark corners stay readable.
        c=c+.07*(1.-c)*(1.-c);
        c=mix(c,c*c*(3.-2.*c),.4);
        vec2 d=vUv-.5;d.x*=res.x/res.y;
        c*=1.-.38*smoothstep(.45,1.15,length(d));
        float n=fract(sin(dot(floor(vUv*res)+fract(time*7.31)*97.,vec2(12.9898,78.233)))*43758.5453);
        c+=(n-.5)*.05;
        gl_FragColor=vec4(c,1.);
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  scene.add(quad)
  return {scene,camera,material}
}
