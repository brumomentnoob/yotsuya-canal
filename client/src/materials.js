// PBR materials, with rain worked into the shaders: soaked wall feet, standing puddles, drip streaks.
import * as THREE from 'three';

export const U = { // uniforms shared by every custom shader
  uRoof: { value: 3.2 }, // how high the roofs of this chapter stand: no rain below that, indoors
  uTime: { value: 0 }, uNoise: { value: null }, uMap: { value: null }, uMapSize: { value: new THREE.Vector2() }, uFine: { value: 1 }, uWater: { value: -1.1 },
  uDrop: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) }, // the last eight footfalls in water: x, z, when, how hard
};

// treads: xy = how the rings of the last eight footfalls tilt the surface, z = the torn, pale water on their crests and where the foot went in
const TREADS = `uniform vec4 uDrop[8]; vec3 treads(vec2 p){ vec3 n=vec3(0.); for(int i=0;i<8;i++){ vec4 s=uDrop[i]; float a=uTime-s.z; if(a<0.||a>2.4) continue; vec2 o=p-s.xy; float d=length(o); if(d>2.9) continue;
  float r=.06+2.3*(1.-exp(-a*1.05)), w=(d-r)*(7.5-a*1.9), e=exp(-w*w-a*1.15)*s.w; n.xy+=o/max(d,1e-3)*sin((d-r)*34.)*e; n.z+=max(0.,cos((d-r)*34.))*e*.55+smoothstep(.34+a*.5,.05,d)*exp(-a*3.6)*s.w; }
  if(n.z>.01) n.z*=.35+1.3*texture2D(uNoise,p*1.7+uTime*.03).b; return n; }`;
function patch(mat, { wet = false, puddles = false, key }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform float uTime,uFine; uniform sampler2D uNoise; float gPud=0.;
      vec2 rings(vec2 p){ vec2 n=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(k==0?3.1:4.3)+float(k)*7.7, c=floor(q), f=fract(q)-.5;
        float h=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453), t=fract(uTime*(.7+h*.5)+h*9.); vec2 o=f-(vec2(h,fract(h*57.))-.5)*.5; float d=length(o);
        n+=o/max(d,1e-3)*sin((d-t*.42)*62.)*smoothstep(.06,0.,abs(d-t*.42))*(1.-t); } return n; }
      ${puddles ? TREADS + ' vec3 gTr=vec3(0.);' : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec4 wn=texture2D(uNoise,vWP.xz*.043); vec4 wn2=texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y*.12)*.31);
      ${puddles ? `gPud=smoothstep(.5,.585,wn.r*.75+texture2D(uNoise,vWP.xz*.19).g*.3); diffuseColor.rgb*=mix(1.,.34,gPud); if(gPud>.1){ gTr=treads(vWP.xz); diffuseColor.rgb+=vec3(.3,.33,.33)*gTr.z*gPud; }` : ''}
      ${wet ? `float soak=(1.-smoothstep(.15,1.9,vWP.y+wn2.r*1.1-.5)); float drip=smoothstep(.56,.72,wn2.g)*smoothstep(3.4,1.,vWP.y);
        diffuseColor.rgb*=mix(1.,.5,max(soak,drip*.6));` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${puddles ? 'roughnessFactor=mix(max(roughnessFactor*.86,uFine>.5?.0:.42),uFine>.5?.035:.14,gPud);' : ''}
      ${wet ? 'roughnessFactor*=mix(1.,.36,max(soak,drip));' : ''}`)
      .replace('#include <normal_fragment_maps>', `${puddles ? 'vec3 flatN=normal;' : ''}\n#include <normal_fragment_maps>
      ${puddles ? `normal=normalize(mix(normal,flatN,gPud*.96)); if(uFine>.5&&gPud>.1){ vec2 r=rings(vWP.xz)*gPud*.22; normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz); } if(gPud>.1){ vec2 r=gTr.xy*gPud*.9; normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz); }` : ''}`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

export function makeMaterials(T) {
  const std = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, vertexColors: true, ...o });
  const wet = t => patch(std(t), { wet: true, key: 'wet' });
  const M = {
    cedar: wet(T.cedar), beam: wet(T.beam), stone: wet(T.stone), plaster: wet(T.plaster),
    kawara: std(T.kawara, { side: THREE.DoubleSide }),
    iron: std(T.iron, { metalnessMap: T.iron.roughnessMap, metalness: 1 }),
    tatami: std(T.tatami), dry: std(T.beam), board: std(T.cedar),
    cloth: std(T.cloth, { side: THREE.DoubleSide }), wall: std(T.plaster),
    paper: std(T.paper, { side: THREE.DoubleSide }),
    lit: std(T.paper, { emissive: 0xff9a3c, emissiveMap: T.paper.map, emissiveIntensity: .5 }),
    ground: patch(std(T.earth), { puddles: true, key: 'puddle' }),
    flag: patch(std(T.stone), { puddles: true, key: 'puddle' }),
  };
  M.ground.normalScale.setScalar(1.2);

  // canal: thin, black, and moving the wrong way
  const water = new THREE.MeshPhysicalMaterial({ color: 0x070d0d, roughness: .07, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, normalMap: T.ripple, transparent: true, opacity: .93, envMapIntensity: 1.6 });
  water.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uTime,uWater; uniform sampler2D uNoise; ' + TREADS)
      .replace('#include <normal_fragment_maps>', `vec2 wa=texture2D(normalMap,vWP.xz*.22+vec2(.004,.021)*uTime).xy-.5, wb=texture2D(normalMap,vWP.zx*.57-vec2(.013,.03)*uTime).xy-.5;
        vec2 wr=(wa+wb*.6)*.42+gTr.xy; normal=normalize((viewMatrix*vec4(wr.x,1.,wr.y,0.)).xyz);`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat scum=smoothstep(.56,.7,texture2D(uNoise,vWP.xz*.07+uTime*.002).r); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.045,.018),scum); vec3 gTr=treads(vWP.xz); diffuseColor.rgb+=vec3(.3,.33,.33)*gTr.z;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.6,scum);');
  };
  M.water = water;
  const flood = M.flood = water.clone(); flood.depthWrite = false; // chapter two: a mirror far off, but look straight down by lantern light and you see your feet in it
  flood.onBeforeCompile = s => {
    water.onBeforeCompile(s); s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      float down=normalize(cameraPosition-vWP).y; vec2 c1=texture2D(normalMap,vWP.xz*.31+vec2(.012,.02)*uTime).xy-.5, c2=texture2D(normalMap,vWP.zx*.43-vec2(.017,.011)*uTime).xy-.5; float net=pow(max(0.,1.-abs(c1.x+c2.y)*5.),7.);
      diffuseColor.rgb+=(vec3(.012,.019,.014)+vec3(.09,.1,.08)*net)*smoothstep(.2,.8,down)*(1.-scum*.8); // silt, and lantern light folded by the surface
      diffuseColor.a=mix(.9,mix(.5,.64,smoothstep(.1,.85,uWater)),smoothstep(.45,.95,down)); diffuseColor.a=min(1.,mix(diffuseColor.a,.9,scum*.5)+gTr.z*.5);`);
  }; flood.customProgramCacheKey = () => 'flood';
  // dark gradient strips where walls meet ground
  M.contact = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying float v; void main(){ v=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float v; void main(){ gl_FragColor=vec4(0.,0.,0.,.72*v*v); }',
  });
  return M;
}
