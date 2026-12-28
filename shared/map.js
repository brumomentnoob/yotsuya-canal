// The neighbourhood as a tile map. Shared by the server, solo play and the renderer.
//   #  house lot   .  street   p  park   r  room   d  sliding door
//   R  railway     =  level crossing     X  road that runs off into the fog
import { chooseHides } from './spots.js';
export const CELL = 2;
export const MAP = [
  '########################',
  '########################',
  'X......................X',
  'X......................X',
  '##.######.####.#####.###',
  '##.#rrr#...###.#...#.###',
  '##.#rrrd.#.....#.#.#.###',
  '##.#rrr#.#.###.#.#...###',
  '##.##d##.#.#rd...#.#####',
  '##.......#.#r#.#.#....##',
  '##.##.####.###.#.####.##',
  '##.##......#ppp.....#.##',
  '##.#..####.#ppp####.#.##',
  '##.#.#####.#ppp#....#.##',
  '##....................##',
  'RRRR=RRRRRRRRRRR=RRRRRRR',
  'RRRR=RRRRRRRRRRR=RRRRRRR',
  '##....................##',
  '##.####.###.####.###.###',
  '##.#rr#.#...#..#.#....##',
  '##.#rrd.#.#..#...#.##.##',
  '##.####.#.##.###.#.##.##',
  '##......#.##.#pppp.#..##',
  '####.####.##.#pppp##.###',
  '####.#.......#pppp...###',
  '##...#.##.##.####.##.###',
  '##.###.##.#...rr#.##.###',
  '##.....#..#.##rr#....###',
  '#####.##.##.####..######',
  '#####............#######',
  '##########....##########',
  '########################',
];
export const W = MAP[0].length, H = MAP.length;
export const COINS_NEEDED = 5;
export const START = { x: 24, z: 60.6 };
export const PHONE = { x: 25, z: 7.35, r: .62 };
export const TAXI = { x: 24.5, z: 4.9 };
export const RAIL_Z0 = 30, RAIL_Z1 = 34;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const tile = (cx, cz) => (cz < 0 || cz >= H || cx < 0 || cx >= W) ? '#' : MAP[cz][cx];
export const tileAt = (x, z) => tile(Math.floor(x / CELL), Math.floor(z / CELL));
export const isRoom = t => t === 'r' || t === 'd';
export const isMass = t => t === '#' || isRoom(t);
/** env: {train, taxi} says what is in the way right now */
export const canStand = (t, env) => t === '.' || t === 'p' || t === 'r' || t === 'd' || (t === '=' && !env?.train);
const blocksSight = (t, env) => t === '#' || ((t === 'R' || t === '=') && env?.train);
export const centre = (cx, cz) => ({ x: (cx + .5) * CELL, z: (cz + .5) * CELL });

/** Trains keep their own time: bells, then seven seconds of steel, every 80 seconds. */
export const TRAIN = { period: 80, warn: 8, pass: 7, offset: 48 };
export function trainAt(t) {
  const k = (t + TRAIN.offset) % TRAIN.period;
  return { warn: k < TRAIN.warn + TRAIN.pass, pass: k >= TRAIN.warn && k < TRAIN.warn + TRAIN.pass, k: (k - TRAIN.warn) / TRAIN.pass, dir: Math.floor((t + TRAIN.offset) / TRAIN.period) % 2 ? 1 : -1 };
}

export const DOORS = [];
export const walkCells = [];
for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) {
  if (canStand(tile(cx, cz))) walkCells.push([cx, cz]);
  if (tile(cx, cz) === 'd') { const [dx, dz] = DIRS.find(([a, b]) => tile(cx + a, cz + b) === '.'); DOORS.push({ cx, cz, dx, dz, x: (cx + .5 + dx * .5) * CELL, z: (cz + .5 + dz * .5) * CELL }); }
}
const walls = (cx, cz) => DIRS.filter(([a, b]) => tile(cx + a, cz + b) === '#');
const far = (list, p, d) => list.every(q => Math.hypot(q.x - p.x, q.z - p.z) >= d);

/** Utility poles stand against walls, evenly spaced; every one carries a street lamp. */
const MCELL = new Set(['5,3', '17,14', '6,17', '18,17', '11,30', '14,3']);
export const POLES = [];
for (const [cx, cz] of walkCells) {
  if (tile(cx, cz) !== '.' || cz > 28 || MCELL.has(cx + ',' + cz)) continue; const w = walls(cx, cz), c = centre(cx, cz); if (!w.length || w.length > 2) continue;
  const [dx, dz] = w[0], p = { x: c.x + dx * .8, z: c.z + dz * .8, dx, dz, r: .17 };
  if (far(POLES, p, 9.5) && far(DOORS, p, 2.6) && far([PHONE], p, 3) && Math.abs(p.z - 32) > 3) { p.lit = (cx * 7 + cz * 5) % 6 !== 0; POLES.push(p); }
}
/** Places something could have been left: dead ends and corners first. */
export const SPOTS = [];
for (const min of [3, 2, 1]) for (const [cx, cz] of walkCells) {
  const t = tile(cx, cz), w = walls(cx, cz); if (w.length < min || t === 'd' || t === '=' || cz < 4 || cz > 28 || SPOTS.length > 25) continue;
  const c = centre(cx, cz), [dx, dz] = w[w.length - 1], p = { x: c.x + dx * .66, z: c.z + dz * .66, ry: Math.atan2(-dx, -dz), r: .24 };
  if (far(SPOTS, p, 5.2) && far(POLES, p, 1.5) && !MCELL.has(cx + ',' + cz) && far(DOORS, p, 1.6)) SPOTS.push(p);
}
/** Drink machines: [cell x, cell z, wall side]. They hum, and they light the street. */
export const MACHINES = [[5, 3, 0, 1], [17, 14, 0, -1], [6, 17, 0, 1], [18, 17, 0, 1], [11, 30, 0, 1]].map(([cx, cz, dx, dz]) => ({ x: (cx + .5 + dx * .33) * CELL, z: (cz + .5 + dz * .33) * CELL, dx, dz, r: .46 }));
/** Where a person can fold themselves away: wardrobes indoors, steel lockers out in the street. */
export const HIDES = chooseHides({ cells: walkCells, centre,
  ok: (cx, cz, pass) => (tile(cx, cz) === 'r') === (pass === 0) && cz > 3 && cz < 30 && !(pass === 1 && tile(cx, cz) !== '.'), wall: (cx, cz) => tile(cx, cz) === '#', kind: (cx, cz) => tile(cx, cz) === 'r' ? 'closet' : 'locker',
  gap: 6.5, max: 15, avoid: [...POLES.map(p => ({ ...p, d: 1.3 })), ...SPOTS.map(p => ({ ...p, d: 1.5 })), ...MACHINES.map(p => ({ ...p, d: 1.8 })), ...DOORS.map(d => ({ ...d, d: 1.75 })), ...[[6.45, 24.8], [44.6, 28.45], [28.6, 34.6], [18.6, 58.4], [9.5, 45.1], [29, 7.6]].map(([x, z]) => ({ x, z, d: 1.9 })), ...[[8, 9], [15, 9], [2, 14], [21, 17], [8, 22], [19, 23], [9, 29]].map(([a, b]) => ({ ...centre(a, b), d: 1.5 })), { ...PHONE, d: 4 }, { ...START, d: 5 }],
});
const COLLIDERS = [...POLES, ...SPOTS, ...MACHINES, ...HIDES, PHONE], CAR = [-1.6, -.5, .6, 1.6].map(d => ({ x: TAXI.x + d, z: TAXI.z, r: .92 }));

export function floorY(x, z) { const t = tileAt(x, z); return t === 'r' ? .12 : t === '=' ? .06 : 0; }

export function resolve(x, z, r, env) {
  for (let pass = 0; pass < 2; pass++) {
    const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL), r0 = Math.floor((z - r) / CELL), r1 = Math.floor((z + r) / CELL);
    for (let cz = r0; cz <= r1; cz++) for (let cx = c0; cx <= c1; cx++) {
      if (canStand(tile(cx, cz), env)) continue;
      const x0 = cx * CELL, z0 = cz * CELL, nx = Math.max(x0, Math.min(x, x0 + CELL)), nz = Math.max(z0, Math.min(z, z0 + CELL)), dx = x - nx, dz = z - nz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d > 1e-6) { x = nx + dx / d * r; z = nz + dz / d * r; }
      else { const o = [[x - x0, -1, 0], [x0 + CELL - x, 1, 0], [z - z0, 0, -1], [z0 + CELL - z, 0, 1]].filter(([, a, b]) => canStand(tile(cx + a, cz + b), env)).sort((a, b) => a[0] - b[0])[0]; if (o) { x += o[1] * (o[0] + r); z += o[2] * (o[0] + r); } }
    }
    for (const p of env?.taxi ? COLLIDERS.concat(CAR) : COLLIDERS) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1e-6, m = p.r + r; if (d < m) { x = p.x + dx / d * m; z = p.z + dz / d * m; } }
  }
  return [x, z];
}
export function lineOfSight(ax, az, bx, bz, env) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .2);
  for (let i = 1; i < n; i++) if (blocksSight(tileAt(ax + (bx - ax) * i / n, az + (bz - az) * i / n), env)) return false;
  return true;
}
export function findPath(ax, az, bx, bz, env) {
  const s = Math.floor(az / CELL) * W + Math.floor(ax / CELL), g = Math.floor(bz / CELL) * W + Math.floor(bx / CELL), prev = new Int32Array(W * H).fill(-1), q = [s]; prev[s] = s;
  for (let h = 0; h < q.length; h++) {
    const i = q[h]; if (i === g) { const out = []; for (let k = g; k !== s; k = prev[k]) out.push(centre(k % W, Math.floor(k / W))); return out.reverse(); }
    const x = i % W, z = Math.floor(i / W); for (const [dx, dz] of DIRS) { const j = (z + dz) * W + x + dx; if (canStand(tile(x + dx, z + dz), env) && prev[j] < 0) { prev[j] = i; q.push(j); } }
  }
  return null;
}
