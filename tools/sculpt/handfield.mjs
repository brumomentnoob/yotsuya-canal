// The shape of a hand, worked out as one skin. Runs in a background worker; nothing here touches the screen.
import { Vector3, Quaternion, Matrix4 } from '/home/claude/repo-okiku/node_modules/three/build/three.module.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V3 = (x, y, z) => new Vector3(x, y, z), T1 = V3();
/** Lengths in millimetres. Fingers point down -y, the palm faces +z, the thumb is at +x: a left hand. The right one is its mirror. */
function plan(k) { // k: 1 for a person, more for something that is no longer one
  const thin = k > 1.1 ? .86 : 1, F = [ // knuckle, fan, bone lengths, radii at knuckle, joints and tip
    { p: [27, -91, -1], a: .13, L: [43, 26, 21], r: [10.2, 9.1, 8.1, 6.9] }, { p: [8.5, -95, -3], a: .025, L: [47.5, 30, 22], r: [10.4, 9.3, 8.2, 7.1] },
    { p: [-10.5, -90, -1.5], a: -.09, L: [44, 28, 22], r: [9.9, 8.8, 7.8, 6.8] }, { p: [-27, -81, 2], a: -.22, L: [34, 21, 19], r: [8.9, 7.7, 6.9, 5.9] }].map(f => {
    const d = V3(Math.sin(f.a), -Math.cos(f.a), .06).normalize(), J = [V3(...f.p)]; for (const l of f.L) J.push(J[J.length - 1].clone().addScaledVector(d, l * k)); return { J, r: f.r.map(r => r * thin), pad: V3(0, 0, 1) };
  });
  F.push({ J: [V3(17, -22, 7), V3(40, -53, 17), V3(54, -82, 23), V3(61, -108 - (k - 1) * 26, 27)], r: [13, 11.4, 9.9, 7.9].map(r => r * thin), pad: V3(-.72, -.22, .66).normalize() }); return { F, k, thin };
}
const seg = (px, py, pz, a, b) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, t = clamp(((px - a.x) * x + (py - a.y) * y + (pz - a.z) * z) / (x * x + y * y + z * z), 0, 1); return [Math.hypot(px - a.x - x * t, py - a.y - y * t, pz - a.z - z * t), t]; };
const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const lump = (px, py, pz, x, y, z, rx, ry, rz) => { const a = (px - x) / rx, b = (py - y) / ry, c = (pz - z) / rz, l = Math.hypot(a, b, c), m = Math.hypot(a / rx, b / ry, c / rz); return l * (l - 1) / Math.max(m, 1e-5); };
/** Signed distance to one finger, and where along it (0 knuckle, 1, 2 joints, 3 tip). */
function finger(f, px, py, pz) {
  let d = 1e9, s = 0, bd = 1e9; for (let i = 0; i < 3; i++) { const [l, t] = seg(px, py, pz, f.J[i], f.J[i + 1]), waist = 1 - (i < 2 ? .075 : -.03) * Math.sin(t * Math.PI), e = l - mix(f.r[i], f.r[i + 1], t) * waist; d = melt(d, e, 3); if (e < bd) { bd = e; s = i + t; } } return [d, s];
}
function field(P, px, py, pz) {
  const { F, thin } = P; let d = 1e9, best = -1, bs = 0, bd = 1e9; for (let i = 0; i < 5; i++) { const [e, s] = finger(F[i], px, py, pz); if (e < bd) { bd = e; best = i; bs = s; } d = i === 4 ? melt(d, e, 2) : melt(d, e, 1.6); }
  // the palm: four long bones under the skin, the heel, and the two pads
  let q = 1e9; for (let i = 0; i < 4; i++) { const j = F[i].J[0], [l, t] = seg(px, py, pz, { x: j.x * .6, y: -10, z: -1 }, j); q = melt(q, l - mix(13.5, 10.8, t) * mix(1, thin, .6), 7); }
  q = melt(q, lump(px, py, pz, 24, -45, 11, 16 * thin, 30, 12.5), 9); q = melt(q, lump(px, py, pz, -22, -44, 8, 12 * thin, 32, 11.5), 9); q = melt(q, lump(px, py, pz, 2, -84, 7, 31, 11, 8), 7); q += 1.7 * Math.exp(-((px - 1) ** 2 + (py + 58) ** 2 * .5) / 190) * sm(0, 9, pz); // and the hollow between them
  d = melt(d, q, 8);
  // wrist and forearm, flatter than they are wide
  { const t = clamp(py / 160, 0, 1), end = Math.sqrt(Math.max(.02, 1 - (Math.min(0, py) / 34) ** 2)), w = mix(27, 37, sm(.1, 1, t)) * mix(1, thin, .7) * end, h = mix(18, 31, sm(.05, 1, t)) * mix(1, thin, .7) * end, l = Math.hypot(px / w, pz / h), e = (l - 1) * Math.min(w, h), cap = Math.max(e, -34 - py, py - 165); d = melt(d, cap, 16); d = melt(d, lump(px, py, pz, -20, 3, -10, 7, 8, 7), 7); } // ulna
  if (pz < 4) for (let i = 0; i < 4; i++) { const j = F[i].J[0]; d = melt(d, lump(px, py, pz, j.x, j.y + 1, j.z - 5.2, 6.4, 7.6, 6.2), 4.5); const [l] = seg(px, py, pz, { x: j.x * .32, y: -8, z: -14.5 }, { x: j.x, y: j.y + 8, z: j.z - 10.2 }); d = melt(d, l - (thin < 1 ? 2.3 : 1.35), 5); } // knuckles, and the cords that run to them
  return [d, best, bs, q];
}
const BONES = 17; // 0 forearm, 1 hand, then three to a finger
function bonesOf(P) { const B = [{ p: V3(0, 0, 0), q: new Quaternion(), up: 1 }, { p: V3(0, 0, 0), q: new Quaternion(), up: -1 }]; for (const f of P.F) for (let i = 0; i < 3; i++) { const y = f.J[i].clone().sub(f.J[i + 1]).normalize(), x = new Vector3().crossVectors(y, f.pad).normalize(), z = new Vector3().crossVectors(x, y); B.push({ p: f.J[i].clone(), q: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)), up: i ? B.length - 1 : 1 }); } return B; }


export { plan, seg, melt, lump, finger, field, bonesOf, mix, sm };
