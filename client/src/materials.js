// PBR materials. Dampness, puddles, needle litter, ruts and frost are worked into the shaders, so one picture serves the whole mountain.
import * as THREE from 'three';
// Close to a flame, light stops climbing. Without this a lantern at arm's length burns out whatever is beside it and still cannot reach the road.
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace('1.0 / max( pow( lightDistance, decayExponent ), 0.01 )', '1.0 / ( pow( lightDistance, decayExponent ) + 0.7 )');

export const U = { // uniforms shared by every custom shader
  uTime: { value: 0 }, uNoise: { value: null }, uMap: { value: null }, uMapSize: { value: new THREE.Vector2() }, uFine: { value: 1 }, uWater: { value: -9 }, uSoak: { value: 2.3 },
  uDrop: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) }, // the last eight footfalls in water: x, z, when, how hard
};
// treads: xy = how the rings of the last eight footfalls tilt the surface, z = the torn, pale water on their crests and where the foot went in
const TREADS = `uniform vec4 uDrop[8]; vec3 treads(vec2 p){ vec3 n=vec3(0.); for(int i=0;i<8;i++){ vec4 s=uDrop[i]; float a=uTime-s.z; if(a<0.||a>2.4) continue; vec2 o=p-s.xy; float d=length(o); if(d>2.9) continue;
  float r=.06+2.3*(1.-exp(-a*1.05)), w=(d-r)*(7.5-a*1.9), e=exp(-w*w-a*1.15)*s.w; n.xy+=o/max(d,1e-3)*sin((d-r)*34.)*e; n.z+=max(0.,cos((d-r)*34.))*e*.55+smoothstep(.34+a*.5,.05,d)*exp(-a*3.6)*s.w; }
  if(n.z>.01) n.z*=.35+1.3*texture2D(uNoise,p*1.7+uTime*.03).b; return n; }`;
const HEAD = '#include <common>\nvarying vec3 vWP;', POS = '#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;';

/** Walls: soaked at the foot, dark runs below every leak. */
function damp(mat) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', HEAD).replace('#include <begin_vertex>', POS);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', HEAD + 'uniform float uTime,uSoak; uniform sampler2D uNoise;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 wn2=texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y*.12)*.31); float soak=(1.-smoothstep(uSoak-.1,uSoak+1.5,vWP.y+wn2.r*1.1-.5)), drip=smoothstep(.56,.72,wn2.g)*smoothstep(uSoak+3.2,uSoak+.6,vWP.y); diffuseColor.rgb*=mix(1.,.46,max(soak,drip*.65));
        float mould=smoothstep(.55,.7,texture2D(uNoise,vWP.xy*.21+vWP.z*.19).r)*soak; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.042,.022),mould*.7);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=mix(1.,.42,max(soak*.8,drip));');
  }; mat.customProgramCacheKey = () => 'damp'; return mat;
}

export function makeMaterials(T) {
  const std = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, vertexColors: true, ...o }), wet = t => damp(std(t));
  const M = {
    cedar: wet(T.cedar), beam: wet(T.beam), plaster: wet(T.plaster), stone: std(T.stone), rock: std(T.stone), dry: std(T.beam), board: std(T.cedar), wall: std(T.plaster), bark: std(T.bark), thatch: std(T.thatch, { side: THREE.DoubleSide }),
    iron: std(T.iron, { metalnessMap: T.iron.roughnessMap, metalness: 1 }), tatami: std(T.tatami), cloth: std(T.cloth, { side: THREE.DoubleSide }), paper: std(T.paper, { side: THREE.DoubleSide }), bone: std(T.bone), kawara: std(T.kawara, { side: THREE.DoubleSide }), litter: std(T.litter),
    black: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1, vertexColors: true }),
  };
  // the ground: vertex colour r = shade, g = 0 path .. 1 forest floor, b = cart road
  const g = M.ground = new THREE.MeshStandardMaterial({ map: T.mud.map, normalMap: T.mud.normalMap, roughnessMap: T.mud.roughnessMap, vertexColors: true }); g.normalScale.setScalar(1.35);
  g.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { tLit: { value: T.litter.map }, tLitN: { value: T.litter.normalMap } }); s.vertexShader = s.vertexShader.replace('#include <common>', HEAD).replace('#include <begin_vertex>', POS);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `${HEAD} uniform float uTime,uFine; uniform sampler2D uNoise,tLit,tLitN; float gPud=0.,gLit=0.; ${TREADS} vec3 gTr=vec3(0.);`)
      .replace('#include <color_fragment>', '') // the vertex colour is not a colour here
      .replace('#include <map_fragment>', `#include <map_fragment>
        if(distance(vWP.xz,vec2(28.,39.))<.9) discard; vec4 wn=texture2D(uNoise,vWP.xz*.043), wf=texture2D(uNoise,vWP.xz*.19); float side=abs(vWP.x-28.-.12*sin(vWP.z*.21)), rut=smoothstep(.2,.05,abs(side-.72+(wf.r-.5)*.16))*vColor.b;
        gLit=smoothstep(.36,.64,vColor.g+(wf.g-.5)*.75+(wn.g-.5)*.4); gPud=smoothstep(.5,.585,wn.r*.75+wf.g*.3+rut*.16-vColor.g*.6)*(1.-gLit);
        float gUp=inverseTransformDirection(normalize(vNormal),viewMatrix).y, steep=smoothstep(.84,.62,gUp); vec2 side2=vec2((vWP.x+vWP.z)*.41,vWP.y*.41); diffuseColor.rgb*=1.-rut*.45; vec3 lit=mix(texture2D(tLit,vWP.zx*.41).rgb,texture2D(tLit,side2).rgb*.72,steep); diffuseColor.rgb=mix(diffuseColor.rgb,lit,gLit); diffuseColor.rgb*=mix(1.,.36,gPud)*vColor.r;
        float frost=smoothstep(.57,.66,wn.g*.7+wf.b*.38)*(1.-gPud)*(.35+.65*gLit)*(1.-steep*.94); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.44,.48)*(.75+wf.g*.5),frost*.62); // thin snow that has not melted
        if(gPud>.1){ gTr=treads(vWP.xz); diffuseColor.rgb+=vec3(.3,.33,.33)*gTr.z*gPud; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.93,gLit),uFine>.5?.045:.16,gPud); roughnessFactor=mix(roughnessFactor,.7,frost);')
      .replace('#include <normal_fragment_maps>', `vec3 flatN=normal;\n#include <normal_fragment_maps>
        if(gLit>.02){ vec3 ln=(steep>.5?texture2D(tLitN,side2):texture2D(tLitN,vWP.zx*.41)).xyz*2.-1.; normal=normalize(mix(normal,normalize(flatN+(viewMatrix*vec4(ln.y,0.,ln.x,0.)).xyz*1.1),gLit)); }
        normal=normalize(mix(normal,flatN,gPud*.96)); if(gPud>.1){ vec2 r=gTr.xy*gPud*.9; normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz); }`);
  }; g.customProgramCacheKey = () => 'ground';

  // what has collected in the foundation of the burnt house
  const water = M.water = new THREE.MeshPhysicalMaterial({ color: 0x070b0a, roughness: .08, clearcoat: 1, clearcoatRoughness: .05, normalMap: T.ripple, transparent: true, depthWrite: false, envMapIntensity: 1.5 });
  water.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', HEAD).replace('#include <begin_vertex>', POS);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', HEAD + ' uniform float uTime; uniform sampler2D uNoise; ' + TREADS)
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat scum=smoothstep(.54,.7,texture2D(uNoise,vWP.xz*.09+uTime*.0015).r); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.042,.02),scum); vec3 gTr=treads(vWP.xz); diffuseColor.rgb+=vec3(.3,.33,.33)*gTr.z;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.6,scum);')
      .replace('#include <normal_fragment_maps>', `vec2 wa=texture2D(normalMap,vWP.xz*.22+vec2(.004,.013)*uTime).xy-.5, wb=texture2D(normalMap,vWP.zx*.57-vec2(.009,.012)*uTime).xy-.5; vec2 wr=(wa+wb*.6)*.3+gTr.xy; normal=normalize((viewMatrix*vec4(wr.x,1.,wr.y,0.)).xyz);`)
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nfloat down=normalize(cameraPosition-vWP).y; diffuseColor.a=min(1.,mix(mix(.93,.55,smoothstep(.45,.95,down)),.95,scum*.6)+gTr.z*.5);');
  };
  M.contact = new THREE.ShaderMaterial({ // dark gradient strips where things meet the ground
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying float v; void main(){ v=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor=vec4(0.,0.,0.,.72*v*v); }' });
  return M;
}
