// PBR materials, with rain worked into the shaders: soaked wall feet, standing puddles, drip streaks.
import * as THREE from 'three';

export const U = { // uniforms shared by every custom shader
  uTime: { value: 0 }, uNoise: { value: null }, uMap: { value: null }, uMapSize: { value: new THREE.Vector2() }, uFine: { value: 1 }, uWater: { value: -1.1 },
};

function patch(mat, { wet = false, puddles = false, key }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform float uTime,uFine; uniform sampler2D uNoise; float gPud=0.;
      vec2 rings(vec2 p){ vec2 n=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(k==0?3.1:4.3)+float(k)*7.7, c=floor(q), f=fract(q)-.5;
        float h=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453), t=fract(uTime*(.7+h*.5)+h*9.); vec2 o=f-(vec2(h,fract(h*57.))-.5)*.5; float d=length(o);
        n+=o/max(d,1e-3)*sin((d-t*.42)*62.)*smoothstep(.06,0.,abs(d-t*.42))*(1.-t); } return n; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec4 wn=texture2D(uNoise,vWP.xz*.043); vec4 wn2=texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y*.12)*.31);
      ${puddles ? `gPud=smoothstep(.5,.585,wn.r*.75+texture2D(uNoise,vWP.xz*.19).g*.3); diffuseColor.rgb*=mix(1.,.34,gPud);` : ''}
      ${wet ? `float soak=(1.-smoothstep(.15,1.9,vWP.y+wn2.r*1.1-.5)); float drip=smoothstep(.56,.72,wn2.g)*smoothstep(3.4,1.,vWP.y);
        diffuseColor.rgb*=mix(1.,.5,max(soak,drip*.6));` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${puddles ? 'roughnessFactor=mix(max(roughnessFactor*.86,uFine>.5?.0:.42),uFine>.5?.035:.14,gPud);' : ''}
      ${wet ? 'roughnessFactor*=mix(1.,.36,max(soak,drip));' : ''}`)
      .replace('#include <normal_fragment_maps>', `${puddles ? 'vec3 flatN=normal;' : ''}\n#include <normal_fragment_maps>
      ${puddles ? `normal=normalize(mix(normal,flatN,gPud*.96)); if(uFine>.5&&gPud>.1){ vec2 r=rings(vWP.xz)*gPud*.22; normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz); }` : ''}`);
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
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uTime; uniform sampler2D uNoise;')
      .replace('#include <normal_fragment_maps>', `vec2 wa=texture2D(normalMap,vWP.xz*.22+vec2(.004,.021)*uTime).xy-.5, wb=texture2D(normalMap,vWP.zx*.57-vec2(.013,.03)*uTime).xy-.5;
        vec2 wr=(wa+wb*.6)*.42; normal=normalize((viewMatrix*vec4(wr.x,1.,wr.y,0.)).xyz);`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat scum=smoothstep(.56,.7,texture2D(uNoise,vWP.xz*.07+uTime*.002).r); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.045,.018),scum);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.6,scum);');
  };
  M.water = water;
  const flood = M.flood = water.clone(); flood.onBeforeCompile = water.onBeforeCompile; flood.opacity = .84; flood.depthWrite = false; // chapter two: you can just see the floor under it
  // dark gradient strips where walls meet ground
  M.contact = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying float v; void main(){ v=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float v; void main(){ gl_FragColor=vec4(0.,0.,0.,.72*v*v); }',
  });
  return M;
}
