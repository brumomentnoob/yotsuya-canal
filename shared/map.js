// The district, as a tile map. Shared by the server, the solo simulation and the renderer,
// so collision, line of sight and what you see can never disagree.
//   #  building    .  alley        ~  canal      =  arched bridge
//   r  tatami room d  shoji door   W  old well   X  beyond the sealed torii gate
//   ,  flooded room  e  veranda     b  plank causeway          (chapter two)
//   h  passage  o  house  k  stage  n  cellar  s  steps  A B  set pieces, up by turns          (chapter three)
import { chooseHides } from './spots.js';
import { MANOR } from './manor.js';
import { THEATRE } from './theatre.js';
import { MOUNTAIN } from './mountain.js';
import { LANTERNS } from './lanterns.js';
export const CELL = 2;
const DISTRICT = [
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
/** Everything below belongs to whichever chapter is in use. A server can run rooms in different chapters, so each Sim calls useChapter before it does anything. */
export let chapter = 0, MAP, W, H, GATE_Z, GATE_X, SEALS_NEEDED, START, WELL, PILLARS, DOORS, walkCells, OFUDA_CELLS, HIDES, BRAZIERS, BELL, ALTAR;
let SOLID;
/** Chapter three: which half of the scenery is down. Like the chapter, every Sim sets it before it does anything. */
export let turn = 0; export const setTurn = v => { turn = v ? 1 : 0; };
const HALL = new Set('hoknsAB'), risen = t => (t === 'A' && !turn) || (t === 'B' && !!turn);
/** The set pieces standing up right now, as cells. */
export const pieces = () => { const out = []; if (chapter === 3) for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if (risen(tile(cx, cz))) out.push([cx, cz]); return out; };

export const tile = (cx, cz) => (cz < 0 || cz >= H || cx < 0 || cx >= W) ? '#' : MAP[cz][cx];
export const tileAt = (x, z) => tile(Math.floor(x / CELL), Math.floor(z / CELL));
export const isRoom = t => t === 'r' || t === 'd' || t === ',' || HALL.has(t);
export const isMass = t => t === '#' || isRoom(t);
export const canStand = (t, gateOpen) => t === '.' || t === 'r' || t === 'd' || t === '=' || t === 'W' || t === ',' || t === 'e' || t === 'b' || (HALL.has(t) && !risen(t)) || (t === 'X' && gateOpen);
const blocksSight = (t, gateOpen) => t === '#' || t === '%' || risen(t) || (t === 'X' && !gateOpen);

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Shoji doorways: which way each one faces the alley. In the manor they stand between two rooms. */
function findDoors() {
  const out = [];
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if (tile(cx, cz) === 'd') {
    const [dx, dz] = DIRS.find(([a, b]) => chapter > 1 && chapter !== 5 ? canStand(tile(cx + a, cz + b)) : tile(cx + a, cz + b) === '.'), o = chapter > 1 && chapter !== 5 ? 0 : .5;
    out.push({ cx, cz, dx, dz, x: (cx + .5 + dx * o) * CELL, z: (cz + .5 + dz * o) * CELL });
  }
  return out;
}

export function floorY(x, z) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), t = tile(cx, cz);
  if (chapter === 2) return t === 'r' || t === 'e' ? .3 : t === 'd' || t === 'b' ? .2 : t === '.' || t === 'W' ? .12 : 0;
  if (chapter === 5 && t === 'b') return .34;
  if (chapter === 4) return hill(t, z);
  if (chapter === 3) return level(t, cx, cz, z);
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
/** Chapter three: boards, seats and cellar. Steps run north to south between the floors at either end. */
const LEVEL = { r: .3, d: .3, h: .3, k: .55, A: .55, B: .55, n: -1.15, '.': 0, X: 0, o: 0 };
function level(t, cx, cz, z) { if (t !== 's') return LEVEL[t] ?? 0; const a = LEVEL[tile(cx, cz - 1)] ?? .3, b = LEVEL[tile(cx, cz + 1)] ?? .3; return a + (b - a) * Math.min(1, Math.max(0, z / CELL - cz)); }
/** Chapter four climbs: up the path, past the house, up again to the graves. */
const rise = (z, a, b) => { const k = Math.min(1, Math.max(0, (z - a) / (b - a))); return k * k * (3 - 2 * k); };
const hill = (t, z) => t === 'r' || t === 'e' || t === 'd' ? .36 : -1.7 * rise(z, 51, 58.5) + 1.1 * rise(z, 27, 22);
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

export function ofudaPose(i) {
  const [cx, cz] = OFUDA_CELLS[i], c = centre(cx, cz);
  const [dx, dz] = [[0, -1], [-1, 0], [1, 0], [0, 1]].find(([a, b]) => '#%'.includes(tile(cx + a, cz + b)));
  if (chapter > 1) return { x: c.x + dx * .62, z: c.z + dz * .62, y: floorY(c.x, c.z) + .52, ry: Math.atan2(-dx, -dz) };
  return { x: c.x + dx * .86, z: c.z + dz * .86, y: floorY(c.x, c.z) + 1.35, ry: Math.atan2(-dx, -dz) };
}

// Where an ofuda can be pasted: [cell x, cell z]. It hangs on that cell's first solid wall.
const PASTED = [
  [8, 5], [16, 5], [5, 10], [6, 12], [4, 18], [5, 16], [4, 22], [13, 22],
  [19, 16], [19, 10], [21, 9], [2, 20], [5, 3], [15, 12], [19, 20], [2, 27], [13, 27], [8, 10], [16, 18],
];

const CH1 = { MAP: DISTRICT, GATE_Z: 6, GATE_X: 24, SEALS_NEEDED: 5, START: { x: 18, z: 60 }, WELL: { x: 37, z: 23, r: .85 }, POSTS: [{ x: 21.6, z: 7.1, r: .3 }, { x: 26.4, z: 7.1, r: .3 }], OFUDA_CELLS: PASTED, BRAZIERS: [], BELL: null, ALTAR: null,
  PROPS: [[10.4, 6.5], [36.9, 7.2], [4.45, 13], [29.5, 25], [13.6, 39.5], [40, 35.5], [4.5, 55.4], [15.5, 57.6], [27.4, 42.5], [4.4, 29], [42.5, 28.5], [19.7, 17.4], [31.7, 19], [5.7, 41], [43.6, 41.5], [15.7, 48], [35.7, 20.6], [39.4, 41.2], [20.6, 58.4], [20.5, 7.4], [27.5, 7.4], [14.5, 61.5], [35, 25.3], [33.4, 11.4], [8.6, 24.5], [13.3, 34.5], [27.4, 46.6], [9.95, 12.9], [38.05, 12.9], [29, 17.2], [7, 29.2], [31, 41.6]], hide: { gap: 6.5, max: 15, from: 4, out: '.' } };
const ready = {};
/** Make chapter n the current map. Cheap after the first time. */
export function useChapter(n) {
  n = n > 1 && n < 6 ? n : 1; if (n === chapter) return; chapter = n; let c = ready[n];
  if (!c) {
    turn = 0; c = ready[n] = { ...(n === 5 ? LANTERNS : n === 4 ? MOUNTAIN : n === 3 ? THEATRE : n === 2 ? MANOR : CH1) }; ({ MAP, GATE_Z, GATE_X, START, WELL, OFUDA_CELLS, BRAZIERS, BELL, ALTAR } = c); W = c.W = MAP[0].length; H = c.H = MAP.length; c.PILLARS = [...c.POSTS, WELL]; c.DOORS = DOORS = findDoors(); c.walkCells = walkCells = [];
    for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if ('.rd=,ebhokns'.includes(tile(cx, cz))) walkCells.push([cx, cz]);
    const h = c.hide; /* wardrobes indoors, great sake tubs outside */ c.HIDES = chooseHides({ cells: walkCells, centre, ok: (cx, cz, pass) => (tile(cx, cz) === 'r') === (pass === 0) && cz > h.from && !(pass === 1 && tile(cx, cz) !== h.out), wall: (cx, cz) => '#%'.includes(tile(cx, cz)), kind: (cx, cz) => tile(cx, cz) === 'r' || n > 2 ? 'closet' : 'tub', gap: h.gap, max: h.max,
      avoid: [...c.PROPS.map(([x, z, d = 1.5]) => ({ x, z, d })), ...OFUDA_CELLS.map((_, i) => ({ ...ofudaPose(i), d: 1.6 })), ...DOORS.map(d => ({ ...d, d: 1.75 })), { ...START, d: 5 }, { ...WELL, d: 2.6 }, { x: GATE_X, z: GATE_Z, d: 6 }] });
    { // many more places to look, once the furniture has its own
      const two = n > 1, from = n > 3 ? 'r.' : n === 3 ? 'rrh' : two ? 'r' : '.', list = c.OFUDA_CELLS = OFUDA_CELLS = [...OFUDA_CELLS], gap = two ? 2.6 : 4.2, far = (L, p, d) => L.every(q => Math.hypot(q.x - p.x, q.z - p.z) >= (q.d ?? d)), props = c.PROPS.map(([x, z, d = 1.5]) => ({ x, z, d })), was = list.map((_, i) => ofudaPose(i));
      for (const [cx, cz] of [...walkCells].sort(([a, b], [e, d]) => (a * 37 + b * 91) % 101 - (e * 37 + d * 91) % 101)) {
        if (list.length >= (n > 2 ? 46 : two ? 28 : 44) || cz < 5 || !from.includes(tile(cx, cz)) || !DIRS.some(([a, b]) => '#%'.includes(tile(cx + a, cz + b)))) continue; list.push([cx, cz]); const p = ofudaPose(list.length - 1);
        if (far(was, p, gap) && far(props, p, 1.5) && far(c.HIDES, p, 1.6) && far(DOORS, p, 1.75) && far([START, WELL], p, 4) && !(cz < 8 && Math.abs(p.x - GATE_X) < 5)) was.push(p); else list.pop();
      }
    }
    c.SOLID = [...c.PILLARS, ...c.HIDES, ...BRAZIERS, ...(BELL ? [BELL] : []), ...(ALTAR ? [ALTAR] : [])];
  }
  ({ MAP, W, H, GATE_Z, GATE_X, SEALS_NEEDED, START, WELL, PILLARS, DOORS, walkCells, OFUDA_CELLS, HIDES, BRAZIERS, BELL, ALTAR, SOLID } = c);
}
useChapter(1);
