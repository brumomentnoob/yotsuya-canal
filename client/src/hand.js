// One hand for everyone. The skin is a single closed surface, pulled over a wrist, a palm and five three-boned fingers,
// so nothing is a tube stuck to a ball. It is worked out once, kept, and shared by every hand in the game.
import * as THREE from 'three';
import { skinOf, SHAPES } from './handshape.js';
import Sculptor from './hand.worker.js?worker&inline';

const kept = new Map(), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function dress(r) { const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a, k)); A('position', r.p, 3); A('normal', r.n, 3); A('rest', r.p.slice(), 3); A('tag', r.t, 4); A('skinIndex', r.si, 4); A('skinWeight', r.sw, 4); g.setIndex(new THREE.BufferAttribute(r.ix, 1)); return { g, B: r.B.map(b => ({ p: V3(...b.p), q: new THREE.Quaternion(...b.q), up: b.up })) }; }
/** Have the shapes made in the background. Anything not ready in time is simply made on the spot. */
export function loadHands(names) { return new Promise(done => { let w; const end = () => { w?.terminate(); done(); }; try { w = new Sculptor(); let left = names.length; w.onmessage = ({ data }) => { kept.set('1/' + data.name, dress(data.r)); if (!--left) end(); }; w.onerror = e => { e.preventDefault?.(); end(); }; for (const name of names) w.postMessage(name); } catch { end(); } }); }
function mirrored({ g, B }) { const m = g.clone(); for (const n of ['position', 'normal', 'rest']) { const a = m.attributes[n]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); } const I = m.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } return { g: m, B: B.map(b => ({ p: V3(-b.p.x, b.p.y, b.p.z), q: new THREE.Quaternion(b.q.x, -b.q.y, -b.q.z, b.q.w), up: b.up })) }; }
/** side: -1 right, 1 left. fine: see SHAPES. */
export function handShape(side, fine, long = 1) { const name = `${fine}/${long}`, key = side + '/' + name; if (!kept.has(key)) kept.set(key, side > 0 ? dress(skinOf(...SHAPES[name])) : mirrored(handShape(1, fine, long))); return kept.get(key); }

// ---------- skin ----------
let tile = null;
/** Pores and fine lines, veins, blotches, dirt. One 256 px tile for every hand there is. */
function skinTile() {
  if (tile) return tile; const n = 256, d = new Uint8Array(n * n * 4), h = (x, y, s) => { let v = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); v = Math.imul(v ^ v >>> 13, 1103515245); return ((v ^ v >>> 16) >>> 0) / 2 ** 32; };
  const noise = (x, y, f, s) => { const X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (p, r) => h((p % f + f) % f, (r % f + f) % f, s); return mix(mix(q(i, j), q(i + 1, j), a), mix(q(i, j + 1), q(i + 1, j + 1), a), b); }, fb = (x, y, f, o, s) => { let v = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { v += noise(x, y, f << i, s + i) * a; t += a; a *= .5; } return v / t; };
  const cell = (x, y, f, s) => { const X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const I = ((i + p) % f + f) % f, J = ((j + q) % f + f) % f, e = Math.hypot(i + p + h(I, J, s) - X, j + q + h(I, J, s + 9) - Y); if (e < a) { b = a; a = e; } else if (e < b) b = e; } return b - a; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, i = (y * n + x) * 4, wx = u + (fb(u, v, 4, 3, 40) - .5) * .22, wy = v + (fb(u, v, 4, 3, 50) - .5) * .22; d[i] = 255 * clamp(sm(0, .3, cell(u, v, 34, 1)) * .7 + fb(u, v, 32, 3, 7) * .4, 0, 1); d[i + 1] = 255 * (1 - sm(.0, .085, Math.abs(fb(wx, wy, 3, 2, 21) - .5))); d[i + 2] = 255 * fb(u, v, 5, 5, 31); d[i + 3] = 255 * sm(.42, .72, fb(u, v, 9, 5, 61)); }
  tile = new THREE.DataTexture(d, n, n); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.magFilter = THREE.LinearFilter; tile.minFilter = THREE.LinearMipmapLinearFilter; tile.generateMipmaps = true; tile.anisotropy = 4; tile.needsUpdate = true; return tile;
}
/** o: { tone, wet 0..1, cold 0..1, dirt 0..1, blood 0..1, fine } */
export function skinMaterial(o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: o.tone ?? 0xad8a76, roughness: .6, clearcoat: o.fine ? 1 : 0, clearcoatRoughness: .26, sheen: 0 }), U = m.userData.u = { tSkin: { value: skinTile() }, uH: { value: new THREE.Vector4(o.wet ?? .6, o.cold ?? .5, o.dirt ?? .5, o.blood ?? 0) }, uTense: { value: 0 }, uGlow: { value: o.glow ?? 0 }, uSide: { value: o.side ?? -1 }, uSoft: { value: o.soft ?? .9 } }, F = o.fine ? 1 : 0;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = 'attribute vec3 rest; attribute vec4 tag; varying vec3 vR; varying vec4 vT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rest*24.; vT=tag;');
    s.fragmentShader = `uniform sampler2D tSkin; uniform vec4 uH; uniform float uTense, uGlow, uSide, uSoft; varying vec3 vR; varying vec4 vT; float hWet, hRough, hH;
float fold(float s, float at, float w){ float d=(s-at)/w; return exp(-d*d); }
` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{ vec4 a=texture2D(tSkin,vR.xy*1.35), b=texture2D(tSkin,vR.zy*1.35+.37); float e=smoothstep(.35,.8,1.-abs(vT.z)); if(vT.y>.5) e=0.; vec4 k=mix(a,b,e); vec4 big=texture2D(tSkin,vR.xy*.42+.2);
  float nail=step(.5,vT.y), back=smoothstep(-.15,.45,vT.z)*(1.-nail), palm=(1.-smoothstep(-.5,.1,vT.z))*(1.-nail), s=vT.x, fin=step(.02,s);
  float w=s+(k.b-.5)*.05, j=fin*(fold(w,1.,.085)+fold(w,2.,.12)), kn=back*(j+fold(s,-.0,.09)*.8);
  float cr=0.; ${F ? `cr=fin*back*(fold(w,1.,.022)+.75*fold(w,.925,.018)+.75*fold(w,1.075,.018)+fold(w,2.,.026)+.6*fold(w,1.9,.02))*(.35+.65*k.r)+fin*palm*(.8*fold(w,1.,.022)+.8*fold(w,2.,.028)+.6*fold(w,.42,.022));
    vec2 q=vec2(vR.x*sign(uSide),vR.y); cr+=palm*(1.-fin)*.6*(fold(length(q-vec2(1.05,-1.05)),.82,.022)*step(q.x,.75)+fold(q.y+q.x*.18+q.x*q.x*.12,-1.78,.02)*step(-.55,q.x)+fold(q.y-q.x*.2,-1.42,.02)*step(q.x,.35));` : 'cr=(back+palm)*j*.35;'}
  vec3 c=diffuseColor.rgb; float lum=dot(c,vec3(.3,.6,.1)); c*=.93+.14*k.b; c=mix(c,vec3(lum*1.02,lum*.93,lum*.98),uH.y*.42); c*=mix(vec3(1.),vec3(1.12,.86,.8),palm*.45+kn*.55+smoothstep(2.55,3.,s)*.3*(1.-nail)); c=mix(c,c*vec3(1.12,1.06,1.),palm*.5);
  float vein=big.g*back*(1.-fin)*smoothstep(.3,.8,uH.y+.35); c=mix(c,c*vec3(.72,.82,.93),vein*.55); c*=1.-cr*.24;
  float dirt=clamp(uH.z*(big.a*.5*big.b+k.a*k.b*.22+cr*.55+big.b*.3-.12),0.,1.)*(1.-nail); c=mix(c,vec3(.075,.056,.042),dirt*.72);
  if(nail>.5){ float t=vT.w; c=mix(vec3(.60,.44,.38),vec3(.72,.62,.52),smoothstep(.74,.8,t))*(.55+.25*k.b)*mix(1.,.8,uH.y); c=mix(c,vec3(.68,.58,.54)*.72,smoothstep(.2,.13,t)*.5); c=mix(c,vec3(.035,.026,.02),uH.z*(smoothstep(.72,1.,vT.z)*.85+smoothstep(.78,.84,t)*.55)); }
  float bl=uH.w*smoothstep(-.1,.55,uH.w*.9-.55+big.b*.75+k.a*.12+smoothstep(-2.2,.3,s)*.2); c=mix(c,mix(vec3(.085,.014,.010),vec3(.03,.009,.007),smoothstep(.3,.7,big.b+k.a*.2)),clamp(bl*1.15,0.,.95));
  hWet=clamp(uH.x*(kn*.55+smoothstep(.45,.75,big.b)*.75+nail*.7+back*.22+uTense*.15),0.,1.)+bl*.35; hRough=clamp(mix(.74+palm*.12-k.r*.06,.3,hWet)-nail*.2,.16,.95); hH=(k.r*.26-cr*.62+vein*(.9+uTense)+k.b*.5)*(1.-nail)+(nail*k.r*.06);
  diffuseColor.rgb=c; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=hRough;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${F ? '{ vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), r1=cross(py,normal), r2=cross(normal,px); float det=dot(px,r1); vec2 dh=vec2(dFdx(hH),dFdy(hH))*.00042; vec3 g=sign(det)*(dh.x*r1+dh.y*r2); normal=normalize(abs(det)*normal-g); }' : ''}`).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat=clamp(hWet*.75,0.,1.);
#endif`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*uGlow;');
    if (F || o.close) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '{ float hot=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); outgoingLight*=1./(1.+hot*uSoft); }\n#include <opaque_fragment>'); // a flame an arm's length off must not burn the skin white
    if (o.after) o.after(s);
  }; m.customProgramCacheKey = () => 'hand' + F + (o.close ? 'c' : '') + (o.key || ''); return m;
}

// ---------- poses ----------
/** Bend at knuckle, middle and end joint for index, middle, ring, little; then the thumb's three; fan is how far the fingers open. */
export const POSES = {
  rest: { f: [[.22, .34, .2], [.3, .42, .24], [.36, .48, .28], [.42, .5, .3]], t: [.1, .18, .2], o: [0, 0], fan: .5 },
  open: { f: [[.05, .1, .06], [.02, .1, .06], [.05, .12, .06], [.1, .16, .08]], t: [-.12, .05, .02], o: [-.1, 0], fan: 1.15 },
  reach: { f: [[.16, .32, .2], [.26, .42, .26], [.36, .5, .3], [.46, .55, .32]], t: [.12, .22, .3], o: [.1, -.1], fan: .7 },
  pinch: { f: [[.62, .82, .42], [.7, .9, .46], [.72, .95, .5], [.78, .9, .5]], t: [.3, .3, .35], o: [.32, -.25], fan: .15 },
  wire: { f: [[1.28, 1.5, .82], [1.32, 1.58, .86], [1.34, 1.6, .88], [1.3, 1.5, .84]], t: [.34, .5, .62], o: [.18, -.95], fan: 0 },
  pole: { f: [[1.12, 1.42, .78], [1.2, 1.48, .8], [1.24, 1.5, .84], [1.26, 1.42, .8]], t: [.3, .46, .6], o: [.12, -.9], fan: 0 },
  haft: { f: [[1.0, 1.26, .66], [1.06, 1.32, .68], [1.1, 1.34, .7], [1.12, 1.28, .68]], t: [.26, .42, .55], o: [.08, -.8], fan: 0 },
  torch: { f: [[.86, 1.1, .58], [.92, 1.16, .6], [.96, 1.18, .62], [1.0, 1.12, .6]], t: [.2, .36, .42], o: [.05, -.6], fan: .05 },
  claw: { f: [[.18, 1.0, .66], [.1, .92, .6], [.16, .98, .64], [.26, 1.08, .7]], t: [-.05, .4, .6], o: [-.1, .1], fan: 1.3 },
};
const NOW = () => ({ f: POSES.rest.f.map(a => [...a]), t: [...POSES.rest.t], o: [...POSES.rest.o], fan: POSES.rest.fan }), E1 = new THREE.Euler(0, 0, 0, 'ZXY'), Q1 = new THREE.Quaternion(), FAN = [.1, .02, -.07, -.16];
/** A living hand. Put it in the scene by its wrist; `to(pose)` says where it is going and `update` takes it there. */
export function makeHand(parent, mat, { side = -1, fine = 3, long = 1, pose = 'rest', shape = null } = {}) {
  const { g, B } = shape || handShape(side, fine, long), mesh = new THREE.SkinnedMesh(g, mat), bones = B.map(() => new THREE.Bone()), M = new THREE.Matrix4(), one = V3(1, 1, 1); B.forEach((b, i) => { const u = b.up < 0 ? null : B[b.up], q = bones[i]; if (u) { const iq = u.q.clone().invert(); q.position.copy(b.p).sub(u.p).applyQuaternion(iq); q.quaternion.copy(iq).multiply(b.q); bones[b.up].add(q); } else mesh.add(q); q.userData.q = q.quaternion.clone(); });
  mesh.bind(new THREE.Skeleton(bones, B.map(b => M.compose(b.p, b.q, one).clone().invert())), new THREE.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; parent.add(mesh);
  const now = NOW(); let goal = POSES[pose], tight = 0, last = -1; const set = () => { for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const b = bones[2 + i * 3 + j], a = i < 4 ? now.f[i][j] : now.t[j]; E1.set(-a * (1 + (i < 4 ? tight * .07 : 0)), j || i < 4 ? 0 : now.o[1] * side, i < 4 ? (j ? 0 : FAN[i] * (now.fan - 1) * side) : j ? 0 : -now.o[0] * side); b.quaternion.copy(b.userData.q).multiply(Q1.setFromEuler(E1)); } };
  const go = k => { let m = 0; const ease = (o, p, i) => { const d = p[i] - o[i]; o[i] += d * k; m = Math.max(m, Math.abs(d)); }; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) ease(now.f[i], goal.f[i], j); for (let j = 0; j < 3; j++) ease(now.t, goal.t, j); ease(now.o, goal.o, 0); ease(now.o, goal.o, 1); m = Math.max(m, Math.abs(goal.fan - now.fan)); now.fan += (goal.fan - now.fan) * k; return m; }; go(1); set();
  return { /** swap to a lighter or finer skin; the bones stay */ detail(f, m) { mesh.geometry = handShape(side, f, long).g; if (m) mesh.material = m; }, h: mesh, mesh, bones, wrist: bones[1], fore: bones[0], to(p) { goal = typeof p === 'string' ? POSES[p] : p; }, snap(p) { this.to(p); go(1); set(); }, /** grip 0..1 whitens the knuckles; speed is how quickly fingers move */ update(dt, grip = 0, speed = 11) { const m = go(1 - Math.exp(-Math.min(dt, .1) * speed)), t = Math.round(grip * 40) / 40; if (m < .002 && t === last) return; tight = last = t; set(); } };
}
const baked = new Map(), T3 = V3();
/** The same hand held in one pose as a plain mesh: what teammates carry. No skeleton to move, one copy in memory. */
export function stillHand(side, pose, long = 1) {
  const key = `${side}/${pose}/${long}`; if (baked.has(key)) return baked.get(key); const box = new THREE.Group(), m = makeHand(box, new THREE.MeshBasicMaterial(), { side, long, pose, fine: long > 1 ? 3 : 0 }), s = m.mesh, g = s.geometry.clone(), p = g.attributes.position, n = g.attributes.normal, N = new Float32Array(n.array.length); box.updateMatrixWorld(true); s.skeleton.update();
  const src = s.geometry.attributes, e = 1e-4; for (let i = 0; i < p.count; i++) { T3.fromBufferAttribute(src.position, i); const a = T3.clone(); s.applyBoneTransform(i, a); T3.x += src.normal.getX(i) * e; T3.y += src.normal.getY(i) * e; T3.z += src.normal.getZ(i) * e; const b = T3.clone(); s.applyBoneTransform(i, b); b.sub(a).normalize(); p.setXYZ(i, a.x, a.y, a.z); N[i * 3] = b.x; N[i * 3 + 1] = b.y; N[i * 3 + 2] = b.z; } g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); s.skeleton.dispose(); g.computeBoundingSphere(); baked.set(key, g); return g;
}
/** Lay a hand on a bar. at: a point on it; axis: along it, toward the thumb; back: from the palm toward the elbow. r: how thick the bar is. */
export function layOn(h, side, at, axis, back, r, skew = 0) { const x = V3().copy(axis).normalize().multiplyScalar(side), y = V3().copy(back).addScaledVector(x, -back.dot(x)).normalize(), z = V3().crossVectors(x, y), M = new THREE.Matrix4().makeBasis(x, y, z); h.quaternion.setFromRotationMatrix(M).multiply(Q1.setFromAxisAngle(V3(0, 0, 1), -skew * -side)); h.position.copy(at).sub(V3(side * .002, -.093, .0115 + r).applyQuaternion(h.quaternion)); return h; }
