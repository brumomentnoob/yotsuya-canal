// PBR materials, with rain worked into the shaders: soaked wall feet, standing puddles, drip streaks.
import * as THREE from 'three';

export const U = { // uniforms shared by every custom shader
  uTime: { value: 0 }, uNoise: { value: null }, uMap: { value: null }, uMapSize: { value: new THREE.Vector2() }, uFine: { value: 1 },
};

export function patch(mat, { wet = false, puddles = false, rain = true, key }) {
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
      ${puddles ? `normal=normalize(mix(normal,flatN,gPud*.96)); if(${rain ? 'uFine>.5&&' : 'false&&'}gPud>.1){ vec2 r=rings(vWP.xz)*gPud*.22; normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz); }` : ''}`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

export function makeMaterials(T, atlas) {
  const std = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, vertexColors: true, ...o });
  const wet = (t, o) => patch(std(t, o), { wet: true, key: 'wet' }), plain = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const M = {
    block: wet(T.block), mortar: wet(T.mortar), wood: wet(T.wood), beam: wet(T.beam), tin: wet(T.tin, { metalnessMap: T.tin.roughnessMap, metalness: 1 }),
    iron: std(T.iron), dry: std(T.beam), wall: std(T.mortar), floor: std(T.floor), kawara: std(T.kawara, { side: THREE.DoubleSide }), board: std(T.wood), cloth: std(T.cloth, { side: THREE.DoubleSide }),
    asphalt: patch(std(T.asphalt), { puddles: true, key: 'puddle' }), earth: patch(std(T.earth), { puddles: true, key: 'puddle' }), ballast: std(T.ballast),
    glass: std(T.glass, { color: 0x55606a, envMapIntensity: 1.6 }), lit: std(T.glass, { emissive: 0xffb25e, emissiveMap: T.glass.map, emissiveIntensity: .85 }), cool: std(T.glass, { emissive: 0xc9f0dc, emissiveMap: T.glass.map, emissiveIntensity: .8 }),
    sign: plain({ map: atlas, roughness: .55 }), signlit: plain({ map: atlas, roughness: .4, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: .95 }),
    steel: plain({ color: 0x9aa0a4, metalness: .9, roughness: .34 }), black: plain({ color: 0x0b0c0d, roughness: .55 }),
  };
  M.asphalt.normalScale.setScalar(.9);
  M.contact = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying float v; void main(){ v=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor=vec4(0.,0.,0.,.7*v*v); }' });
  return M;
}
