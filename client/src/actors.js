// Articulated figures: the onryo, the hooded companions, and your own hand holding the lantern.
import * as THREE from 'three';
import { makeChochin, setFlame } from './lantern.js';
import { U } from './materials.js';

const V2 = p => new THREE.Vector2(...p);
const G = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = 'YXZ'; parent.add(g); return g; };
const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; };

/** Cloth falling in folds: a lathe whose radius ripples more the further it hangs. */
function drape(h, prof, { folds = 11, depth = .09, flat = .72, seed = 0, seg = 96, rows = 30 } = {}) {
  const g = new THREE.CylinderGeometry(1, 1, h, seg, rows, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i), v = .5 - y / h, a = Math.atan2(x, z);
    let k = 0; while (k < prof.length - 2 && prof[k + 1][0] < v) k++;
    const [v0, r0] = prof[k], [v1, r1] = prof[k + 1], r = r0 + (r1 - r0) * Math.min(1, Math.max(0, (v - v0) / (v1 - v0)));
    const f = Math.sin(a * folds + seed + Math.sin(v * 5 + seed) * .8) * .65 + Math.sin(a * folds * 2.3 + seed * 3 + v * 3) * .35;
    const R = r * (1 + f * depth * (.25 + v * v * 1.5)); p.setXYZ(i, Math.sin(a) * R, y, Math.cos(a) * R * flat);
  }
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * h * 6); // fine weave
  g.computeVertexNormals(); return g;
}
const fabric = (T, color, o = {}) => new THREE.MeshPhysicalMaterial({ map: T.cloth.map, normalMap: T.cloth.normalMap, roughnessMap: T.cloth.roughnessMap, color, side: THREE.DoubleSide, sheen: .5, sheenRoughness: .6, sheenColor: new THREE.Color(.3, .32, .35), normalScale: new THREE.Vector2(.55, .55), ...o });

function limb(parent, mat, r0, r1, len) { const g = new THREE.CylinderGeometry(r0, r1, len, 12, 3); g.translate(0, -len / 2, 0); return add(parent, g, mat); }
function hand(parent, skin, long) {
  const h = G(parent), palm = new THREE.SphereGeometry(1, 14, 10); palm.scale(.034, .05, .017); add(h, palm, skin, 0, -.045, 0); const f = [];
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4, a = G(h, thumb ? .03 : -.026 + i * .0175, thumb ? -.03 : -.085, 0), L = (thumb ? .035 : .042 + (i === 1 || i === 2 ? .008 : 0)) * long;
    a.rotation.z = thumb ? .7 : (i - 1.5) * .09; limb(a, skin, .0092, .0082, L); add(a, KNUCKLE, skin).scale.setScalar(.0096); const b = G(a, 0, -L, 0); add(b, KNUCKLE, skin).scale.setScalar(.0084); limb(b, skin, .0082, .0062, L * .9); add(b, KNUCKLE, skin, 0, -L * .9, 0).scale.setScalar(.0063);
    if (long > 1.2) { const n = new THREE.ConeGeometry(.0045, .03, 6); n.rotateX(Math.PI); add(b, n, NAIL, 0, -L * .9 - .012, 0); } f.push([a, b]);
  }
  return { h, f };
}
const KNUCKLE = new THREE.SphereGeometry(1, 10, 8), NAIL = new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: .35 });

function faceGeo(living) { // a head sculpted by pushing a sphere about
  const g = new THREE.SphereGeometry(1, 72, 56), p = g.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3();
  const bump = (d, x, y, z, w) => Math.exp(-((d.x - x) ** 2 + (d.y - y) ** 2 + (d.z - z) ** 2) / (w * w));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); const f = v.z > 0 ? 1 : 0; let r = 1;
    const eyeL = bump(v, -.36, .06, .9, .19), eyeR = bump(v, .36, .06, .9, .19), swell = bump(v, .42, .2, .88, .23), nose = bump(v, 0, -.12, 1, .1) + bump(v, 0, .06, 1, .075) * .55;
    const mouth = bump(v, .02, -.47, .88, .115), jaw = bump(v, .03, -.62, .78, .16), cheekL = bump(v, -.5, -.3, .8, .2), cheekR = bump(v, .5, -.32, .8, .2), brow = bump(v, -.32, .28, .9, .17);
    if (living) { r += f * (-.085 * eyeL - .085 * eyeR + .2 * nose + .035 * bump(v, 0, -.43, .9, .12) - .035 * bump(v, 0, -.46, .9, .035) + .05 * jaw + .035 * (bump(v, -.36, .24, .9, .16) + bump(v, .36, .24, .9, .16)) + .03 * (cheekL + cheekR)); const y = v.y * r, nar = y < 0 ? 1 + y * .27 : 1; p.setXYZ(i, v.x * r * .079 * nar, y * .112, v.z * r * .095);
      const lip = Math.min(1, bump(v, 0, -.45, .9, .1) * 1.1), lid = Math.min(1, (eyeL + eyeR) * .8), hair = Math.min(1, bump(v, -.36, .235, .9, .085) * 1.2 * (Math.abs(v.y - .235) < .05) + bump(v, .36, .235, .9, .085) * 1.2 * (Math.abs(v.y - .235) < .05)), q = .92 + .1 * Math.sin(v.x * 9 + 2) * Math.sin(v.y * 7); let R = .36 * q, Gc = .205 * q, B = .135 * q; const mx = (a, r2, g2, b2) => { R += (r2 - R) * a; Gc += (g2 - Gc) * a; B += (b2 - B) * a; }; mx(lid * .6, .15, .075, .055); mx(lip * .6, .23, .085, .07); mx(cheekL * .25 + cheekR * .25, .4, .16, .12); mx(hair * .9, .02, .014, .012); c.set([R, Gc, B], i * 3); continue; }
    r += f * (-.17 * eyeL - .10 * eyeR + .15 * swell + .17 * nose - .22 * mouth + .04 * jaw - .1 * cheekL - .08 * cheekR + .05 * brow);
    const y = v.y * r, nar = y < 0 ? 1 + y * .34 : 1 - y * .05; p.setXYZ(i, v.x * r * .083 * nar, y * .118, v.z * r * .098);
    const dark = Math.min(1, eyeL * 1.1 + eyeR * .95), bruise = Math.min(1, swell * .95 + bump(v, .3, -.1, .92, .22) * .55), m = Math.min(1, mouth * 1.35), vein = Math.max(0, Math.sin(v.x * 34 + Math.sin(v.y * 21) * 2.4) - .86) * 2.2 * f;
    let R = .60, Gc = .605, B = .575; const mx = (a, r2, g2, b2) => { R += (r2 - R) * a; Gc += (g2 - Gc) * a; B += (b2 - B) * a; };
    mx(bruise * .78, .27, .09, .13); mx(vein * .3, .22, .2, .3); mx(dark * .93, .028, .018, .022); mx(m, .014, .004, .005); mx(Math.max(0, -v.z) * .5, .3, .3, .3); c.set([R, Gc, B], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}

/** Hair as hanging ribbons rooted on the scalp, curtaining the face. */
function hairMesh() {
  const P = [], N = [], A = [], I = [], SEG = 14, n = 980, r = i => { const v = Math.sin(i * 91.7 + 13) * 43758.5; return v - Math.floor(v); };
  for (let s = 0; s < n; s++) {
    const a = r(s) * Math.PI * 2, el = .22 + r(s + 999) * 1.05, off = Math.sin(a) - .1, front = Math.cos(a) > .4 && Math.abs(off) < .56; if (front && r(s + 77) > (Math.abs(off) < .36 ? .07 : .5)) continue;
    const dx = Math.sin(a) * Math.cos(el), dy = Math.sin(el), dz = Math.cos(a) * Math.cos(el), len = (front ? .42 : .75) + r(s + 55) * .5, w0 = .0016 + r(s + 33) * .0032, ph = r(s + 11) * 6.28, wav = .008 + r(s + 5) * .02;
    for (let k = 0; k <= SEG; k++) {
      const t = k / SEG, ln = t * len, over = Math.min(1, ln / .12), R = 1 + .13 * over; // over the skull, then straight down
      const el2 = el * (1 - over), x = Math.sin(a) * Math.cos(el2) * .088 * R + Math.sin(a) * ln * .05, z = Math.cos(a) * Math.cos(el2) * .103 * R + Math.cos(a) * ln * .03, y = Math.sin(el2) * .125 * R - Math.max(0, ln - .1);
      const cl = Math.sin(t * 9 + ph) * wav * t, w = w0 * (1 - t * .75), tx = Math.cos(a), tz = -Math.sin(a), b = P.length / 3;
      for (const e of [-1, 1]) { P.push(x + tx * (w * e + cl), y, z + tz * (w * e + cl)); N.push(Math.sin(a), .25, Math.cos(a)); A.push(Math.max(0, ln - .1), ph, Math.cos(a) > .25 && Math.abs(off) < .75 ? Math.sign(off) * (.8 - Math.abs(off)) * over : 0); }
      if (k) I.push(b - 2, b, b - 1, b - 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('hang', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I);
  const m = new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: .5, clearcoat: .22, clearcoatRoughness: .4, side: THREE.DoubleSide }), un = { uLag: { value: new THREE.Vector3() }, uPart: { value: 0 } };
  m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.uniforms.uLag = un.uLag; s.uniforms.uPart = un.uPart; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 hang; uniform float uTime; uniform vec3 uLag; uniform float uPart;').replace('#include <begin_vertex>', `#include <begin_vertex>
    float hk=hang.x*hang.x; transformed.x+=uPart*hang.z*.075*(1.-smoothstep(.17,.32,hang.x)); transformed+=uLag*hk*1.5; transformed.x+=sin(uTime*1.7+hang.y+hang.x*6.)*.035*hang.x; transformed.z+=cos(uTime*1.3+hang.y*2.+hang.x*5.)*.03*hang.x;`); };
  const o = new THREE.Mesh(g, m); o.castShadow = true; o.frustumCulled = false; o.userData.lag = un.uLag.value; o.userData.part = un.uPart; return o;
}
function dissolve(mat, y0, y1) { // the dead have no feet: the hem frays into mist
  mat.onBeforeCompile = s => { s.uniforms.uNoise = U.uNoise; s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; uniform sampler2D uNoise; uniform float uTime;').replace('#include <map_fragment>', `#include <map_fragment>
      float dn=texture2D(uNoise,vec2(atan(vLP.x,vLP.z)*.5,vLP.y*.35-uTime*.05)).g*.8+texture2D(uNoise,vLP.xz*3.+uTime*.02).b*.2; float dk=smoothstep(float(${y0}),float(${y1}),vLP.y); if(dn>dk+.18) discard; diffuseColor.rgb*=mix(.35,1.,dk);
      float muck=smoothstep(.5,.72,texture2D(uNoise,vLP.xy*.8).r); diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.36,.3),muck*.8);`); }; mat.customProgramCacheKey = () => 'dissolve' + y0; return mat;
}

export function makeOnryo(T) {
  const root = new THREE.Group(), body = G(root, 0, 0, 0), R = {};
  const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, clearcoat: .35, clearcoatRoughness: .5, emissive: 0x24323a, emissiveIntensity: .22 }), pale = new THREE.MeshPhysicalMaterial({ color: 0x8f918b, roughness: .5, clearcoat: .3, emissive: 0x1c282e, emissiveIntensity: .2 });
  const jaw = { value: 0 }; skin.onBeforeCompile = s => { s.uniforms.uJaw = jaw; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uJaw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat jk=smoothstep(-.054,-.074,position.y)*step(0.,position.z); transformed.y-=uJaw*.05*jk; transformed.z-=uJaw*.012*jk;'); }; // the jaw drops further than it should
  const white = dissolve(fabric(T, 0xb9bbb4, { emissive: 0x1a262c, emissiveIntensity: .35 }), -.62, .15);
  add(body, drape(1.3, [[0, .155], [.14, .165], [.3, .185], [.6, .235], [1, .34]], { folds: 12, depth: .13, seed: 2 }), white, 0, .62, 0);
  R.chest = G(body, 0, 1.2, 0); const cl = fabric(T, 0xb4b6af, { emissive: 0x1a262c, emissiveIntensity: .3 });
  add(R.chest, drape(.42, [[0, .075], [.12, .16], [.35, .185], [1, .16]], { folds: 7, depth: .05, seed: 5, rows: 14 }), cl, 0, .1, 0);
  const sash = new THREE.CylinderGeometry(.166, .176, .1, 32, 1, true); sash.scale(1, 1, .76); add(R.chest, sash, fabric(T, 0x6d6a60), 0, -.09, 0);
  for (const s of [-1, 1]) { const e = add(R.chest, new THREE.BoxGeometry(.05, .4, .014), cl, s * .045, .12, .118); e.rotation.set(-.12, s * .25, s * .3); } // collar crossed the wrong way, as for burial
  R.neck = G(R.chest, 0, .3, .01); limb(R.neck, pale, .036, .044, -.13); limb(R.neck, pale, .044, .062, .17); R.head = G(R.neck, 0, .2, .015);
  add(R.head, faceGeo(), skin);
  const eyeM = new THREE.MeshPhysicalMaterial({ color: 0xb8b7a6, roughness: .12, clearcoat: 1, emissive: 0x6a7470, emissiveIntensity: .35 }), pup = new THREE.MeshBasicMaterial({ color: 0x030202 }); R.eyes = [];
  for (const s of [-1, 1]) { const e = G(R.head, s * .031, s > 0 ? -.002 : .007, .071), b = new THREE.SphereGeometry(s > 0 ? .0115 : .0145, 18, 14); add(e, b, eyeM); add(e, new THREE.SphereGeometry(.0042, 8, 8), pup, 0, s > 0 ? -.004 : 0, s > 0 ? .0088 : .0123); R.eyes.push(e); }
  R.hair = hairMesh(); R.hair.userData.jaw = jaw; R.hairG = G(R.head, 0, .012, -.004); R.hairG.add(R.hair);
  R.arms = [-1, 1].map(s => {
    const sh = G(R.chest, s * .16, .235, 0), up = limb(sh, pale, .034, .028, .27), el = G(sh, 0, -.27, 0), lo = limb(el, pale, .026, .018, .26), wr = G(el, 0, -.26, 0), hd = hand(wr, pale, 1.65);
    const sl = drape(.34, [[0, .06], [.5, .085], [1, .125]], { folds: 6, depth: .1, flat: .55, seed: s, rows: 10, seg: 40 }); add(sh, sl, cl, 0, -.17, 0);
    add(sh, new THREE.SphereGeometry(.056, 20, 14), cl, 0, -.018, 0); const bag = drape(.36, [[0, .088], [.35, .125], [1, .155]], { folds: 5, depth: .12, flat: .72, seed: s + 3, rows: 12, seg: 40 }); add(el, bag, cl, 0, -.13, -.035); return { s, sh, el, wr, f: hd.f };
  });
  R.light = new THREE.PointLight(0x7fb4c4, 0, 5, 2); R.light.position.set(0, 1.5, .5); root.add(R.light);
  root.visible = false; const st = { twitch: 0, tw: new THREE.Vector3(), lastX: 0, lastZ: 0, pose: 0 };
  return {
    root, R, st,
    /** snap straight into the lunge, hair thrown back off her eyes */
    strike() { st.pose = 1; st.tw.set(0, 0, 0); st.twitch = .25; R.hair.userData.lag.set(0, 0, 0); },
    /** mode drives the posture; `time` is quantised so she moves like missing frames */
    update(dt, time, mode, near) {
      const hunt = mode === 'hunt' || mode === 'scare', tq = Math.floor(time * (hunt ? 11 : 7)) / (hunt ? 11 : 7), s = (f, p = 0) => Math.sin(tq * f + p);
      if ((st.twitch -= dt) < 0) { st.twitch = hunt ? .12 + Math.random() * .5 : .7 + Math.random() * 3; st.tw.set((Math.random() - .5) * .7, (Math.random() - .5) * .9, (Math.random() - .5) * 1.1).multiplyScalar(hunt ? 1 : .55); }
      st.tw.multiplyScalar(Math.exp(-dt * 6)); st.pose += ((hunt ? 1 : 0) - st.pose) * Math.min(1, dt * 3); const h = st.pose, feast = mode === 'feast';
      body.position.y = .02 + s(1.4) * .025; body.rotation.set(.05 + h * .2, s(.9) * .04, s(.7) * .05); R.chest.rotation.set(.16 + h * .28 + s(1.1) * .03 + (feast ? .6 : 0), s(1.3) * .06, .07 + s(.8) * .05);
      R.neck.rotation.set(-.05 - h * .3, 0, .16 + h * .22); R.head.rotation.set(.2 - h * .28 + st.tw.x, st.tw.y * .6, .24 + st.tw.z + s(.6) * .05);
      R.hairG.rotation.set(-(R.head.rotation.x + R.neck.rotation.x + R.chest.rotation.x) * .75, 0, -(R.head.rotation.z + R.neck.rotation.z) * .8);
      R.hair.userData.part.value = mode === 'scare' ? 1 : 0;
      if (mode === 'scare') { R.head.rotation.x = -(body.rotation.x + R.chest.rotation.x + R.neck.rotation.x) - .06 + st.tw.x * .3; R.head.rotation.z = -.12 + st.tw.z * .4; R.hairG.rotation.set(-.12, 0, .04); } // chin up, so you get all of her face
      for (const a of R.arms) { const o = a.s > 0 ? 1.3 : 0; a.sh.rotation.set(-.55 - h * .95 + s(1.2, o) * .08 + (a.s < 0 ? .12 : 0), 0, a.s * (.16 + s(.9, o) * .03)); a.el.rotation.set(-.75 + h * .35 + s(1.5, o) * .07, 0, 0); a.wr.rotation.set(1.15 - h * 1.0 + s(2.1, o) * .1, 0, a.s * .15); a.f.forEach(([p, q], i) => { const c = i === 4 ? .2 : .16 + h * .22 + Math.max(0, s(3.3, i + o)) * .3; p.rotation.x = c * (h > .5 ? -.7 : -.6); q.rotation.x = -c - .2; }); }
      const vx = (root.position.x - st.lastX) / Math.max(dt, .001), vz = (root.position.z - st.lastZ) / Math.max(dt, .001); st.lastX = root.position.x; st.lastZ = root.position.z;
      const c = Math.cos(root.rotation.y), sn = Math.sin(root.rotation.y), lx = -(vx * c - vz * sn), lz = -(vx * sn + vz * c); R.hair.userData.lag.lerp(Math.hypot(vx, vz) > 18 ? new THREE.Vector3() : new THREE.Vector3(THREE.MathUtils.clamp(lx, -2, 2) * .06, 0, THREE.MathUtils.clamp(lz, -2, 2) * .06), Math.min(1, dt * 4));
      R.light.intensity = mode === 'scare' ? .8 + s(23) * .3 : near ? .55 + s(9) * .15 : 0; R.hairG.position.z = mode === 'scare' ? -.03 : -.004; for (const e of R.eyes) e.rotation.set(s(7) * .04, s(5) * .08, 0);
    },
  };
}

const CLOAKS = [0x2f3b52, 0x5a2f2a, 0x37452f, 0x4d4152];
export function makeAvatar(T, slot) {
  const root = new THREE.Group(), body = G(root), R = {}, cloak = fabric(T, CLOAKS[slot]), dark = fabric(T, new THREE.Color(CLOAKS[slot]).multiplyScalar(.5)), skin = new THREE.MeshPhysicalMaterial({ color: 0xa87f63, roughness: .6, sheen: .3 }), wood = new THREE.MeshStandardMaterial({ map: T.beam.map, normalMap: T.beam.normalMap, roughness: .6 });
  R.legs = [-1, 1].map(s => { const h = G(body, s * .085, .72, 0); limb(h, dark, .07, .05, .36); const k = G(h, 0, -.36, 0); limb(k, dark, .05, .04, .28); const ft = add(k, new THREE.BoxGeometry(.085, .035, .24), wood, 0, -.32, .04); add(k, new THREE.BoxGeometry(.08, .05, .02), wood, 0, -.345, .09); add(k, new THREE.BoxGeometry(.08, .05, .02), wood, 0, -.345, -.02); const f = new THREE.SphereGeometry(1, 10, 8); f.scale(.036, .03, .1); add(k, f, fabric(T, 0x9a978c), 0, -.285, .045); return { h, k, ft }; });
  add(body, drape(.78, [[0, .17], [.3, .2], [1, .27]], { folds: 9, depth: .1, seed: slot }), cloak, 0, .66, 0);
  R.chest = G(body, 0, 1.02, 0); add(R.chest, drape(.48, [[0, .08], [.16, .185], [.5, .205], [1, .18]], { folds: 6, depth: .05, seed: slot + 4, rows: 14 }), cloak, 0, .19, 0);
  const obi = new THREE.CylinderGeometry(.19, .195, .12, 32, 1, true); obi.scale(1, 1, .75); add(R.chest, obi, dark, 0, .0, 0);
  R.head = G(R.chest, 0, .55, .01); add(R.head, faceGeo(true), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .56, sheen: .25, sheenColor: new THREE.Color(.6, .25, .15) })); limb(R.head, skin, .04, .05, .16);
  const white = new THREE.MeshPhysicalMaterial({ color: 0x9d978a, roughness: .2, clearcoat: 1 }), iris = new THREE.MeshPhysicalMaterial({ color: 0x0d0704, roughness: .1, clearcoat: 1 }), lidM = new THREE.MeshStandardMaterial({ color: 0x8a5a42, roughness: .6 });
  for (const s of [-1, 1]) { const e = G(R.head, s * .029, .007, .0735); add(e, new THREE.SphereGeometry(.0112, 18, 14), white); add(e, new THREE.SphereGeometry(.0058, 14, 10), iris, 0, 0, .0066); const up = add(e, new THREE.SphereGeometry(.0126, 20, 8, 0, 6.29, 0, 1.22), lidM); up.rotation.x = .16; const lo = add(e, new THREE.SphereGeometry(.0122, 20, 8, 0, 6.29, 0, 1.1), lidM); lo.rotation.x = Math.PI - .12; }
  const mask = new THREE.SphereGeometry(1, 40, 24, Math.PI, Math.PI, 1.72, 1.1), mk = mask.attributes.position; for (let i = 0; i < mk.count; i++) { const x = mk.getX(i), y = mk.getY(i), z = Math.abs(mk.getZ(i)), n = Math.exp(-x * x * 14); mk.setXYZ(i, x * .09, y * .118 + .004 + n * .012 * (y > -.35), z * (.104 + n * .014 * (y > -.6)) + Math.sin(x * 14 + y * 9) * .0012); } mask.computeVertexNormals(); add(R.head, mask, fabric(T, new THREE.Color(CLOAKS[slot]).multiplyScalar(.75)), 0, 0, -.001); // the zukin's end, drawn across nose and mouth against the rain
  const hood = new THREE.SphereGeometry(1, 36, 26, 0, Math.PI * 2, 0, Math.PI * .86), hp = hood.attributes.position; // okoso-zukin: a cloth hood open at the face
  for (let i = 0; i < hp.count; i++) { let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); const fr = z > .35 && y > -.75 ? Math.min(1, (z - .35) * 2.2) : 0; z -= fr * (z - .42) * .95; x *= 1 + fr * .06; const low = y < -.2 ? (-.2 - y) * .55 : 0; hp.setXYZ(i, x * (.112 + low * .07), y * .145 + .008, z * (.13 + low * .03) - .008); } hood.computeVertexNormals(); add(R.head, hood, cloak);
  add(R.head, new THREE.TorusGeometry(.088, .013, 8, 30).scale(.98, 1.28, 1), dark, 0, .005, .058);
  R.arms = [-1, 1].map(s => { const sh = G(R.chest, s * .175, .36, 0); add(sh, new THREE.SphereGeometry(.066, 20, 14), cloak, 0, -.016, 0); add(sh, drape(.3, [[0, .065], [1, .1]], { folds: 5, depth: .08, flat: .7, seed: s, rows: 8, seg: 32 }), cloak, 0, -.13, 0); const el = G(sh, 0, -.27, 0); add(el, new THREE.SphereGeometry(.07, 16, 12), cloak); add(el, drape(.24, [[0, .088], [1, .125]], { folds: 5, depth: .1, flat: .72, seed: s + 2, rows: 8, seg: 32 }), cloak, 0, -.09, -.02); limb(el, skin, .03, .022, .25); const wr = G(el, 0, -.25, 0), hh = hand(wr, skin, 1); return { s, sh, el, wr, f: hh.f }; });
  // lantern on its pole in the right hand (the avatar faces +z, so its right is -x)
  const A = R.arms[0], stick = G(A.wr, 0, -.07, 0); const st = new THREE.CylinderGeometry(.009, .012, .5, 8); st.rotateX(Math.PI / 2); add(stick, st, wood, 0, 0, .17); R.swing = G(stick, 0, 0, .4); const L = makeChochin('御用', { scale: .95 }); R.swing.add(L); R.lantern = L; R.stick = stick; L.traverse(o => { o.castShadow = false; });
  let ph = 0, down = 0, lamp = 1, vy = 0, sway = 0, lp = 0; const lampPos = new THREE.Vector3();
  return {
    root, R, lampPos,
    update(dt, time, s) { // s: {speed, pitch, lantern, state}
      ph += dt * (2.2 + s.speed * 2.5) * (s.speed > .2 ? 1 : 0); const w = Math.min(1, s.speed / 2.2), run = Math.max(0, (s.speed - 2.6) / 1.6);
      down += ((s.state === 'down' ? 1 : 0) - down) * Math.min(1, dt * 5); body.rotation.x = down * 1.42; body.position.set(0, down * .2 + Math.abs(Math.sin(ph)) * .028 * w, 0);
      R.legs.forEach((l, i) => { const a = ph + i * Math.PI; l.h.rotation.x = -Math.sin(a) * (.42 + run * .3) * w; l.k.rotation.x = Math.max(0, Math.cos(a)) * (.6 + run * .6) * w; });
      R.chest.rotation.set(.05 + run * .22, Math.sin(ph) * .07 * w, 0); R.head.rotation.x = -s.pitch * .75 + Math.sin(time * 1.1) * .02 - down * .5;
      const [a, b] = R.arms; a.sh.rotation.set(-.75 + Math.sin(ph) * .08 * w - s.pitch * .3, 0, -.12); a.el.rotation.x = -.85; a.wr.rotation.x = 0; R.stick.rotation.x = 1.45 + s.pitch * .3 - down; b.sh.rotation.set(Math.sin(ph) * (.35 + run * .4) * w, 0, .14); b.el.rotation.x = -.25 - run * .8;
      a.f.forEach(([p, q]) => { p.rotation.x = -1.1; q.rotation.x = -1.3; }); const f = Math.cos(ph) * w; vy += ((f - lp) * 6 - sway * 28 - vy * 2.4) * dt; lp = f; sway += vy * dt; R.swing.rotation.set(sway * .8 + Math.sin(time * 1.4) * .03, 0, sway * .5 + Math.sin(time * 1.1) * .04);
      lamp += ((s.lantern && s.state === 'up' ? 1 : 0) - lamp) * Math.min(1, dt * 9); setFlame(R.lantern, lamp); R.lantern.getWorldPosition(lampPos); lampPos.y -= .25; return lamp;
    },
  };
}

/** What touches the lens when she has you: a curtain of wet hair, and a hand. */
export function makeLens(ghost) {
  const root = new THREE.Group(), P = [], I = [], r = i => { const v = Math.sin(i * 57.3 + 4) * 43758.5; return v - Math.floor(v); }; root.visible = false;
  for (let s = 0; s < 210; s++) { let x = (r(s) - .5) * .74; if (Math.abs(x) < .075 && r(s + 300) > .16) x += Math.sign(x || 1) * .09; const w = .0012 + r(s + 500) * .0042, len = .34 + r(s + 700) * .34, bend = (r(s + 900) - .5) * .09 - x * .12, z = -.19 - r(s + 1100) * .035; for (let k = 0; k <= 8; k++) { const t = k / 8, b = P.length / 3, cx = x + bend * t * t + Math.sin(t * 7 + s) * .004, ww = w * (1 - t * .8); P.push(cx - ww, .27 - t * len, z, cx + ww, .27 - t * len, z); if (k) I.push(b - 2, b, b - 1, b - 1, b, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const hair = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x030405, side: THREE.DoubleSide, fog: false })); hair.frustumCulled = false; hair.renderOrder = 3; root.add(hair);
  const pale = new THREE.MeshPhysicalMaterial({ color: 0x8f9a98, roughness: .42, clearcoat: .5, emissive: 0x1c282e, emissiveIntensity: .35 }), arm = G(root), h = hand(arm, pale, 1.75); const fore = limb(arm, pale, .024, .03, -.3); fore.position.y = .0; arm.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; } });
  return { root, hair, hand: arm, fingers: h.f };
}
/** Your own sleeve, hand, pole and lantern. Rides the camera with spring inertia. */
export function makeHands(T) {
  const root = new THREE.Group(), skin = new THREE.MeshPhysicalMaterial({ color: 0x7a5540, roughness: .72, sheen: .4, sheenColor: new THREE.Color(.5, .2, .1), emissive: 0x6b3a20, emissiveIntensity: .12 }), wood = new THREE.MeshStandardMaterial({ map: T.beam.map, normalMap: T.beam.normalMap, roughness: .5 }), cl = fabric(T, 0x39465c, { sheen: 0, normalScale: new THREE.Vector2(.25, .25), roughness: 1, roughnessMap: null, emissive: 0x4a4038, emissiveMap: T.cloth.map, emissiveIntensity: .8 }), g = G(root, .27, -.215, -.42);
  const grip = new THREE.Vector3(.036, -.03, .035), reach = new THREE.Vector3(-.09, .15, -.24).normalize(), arm = G(g); // forearm: local -y runs elbow to grip
  arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), reach); arm.position.copy(grip).addScaledVector(reach, -.29);
  const fore = limb(arm, skin, .036, .024, .25); fore.position.y = .02; add(arm, drape(.3, [[0, .078], [.6, .062], [1, .054]], { folds: 6, depth: .12, flat: .8, seed: 1, rows: 12, seg: 40 }), cl, 0, .04, 0); const h = hand(G(arm, 0, -.225, 0), skin, .95); h.h.rotation.set(.1, 2.5, 0); h.f.forEach(([a, b], i) => { a.rotation.x = i === 4 ? -.7 : -1.45; b.rotation.x = i === 4 ? -.7 : -1.6; });
  const pole = new THREE.CylinderGeometry(.0062, .0085, .46, 10); pole.rotateX(Math.PI / 2); pole.translate(0, 0, -.13); const stick = G(g, .035, .0, -.0); stick.rotation.set(.42, .16, 0); add(stick, pole, wood);
  const swing = G(stick, 0, 0, -.35), L = makeChochin('御用', { scale: .62 }); swing.add(L); L.userData.glow.scale.setScalar(.95);
  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  const ofuda = new THREE.Group(); root.add(ofuda);
  let sx = 0, sz = 0, vx = 0, vz = 0, lamp = 1, raise = 1, lagX = 0, lagY = 0; const flamePos = new THREE.Vector3();
  return {
    root, flamePos, L,
    update(dt, time, s) { // s: {dyaw, dpitch, bobX, bobY, speed, on, dread, down}
      const k = Math.min(dt, .04); vx += (-sx * 60 - vx * 3.2 + s.dpitch * 26 - s.accel * 1.6) * k; vz += (-sz * 60 - vz * 3.2 + s.dyaw * 30 + s.bobX * 9) * k; sx += vx * k; sz += vz * k;
      raise += ((s.down ? -.6 : s.on ? 1 : .28) - raise) * Math.min(1, dt * 6); lagX += (THREE.MathUtils.clamp(s.dyaw * 1.1, -.09, .09) - lagX) * Math.min(1, dt * 9); lagY += (THREE.MathUtils.clamp(s.dpitch * .8, -.06, .06) - lagY) * Math.min(1, dt * 9);
      const tr = s.dread / 100, sh = tr * tr * .007; g.position.set(.27 + lagX + s.bobX * .012 + Math.sin(time * 31) * sh, -.215 - (1 - raise) * .24 - lagY + s.bobY * .012 + Math.sin(time * 37 + 1) * sh, -.42); g.rotation.set(-(1 - raise) * .5, 0, lagX * .8);
      swing.rotation.set(-.42 - g.rotation.x + sx + Math.sin(time * 1.3) * .03, -.16, sz + Math.sin(time * .9) * .035); lamp += ((s.on ? 1 : 0) - lamp) * Math.min(1, dt * 11);
      const fl = lamp * (.88 + .08 * Math.sin(time * 11 + Math.sin(time * 7) * 2) + .05 * Math.sin(time * 23.7) - tr * .28 * Math.max(0, Math.sin(time * 17) * Math.sin(time * 5.3))); setFlame(L, fl); L.getWorldPosition(flamePos); flamePos.y -= .16; return fl;
    },
  };
}
