// Organic shapes: limbs and cloth lofted along a line, skulls and bones pushed out of plain spheres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const n3 = (x, y, z) => Math.sin(x * 1.7 + Math.sin(y * 2.3 + z)) * Math.sin(y * 1.9 + Math.sin(z * 1.3 + x * .7)) * Math.sin(z * 2.1 + Math.sin(x * 1.1 + y * 1.6)); // smooth, cheap, the same every time

/** A closed skin through a list of rings [x, y, z, width, depth, turn]. folds: how much cloth creases, and how many of them. color(v, a): vertex colour. */
export function loft(keys, { seg = 24, rows = 24, folds = 0, count = 9, lump = 0, seed = 0, cap = true, color = null, uv = [2, 2], shape = null } = {}) {
  const P = [], C = [], T = [], I = [], K = i => keys[clamp(i, 0, keys.length - 1)], at = (t, k) => { const q = t * (keys.length - 1), i = Math.min(keys.length - 2, Math.floor(q)), f = q - i; return cr(K(i - 1)[k] ?? 0, K(i)[k] ?? 0, K(i + 1)[k] ?? 0, K(i + 2)[k] ?? 0, f); };
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, x = at(t, 0), y = at(t, 1), z = at(t, 2), w = Math.max(.001, at(t, 3)), d = Math.max(.001, at(t, 4)), tw = at(t, 5);
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), fo = folds ? folds * (Math.sin(a * count + seed + Math.sin(t * 6 + seed) * 1.3) * .6 + Math.sin(a * count * 2.1 + t * 9 + seed * 2) * .4 + Math.sin(t * 38 + a * 3 + seed) * .35) : 0, lu = lump ? lump * n3(s * 3 + seed, t * 9, c * 3) : 0, k = 1 + fo + lu + (shape ? shape(t, a) : 0);
      const px = s * w * k, pz = c * d * k, ct = Math.cos(tw), st = Math.sin(tw); P.push(x + px * ct + pz * st, y, z - px * st + pz * ct); T.push(i / seg * uv[0], t * uv[1]); const q = color ? color(t, a) : [1, 1, 1]; C.push(...q);
      if (j < rows && i < seg) { const b = j * (seg + 1) + i; I.push(b, b + seg + 1, b + 1, b + 1, b + seg + 1, b + seg + 2); }
    }
  }
  if (cap) for (const j of [0, rows]) { const b = P.length / 3, t = j / rows; P.push(at(t, 0), at(t, 1), at(t, 2)); T.push(0, 0); C.push(...(color ? color(t, 0) : [1, 1, 1])); for (let i = 0; i < seg; i++) { const r = j * (seg + 1) + i; j ? I.push(r, b, r + 1) : I.push(r, r + 1, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(keys[0][1] < keys[keys.length - 1][1] ? flip(I) : I); g.computeVertexNormals(); seam(g, seg, rows); return g;
}
const flip = I => { const o = I.slice(); for (let i = 0; i < o.length; i += 3) { const t = o[i]; o[i] = o[i + 1]; o[i + 1] = t; } return o; };
function seam(g, seg, rows) { const n = g.attributes.normal; for (let j = 0; j <= rows; j++) { const a = j * (seg + 1), b = a + seg, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
export const paint = (g, r, gr, b) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, gr, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
export const place = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)); return g.clone().applyMatrix4(m); };
export const join = list => mergeGeometries(list.map(g => { const o = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv', 'color']) o.setAttribute(n, (g.attributes[n] || paint(g, 1, 1, 1).attributes[n]).clone()); o.setIndex(g.index ? g.index.clone() : [...Array(g.attributes.position.count).keys()]); return o; }));

/** A human skull, facing +z, about 23 cm tall at scale 1. The sockets, nose and cheekbones are real hollows and ridges. */
export function skull(jaw = true) {
  const g = new THREE.SphereGeometry(1, 34, 26), p = g.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3(), b = (x, y, z, w, h = w) => Math.exp(-(((v.x - x) / w) ** 2 + ((v.y - y) / h) ** 2 + ((v.z - z) / w) ** 2));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); const f = v.z > 0 ? 1 : 0, X = Math.abs(v.x); let r = 1;
    const eye = Math.exp(-(((X - .36) / .2) ** 2 + ((v.y + .1) / .19) ** 2)) * f, nose = Math.exp(-(((v.x) / (.1 + .12 * Math.max(0, -.3 - v.y))) ** 2 + ((v.y + .4) / .15) ** 2)) * f, cheek = Math.exp(-(((X - .62) / .2) ** 2 + ((v.y + .34) / .11) ** 2)) * (v.z > -.1 ? 1 : 0), brow = Math.exp(-(((X - .33) / .27) ** 2 + ((v.y - .13) / .07) ** 2)) * f, temple = Math.exp(-(((X - .86) / .18) ** 2 + ((v.y - .02) / .24) ** 2)) * (v.z > 0 ? 1 : .2);
    r += -.46 * eye - .34 * nose + .1 * cheek + .07 * brow - .1 * temple + .02 * Math.sin(v.x * 9 + v.y * 7) * (v.y > .2 ? .5 : 0); const low = Math.max(0, -v.y - .25), nar = 1 - low * .62, back = v.z < 0 ? 1.16 : 1 - low * .05; p.setXYZ(i, v.x * r * .075 * nar, v.y * r * (v.y < 0 ? .098 : .088), v.z * r * .088 * back);
    const k = 1 - Math.min(.93, eye * 1.25 + nose * 1.2) - low * .15; c.set([k, k * .97, k * .92], i * 3);
  } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const out = [g];
  const row = (y, z, n, s) => { for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) / n * 1.9; if ((i * 7 + n) % 5 === 3) continue; const t = new THREE.CylinderGeometry(.0042, .0032, .012 * s, 5); out.push(paint(place(t, Math.sin(a) * .036, y, z + Math.cos(a) * .03, 0, a), .86, .8, .66)); } }; row(-.083, .041, 12, 1);
  if (jaw) { const J = loft([[-.052, -.045, .0, .008, .012], [-.05, -.088, .008, .008, .013], [-.034, -.113, .045, .009, .011], [0, -.121, .068, .011, .012], [.034, -.113, .045, .009, .011], [.05, -.088, .008, .008, .013], [.052, -.045, 0, .008, .012]], { seg: 9, rows: 22, uv: [.4, 1] }); out.push(J); const n0 = out.length; row(-.099, .034, 10, .9); void n0; }
  return join(out);
}
/** A long bone with its two knuckled ends, lying along x. */
export function longBone(L = .4) {
  const k = [[0, .022], [.03, .031], [.07, .026], [.16, .014], [.5, .0125], [.84, .0145], [.93, .024], [.97, .029], [1, .02]], g = new THREE.LatheGeometry(k.map(([t, r]) => new THREE.Vector2(r, (t - .5) * L)), 10), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) / L + .5, e = Math.max(0, Math.abs(t - .5) - .38) * 7, x = p.getX(i); p.setX(i, x * (1 + e * .55) + Math.sin(t * Math.PI) * .012); p.setZ(i, p.getZ(i) * (1 - e * .2) + (e > .2 ? (Math.abs(x) - .012) * .35 : 0)); } g.rotateZ(Math.PI / 2); g.computeVertexNormals(); return paint(g, 1, 1, 1);
}
/** Half a ribcage, sunk into the ground: spine and curved ribs, some broken short. */
export function ribs(n = 8, seed = 1) {
  const out = []; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const k = Math.abs(Math.sin(i * 12.9 + s * 4 + seed) * 43.7) % 1, w = .105 + .045 * Math.sin((i + 1.5) / n * 2.6), h = .17 + .05 * Math.sin((i + 1) / n * 2.8), cut = k < .25 ? .45 : 1, pts = []; for (let q = 0; q <= 9; q++) { const a = q / 9 * 2.35 * cut; pts.push(new THREE.Vector3(s * Math.sin(a) * w, .02 + (1 - Math.cos(a)) * h * .55, i * .036 - n * .018 + q * .004)); } out.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .0052, 5)); }
  for (let i = 0; i < n + 3; i++) { const g = new THREE.CylinderGeometry(.015, .016, .026, 8); out.push(place(g, 0, .022, (i - 1) * .036 - n * .018, Math.PI / 2)); out.push(place(new THREE.BoxGeometry(.05, .008, .01), 0, .03, (i - 1) * .036 - n * .018)); } return join(out.map(g => paint(g, .95, .95, .95)));
}
/** The head of a heavy double-bitted felling axe: a real wedge in section, waisted at the eye, with ground edges. Haft along y; the two edges face +-x. */
export function axeHead() {
  const S = 22, V = 10, P = [], C = [], T = [], I = [], half = u => .055 + .062 * Math.pow(Math.abs(u), 1.7); // how tall the blade is across its width
  for (const f of [1, -1]) { const b = P.length / 3; for (let i = 0; i <= S; i++) for (let j = 0; j <= V; j++) { const u = i / S * 2 - 1, v = j / V * 2 - 1, bow = (1 - v * v) * .016 * Math.sign(u) * Math.pow(Math.abs(u), 6), x = u * .128 + bow, y = v * half(u) + (Math.abs(u) > .8 ? v * .01 : 0), th = .0215 * Math.pow(1 - Math.abs(u), .82) * (1 - .12 * v * v) + .0004, nick = Math.abs(u) > .96 ? Math.max(0, Math.sin(v * 23 + u * 5) - .8) * .02 : 0; P.push(x - Math.sign(u) * nick, y, f * th); const e = Math.pow(Math.abs(u), 9), k = .5 + e * 1.6; C.push(k, k * (1 - e * .02), k); T.push(u * .5 + .5, v * .3 + .5); if (i < S && j < V) { const a = b + i * (V + 1) + j; f > 0 ? I.push(a, a + V + 1, a + 1, a + 1, a + V + 1, a + V + 2) : I.push(a, a + 1, a + V + 1, a + 1, a + V + 2, a + V + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Its haft, L long, swelling at the grip. */
export const haft = L => loft([[0, 0, 0, .017, .02], [0, L * .1, .002, .0155, .02], [0, L * .5, -.004, .0145, .0185], [0, L * .85, .002, .0155, .02], [0, L, .004, .02, .0235]], { seg: 10, rows: 14, lump: .03, uv: [1, 5] });
