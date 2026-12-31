// Articulated figures: the woman, your companions, and your own hand with the torch.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { blobTex } from './textures.js';
import { U } from './materials.js';
import { makeArms, figureHand, gesture } from './arms.js';
import { makeHand, skinMaterial } from './hand.js';
export { loadHands } from './hand.js';

let halo; export const glowTex = () => halo ||= blobTex();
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


const bump = (d, x, y, z, w) => Math.exp(-((d.x - x) ** 2 + (d.y - y) ** 2 + (d.z - z) ** 2) / (w * w));
// the cut: from ear to ear, curling up at the ends
const cutY = x => -.475 + .5 * Math.pow(Math.abs(x), 1.55), cutH = x => { const k = Math.abs(x) / .8; return k >= 1 ? 0 : .07 * Math.pow(1 - k * k, .75) + .006; };
/** One head, sculpted by pushing a sphere about. kind: 'man' | 'woman' (companions) | 'her' */
function faceGeo(kind) {
  const her = kind === 'her', fem = her || kind === 'woman', g = new THREE.SphereGeometry(1, her ? 150 : 90, her ? 120 : 70), p = g.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); const f = v.z > 0 ? 1 : 0, eL = bump(v, -.36, .06, .9, .18), eR = bump(v, .36, .06, .9, .18), eyes = eL + eR, nose = bump(v, 0, -.16, 1, .1) + bump(v, 0, -.02, 1, .085) * .62 + bump(v, 0, .1, 1, .085) * .34, wing = bump(v, -.09, -.19, .97, .055) + bump(v, .09, -.19, .97, .055);
    const lipU = bump(v, 0, -.41, .9, .05) + bump(v, -.1, -.425, .89, .055) + bump(v, .1, -.425, .89, .055), lipL = bump(v, 0, -.5, .86, .07) + bump(v, -.08, -.49, .86, .05) + bump(v, .08, -.49, .86, .05), part = Math.exp(-((v.y + .455) ** 2) / .00025) * (Math.abs(v.x) < .2 ? 1 - (v.x / .2) ** 2 : 0) * f, brow = bump(v, -.36, .27, .88, .15) + bump(v, .36, .27, .88, .15), cheek = bump(v, -.52, -.16, .8, .2) + bump(v, .52, -.16, .8, .2), chin = bump(v, 0, -.78, .6, .16);
    let r = 1 + f * (-.09 * eyes + (fem ? .12 : .16) * nose + .035 * wing + (fem ? .02 : .045) * brow + .035 * cheek + .06 * chin); if (!her) r += f * (.016 * lipU + .02 * lipL - .02 * part);
    const q = .95 + .07 * Math.sin(v.x * 9 + 2) * Math.sin(v.y * 7); let R, Gc, B; if (her) { R = .55 * q; Gc = .455 * q; B = .40 * q; } else if (fem) { R = .47 * q; Gc = .30 * q; B = .215 * q; } else { R = .37 * q; Gc = .215 * q; B = .145 * q; }
    const mx = (a, r2, g2, b2) => { a = Math.min(1, Math.max(0, a)); R += (r2 - R) * a; Gc += (g2 - Gc) * a; B += (b2 - B) * a; };
    const arc = (cx, w, y0, bend, th) => { const d = (v.x - cx) / w; return Math.abs(d) < 1 && f ? Math.exp(-((v.y - y0 - bend * (1 - d * d)) ** 2) / (th * th)) * (1 - d ** 4) : 0; };
    mx(cheek * (her ? .16 : .3), her ? .56 : .62, .3, .27); mx(eyes * (her ? .62 : .4), her ? .16 : .2, her ? .075 : .1, her ? .085 : .08); mx((arc(-.36, .21, .25, .045, her ? .017 : .026) + arc(.36, .21, .25, .045, her ? .017 : .026)) * .92, .02, .014, .012); if (fem) mx(arc(-.36, .17, .06, .075, .016) + arc(.36, .17, .06, .075, .016), .01, .006, .006);
    if (!her) mx((lipU + lipL) * .75, fem ? .5 : .3, fem ? .1 : .115, fem ? .1 : .09); mx(part * .8, .08, .02, .02); mx(bump(v, -.045, -.235, .97, .022) + bump(v, .045, -.235, .97, .022), .08, .03, .03);
    if (her && f) mx((arc(-.36, .165, .045, .085, .02) + arc(.36, .165, .045, .085, .02)), .02, .008, .01); // eyeliner
    if (her && f) { const h = cutH(v.x), d = Math.abs(v.y - cutY(v.x)); if (h) { const rim = Math.exp(-(((d - h) / .028) ** 2)); if (d < h) { r -= .17 * Math.min(1, (h - d) / .016); mx(1, .035, .004, .006); } else { r += .018 * rim; mx(rim * .9, .34, .035, .04); mx(Math.exp(-(((d - h) / .075) ** 2)) * .4, .42, .16, .17); } } }
    { const line = .66 - .95 * v.x * v.x - (Math.abs(v.x) > .6 ? (Math.abs(v.x) - .6) * 1.6 : 0), k = v.z < .12 ? 1 : Math.min(1, Math.max(0, (v.y - line) / .05)); mx(k, .016, .012, .012); } // scalp under the hair
    const y = v.y * r, nar = y < 0 ? 1 + y * (fem ? .34 : .25) : 1; p.setXYZ(i, v.x * r * (her ? .0735 : fem ? .075 : .079) * nar, y * .112, v.z * r * .095); c.set([R, Gc, B], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
function eyes(head, { her = false, fem = false, lid = 0x8a5a42 } = {}) {
  const white = new THREE.MeshPhysicalMaterial({ color: her ? 0xc9c6bb : 0x9d978a, roughness: .12, clearcoat: 1 }), iris = new THREE.MeshPhysicalMaterial({ color: her ? 0x120505 : 0x0d0704, roughness: .08, clearcoat: 1 }), lm = new THREE.MeshStandardMaterial({ color: lid, roughness: .6 }), out = [];
  for (const s of [-1, 1]) { const e = G(head, s * .0285, .007, .0735), b = G(e); add(b, new THREE.SphereGeometry(her ? .0124 : .0112, 22, 16), white); add(b, new THREE.SphereGeometry(her ? .0069 : .0062, 20, 14), iris, 0, 0, her ? .0068 : .0064); const up = add(e, new THREE.SphereGeometry(her ? .0136 : .0126, 22, 8, 0, 6.29, 0, her ? 1.3 : fem ? 1.12 : 1.2), lm), lo = add(e, new THREE.SphereGeometry(her ? .0132 : .0122, 22, 8, 0, 6.29, 0, her ? 1.2 : 1.06), lm); up.rotation.set(her ? .06 : .14, 0, s * (her ? .13 : -.08)); lo.rotation.x = Math.PI - .1; out.push(b); }
  return out;
}
const vskin = () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, sheen: .25, sheenColor: new THREE.Color(.6, .25, .15) });
/** Hair as hanging ribbons rooted on the scalp, curtaining the face. */
function hairMesh({ n = 1500, len0 = .62, fringe = 0, gap = .4, parted = 0 } = {}) {
  const P = [], N = [], A = [], I = [], SEG = 14, r = i => { const v = Math.sin(i * 91.7 + 13) * 43758.5; return v - Math.floor(v); };
  for (let s = 0; s < n; s++) {
    const a = r(s) * Math.PI * 2, el = .16 + r(s + 999) * 1.15, front = Math.cos(a) > gap && Math.abs(Math.sin(a)) < .74; if (front && !fringe) continue;
    const len = front ? fringe * (.85 + r(s + 55) * .3) : len0 * (.86 + r(s + 55) * .28), w0 = .002 + r(s + 33) * .0036, ph = r(s + 11) * 6.28, wav = .002 + r(s + 5) * .009;
    for (let k = 0; k <= SEG; k++) {
      const t = k / SEG, ln = t * len, over = Math.min(1, ln / (front ? .07 : .12)), R = 1 + .13 * over; // over the skull, then straight down
      const el2 = el * (1 - over), x = Math.sin(a) * Math.cos(el2) * .088 * R + Math.sin(a) * ln * .05, z = Math.cos(a) * Math.cos(el2) * .103 * R + Math.cos(a) * ln * .03, y = Math.sin(el2) * .125 * R - Math.max(0, ln - .1);
      const cl = Math.sin(t * 9 + ph) * wav * t, w = w0 * (1 - t * .75), tx = Math.cos(a), tz = -Math.sin(a), b = P.length / 3;
      for (const e of [-1, 1]) { P.push(x + tx * (w * e + cl), y, z + tz * (w * e + cl)); N.push(Math.sin(a), .25, Math.cos(a)); A.push(Math.max(0, ln - .1), ph); }
      if (k) I.push(b - 2, b, b - 1, b - 1, b, b + 1);
    }
  }
  if (parted) for (let s = 0; s < parted; s++) { // combed from the crown line, down past the temples
    const sd = s % 2 ? 1 : -1, e0 = .74 + r(s + 7000) * 1.5, a1 = sd * (.93 + r(s + 7100) * .95 + (e0 - .74) * .35), len = len0 * (.8 + r(s + 7200) * .34), w0 = .0022 + r(s + 7300) * .0034, ph = r(s + 7400) * 6.28, A0 = new THREE.Vector3(sd * .02, Math.sin(e0), Math.cos(e0)), A1 = new THREE.Vector3(Math.sin(a1), -.02, Math.cos(a1)), arcL = .15, lift = 1.07 + r(s + 7500) * .07;
    for (let k = 0; k <= SEG; k++) {
      const ln = Math.pow(k / SEG, .85) * (len + arcL), q = Math.min(1, ln / arcL), dn = Math.max(0, ln - arcL), d = A0.clone().lerp(A1, q * q * (3 - 2 * q)).normalize(), puff = 1 + .13 * Math.sin(Math.PI * q), x = d.x * .0835 * lift * puff + Math.sin(a1) * dn * .05, y = d.y * .114 * lift * (1 + .02 * Math.sin(Math.PI * q)) - dn, z = d.z * .099 * lift + Math.cos(a1) * dn * .02, w = w0 * (1 - .6 * k / SEG), b = P.length / 3, tx = q < 1 ? -d.z * .3 : Math.cos(a1), tz = q < 1 ? 1 : -Math.sin(a1), L = Math.hypot(tx, tz);
      for (const e of [-1, 1]) { P.push(x + tx / L * w * e, y, z + tz / L * w * e); N.push(d.x, d.y * (1 - q) + .15, d.z); A.push(dn, ph); } if (k) I.push(b - 2, b, b - 1, b - 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('hang', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I);
  const m = new THREE.MeshPhysicalMaterial({ color: 0x060506, roughness: .42, clearcoat: .3, clearcoatRoughness: .35, side: THREE.DoubleSide }), un = { uLag: { value: new THREE.Vector3() } };
  m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.uniforms.uLag = un.uLag; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 hang; uniform float uTime; uniform vec3 uLag;').replace('#include <begin_vertex>', `#include <begin_vertex>
    float hk=hang.x*hang.x; transformed+=uLag*hk*1.5; transformed.x+=sin(uTime*1.7+hang.y+hang.x*6.)*.035*hang.x; transformed.z+=cos(uTime*1.3+hang.y*2.+hang.x*5.)*.03*hang.x;`); };
  const o = new THREE.Mesh(g, m); o.castShadow = true; o.frustumCulled = false; o.userData.lag = un.uLag.value; return o;
}

/** The staff of 1968: a nurse in white, or a surgeon in green. Same cloth and faces as everybody else. */
export function makeStaff(T, doctor = false) {
  const root = G({ add() {} }), body = G(root), white = fabric(T, doctor ? 0x3f6156 : 0xaeb3aa, { sheen: .2 }), trim = fabric(T, doctor ? 0x37564c : 0xa2a79e), stocking = fabric(T, doctor ? 0x39584e : 0x9b9a92), glove = new THREE.MeshPhysicalMaterial({ color: doctor ? 0x8f8468 : 0xa37a62, roughness: .45, sheen: .2 }), shoe = new THREE.MeshPhysicalMaterial({ color: 0x9a988e, roughness: .4 }), R = {};
  R.legs = [-1, 1].map(s => { const h = G(body, s * .08, .88, 0); limb(h, stocking, doctor ? .085 : .062, doctor ? .07 : .046, .42); const k = G(h, 0, -.42, 0); limb(k, stocking, doctor ? .068 : .045, doctor ? .06 : .03, .4); add(k, KNUCKLE, stocking).scale.setScalar(doctor ? .066 : .045); const f = new THREE.SphereGeometry(1, 16, 10); f.scale(.04, .032, .115); add(k, f, shoe, 0, -.43, .045); return { h, k }; });
  R.hips = G(body, 0, 1.0, 0); add(R.hips, drape(doctor ? .66 : .5, [[0, .142], [.2, .172], [.55, .195], [1, doctor ? .225 : .235]], { folds: 9, depth: .05, seed: 4, rows: 22 }), white, 0, doctor ? -.32 : -.24, 0); R.chest = G(body, 0, 1.0, 0); add(R.chest, drape(.47, [[0, .064], [.09, .135], [.24, .172], [.6, .16], [1, .14]], { folds: 6, depth: .025, seed: 7, rows: 20, flat: .7 }), white, 0, .225, 0); const belt = new THREE.CylinderGeometry(.15, .15, .045, 40, 1, true); belt.scale(1, 1, .72); add(R.chest, belt, trim, 0, 0, 0);
  R.neck = G(R.chest, 0, .41, 0); limb(R.neck, glove, .038, .046, -.12); R.head = G(R.neck, 0, .175, .012); add(R.head, faceGeo(doctor ? 'man' : 'woman'), vskin()); eyes(R.head, { fem: !doctor });
  { const g = new THREE.SphereGeometry(1, 40, 24, Math.PI * 1.08, Math.PI * .84, 1.6, 1.2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = Math.abs(p.getZ(i)), n = Math.exp(-x * x * 13) * Math.exp(-((y + .16) ** 2) * 8); p.setXYZ(i, x * .0865 * (1 + y * .2), y * .121 + .002, z * .106 + n * .0135 + Math.sin(y * 34) * .001); } g.computeVertexNormals(); const m = fabric(T, doctor ? 0x6f8a80 : 0xc4c6be); m.side = THREE.DoubleSide; add(R.head, g, m); }
  if (doctor) { const c = new THREE.SphereGeometry(1, 36, 16, 0, 6.29, 0, 1.5), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), y = p.getY(i); p.setXYZ(i, p.getX(i) * (.092 + .004 * Math.sin(a * 13)), y * .118 + .028 + (1 - y) * -.012, p.getZ(i) * .108 - .004); } c.computeVertexNormals(); add(R.head, c, trim); }
  else { const hair = new THREE.MeshPhysicalMaterial({ color: 0x0b0a0a, roughness: .78, sheen: .2 }), h = new THREE.SphereGeometry(1, 40, 26), p = h.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), open = z > .1 && y < .55 ? 1 - Math.min(1, (z - .1) * 2.6) * .32 : 1, st = 1 + .012 * Math.sin(Math.atan2(x, z) * 40); p.setXYZ(i, x * .0895 * st, y * .121 * (y < 0 ? .8 : 1) + .012, (z * .107 * st - .01) * open); } h.computeVertexNormals(); add(R.head, h, hair); add(R.head, new THREE.SphereGeometry(.045, 20, 14).scale(1.1, .9, .8), hair, 0, .015, -.115); const cap = new THREE.CylinderGeometry(.072, .064, .05, 30, 1, true, -1.35, 2.7); cap.scale(1.05, 1, 1.25); const m = fabric(T, 0xc9ccc4); m.side = THREE.DoubleSide; const o = add(R.head, cap, m, 0, .142, .012); o.rotation.x = -.3; o.scale.setScalar(1.06); }
  R.arms = [-1, 1].map(s => { const sh = G(R.chest, s * .15, .335, 0); add(sh, new THREE.SphereGeometry(.057, 20, 14), white, s * -.005, -.018, 0); add(sh, drape(.3, [[0, .058], [1, .054]], { folds: 4, depth: .05, flat: .95, seed: s, rows: 10, seg: 32 }), white, 0, -.14, 0); const el = G(sh, 0, -.285, 0); add(el, KNUCKLE, doctor ? white : glove).scale.setScalar(doctor ? .053 : .036); if (doctor) add(el, drape(.24, [[0, .054], [.8, .048], [1, .046]], { folds: 4, depth: .05, flat: .95, seed: s + 3, rows: 10, seg: 32 }), white, 0, -.12, 0); else limb(el, glove, .036, .026, .25); const w = G(el, 0, -.255, 0); add(w, new THREE.SphereGeometry(1, 16, 12).scale(.034, .05, .02), glove, 0, -.045, .004); for (let i = 0; i < 4; i++) { const q = G(w, -.024 + i * .016, -.085, .006); q.rotation.x = -.5; limb(q, glove, .0085, .0075, .035); const q2 = G(q, 0, -.035, 0); q2.rotation.x = -.7; limb(q2, glove, .0078, .006, .032); } const th = G(w, -s * .034, -.03, .01); th.rotation.set(-.4, 0, -s * .6); limb(th, glove, .01, .0075, .05); return { sh, el, w }; });
  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.material.userData.mine = 'shared'; } }); return { root, body, R };
}

/** Kuchisake-onna: red coat, gauze mask, tailor's shears. */
let HERS = null;
/** kind: null is the one in the red coat. gown: Sayo in 1968, before. shop: Sayo in 1979, as it should have been. mother: hers. */
export function makeWoman(T, kind = null) {
  const own = !kind, GOWN = kind === 'gown', SHOP = kind === 'shop';
  const root = new THREE.Group(), body = G(root), R = {}, coat = own ? fabric(T, 0x6f0d10, { sheen: .7, sheenColor: new THREE.Color(.55, .08, .07), emissive: 0x2a0203, emissiveIntensity: .35 }) : fabric(T, GOWN ? 0xb9c4bf : SHOP ? 0x23355c : 0x4a4238, { emissive: GOWN ? 0x30383a : 0x0a0a0c, emissiveIntensity: .4 }), dark = fabric(T, own ? 0x4d0709 : GOWN ? 0x8ea39b : SHOP ? 0x141c30 : 0x6a2f24), stocking = new THREE.MeshPhysicalMaterial({ color: GOWN ? 0xb58a72 : SHOP ? 0x8a6a58 : 0x1b1413, roughness: .5, sheen: .5, sheenColor: new THREE.Color(.4, .3, .28) }), skin = new THREE.MeshPhysicalMaterial({ color: 0xb58a72, roughness: .5, sheen: .2, emissive: 0x3a2418, emissiveIntensity: .25 }), shoe = new THREE.MeshPhysicalMaterial({ color: own ? 0x7a0a0c : GOWN ? 0xb58a72 : 0x14100e, roughness: .2, clearcoat: 1 }), brass = new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: .3 }), steel = new THREE.MeshStandardMaterial({ color: 0xaab0b4, metalness: 1, roughness: .22 });
  R.legs = [-1, 1].map(s => { const h = G(body, s * .075, .86, 0); limb(h, stocking, .066, .047, .4); const k = G(h, 0, -.4, 0); limb(k, stocking, .046, .03, .38); add(k, KNUCKLE, stocking).scale.setScalar(.047); const f = new THREE.SphereGeometry(1, 16, 10); f.scale(.034, .026, .095); const ft = add(k, f, shoe, 0, -.405, .05); ft.rotation.x = .42; const heel = new THREE.CylinderGeometry(.016, .007, .085, 8); add(k, heel, shoe, 0, -.415, -.02); return { h, k }; });
  R.hips = G(body, 0, 1.0, 0); add(R.hips, drape(.62, [[0, .135], [.2, .168], [.55, .2], [1, .255]], { folds: 7, depth: .075, seed: 2, rows: 24 }), coat, 0, -.3, 0);
  R.chest = G(body, 0, 1.0, 0); add(R.chest, drape(.46, [[0, .062], [.09, .13], [.24, .162], [.6, .152], [1, .132]], { folds: 5, depth: .022, seed: 5, rows: 18, flat: .68 }), coat, 0, .22, 0);
  const belt = new THREE.CylinderGeometry(.143, .143, .05, 40, 1, true); belt.scale(1, 1, .72); add(R.chest, belt, dark, 0, .0, 0); add(R.chest, new THREE.TorusGeometry(.026, .005, 6, 4, 6.29).rotateZ(.785), steel, .02, 0, .108);
  if (SHOP) { const w = fabric(T, 0xd8d6ce); for (const s of [-1, 1]) { const c = new THREE.Shape([[0, 0], [.07, .03], [.05, .1], [0, .07]].map(V2)), l = new THREE.ExtrudeGeometry(c, { depth: .006, bevelEnabled: false }); if (s < 0) l.scale(-1, 1, 1); add(R.chest, l, w, s * .004, .33, .098).rotation.set(-.35, s * .5, 0); } add(R.chest, new THREE.BoxGeometry(.075, .026, .004), new THREE.MeshStandardMaterial({ map: badge(), roughness: .4 }), .075, .25, .134).rotation.y = .4; }
  if (own || kind === 'mother') for (const s of [-1, 1]) { const sh = new THREE.Shape([[0, 0], [.095, .02], [.075, .09], [.105, .1], [.055, .235], [.0, .16]].map(V2)), l = new THREE.ExtrudeGeometry(sh, { depth: .006, bevelEnabled: true, bevelSize: .003, bevelThickness: .002, bevelSegments: 2 }); if (s < 0) l.scale(-1, 1, 1); const m = add(R.chest, l, coat, s * .008, .19, .104); m.material = coat.clone(); m.material.side = THREE.DoubleSide; m.rotation.set(-.2, s * .42, 0); for (let i = 0; i < 3; i++) add(R.chest, new THREE.CylinderGeometry(.0125, .0125, .006, 16).rotateX(Math.PI / 2), brass, s * .052, .15 - i * .062, .112 - i * .001); const co = add(R.chest, new THREE.TorusGeometry(.066, .024, 8, 20, 2.3), coat, 0, .425, -.005); co.rotation.set(Math.PI / 2 + .25, 0, s > 0 ? -2.72 : -2.7); }
  R.neck = G(R.chest, 0, .41, .0); limb(R.neck, skin, .036, .045, -.12); R.head = G(R.neck, 0, .175, .012); add(R.head, faceGeo(own ? 'her' : 'woman'), vskin()); R.eyes = eyes(R.head, own ? { her: true, lid: 0x86675a } : { fem: true, lid: 0x9c6a52 });
  { const ivory = new THREE.MeshPhysicalMaterial({ color: 0xb5a98a, roughness: .25, clearcoat: .6 }), tg = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2); R.jaw = G(R.head); for (const u of [1, -1]) for (let i = -9; i <= 9; i++) { const x = i * .066, h = cutH(x); if (h < .02) continue; const y = cutY(x) + u * h * .56, z = Math.sqrt(Math.max(.05, 1 - x * x - y * y)), nar = 1 + y * .34, r = .945, t = add(R.jaw, tg, ivory, x * r * .075 * nar, y * r * .112, z * r * .095 - .001); t.scale.set(.0043 - Math.abs(i) * .00006, h * .072 + .0016, .003); t.rotation.set(0, Math.atan2(x, z), -x * .9); t.castShadow = false; } }
  R.hair = own || GOWN ? hairMesh({ n: 1500, len0: own ? .7 : .52, gap: .12, parted: 1500 }) : hairMesh({ n: 900, len0: SHOP ? .22 : .1, fringe: SHOP ? .05 : 0, gap: .2 }); R.hairG = G(R.head, 0, .006, -.006); R.hairG.add(R.hair);
  // gauze mask: pleated, looped behind the ears
  R.mask = G(R.head); { const g = new THREE.SphereGeometry(1, 48, 34, Math.PI * 1.08, Math.PI * .84, 1.6, 1.2), p = g.attributes.position, gz = fabric(T, 0xd6d4cb, { emissive: 0x8d9894, emissiveIntensity: .09, sheen: .1 }); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = Math.abs(p.getZ(i)), n = Math.exp(-x * x * 13) * Math.exp(-((y + .16) ** 2) * 8); p.setXYZ(i, x * .0865 * (1 + y * .2), y * .121 + .002, z * .106 + (y < -.7 ? (-.7 - y) * .02 : 0) + n * .0135 + Math.sin(y * 34) * .0009); } const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.4, uv.getY(i) * 1.8); g.computeVertexNormals(); add(R.mask, g, gz); for (const s of [-1, 1]) for (const y of [-.012, -.068]) { const l = add(R.mask, new THREE.TorusGeometry(.05, .0013, 5, 16, 1.5), gz, s * .031, y, .02); l.rotation.set(0, s > 0 ? Math.PI / 2 : Math.PI / 2, 0); l.position.x = s * (.077 + y * .12); } }
  R.arms = [-1, 1].map(s => { const sh = G(R.chest, s * .142, .335, 0); add(sh, new THREE.SphereGeometry(.0535, 20, 14), coat, s * -.005, -.018, 0); add(sh, drape(.3, [[0, .056], [1, .054]], { folds: 4, depth: .05, flat: .95, seed: s, rows: 10, seg: 32 }), coat, 0, -.14, 0); const el = G(sh, 0, -.285, 0); add(el, KNUCKLE, coat).scale.setScalar(.053); add(el, drape(.24, [[0, .054], [.8, .05], [1, .056]], { folds: 4, depth: .06, flat: .95, seed: s + 2, rows: 10, seg: 32 }), coat, 0, -.115, 0); limb(el, skin, .026, .02, .27); const wr = G(el, 0, -.265, 0), h = makeHand(wr, HERS ||= skinMaterial({ tone: 0xc4b3a8, cold: 1, wet: .7, dirt: .3, blood: .12 }), { side: s, fine: 3, long: 1.22, pose: s < 0 ? 'haft' : 'rest' }); h.h.rotation.y = s < 0 ? 0 : -Math.PI / 2; return { s, sh, el, wr, f: [], hand: h }; });
  { const g = R.shears = G(R.arms[0].wr, 0, -.075, .012), blade = m => { const s = new THREE.Shape([[-.011, 0], [.011, 0], [.0085, .06], [0, .265], [-.0105, .06]].map(V2)), e = new THREE.ExtrudeGeometry(s, { depth: .0025, bevelEnabled: true, bevelSize: .0015, bevelThickness: .001, bevelSegments: 1 }); const b = G(g); add(b, e, steel).scale.x = m; bar2(b, steel, [0, 0, 0], [-m * .03, -.09, 0], .0052); const r = add(b, new THREE.TorusGeometry(.026, .005, 8, 24).scale(.8, 1.35, 1), new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: .3 }), -m * .038, -.125, 0); r.rotation.z = m * .2; return b; }; R.b1 = blade(1); R.b2 = blade(-1); R.b2.position.z = .004; add(g, new THREE.CylinderGeometry(.007, .007, .012, 14).rotateX(Math.PI / 2), brass, 0, .004, .003); g.rotation.set(Math.PI - .1, 0, .1); }
  if (!own) { R.shears.visible = false; R.jaw.visible = false; }
  R.light = new THREE.PointLight(0xd8efe6, 0, 3.2, 2); root.add(R.light); if (!own) R.light.removeFromParent(); root.visible = false; let hold = 0; const st = { x: 0, z: 0, ph: 0, v: 0, hunt: 0, ask: 0, bare: 0, snip: 0, tilt: 0 };
  return { root, R, st, update(dt, time, mode, { bare = false, near = false, stage = 0 } = {}) {
    const vx = (root.position.x - st.x) / Math.max(dt, .001), vz = (root.position.z - st.z) / Math.max(dt, .001), v = Math.min(5, Math.hypot(vx, vz)); st.x = root.position.x; st.z = root.position.z; const e = (k, t, r) => { st[k] += (t - st[k]) * Math.min(1, dt * r); }; e('v', v > 8 ? 0 : v, 10); e('hunt', mode === 'hunt' || mode === 'scare' ? 1 : 0, 5); e('ask', mode === 'ask' || mode === 'confused' ? 1 : 0, 4); e('bare', bare ? 1 : 0, 3.2); e('tilt', mode === 'confused' ? 1 : mode === 'ask' ? .45 : 0, 1.4);
    const w = Math.min(1, st.v / 1.6), h = st.hunt; st.ph += dt * (st.v * 2.15 + .001) * (1 + .12 * h); const s = Math.sin(st.ph), c = Math.cos(st.ph), br = Math.sin(time * 1.3), jit = h * (Math.sin(Math.floor(time * 13) * 7.7) * .05);
    body.position.set(0, .02 + Math.abs(c) * .022 * w - h * .05, 0); body.rotation.set(h * .12, 0, s * .025 * w); R.hips.rotation.set(-h * .06, s * .08 * w, 0); R.chest.rotation.set(.02 + h * .3 + br * .008 + st.ask * .14 + (mode === 'feast' || mode === 'candy' ? .75 : 0), -s * .09 * w, 0);
    R.legs.forEach((l, i) => { const a = st.ph + i * Math.PI, k = .36 + h * .36; l.h.rotation.x = -Math.sin(a) * k * w - h * .12; l.k.rotation.x = Math.max(0, Math.cos(a)) * (.55 + h * .7) * w; });
    R.neck.rotation.set(.02 - h * .22, 0, st.tilt * .2); R.head.rotation.set(-st.ask * .1 - h * .12 + jit + Math.sin(time * .7) * .015, jit * 1.4, st.tilt * .42 + Math.sin(time * .5) * .02 + jit * 2); R.hairG.rotation.set(-(R.head.rotation.x + R.neck.rotation.x + R.chest.rotation.x) * .55, 0, -(R.head.rotation.z + R.neck.rotation.z) * .55);
    const m = st.bare; R.mask.position.set(0, -.105 * m, .012 * Math.sin(m * Math.PI)); R.mask.rotation.x = m * .35; R.mask.scale.set(1 - m * .2, 1 - m * .5, 1 - m * .12); R.mask.visible = own ? m < .72 : GOWN && !root.userData.barefaced; R.jaw.visible = own && m > .05;
    const [A, B] = R.arms, reach = mode === 'ask' ? Math.sin(Math.min(1, m) * Math.PI) : 0; A.sh.rotation.set(-.08 + s * .3 * w * (1 - h) - h * (1.75 + s * .35) - st.ask * .12, 0, -.1 - h * .25); A.el.rotation.x = -.28 - h * .75 + h * c * .3; A.wr.rotation.x = h * .35; B.sh.rotation.set(-.05 - s * .34 * w - h * .55 - reach * 1.5, 0, .1 - reach * .25); B.el.rotation.x = -.2 - h * .8 - reach * 1.6; B.f.forEach(([p, q], i) => { const k = i === 4 ? .2 : .25 + .1 * br + h * .25; p.rotation.x = -k; q.rotation.x = -k * 1.2; }); A.f.forEach(([p, q], i) => { p.rotation.x = i === 4 ? -.6 : -.95; q.rotation.x = -1.2; });
    hold += ((mode === 'led' || mode === 'offer' ? 1 : 0) - hold) * Math.min(1, dt * 5); if (hold > .01) { B.sh.rotation.x -= hold * (mode === 'offer' ? .62 : .95); B.el.rotation.x -= hold * (mode === 'offer' ? .85 : .25); if (mode === 'offer' || root.userData.offer) { A.sh.rotation.x -= hold * .55; A.el.rotation.x -= hold * .9; A.sh.rotation.z = .12; B.sh.rotation.z = -.12; } }
    if (root.userData.cover) { B.sh.rotation.set(-.95, 0, -.42); B.el.rotation.x = -2.0; }
    B.hand.to(h > .3 || reach > .25 ? 'claw' : 'rest'); B.hand.update(dt, h, 5); A.hand.update(dt, Math.max(h, st.snip || 0), 9);
    st.snip = h > .5 || mode === 'ask' && stage === 2 ? Math.pow(Math.max(0, Math.sin(time * (h > .5 ? 9 : 2.6))), 3) : 0; R.b1.rotation.z = .05 + st.snip * .32; R.b2.rotation.z = -R.b1.rotation.z;
    const cy = Math.cos(root.rotation.y), sy = Math.sin(root.rotation.y), q = THREE.MathUtils.clamp; R.hair.userData.lag.lerp(new THREE.Vector3(-q(vx * cy - vz * sy, -3, 3) * .045, 0, -q(vx * sy + vz * cy, -3, 3) * .05), Math.min(1, dt * 4)); for (const o of R.eyes) o.rotation.set(Math.sin(time * 2.1) * .03, jit, 0);
    if (mode !== 'scare') { R.light.position.set(.35, 1.75, .75); R.light.intensity = near ? .5 + st.ask * .55 : 0; }
  } };
}
let badgeT = null; const badge = () => badgeT ||= (() => { const c = document.createElement('canvas'); c.width = 192; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#efe9d8'; g.fillRect(0, 0, 192, 64); g.fillStyle = '#17263f'; g.font = '800 40px "Noto Sans JP","Yu Gothic",sans-serif'; g.textAlign = 'center'; g.fillText('小 夜', 96, 47); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function bar2(p, m, a, b, r) { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r, r, D.length(), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize())); add(p, g, m, ...A.addScaledVector(D, .5).toArray()); }

function torch(parent) { // a chromed two-cell torch pointing down -z
  const chrome = new THREE.MeshStandardMaterial({ color: 0x9a9ea2, metalness: .95, roughness: .28 }), red = new THREE.MeshPhysicalMaterial({ color: 0x5e0f0c, roughness: .3, clearcoat: .7 }), lens = new THREE.MeshBasicMaterial({ color: 0xfff4da }), g = G(parent), c = (r0, r1, l, m, z) => { const y = new THREE.CylinderGeometry(r0, r1, l, 24); y.rotateX(-Math.PI / 2); return add(g, y, m, 0, 0, z); };
  c(.0185, .0185, .15, red, .02); for (let i = 0; i < 5; i++) c(.0195, .0195, .004, chrome, .075 - i * .012); c(.034, .0195, .05, chrome, -.078); c(.0355, .035, .022, chrome, -.112); const l = c(.031, .031, .002, lens, -.1235); add(g, new THREE.BoxGeometry(.012, .006, .024), chrome, 0, .02, -.02); g.userData.lens = lens; l.castShadow = false; return g;
}
const COATS = [0xb59a2c, 0x2d4f7c, 0x3f6a45, 0x8b8f92];
/** Night-shift workers walking home in hooded raincoats. */
/** One mesh for each joint and material instead of a hundred little ones: nothing between two joints ever moves on its own. keep: a part that must stay separate. */
function squash(root, keep) {
  const joints = []; root.updateMatrixWorld(true); root.traverse(o => { if (!o.isMesh) joints.push(o); });
  const inside = o => { for (let p = o; p; p = p.parent) if (p === keep) return true; return false; };
  for (const j of joints) {
    if (inside(j)) continue; const by = new Map(); for (const m of j.children) if (m.isMesh && !m.children.length && !m.isInstancedMesh && !inside(m)) { const l = by.get(m.material); l ? l.push(m) : by.set(m.material, [m]); }
    for (const [mat, list] of by) {
      if (list.length < 2) continue; const names = Object.keys(list[0].geometry.attributes).filter(n => list.every(m => m.geometry.attributes[n]));
      const g = mergeGeometries(list.map(m => { const s = m.geometry, c = new THREE.BufferGeometry(); for (const n of names) c.setAttribute(n, s.attributes[n].clone()); c.setIndex(s.index ? s.index.clone() : Array.from({ length: s.attributes.position.count }, (_, i) => i)); m.updateMatrix(); return c.applyMatrix4(m.matrix); })); if (!g) continue;
      const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; j.remove(...list); j.add(o);
    }
  }
  root.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * o.scale.x < .085) o.castShadow = false; } }); // buttons and fingers throw no shadow anyone would miss
}
/** Bend a hand once and for good, so its twenty small pieces can be joined. */
const clench = (f, p0, q0) => { for (const [p, q] of f) { p.rotation.x = p0; q.rotation.x = q0; } };
function fuse(wr, skin) { const L = []; wr.updateMatrixWorld(true); const inv = wr.matrixWorld.clone().invert(); wr.traverse(o => { if (o.isMesh && o.material === skin) L.push([o, inv.clone().multiply(o.matrixWorld)]); }); if (!L.length) return; for (const [o, m] of L) { o.removeFromParent(); m.decompose(o.position, o.quaternion, o.scale); wr.add(o); } }

const figures = new Map();
/** Each cloak is built once and used again, match after match. */
export function avatarOf(T, slot) { let a = figures.get(slot); if (!a) figures.set(slot, a = makeAvatar(T, slot)); return a; }
function makeAvatar(T, slot) {
  const root = new THREE.Group(), body = G(root), R = {}, fem = slot % 2 === 1, vinyl = new THREE.MeshPhysicalMaterial({ color: COATS[slot], roughness: .55, clearcoat: .25, clearcoatRoughness: .45, normalMap: T.cloth.normalMap, normalScale: new THREE.Vector2(.12, .12), side: THREE.DoubleSide }), trouser = fabric(T, 0x23262b), skin = new THREE.MeshPhysicalMaterial({ color: fem ? 0x9a6a50 : 0x7d533c, roughness: .55 }), boot = new THREE.MeshPhysicalMaterial({ color: 0x121314, roughness: .35, clearcoat: .5 });
  R.legs = [-1, 1].map(s => { const h = G(body, s * .088, .82, 0); add(h, drape(.42, [[0, .09], [1, .072]], { folds: 4, depth: .05, flat: 1, seed: s, rows: 8, seg: 28 }), trouser, 0, -.2, 0); const k = G(h, 0, -.4, 0); add(k, drape(.3, [[0, .072], [1, .07]], { folds: 5, depth: .06, flat: 1, seed: s + 3, rows: 8, seg: 28 }), trouser, 0, -.12, 0); limb(k, boot, .062, .058, .36); const f = new THREE.SphereGeometry(1, 16, 10); f.scale(.05, .045, .125); add(k, f, boot, 0, -.365, .045); return { h, k }; });
  add(body, drape(.6, [[0, .185], [.4, .22], [1, .285]], { folds: 8, depth: .07, seed: slot }), vinyl, 0, .8, 0); R.chest = G(body, 0, 1.08, 0); add(R.chest, drape(.46, [[0, .07], [.12, .165], [.4, .198], [1, .188]], { folds: 5, depth: .03, seed: slot + 4, rows: 14 }), vinyl, 0, .16, 0); for (let i = 0; i < 4; i++) add(R.chest, new THREE.CylinderGeometry(.009, .009, .006, 12).rotateX(Math.PI / 2), boot, 0, .28 - i * .11, .148 - (i === 0 ? .03 : 0));
  R.head = G(R.chest, 0, .515, .01); add(R.head, faceGeo(fem ? 'woman' : 'man'), vskin()); limb(R.head, skin, .042, .05, .17); eyes(R.head, { fem, lid: fem ? 0x9c6a52 : 0x7a5038 }); { const h = hairMesh({ n: fem ? 700 : 900, len0: fem ? .2 : .06, fringe: fem ? .055 : .035, gap: .2 }); const g = G(R.head, 0, .004, -.004); g.add(h); }
  { const hood = new THREE.SphereGeometry(1, 40, 28), p = hood.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = z > .3 && y > -.8 ? Math.min(1, (z - .3) * 1.8) : 0; z -= f * (z - .3) * 1.0; const low = y < -.15 ? (-.15 - y) * .6 : 0; p.setXYZ(i, x * (.118 + low * .06 + f * .004), y * .15 + .01, z * (.14 + low * .04) - .012 + Math.sin(x * 9 + y * 5) * .003); } const idx = [], ix = hood.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2), o = [a, b, c].every(j => p.getZ(j) > .024 && Math.hypot(p.getX(j) / .088, (p.getY(j) + .002) / .124) < 1); if (!o) idx.push(a, b, c); } hood.setIndex(idx); hood.computeVertexNormals(); add(R.head, hood, vinyl); add(R.head, new THREE.TorusGeometry(.092, .007, 8, 40).scale(.99, 1.34, 1.2), vinyl, 0, .002, .03); }
  R.arms = [-1, 1].map(s => { const sh = G(R.chest, s * .172, .315, 0); add(sh, new THREE.SphereGeometry(.0655, 20, 14), vinyl, s * -.006, -.022, 0); add(sh, drape(.3, [[0, .07], [1, .068]], { folds: 4, depth: .06, flat: .95, seed: s, rows: 8, seg: 32 }), vinyl, 0, -.14, 0); const el = G(sh, 0, -.28, 0); add(el, KNUCKLE, vinyl).scale.setScalar(.067); add(el, drape(.24, [[0, .068], [1, .07]], { folds: 5, depth: .07, flat: .95, seed: s + 2, rows: 8, seg: 32 }), vinyl, 0, -.11, 0); limb(el, skin, .03, .023, .26); const wr = G(el, 0, -.255, 0), h = s < 0 ? figureHand(wr, s, 'torch', 0) : figureHand(wr, s); if (s < 0) h.h.rotation.z = .95; return { s, sh, el, wr, f: h.f, hand: h }; });
  const hold = G(R.arms[0].wr, 0, -.075, .02), tor = torch(hold); hold.rotation.x = -Math.PI / 2; clench(R.arms[0].f, -1.2, -1.3); root.updateMatrixWorld(true); for (const q of R.arms) fuse(q.wr, skin); squash(root, tor); const lampPos = new THREE.Vector3(); let ph = 0, down = 0, lamp = 1;
  R.lantern = tor; return { root, R, lampPos, update(dt, time, s) {
    ph += dt * (2.2 + s.speed * 2.3) * (s.speed > .2 ? 1 : 0); const w = Math.min(1, s.speed / 2.2), run = Math.max(0, (s.speed - 2.6) / 1.6); down += ((s.state === 'down' ? 1 : 0) - down) * Math.min(1, dt * 5); body.rotation.x = down * 1.42; body.position.set(0, down * .2 + Math.abs(Math.sin(ph)) * .028 * w, 0);
    R.legs.forEach((l, i) => { const a = ph + i * Math.PI; l.h.rotation.x = -Math.sin(a) * (.42 + run * .3) * w; l.k.rotation.x = Math.max(0, Math.cos(a)) * (.6 + run * .6) * w; }); R.chest.rotation.set(.05 + run * .22, Math.sin(ph) * .07 * w, 0); R.head.rotation.x = -s.pitch * .7 + Math.sin(time * 1.1) * .02 - down * .5;
    const [a, b] = R.arms; a.sh.rotation.set(-.55 - s.pitch * .7 + Math.sin(ph) * .05 * w, 0, -.05); a.el.rotation.x = -1.0 - s.pitch * .2; b.sh.rotation.set(Math.sin(ph) * (.35 + run * .4) * w, 0, .12); b.el.rotation.x = -.25 - run * .8; gesture(R, body, s, dt, time); lamp += ((s.light && s.state === 'up' ? 1 : 0) - lamp) * Math.min(1, dt * 16); tor.userData.lens.color.setRGB(.1 + 3 * lamp, .1 + 2.8 * lamp, .09 + 2.3 * lamp); tor.getWorldPosition(lampPos); return lamp;
  } };
}
/** Her shears, close enough to touch the lens. */
export function makeLens(ghost) {
  const root = new THREE.Group(), s = ghost.R.shears.clone(true); s.rotation.order = 'YXZ'; s.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; } }); root.add(s); root.visible = false; return { root, shears: s, b1: s.children[0], b2: s.children[1] };
}
export { torch as makeTorch };
/** Your own sleeve, hand and torch. */
export function makeHands(T, low = false) {
  const root = new THREE.Group(), skin = new THREE.MeshPhysicalMaterial({ color: 0x8a5d45, roughness: .6, sheen: .3, emissive: 0x2a1408, emissiveIntensity: .16 }), sleeve = new THREE.MeshPhysicalMaterial({ color: COATS[0], roughness: .36, clearcoat: .5, normalMap: T.cloth.normalMap, normalScale: new THREE.Vector2(.12, .12), side: THREE.DoubleSide, emissive: COATS[0], emissiveIntensity: .012 }), g = G(root), tor = torch(g); tor.position.set(0, .012, -.045);
  const amber = new THREE.Mesh(new THREE.SphereGeometry(.011, 14, 10), new THREE.MeshPhysicalMaterial({ color: 0xd08a2a, roughness: .15, clearcoat: 1 }));
  const arms = makeArms(root, { cloth: sleeve, tone: 0xb08c78, props: { candy: amber }, low, grip: { parent: g, at: [0, .012, -.004], axis: [0, .02, -1], back: [.84, -.34, .42], elbow: [.4, -.42, .82], r: .0195, skew: .42, pose: 'torch' } }), AS = {};
  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); let lamp = 1, raise = 1, lx = 0, ly = 0, vx = 0, vy = 0; const flamePos = new THREE.Vector3(), aim = new THREE.Vector3();
  return { root, flamePos, arms, aim, setColor(slot) { sleeve.color.setHex(COATS[slot]); sleeve.emissive.setHex(COATS[slot]); }, update(dt, time, s) {
    const k = Math.min(dt, .04), c = THREE.MathUtils.clamp; vx += (-lx * 90 - vx * 13 + c(s.dyaw, -.12, .12) * 62) * k; vy += (-ly * 90 - vy * 13 + c(s.dpitch, -.12, .12) * 62) * k; lx += vx * k; ly += vy * k; const was = raise; raise += ((s.down ? -.8 : s.on ? 1 : .45) - raise) * Math.min(1, dt * 7); Object.assign(AS, { do: s.do, aid: s.aid, prog: s.prog, run: s.run, bob: s.bob, dread: s.dread / 100, lift: (raise - was) / Math.max(dt, .004) * .12 }); arms.quality(!!s.low); arms.update(dt, time, AS); const tr = s.dread / 100, sh = tr * tr * .006;
    g.position.set(.2 + lx * .35 + s.bobX * .012 + Math.sin(time * 31) * sh, -.19 - (1 - raise) * .24 - ly * .3 + s.bobY * .011 + Math.sin(time * 37 + 1) * sh, -.4); g.rotation.set(.05 - (1 - raise) * .5 - ly * .9 + Math.sin(time * 29) * sh, .09 - lx * .9 + Math.sin(time * 1.1) * .008, lx * .5); lamp += ((s.on ? 1 : 0) - lamp) * Math.min(1, dt * 18);
    const bad = Math.max(0, tr - .35) * Math.max(0, Math.sin(time * 17) * Math.sin(time * 5.3) - .2) + s.jam, fl = lamp * (1 - Math.min(.95, bad)); tor.userData.lens.color.setRGB(.06 + 5 * fl, .06 + 4.6 * fl, .05 + 3.8 * fl); tor.getWorldPosition(flamePos); aim.set(0, 0, -1).transformDirection(g.matrixWorld); flamePos.addScaledVector(aim, .15); return fl;
  } };
}
