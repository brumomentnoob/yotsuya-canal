// Sugisawa, as a tile map. Shared by the server, the solo simulation and the renderer,
// so collision, line of sight and what you see can never disagree. One letter is 2 m; the top row is north.
//   #  cedar slope   .  mud path    ,  tall brush     s  stone steps    c  cemetery
//   H  house wall    r  room        d  doorway        o  ruin without a roof
//   ~  flooded foundation           W  well           X  the road out, beyond the boundary torii
import { chooseHides } from './spots.js';
export const CELL = 2;
export const MAP = [
  '############################',
  '############################',
  '###########......###########',
  '##########..HHHH..##########',
  '##########..HrrH..##########',
  '##########,.HdHH.,##########',
  '##########,......,##########',
  '###########,.ss.,###########',
  '############.ss.############',
  '########,,,..ss...,,,#######',
  '######,,cccc....,,....######',
  '#####,cccccc....HHHHHH.#####',
  '#####.cccccc,...HrrrrH.#####',
  '#####.ccccc.,...drrrrH.#####',
  '#####,......,,..HrrrrH,#####',
  '####,,..HHHH....HHHdHH.,####',
  '####....HrrH...........,####',
  '###.,...HrrH..,,,..~~~~.####',
  '###.HHH.HHdH..,,,..~~~~.####',
  '###.HrH........,...~~~~..###',
  '###.HrH..,,...........,..###',
  '###.Hrd....W......HHHHH..###',
  '###.HHH..........,HrrrH,.###',
  '####....ooo..,,...drrrH,####',
  '####,...ooo..,,...HrrrH.####',
  '####,,..ooo...,...HHHHH.####',
  '#####,..........,......,####',
  '######,,.HHHH......,,,######',
  '#######..HrrH...############',
  '#######..HrrH..,############',
  '#######,.HHdH..#############',
  '########.......#############',
  '##########,...##############',
  '###########.ss,#############',
  '############ss.#############',
  '###########,ss##############',
  '############ss,#############',
  '############ss##############',
  '###########,ss.#############',
  '###########....#############',
  '###########....#############',
  '###########XXXX#############',
  '###########XXXX#############',
  '############XXX#############',
  '############XXX#############',
  '############XXX#############',
  '############XXX#############',
  '############################',
];
export const W = MAP[0].length, H = MAP.length;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const tile = (cx, cz) => (cz < 0 || cz >= H || cx < 0 || cx >= W) ? '#' : MAP[cz][cx];
export const tileAt = (x, z) => tile(Math.floor(x / CELL), Math.floor(z / CELL));
export const isRoom = t => t === 'r' || t === 'd';
export const isMass = t => t === 'H' || isRoom(t);
export const canStand = t => t !== '#' && t !== 'H';
const blocksSight = t => t === '#' || t === 'H';
export const centre = (cx, cz) => ({ x: (cx + .5) * CELL, z: (cz + .5) * CELL });
const at = (cx, cz, dx = 0, dz = 0) => ({ x: (cx + .5 + dx) * CELL, z: (cz + .5 + dz) * CELL });

export const START = { x: 26, z: 77.4 }, TORII_Z = 82, GATE_X = 26; // the boundary torii; past it lies only the road
export const LOOP_Z = 91, HOME = { x: 26.4, z: 65 }; // walk this far down the road too soon, and you are back on the path to the village
export const SIGN = { x: 22.75, z: 79.6, ry: -.25 }, WELL = { x: 23, z: 43, r: .95 };

/** Height of the ground. It climbs from the road to the village, and again to the shrine. */
const climb = (z, z0, z1) => { const t = Math.min(1, Math.max(0, (z0 - z) / (z0 - z1))); return t * t * (3 - 2 * t); };
export const groundY = (x, z) => .5 * climb(z, 94, 78) + 1.75 * climb(z, 77, 65) + 1.25 * climb(z, 20.4, 13.6) + .05 * Math.sin(x * .33 + 1.7) * Math.sin(z * .27) * climb(z, 78, 70);
/** Houses stand level: each on the height of the ground at its own middle. */
export const HOUSES = (() => {
  const seen = new Set(), out = [];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (!(isMass(tile(x, z)) || tile(x, z) === 'o') || seen.has(z * W + x)) continue; const q = [[x, z]], cells = []; seen.add(z * W + x); const ruin = tile(x, z) === 'o';
    while (q.length) { const [a, b] = q.pop(); cells.push([a, b]); for (const [dx, dz] of DIRS) { const t = tile(a + dx, b + dz), k = (b + dz) * W + a + dx; if (!seen.has(k) && (ruin ? t === 'o' : isMass(t))) { seen.add(k); q.push([a + dx, b + dz]); } } }
    const xs = cells.map(c => c[0]), zs = cells.map(c => c[1]), h = { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs) + 1, z1: Math.max(...zs) + 1, ruin }; h.y = Math.round(groundY(h.x0 + h.x1, h.z0 + h.z1) * 100) / 100; out.push(h);
  } return out;
})();
const HY = new Float32Array(W * H).fill(-1); for (const h of HOUSES) for (let z = h.z0; z < h.z1; z++) for (let x = h.x0; x < h.x1; x++) HY[z * W + x] = h.y;
export const FLOOR = .3, POOL = { y: 2.25 }; // how high rooms stand; the surface of the flooded foundation
export function floorY(x, z) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), t = tile(cx, cz), hy = cz >= 0 && cz < H && cx >= 0 && cx < W ? HY[cz * W + cx] : -1;
  if (t === 'r') return hy + FLOOR; if (t === 'o') return hy + .06; if (t === '~') return groundY(x, z) - .34;
  if (t === 'd') { const d = DOORS.find(o => o.cx === cx && o.cz === cz), into = -((x - d.x) * d.dx + (z - d.z) * d.dz); return hy + FLOOR * Math.min(1, Math.max(0, into / .5)); }
  return groundY(x, z);
}

export const DOORS = [], walkCells = [], brush = [];
for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) {
  const t = tile(cx, cz); if (t === 'd') { const [dx, dz] = DIRS.find(([a, b]) => !'Hrd#'.includes(tile(cx + a, cz + b))); DOORS.push({ cx, cz, dx, dz, x: (cx + .5 + dx * .5) * CELL, z: (cz + .5 + dz * .5) * CELL }); }
  if (canStand(t) && t !== 'W' && cz < 40) walkCells.push([cx, cz]); if (t === ',') brush.push([cx, cz]);
}

/** Where a torn page may lie. Four sets, one page in each: [cell x, cell z, wall side], or free-standing. */
const wall = ([cx, cz, dx, dz]) => ({ ...at(cx, cz, dx * .33, dz * .33), ry: Math.atan2(-dx, -dz) });
const PAGES = [
  [[17, 12, -1, 0], [18, 12, 0, -1], [20, 12, 0, -1], [20, 14, 1, 0], [17, 14, 0, 1], [20, 13, 1, 0]].map(wall), // the village hall
  [[13, 4, -1, 0], [14, 4, 1, 0], [13, 4, 0, -1], [11, 2, 0, -1], [16, 2, 0, -1]].map(wall), // the shrine
  [{ x: 21.2, z: 42.1, ry: 1.2 }, { x: 24.9, z: 42.2, ry: -1.1 }, { x: 24.7, z: 44.3, ry: -2 }, { x: 21.4, z: 44.4, ry: 2.1 }, { x: 23, z: 40.9, ry: 0 }], // round the well
  [[9, 16, -1, 0], [10, 16, 0, -1], [5, 19, 0, -1], [5, 21, -1, 0], [19, 22, 0, -1], [21, 23, 1, 0], [20, 24, 0, 1], [10, 28, -1, 0], [11, 28, 0, -1], [8, 24, -1, 0], [10, 23, 1, 0]].map(wall), // what is left of the houses
];
const KEYS = [{ ...at(6, 12), ry: .6 }, { ...at(8, 10), ry: 2 }, { ...at(10, 12), ry: 4 }, { ...at(7, 13), ry: 1 }, ...[[9, 17, -1, 0], [19, 24, -1, 0], [8, 25, -1, 0], [5, 20, -1, 0], [10, 29, -1, 0]].map(wall)]; // the key: among the graves, or in someone's house
const FLARES = [[8, 27, 1, 0], [22, 16, 1, 0], [12, 9, -1, 0], [5, 20, 1, 0], [23, 21, 1, 0], [12, 31, -1, 0], [16, 26, 0, 1], [15, 6, 0, 1]].map(([a, b, dx, dz]) => ({ ...at(a, b, dx * .3, dz * .3), ry: a }));
/** Every place, in one list. set: 0-3 pages, 4 the key, 5 flares. */
export const SPOTS = [...PAGES.flatMap((l, set) => l.map(p => ({ ...p, set }))), ...KEYS.map(p => ({ ...p, set: 4 })), ...FLARES.map(p => ({ ...p, set: 5 }))];
/** Loose bones on the paths. Tread on them and he hears. */
export const PILES = [[15.2, 21.3], [27.6, 25.4], [13.1, 35.2], [31.2, 32.6], [25.5, 51.2], [34.9, 45.6], [17.2, 56.2], [29.8, 57.5], [15.3, 45.4], [29.1, 17.2], [44.9, 36.6], [24.2, 65.4], [21.2, 40.2], [34.4, 51.6]].map(([x, z]) => ({ x, z }));
export const GRAVES = []; for (const [cx, cz] of walkCells) if (tile(cx, cz) === 'c') for (const [a, b] of [[-.27, -.25], [.27, .27]]) { const k = Math.sin(cx * 91.7 + cz * 47.3 + a * 9) * 43758.5, r = k - Math.floor(k); if (r < .72) { const p = at(cx, cz, a, b); if (SPOTS.every(s => Math.hypot(s.x - p.x, s.z - p.z) > 1)) GRAVES.push({ ...p, r: .3, k: r / .72 }); } }

export const HIDES = chooseHides({ cells: walkCells, centre, ok: (cx, cz, pass) => pass === 0 && tile(cx, cz) === 'r', wall: (cx, cz) => tile(cx, cz) === 'H', kind: () => 'closet', gap: 5, max: 9, avoid: [...SPOTS.map(p => ({ ...p, d: 1.25 })), ...DOORS.map(d => ({ ...d, d: 1.75 }))] });
const PILLARS = [{ x: 24.05, z: TORII_Z, r: .26 }, { x: 27.95, z: TORII_Z, r: .26 }, { ...SIGN, r: .3 }]; export { PILLARS };
export const POSTS = [-1, 1].flatMap(a => [-1, 1].map(b => ({ x: WELL.x + a * 1.5, z: WELL.z + b * 1.35, r: .1 })));
const SOLID = [WELL, ...PILLARS, ...POSTS, ...GRAVES, ...HIDES];

/** Push a circle out of slopes, walls, graves and posts. Returns one shared pair, so nothing is allocated every frame. */
const OUT = [0, 0];
export function resolve(x, z, r) {
  for (let pass = 0; pass < 2; pass++) {
    const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL), r0 = Math.floor((z - r) / CELL), r1 = Math.floor((z + r) / CELL);
    for (let cz = r0; cz <= r1; cz++) for (let cx = c0; cx <= c1; cx++) {
      if (canStand(tile(cx, cz))) continue; const x0 = cx * CELL, z0 = cz * CELL, nx = Math.max(x0, Math.min(x, x0 + CELL)), nz = Math.max(z0, Math.min(z, z0 + CELL)), dx = x - nx, dz = z - nz, d = Math.hypot(dx, dz);
      if (d >= r) continue; if (d > 1e-6) { x = nx + dx / d * r; z = nz + dz / d * r; continue; }
      let bd = 9, bx = 0, bz = 0; for (const [a, b] of DIRS) { if (!canStand(tile(cx + a, cz + b))) continue; const e = a < 0 ? x - x0 : a > 0 ? x0 + CELL - x : b < 0 ? z - z0 : z0 + CELL - z; if (e < bd) { bd = e; bx = a; bz = b; } } x += bx * (bd + r); z += bz * (bd + r);
    }
    for (const p of SOLID) { const dx = x - p.x, dz = z - p.z, m = p.r + r; if (dx > m || dx < -m || dz > m || dz < -m) continue; const d = Math.hypot(dx, dz) || 1e-6; if (d < m) { x = p.x + dx / d * m; z = p.z + dz / d * m; } }
  }
  OUT[0] = x; OUT[1] = z; return OUT;
}
export function lineOfSight(ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .2);
  for (let i = 1; i < n; i++) if (blocksSight(tileAt(ax + (bx - ax) * i / n, az + (bz - az) * i / n))) return false;
  return true;
}
/** Shortest way over tiles, as world points, or null. */
export function findPath(ax, az, bx, bz) {
  const s = Math.floor(az / CELL) * W + Math.floor(ax / CELL), g = Math.floor(bz / CELL) * W + Math.floor(bx / CELL), prev = new Int32Array(W * H).fill(-1), q = [s]; if (s < 0 || s >= W * H) return null; prev[s] = s;
  for (let h = 0; h < q.length; h++) {
    const i = q[h]; if (i === g) { const out = []; for (let k = g; k !== s; k = prev[k]) out.push(centre(k % W, Math.floor(k / W))); return out.reverse(); }
    const x = i % W, z = Math.floor(i / W); for (const [dx, dz] of DIRS) { const j = (z + dz) * W + x + dx, t = tile(x + dx, z + dz); if (canStand(t) && t !== 'W' && prev[j] < 0) { prev[j] = i; q.push(j); } }
  }
  return null;
}
