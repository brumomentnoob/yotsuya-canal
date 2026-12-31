// A sculpted body on one skeleton. Meshes come packed from tools/sculpt; every corner is carried by up to four bones, so nothing is a piece stuck to another piece.
import * as THREE from 'three';
import { U } from './materials.js';
import { draw } from './textures.js';

const V3 = THREE.Vector3, kept = new Map();
export const G = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = 'YXZ'; p.add(g); return g; };
export const vec = a => `vec3(${a.map(v => v.toFixed(4)).join(',')})`;

// ---------- unpacking ----------
/** Every channel is a run of small differences. mod: { default, HEADER }. */
export function unpack(mod) {
  if (kept.has(mod)) return kept.get(mod); const K = mod.HEADER, s = atob(mod.default); let at = 0; const next = () => { let n = 0, m = 1, b; do { b = s.charCodeAt(at++); n += (b & 127) * m; m *= 128; } while (b > 127); return n & 1 ? -(n + 1) / 2 : n / 2; };
  const chan = n => { const a = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) a[i] = p += next(); return a; }, tris = n => { const a = new Uint16Array(n); let hw = 0; for (let i = 0; i < n; i++) { const v = hw - next(); a[i] = v; if (v >= hw) hw = v + 1; } return a; }, out = { K };
  for (const p of K.parts) {
    const n = p.n, P = [0, 1, 2].map(() => chan(n)), O = [chan(n), chan(n)], pos = new Float32Array(n * 3), nor = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) pos[i * 3 + c] = p.b[c][0] + P[c][i] / 4095 * p.b[c][1]; let x = O[0][i] / 200, y = O[1][i] / 200; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const q = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = q; } const l = 127 / Math.hypot(x, y, z); nor.set([x * l, y * l, z * l, 0], i * 4); }
    out[p.name] = { n, pos, nor, a: Array.from({ length: p.na }, () => chan(n).map(v => v / 15)), id: Array.from({ length: 4 }, () => chan(n)), w: Array.from({ length: 4 }, () => chan(n)), hi: tris(p.hi), lo: tris(p.lo) };
  }
  if (K.hair) { const h = K.hair, N = h.n * h.pt; out.hair = { p: [0, 1, 2].map(c => chan(N).map(v => h.b[c][0] + v / 4095 * h.b[c][1])), n: [0, 1, 2].map(() => chan(N)), kind: chan(h.n), cell: chan(h.n), w: chan(h.n).map(v => v / 1e4), side: chan(h.n) }; }
  kept.set(mod, out); return out;
}
/** side -1 mirrors it: her left hand becomes her right. swap(bone) says which bone the mirrored side hangs on. */
export function skinned(part, { side = 1, swap = b => b } = {}) {
  const g = new THREE.BufferGeometry(), { n } = part, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), ma = new Uint8Array(n * 4), mb = new Uint8Array(n * 4); let { pos, nor, hi, lo } = part;
  for (let i = 0; i < n; i++) { let sum = 0; for (let k = 0; k < 4; k++) sum += part.w[k][i]; let left = 255; for (let k = 3; k >= 0; k--) { const q = k ? Math.min(left, Math.round(part.w[k][i] / (sum || 1) * 255)) : left; sw[i * 4 + k] = q; left -= q; si[i * 4 + k] = swap(part.id[k][i]); } for (let k = 0; k < 4; k++) { ma[i * 4 + k] = (part.a[k]?.[i] || 0) * 255; mb[i * 4 + k] = (part.a[k + 4]?.[i] || 0) * 255; } }
  if (side < 0) { pos = pos.slice(); nor = nor.slice(); for (let i = 0; i < n; i++) { pos[i * 3] *= -1; nor[i * 4] *= -1; } const turn = I => { const o = I.slice(); for (let i = 0; i < o.length; i += 3) { o[i + 1] = I[i + 2]; o[i + 2] = I[i + 1]; } return o; }; hi = turn(hi); lo = turn(lo); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setAttribute('ma', new THREE.BufferAttribute(ma, 4, true)); g.setAttribute('mb', new THREE.BufferAttribute(mb, 4, true));
  g.userData.lod = [new THREE.BufferAttribute(hi, 1), new THREE.BufferAttribute(lo, 1)]; g.setIndex(g.userData.lod[0]); return g;
}
/** Hang a mesh on ordinary groups. Call while they stand in the pose it was sculpted in. */
export function rig(parent, geo, mat, bones) {
  const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; parent.add(m); let top = parent; while (top.parent) top = top.parent; top.updateMatrixWorld(true);
  m.bind(new THREE.Skeleton(bones, bones.map(b => b.matrixWorld.clone().invert().multiply(m.matrixWorld))), new THREE.Matrix4()); return m;
}
/** The joints of a sculpted hand, in the form hand.js wants. */
export function handOf(D, part, joints, side) { return { g: skinned(D[part], { side }), B: joints.map(([p, q, up]) => ({ p: new V3(p[0] * side, p[1], p[2]), q: new THREE.Quaternion(q[0], q[1] * side, q[2] * side, q[3]), up })) }; }

// ---------- surfaces ----------
const VARY = 'varying vec3 vRP,vRN; varying vec4 vMa,vMb;';
// thin places let light through and red comes round the edge of a shadow further than blue does
const LIT = THREE.ShaderChunk.lights_physical_pars_fragment.replace(/reflectedLight\.directDiffuse \+= irradiance \* diffuseBRDF \* \( 1\.0 - F \);/, `$&
  #ifdef SOAK
    float nl=dot(geometryNormal,directLight.direction); vec3 wr=saturate((vec3(nl)+gSoak)/(1.+gSoak)); reflectedLight.directDiffuse+=directLight.color*max(wr*wr-vec3(dotNL),0.)*diffuseBRDF*vec3(1.,.55,.5);
    float th=pow(saturate(dot(geometryViewDir,-normalize(directLight.direction+geometryNormal*.35))),3.)*gThin; reflectedLight.directDiffuse+=directLight.color*th*vec3(.16,.035,.02);
  #endif`);
/** the brightest patches are eased down, so a lantern held to a cheek still shows bone */
export const EASE = 'float lum=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); outgoingLight=lum<1e4?outgoingLight*(lum>.42?(.42+(lum-.42)/(1.+(lum-.42)*1.5))/lum:1.):vec3(0.);\n#include <opaque_fragment>';
export const RIM = (k, a) => `float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.4); outgoingLight+=mix(vec3(.028,.062,.074),vec3(.085,.03,.012),smoothstep(-.35,.5,normal.x))*fr*${a}*${k}*gRim;\n`;
/** Everything that hangs on a skeleton. frag paints it: it may set gRough, gCoat, gThin, gMetal, gGlow (light of its own) and gH (height in metres, which becomes relief). ma.x is how open to the sky a spot is. */
export function living(mat, key, frag, o = {}) {
  mat.defines = { ...mat.defines, ...(o.soak ? { SOAK: '' } : {}), ...(o.relief ? { RELIEF: '' } : {}) };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNoise: U.uNoise, uTime: U.uTime }, o.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 ma,mb; uniform float uTime; ${VARY} ${o.head || ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvRP=position; vRN=normal; vMa=ma; vMb=mb; ${o.move || ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${VARY} uniform sampler2D uNoise,tMap; uniform float uTime; float gRim=1.,gThin=0.,gRough=.5,gCoat=0.,gMetal=0.,gH=0.; vec3 gSoak=vec3(.42,.17,.12),gGlow=vec3(0.);
        vec4 nz(vec2 p){ return texture2D(uNoise,p); } float ln(float x,float w){ return 1.-smoothstep(0.,w,abs(x)); } ${o.head || ''}`)
      .replace('#include <lights_physical_pars_fragment>', LIT).replace('#include <map_fragment>', frag).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMetal;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gGlow;')
      .replace('#include <normal_fragment_maps>', `#ifdef RELIEF
        { vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px); float det=dot(px,r1); vec2 dh=vec2(dFdx(gH),dFdy(gH)); float far=length(px)+length(py); dh*=smoothstep(.012,.002,far); vec3 g=sign(det)*(dh.x*r1+dh.y*r2); vec3 bn=abs(det)*normal-g; if(dot(bn,bn)>1e-20) normal=normalize(bn); }
      #endif`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;').replace('#include <aomap_fragment>', 'float occ=mix(.2,1.,vMa.x); reflectedLight.indirectDiffuse*=occ; reflectedLight.indirectSpecular*=occ*occ; reflectedLight.directSpecular*=mix(.25,1.,vMa.x)*mix(.06,1.,gRim); reflectedLight.directDiffuse*=mix(.45,1.,vMa.x);\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect*=gCoat; clearcoatSpecularIndirect*=gCoat*occ;\n#endif')
      .replace('#include <opaque_fragment>', RIM((o.rim ?? 1).toFixed(2), 'vMa.x') + EASE);
  };
  mat.customProgramCacheKey = () => key; return mat;
}
/** level 2: a desktop. 1: a phone. 0: the lowest setting. */
export const levelOf = q => q === 'high' || q === 'medium' ? 2 : q === 'low' ? 0 : 1;
export function hide(key, frag, level, o = {}) { const base = { emissive: 0x10171a, emissiveIntensity: .12, side: o.side ?? THREE.FrontSide }; return living(level > 1 ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: .8, clearcoatRoughness: .24 }) : new THREE.MeshStandardMaterial(base), key + level, frag, { soak: level > 0, relief: level > 0, ...o }); }

// ---------- hair ----------
let strandsTex = null;
const strandTex = () => strandsTex ||= (() => { const t = draw(1024, 512, (g, W, H) => { // four clumps of strands, each running down to nothing. r: which way a strand is facing, g: cover
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); let r = 3; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; g.lineCap = 'round'; const strand = (x0, x1, l, w, bend) => { const seg = 22; for (let k = 0; k < seg; k++) { const a = k / seg, b = (k + 1.15) / seg, X = t => x0 + (x1 - x0) * t * t * (3 - 2 * t) + Math.sin(t * 5 + bend) * 5 * t, ww = Math.max(.35, w * (1 - a * .82)); g.lineWidth = ww; g.strokeStyle = `rgb(${20 + bend * 37 | 0},255,0)`; g.beginPath(); g.moveTo(X(a), a * l); g.lineTo(X(b), Math.min(l, b * l)); g.stroke(); } };
  for (let c = 0; c < 4; c++) { const L = c * 256 + 24, w = 208, tips = [.2, .38, .55, .8].slice(0, 2 + c % 3).map(t => t + (R() - .5) * .1); for (let i = 0; i < 120; i++) { const u = R(), tip = tips[R() * tips.length | 0], out = R() < .14; strand(L + w * u, L + w * (out ? u : tip + (u - tip) * .16), H * (out ? .45 + R() * .5 : .74 + R() * .26), out ? 1.1 + R() * 1.2 : 1.7 + R() * 2.9, R() * 6.2); } }
}, false); t.anisotropy = 8; return t; })();
function hairMaterial(level, un, o) {
  const m = level > 1 ? new THREE.MeshPhysicalMaterial({ color: o.color ?? 0x060607, roughness: o.dull ? 1 : .5, clearcoat: o.dull ? 0 : .22, clearcoatRoughness: .3, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ color: o.color ? new THREE.Color(o.color).multiplyScalar(1.4) : 0x0a0a0c, side: THREE.DoubleSide }), key = (o.key || 'hair') + level; // phones: strands overlap a lot, so each has to be cheap
  const move = `#include <begin_vertex>
    float hk=hang.x*hang.x, loose=smoothstep(.02,.17,hang.x); transformed=mix(transformed,uTurn*transformed,loose); transformed.x+=uPart*hang.z*.075*(1.-smoothstep(.25,.42,hang.x))*loose; transformed+=uLag*hk*1.4*STIFF;
    transformed.x+=STIFF*(sin(uTime*1.7+hang.y+hang.x*6.)*.028+sin(uTime*(.8+uUnder)+hang.y*3.)*.05*uUnder)*hang.x; transformed.z+=STIFF*(cos(uTime*1.3+hang.y*2.+hang.x*5.)*.026+uUnder*.05*sin(uTime*1.1+hang.y))*hang.x; transformed.y+=uUnder*hk*(.30+.12*sin(uTime*.9+hang.y));`.replaceAll('STIFF', (o.stiff ?? 1).toFixed(2)), head = '#include <common>\nattribute vec3 hang; uniform float uTime,uPart,uUnder; uniform vec3 uLag; uniform mat3 uTurn;', give = s => Object.assign(s.uniforms, { uTime: U.uTime, tHair: { value: strandTex() } }, un);
  m.alphaToCoverage = level > 1; const wet = level > 1 ? '' : 'outgoingLight+=reflectedLight.directDiffuse*pow(hr,6.)*2.6; '; m.onBeforeCompile = s => { give(s); s.vertexShader = s.vertexShader.replace('#include <common>', head + ' attribute vec2 card; attribute vec3 across; varying vec2 vC; varying vec3 vAc; varying float vHg;').replace('#include <begin_vertex>', move + ' vC=card; vHg=hang.x; vAc=normalMatrix*across;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC; varying vec3 vAc; varying float vHg; uniform sampler2D tHair; float hr=0.,gRim=1.;').replace('#include <map_fragment>', `vec4 h=texture2D(tHair,vC); hr=clamp(h.r/max(h.g,.08),0.,1.); vec2 px=fwidth(vC)*vec2(1024.,512.); float far=max(0.,log2(max(px.x,px.y))); float a=h.g*(1.+far*.55); a=clamp((a-.42)/max(fwidth(a),.08)+.5,0.,1.); if(a<${level > 1 ? '.06' : '.5'}) discard; diffuseColor.a=${level > 1 ? 'a' : '1.'}; diffuseColor.rgb*=${o.dull ? '(.18+hr*1.35)*(.62+.5*fract(floor(vC.x*4.)*.37+vHg*.01)+.35*sin(vHg*31.+floor(vC.x*4.)*2.)*.4)' : '.55+hr*1.1'}; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.5,1.2,1.),smoothstep(.3,.7,vHg));`)
      .replace('#include <normal_fragment_maps>', 'normal=normal+vAc*((hr-.5)*1.7); normal=dot(normal,normal)<1e-4?normalize(vViewPosition):normalize(normal);').replace('#include <opaque_fragment>', RIM(o.dull ? '.03' : '.16', '(hr*hr*1.6)') + wet + EASE); };
  m.customProgramCacheKey = () => key; const strands = (d, k) => { d.onBeforeCompile = s => { give(s); s.vertexShader = s.vertexShader.replace('#include <common>', head + ' attribute vec2 card; varying vec2 vC;').replace('#include <begin_vertex>', move + ' vC=card;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC; uniform sampler2D tHair;').replace('#include <map_fragment>', 'if(texture2D(tHair,vC).g<.4) discard;'); }; d.customProgramCacheKey = () => k; return d; }; // its shadow has strands too: one for the moon, one for a lantern
  return { m, depth: strands(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), key + 'D'), far: strands(new THREE.MeshDistanceMaterial({ side: THREE.DoubleSide }), key + 'F') };
}
function hairGeometry(D, light) {
  const { p, n, kind, cell, w, side } = D.hair, H0 = D.K.hair, S = H0.pt, P = [], N = [], H = [], C = [], A = [], I = [], a = new V3(), b = new V3(), t = new V3(), nn = new V3(), x = new V3(), [hx, hy, hz] = H0.at, step = light ? 2 : 1;
  const at = (v, i) => v.set(p[0][i] - hx, p[1][i] - hy, p[2][i] - hz);
  const order = Array.from({ length: H0.n }, (_, s) => { let d = 0; for (let k = 2; k < S; k++) d += Math.hypot(p[0][s * S + k], p[2][s * S + k] - .02); return [s, d]; }).sort((q, w) => w[1] - q[1]); // outermost first, so what they cover is never shaded
  for (const [s] of order) {
    if (light && s % 2 && kind[s] !== 1) continue; const wide = w[s] * (light ? 1.55 : 1.12), ph = s * 2.399 % 6.283; let len = 0, first = true;
    const ks = []; for (let k = 0; k < S; k += step) { ks.push(Math.min(S - 1, k === S - step ? S - 1 : k)); if (k > 0 && k < S - step) { at(a, s * S + k - step); at(b, s * S + k); at(t, s * S + k + step); nn.subVectors(b, a).normalize(); t.sub(b).normalize(); if (nn.dot(t) < (light ? .95 : .985)) { if (ks.at(-2) === k - step) ks.splice(-1, 0, k - step / 2); ks.push(k + step / 2); } } } // an extra step wherever it bends
    const curve = (v, k) => { const i = Math.floor(k), f = k - i; if (!f) return at(v, s * S + i); const q = [-1, 0, 1, 2].map(o => s * S + Math.min(S - 1, Math.max(0, i + o))); return v.set(...[0, 1, 2].map(c => (9 * (p[c][q[1]] + p[c][q[2]]) - p[c][q[0]] - p[c][q[3]]) / 16 - H0.at[c])); };
    for (const k of ks) { const i = s * S + Math.round(k); curve(a, k); if (!first) len += a.distanceTo(b); curve(t, Math.min(S - 1, k + .5)); curve(b, Math.max(0, k - .5)); t.sub(b).normalize(); b.copy(a); nn.set(n[0][i], n[1][i], n[2][i]).normalize(); if (t.lengthSq() < .1) t.set(0, -1, 0); if (nn.lengthSq() < .1) nn.set(0, 0, 1); x.crossVectors(t, nn); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const v = k / (S - 1), ww = wide * (.62 + .38 * Math.min(1, v * 7)) * (1 - .35 * v) * .5, q = P.length / 3, part = kind[s] === 2 || at(t, s * S).z > .03 ? side[s] : 0;
      for (const e of [-1, 1]) { P.push(a.x + x.x * ww * e, a.y + x.y * ww * e, a.z + x.z * ww * e); N.push(nn.x + x.x * e * .5, nn.y + x.y * e * .5, nn.z + x.z * e * .5); A.push(x.x, x.y, x.z); H.push(len, ph, part); C.push((cell[s] + (e < 0 ? .02 : .98)) / 4, 1 - (kind[s] === 1 ? .35 + v * .65 : v)); }
      if (!first) I.push(q - 2, q - 1, q, q - 1, q + 1, q); first = false; }
  }
  const g = new THREE.BufferGeometry(); for (const [k, v, m] of [['position', P, 3], ['normal', N, 3], ['hang', H, 3], ['card', C, 2], ['across', A, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, m)); g.setIndex(I); return g;
}
const E = new THREE.Euler(0, 0, 0, 'YXZ'), M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion();
/** Hair on a head: rooted in the scalp, hanging straight down whatever the head does, trailing when it moves. */
export function hairOn(head, D, level, o = {}) {
  const un = { uLag: { value: new V3() }, uPart: { value: 0 }, uUnder: { value: 0 }, uTurn: { value: new THREE.Matrix3() } }, geos = [], mats = [], light = l => l < 2 ? 1 : 0; const mesh = new THREE.Mesh(geos[light(level)] = hairGeometry(D, light(level)), (mats[level] = hairMaterial(level, un, o)).m), dress = l => { mats[l] ||= hairMaterial(l, un, o); mesh.geometry = geos[light(l)] ||= hairGeometry(D, light(l)); mesh.material = mats[l].m; mesh.customDepthMaterial = mats[l].depth; mesh.customDistanceMaterial = mats[l].far; };
  dress(level); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = -2; head.add(mesh); const lag = new V3(), was = new V3(), now = new V3(); let fresh = true;
  return { mesh, dress, un, /** root: the figure, whose own turn the hair follows. */ update(dt, root, keep = .85) { head.getWorldQuaternion(Q1).invert(); root.getWorldQuaternion(Q2); Q3.copy(Q1).multiply(Q2); Q2.identity().slerp(Q3, keep); un.uTurn.value.setFromMatrix4(M4.makeRotationFromQuaternion(Q2)); void E;
    head.getWorldPosition(now); if (fresh || now.distanceTo(was) > 1) { was.copy(now); fresh = false; } lag.subVectors(was, now).divideScalar(Math.max(dt, .004)).multiplyScalar(.055).clampLength(0, .16).applyQuaternion(Q1); was.copy(now); un.uLag.value.lerp(lag, Math.min(1, dt * 5)); } };
}
