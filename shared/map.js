// The district, as a tile map. Shared by the server, the solo simulation and the renderer,
// so collision, line of sight and what you see can never disagree.
//   #  building    .  alley        ~  canal      =  arched bridge
//   r  tatami room d  shoji door   W  old well   X  beyond the sealed torii gate
import { chooseHides } from './spots.js';
export const CELL = 2;
export const MAP = [
  '########################',
  '##########XXXX##########',
  '##########XXXX##########',
  '#####..............#####',
  '#####.####....####.#####',
  '#####.#rr#....#rr#.#####',
  '##....drr#....#rrd....##',
  '##.##.####....####.##.##',
  '##.##......~~......##.##',
  '##.#####.#.~~.#.##.##.##',
  '##.#rrr#.#.~~.#.#...#.##',
  '##.drrr#.#.~~.#.#.W...##',
  '##.#rrr#.#.~~.#.#...#.##',
  '##.##d##.#.~~.#.##.##.##',
  '##.........==.........##',
  '##.####.##.~~.##.####.##',
  '##.#rr#.##.~~.##.#..#.##',
  '##.drr#....~~.......#.##',
  '##.#rr#.~~~~~.##.##.#.##',
  '##.####.~~~~~.##.##.#.##',
  '##......~~....##.##...##',
  '##.####.~~.###......####',
  '##.#rr#.~~.#rr#.########',
  '##.#rrd.~~.drr#.########',
  '##.####.~~.####.########',
  '##......==......########',
  '##.####.~~.##.##########',
  '##......~~....##########',
  '#######.~~.#############',
  '#######....#############',
  '#######....#############',
  '########################',
];
export const W = MAP[0].length, H = MAP.length;
export const GATE_Z = 6;              // world z of the sealed torii
export const GATE_X = 24;
export const SEALS_NEEDED = 5;
export const START = { x: 18, z: 60 };
export const WELL = { x: 37, z: 23, r: 0.85 };
export const PILLARS = [{ x: 21.6, z: 7.1, r: 0.3 }, { x: 26.4, z: 7.1, r: 0.3 }, WELL];

export const tile = (cx, cz) => (cz < 0 || cz >= H || cx < 0 || cx >= W) ? '#' : MAP[cz][cx];
export const tileAt = (x, z) => tile(Math.floor(x / CELL), Math.floor(z / CELL));
export const isRoom = t => t === 'r' || t === 'd';
export const isMass = t => t === '#' || isRoom(t);
export const canStand = (t, gateOpen) => t === '.' || t === 'r' || t === 'd' || t === '=' || t === 'W' || (t === 'X' && gateOpen);
const blocksSight = (t, gateOpen) => t === '#' || (t === 'X' && !gateOpen);

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Shoji doorways: which way each one faces the alley. */
export const DOORS = [];
for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if (tile(cx, cz) === 'd') {
  const [dx, dz] = DIRS.find(([a, b]) => tile(cx + a, cz + b) === '.');
  DOORS.push({ cx, cz, dx, dz, x: (cx + .5 + dx * .5) * CELL, z: (cz + .5 + dz * .5) * CELL });
}

export function floorY(x, z) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), t = tile(cx, cz);
  if (t === 'r') return 0.3;
  if (t === 'd') {
    const d = DOORS.find(o => o.cx === cx && o.cz === cz);
    const into = -((x - d.x) * d.dx + (z - d.z) * d.dz);
    return 0.3 * Math.min(1, Math.max(0, into / 0.5));
  }
  if (t === '=') {
    let a = cx; while (tile(a - 1, cz) === '=') a--;
    let b = cx; while (tile(b + 1, cz) === '=') b++;
    return bridgeY((x - a * CELL) / ((b - a + 1) * CELL));
  }
  return 0;
}
export const bridgeY = t => 0.6 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));

/** Push a circle out of walls, water, the well and the torii pillars. */
export function resolve(x, z, r, gateOpen) {
  for (let pass = 0; pass < 2; pass++) {
    const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL);
    const r0 = Math.floor((z - r) / CELL), r1 = Math.floor((z + r) / CELL);
    for (let cz = r0; cz <= r1; cz++) for (let cx = c0; cx <= c1; cx++) {
      if (canStand(tile(cx, cz), gateOpen)) continue;
      const x0 = cx * CELL, z0 = cz * CELL;
      const nx = Math.max(x0, Math.min(x, x0 + CELL)), nz = Math.max(z0, Math.min(z, z0 + CELL));
      let dx = x - nx, dz = z - nz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d > 1e-6) { x = nx + dx / d * r; z = nz + dz / d * r; }
      else { // centre is inside the block: leave by the nearest open side
        const o = [[x - x0, -1, 0], [x0 + CELL - x, 1, 0], [z - z0, 0, -1], [z0 + CELL - z, 0, 1]]
          .filter(([, a, b]) => canStand(tile(cx + a, cz + b), gateOpen)).sort((a, b) => a[0] - b[0])[0];
        if (o) { x += o[1] * (o[0] + r); z += o[2] * (o[0] + r); }
      }
    }
    for (const p of SOLID) {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1e-6, m = p.r + r;
      if (d < m) { x = p.x + dx / d * m; z = p.z + dz / d * m; }
    }
  }
  return [x, z];
}

export function lineOfSight(ax, az, bx, bz, gateOpen) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.2);
  for (let i = 1; i < n; i++) if (blocksSight(tileAt(ax + (bx - ax) * i / n, az + (bz - az) * i / n), gateOpen)) return false;
  return true;
}

export const walkCells = [];
for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if ('.rd='.includes(tile(cx, cz))) walkCells.push([cx, cz]);
export const centre = (cx, cz) => ({ x: (cx + .5) * CELL, z: (cz + .5) * CELL });

/** Dijkstra over tiles. The dead may cross water, slowly. Returns world waypoints, or null. */
export function findPath(ax, az, bx, bz, { water = false, gateOpen = false } = {}) {
  const s = Math.floor(az / CELL) * W + Math.floor(ax / CELL), g = Math.floor(bz / CELL) * W + Math.floor(bx / CELL);
  const dist = new Float32Array(W * H).fill(1e9), prev = new Int32Array(W * H).fill(-1);
  const buckets = [[s]]; dist[s] = 0;
  for (let c = 0; c < buckets.length; c++) for (const i of buckets[c] || []) {
    if (dist[i] < c) continue;
    if (i === g) {
      const out = []; for (let k = g; k !== s && k >= 0; k = prev[k]) out.push(centre(k % W, Math.floor(k / W)));
      return out.reverse();
    }
    const x = i % W, z = Math.floor(i / W);
    for (const [dx, dz] of DIRS) {
      const t = tile(x + dx, z + dz), wet = t === '~';
      if (t === 'W' || !(canStand(t, gateOpen) || (wet && water))) continue;
      const j = (z + dz) * W + x + dx, nd = c + (wet ? 2 : 1);
      if (nd < dist[j]) { dist[j] = nd; prev[j] = i; (buckets[nd] ||= []).push(j); }
    }
  }
  return null;
}

// Where an ofuda can be pasted: [cell x, cell z]. It hangs on that cell's first solid wall.
export const OFUDA_CELLS = [
  [8, 5], [16, 5], [5, 10], [6, 12], [4, 18], [5, 16], [4, 22], [13, 22],
  [19, 16], [19, 10], [21, 9], [2, 20], [5, 3], [15, 12], [19, 20], [2, 27], [13, 27], [8, 10], [16, 18],
];
export function ofudaPose(i) {
  const [cx, cz] = OFUDA_CELLS[i], c = centre(cx, cz);
  const [dx, dz] = [[0, -1], [-1, 0], [1, 0], [0, 1]].find(([a, b]) => tile(cx + a, cz + b) === '#');
  return { x: c.x + dx * .86, z: c.z + dz * .86, y: floorY(c.x, c.z) + 1.35, ry: Math.atan2(-dx, -dz) };
}

/** Where a person can fold themselves away: wardrobes indoors, great sake tubs in the alleys. */
export const HIDES = chooseHides({ cells: walkCells, centre,
  ok: (cx, cz, pass) => (tile(cx, cz) === 'r') === (pass === 0) && cz > 4 && !(pass === 1 && tile(cx, cz) !== '.'), wall: (cx, cz) => tile(cx, cz) === '#', kind: (cx, cz) => tile(cx, cz) === 'r' ? 'closet' : 'tub',
  gap: 6.5, max: 15, avoid: [...[[10.4, 6.5], [36.9, 7.2], [4.45, 13], [29.5, 25], [13.6, 39.5], [40, 35.5], [4.5, 55.4], [15.5, 57.6], [27.4, 42.5], [4.4, 29], [42.5, 28.5], [19.7, 17.4], [31.7, 19], [5.7, 41], [43.6, 41.5], [15.7, 48], [35.7, 20.6], [39.4, 41.2], [20.6, 58.4], [20.5, 7.4], [27.5, 7.4], [14.5, 61.5], [35, 25.3], [33.4, 11.4], [8.6, 24.5], [13.3, 34.5], [27.4, 46.6], [9.95, 12.9], [38.05, 12.9], [29, 17.2], [7, 29.2], [31, 41.6]].map(([x, z]) => ({ x, z, d: 1.5 })), ...OFUDA_CELLS.map((_, i) => ({ ...ofudaPose(i), d: 1.6 })), ...DOORS.map(d => ({ ...d, d: 1.75 })), { ...START, d: 5 }, { ...WELL, d: 2.6 }, { x: GATE_X, z: GATE_Z, d: 6 }],
});
const SOLID = [...PILLARS, ...HIDES];
