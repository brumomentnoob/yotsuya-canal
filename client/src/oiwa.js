// Oiwa. A sculpt (oiwa.mesh.js, made by tools/oiwa) on a small skeleton, and the shaders that keep her wet: skin, eyes, hair, burial robe.
import * as THREE from 'three';
import data, { HEADER as K } from './oiwa.mesh.js';
import { U } from './materials.js';
import { bake, field, voronoi, draw } from './textures.js';

const V3 = THREE.Vector3, G = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = 'YXZ'; parent.add(g); return g; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, vec = a => `vec3(${a.map(v => v.toFixed(4)).join(',')})`;

// ---------- the sculpt ----------
let cache = null;
/** Undo the packing: every channel is a run of small differences. */
function unpack() {
  if (cache) return cache; const s = atob(data); let at = 0; const next = () => { let n = 0, m = 1, b; do { b = s.charCodeAt(at++); n += (b & 127) * m; m *= 128; } while (b > 127); return n & 1 ? -(n + 1) / 2 : n / 2; };
  const chan = n => { const a = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) a[i] = p += next(); return a; }, tris = n => { const a = new Uint16Array(n); let hw = 0; for (let i = 0; i < n; i++) { const v = hw - next(); a[i] = v; if (v >= hw) hw = v + 1; } return a; }, out = {};
  for (const p of K.parts) {
    const n = p.n, P = [0, 1, 2].map(() => chan(n)), O = [chan(n), chan(n)], pos = new Float32Array(n * 3), nor = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) pos[i * 3 + c] = p.b[c][0] + P[c][i] / 4095 * p.b[c][1]; let x = O[0][i] / 200, y = O[1][i] / 200; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const q = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = q; } const l = 127 / Math.hypot(x, y, z); nor.set([x * l, y * l, z * l, 0], i * 4); }
    out[p.name] = { n, pos, nor, a: Array.from({ length: p.na }, () => chan(n).map(v => v / 31)), id: Array.from({ length: p.nb }, () => chan(n)), w: Array.from({ length: p.nw }, () => chan(n)), hi: tris(p.hi), lo: tris(p.lo) };
  }
  const h = K.hair, N = h.n * h.pt, hp = [0, 1, 2].map(c => chan(N).map(v => h.b[c][0] + v / 4095 * h.b[c][1])), hn = [0, 1, 2].map(() => chan(N)); out.hair = { p: hp, n: hn, kind: chan(h.n), cell: chan(h.n), w: chan(h.n).map(v => v / 1e4), side: chan(h.n) };
  return cache = out;
}
function skinned(part, { ids, extra, flip = 1 }) {
  const g = new THREE.BufferGeometry(), { n } = part, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), ma = new Uint8Array(n * 4), mb = new Uint8Array(n * 4); let { pos, nor } = part;
  for (let i = 0; i < n; i++) { let sum = 0; const w = part.w.map(c => c[i]), id = ids(part, i); for (const v of w) sum += v; let left = 255; for (let k = w.length - 1; k >= 0; k--) { const q = k ? Math.round(w[k] / (sum || 1) * 255) : left; sw[i * 4 + k] = Math.min(left, q); left -= sw[i * 4 + k]; si[i * 4 + k] = id[k]; } const e = extra(part.a, i); ma.set(e.slice(0, 4).map(v => v * 255), i * 4); mb.set([(e[4] || 0) * 255, (e[5] || 0) * 255, 0, 0], i * 4); }
  let hi = part.hi, lo = part.lo; if (flip < 0) { pos = pos.slice(); nor = nor.slice(); for (let i = 0; i < n; i++) { pos[i * 3] *= -1; nor[i * 4] *= -1; } const turn = I => { const o = I.slice(); for (let i = 0; i < o.length; i += 3) { o[i + 1] = I[i + 2]; o[i + 2] = I[i + 1]; } return o; }; hi = turn(hi); lo = turn(lo); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setAttribute('ma', new THREE.BufferAttribute(ma, 4, true)); g.setAttribute('mb', new THREE.BufferAttribute(mb, 4, true));
  g.userData.lod = [new THREE.BufferAttribute(hi, 1), new THREE.BufferAttribute(lo, 1)]; g.setIndex(g.userData.lod[0]); return g;
}
/** Hang a mesh on ordinary groups. Call while they stand in the pose it was sculpted in. */
function rig(parent, geo, mat, bones, y = 0) {
  const m = new THREE.SkinnedMesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; parent.add(m); let top = parent; while (top.parent) top = top.parent; top.updateMatrixWorld(true);
  m.bind(new THREE.Skeleton(bones, bones.map(b => b.matrixWorld.clone().invert().multiply(m.matrixWorld))), new THREE.Matrix4()); return m;
}

// ---------- surfaces ----------
let tex = null;
function surfaces() {
  if (tex) return tex; const n = 512, big = field(n, 4, 4, 4, 401), mid = field(n, 16, 16, 3, 402), fine = field(n, 128, 128, 1, 403), warp = field(n, 6, 6, 3, 404), w2 = field(n, 5, 5, 4, 405), pores = voronoi(n, 128, 128, 406), lines = voronoi(n, 58, 58, 407);
  const skin = bake(n, 1.25, (u, v, i, o) => { // pores, the diamond creases between them, and veins just under the surface
    const p = smooth(.34, .1, pores.f1[i]) * (.4 + pores.id[i] * .6), cr = smooth(.10, .0, lines.f2[i] - lines.f1[i]) * .5, vein = smooth(.016, .003, Math.abs(warp[i] - .5)) * smooth(.42, .56, w2[i]) + smooth(.009, .002, Math.abs(w2[i] - .47)) * .5, m = .84 + big[i] * .16 + (mid[i] - .5) * .16, k = 1 - p * .3 - cr * .16;
    o.h = .5 + (mid[i] - .5) * .35 + (fine[i] - .5) * .10 - p * .22 - cr * .16 + vein * .07; o.r = m * k * (1 - vein * .34); o.g = m * k * (1 - vein * .22); o.b = m * k * (1 - vein * .04); o.a = 1; o.rough = .35 + mid[i] * .4 + p * .25; });
  const hair = draw(1024, 512, (g, W, H) => { // four clumps of wet strands, each running down to nothing. r: which way a strand is facing, g: cover
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); let r = 3; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; g.lineCap = 'round'; const strand = (x0, x1, l, w, bend) => { const seg = 22; for (let k = 0; k < seg; k++) { const a = k / seg, b = (k + 1.15) / seg, X = t => x0 + (x1 - x0) * t * t * (3 - 2 * t) + Math.sin(t * 5 + bend) * 5 * t, ww = Math.max(.35, w * (1 - a * .82)); g.lineWidth = ww; g.strokeStyle = `rgb(${20 + bend * 37 | 0},255,0)`; g.beginPath(); g.moveTo(X(a), a * l); g.lineTo(X(b), Math.min(l, b * l)); g.stroke(); } };
    for (let c = 0; c < 4; c++) { const L = c * 256 + 24, w = 208, tips = [.2, .38, .55, .8].slice(0, 2 + c % 3).map(t => t + (R() - .5) * .1); for (let i = 0; i < 120; i++) { const u = R(), tip = tips[R() * tips.length | 0], out = R() < .14; strand(L + w * u, L + w * (out ? u * 1.0 : tip + (u - tip) * .16), H * (out ? .45 + R() * .5 : .74 + R() * .26), out ? 1.1 + R() * 1.2 : 1.7 + R() * 2.9, R() * 6.2); } }
  }, false); hair.anisotropy = 8;
  return tex = { skin, hair };
}
const VARY = 'varying vec3 vRP,vRN; varying vec4 vMa; varying vec2 vMb;', FRAME = `mat3 frameOf(vec3 e,vec3 n,vec2 uv){ vec3 q0=dFdx(e),q1=dFdy(e); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,n),b=cross(n,q0),t=a*s0.x+b*s1.x,w=a*s0.y+b*s1.y; float d=max(dot(t,t),dot(w,w)),k=d==0.?0.:inversesqrt(d); return mat3(t*k,w*k,n); }`;
// thin places let light through and red comes round the edge of a shadow further than blue does. Then the brightest patches are eased down, so a lantern held to her cheek still shows bone.
const LIT = THREE.ShaderChunk.lights_physical_pars_fragment.replace(/reflectedLight\.directDiffuse \+= irradiance \* diffuseBRDF \* \( 1\.0 - F \);/, `$&
  #ifdef SOAK
    float nl=dot(geometryNormal,directLight.direction); vec3 wr=saturate((vec3(nl)+vec3(.42,.17,.12))/vec3(1.42,1.17,1.12)); reflectedLight.directDiffuse+=directLight.color*max(wr*wr-vec3(dotNL),0.)*diffuseBRDF*vec3(1.,.55,.5);
    float th=pow(saturate(dot(geometryViewDir,-normalize(directLight.direction+geometryNormal*.35))),3.)*gThin; reflectedLight.directDiffuse+=directLight.color*th*vec3(.16,.035,.02);
  #endif`);
const EASE = `float lum=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); outgoingLight=lum<1e4?outgoingLight*(lum>.42?(.42+(lum-.42)/(1.+(lum-.42)*1.5))/lum:1.):vec3(0.);\n#include <opaque_fragment>`;
const RIM = (k, a) => `float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.4); outgoingLight+=mix(vec3(.028,.062,.074),vec3(.085,.03,.012),smoothstep(-.35,.5,normal.x))*fr*${a}*${k}*gRim;\n`;

function living(mat, key, frag, o = {}) { // everything that hangs on the skeleton
  mat.defines = { ...mat.defines, ...(o.soak ? { SOAK: '' } : {}), ...(o.rich ? { RICH: '' } : {}) };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNoise: U.uNoise, uTime: U.uTime, uWater: U.uWater }, o.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 ma; attribute vec4 mb; ${VARY}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP=position; vRN=normal; vMa=ma; vMb=mb.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${VARY} uniform sampler2D uNoise,tMap,tNor; uniform float uTime,uWater; vec2 gWr=vec2(0.); float gRim=1.,gThin=0.,gRough=.5,gBump=1.; vec2 gUv=vec2(0.); ${FRAME}`)
      .replace('#include <lights_physical_pars_fragment>', LIT).replace('#include <map_fragment>', frag).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', o.bump === false ? '' : `vec3 tn=texture2D(tNor,gUv).xyz*2.-1.; tn.xy=tn.xy*gBump+gWr; normal=normalize(frameOf(-vViewPosition,normal,gUv)*tn);`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;').replace('#include <aomap_fragment>', 'float occ=mix(.22,1.,vMa.x); reflectedLight.indirectDiffuse*=occ; reflectedLight.indirectSpecular*=occ*occ; reflectedLight.directSpecular*=mix(.25,1.,vMa.x)*mix(.06,1.,gRim); reflectedLight.directDiffuse*=mix(.5,1.,vMa.x);\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect*=gCoat; clearcoatSpecularIndirect*=gCoat*occ;\n#endif')
      .replace('#include <opaque_fragment>', RIM((o.rim ?? 1).toFixed(2), 'vMa.x') + EASE).replace('gThin=0.,', 'gThin=0.,gCoat=1.,');
  };
  mat.customProgramCacheKey = () => key; return mat;
}
const HEADS = `vec3 hp=vRP-${vec(K.HEAD)};`, EYES = K.EYE.map(e => vec(e));
const SKIN = `
  ${HEADS} gUv=vec2(atan(vRP.x,vRP.z-.012)*.63662,vRP.y*8.); vec4 sk=texture2D(tMap,gUv); vec3 n1=texture2D(uNoise,vec2(gUv.x*.25,vRP.y*2.3)).rgb, n2=texture2D(uNoise,vec2(gUv.x*.75+.3,vRP.y*7.)).rgb;
  if(vMa.w>.97){ diffuseColor.rgb=vec3(.011); gRough=.95; gRim=0.; gCoat=0.; } else {
  float dec=vMa.y+(n2.r-.5)*.34+(sk.g-.72)*.35, face=smoothstep(.01,.05,hp.z)*step(-.13,hp.y);
  vec3 c=mix(vec3(.43,.40,.315),vec3(.33,.36,.33),smoothstep(.38,.62,n1.r)); c=mix(c,vec3(.27,.17,.19),smoothstep(.5,.72,n1.g)*.62); c=mix(c,vec3(.36,.34,.18),smoothstep(.56,.72,n2.g)*.35); c*=mix(vec3(1.),sk.rgb*1.5,.85);
  float eL=length((hp-${EYES[0]})*vec3(1.,1.15,.7)), eR=length((hp-${EYES[1]})*vec3(1.,1.15,.7)), ring=max(smoothstep(.034,.013,eL),smoothstep(.036,.0135,eR)); c*=mix(vec3(1.),vec3(.30,.17,.21),ring*.86); // sleepless, and then some
  float bruise=smoothstep(.10,.34,dec); c=mix(c,mix(vec3(.21,.09,.13),vec3(.25,.235,.09),smoothstep(.44,.6,n2.b*.5+n1.r*.5)),bruise*.82);
  c=mix(c,vec3(.44,.35,.19),smoothstep(.30,.37,dec)*(1.-smoothstep(.39,.45,dec))*.75); float raw=smoothstep(.41,.50,dec); c=mix(c,mix(vec3(.17,.028,.024),vec3(.075,.012,.016),smoothstep(.35,.65,sk.b+n2.g-.55)),raw*.94); c=mix(c,vec3(.022,.009,.010),smoothstep(.66,.80,dec)*.92);
  float lip=smoothstep(.1,.42,vMa.z), inn=smoothstep(.6,.85,vMa.z); c=mix(c,mix(vec3(.125,.055,.065),vec3(.055,.03,.045),n2.r),lip*.8); c=mix(c,vec3(.030,.005,.006),inn);
  float run=smoothstep(.50,.66,texture2D(uNoise,vec2(gUv.x*1.5,vRP.y*.55)).g); c*=mix(vec3(1.),vec3(.42,.36,.31),run*.62*smoothstep(-.02,.06,hp.y+.05*n1.r)); c*=mix(vec3(1.),vec3(.5,.45,.38),smoothstep(.45,.65,n1.b)*smoothstep(-.10,-.2,hp.y)*.8); // what has dried on her
  float root=smoothstep(.18,.52,vMa.w+(texture2D(uNoise,vec2(gUv.x*9.,vRP.y*1.1)).b-.5)*.55); c=mix(c,vec3(.011,.0105,.0115),root*step(.02,vMa.w));
  c*=mix(vec3(.30,.17,.16),vec3(1.),smoothstep(.0,.85,vMa.x)); diffuseColor.rgb=c;
  float slick=smoothstep(.45,.62,texture2D(uNoise,vec2(gUv.x*.5+.1,vRP.y*1.3+.2)).r+.12*face)*smoothstep(.45,.95,vMa.x); gRough=mix(mix(.78,.52,sk.r),.27,slick*.85); gRough=mix(gRough,.30,raw); gRough=mix(gRough,.17,max(vMb.x,lip*.6)); gRough=mix(gRough,.95,root); gCoat=max(slick*.55,max(vMb.x,raw*.7))*(1.-root); gRim=1.-root; gThin=vMb.y*(1.-inn); gBump=mix(.85,1.5,raw)*(1.-inn); }`;
const FLESH = `
  gUv=vec2(vRP.x*8.+vRP.z*3.,vRP.y*8.); vec4 sk=texture2D(tMap,gUv); vec3 n1=texture2D(uNoise,vRP.xy*vec2(5.,2.4)+vRP.z).rgb; float nail=smoothstep(.35,.7,vMa.y), tip=smoothstep(-.10,-.21,vRP.y);
  vec3 c=mix(vec3(.40,.375,.30),vec3(.29,.31,.30),smoothstep(.4,.6,n1.r)); c=mix(c,vec3(.23,.14,.17),smoothstep(.5,.7,n1.g)*.6); c*=mix(vec3(1.),sk.rgb*1.5,.85); c=mix(c,vec3(.085,.055,.062),tip*.82); c=mix(c,mix(vec3(.10,.085,.055),vec3(.02,.014,.012),smoothstep(.4,.6,n1.b)),nail);
  c*=mix(vec3(.28,.16,.15),vec3(1.),smoothstep(.0,.8,vMa.x)); c*=mix(1.,.45,smoothstep(.55,.7,n1.r)); diffuseColor.rgb=c; float slick=smoothstep(.45,.62,n1.b)*vMa.x; gRough=mix(mix(.75,.5,sk.r),.27,slick*.8); gRough=mix(gRough,.25,nail); gCoat=max(slick*.6,nail*.8); gThin=vMb.y; gBump=.9*(1.-nail);`;
const SHROUD = `
  vec3 an=abs(vRN); gUv=(an.x>an.z?vRP.zy:vRP.xy)*vec2(5.2,5.2); vec4 wv=texture2D(tMap,gUv); vec3 n1=texture2D(uNoise,vRP.xy*vec2(1.3,.55)+vRP.z*.7).rgb, n2=texture2D(uNoise,vec2(vRP.x*2.4+vRP.z*1.9,vRP.y*.42)).rgb;
  float dn=texture2D(uNoise,vec2(atan(vRP.x,vRP.z)*.5,vRP.y*.35-uTime*.05)).g*.8+texture2D(uNoise,vRP.xz*3.+uTime*.02).b*.2, dk=smoothstep(-1.2,-.46,vRP.y); if(dn>dk+.18) discard; // the dead have no feet
  float tear=texture2D(uNoise,vec2(atan(vRP.x,vRP.z)*1.6+vRP.x*2.,vRP.y*.8+.4)).r; if(vMa.y*.5+smoothstep(.0,1.,vMa.y)*.22>tear+.06) discard; if(texture2D(uNoise,vRP.xy*2.1+vRP.z*2.3+.17).r>.755&&vRP.y<.1) discard;
  float soak=clamp(smoothstep(.05,-.55,vRP.y+(n2.r-.5)*.5)*.75+smoothstep(.16,.34,vRP.y+(n2.g-.5)*.12)*.75,0.,1.); vec3 c=vec3(.225,.237,.226)*mix(vec3(1.),wv.rgb*1.7,.55);
  c=mix(c,vec3(.135,.112,.074),smoothstep(.36,.56,n1.r)*.85); c=mix(c,vec3(.05,.042,.030),smoothstep(.46,.62,n1.g+.14*soak)*.85); c=mix(c,vec3(.075,.028,.02),smoothstep(.58,.70,n2.g+.22*smoothstep(.12,.0,length(vRP.xy-vec2(.055,.15)))-.02)*smoothstep(-.05,.2,vRP.y)*.85); // grave dirt, canal, and what she coughed up
  c*=mix(vec3(1.),vec3(.44,.47,.50),soak*.8); c*=mix(.35,1.,dk); c*=mix(vec3(.13,.12,.13),vec3(1.),smoothstep(.05,.9,vMa.x)); diffuseColor.rgb=c;
  #ifdef RICH
  { vec2 q=vec2(gUv.x*.26+gUv.y*.10,gUv.y*.085-gUv.x*.05); float e=.006, h=texture2D(uNoise,q).r+.5*texture2D(uNoise,q*2.7+.3).g; gWr=vec2(h-texture2D(uNoise,q+vec2(e,0.)).r-.5*texture2D(uNoise,(q+vec2(e,0.))*2.7+.3).g,h-texture2D(uNoise,q+vec2(0.,e)).r-.5*texture2D(uNoise,(q+vec2(0.,e))*2.7+.3).g)*vec2(7.,3.5); } // soaked linen clings in small creases
  #endif
  gRough=mix(.92,.36,soak*smoothstep(.35,.6,n1.b)); gCoat=soak*.35; gBump=mix(1.1,.5,soak);`;

/** level 2: desktop. 1: Mobile / Battery. 0: the lowest setting. Each keeps the sculpt and drops lighting terms. */
function skinMaterials(T, level) {
  const { skin } = surfaces(), rich = level > 1, base = { emissive: 0x141d20, emissiveIntensity: .13 }, mk = (o = {}) => rich ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: .8, clearcoatRoughness: .2, ...o }) : new THREE.MeshStandardMaterial({ ...base });
  const maps = t => ({ tMap: { value: t.map }, tNor: { value: t.normalMap } }), opt = t => ({ uniforms: maps(t), soak: level > 0, bump: level > 0, rich });
  const cloth = living(rich ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: .5, clearcoatRoughness: .35, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ ...base, side: THREE.DoubleSide }), 'oiwaCloth' + level, SHROUD, { ...opt(T.cloth), soak: false, rim: .7 });
  return { skin: living(mk(), 'oiwaSkin' + level, SKIN, opt(skin)), flesh: living(mk(), 'oiwaFlesh' + level, FLESH, opt(skin)), cloth };
}
/** Hers is the good eye and the other one. */
function eyeMaterial(bad) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: .22, clearcoat: 1, clearcoatRoughness: .03, emissive: 0x0b1010, emissiveIntensity: .5 }), uBad = { value: bad ? 1 : 0 };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uNoise: U.uNoise, uBad }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=normalize(position);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vE; uniform sampler2D uNoise; uniform float uBad;').replace('#include <map_fragment>', `
      float r=acos(clamp(vE.z,-1.,1.)), a=atan(vE.y,vE.x); vec3 n=texture2D(uNoise,vec2(a*.6366,r*.35+uBad*.3)).rgb; float vein=smoothstep(.035,.0,abs(n.r-.5))*smoothstep(.34,.95,r);
      vec3 c=mix(vec3(.30,.27,.19),vec3(.115,.05,.035),smoothstep(.42,1.05,r+(n.g-.5)*.5)); c=mix(c,vec3(.13,.012,.010),vein*.85); c=mix(c,vec3(.05,.03,.028),smoothstep(.75,1.3,r));
      float iris=smoothstep(.385,.36,r); vec3 ic=mix(vec3(.085,.075,.06),vec3(.018,.015,.014),smoothstep(.25,.37,r)); ic+=.03*n.b; c=mix(c,ic,iris); c=mix(c,vec3(.0015),smoothstep(.135,.115,r)); // small, and the pupil smaller
      vec3 milk=mix(vec3(.235,.25,.235),vec3(.13,.05,.045),smoothstep(.3,.95,r+(n.g-.5)*.7)); milk=mix(milk,vec3(.07,.075,.075),smoothstep(.40,.33,r)*.55); milk=mix(milk,vec3(.15,.012,.01),vein*.8); c=mix(c,milk,uBad); diffuseColor.rgb=c;`).replace('#include <opaque_fragment>', EASE); };
  m.customProgramCacheKey = () => 'oiwaEye'; return m;
}
function hairMaterial(level, un) {
  const { hair } = surfaces(), m = level > 1 ? new THREE.MeshPhysicalMaterial({ color: 0x060607, roughness: .5, clearcoat: .22, clearcoatRoughness: .3, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ color: 0x0a0a0c, side: THREE.DoubleSide }); // phones: strands overlap a lot, so each has to be cheap
  const move = `#include <begin_vertex>
    float hk=hang.x*hang.x, loose=smoothstep(.02,.17,hang.x); transformed=mix(transformed,uTurn*transformed,loose); transformed.x+=uPart*hang.z*.075*(1.-smoothstep(.25,.42,hang.x))*loose; transformed+=uLag*hk*1.4;
    float sw=hang.x*(1.-.45*uUnder); transformed.x+=(sin(uTime*1.7+hang.y+hang.x*6.)*.028+sin(uTime*(.8+uUnder)+hang.y*3.)*.05*uUnder)*sw; transformed.z+=(cos(uTime*1.3+hang.y*2.+hang.x*5.)*.026+uUnder*.05*sin(uTime*1.1+hang.y))*sw; transformed.y+=uUnder*hk*(.30+.12*sin(uTime*.9+hang.y));`, head = '#include <common>\nattribute vec3 hang; uniform float uTime,uPart,uUnder; uniform vec3 uLag; uniform mat3 uTurn;', give = s => Object.assign(s.uniforms, { uTime: U.uTime, tHair: { value: hair } }, un);
  m.alphaToCoverage = level > 1; const wet = level > 1 ? '' : 'outgoingLight+=reflectedLight.directDiffuse*pow(hr,6.)*2.6; '; m.onBeforeCompile = s => { give(s); s.vertexShader = s.vertexShader.replace('#include <common>', head + ' attribute vec2 card; attribute vec3 across; varying vec2 vC; varying vec3 vAc; varying float vHg;').replace('#include <begin_vertex>', move + ' vC=card; vHg=hang.x; vAc=normalMatrix*across;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC; varying vec3 vAc; varying float vHg; uniform sampler2D tHair; float hr=0.,gRim=1.;').replace('#include <map_fragment>', `vec4 h=texture2D(tHair,vC); hr=clamp(h.r/max(h.g,.08),0.,1.); vec2 px=fwidth(vC)*vec2(1024.,512.); float far=max(0.,log2(max(px.x,px.y))); float a=h.g*(1.+far*.55); a=clamp((a-.42)/max(fwidth(a),.08)+.5,0.,1.); if(a<${level > 1 ? '.06' : '.5'}) discard; diffuseColor.a=${level > 1 ? 'a' : '1.'}; diffuseColor.rgb*=.55+hr*1.1; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.5,1.2,1.),smoothstep(.3,.7,vHg));`)
      .replace('#include <normal_fragment_maps>', 'normal=normal+vAc*((hr-.5)*1.7); normal=dot(normal,normal)<1e-4?normalize(vViewPosition):normalize(normal);').replace('#include <opaque_fragment>', RIM('.16', '(hr*hr*1.6)') + wet + EASE); };
  m.customProgramCacheKey = () => 'oiwaHair' + level; const strands = (o, key) => { // her shadow has strands too: one for the moon, one for a lantern
    o.onBeforeCompile = s => { give(s); s.vertexShader = s.vertexShader.replace('#include <common>', head + ' attribute vec2 card; varying vec2 vC;').replace('#include <begin_vertex>', move + ' vC=card;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC; uniform sampler2D tHair;').replace('#include <map_fragment>', 'if(texture2D(tHair,vC).g<.4) discard;'); }; o.customProgramCacheKey = () => key; return o; };
  return { m, depth: strands(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), 'oiwaHairDepth'), far: strands(new THREE.MeshDistanceMaterial({ side: THREE.DoubleSide }), 'oiwaHairFar') };
}
function hairGeometry(light) {
  const { p, n, kind, cell, w, side } = unpack().hair, S = K.hair.pt, P = [], N = [], H = [], C = [], A = [], I = [], a = new V3(), b = new V3(), t = new V3(), nn = new V3(), x = new V3(), [hx, hy, hz] = K.HEAD, step = light ? 2 : 1;
  const at = (v, i) => v.set(p[0][i] - hx, p[1][i] - hy, p[2][i] - hz);
  const order = Array.from({ length: K.hair.n }, (_, s) => { let d = 0; for (let k = 2; k < S; k++) d += Math.hypot(p[0][s * S + k], p[2][s * S + k] - .02); return [s, d]; }).sort((q, w) => w[1] - q[1]); // outermost first, so what they cover is never shaded
  for (const [s] of order) {
    if (light && s % 2 && kind[s] !== 1) continue; const wide = w[s] * (light ? 1.55 : 1.12), ph = s * 2.399 % 6.283; let len = 0, first = true;
    const ks = []; for (let k = 0; k < S; k += step) { ks.push(Math.min(S - 1, k === S - step ? S - 1 : k)); if (k > 0 && k < S - step) { at(a, s * S + k - step); at(b, s * S + k); at(t, s * S + k + step); nn.subVectors(b, a).normalize(); t.sub(b).normalize(); if (nn.dot(t) < (light ? .95 : .985)) { if (ks.at(-2) === k - step) ks.splice(-1, 0, k - step / 2); ks.push(k + step / 2); } } } // an extra step wherever it bends
    const curve = (v, k) => { const i = Math.floor(k), f = k - i; if (!f) return at(v, s * S + i); const q = [-1, 0, 1, 2].map(o => s * S + Math.min(S - 1, Math.max(0, i + o))); return v.set(...[0, 1, 2].map(c => (9 * (p[c][q[1]] + p[c][q[2]]) - p[c][q[0]] - p[c][q[3]]) / 16 - K.HEAD[c])); };
    for (const k of ks) { const i = s * S + Math.round(k); curve(a, k); if (!first) len += a.distanceTo(b); curve(t, Math.min(S - 1, k + .5)); curve(b, Math.max(0, k - .5)); t.sub(b).normalize(); b.copy(a); nn.set(n[0][i], n[1][i], n[2][i]).normalize(); t.lengthSq() < .1 && t.set(0, -1, 0); if (nn.lengthSq() < .1) nn.set(0, 0, 1); x.crossVectors(t, nn); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const v = k / (S - 1), ww = wide * (.62 + .38 * Math.min(1, v * 7)) * (1 - .35 * v) * .5, q = P.length / 3, part = kind[s] === 2 || at(t, s * S).z > .03 ? side[s] : 0;
      for (const e of [-1, 1]) { P.push(a.x + x.x * ww * e, a.y + x.y * ww * e, a.z + x.z * ww * e); N.push(nn.x + x.x * e * .5, nn.y + x.y * e * .5, nn.z + x.z * e * .5); A.push(x.x, x.y, x.z); H.push(len, ph, part); C.push((cell[s] + (e < 0 ? .02 : .98)) / 4, 1 - (kind[s] === 1 ? .35 + v * .65 : v)); }
      if (!first) I.push(q - 2, q, q - 1, q - 1, q, q + 1); first = false; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('hang', new THREE.Float32BufferAttribute(H, 3)); g.setAttribute('card', new THREE.Float32BufferAttribute(C, 2)); g.setAttribute('across', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I); return g;
}
/** Stained black, as a married woman's were, and not all there. */
function teeth(jaw, head) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x2a1d12, roughness: .3, clearcoat: .8, clearcoatRoughness: .15 }), geo = new THREE.SphereGeometry(1, 10, 8), O = new THREE.Object3D(), row = (parent, off, up) => { const at = up ? [-3.5, -2.5, -1.5, -.5, .5, 1.5, 3.5] : [-3, -2, -1, 0, 2, 3], q = new THREE.InstancedMesh(geo, m, at.length); at.forEach((i, k) => { const x = i * .0040, r = Math.sin(i * 12.9 + (up ? 1 : 4)) * .5; O.position.set(x - off[0], (up ? -.0612 : -.0728) + r * .0012 - off[1], (up ? .0785 : .0765) - x * x * 24 - off[2]); O.rotation.set(up ? .12 : -.12, -x * 26, r * .22); O.scale.set(.00205, (up ? .0068 : .0050) + r * .0012, .0019); O.updateMatrix(); q.setMatrixAt(k, O.matrix); }); q.frustumCulled = false; parent.add(q); return q; };
  row(head, [0, 0, 0], true); row(jaw, K.HINGE, false); return m;
}

/** A hand on jointed fingers. side 1: her left. Returns the same handles the poses use. */
function handOn(wrist, elbow, mats, side = 1) {
  const h = G(wrist), f = K.FING.map(([x, y, r, L]) => { const a = G(h, x * side, y, 0); a.rotation.z = r * side; return [a, G(a, 0, -L, 0)]; }), geo = skinned(unpack().hand, { flip: side, ids: (p, i) => p.id.map(c => c[i]), extra: (a, i) => [a[0][i], a[1][i], 0, 0, 0, a[2][i]] });
  return { h, f, mesh: rig(h, geo, mats.flesh, [elbow, h, ...f.flat()]) };
}
/** Skull to hem: the groups the poses move, and the meshes that follow them. */
export function buildOiwa(T, root) {
  const D = unpack(), sets = {}, level = q => q === 'high' || q === 'medium' ? 2 : q === 'low' ? 0 : 1, set = l => sets[l] ||= { ...skinMaterials(T, l), hair: hairMaterial(l, un) }; let now = 2;
  const un = { uLag: { value: new V3() }, uPart: { value: 0 }, uUnder: { value: 0 }, uTurn: { value: new THREE.Matrix3() } }, R = {}, body = G(root), mats = set(2);
  R.chest = G(body, 0, 1.2, 0); R.neck = G(R.chest, ...K.NECK); R.head = G(R.neck, ...K.HEAD.map((v, i) => v - K.NECK[i])); const jaw = R.jaw = G(R.head, ...K.HINGE);
  R.arms = [-1, 1].map(s => { const sh = G(R.chest, s * .16, .235, 0), el = G(sh, 0, -.27, 0), wr = G(el, 0, -.26, 0); sh.rotation.z = s * K.ARM; return { s, sh, el, wr }; });
  const [r, l] = R.arms, bust = rig(R.chest, skinned(D.bust, { ids: () => [0, 1, 2, 3], extra: (a, i) => a.map(c => c[i]) }), mats.skin, [R.chest, R.neck, R.head, jaw]), robe = rig(body, skinned(D.robe, { ids: (p, i) => [0, 1, p.id[0][i], p.id[1][i]], extra: (a, i) => [a[0][i], a[1][i], 0, 0] }), mats.cloth, [body, R.chest, r.sh, r.el, l.sh, l.el], 1.2);
  const hands = R.arms.map(a => { const h = handOn(a.wr, a.el, mats, a.s); a.f = h.f; return h.mesh; });
  R.eyes = K.EYE.map((e, i) => { const g = G(R.head, ...e), m = new THREE.Mesh(new THREE.SphereGeometry(K.ER, 32, 24), eyeMaterial(i === 0)); m.receiveShadow = true; g.add(m); return g; }); teeth(jaw, R.head);
  R.hairG = G(R.head); R.hair = new THREE.Mesh(hairGeometry(false), mats.hair.m); R.hair.customDepthMaterial = mats.hair.depth; R.hair.customDistanceMaterial = mats.hair.far; R.hair.castShadow = true; R.hair.receiveShadow = true; R.hair.frustumCulled = false; R.hairG.add(R.hair); R.hair.renderOrder = -2; bust.renderOrder = -1; const geos = [R.hair.geometry, null];
  Object.assign(R.hair.userData, { lag: un.uLag.value, part: un.uPart, under: un.uUnder, turn: un.uTurn, jaw: { get value() { return jaw.userData.k || 0; }, set value(v) { jaw.userData.k = v; jaw.rotation.x = Math.min(1.35, v) * .42; jaw.position.z = K.HINGE[2] - v * .004; } } });
  /** Fewer triangles, strands and lighting terms for phones; the same face. */
  const quality = q => { const n = level(q); if (n === now) return false; now = n; const m = set(n), light = n < 2 ? 1 : 0; bust.material = m.skin; robe.material = m.cloth; hands.forEach(h => { h.material = m.flesh; }); extra.forEach(h => { h.material = m.flesh; h.geometry.setIndex(h.geometry.userData.lod[light]); }); for (const o of [bust, robe, ...hands]) o.geometry.setIndex(o.geometry.userData.lod[light]); R.hair.geometry = geos[light] ||= hairGeometry(true); R.hair.material = m.hair.m; R.hair.customDepthMaterial = m.hair.depth; R.hair.customDistanceMaterial = m.hair.far; return true; }, extra = [];
  return { R, body, quality, /** another of her hands, for the lens */ hand(parent) { const el = G(parent, 0, .26, 0), h = handOn(parent, el, set(now), 1); extra.push(h.mesh); h.mesh.geometry.setIndex(h.mesh.geometry.userData.lod[now < 2 ? 1 : 0]); return h; } };
}
/** Wet hair an inch from the glass. */
export function lensHair() {
  const P = [], C = [], I = [], r = i => { const v = Math.sin(i * 57.3 + 4) * 43758.5; return v - Math.floor(v); };
  for (let s = 0; s < 34; s++) { let x = (r(s) - .5) * .72; const thin = Math.abs(x) < .1; if (thin && r(s + 300) > .16) x += Math.sign(x || 1) * .115; const w = Math.abs(x) < .1 ? .008 : .03 + r(s + 500) * .045, len = .40 + r(s + 700) * .32, bend = (r(s + 900) - .5) * .08 - x * .12, z = -.19 - r(s + 1100) * .035, c = r(s + 40) * 4 | 0; for (let k = 0; k <= 8; k++) { const t = k / 8, b = P.length / 3, cx = x + bend * t * t + Math.sin(t * 5 + s) * .005; P.push(cx - w, .29 - t * len, z, cx + w, .29 - t * len, z); C.push((c + .02) / 4, 1 - t, (c + .98) / 4, 1 - t); if (k) I.push(b - 2, b, b - 1, b - 1, b, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(C, 2)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tHair: { value: surfaces().hair } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D tHair; void main(){ vec4 h=texture2D(tHair,v); float a=clamp((h.g-.42)/max(fwidth(h.g),.08)+.5,0.,1.); if(a<.5) discard; float s=min(1.,h.r/max(h.g,.08)); gl_FragColor=vec4(vec3(.0022,.0028,.0034)+vec3(.010,.013,.016)*pow(s,3.)*smoothstep(.1,.6,v.y),1.); }' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
}
