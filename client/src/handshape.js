// The shape of a hand, worked out as one skin. Runs in a background worker; nothing here touches the screen.
import { Vector3, Quaternion, Matrix4 } from 'three';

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

/** Surface nets over the field above: one smooth skin, no seams. */
export function skinOf(k, cell, arm) {
  const P = plan(k), x0 = -58, x1 = 82, y1 = arm, y0 = Math.min(...P.F.map(f => f.J[3].y)) - 12, z0 = -36, z1 = 46, nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1, D = new Float32Array(nx * ny * nz), at = (i, j, l) => i + nx * (j + ny * l);
  // coarse look first; only cells near the skin are worked out in full
  const big = 4, near = cell * big * 1.05; for (let l = 0; l < nz; l += big) for (let j = 0; j < ny; j += big) for (let i = 0; i < nx; i += big) { const d = field(P, x0 + (i + 1.5) * cell, y0 + (j + 1.5) * cell, z0 + (l + 1.5) * cell)[0], far = Math.abs(d) > near + 3; for (let c = l; c < Math.min(nz, l + big); c++) for (let b = j; b < Math.min(ny, j + big); b++) for (let a = i; a < Math.min(nx, i + big); a++) D[at(a, b, c)] = far ? d : field(P, x0 + a * cell, y0 + b * cell, z0 + c * cell)[0]; }
  const id = new Int32Array(D.length).fill(-1), pos = [], idx = [];
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let n = 0, X = 0, Y = 0, Z = 0; const c = o => D[at(i + (o & 1), j + (o >> 1 & 1), l + (o >> 2))]; for (let e = 0; e < 8; e++) for (const b of [1, 2, 4]) if (!(e & b)) { const p = c(e), q = c(e | b); if (p < 0 !== q < 0) { const t = p / (p - q); X += (e & 1) + (b === 1 ? t : 0); Y += (e >> 1 & 1) + (b === 2 ? t : 0); Z += (e >> 2) + (b === 4 ? t : 0); n++; } } if (n) { id[at(i, j, l)] = pos.length / 3; pos.push(x0 + (i + X / n) * cell, y0 + (j + Y / n) * cell, z0 + (l + Z / n) * cell); } }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = D[at(i, j, l)] < 0; if (s !== D[at(i + 1, j, l)] < 0) quad(id[at(i, j - 1, l - 1)], id[at(i, j, l - 1)], id[at(i, j, l)], id[at(i, j - 1, l)], s); if (s !== D[at(i, j + 1, l)] < 0) quad(id[at(i - 1, j, l - 1)], id[at(i - 1, j, l)], id[at(i, j, l)], id[at(i, j, l - 1)], s); if (s !== D[at(i, j, l + 1)] < 0) quad(id[at(i - 1, j - 1, l)], id[at(i, j - 1, l)], id[at(i, j, l)], id[at(i - 1, j, l)], s); }
  const N = pos.length / 3, nor = [], si = [], sw = [], tag = []; const e = .6;
  for (let v = 0; v < N; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], gx, gy, gz, r; for (let q = 0; q < 2; q++) { r = field(P, x, y, z); gx = field(P, x + e, y, z)[0] - field(P, x - e, y, z)[0]; gy = field(P, x, y + e, z)[0] - field(P, x, y - e, z)[0]; gz = field(P, x, y, z + e)[0] - field(P, x, y, z - e)[0]; const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (!q && y < arm - cell * 2) { const m = clamp(r[0], -cell, cell) * .85; x -= gx * m; y -= gy * m; z -= gz * m; } } pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; nor.push(gx, gy, gz);
    // which bones carry it
    const f = P.F[r[1]], s = r[2]; let W; const along = (f, i0) => { const J = f.J[0], d = T1.copy(f.J[1]).sub(J).normalize(); return (x - J.x) * d.x + (y - J.y) * d.y + (z - J.z) * d.z; }, chain = (f, b, s, root, w) => { const s1 = sm(1 - w, 1 + w, s), s2 = sm(1.7, 2.3, s); return [[1, 1 - root], [b, root * (1 - s1)], [b + 1, root * s1 * (1 - s2)], [b + 2, root * s1 * s2]]; };
    if (y > -4) { const t = sm(-4, 26, y); W = [[1, 1 - t], [0, t]]; } else {
      const [dt, st] = finger(P.F[4], x, y, z); let o = 1e9, oi = 0, os = 0; for (let q = 0; q < 4; q++) { const [e, u] = finger(P.F[q], x, y, z); if (e < o) { o = e; oi = q; os = u; } } // how much of this belongs to the thumb: it fades across the web instead of stopping at a line
      const th = sm(-10, 9, Math.min(o, r[3] + 2) - dt) * sm(-10, 20, along(P.F[4])), all = [...chain(P.F[4], 14, st, 1, .28).map(([b, w]) => [b, w * th]), ...chain(P.F[oi], 2 + oi * 3, os, sm(-9, 9, along(P.F[oi])), .2).map(([b, w]) => [b, w * (1 - th)])].filter(q => q[1] > .002).sort((a, b) => b[1] - a[1]).slice(0, 4), t = all.reduce((a, q) => a + q[1], 0); W = all.map(([b, w]) => [b, w / t]); }
    for (let q = 0; q < 4; q++) { si.push(W[q]?.[0] || 0); sw.push(W[q]?.[1] || 0); }
    const J0 = f.J[0], fin = r[3] > 1.2 || (r[1] === 4 && s > .7) ? 1 : 0, back = r[1] === 4 && fin ? -(gx * f.pad.x + gy * f.pad.y + gz * f.pad.z) : -gz; tag.push(fin ? s : -clamp((y - J0.y) / 90, 0, 3), 0, back, r[1]);
  }
  // nails: a curved plate let into the end of each finger
  const B = bonesOf(P), nx2 = 8, ny2 = 7; P.F.forEach((f, i) => { const b = B[2 + i * 3 + 2], L = f.J[2].distanceTo(f.J[3]), claw = k > 1.1 ? 9 : 1.1, base = pos.length / 3, rad = f.r[3] * 1.03, from = -(L - 5.5), to = -(L + f.r[3] * .8 + claw), Q = V3(); for (let v = 0; v <= ny2; v++) for (let u = 0; u <= nx2; u++) { const t = v / ny2, a = (u / nx2 - .5) * 2, wide = .92 * Math.sqrt(1 - Math.max(0, .62 - t) ** 2 * 1.3) * (claw > 2 ? 1 - .72 * sm(.55, 1, t) : 1 - .12 * sm(.8, 1, t)), th = a * wide, R = rad * mix(1.02, 1, t), drop = sm(.55, 1.05, t) * (claw > 2 ? 5.5 : 2.6), put = (tt, aa, o) => o.set(Math.sin(aa) * R, mix(from, to, tt) + (a * a) * 1.1 * (tt > .5 ? 1 : -1), -Math.cos(aa) * R * .92 - .55 + drop); put(t, th, Q); const n = V3(Math.sin(th), -.12 - t * .2, -Math.cos(th)).normalize().applyQuaternion(b.q); Q.applyQuaternion(b.q).add(b.p); pos.push(Q.x, Q.y, Q.z); nor.push(n.x, n.y, n.z); si.push(2 + i * 3 + 2, 0, 0, 0); sw.push(1, 0, 0, 0); tag.push(2.4 + t * .6, 1, Math.max(Math.abs(a), Math.abs(t * 2 - 1)), t); } for (let v = 0; v < ny2; v++) for (let u = 0; u < nx2; u++) { const a = base + v * (nx2 + 1) + u, c = a + nx2 + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); } });
  return { p: new Float32Array(pos).map(v => v / 1000), n: new Float32Array(nor), t: new Float32Array(tag), si: new Uint8Array(si), sw: new Float32Array(sw), ix: new Uint32Array(idx), B: B.map(b => ({ p: [b.p.x / 1000, b.p.y / 1000, b.p.z / 1000], q: [b.q.x, b.q.y, b.q.z, b.q.w], up: b.up })) };
}
/** Which size and detail: 0 teammates, 1 in front of your face, 2 the same on a phone, 3 something else's. */
export const SHAPES = { '0/1': [1, 5, 16], '1/1': [1, 2.7, 150], '2/1': [1, 3.6, 150], '3/1.3': [1.3, 3.6, 16], '3/1.22': [1.22, 3.6, 16] };
