// Sakase, the village where the pilgrim road goes round, as a tile map. Shared by the server, the solo simulation and the renderer,
// so collision, line of sight and what you see can never disagree. One letter is 2 m; the top row is north.
//   #  cedar slope   .  mud path   ,  tall brush   c  the pilgrims' graves   ~  river shallows
//   H  temple wall   r  inside     d  doorway      X  the way on (it comes round again)
import { chooseHides } from './spots.js';
export const CELL = 2;
export const MAP = [
  '############################',
  '#############XX#############',
  '#############..#############',
  '#######,....,..,....,#######',
  '######.HHHH......HHHH.######',
  '######.HrrH..,,..HrrH.######',
  '######.HrrH......HrrH.######',
  '#####,.HHdH......HdHH.,#####',
  '#####..................#####',
  '#####,..................####',
  '######...cc......cc....,####',
  '####,...cccc....cccc...,####',
  '####....cccc....cccc....####',
  '#X...,................,..X##',
  '#X.......................X##',
  '####,..................,####',
  '####......,........,....####',
  '####,.......,.....,....,####',
  '#####......,......,....#####',
  '####.,HHHH........HHHH,.####',
  '####..HrrH..,..,..HrrH..####',
  '####..HrrH........HrrH..####',
  '####..HHdH........HdHH..####',
  '####,...........,......,####',
  '#####...,..........,...#####',
  '######,....,....,....,######',
  '########............########',
  '##########..,..,..##########',
  '############....############',
  '############,..,############',
  '############....############',
  '###########,....,###########',
  '##########........##########',
  '########,..........,########',
  '#######~~~~~~~~~~~~~~#######',
  '#######~~~~~~~~~~~~~~#######',
  '#######XXXXXXXXXXXXXX#######',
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
/** Under a temple roof, where they do not come. */
export const roofed = t => t === 'r' || t === 'd';
export const centre = (cx, cz) => ({ x: (cx + .5) * CELL, z: (cz + .5) * CELL });
const at = (cx, cz, dx = 0, dz = 0) => ({ x: (cx + .5 + dx) * CELL, z: (cz + .5 + dz) * CELL });

/** The fire altar where she sits, the bell beside it, and the wayside god by the river road. */
export const SHRINE = { x: 28, z: 17.4, r: .8, reach: 3.2 }, MOTHER = { x: 28, z: 19.3, r: .42 }, BELL = { x: 30.5, z: 17.2, r: .22 }, STONE = { x: 24.9, z: 62.4, r: .36 };
export const START = { x: 28, z: 65.4 }, EXIT = { x: 28, z: 68.4, r: 4.4 };
export const SIGN = { x: 31.4, z: 64.8, ry: -.45 };
/** The four halls, in the order you should walk them. A stone Kannon stands in each, and somebody has turned it to the wall. */
export const TEMPLES = [[8, 20], [20, 20], [19, 5], [9, 5]].map(([cx, cz], k) => ({ x: cx * CELL, z: cz * CELL + .72, ry: 0, r: .4, reach: 2.3, k }));
/** Where the paths leave: the place just inside, and which way you face when you come in there. The first is the river. */
export const MOUTHS = [{ x: 28, z: 66.4, yaw: 0 }, { x: 28, z: 5.4, yaw: Math.PI }, { x: 5.4, z: 28, yaw: -Math.PI / 2 }, { x: 48.6, z: 28, yaw: Math.PI / 2 }];
export const mouthAt = (x, z) => tileAt(x, z) !== 'X' ? -1 : z > 60 ? 0 : z < 10 ? 1 : x < 20 ? 2 : 3;

/** Height of the ground. The village climbs away from the river. */
const climb = (z, z0, z1) => { const t = Math.min(1, Math.max(0, (z0 - z) / (z0 - z1))); return t * t * (3 - 2 * t); };
export const groundY = (x, z) => 1.15 * climb(z, 66, 46) + .75 * climb(z, 30, 14) + .14 * Math.sin(x * .21 + 1.3) * Math.sin(z * .17) * climb(z, 68, 60) + .05 * Math.sin(x * .53 + z * .31) * Math.sin(z * .47 - x * .11) * climb(z, 68, 62);
/** How far down the river bed is under the bank here. */
export const bed = (x, z) => { const t = tileAt(x, z); return t === '~' || t === 'X' && z > 60 ? .5 * Math.min(1, Math.max(0, (z - 67.9) / 4.2)) ** .8 * Math.min(1, Math.max(0, Math.min(x - 14, 42 - x) / .8)) : 0; }, RIVER = -.09;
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
export const FLOOR = .3; // floors are raised
export function floorY(x, z) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), t = tile(cx, cz), hy = cz >= 0 && cz < H && cx >= 0 && cx < W ? HY[cz * W + cx] : -1;
  if (t === 'r') return hy + FLOOR;
  if (t === 'd') { const d = DOORS.find(o => o.cx === cx && o.cz === cz), into = -((x - d.x) * d.dx + (z - d.z) * d.dz); const k = Math.min(1, Math.max(0, into / 1.6)); return groundY(x, z) * (1 - k) + (hy + FLOOR) * k; }
  return groundY(x, z) - bed(x, z);
}

export const DOORS = [], walkCells = [], brush = [], rounds = []; // rounds: where he walks when nobody has given themselves away
for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) {
  const t = tile(cx, cz); if (t === 'd') { const [dx, dz] = DIRS.find(([a, b]) => !'Hrd#'.includes(tile(cx + a, cz + b))); DOORS.push({ cx, cz, dx, dz, x: (cx + .5 + dx * .5) * CELL, z: (cz + .5 + dz * .5) * CELL }); }
  if (canStand(t) && t !== 'X') walkCells.push([cx, cz]); if (t === ',') brush.push([cx, cz]); if (canStand(t) && t !== 'X' && cz < 33) rounds.push([cx, cz]);
}

/** Where the four things may have been left: [cell x, cell z, wall side], or free-standing. */
const wall = ([cx, cz, dx, dz]) => ({ ...at(cx, cz, dx * .33, dz * .33), ry: Math.atan2(-dx, -dz) });
const free = l => l.map(([a, b, ry], i) => ({ ...at(a, b), ry: ry ?? i * 1.7 }));
const HIDDEN = [
  [...free([[7, 9], [12, 3], [15, 8], [21, 12], [11, 4]]), ...[[18, 5, 1, 0], [19, 6, 1, 0]].map(wall)], // the first slip: up in the north
  [...free([[5, 14], [9, 16], [5, 18], [12, 15], [7, 24]]), ...[[7, 20, -1, 0], [8, 21, -1, 0]].map(wall)], // the second: the west
  [...free([[10, 25], [17, 25], [5, 22], [23, 21], [14, 24]]), ...[[7, 21, -1, 0], [20, 21, 1, 0]].map(wall)], // the third: the south
  [...free([[22, 14], [18, 16], [22, 18], [15, 17], [21, 24]]), ...[[20, 20, 1, 0], [19, 21, 1, 0]].map(wall)], // the fourth: the east
];
const FLARES = [[5, 8, -1, 0], [21, 8, 1, 0], [6, 13, -1, 0], [23, 15, 1, 0], [11, 26, 0, 1], [18, 26, 0, 1], [12, 30, -1, 0], [5, 20, -1, 0], [16, 4, 0, -1]].map(([a, b, dx, dz]) => ({ ...at(a, b, dx * .3, dz * .3), ry: a }));
/** Every place, in one list. set: 0 to 3 the four slips, 5 flares. */
export const SPOTS = [...HIDDEN.flatMap((l, set) => l.map(p => ({ ...p, set }))), ...FLARES.map(p => ({ ...p, set: 5 }))];
/** How you would tell somebody where that is. */
export function whereIs(x, z) { const c = Math.floor(x / CELL), d = Math.floor(z / CELL); if (isRoom(tile(c, d))) return d < 14 ? 'in the north-east hall' : c < 14 ? 'in the south-west hall' : 'in the south-east hall'; if (d < 10) return c < 14 ? 'in the north-west' : 'in the north-east'; if (d < 18) return c < 14 ? 'to the west' : 'to the east'; return d > 26 ? 'on the river road' : c < 14 ? 'in the south-west' : 'in the south-east'; }
/** Dead branches lying across the path. Cross them crouched, or they break, and it hears. */
export const WIRES = [[22, 34, 47, 48.6], [10, 13.6, 34, 35.6], [44, 47.6, 34, 35.6], [16, 21, 24, 25.6], [34, 39, 25.6, 27.2], [24, 32, 57, 58.6], [21, 24.6, 13, 15]].map(([x0, x1, z0, z1]) => ({ x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2 }));
/** People who set out round the island and got this far. */
export const GRAVES = (() => { const out = []; for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if (tile(cx, cz) === 'c') { const n = cx * 7 + cz * 13; for (const [i, dx, dz] of [[0, -.25, -.2], [1, .27, .22]]) if ((n + i * 3) % 4) out.push({ ...at(cx, cz, dx + ((n * 31 + i) % 7 - 3) * .012, dz), r: .25, k: ((n * 17 + i * 41) % 53) / 53 }); } return out; })();

export const HIDES = chooseHides({ cells: walkCells, centre, ok: (cx, cz, pass) => cz < 32 && tile(cx, cz) === '.' && (cx * 7 + cz * 3) % 2 === pass, wall: (cx, cz) => tile(cx, cz) === '#' || tile(cx, cz) === 'H', kind: (cx, cz) => (cx + cz) % 3 ? 'closet' : 'tub', gap: 7, max: 13, off: .72, r: .42, avoid: [...WIRES.map(w => ({ ...w, d: 1.9 })), ...SPOTS.map(p => ({ ...p, d: 1.35 })), ...DOORS.map(d => ({ ...d, d: 2.4 })), ...GRAVES.map(g => ({ ...g, d: 1.1 })), { ...SHRINE, d: 5 }, { ...STONE, d: 1.8 }] });
/** The temple gate across the road up from the river. [x, z, half width, height] */
export const TORII = [[28, 58.6, 2.05, 3.4]];
export const POSTS = TORII.flatMap(([x, z, w]) => [-1, 1].map(s => ({ x: x + s * w, z, r: .2 })));
const SOLID = [SHRINE, MOTHER, BELL, STONE, { ...SIGN, r: .2 }, ...TEMPLES, ...POSTS, ...GRAVES, ...HIDES];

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
    const x = i % W, z = Math.floor(i / W); for (const [dx, dz] of DIRS) { const j = (z + dz) * W + x + dx, t = tile(x + dx, z + dz); if (canStand(t) && t !== 'X' && prev[j] < 0) { prev[j] = i; q.push(j); } }
  }
  return null;
}
