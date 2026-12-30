// Inunaki, as a tile map. Shared by the server, the solo simulation and the renderer,
// so collision, line of sight and what you see can never disagree. One letter is 2 m; the top row is north.
//   #  cedar slope   .  mud path    ,  tall brush     c  cemetery       o  burnt house      ~  pond
//   H  house wall    r  room        d  doorway        W  well           X  the road home (it does not go there yet)
//   T  tunnel        n  niche in the tunnel wall      B  concrete blocks                    g  the gap in them
import { chooseHides } from './spots.js';
export const CELL = 2;
export const MAP = [
  '############################',
  '############################',
  '#########......#############',
  '#######,.HHHH..,,###########',
  '######,..HrrH....,##########',
  '######...HrrH..HHHHH,#######',
  '#####,...HdHH..HrrrH..######',
  '#####..........HrrrH..,#####',
  '####,..cc...,..HHdHH..,#####',
  '####...cccc..........~~~####',
  '####,..cccc...,,.....~~~####',
  '####.................~~~.###',
  '###,.HHHH....ooo....HHHH.###',
  '###..HrrH....ooo....HrrH.###',
  '###..Hrrd....ooo,...drrH.###',
  '###,.HHHH.,.........HHHH,###',
  '####,....,,.....,,.......###',
  '#####,,.W..........,..######',
  '#######,,.........,,########',
  '##########,....,,###########',
  '###########......###########',
  '############....############',
  '#############TT#############',
  '#############TT#############',
  '#############TT#############',
  '############nTT#############',
  '#############TT#############',
  '#############TT#############',
  '#############TTn############',
  '#############TT#############',
  '#############TT#############',
  '############nTT#############',
  '#############TT#############',
  '#############TT#############',
  '#############TTn############',
  '#############TT#############',
  '#############TT#############',
  '############nTT#############',
  '#############TT#############',
  '#############TT#############',
  '#############TTn############',
  '#############TT#############',
  '#############gB#############',
  '##########,......,##########',
  '########,..........,########',
  '#######,............,#######',
  '#######..............#######',
  '######,..............,######',
  '######...............,######',
  '#######.............,#######',
  '########,..........,########',
  '##########,......,##########',
  '############XXXX############',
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
export const canStand = t => t !== '#' && t !== 'H' && t !== 'B';
const blocksSight = t => t === '#' || t === 'H' || t === 'B';
export const inTunnel = t => t === 'T' || t === 'n' || t === 'g' || t === 'B';
export const centre = (cx, cz) => ({ x: (cx + .5) * CELL, z: (cz + .5) * CELL });
const at = (cx, cz, dx = 0, dz = 0) => ({ x: (cx + .5 + dx) * CELL, z: (cz + .5 + dz) * CELL });

/** The bore: from the village end to the end that was walled up. Its floor is x0..x1. */
export const TUNNEL = { x0: 26, x1: 30, z0: 44, z1: 86, x: 28, h: 3.9 }, NICHES = []; for (let cz = 0; cz < H; cz++) for (const cx of [12, 15]) if (tile(cx, cz) === 'n') NICHES.push({ ...centre(cx, cz), s: cx < 14 ? -1 : 1 });
export const START = { x: 28, z: 101.4 }, CAR = { x: 28, z: 96, r: 2.9 }, PHONE = { x: 36.6, z: 91.2, r: .62, ry: -.5 };
export const LOOP_Z = 107, HOME = { x: 27, z: 89 }; // walk home too soon, and you walk out of the tunnel's mouth
export const SIGN = { x: 24.4, z: 88.2, ry: .35 }, LAW = { x: 30.9, z: 40.6, ry: -.22 }, WELL = { x: 17, z: 35, r: .95 };

/** Height of the ground. The tunnel climbs to the village, and the village climbs to the headman's. */
const climb = (z, z0, z1) => { const t = Math.min(1, Math.max(0, (z0 - z) / (z0 - z1))); return t * t * (3 - 2 * t); };
export const groundY = (x, z) => 1.1 * climb(z, 88, 42) + 1.5 * climb(z, 30, 8);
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
export const FLOOR = .3, POOL = { y: groundY(0, 22) - .02, x: 45, z: 21 }; // how high rooms stand; the surface of the flooded foundation
export function floorY(x, z) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), t = tile(cx, cz), hy = cz >= 0 && cz < H && cx >= 0 && cx < W ? HY[cz * W + cx] : -1;
  if (t === 'r') return hy + FLOOR; if (t === 'o') return hy + .06; if (t === '~') { const k = Math.min(1, Math.min(x - 42, 48 - x, z - 18, 24 - z) / .25); return groundY(x, z) - .34 * k * k * (3 - 2 * k); } // the same slope as the drawn ground
  if (t === 'd') { const d = DOORS.find(o => o.cx === cx && o.cz === cz), into = -((x - d.x) * d.dx + (z - d.z) * d.dz); return hy + FLOOR * Math.min(1, Math.max(0, into / .5)); }
  return groundY(x, z);
}

export const DOORS = [], walkCells = [], brush = [], rounds = []; // rounds: where he walks when nobody has given themselves away
for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) {
  const t = tile(cx, cz); if (t === 'd') { const [dx, dz] = DIRS.find(([a, b]) => !'Hrd#'.includes(tile(cx + a, cz + b))); DOORS.push({ cx, cz, dx, dz, x: (cx + .5 + dx * .5) * CELL, z: (cz + .5 + dz * .5) * CELL }); }
  if (canStand(t) && t !== 'W' && t !== 'X') walkCells.push([cx, cz]); if (t === ',') brush.push([cx, cz]); if (canStand(t) && t !== 'W' && cz < 27) rounds.push([cx, cz]);
}

/** What the village took out of your car, and where each thing may have been put: [cell x, cell z, wall side], or free-standing. */
const wall = ([cx, cz, dx, dz]) => ({ ...at(cx, cz, dx * .33, dz * .33), ry: Math.atan2(-dx, -dz) });
const STRIPPED = [
  [[16, 6, -1, 0], [18, 6, 1, 0], [17, 6, 0, -1], [16, 7, 0, 1], [18, 7, 0, 1]].map(wall), // the battery: the headman's house
  [[6, 13, -1, 0], [6, 13, 0, -1], [7, 14, 0, 1], [21, 13, 0, -1], [22, 13, 1, 0], [21, 14, 0, 1]].map(wall), // the petrol: whoever keeps the stove lit
  [{ ...at(8, 9), ry: .6 }, { ...at(10, 10), ry: 2 }, { ...at(7, 10), ry: 4 }, { ...at(14, 13), ry: 1 }, { x: 19.4, z: 36.2, ry: 2.2 }, { x: 40.6, z: 19.4, ry: 1.2 }], // the plugs: left out in the open, for the dead
  [[10, 4, -1, 0], [11, 4, 0, -1], [11, 5, 1, 0], [10, 4, 0, -1], [11, 4, 1, 0]].map(wall), // the key: the house at the top
];
const FLARES = [[4, 9, -1, 0], [24, 12, 1, 0], [7, 3, -1, 0], [12, 25, -1, 0], [15, 34, 1, 0], [19, 18, 1, 0], [10, 44, -1, 0], [21, 16, 1, 0], [13, 2, 0, -1]].map(([a, b, dx, dz]) => ({ ...at(a, b, dx * .3, dz * .3), ry: a }));
/** Every place, in one list. set: 0 battery, 1 petrol, 2 spark plugs, 3 key, 5 flares. */
export const SPOTS = [...STRIPPED.flatMap((l, set) => l.map(p => ({ ...p, set }))), ...FLARES.map(p => ({ ...p, set: 5 }))];
/** What people call that part of the village. */
export function whereIs(x, z) { const c = Math.floor(x / CELL), d = Math.floor(z / CELL); if (d > 42) return 'beside the car'; if (d > 21) return 'in the tunnel'; if (d < 7 && c < 14) return 'in the house at the top'; if (d < 9 && c > 13) return "in the headman's house"; if (d > 11 && d < 16 && c < 9) return 'in the house to the west'; if (d > 11 && d < 16 && c > 19) return 'in the house to the east'; if (d > 7 && d < 11 && c < 12) return 'among the graves'; if (c > 12 && c < 16 && d > 10 && d < 16) return 'in the burnt house'; if (d > 15) return 'by the well'; return 'by the pond'; }
/** Strings hung with tin cans, across every way in: [from x, to x, z]. Go under them crouched, or he hears. */
export const WIRES = [[22, 34, 39.4], [26, 30, 11], [6, 10, 26.6], [48, 50, 26.6], [33, 40, 19.2], [18, 26, 31.2]].map(([x0, x1, z]) => ({ x0, x1, z, x: (x0 + x1) / 2 }));
export const GRAVES = []; for (const [cx, cz] of walkCells) if (tile(cx, cz) === 'c') for (const [a, b] of [[-.27, -.25], [.27, .27]]) { const k = Math.sin(cx * 91.7 + cz * 47.3 + a * 9) * 43758.5, r = k - Math.floor(k); if (r < .72) { const p = at(cx, cz, a, b); if (SPOTS.every(s => Math.hypot(s.x - p.x, s.z - p.z) > 1)) GRAVES.push({ ...p, r: .3, k: r / .72 }); } }

export const HIDES = chooseHides({ cells: walkCells, centre, ok: (cx, cz, pass) => cz < 21 && (pass === 0 ? tile(cx, cz) === 'r' : tile(cx, cz) === '.'), wall: (cx, cz) => tile(cx, cz) === 'H', kind: (cx, cz) => tile(cx, cz) === 'r' ? 'closet' : 'tub', gap: 5, max: 9, avoid: [...WIRES.flatMap(w => [0, .25, .5, .75, 1].map(k => ({ x: w.x0 + (w.x1 - w.x0) * k, z: w.z, d: 1.3 }))), ...SPOTS.map(p => ({ ...p, d: 1.25 })), ...DOORS.map(d => ({ ...d, d: 1.75 }))] });
const PILLARS = [-1.5, -.5, .5, 1.5].map(d => ({ x: CAR.x, z: CAR.z + d, r: .92 })).concat([PHONE, { ...SIGN, r: .25 }, { ...LAW, r: .25 }]); export { PILLARS };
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
