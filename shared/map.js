// The neighbourhood as a tile map. Shared by the server, solo play and the renderer.
//   #  house lot   .  street   p  park   r  room   d  sliding door
//   R  railway     =  level crossing     X  road that runs off into the fog
//   f  shop floor          (chapter three)      chapter four: see home.js
//   s  stair       u  underpass  h  hallway  1 2 3  fire doors   D  the clinic's front door       (chapter two)
import { chooseHides } from './spots.js';
import { CLINIC } from './clinic.js';
import { STORE } from './store.js';
import { HOME } from './home.js';
import { WARD } from './ward.js';
export const CELL = 2;
const TOWN = [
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
/** Everything below belongs to whichever chapter is in use. A server can run rooms in different chapters, so each Sim calls useChapter before it does anything. */
export let chapter = 0, MAP, W, H, COINS_NEEDED, START, PHONE, TAXI, DOORS, walkCells, POLES, SPOTS, MACHINES, HIDES, BREAKERS, FIRE, EXIT, EXAM, DOLLS = [], ISLES = [], MIRRORS = [], DESK = null;
let COLLIDERS, CAR;
export const RAIL_Z0 = 30, RAIL_Z1 = 34;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const tile = (cx, cz) => (cz < 0 || cz >= H || cx < 0 || cx >= W) ? '#' : MAP[cz][cx];
export const tileAt = (x, z) => tile(Math.floor(x / CELL), Math.floor(z / CELL));
export const isRoom = t => t === 'r' || t === 'd' || t === 'D' || t === 'u' || t === 'h' || t === 'f' || (t === 's' && chapter === 3) || t === '1' || t === '2' || t === '3';
export const isMass = t => t === '#' || (chapter === 1 && isRoom(t));
/** env: {train, taxi, shut, exit, lock} says what is in the way right now; shut is a bit for each closed fire door */
const shut = (t, env) => t >= '1' && t <= '3' && !!((env?.shut || 0) >> (t - 1) & 1);
export const canStand = (t, env) => t === '.' || t === 'p' || t === 'r' || t === 'd' || t === 'D' || (t === '=' && !env?.train) || t === 's' || t === 'u' || t === 'h' || t === 'f' || (t >= '1' && t <= '3' && !shut(t, env)) || (t === 'X' && chapter > 1 && !!env?.exit);
const blocksSight = (t, env) => t === '#' || (t === 'D' && !!env?.lock) || shut(t, env) || (t === 'X' && chapter > 1 && !env?.exit) || ((t === 'R' || t === '=') && env?.train);
export const centre = (cx, cz) => ({ x: (cx + .5) * CELL, z: (cz + .5) * CELL });

/** Trains keep their own time: bells, then seven seconds of steel, every 80 seconds. */
export const TRAIN = { period: 80, warn: 8, pass: 7, offset: 48 };
export function trainAt(t) {
  if (chapter > 1) return { warn: false, pass: false, k: 9, dir: 1 };
  const k = (t + TRAIN.offset) % TRAIN.period;
  return { warn: k < TRAIN.warn + TRAIN.pass, pass: k >= TRAIN.warn && k < TRAIN.warn + TRAIN.pass, k: (k - TRAIN.warn) / TRAIN.pass, dir: Math.floor((t + TRAIN.offset) / TRAIN.period) % 2 ? 1 : -1 };
}

const walls = (cx, cz) => DIRS.filter(([a, b]) => tile(cx + a, cz + b) === '#');
const far = (list, p, d) => list.every(q => Math.hypot(q.x - p.x, q.z - p.z) >= d);
/** Places something could have been left: dead ends and corners first. */
function chooseSpots(taken, max, ok, clear, gap = 5.2, out = []) {
  for (const min of [3, 2, 1]) for (const [cx, cz] of walkCells) {
    const t = tile(cx, cz), w = walls(cx, cz); if (w.length < min || t === 'd' || t === '=' || !ok(t, cx, cz) || out.length > max) continue;
    const c = centre(cx, cz), [dx, dz] = w[w.length - 1], p = { x: c.x + dx * .66, z: c.z + dz * .66, ry: Math.atan2(-dx, -dz), r: .24 };
    if (far(out, p, gap) && far(taken, p, 1.5) && clear(cx, cz) && far(DOORS, p, 1.6)) out.push(p);
  } return out;
}
const machine = ([cx, cz, dx, dz]) => ({ x: (cx + .5 + dx * .33) * CELL, z: (cz + .5 + dz * .33) * CELL, dx, dz, r: .46 }); // [cell x, cell z, wall side]
const town = {
  MAP: TOWN, COINS_NEEDED: 5, START: { x: 24, z: 60.6 }, PHONE: { x: 25, z: 7.35, r: .62 }, TAXI: { x: 24.5, z: 4.9 }, BREAKERS: [], FIRE: [], EXIT: null, EXAM: null,
  fill(c) {
    const MCELL = new Set(['5,3', '17,14', '6,17', '18,17', '11,30', '14,3']), P = c.POLES = []; // utility poles stand against walls, evenly spaced; every one carries a street lamp
    for (const [cx, cz] of walkCells) {
      if (tile(cx, cz) !== '.' || cz > 28 || MCELL.has(cx + ',' + cz)) continue; const w = walls(cx, cz), q = centre(cx, cz); if (!w.length || w.length > 2) continue;
      const [dx, dz] = w[0], p = { x: q.x + dx * .8, z: q.z + dz * .8, dx, dz, r: .17 };
      if (far(P, p, 9.5) && far(DOORS, p, 2.6) && far([PHONE], p, 3) && Math.abs(p.z - 32) > 3) { p.lit = (cx * 7 + cz * 5) % 6 !== 0; P.push(p); }
    }
    c.SPOTS = chooseSpots(P, 25, (t, cx, cz) => cz >= 4 && cz <= 28, (cx, cz) => !MCELL.has(cx + ',' + cz)); c.MACHINES = [[5, 3, 0, 1], [17, 14, 0, -1], [6, 17, 0, 1], [18, 17, 0, 1], [11, 30, 0, 1]].map(machine);
    c.HIDES = chooseHides({ cells: walkCells, centre, ok: (cx, cz, pass) => (tile(cx, cz) === 'r') === (pass === 0) && cz > 3 && cz < 30 && !(pass === 1 && tile(cx, cz) !== '.'), wall: (cx, cz) => tile(cx, cz) === '#', kind: (cx, cz) => tile(cx, cz) === 'r' ? 'closet' : 'locker', gap: 6.5, max: 15,
      avoid: [...P.map(p => ({ ...p, d: 1.3 })), ...c.SPOTS.map(p => ({ ...p, d: 1.5 })), ...c.MACHINES.map(p => ({ ...p, d: 1.8 })), ...DOORS.map(d => ({ ...d, d: 1.75 })), ...[[6.45, 24.8], [44.6, 28.45], [28.6, 34.6], [18.6, 58.4], [9.5, 45.1], [29, 7.6]].map(([x, z]) => ({ x, z, d: 1.9 })), ...[[8, 9], [15, 9], [2, 14], [21, 17], [8, 22], [19, 23], [9, 29]].map(([a, b]) => ({ ...centre(a, b), d: 1.5 })), { ...PHONE, d: 4 }, { ...START, d: 5 }] });
    { const q = [[6.45, 24.8], [44.6, 28.45], [28.6, 34.6], [18.6, 58.4], [9.5, 45.1], [29, 7.6]].map(([x, z]) => ({ x, z })), no = [...c.HIDES, ...c.MACHINES, ...q]; chooseSpots(P, 47, (t, cx, cz) => cz >= 4 && cz <= 28, (cx, cz) => !MCELL.has(cx + ',' + cz) && far(no, centre(cx, cz), 1.95) && far([PHONE], centre(cx, cz), 4), 3.4, c.SPOTS); } // more crates, once everything else has its place
    c.COLLIDERS = [...P, ...c.SPOTS, ...c.MACHINES, ...c.HIDES, PHONE];
  },
};
const clinic = { ...CLINIC,
  fill(c) {
    c.BREAKERS = CLINIC.BREAKERS.map(([cx, cz, dx, dz]) => ({ x: (cx + .5 + dx * .44) * CELL, z: (cz + .5 + dz * .44) * CELL, dx, dz })); c.FIRE = []; for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) { const t = tile(cx, cz); if (t >= '1' && t <= '3') c.FIRE[t - 1] = { ...centre(cx, cz), cx, cz, dx: canStand(tile(cx + 1, cz)) ? 1 : 0, dz: canStand(tile(cx, cz + 1)) ? 1 : 0 }; }
    c.TUBES = CLINIC.TUBES.map(([cx, cz, along]) => ({ ...centre(cx, cz), along })); c.POLES = c.TUBES.map(p => ({ ...p, dx: 0, dz: 0, lit: true })); c.MACHINES = CLINIC.MACHINES.map(machine); const solid = [...c.MACHINES, ...c.BREAKERS, ...c.FIRE, { ...EXAM, d: 2 }];
    c.SPOTS = chooseSpots(solid, 20, (t, cx, cz) => cz > 2 && cz < 28 && 'ruh.'.includes(t), (cx, cz) => far([EXAM], centre(cx, cz), 1.9) && far(c.MACHINES, centre(cx, cz), 1.6));
    c.HIDES = chooseHides({ cells: walkCells, centre, ok: (cx, cz, pass) => (tile(cx, cz) === 'r') === (pass === 0) && !(pass === 1 && !'hu'.includes(tile(cx, cz))) && cz > 3, wall: (cx, cz) => tile(cx, cz) === '#', kind: () => 'locker', gap: 6, max: 15,
      avoid: [...c.SPOTS.map(p => ({ ...p, d: 1.5 })), ...solid.map(p => ({ ...p, d: p.d || 1.6 })), ...DOORS.map(d => ({ ...d, d: 1.75 })), { x: EXIT.x, z: EXIT.z, d: 3 }, { ...START, d: 5 }] });
    for (const [on, max, gap] of [['r', 44, 2.1], ['uh', 50, 4]]) chooseSpots(solid, max, (t, cx, cz) => cz > 2 && cz < 28 && on.includes(t), (cx, cz) => far([EXAM], centre(cx, cz), 1.9) && far([...c.MACHINES, ...c.HIDES], centre(cx, cz), 1.75), gap, c.SPOTS); // more stands, once the lockers have their places
    c.COLLIDERS = [...c.SPOTS, ...c.MACHINES, ...c.HIDES, EXAM];
  },
};
const mall = { ...STORE,
  fill(c) {
    c.DOLLS = STORE.DOLLS.map(([x, z, k], i) => ({ x, z, k, r: .3, yaw: (i * 2.4) % 6.283 })); c.DESK = STORE.DESK; c.ISLES = STORE.ISLES.map(([x, z]) => ({ x, z, r: .58, d: 2 })); c.TUBES = STORE.TUBES.map(([cx, cz, along]) => ({ ...centre(cx, cz), along })); c.POLES = c.TUBES.map(p => ({ ...p, dx: 0, dz: 0, lit: true })); c.MACHINES = [[5, 28, 0, -1], [18, 28, 0, -1]].map(machine); const solid = [...c.DOLLS, ...c.ISLES, ...c.MACHINES, c.DESK, { ...EXIT, d: 4 }];
    c.SPOTS = chooseSpots(solid, 24, (t, cx, cz) => cz > 2 && cz < 26 && 'rf'.includes(t), (cx, cz) => far([c.DESK, EXIT], centre(cx, cz), 3));
    c.HIDES = chooseHides({ cells: walkCells, centre, ok: (cx, cz, pass) => (tile(cx, cz) === 'r') === (pass === 0) && !(pass === 1 && tile(cx, cz) !== 'f') && cz > 3 && cz < 26, wall: (cx, cz) => tile(cx, cz) === '#', kind: (cx, cz) => tile(cx, cz) === 'r' ? 'closet' : 'locker', gap: 6, max: 14,
      avoid: [...c.SPOTS.map(p => ({ ...p, d: 1.5 })), ...solid.map(p => ({ ...p, d: p.d || 1.7 })), ...DOORS.map(d => ({ ...d, d: 1.75 })), { x: 20, z: 28, d: 3 }, { x: 28, z: 28, d: 3 }, { x: 20, z: 33, d: 3 }, { x: 28, z: 33, d: 3 }, { x: 24, z: 51, d: 3 }] });
    for (const [on, max, gap] of [['r', 40, 2.4], ['f', 52, 4]]) chooseSpots(solid, max, (t, cx, cz) => cz > 2 && cz < 26 && on.includes(t), (cx, cz) => far([c.DESK, EXIT], centre(cx, cz), 3) && far([...c.HIDES, ...c.MACHINES], centre(cx, cz), 1.75), gap, c.SPOTS);
    c.COLLIDERS = [...c.SPOTS, ...c.MACHINES, ...c.HIDES, ...c.DOLLS, ...c.ISLES, c.DESK];
  },
};
const house = { ...HOME,
  fill(c) {
    c.MIRRORS = HOME.MIRRORS.map(([cx, cz, dx, dz]) => ({ x: (cx + .5 + dx * .5) * CELL, z: (cz + .5 + dz * .5) * CELL, dx, dz })); c.ISLES = HOME.ISLES.map(([x, z]) => ({ x, z, r: .56, d: 2 })); c.TUBES = HOME.LAMPS.map(([cx, cz]) => ({ ...centre(cx, cz) })); c.POLES = []; c.MACHINES = []; const glass = c.MIRRORS.map(m => ({ x: m.x - m.dx * .5, z: m.z - m.dz * .5, d: 1.7 })), solid = [c.DESK, ...c.ISLES, { ...EXIT, d: 4 }];
    c.SPOTS = chooseSpots([...solid, ...glass], 24, (t, cx, cz) => cz > 5 && cz < 23 && 'rh'.includes(t), (cx, cz) => far([c.DESK], centre(cx, cz), 2.4) && far(glass, centre(cx, cz), 1.5), 4);
    c.HIDES = chooseHides({ cells: walkCells, centre, ok: (cx, cz, pass) => (tile(cx, cz) === 'r') === (pass === 0) && !(pass === 1 && tile(cx, cz) !== 'h') && cz > 5 && cz < 23, wall: (cx, cz) => tile(cx, cz) === '#', kind: () => 'closet', gap: 6, max: 14,
      avoid: [...c.SPOTS.map(p => ({ ...p, d: 1.5 })), ...glass.map(p => ({ ...p, d: 1.9 })), { ...c.DESK, d: 2 }, ...c.ISLES.map(p => ({ ...p, d: 1.7 })), ...DOORS.map(d => ({ ...d, d: 1.75 }))] });
    chooseSpots([...solid, ...glass], 48, (t, cx, cz) => cz > 5 && cz < 23 && 'rh'.includes(t), (cx, cz) => far([c.DESK], centre(cx, cz), 2.4) && far([...c.HIDES, ...glass], centre(cx, cz), 1.6), 2.6, c.SPOTS);
    c.COLLIDERS = [...c.SPOTS, ...c.HIDES, ...c.ISLES, c.DESK];
  },
};
const hospital = { ...WARD,
  fill(c) {
    c.MIRRORS = WARD.MIRRORS.map(([cx, cz, dx, dz]) => ({ x: (cx + .5 + dx * .5) * CELL, z: (cz + .5 + dz * .5) * CELL, dx, dz })); c.ISLES = WARD.ISLES.map(([x, z]) => ({ x, z, r: .6, d: 2.2 })); c.TUBES = WARD.LAMPS.map(([cx, cz, along]) => ({ ...centre(cx, cz), along: !!along })); c.POLES = []; c.MACHINES = []; const glass = c.MIRRORS.map(m => ({ x: m.x - m.dx * .5, z: m.z - m.dz * .5, d: 1.7 })), solid = [c.DESK, ...c.ISLES, { ...EXIT, d: 4 }], in_ = cz => cz > 5 && cz < 24 && !(cz > 12 && cz < 17);
    c.SPOTS = chooseSpots([...solid, ...glass], 20, (t, cx, cz) => t === 'r' && !(cx > 7 && cx < 16 && cz > 12 && cz < 17), () => true, 4);
    c.HIDES = chooseHides({ cells: walkCells, centre, ok: (cx, cz, pass) => (tile(cx, cz) === 'r') === (pass === 0) && !(pass === 1 && tile(cx, cz) !== 'h') && !(cx > 7 && cx < 16 && cz > 12 && cz < 17) && (pass === 0 || in_(cz)), wall: (cx, cz) => tile(cx, cz) === '#', kind: () => 'locker', gap: 6, max: 14,
      avoid: [...c.SPOTS.map(p => ({ ...p, d: 1.5 })), ...glass.map(p => ({ ...p, d: 1.9 })), ...c.ISLES.map(p => ({ ...p, d: 1.7 })), ...DOORS.map(d => ({ ...d, d: 1.75 }))] });
    chooseSpots([...solid, ...glass], 48, (t, cx, cz) => 'rh'.includes(t) && !(cx > 7 && cx < 16 && cz > 12 && cz < 17) && cz > 4, (cx, cz) => far([...c.HIDES, ...glass], centre(cx, cz), 1.6), 2.6, c.SPOTS);
    c.COLLIDERS = [...c.SPOTS, ...c.HIDES, ...c.ISLES, c.DESK];
  },
};
export let TUBES;
const ready = {};
/** Make chapter n the current map. Cheap after the first time. */
export function useChapter(n) {
  n = n > 1 && n < 6 ? n | 0 : 1; if (n === chapter) return; chapter = n; let c = ready[n];
  if (!c) {
    c = ready[n] = { ...(n === 5 ? hospital : n === 4 ? house : n === 3 ? mall : n === 2 ? clinic : town) }; ({ MAP, START, PHONE, TAXI, EXIT, EXAM } = c); W = c.W = MAP[0].length; H = c.H = MAP.length; DOORS = c.DOORS = []; walkCells = c.walkCells = [];
    for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) {
      if (canStand(tile(cx, cz))) walkCells.push([cx, cz]);
      if (tile(cx, cz) === 'd' || tile(cx, cz) === 'D') { const [dx, dz] = n === 5 && tile(cx, cz) === 'D' ? [0, 1] : DIRS.find(([a, b]) => n > 1 ? canStand(tile(cx + a, cz + b)) : tile(cx + a, cz + b) === '.'), o = n > 1 ? 0 : .5; DOORS.push({ main: tile(cx, cz) === 'D', cx, cz, dx, dz, x: (cx + .5 + dx * o) * CELL, z: (cz + .5 + dz * o) * CELL }); }
    }
    c.fill(c); c.CAR = [-1.6, -.5, .6, 1.6].map(d => ({ x: TAXI.x + d, z: TAXI.z, r: .92 }));
  }
  ({ MAP, W, H, COINS_NEEDED, START, PHONE, TAXI, DOORS, walkCells, POLES, SPOTS, MACHINES, HIDES, BREAKERS, FIRE, EXIT, EXAM, COLLIDERS, CAR, TUBES = [], DOLLS = [], ISLES = [], MIRRORS = [], DESK = null } = c);
}

/** How deep the underpass lies, and the two flights of stairs that lead to it: [z at the top, z at the bottom]. */
export const DEEP = 2.4, FLIGHTS = [[58, 54], [38, 42]];
/** Chapter three goes down: the roof at nought, one floor, another floor. */
export const STOREY = 2.4; const ramp = (z, a, b) => Math.min(1, Math.max(0, (z - a) / (b - a)));
export function floorY(x, z) { const t = tileAt(x, z); if (chapter === 4) return z >= 10 && z < 48 ? .3 : 0; if (chapter === 3) return z >= 52 ? -STOREY * ramp(z, 56, 52) : z >= 32 ? -STOREY : z >= 28 ? -STOREY * (1 + ramp(z, 32, 28)) : -STOREY * 2; if (chapter === 2) { if (t === 'u') return -DEEP; if (t !== 's') return 0; const [a, b] = z > 48 ? FLIGHTS[0] : FLIGHTS[1]; return -DEEP * Math.min(1, Math.max(0, (z - a) / (b - a))); } return t === 'r' ? .12 : t === '=' ? .06 : 0; }

export function resolve(x, z, r, env) {
  for (let pass = 0; pass < 2; pass++) {
    if (env?.lock) for (const d of DOORS) if (d.main && Math.abs(x - d.x) < 1.1 && Math.abs(z - d.z) < r + .2) z = d.z + (z < d.z ? -1 : 1) * (r + .2); // the front door is a leaf, not a whole cell
    const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL), r0 = Math.floor((z - r) / CELL), r1 = Math.floor((z + r) / CELL);
    for (let cz = r0; cz <= r1; cz++) for (let cx = c0; cx <= c1; cx++) {
      if (canStand(tile(cx, cz), env)) continue;
      const x0 = cx * CELL, z0 = cz * CELL, nx = Math.max(x0, Math.min(x, x0 + CELL)), nz = Math.max(z0, Math.min(z, z0 + CELL)), dx = x - nx, dz = z - nz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d > 1e-6) { x = nx + dx / d * r; z = nz + dz / d * r; }
      else { const o = [[x - x0, -1, 0], [x0 + CELL - x, 1, 0], [z - z0, 0, -1], [z0 + CELL - z, 0, 1]].filter(([, a, b]) => canStand(tile(cx + a, cz + b), env)).sort((a, b) => a[0] - b[0])[0]; if (o) { x += o[1] * (o[0] + r); z += o[2] * (o[0] + r); } }
    }
    const far = env?.taxi ? CAR.length : 0; for (let i = 0; i < COLLIDERS.length + far; i++) { const p = i < COLLIDERS.length ? COLLIDERS[i] : CAR[i - COLLIDERS.length], dx = x - p.x, dz = z - p.z, m = p.r + r; if (dx > m || dx < -m || dz > m || dz < -m) continue; const d = Math.hypot(dx, dz) || 1e-6; if (d < m) { x = p.x + dx / d * m; z = p.z + dz / d * m; } }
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
    const x = i % W, z = Math.floor(i / W); for (const [dx, dz] of DIRS) { const j = (z + dz) * W + x + dx; if (canStand(tile(x + dx, z + dz), env) && prev[j] < 0 && !(env?.lock && tile(x + dx, z + dz) === 'D')) { prev[j] = i; q.push(j); } }
  }
  return null;
}
useChapter(1);
