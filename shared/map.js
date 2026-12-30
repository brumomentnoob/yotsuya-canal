// The sea of trees, as a tile map. Shared by the server, the solo simulation and the renderer,
// so collision, line of sight and what you see can never disagree. One letter is 2 m; the top row is north.
//   #  forest        .  moss path   ,  deep fern
//   H  lava rock     r  cave        d  its mouth      X  where a path leaves the map. It comes in again somewhere else
import { chooseHides } from './spots.js';
export const CELL = 2;
export const MAP = [
  '############################',
  '############XXX#############',
  '############...#############',
  '########.......,,...########',
  '######,...####....,..#######',
  '#####...########.....,######',
  '#####..##HHHHH####.....#####',
  '####,..##HrrrH#####..,..####',
  '####...,.drrrH####...#..####',
  '####..,.#HrrrH###,..##.,####',
  '#####...#HHHHH###...##..####',
  '#####,...######....###...###',
  '######.....,......####.,.###',
  '####..,..........,.##....###',
  '##X......,.........,......X#',
  '##X....##...........,#....X#',
  '##X..,.###..........##..,.X#',
  '#####..###,........,##...###',
  '#####...##..........#...####',
  '######..##...........,..####',
  '######,..#.....,....#..#####',
  '#######..,.........###.,####',
  '########.....####.......####',
  '#######..,.#######HHHHH.####',
  '######...#########HrrrH.####',
  '######.,.##,...###Hrrrd.####',
  '######...#......##HHHHH,####',
  '#######......,...#####..####',
  '#######,..#..............###',
  '########..###......,....####',
  '########,.####..........####',
  '#########......,..#....#####',
  '##########.............#####',
  '###########..,....,..#######',
  '############......##########',
  '#############...############',
  '#############...############',
  '############.,..############',
  '############....############',
  '#############XX#############',
  '#############XX#############',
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
/** Under the rock, where the roots do not reach. */
export const roofed = t => t === 'r' || t === 'd';
export const centre = (cx, cz) => ({ x: (cx + .5) * CELL, z: (cz + .5) * CELL });
const at = (cx, cz, dx = 0, dz = 0) => ({ x: (cx + .5 + dx) * CELL, z: (cz + .5 + dz) * CELL });

export const SHRINE = { x: 28, z: 30.6, r: .95, reach: 3.1 }, STONE = { x: 19.3, z: 60.4, r: .36 };
export const START = { x: 28, z: 74.6 }, EXIT = { x: 28, z: 75.4, r: 3.6 };
export const SIGN = { x: 30.6, z: 71.6, ry: -.5 };
/** Four stone foxes, and which of the four things each of them held. */
export const FOXES = [[-2.5, 1.7, .5], [2.5, 1.7, -.5], [-2.5, -1.9, 1], [2.5, -1.9, -1]].map(([x, z, ry], k) => ({ x: SHRINE.x + x, z: SHRINE.z + z, ry, r: .34, k }));
/** Where the paths leave: the place just inside, and which way you face when you come in there. The first is the way home. */
export const MOUTHS = [{ x: 28, z: 75.2, yaw: 0 }, { x: 27, z: 5.4, yaw: Math.PI }, { x: 7.2, z: 31, yaw: -Math.PI / 2 }, { x: 50.8, z: 31, yaw: Math.PI / 2 }];
export const mouthAt = (x, z) => tileAt(x, z) !== 'X' ? -1 : z > 60 ? 0 : z < 10 ? 1 : x < 20 ? 2 : 3;

/** Height of the ground. Old lava: it never lies flat for long. */
const climb = (z, z0, z1) => { const t = Math.min(1, Math.max(0, (z0 - z) / (z0 - z1))); return t * t * (3 - 2 * t); };
export const groundY = (x, z) => 1.5 * climb(z, 74, 40) + .7 * climb(z, 26, 8) + .34 * Math.sin(x * .21 + 1.3) * Math.sin(z * .17) + .14 * Math.sin(x * .53 + z * .31) * Math.sin(z * .47 - x * .11);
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
export const FLOOR = -.25; // the caves lie a little lower than the ground outside
export function floorY(x, z) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), t = tile(cx, cz), hy = cz >= 0 && cz < H && cx >= 0 && cx < W ? HY[cz * W + cx] : -1;
  if (t === 'r') return hy + FLOOR;
  if (t === 'd') { const d = DOORS.find(o => o.cx === cx && o.cz === cz), into = -((x - d.x) * d.dx + (z - d.z) * d.dz); const k = Math.min(1, Math.max(0, into / 1.6)); return groundY(x, z) * (1 - k) + (hy + FLOOR) * k; }
  return groundY(x, z);
}

export const DOORS = [], walkCells = [], brush = [], rounds = []; // rounds: where he walks when nobody has given themselves away
for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) {
  const t = tile(cx, cz); if (t === 'd') { const [dx, dz] = DIRS.find(([a, b]) => !'Hrd#'.includes(tile(cx + a, cz + b))); DOORS.push({ cx, cz, dx, dz, x: (cx + .5 + dx * .5) * CELL, z: (cz + .5 + dz * .5) * CELL }); }
  if (canStand(t) && t !== 'X') walkCells.push([cx, cz]); if (t === ',') brush.push([cx, cz]); if (canStand(t) && t !== 'X' && cz < 34) rounds.push([cx, cz]);
}

/** Where the four things may have been left: [cell x, cell z, wall side], or free-standing. */
const wall = ([cx, cz, dx, dz]) => ({ ...at(cx, cz, dx * .33, dz * .33), ry: Math.atan2(-dx, -dz) });
const HIDDEN = [
  [[10, 7, -1, 0], [12, 7, 1, 0], [12, 9, 1, 0], [10, 9, 0, 1], [11, 7, 0, -1]].map(wall), // the jewel: the west cave
  [[19, 24, -1, 0], [20, 24, 0, -1], [21, 24, 1, 0], [19, 25, 0, 1], [20, 25, 0, 1]].map(wall), // the key: the south-east cave
  [{ ...at(9, 3), ry: .6 }, { ...at(18, 3), ry: 2 }, { ...at(20, 5), ry: 4 }, { ...at(23, 9), ry: 1 }, { ...at(22, 7), ry: 2.2 }, { ...at(18, 10), ry: 1.2 }], // the scroll: the north
  [{ ...at(3, 14), ry: .6 }, { ...at(6, 18), ry: 2 }, { ...at(7, 24), ry: 4 }, { ...at(12, 26), ry: 1 }, { ...at(8, 29), ry: 2.2 }, { ...at(23, 21), ry: 1.2 }], // the rice: the south and the west
];
const FLARES = [[5, 5, -1, 0], [24, 15, 1, 0], [11, 12, 0, 1], [16, 20, 1, 0], [13, 27, -1, 0], [22, 31, 1, 0], [23, 27, 1, 0], [13, 38, -1, 0], [13, 2, 0, -1]].map(([a, b, dx, dz]) => ({ ...at(a, b, dx * .3, dz * .3), ry: a }));
/** Every place, in one list. set: 0 to 3 what the foxes held, 5 flares. */
export const SPOTS = [...HIDDEN.flatMap((l, set) => l.map(p => ({ ...p, set }))), ...FLARES.map(p => ({ ...p, set: 5 }))];
/** How you would tell somebody where that is. */
export function whereIs(x, z) { const c = Math.floor(x / CELL), d = Math.floor(z / CELL), rm = isRoom(tile(c, d)); if (rm) return c < 14 ? 'in the west cave' : 'in the ice cave'; if (Math.hypot(x - SHRINE.x, z - SHRINE.z) < 9) return 'near the shrine'; if (d < 12) return c < 13 ? 'in the north-west' : 'in the north-east'; if (d < 22) return c < 12 ? 'west of the shrine' : 'east of the shrine'; return d > 33 ? 'on the way in' : c < 13 ? 'in the south-west' : 'in the south-east'; }
/** Dead branches lying across the path. Cross them crouched, or they break, and it hears. */
export const WIRES = [[14, 18, 16, 17.6], [24, 30, 45, 46.6], [36, 40, 18, 19.6], [44, 50, 37, 38.6], [10, 14, 38, 39.6], [28, 34, 57, 58.6], [15, 18, 47.6, 49.4]].map(([x0, x1, z0, z1]) => ({ x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2 }));
export const GRAVES = [[22.4, 27.4, .5], [34.8, 25.6, .6], [23, 35.8, .45], [35.6, 36.6, .55], [30.4, 40.8, .4], [16.8, 27.6, .45], [44.6, 57.2, .5], [30.8, 56, .4], [26.4, 63.6, .55], [10.4, 12.6, .4], [39.4, 12.4, .5], [48.6, 27, .45]].filter(([x, z]) => canStand(tileAt(x, z)) && SPOTS.every(s => Math.hypot(s.x - x, s.z - z) > 1)).map(([x, z, r], i) => ({ x, z, r, k: i / 12 })); // boulders of old lava, in moss

export const HIDES = chooseHides({ cells: walkCells, centre, ok: (cx, cz, pass) => cz < 34 && tile(cx, cz) === '.' && (cx * 7 + cz * 3) % 2 === pass, wall: (cx, cz) => tile(cx, cz) === '#', kind: (cx, cz) => (cx + cz) % 3 ? 'closet' : 'tub', gap: 7, max: 13, off: .72, r: .42, avoid: [...WIRES.map(w => ({ ...w, d: 1.9 })), ...SPOTS.map(p => ({ ...p, d: 1.35 })), ...DOORS.map(d => ({ ...d, d: 1.9 })), ...GRAVES.map(g => ({ ...g, d: 1.3 })), { ...SHRINE, d: 5 }, { ...STONE, d: 1.8 }] });
/** The great red gate at the edge of the clearing, and the small ones that lead to it. [x, z, half width, height] */
export const TORII = [[28, 39.4, 1.75, 3.5], [29, 66.6, 1.35, 2.7], [29, 69, 1.35, 2.7], [29, 71.4, 1.35, 2.7]];
export const POSTS = TORII.flatMap(([x, z, w]) => [-1, 1].map(s => ({ x: x + s * w, z, r: .13 })));
const SOLID = [SHRINE, STONE, { ...SIGN, r: .2 }, ...FOXES, ...POSTS, ...GRAVES, ...HIDES];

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
