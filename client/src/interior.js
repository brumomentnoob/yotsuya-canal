// The inside of a building, straight from its tile map: floors, ceilings and walls that meet at every height, with the corners gone dark.
import * as THREE from 'three';
import { Batch } from './batch.js';
import { tile, floorY, W, H, CELL } from '../../shared/map.js';
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]], E = .004;
export const hash = (a, b = 0, s = 1) => { const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const JP = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Serif JP",serif', GOTHIC = '"Hiragino Kaku Gothic ProN","Yu Gothic","Noto Sans CJK JP","Noto Sans JP",sans-serif';
export { JP as MINCHO, GOTHIC };

/** skin: { open(t), roof(t, cx, cz), floor(t, cx, cz) -> [mat, uv, c] | null, ceil(...) -> same, wall(t, cx, cz, dx, dz) -> [[mat, from, to, uv, c]], riser, header }. Heights in a wall are above its own floor; 99 is the ceiling. */
export function rooms(B, skin) {
  const open = (x, z) => skin.open(tile(x, z)), at = (cx, cz, x, z) => skin.smooth?.(cx, cz) ? floorY(x, z) : floorY(Math.min(cx * CELL + CELL - E, Math.max(cx * CELL + E, x)), Math.min(cz * CELL + CELL - E, Math.max(cz * CELL + E, z)));
  const dark = (x, z) => { let s = 0; for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (!open(x + a, z + b)) s++; return 1 - .55 * s / 4; }, blot = (x, z) => .86 + .2 * hash(Math.round(x * 2), Math.round(z * 2), 5);
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) {
    const t = tile(cx, cz); if (!skin.open(t)) continue; const x0 = cx * CELL, z0 = cz * CELL, K = [[dark(cx, cz), dark(cx + 1, cz)], [dark(cx, cz + 1), dark(cx + 1, cz + 1)]], ao = (u, v) => (K[0][0] * (1 - u) + K[0][1] * u) * (1 - v) + (K[1][0] * (1 - u) + K[1][1] * u) * v, top = skin.roof(t, cx, cz);
    const sheet = (def, y, up) => { if (!def) return; const [mat, s, c = 1] = def; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const P = [[i, j + 1], [i + 1, j + 1], [i + 1, j], [i, j]]; if (!up) P.reverse(); B.quad(mat, P.map(([a, b]) => [x0 + a, y(x0 + a, z0 + b), z0 + b]), P.map(([a, b]) => [(x0 + a) / s, -(z0 + b) / s]), P.map(([a, b]) => c * ao(a / 2, b / 2) * blot(x0 + a, z0 + b))); } };
    sheet(skin.floor(t, cx, cz), (x, z) => at(cx, cz, x, z), true); sheet(skin.ceil(t, cx, cz), () => top, false);
    for (const [dx, dz] of DIRS) {
      const ex = x0 + (dx > 0 ? CELL : 0), ez = z0 + (dz > 0 ? CELL : 0), A = dx ? [ex, dx > 0 ? z0 : z0 + CELL] : [dz > 0 ? x0 + CELL : x0, ez], Z = dx ? [ex, dx > 0 ? z0 + CELL : z0] : [dz > 0 ? x0 : x0 + CELL, ez], fa = at(cx, cz, ...A), fz = at(cx, cz, ...Z), ka = ao((A[0] - x0) / CELL, (A[1] - z0) / CELL), kz = ao((Z[0] - x0) / CELL, (Z[1] - z0) / CELL);
      const strip = (mat, a0, a1, z0_, z1_, s, c0, c1) => { if (a1 - a0 < .01 && z1_ - z0_ < .01) return; const u = p => (dx ? p[1] : p[0]) / s; B.quad(mat, [[A[0], a0, A[1]], [Z[0], z0_, Z[1]], [Z[0], z1_, Z[1]], [A[0], a1, A[1]]], [[u(A), a0 / s], [u(Z), z0_ / s], [u(Z), z1_ / s], [u(A), a1 / s]], [c0 * ka, c0 * kz, c1 * kz, c1 * ka]); };
      if (!open(cx + dx, cz + dz)) { for (const [mat, lo, hi, s = 2, c = 1] of skin.wall(t, cx, cz, dx, dz) || []) { const cut = lo === 0 && hi > .7 ? .55 : null, end = hi >= 90 ? null : hi; if (cut) strip(mat, fa, fa + cut, fz, fz + cut, s, c * .5, c * .9); strip(mat, fa + (cut || lo), end === null ? top : fa + end, fz + (cut || lo), end === null ? top : fz + end, s, c * .9, c * (hi >= 90 ? .72 : .95)); } continue; }
      const nx = cx + dx, nz = cz + dz, ga = at(nx, nz, ...A), gz = at(nx, nz, ...Z), roof = skin.roof(tile(nx, nz), nx, nz); // a taller neighbour's floor is a step, a lower neighbour's ceiling is a beam
      if (ga > fa + .02 || gz > fz + .02) strip(skin.riser(t, tile(nx, nz)), fa, Math.max(fa, ga), fz, Math.max(fz, gz), 2, .5, .85);
      if (roof < top - .02) { const h = skin.header(t, tile(nx, nz)); if (h) strip(h, roof, top, roof, top, 2, .8, .6); }
    }
  }
}
export const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
/** Something flat with a picture on it, hung on a wall frame F at (along, up, out). */
export function hung(root, F, tex, a, y, o, w, h, m = {}) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .8, ...m })); const [X, Y, Z] = F.at(a, y, o); p.position.set(X, Y, Z); p.rotation.y = F.ry; p.receiveShadow = true; root.add(p); return p; }
/** A small thing that moves, out of boxes. */
export const mesh = (M, fill) => { const b = new Batch(), g = new THREE.Group(); fill(b); b.build(M, g); g.traverse(o => { o.matrixAutoUpdate = true; }); return g; };
