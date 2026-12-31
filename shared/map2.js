// Chapter 2: a place drawn from a few rectangles and circles, with the same handles as chapter 1's map, so nothing else has to know which one it is in.
import { chooseHides } from './spots.js';
import { DEF } from './def2.js';
export const CELL = 2, chapter = 2;
const D = DEF, G = Array.from({ length: D.H }, () => Array(D.W).fill('#')), DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
for (const [t, a, b, c, d] of D.ops) { // a letter and a rectangle, or a letter and a circle
  if (d === undefined) { for (let z = 1; z < D.H - 1; z++) for (let x = 1; x < D.W - 1; x++) if (Math.hypot(x + .5 - a, z + .5 - b) < c) G[z][x] = t; } else for (let z = b; z <= d; z++) for (let x = a; x <= c; x++) G[z][x] = t;
}
for (const [x, z] of D.doors || []) G[z][x] = 'd';
export const MAP = G.map(r => r.join('')), W = D.W, H = D.H;
export const tile = (cx, cz) => (cz < 0 || cz >= H || cx < 0 || cx >= W) ? '#' : MAP[cz][cx];
export const tileAt = (x, z) => tile(Math.floor(x / CELL), Math.floor(z / CELL));
export const isRoom = t => t === 'r', isMass = () => false, canStand = t => t !== '#', inTunnel = () => false, roofed = () => !D.open, mouthAt = () => -1, whereIs = () => '';
export const centre = (cx, cz) => ({ x: (cx + .5) * CELL, z: (cz + .5) * CELL });
const at = (cx, cz, dx = 0, dz = 0) => ({ x: (cx + .5 + dx) * CELL, z: (cz + .5 + dz) * CELL }), wall = ([cx, cz, dx = 0, dz = 0, o = .3]) => ({ ...at(cx, cz, dx * o, dz * o), dx: -dx, dz: -dz, ry: Math.atan2(-dx, -dz), cx, cz });

/** Heights are kept at the corners of the tiles, so a platform turns the ground beside it into a ramp and no two tiles can disagree. */
const RAISE = { u: D.deck ?? .95, r: D.roomY ?? 0, '~': -.36 }, rise = t => RAISE[t] ?? 0, CH = new Float32Array((W + 1) * (H + 1)), RH = new Float32Array((W + 1) * (H + 1));
for (let z = 0; z <= H; z++) for (let x = 0; x <= W; x++) {
  const T = [tile(x, z), tile(x - 1, z), tile(x, z - 1), tile(x - 1, z - 1)].filter(canStand), k = z * (W + 1) + x; if (!T.length) continue; const hs = T.map(rise), hi = Math.max(...hs); CH[k] = hi > 0 ? hi : T.every(t => t === '~') ? RAISE['~'] : 0;
  RH[k] = T.reduce((a, t) => a + (D.ceil ? D.ceil(x * CELL, z * CELL, t) : 3), 0) / T.length;
}
const bil = (A, x, z) => { const u = Math.min(W - .001, Math.max(0, x / CELL)), v = Math.min(H - .001, Math.max(0, z / CELL)), a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, k = b * (W + 1) + a; return (A[k] * (1 - f) + A[k + 1] * f) * (1 - g) + (A[k + W + 1] * (1 - f) + A[k + W + 2] * f) * g; };
export const floorY = (x, z) => bil(CH, x, z), groundY = floorY, roofY = (x, z) => bil(RH, x, z) + Math.max(0, bil(CH, x, z)) * (D.roofFollows ?? 0);

export const START = { x: D.start[0], z: D.start[1] }, LOOP_Z = 1e9, FLOOR = 0, HOME = START, HOUSES = [], brush = [], PILES = [], WIRES = [], POSTS = [], GATE = [], TEMPLES = [], FOXES = [], TORII = [], NICHES = [], MOUTHS = [], POOL = { x: -900, z: -900, y: -9 };
export const STATIONS = D.stations.map(wall), FIN = D.fin ? wall(D.fin) : null, EXIT = { ...wall(D.exit), r: D.exitR ?? 2.6 }, FIRES = (D.fires || []).map(wall), BLOCKS = (D.blocks || []).map(([x, z, r]) => ({ x, z, r })); // things you walk round
export const walkCells = [], rounds = [];
for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if (canStand(tile(cx, cz))) { walkCells.push([cx, cz]); if (tile(cx, cz) !== '~' && Math.hypot((cx + .5) * CELL - START.x, (cz + .5) * CELL - START.z) > 9) rounds.push([cx, cz]); }
export const DOORS = (D.doors || []).map(([cx, cz]) => { const ns = tile(cx - 1, cz) === '#' && tile(cx + 1, cz) === '#', [dx, dz] = ns ? [0, 1] : [1, 0]; return { cx, cz, dx, dz, ...centre(cx, cz) }; });
export const GRAVES = [];

/** Where things may lie: against walls, apart from each other and from everything with a use. Each quarter of the place gets one of the four, so nobody has to look for two things in one room. */
const hit = (L, p, d) => L.some(q => Math.hypot(q.x - p.x, q.z - p.z) < (q.d ?? d)), busy = [...STATIONS.map(s => ({ ...s, d: 2.6 })), ...(FIN ? [{ ...FIN, d: 2.6 }] : []), { ...EXIT, d: 4 }, ...FIRES.map(s => ({ ...s, d: 2.4 })), ...DOORS.map(d => ({ x: d.x, z: d.z, d: 2.2 })), { ...START, d: 5.5 }, ...BLOCKS.map(b => ({ ...b, d: b.r + .9 }))];
const places = []; for (const [cx, cz] of [...walkCells].sort(([a, b], [c, d]) => (a * 37 + b * 91) % 103 - (c * 37 + d * 91) % 103)) {
  const t = tile(cx, cz); if (t === '~' || t === 'd' || D.noItems?.includes(t)) continue; for (const [dx, dz] of DIRS) { if (tile(cx + dx, cz + dz) !== '#') continue; const p = wall([cx, cz, dx, dz, .31]); if (Math.abs(floorY(p.x + .3, p.z) - floorY(p.x - .3, p.z)) > .12 || Math.abs(floorY(p.x, p.z + .3) - floorY(p.x, p.z - .3)) > .12 || hit(busy, p, 2.4) || hit(places, p, D.gap ?? 4)) continue; places.push(p); break; }
}
const byZ = [...places].sort((a, b) => a.z - b.z), half = byZ.length >> 1, quarter = [byZ.slice(0, half), byZ.slice(half)].flatMap(l => { const s = l.sort((a, b) => a.x - b.x), h = s.length >> 1; return [s.slice(0, h), s.slice(h)]; });
export const SPOTS = quarter.flatMap((l, q) => l.map((p, i) => ({ x: p.x, z: p.z, ry: p.ry, set: i % 4 === 3 ? 5 : q })));

export const HIDES = chooseHides({ cells: walkCells, centre, ok: (cx, cz) => { const t = tile(cx, cz), c = centre(cx, cz); return (D.hideOn || 'r').includes(t) && Math.abs(floorY(c.x + .8, c.z) - floorY(c.x - .8, c.z)) + Math.abs(floorY(c.x, c.z + .8) - floorY(c.x, c.z - .8)) < .1; }, wall: (cx, cz) => tile(cx, cz) === '#', kind: D.hide || (() => 'closet'), gap: 6, max: D.hides ?? 11, off: .64, avoid: [...busy, ...SPOTS.map(p => ({ ...p, d: 1.4 }))] });
const SOLID = [...HIDES, ...BLOCKS, ...STATIONS.map(s => ({ x: s.x, z: s.z, r: D.stationR ?? .42 })), ...FIRES.map(s => ({ x: s.x, z: s.z, r: .4 })), ...(FIN ? [{ x: FIN.x, z: FIN.z, r: .4 }] : [])];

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
export function lineOfSight(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .2); for (let i = 1; i < n; i++) if (tileAt(ax + (bx - ax) * i / n, az + (bz - az) * i / n) === '#') return false; return true; }
export function findPath(ax, az, bx, bz) {
  const s = Math.floor(az / CELL) * W + Math.floor(ax / CELL), g = Math.floor(bz / CELL) * W + Math.floor(bx / CELL), prev = new Int32Array(W * H).fill(-1), q = [s]; if (s < 0 || s >= W * H) return null; prev[s] = s;
  for (let h = 0; h < q.length; h++) {
    const i = q[h]; if (i === g) { const out = []; for (let k = g; k !== s; k = prev[k]) out.push(centre(k % W, Math.floor(k / W))); return out.reverse(); }
    const x = i % W, z = Math.floor(i / W); for (const [dx, dz] of DIRS) { const j = (z + dz) * W + x + dx; if (canStand(tile(x + dx, z + dz)) && prev[j] < 0) { prev[j] = i; q.push(j); } }
  }
  return null;
}
