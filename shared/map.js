// The castle yard above Himeji, as a tile map. Shared by the server, the solo simulation and the renderer,
// so collision, line of sight and what you see can never disagree. One letter is 2 m; the top row is north.
//   #  castle wall   .  gravel      ,  tall bamboo grass   c  stone garden   ~  pond
//   H  house wall    r  room        d  doorway             W  the well       G  under the gate   X  the way down (it does not go there yet)
import { chooseHides } from './spots.js';
export const CELL = 2;
export const MAP = [
  '############################',
  '############################',
  '####,..HHHHHHHHHHHHHH..,####',
  '####...HrrrrrHHrrrrrH...####',
  '####...HrrrrrrrrrrrrH...####',
  '####,..HrrrrrHHrrrrrH..,####',
  '####...HHdHHHHHHHHdHH...####',
  '###......................###',
  '###.,......,....,......,.###',
  '###HHHHH..............HHHHH#',
  '###HrrrH....cccccc....HrrrH#',
  '###Hrrrd....cccccc....drrrH#',
  '###HrrrH....cccccc....HrrrH#',
  '###HHHHH..............HHHHH#',
  '###.,....................,.#',
  '###.,......,....,.......,..#',
  '####....,..........,......##',
  '####~~~~..............,...##',
  '####~~~~................####',
  '####~~~~.....WW.....,...####',
  '####....................####',
  '###HHHHHH............HHHHHH#',
  '###HrrrrH....,..,....HrrrrH#',
  '###Hrrrrd............drrrrH#',
  '###HrrrrH............HrrrrH#',
  '###HHHHHH............HHHHHH#',
  '###,.,................,...,#',
  '####....,..........,.....###',
  '#######.,..........,.#######',
  '##########.,....,.##########',
  '###########......###########',
  '############GGGG############',
  '############GGGG############',
  '############XXXX############',
  '############XXXX############',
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
export const inTunnel = t => t === 'G';
/** Under a roof of some kind: the only places she cannot see from the well. */
export const roofed = t => t === 'r' || t === 'd' || t === 'G';
export const centre = (cx, cz) => ({ x: (cx + .5) * CELL, z: (cz + .5) * CELL });
const at = (cx, cz, dx = 0, dz = 0) => ({ x: (cx + .5 + dx) * CELL, z: (cz + .5 + dz) * CELL });

export const WELL = { x: 28, z: 39, r: 1.12, reach: 2.9 }, PLUM = { x: 37.2, z: 42.6, r: .3 };
export const START = { x: 28, z: 63.4 }, LOOP_Z = 67.4, HOME = { x: 28, z: 60.6 }; // walk out too soon, and you walk in again
export const SIGN = { x: 23.2, z: 59.4, ry: .5 };

/** Height of the ground. The yard climbs a little toward the keep. */
const climb = (z, z0, z1) => { const t = Math.min(1, Math.max(0, (z0 - z) / (z0 - z1))); return t * t * (3 - 2 * t); };
export const groundY = (x, z) => .9 * climb(z, 60, 44) + .9 * climb(z, 30, 14);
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
export const FLOOR = .3, POOL = { y: groundY(0, 37) - .02, x: 12, z: 37 }; // how high rooms stand; the surface of the pond
export function floorY(x, z) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), t = tile(cx, cz), hy = cz >= 0 && cz < H && cx >= 0 && cx < W ? HY[cz * W + cx] : -1;
  if (t === 'r') return hy + FLOOR; if (t === '~') { const k = Math.min(1, Math.min(x - 8, 16 - x, z - 34, 40 - z) / .25); return groundY(x, z) - .34 * k * k * (3 - 2 * k); } // the same slope as the drawn ground
  if (t === 'd') { const d = DOORS.find(o => o.cx === cx && o.cz === cz), into = -((x - d.x) * d.dx + (z - d.z) * d.dz); return hy + FLOOR * Math.min(1, Math.max(0, into / .5)); }
  return groundY(x, z);
}

export const DOORS = [], walkCells = [], brush = [], rounds = []; // rounds: where he walks when nobody has given themselves away
for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) {
  const t = tile(cx, cz); if (t === 'd') { const [dx, dz] = DIRS.find(([a, b]) => !'Hrd#'.includes(tile(cx + a, cz + b))); DOORS.push({ cx, cz, dx, dz, x: (cx + .5 + dx * .5) * CELL, z: (cz + .5 + dz * .5) * CELL }); }
  if (canStand(t) && t !== 'W' && t !== 'X') walkCells.push([cx, cz]); if (t === ',') brush.push([cx, cz]); if (canStand(t) && t !== 'W' && cz < 30) rounds.push([cx, cz]);
}

/** Where the four pieces of the tenth plate may have been hidden: [cell x, cell z, wall side], or free-standing. */
const wall = ([cx, cz, dx, dz]) => ({ ...at(cx, cz, dx * .33, dz * .33), ry: Math.atan2(-dx, -dz) });
const HIDDEN = [
  [[8, 3, -1, 0], [10, 3, 0, -1], [12, 5, 1, 0], [15, 3, 0, -1], [19, 4, 1, 0], [16, 5, 0, 1], [8, 5, 0, 1]].map(wall), // the great hall
  [[4, 10, -1, 0], [5, 12, 0, 1], [4, 12, -1, 0], [25, 10, 1, 0], [23, 10, 0, -1], [25, 12, 1, 0]].map(wall), // the armoury, or the store where the plates were kept
  [{ ...at(14, 11), ry: .6 }, { ...at(8, 17), ry: 2 }, { ...at(5, 20), ry: 4 }, { ...at(22, 3), ry: 1 }, { ...at(5, 4), ry: 2.2 }, { ...at(23, 18), ry: 1.2 }, { ...at(9, 27), ry: 5 }], // thrown away in the open
  [[5, 22, 0, -1], [4, 24, 0, 1], [7, 24, 0, 1], [25, 22, 1, 0], [22, 24, 0, 1], [24, 24, 0, 1]].map(wall), // the kitchen, or the room where the maids slept
];
const FLARES = [[4, 7, -1, 0], [23, 7, 1, 0], [9, 13, -1, 0], [18, 9, 0, -1], [21, 16, 1, 0], [10, 21, -1, 0], [18, 27, 1, 0], [12, 29, -1, 0], [3, 14, -1, 0]].map(([a, b, dx, dz]) => ({ ...at(a, b, dx * .3, dz * .3), ry: a }));
/** Every place, in one list. set: 0 to 3 the pieces, 5 flares. */
export const SPOTS = [...HIDDEN.flatMap((l, set) => l.map(p => ({ ...p, set }))), ...FLARES.map(p => ({ ...p, set: 5 }))];
/** What people call that part of the castle. */
export function whereIs(x, z) { const c = Math.floor(x / CELL), d = Math.floor(z / CELL), t = tile(c, d), rm = isRoom(t); if (rm && d < 7) return 'in the great hall'; if (rm && d < 14) return c < 14 ? 'in the armoury' : 'in the store where the plates were kept'; if (rm) return c < 14 ? 'in the kitchen' : "in the maids' room"; if (d < 7) return c < 14 ? 'west of the great hall' : 'east of the great hall'; if (t === 'c') return 'in the stone garden'; if (c < 10 && d > 15 && d < 21) return 'by the pond'; if (d > 27) return 'near the gate'; if (Math.hypot(x - WELL.x, z - WELL.z) < 5) return 'beside the well'; return d < 16 ? 'in the upper yard' : 'in the lower yard'; }
/** Nightingale floors: boards that sing when they are walked on. Cross them crouched, or he hears. */
export const WIRES = [[18, 20, 10, 12], [36, 38, 10, 12], [26, 30, 8, 10], [12, 14, 22, 24], [44, 46, 22, 24], [14, 16, 46, 48], [42, 44, 46, 48]].map(([x0, x1, z0, z1]) => ({ x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2 }));
export const GRAVES = [[25.2, 21.4, .55], [28.9, 22.3, .8], [33.4, 21.2, .45], [26.6, 24.6, .4], [31.8, 24.8, .6], [34.6, 24.1, .35], [24.7, 23.4, .3]].filter(([x, z]) => SPOTS.every(s => Math.hypot(s.x - x, s.z - z) > 1)).map(([x, z, r], i) => ({ x, z, r, k: i / 7 })); // rocks in raked gravel

export const HIDES = chooseHides({ cells: walkCells, centre, ok: (cx, cz, pass) => cz < 30 && (pass === 0 ? tile(cx, cz) === 'r' : tile(cx, cz) === '.'), wall: (cx, cz) => tile(cx, cz) === 'H', kind: (cx, cz) => tile(cx, cz) === 'r' ? 'closet' : 'tub', gap: 5, max: 11, avoid: [...WIRES.map(w => ({ ...w, d: 1.9 })), ...SPOTS.map(p => ({ ...p, d: 1.25 })), ...DOORS.map(d => ({ ...d, d: 1.75 }))] });
export const POSTS = [-1, 1].flatMap(a => [-1, 1].map(b => ({ x: WELL.x + a * 1.9, z: WELL.z + b * 1.7, r: .1 })));
/** The posts of the gate. */
export const GATE = [24.35, 31.65].flatMap(x => [62.2, 65.8].map(z => ({ x, z, r: .24 })));
const SOLID = [WELL, PLUM, { ...SIGN, r: .25 }, ...POSTS, ...GATE, ...GRAVES, ...HIDES];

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
