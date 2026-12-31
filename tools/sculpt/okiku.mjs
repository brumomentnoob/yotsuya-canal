// Okiku. Chest space: her chest is the origin, 1.05 m off the ground. Rebuilds client/src/okiku.mesh.js.
import { clamp, mix, ss, len, noise, fbm, mesh } from './lib.mjs'; import * as F from './okiku_forms.mjs'; import { part, edge, V, write, hair, shot } from './kit.mjs'; import { handPart } from './hands.mjs'; import { skull } from './skull.mjs';
const [HX, HY, HZ] = F.HEAD, h = (x, y, z) => [x - HX, y - HY, z - HZ], HL = [[0, .067], [.5, .0655], [.85, .052], [1.1, .02], [1.35, -.012], [1.7, -.03], [2.2, -.06], [3.2, -.078]];
const hairline = (x, y, z) => { const t = Math.abs(Math.atan2(x, z)); let i = 0; while (i < HL.length - 2 && HL[i + 1][0] < t) i++; const k = clamp((t - HL[i][0]) / (HL[i + 1][0] - HL[i][0])); return y - mix(HL[i][1], HL[i + 1][1], k) + (noise(x * 120, y * 120, z * 120) - .5) * .008; };
const all = (x, y, z) => Math.min(F.bust(x, y, z), F.cloth(x, y, z)), armW = (x, y, z) => { const [u, w] = F.armLocal(x, y, z); return [ss(.03, -.07, w) * ss(-.135, -.07, u), ss(-F.UP + .045, -F.UP - .045, w), w]; };
// bones: 0 root 1 chest 2 neck 3 head 4 jaw 5 left shoulder 6 left elbow 7 right shoulder 8 right elbow
const B = o => { const w = new Float64Array(9); for (const k in o) w[k] = Math.max(0, o[k]); return w; };
export function build(only) {
  const P = [], W = (n, o) => { if (!only || only.includes(n)) P.push(part(n, o)); };
  W('bust', { f: (x, y, z) => Math.max(F.bust(x, y, z), .03 - y), box: [-.21, .02, -.13, .21, .63, .165], h: .00150, keep: (x, y, z) => F.cloth(x, y, z) > -.006, amb: all, hi: 24000, lo: 7800, aw: .012, attrs: m => [
    V(m, (x, y, z) => { const q = h(x, y, z); return y > .38 ? ss(.0022, .0004, F.crackAt(...q)) * ss(.36, .42, y) : 0; }),
    V(m, (x, y, z) => { const q = h(x, y, z); return y > .38 && F.gone(...q) < .0012 ? (Math.abs(skull(q[0] * 1.04, q[1], q[2])) < .0012 ? 1 : .5) : 0; }),
    V(m, (x, y, z) => { [x, y, z] = h(x, y, z); const c = Math.abs(x) / .024, lips = ss(1.05, .85, c) * ss(.0098, .0062, Math.abs(y + .0665)) * ss(.07, .078, z), inn = ss(0, .003, .0815 - z - .0125 * c * c) * ss(.0125, .010, Math.abs(y + .066)) * (Math.abs(x) < .0225 && z > .02 ? 1 : 0) * (F.head(x, y, z + .012) < 0 || F.head(x, y + .012, z) < 0 ? 1 : 0); return Math.max(lips * .5, inn); }),
    V(m, (x, y, z) => { [x, y, z] = h(x, y, z); return y > -.09 ? ss(-.006, .007, hairline(x, y, z)) : 0; }),
    V(m, (x, y, z) => { [x, y, z] = h(x, y, z); const e = F.EYE[x > 0 ? 0 : 1]; return Math.max(ss(.0165, .0125, len(x - e[0], y - e[1], z - e[2])), ss(.012, .004, len(x, y + .034, z - .1)) * .5); })],
    bones: (x, y, z) => { const wn = ss(.315, .38, y + z * .12), wh = ss(.375, .435, y + Math.max(z, 0) * .42), [a, b, c] = h(x, y, z), q = Math.abs(a), yl = -.0665 + clamp(.09 - c, 0, .095) * .55, t = yl - b, w = mix(.0009, .034, ss(.003, .030, q) ** 1.5) + ss(.075, .05, c) * .01, j = ss(-w, w, t) * ss(-.024, .022, c) * (c > 0 ? ss(-.150, -.122, b) : 1); return B({ 4: j, 3: (1 - j) * wh, 2: (1 - j) * (1 - wh) * wn, 1: (1 - j) * (1 - wh) * (1 - wn) }); } });
  W('robe', { f: (x, y, z) => Math.max(F.cloth(x, y, z), -1.21 - y), box: [-.64, -1.23, -.34, .64, .4, .27], h: .0052, keep: (x, y) => y > -1.2, amb: all, reach: [.008, .02, .045, .09], hi: 19000, lo: 6000, aw: .09, attrs: m => [V(m, (x, y, z) => { const [a, , w] = armW(x, y, z); return Math.max(ss(-.95, -1.21, y), a > .5 ? ss(-.46, -.505, w) * .8 : 0); })],
    bones: (x, y, z) => { const [a, e] = armW(x, y, z), c = ss(-.17, -.05, y), l = x > 0; return B({ 0: (1 - a) * (1 - c), 1: (1 - a) * c, [l ? 5 : 7]: a * (1 - e), [l ? 6 : 8]: a * e }); } });
  return P;
}
const cmd = process.argv[2];
if (cmd === 'look') { const P = build(process.argv[3]?.split(',')); shot('/tmp/s.ppm', P.map(p => p.m), { w: 520, h: 700, ...JSON.parse(process.argv[4] || '{"c":[0,0.5,0.03],"s":0.34,"yaws":[0.1,0.75,1.57]}') }); (await import('child_process')).execSync('convert /tmp/s.ppm /tmp/s.jpg'); }
if (cmd === 'make') {
  const P = build(), L = handPart('left', 'drowned', 1.3, { hi: 5000, lo: 1700 }), R = handPart('right', 'drowned', 1.3, { lost: 1, hi: 5000, lo: 1700 }), roots = [], m = mesh((x, y, z) => F.head(...h(x, y, z)), [-.1, HY - .13, HZ - .12, .1, HY + .13, HZ + .12], .004);
  for (let i = 0; i < m.P.length; i += 3) { const p = [m.P[i], m.P[i + 1], m.P[i + 2]], q = h(...p), l = hairline(...q); if (q[1] > -.08 && l > 0) roots.push([p, l]); }
  const H = hair({ roots, body: (x, y, z) => Math.min(F.bust(x, y, z), Math.abs(x) > .21 ? 9 : F.cloth(x, y, z)), count: 720, seed: 11, at: F.HEAD, len: [.62, .46], veil: 22 });
  write(process.argv[3], 'Okiku: a glazed face, a robe, hands.', [...P, L, R], H, { HEAD: F.HEAD, NECK: F.NECK, EYE: F.EYE, ER: F.ER, HINGE: F.HINGE, ARM: F.ARM, SH: F.SH, UP: F.UP, FO: F.FO, joints: L.joints });
}
void edge; void fbm;
