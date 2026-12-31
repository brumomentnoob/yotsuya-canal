// Hollow trees from outside; and from inside, a split to look through.
import * as THREE from 'three';
import { floorY } from '../../shared/map.js';
export const EYE = { closet: 1.45, tub: 1.02, locker: 1.5 }, FACE = .37; // eye height, and how far the front stands from the middle

/** Add every hiding place to the world batch. frame: a wall's own coordinate frame. */
export function buildHides(B, frame, HIDES) {
  for (const h of HIDES) {
    const F = frame(h.x, h.z, h.dx, h.dz), y0 = floorY(h.x, h.z), b = (m, a, y, o, w, H, d, opt) => F.box(B, m, a, y0 + y, o, w, H, d, opt);
    const [X, , Z] = F.at(0, 0, 0), id = Math.round(X * 7 + Z * 3), n = (a, t) => Math.sin(a * 5 + id) * .05 + Math.sin(a * 11 + t * 3 + id) * .025;
    const shell = (r0, r1, H, half, top) => { // bark all round, but for a split you can just get through sideways
      const P = [], N = 26, M = 9; for (let k = 0; k <= M; k++) for (let i = 0; i <= N; i++) { const t = k / M, open = half * (t < top ? 1 - .75 * (t / top) ** 3 : .0), a = h.ang + open + (i / N) * (Math.PI * 2 - 2 * open), flare = Math.exp(-t * 7) * .22, r = (r0 + (r1 - r0) * t) * (1 + n(a, t)) + flare * (.6 + .4 * Math.sin(a * 6 + id)); P.push([X + Math.sin(a) * r, y0 - .1 + t * H, Z + Math.cos(a) * r]); }
      for (let k = 0; k < M; k++) for (let i = 0; i < N; i++) { const a = k * (N + 1) + i, q = [P[a], P[a + 1], P[a + N + 2], P[a + N + 1]], u = [[i / 9, k * H / M / 2], [(i + 1) / 9, k * H / M / 2], [(i + 1) / 9, (k + 1) * H / M / 2], [i / 9, (k + 1) * H / M / 2]]; B.quad('bark', q, u, .75 + .3 * Math.sin(i * 1.7 + k) ** 2); B.quad('bark', q.slice().reverse(), u.slice().reverse(), .1); }
    }; h.ang = Math.atan2(h.dx, h.dz);
    if (h.kind === 'closet') { // a cedar that died from the inside: it stands, and goes up into the dark
      shell(.62, .5, 7.5, .52, .27); for (let i = 0; i < 7; i++) { const a = h.ang + .9 + i * .75, L = .7 + (i * 37 % 10) / 12; B.geo('bark', new THREE.CylinderGeometry(.02, .15, L, 7).translate(0, L / 2, 0), X + Math.sin(a) * .55, y0 + .2, Z + Math.cos(a) * .55, { ry: a, rx: 1.75, tint: [.8, .85, .7] }); }
    } else { // what is left of a very big one
      shell(.6, .52, 1.3, .5, .8); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + id; B.geo('bark', new THREE.ConeGeometry(.09, .3 + (i * 31 % 7) / 14, 5), X + Math.sin(a) * .5, y0 + 1.3, Z + Math.cos(a) * .5, { rz: .1, tint: [.75, .8, .6] }); } B.geo('litter', new THREE.CylinderGeometry(.56, .5, .07, 18), X - h.dx * .12, y0 + 1.26, Z - h.dz * .12, { rx: .06, rz: .05, tint: [.9, 1, .8] }); }
  }
}

/** The inside. One set of boards for each kind, moved to wherever you are. */
export function makePeek(scene) {
  const root = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0x1a130d, roughness: .85, side: THREE.DoubleSide }), steel = new THREE.MeshStandardMaterial({ color: 0x20302a, roughness: .5, metalness: .5, side: THREE.DoubleSide }), kinds = {}; root.visible = false; scene.add(root);
  for (const [kind, half] of [['closet', .15], ['locker', .115], ['tub', .046]]) {
    const g = new THREE.Group(), m = kind === 'locker' ? steel : mat, box = (x, y, z, w, h, d, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); }, D = .17, S = .34; // camera sits at the origin and looks along -z
    box(0, half + .5, -D, 1.2, 1, .012); box(0, -half - .5, -D, 1.2, 1, .012); for (const s of [-1, 1]) { box(s * S, 0, 0, .012, 2, .8); if (kind !== 'tub') box(s * (S - .03), 0, -D, .07, 2, .02); } box(0, 0, .3, 1.2, 2, .012); box(0, .5, 0, 1.2, .012, .8);
    if (kind === 'closet') for (const y of [-.1, -.035, .035, .1]) box(0, y, -D, .7, .012, .012, .5); if (kind === 'locker') for (const y of [-.078, -.028, .028, .078]) box(0, y, -D, .7, .01, .01, .4);
    g.visible = false; root.add(g); kinds[kind] = g;
  }
  return { root, show(h, cam) { root.visible = !!h; for (const k in kinds) kinds[k].visible = !!h && h.kind === k; if (h) { root.position.copy(cam); root.rotation.y = Math.atan2(-h.dx, -h.dz); } } };
}
/** Where your eyes are when you are in h. */
export const eyeOf = (h, out) => out.set(h.x + h.dx * FACE, floorY(h.x, h.z) + EYE[h.kind], h.z + h.dz * FACE);
