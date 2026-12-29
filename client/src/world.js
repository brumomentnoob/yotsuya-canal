// Sakura-machi, 3-chome, a wet night in 1979. Built block by block from the tile map.
import * as THREE from 'three';
import { W, H, CELL, tile, isRoom, isMass, DOORS, POLES, SPOTS, MACHINES, PHONE, centre, HIDES } from '../../shared/map.js';
import { Batch } from './batch.js';
import { buildHides } from './hideaway.js';
import { U } from './materials.js';
import { glowTex } from './actors.js';
import { roadTex } from './textures.js';
import { FOG } from './fx.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]], V2 = p => new THREE.Vector2(...p);
export const rnd = (a, b, s = 1) => { const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 12, 1), BALL = new THREE.SphereGeometry(1, 14, 10), CAP = new THREE.CircleGeometry(.075, 8);
export const pole = (B, mat, x, y, z, r, h, o = {}) => B.geo(mat, CYL.clone().scale(r, h, r), x, y, z, o);
const YELLOW = [.92, .62, .05], GREY = [.62, .62, .6], RED = [.7, .05, .03];
/** a tube between two points */
export function bar(B, mat, a, b, r, tint) { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r, r, D.length(), 7, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize())); B.geo(mat, g, ...A.addScaledVector(D, .5).toArray(), { tint }); }

/** A wall's own frame: a runs along it, y up, o out into the street. */
export function frame(mx, mz, nx, nz) {
  const ry = Math.atan2(nx, nz), tx = Math.cos(ry), tz = -Math.sin(ry), at = (a, y, o) => [mx + tx * a + nx * o, y, mz + tz * a + nz * o];
  return { ry, at, box: (B, mat, a, y, o, sa, sy, so, opt = {}) => { const [x, , z] = at(a, y, o); B.box(mat, x, y, z, sa, sy, so, { ...opt, ry: ry + (opt.ry || 0) }); },
    pole: (B, mat, a, y, o, r, h, opt) => { const [x, , z] = at(a, y, o); pole(B, mat, x, y, z, r, h, opt); },
    sign: (B, cell, a, y, o, w, h, lit = false, c = 1) => { const u = cell % 4 / 4, v = 1 - (cell / 4 | 0) / 4, e = .004; B.quad(lit ? 'signlit' : 'sign', [at(a - w / 2, y - h / 2, o), at(a + w / 2, y - h / 2, o), at(a + w / 2, y + h / 2, o), at(a - w / 2, y + h / 2, o)], [[u + e, v - .25 + e], [u + .25 - e, v - .25 + e], [u + .25 - e, v - e], [u + e, v - e]], c); } };
}
const edge = (cx, cz, nx, nz) => frame((cx + .5 + nx * .5) * CELL, (cz + .5 + nz * .5) * CELL, nx, nz); // seen from the solid side

/** Walls and hipped, tiled roofs around any set of cells. */
export function shell(B, inSet, { yE, inset = 0, over = .5, depth = 1, rise = .6, wall, tint = 1 }) {
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if (inSet(cx, cz)) for (const [nx, nz] of DIRS) {
    if (inSet(cx + nx, cz + nz)) continue;
    const F = edge(cx, cz, nx, nz), tx = Math.round(Math.cos(F.ry)), tz = Math.round(-Math.sin(F.ry));
    const end = s => { const m = inSet(cx + tx * s, cz + tz * s), o = inSet(cx + nx + tx * s, cz + nz + tz * s); return !m ? 1 : o ? -1 : 0; }, L = end(-1), R = end(1);
    wall?.(F, cx, cz, nx, nz, 1 - L * inset, 1 - R * inset);
    const D = over + depth, eL = 1 + L * (over - inset), eR = 1 + R * (over - inset), tL = 1 - L * (depth + inset), tR = 1 - R * (depth + inset), oE = over - inset, oT = -depth - inset, yT = yE + rise;
    B.quad('kawara', [[-eL, yE, oE], [eR, yE, oE], [tR, yT, oT], [-tL, yT, oT]].map(p => F.at(...p)), [[-eL / 1.6, 0], [eR / 1.6, 0], [tR / 1.6, 1], [-tL / 1.6, 1]], tint);
    B.quad('board', [[eR, yE - .06, oE], [-eL, yE - .06, oE], [-tL, yT - .06, oT], [tR, yT - .06, oT]].map(p => F.at(...p)), [[eR, 0], [-eL, 0], [-tL, 1], [tR, 1]], .5);
    F.box(B, 'dry', (eR - eL) / 2, yE - .04, oE - .02, eR + eL, .1, .04, { grain: 'x', c: .7 }); F.box(B, 'kawara', (tR - tL) / 2, yT + .05, oT, tR + tL, .16, .2, { grain: 'x', c: .8 });
    { const [x, , z] = F.at((eR - eL) / 2, 0, oE + .05); B.geo('iron', new THREE.CylinderGeometry(.05, .05, eR + eL, 8, 1, false).rotateZ(Math.PI / 2), x, yE - .02, z, { ry: F.ry, tint: [.32, .34, .33] }); } // gutter
    for (let a = -Math.floor(eL / .27) * .27; a <= eR; a += .27) {
      let top = 1; if (a > tR && eR > tR) top = (eR - a) / (eR - tR); if (a < -tL && eL > tL) top = Math.min(top, (eL + a) / (eL - tL)); if (a > eR || a < -eL || top < .06) continue;
      const y1 = yE + rise * top, o1 = oE - D * top, w = .055, h = .055, p = (da, y, o) => F.at(a + da, y, o), uv = [[0, 0], [.1, 0], [.1, top], [0, top]];
      B.quad('kawara', [p(-w, yE, oE + .02), p(0, yE + h, oE + .02), p(0, y1 + h, o1), p(-w, y1, o1)], uv, .85); B.quad('kawara', [p(0, yE + h, oE + .02), p(w, yE, oE + .02), p(w, y1, o1), p(0, y1 + h, o1)], uv, .85);
      const [x, , z] = p(0, 0, oE + .03); B.geo('kawara', CAP, x, yE + .015, z, { ry: F.ry, tint: [.75, .75, .75] });
    }
  }
}

export function windowAt(B, F, a, y, w, h, o, mat, bars) { // sliding aluminium or wooden sash
  F.box(B, mat, a, y, o - .03, w, h, .02, { uv: 1.3 }); for (const s of [-1, 1]) F.box(B, 'dry', a + s * w / 2, y, o, .05, h + .08, .07, { c: .6 }); F.box(B, 'dry', a, y, o + .01, .05, h, .05, { c: .6 }); F.box(B, 'dry', a, y + h / 2, o, w + .1, .05, .08, { grain: 'x', c: .6 }); F.box(B, 'dry', a, y - h / 2, o + .02, w + .14, .05, .13, { grain: 'x', c: .75 });
  if (bars) for (let x = -w / 2 + .1; x < w / 2; x += .12) F.pole(B, 'steel', a + x, y, o + .1, .008, h + .06);
}
function clutter(B, F, k, mid, o) { // the things people keep outside
  { const [x, , z] = F.at(mid, 0, .35); if (SPOTS.some(s => Math.hypot(s.x - x, s.z - z) < 1.15)) return; } // a crate you may have to search stands clear
  if (k < .22) { F.box(B, 'iron', mid + .3, .34, o + .22, .72, .56, .28, { tint: [.66, .64, .56] }); F.box(B, 'black', mid + .22, .34, o + .365, .42, .42, .012); for (let i = 0; i < 7; i++) F.box(B, 'steel', mid + .22, .17 + i * .057, o + .375, .4, .008, .01); for (const s of [-.25, .25]) F.box(B, 'block', mid + .3 + s, .03, o + .22, .12, .06, .34); } // air conditioner
  else if (k < .42) for (let i = 0; i < 4; i++) { const a = mid - .5 + i * .3, s = .09 + rnd(i, k * 99) * .05; { const [x, , z] = F.at(a, 0, o + .17); B.geo('iron', new THREE.CylinderGeometry(s, s * .75, s * 1.7, 12), x, s * .85, z, { tint: i % 2 ? [.45, .17, .08] : [.3, .33, .36] }); for (let j = 0; j < 9; j++) { const an = j * 2.4, l = .16 + rnd(i, j) * .22; B.box('cloth', x + Math.cos(an) * l * .35, s * 1.7 + l * .4, z + Math.sin(an) * l * .35, .035, l, .006, { ry: an, rz: .5, tint: [.09, .16, .06] }); } } }
  else if (k < .58) for (const [a, c] of [[mid - .2, [.1, .24, .5]], [mid + .28, [.12, .3, .2]]]) { const [x, , z] = F.at(a, 0, o + .25); B.geo('iron', new THREE.CylinderGeometry(.2, .16, .48, 18), x, .24, z, { tint: c }); B.geo('iron', new THREE.CylinderGeometry(.215, .215, .04, 18), x, .5, z, { tint: c }); B.geo('iron', new THREE.TorusGeometry(.05, .01, 5, 10, Math.PI), x, .52, z, { tint: c }); }
  else if (k < .72) { F.box(B, 'iron', mid + .5, 1.25, o + .08, .22, .3, .14, { tint: [.5, .52, .5] }); F.pole(B, 'iron', mid + .5, .55, o + .06, .016, 1.1, { tint: [.5, .5, .48] }); F.pole(B, 'iron', mid + .62, 1.6, o + .05, .013, 2.3, { tint: [.5, .5, .48] }); }
}
function bicycle(B, x, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry), p = (a, y, o = 0) => [x + c * a + s * o, y, z - s * a + c * o], t = [.14, .2, .16];
  for (const a of [-.52, .52]) { const [X, , Z] = p(a, 0); B.geo('black', new THREE.TorusGeometry(.32, .017, 6, 30), X, .33, Z, { ry }); B.geo('steel', new THREE.TorusGeometry(.3, .007, 5, 30), X, .33, Z, { ry }); for (let i = 0; i < 9; i++) { const an = i / 9 * Math.PI; bar(B, 'steel', p(a + Math.cos(an) * .3, .33 + Math.sin(an) * .3), p(a - Math.cos(an) * .3, .33 - Math.sin(an) * .3), .0025); } }
  for (const [a, b] of [[[-.52, .33], [-.1, .3]], [[-.52, .33], [-.2, .74]], [[-.1, .3], [-.24, .86]], [[-.1, .3], [.36, .74]], [[-.18, .66], [.36, .82]], [[.52, .33], [.33, .96]]]) bar(B, 'iron', p(...a), p(...b), .015, t); bar(B, 'steel', p(.33, .98, -.27), p(.33, .98, .27), .012); { const [X, , Z] = p(-.25, 0); B.geo('black', BALL.clone().scale(.13, .035, .08), X, .89, Z, { ry }); }
  B.box('steel', ...p(.6, .8), .26, .2, .32, { ry }); B.box('black', ...p(.6, .82), .23, .19, .29, { ry });
}

export function streetFront(B, F, cx, cz, nx, nz, L, R) {
  const k = rnd(cx * 3 + nx, cz * 5 + nz, 9), w = L + R, mid = (R - L) / 2, tone = .8 + rnd(cx, cz, 2) * .35, warm = rnd(cx, cz, 17), G = .5, lite = rnd(cx + nx, cz + nz, 5) < .17, win = lite ? (warm < .75 ? 'lit' : 'cool') : 'glass';
  const tint = [[1, .98, .92], [.82, .92, .9], [.95, .84, .74], [.9, .9, .92]][Math.floor(warm * 4)].map(v => v * tone);
  F.box(B, 'block', mid, .11, .02, w, .24, .1, { c: .7, uv: 1.6 }); const skin = (mat, y0, y1, o = -.02, opt = {}) => F.box(B, mat, mid, (y0 + y1) / 2, o, w, y1 - y0, .06, { tint, foot: y0 < .4 ? G : 1, uv: 2.2, ...opt });
  if (k < .3) { skin('mortar', .2, 2.8); windowAt(B, F, mid, 1.55, 1.1, .85, .03, win, k < .12); clutter(B, F, rnd(cx, cz, 21 + nx), mid, .02); if (k > .2) F.sign(B, [9, 0, 14][Math.floor(rnd(cx, cz, 3) * 3)], mid - .78, 1.6, .018, .3, .42); }
  else if (k < .5) { skin('wood', .2, 2.8, -.02, { grain: 'x', uv: 1.7 }); windowAt(B, F, mid + .2, 1.75, .7, .5, .03, win, true); for (const a of [-L + .05, R - .05]) F.box(B, 'beam', a, 1.45, .03, .1, 2.7, .1, { c: .7, foot: G }); clutter(B, F, rnd(cx, cz, 23 + nz), mid, .02); }
  else if (k < .64) { skin('tin', .2, 2.8, -.02, { uv: 1.6, tint: tint.map(v => v * .95) }); F.box(B, 'beam', mid, 2.1, .03, w, .07, .04, { grain: 'x', c: .6 }); F.sign(B, [0, 9, 15, 6][Math.floor(warm * 4)], mid, 1.5, .02, .62, .62, false, .85); }
  else if (k < .8) { // a shop, long closed
    skin('mortar', 2.3, 2.8); F.box(B, 'tin', mid, 1.2, -.05, w - .2, 2.2, .04, { grain: 'x', uv: 1.1, tint: [.8, .82, .8], foot: G }); for (const a of [-L + .06, R - .06]) F.box(B, 'iron', a, 1.2, .0, .12, 2.3, .1, { tint: GREY, foot: G }); F.sign(B, [1, 3, 11, 15, 12][Math.floor(warm * 5)], mid, 2.5, .03, Math.min(1.7, w - .2), .55); F.box(B, 'cloth', mid, 2.2, .3, w, .02, .7, { rx: .35, tint: [[.5, .1, .07], [.1, .22, .16], [.12, .16, .3]][Math.floor(warm * 3)] }); clutter(B, F, rnd(cx, cz, 25), mid, .02);
  } else { // front door
    skin('mortar', 2.15, 2.8); for (const s of [-1, 1]) F.box(B, 'mortar', s < 0 ? (-L - .78) / 2 : (R + .78) / 2, 1.2, -.02, (s < 0 ? L : R) - .78, 2, .06, { tint, foot: G, uv: 2.2 }); for (const s of [-1, 1]) { F.box(B, win, s * .38, 1.2, -.06, .72, 1.9, .02, { uv: 1.2, c: .8 }); for (const a of [.04, .72]) F.box(B, 'dry', s * a, 1.18, -.03, .06, 1.95, .05, { c: .55 }); for (const y of [.35, .9, 1.45, 2.12]) F.box(B, 'dry', s * .38, y, -.03, .72, y < .5 ? .3 : .035, .045, { grain: 'x', c: .55 }); } F.box(B, 'block', 0, .08, .24, 1.5, .16, .46, { c: .9 });
    F.box(B, 'iron', 1 - .1, 1.95, .1, .12, .16, .12, { tint: [.2, .2, .2] }); F.sign(B, 14, -.88, 1.55, .02, .16, .22); clutter(B, F, .3, mid - .1, .3);
  }
}
/** The grey block wall of every back lane, with its pierced top course. */
function gardenWall(B, F, cx, cz, L, R) {
  const w = L + R, mid = (R - L) / 2, k = rnd(cx, cz, 31), T = .14; F.box(B, 'block', mid, .7, -T / 2, w, 1.4, T, { uv: 1.6, foot: .55, c: 1.05 });
  for (let i = 0, n = Math.round(w / .4); i < n; i++) { const a = -L + (i + .5) * w / n; if ((i + cx + cz) % 3) F.box(B, 'block', a, 1.5, -T / 2, w / n - .01, .2, T, { uv: 1.6 }); else for (const s of [-1, 1]) F.box(B, 'block', a, 1.5, -T / 2, .43, .03, .1, { rz: s * .46, uv: 1.6 }); }
  F.box(B, 'block', mid, 1.63, -T / 2, w, .06, .19, { grain: 'x', c: .85, uv: 1.6 });
  if (k < .3) F.sign(B, [0, 9, 6, 11][Math.floor(rnd(cx, cz, 33) * 4)], mid + .2, 1, .006, .5, .66); else if (k < .42) F.sign(B, 10, mid, .95, .006, .8, .5); clutter(B, F, rnd(cx, cz, 35) * 1.6, mid, .02);
}

export function buildWorld(scene, M, T) {
  const B = new Batch(), root = new THREE.Group(); scene.add(root); const mass = (x, z) => isMass(tile(x, z)), lamps = [], sway = [], doors = [];
  const px = new Uint8Array(W * H * 4); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const t = tile(x, z), k = (z * W + x) * 4; px[k] = isMass(t) ? 255 : 0; px[k + 1] = 'R=p'.includes(t) ? 255 : 0; px[k + 2] = isMass(t) ? 0 : 255; px[k + 3] = 255; }
  const mt = new THREE.DataTexture(px, W, H); mt.magFilter = mt.minFilter = THREE.LinearFilter; mt.needsUpdate = true; U.uMap.value = mt; U.uMapSize.value.set(W * CELL, H * CELL); U.uNoise.value = T.noise;

  // ---- ground ----
  const slab = (mat, x, z, y, s, sx = CELL, sz = CELL, c = 1) => { const uv = (a, b) => [a / s, -b / s]; B.quad(mat, [[x, y, z + sz], [x + sx, y, z + sz], [x + sx, y, z], [x, y, z]], [uv(x, z + sz), uv(x + sx, z + sz), uv(x + sx, z), uv(x, z)], c); };
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) {
    const t = tile(cx, cz), x = cx * CELL, z = cz * CELL;
    if (t === '.' || t === 'X') slab('asphalt', x, z, 0, 3); if (t === 'p') slab('earth', x, z, .005, 2.6); if (t === 'R' || t === '=') slab('ballast', x, z, -.04, 1.7);
    if (t === '=') { for (const s of [-.98, 0, .98]) B.box('dry', x + 1, .02, z + 1 + (cz === 15 ? .1 : -.1) + s * .62, 2.3, .09, .58, { grain: 'x', c: .75 }); }
    if (isRoom(t)) { const c = centre(cx, cz); slab('floor', x, z, .12, 2, CELL, CELL, .8); B.box('wall', c.x, 2.72, c.z, 2, .04, 2, { c: .55 }); for (const [nx, nz] of DIRS) if (tile(cx + nx, cz + nz) === '#') interior(B, cx, cz, nx, nz, t); }
    if (!isMass(t)) for (const [nx, nz] of DIRS) if (mass(cx + nx, cz + nz)) { const F = edge(cx + nx, cz + nz, -nx, -nz); B.quad('contact', [F.at(-1, .008, .8), F.at(1, .008, .8), F.at(1, .008, 0), F.at(-1, .008, 0)], [[0, 0], [1, 0], [1, 1], [0, 1]]); if (t === '.') F.box(B, 'block', 0, .012, .16, 2, .035, .26, { grain: 'x', c: .75, uv: 1.5 }); } // gutter lids
  }
  for (let x = 0; x < W * CELL; x += 3) B.box('iron', x + .8, .003, 6, 1.6, .006, .11, { grain: 'x', tint: [.6, .6, .56] }); for (const s of [-1, 1]) B.box('iron', s < 0 ? -.1 : 48.1, .003, 6, 12, .006, .1, { tint: [.6, .6, .56] });
  for (const s of [-1, 1]) { slab('asphalt', s < 0 ? -10 : 48, 4, 0, 3, 10, 4); for (const z of [3.9, 8.1]) B.box('block', s < 0 ? -5 : 53, .9, z, 10, 1.8, .14, { uv: 1.6 }); }
  for (const [x, z, t, ry] of [[24, 56.6, '止まれ', 0], [33, 36, '踏切', Math.PI], [9, 37.6, '踏切', 0], [5, 21, '通学路', 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.85, 2.5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: roadTex(t), transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -1, depthWrite: false })); m.position.set(x, .006, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); }

  // ---- houses: some on the street, some behind block walls ----
  const open = (x, z) => !mass(x, z), thin = (x, z) => (open(x - 1, z) && open(x + 1, z)) || (open(x, z - 1) && open(x, z + 1));
  const front = (x, z) => mass(x, z) && (isRoom(tile(x, z)) || DIRS.some(([a, b]) => isRoom(tile(x + a, z + b))) || thin(x, z) || thin(x + 1, z) || thin(x - 1, z) || rnd(Math.floor(x / 3), Math.floor(z / 3), 3) < .42), yard = (x, z) => x >= 0 && z >= 0 && x < W && z < H && mass(x, z) && !front(x, z), solid = (x, z) => x >= 0 && z >= 0 && x < W && z < H && front(x, z);
  shell(B, solid, { yE: 2.85, over: .42, rise: .5, tint: .95, wall: (F, cx, cz, nx, nz, L, R) => { const t = tile(cx, cz); if (mass(cx + nx, cz + nz)) return; isRoom(t) ? shopfront(B, F, t, cx, cz) : streetFront(B, F, cx, cz, nx, nz, L, R); } });
  shell(B, (x, z) => solid(x, z) && tile(x, z) === '#' && rnd(Math.floor(x / 4), Math.floor(z / 4), 6) < .72, { yE: 5.35, inset: .38, over: .45, depth: .8, rise: .65, wall: (F, cx, cz, nx, nz, L, R) => upstairs(B, F, cx, cz, L, R, -.38, 2.7) });
  shell(B, yard, { yE: 5.3, inset: .8, over: .5, depth: .7, rise: .75, tint: .9, wall: (F, cx, cz, nx, nz, L, R) => { if (mass(cx + nx, cz + nz)) return; F.box(B, 'mortar', (R - L) / 2, 1.4, -.8, L + R, 2.8, .06, { c: .7, uv: 2.2 }); upstairs(B, F, cx, cz, L, R, -.8, 2.7); gardenWall(B, F, cx, cz, 1, 1); } });

  // ---- shoji have given way to frosted glass sliders ----
  for (const d of DOORS) { const g = new THREE.Group(); g.position.set(d.x - d.dx * .1, .1, d.z - d.dz * .1); g.rotation.y = Math.atan2(d.dx, d.dz); const leaf = () => { const b = new Batch(); b.box('glass', 0, 1.15, 0, .94, 1.6, .012); b.box('dry', 0, .2, 0, .98, .36, .03, { grain: 'x', c: .7 }); for (const x of [-.47, .47]) b.box('dry', x, 1.02, 0, .05, 2, .04, { c: .6 }); for (const y of [1.15, 1.98]) b.box('dry', 0, y, 0, .96, .045, .04, { grain: 'x', c: .6 }); const o = new THREE.Group(); b.build(M, o); o.traverse(q => { q.matrixAutoUpdate = true; }); return o; }, a = leaf(), c = leaf(); a.position.x = -.5; c.position.x = .5; c.position.z = -.045; g.add(a, c); scene.add(g); doors.push({ x: d.x, z: d.z, a, b: c, open: 0, want: 0 }); }

  poles(B, scene, lamps); rail(B, scene, M, lamps); const park = playground(B, scene, M); machines(B, scene, M, lamps); phoneBox(B, scene, lamps); crates(B); buildHides(B, frame, HIDES);
  for (const [cx, cz, nx, nz, c] of [[14, 3, 0, 1, 0]]) { const p = centre(cx, cz), x = p.x + nx * .6, z = p.z + nz * .6; pole(B, 'iron', x, .55, z, .2, 1.1, { tint: RED }); pole(B, 'iron', x, 1.13, z, .235, .07, { tint: RED }); B.geo('iron', BALL.clone().scale(.21, .1, .21), x, 1.17, z, { tint: RED }); B.box('black', x, .95, z - .195, .2, .035, .03); pole(B, 'black', x, .05, z, .22, .1); void c; } // pillar post box
  for (const [x, z, r] of [[6.45, 24.8, 1.45], [44.6, 28.45, .1], [28.6, 34.6, .05], [18.6, 58.4, -.1], [9.5, 45.1, 1.5]]) if (!mass(Math.floor(x / 2), Math.floor(z / 2))) bicycle(B, x, z, r);
  for (const [cx, cz] of [[8, 9], [15, 9], [2, 14], [21, 17], [8, 22], [19, 23], [9, 29]]) { const c = centre(cx, cz), w = DIRS.find(([a, b]) => mass(cx + a, cz + b)); if (!w) continue; const x = c.x + w[0] * .9, z = c.z + w[1] * .9; pole(B, 'iron', x, 1.3, z, .035, 2.6, { tint: [.85, .36, .06] }); const f = Math.atan2(-w[0], -w[1]) + .5; B.geo('iron', new THREE.TorusGeometry(.33, .035, 8, 32), x - w[0] * .12, 2.45, z - w[1] * .12, { ry: f, tint: [.85, .36, .06] }); B.geo('steel', new THREE.SphereGeometry(.7, 24, 10, 0, 6.29, 0, .48).rotateX(Math.PI / 2).translate(0, 0, -.6), x - w[0] * .12, 2.45, z - w[1] * .12, { ry: f }); } // curved mirrors: check the corner first
  barricade(B); B.build(M, root); root.updateMatrixWorld(true);
  const end = new THREE.MeshBasicMaterial({ color: FOG, fog: false }); for (const x of [-9.8, 57.8]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), end); p.position.set(x, 3, 6); p.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(p); }
  return { root, lamps, doors, sway, park, items: itemMeshes(M) };
}

export function upstairs(B, F, cx, cz, L, R, o, y0) {
  const w = L + R, mid = (R - L) / 2, k = rnd(cx, cz, 41), t = .7 + rnd(cx, cz, 42) * .3, lit = rnd(cx, cz, 43); F.box(B, k < .6 ? 'mortar' : k < .8 ? 'wood' : 'tin', mid, y0 + 1.35, o, w, 2.7, .06, { c: t, uv: 2.2 });
  if (w > .9) windowAt(B, F, mid, y0 + 1.5, Math.min(1.25, w - .3), .95, o + .05, lit < .1 ? 'lit' : lit < .13 ? 'cool' : 'glass', false);
  if (k > .35 && k < .7) { F.box(B, 'iron', mid, y0 + .72, o + .3, Math.min(1.5, w), .04, .04, { tint: [.4, .42, .4] }); for (let a = -.7; a <= .7; a += .14) if (Math.abs(a) < w / 2) F.pole(B, 'iron', mid + a, y0 + .52, o + .3, .008, .42, { tint: [.4, .42, .4] }); F.box(B, 'cloth', mid + .3, y0 + .55, o + .33, .5, .5, .02, { tint: [.6, .58, .5] }); }
}
function shopfront(B, F, t, cx, cz) {
  F.box(B, 'mortar', 0, 2.55, -.02, 2, .55, .08, { c: .8 }); F.box(B, 'block', 0, .06, -.02, 2, .12, .1); for (const a of [-.96, .96]) F.box(B, 'beam', a, 1.25, .0, .1, 2.5, .12, { c: .7, foot: .5 });
  F.sign(B, t === 'r' ? 3 : [2, 11, 1][(cx + cz) % 3], 0, 2.52, .05, 1.7, .5, true, .55); if (t === 'r') F.box(B, 'cloth', 0, 2.28, .42, 2, .02, .9, { rx: .3, tint: [.42, .1, .07] });
}
function interior(B, cx, cz, nx, nz, t) {
  const F = edge(cx + nx, cz + nz, -nx, -nz), k = rnd(cx + nx * 2, cz + nz * 3, 12); F.box(B, 'wall', 0, 1.42, .01, 2, 2.6, .03, { c: .75, foot: .6, uv: 2.2 }); F.box(B, 'floor', 0, .55, .03, 2, .9, .02, { c: .8, uv: 1.6 }); F.box(B, 'dry', 0, 1.02, .04, 2, .05, .03, { grain: 'x', c: .7 });
  if (t === 'r' && k < .7) for (let s = 0; s < 3; s++) { F.box(B, 'dry', 0, .5 + s * .5, .2, 1.8, .035, .34, { grain: 'x' }); for (let i = 0; i < 9; i++) { const h = .1 + rnd(i, s, cx) * .2; if (rnd(i, s, cz) < .8) F.box(B, 'iron', -.78 + i * .19, .52 + s * .5 + h / 2, .2 + rnd(i, s) * .05, .13, h, .15, { tint: [[.6, .14, .08], [.75, .5, .1], [.12, .3, .2], [.7, .66, .5], [.1, .2, .4]][Math.floor(rnd(i, s, cx + 3) * 5)], ry: (rnd(i, s, 8) - .5) * .4 }); } } else if (k < .85) F.sign(B, [6, 9, 12][Math.floor(k * 40) % 3], 0, 1.65, .035, .6, .6);
}

function poles(B, scene, lamps) {
  const conc = [.86, .86, .82]; for (const p of POLES) {
    const g = new THREE.CylinderGeometry(.1, .165, 8, 14, 1), F = frame(p.x, p.z, -p.dx, -p.dz); B.geo('mortar', g, p.x, 4, p.z, { tint: conc, uv: [.7, 4] }); F.sign(B, 8, 0, 1, .172, .2, 1.1, false, .8); F.sign(B, [11, 14, 0][Math.floor(p.x + p.z) % 3], 0, 2.35, .19, .3, .62, false, .9); F.box(B, 'iron', 0, 2.35, .165, .31, .64, .03, { tint: GREY });
    for (const y of [6.7, 7.3]) { F.box(B, 'iron', 0, y, 0, 1.7, .08, .08, { tint: GREY }); for (const a of [-.75, -.4, .4, .75]) F.pole(B, 'iron', a, y + .1, 0, .035, .13, { tint: [.75, .75, .7] }); } if (rnd(p.x, p.z) < .5) { const [x, , z] = F.at(.33, 0, .1); pole(B, 'iron', x, 5.8, z, .24, .75, { tint: [.5, .52, .5] }); for (const s of [-.2, .2]) pole(B, 'iron', x + s * .5, 6.25, z, .025, .16, { tint: [.4, .2, .1] }); }
    const [ax, , az] = F.at(0, 0, .75); bar(B, 'iron', [p.x, 4.35, p.z], [ax, 4.62, az], .025, GREY); B.box('iron', ax, 4.62, az, .3, .07, .72, { ry: F.ry, tint: [.45, .5, .48] });
    const m = new THREE.MeshBasicMaterial({ color: 0x141816 }), tube = new THREE.Mesh(new THREE.BoxGeometry(.2, .05, .62), m); tube.position.set(ax, 4.565, az); tube.rotation.y = F.ry; scene.add(tube); if (!p.lit) continue; const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xbfe8d2, transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.set(ax, 4.5, az); glow.scale.setScalar(2.4); scene.add(glow);
    lamps.push({ x: ax, y: 4.35, z: az, c: 0xcdf2dc, i: 26, street: true, m, glow, on: new THREE.Color(0xe9fff2), bad: rnd(p.x, p.z, 5) < .28 });
  }
  const seen = new Set(); for (const [i, p] of POLES.entries()) for (const [, j] of POLES.map((q, j) => [Math.hypot(p.x - q.x, p.z - q.z), j]).filter(([d, j]) => j !== i && d < 19).sort((a, b) => a[0] - b[0]).slice(0, 2)) { const k = Math.min(i, j) + '-' + Math.max(i, j); if (seen.has(k)) continue; seen.add(k); const q = POLES[j]; for (const [y, o, s] of [[7.42, -.4, .5], [7.42, .4, .65], [6.8, 0, .8], [5.2, .1, .7], [5.05, -.1, .95]]) { const A = [p.x + o * .7, y, p.z + o * .7], C = [q.x + o * .7, y, q.z + o * .7], c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...A), new THREE.Vector3((A[0] + C[0]) / 2, y - s * 1.6, (A[2] + C[2]) / 2), new THREE.Vector3(...C)); B.geo('black', new THREE.TubeGeometry(c, 14, y < 6 ? .02 : .011, 4), 0, 0, 0); } }
}
function rail(B, scene, M, lamps) {
  for (let x = -.3; x < 48.5; x += .62) if (!'='.includes(tile(Math.floor(x / 2), 15))) B.box('dry', x, -.01, 32, .22, .12, 2.3, { grain: 'z', c: .6 + rnd(x, 1) * .3 }); for (const s of [-1, 1]) { B.box('iron', 24, .09, 32 + s * .56, 52, .1, .055, { tint: [.42, .22, .12] }); B.box('steel', 24, .145, 32 + s * .56, 52, .022, .066); }
  for (const [cz, z] of [[14, 30.05], [17, 33.95]]) for (let cx = 2; cx < 22; cx++) { if (tile(cx, 15) === '=') continue; for (const a of [.05, 1.05]) B.box('dry', cx * 2 + a, .5, z, .11, 1.1, .11, { c: .8, foot: .6 }); for (const y of [.42, .85]) B.box('steel', cx * 2 + 1, y, z, 2, .012, .012); void cz; }
  for (const x of [-.6, 48.6]) { for (const s of [-1, 1]) B.box('mortar', x, 2.5, 32 + s * 2.3, 1.2, 5, .8, { c: .7 }); B.box('mortar', x, 5, 32, 1.2, 1.2, 5.4, { c: .7 }); B.box('black', x + Math.sign(x - 20) * .4, 2.2, 32, .1, 4.6, 4, { tint: [.03, .03, .03] }); }
  const arms = [], eyes = []; for (const cx of [4, 16]) for (const s of [-1, 1]) { // each side of each crossing
    const x = cx * 2 + (s < 0 ? -.22 : 2.22), z = 32 + s * 2.35; pole(B, 'iron', x, 1.5, z, .055, 3, { tint: GREY }); for (const r of [-.7, .7]) B.box('sign', x, 2.75, z + s * .06, 1.1, .15, .03, { rz: r, tint: [.9, .8, .3] }); for (const r of [-.7, .7]) B.box('iron', x, 2.75, z + s * .065, 1.12, .16, .02, { rz: r, tint: YELLOW }); B.box('black', x, 2.12, z + s * .05, .72, .26, .05); { const g = new THREE.LatheGeometry([[.0, .1], [.07, .08], [.1, 0]].map(V2), 14); B.geo('iron', g, x, 3.02, z, { tint: GREY }); }
    for (const k of [-1, 1]) { const m = new THREE.MeshBasicMaterial({ color: 0x1c0302 }), e = new THREE.Mesh(new THREE.CircleGeometry(.095, 20), m); e.position.set(x + k * .21, 2.12, z + s * .082); if (s < 0) e.rotation.y = Math.PI; scene.add(e); eyes.push({ m, k }); const b = new THREE.Mesh(new THREE.CircleGeometry(.095, 20), m); b.position.set(x + k * .21, 2.12, z + s * .02); if (s > 0) b.rotation.y = Math.PI; scene.add(b); }
    B.box('iron', x, .55, z + s * .2, .3, 1.1, .3, { tint: YELLOW }); const g = new THREE.Group(), b = new Batch(); for (let i = 0; i < 9; i++) b.box('iron', (i + .5) * .3, 0, 0, .3, .055, .055, { tint: i % 2 ? [.06, .06, .05] : YELLOW }); b.build(M, g); g.traverse(o => { o.matrixAutoUpdate = true; }); g.position.set(x, 1.02, z + s * .2); if (s > 0) g.rotation.y = Math.PI; scene.add(g); arms.push(g);
  }
  const train = new THREE.Group(), b = new Batch(), cream = [.8, .72, .5], red = [.6, .09, .05]; for (let c = 0; c < 3; c++) { const X = (c - 1) * 15; b.box('iron', X, 1.15, 0, 14.6, .9, 2.55, { tint: red, uv: 3 }); b.box('iron', X, 2.95, 0, 14.6, .7, 2.55, { tint: cream, uv: 3 }); b.box('iron', X, 3.4, 0, 14.4, .25, 2.2, { tint: [.35, .36, .35] }); b.box('black', X, .45, 0, 13.6, .5, 2.1); for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const x = X - 6.4 + i * 1.6; b.box('lit', x, 2.1, s * 1.24, 1.12, .92, .04, { tint: [2.4, 2.3, 2] }); b.box('iron', x + .8, 2.1, s * 1.26, .48, 1, .06, { tint: cream }); } b.box('iron', X - 7.05, 2.1, s * 1.26, .5, 1, .06, { tint: cream }); for (const w of [-5, -3.2, 3.2, 5]) b.geo('steel', new THREE.CylinderGeometry(.42, .42, .12, 20).rotateX(Math.PI / 2), X + w, .5, s * .56); } for (const s of [-1, 1]) { b.box('iron', X + s * 7.32, 2, 0, .06, 2.7, 2.5, { tint: c === 1 ? GREY : cream }); if (c !== 1) { b.box('glass', X + s * 7.36, 2.3, 0, .03, .8, 1.9); for (const k of [-1, 1]) b.box('lit', X + s * 7.37, 1.25, k * .8, .04, .24, .24, { tint: [6, 5.6, 4.6] }); } } } b.build(M, train); train.position.set(0, .12, 32); train.visible = false; scene.add(train); void lamps;
  scene.userData.rail = { arms, eyes, train };
}
function playground(B, scene, M) {
  const swings = []; // left park
  { const x = 27, z = 24.6; for (const s of [-1.35, 1.35]) for (const k of [-.55, .55]) bar(B, 'iron', [x + s, 0, z + k], [x + s, 2.2, z], .035, [.16, .34, .42]); bar(B, 'iron', [x - 1.35, 2.2, z], [x + 1.35, 2.2, z], .035, [.16, .34, .42]); for (const s of [-.6, .6]) { const g = new THREE.Group(), b = new Batch(); for (const k of [-.2, .2]) bar(b, 'steel', [k, -1.7, 0], [k, 0, 0], .009); b.box('dry', 0, -1.72, 0, .46, .035, .18, { grain: 'x' }); b.build(M, g); g.traverse(o => { o.matrixAutoUpdate = true; }); g.position.set(x + s, 2.2, z); scene.add(g); swings.push(g); } }
  { const x = 31, z = 46.4, c = [.62, .16, .08]; for (const s of [-.24, .24]) { bar(B, 'iron', [x + s, 0, z - 1.1], [x + s, 1.7, z - .5], .03, c); bar(B, 'iron', [x + s, 1.7, z - .5], [x + s, 2.2, z - .5], .025, c); } for (let i = 1; i < 6; i++) bar(B, 'iron', [x - .24, i * .3, z - 1.1 + i * .106], [x + .24, i * .3, z - 1.1 + i * .106], .02, c); B.box('steel', x, .98, z + .62, .5, .03, 2.3, { rx: .62 }); for (const s of [-.27, .27]) B.box('iron', x + s, 1.04, z + .62, .035, .16, 2.35, { rx: .62, tint: c }); }
  for (const [x, z, w, d] of [[34.2, 45.6, 1.7, 1.5]]) { for (const s of [-1, 1]) { B.box('block', x + s * w / 2, .1, z, .14, .22, d); B.box('block', x, .1, z + s * d / 2, w, .22, .14); } B.box('earth', x, .06, z, w, .08, d, { c: 1.35 }); }
  for (const [x, z, ry] of [[28.8, 22.5, 0], [34.4, 48.7, Math.PI]]) { for (const k of [0, .16, .32]) B.box('dry', x, .44, z + (k - .16), 1.5, .04, .13, { grain: 'x' }); for (const s of [-.6, .6]) B.box('block', x + s, .21, z, .12, .42, .4); void ry; }
  // ginkgo: bare-knuckled trunk, a cloud of fans
  const P = [], N = [], C = [], A = [], I = [], r = (i, k) => rnd(i * 1.7, k * 3.1, 77), leaf = (x, y, z, i, flat) => { const a = r(i, 1) * 6.28, b = flat ? 0 : (r(i, 2) - .5) * 2.4, s = .05 + r(i, 3) * .045, e = P.length / 3, ux = Math.cos(a), uz = Math.sin(a), vx = -uz * Math.cos(b), vy = Math.sin(b), vz = ux * Math.cos(b), t = .55 + r(i, 4) * .6; for (const [p, q] of [[0, -.6], [-1, .5], [1, .5]]) { P.push(x + (ux * p + vx * q) * s, y + vy * q * s, z + (uz * p + vz * q) * s); flat ? N.push(0, 1, 0) : N.push(-uz * Math.sin(b) * -1, Math.cos(b), ux * Math.sin(b) * -1); C.push(.5 * t, .36 * t, .045 * t); A.push(flat ? 0 : 1, r(i, 5) * 6.28); } I.push(e, e + 1, e + 2); };
  for (const [x, z] of [[24.9, 26.9], [29.1, 48.9], [24.6, 60.95]]) { const c = new THREE.CatmullRomCurve3([[0, -.2, 0], [.08, 1.4, .05], [-.06, 3, 0], [.05, 5.6, .05]].map(p => new THREE.Vector3(x + p[0], p[1], z + p[2]))), g = new THREE.TubeGeometry(c, 20, .17, 9); B.geo('beam', g, 0, 0, 0, { tint: [.7, .66, .6], uv: [3, 1] }); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 2.5 + i * .33, l = 1.5 - i * .1; bar(B, 'beam', [x, y, z], [x + Math.cos(a) * l, y + .7, z + Math.sin(a) * l], .035, [.6, .56, .5]); for (let k = 0; k < 230; k++) { const j = i * 999 + k + x, u = r(j, 6) * 6.28, w = Math.acos(2 * r(j, 7) - 1), R = .85 * Math.cbrt(r(j, 8)); leaf(x + Math.cos(a) * l * .8 + Math.sin(w) * Math.cos(u) * R, y + .65 + Math.cos(w) * R * .7, z + Math.sin(a) * l * .8 + Math.sin(w) * Math.sin(u) * R, j); } } for (let k = 0; k < 420; k++) { const a = r(k, 9 + x) * 6.28, R = Math.sqrt(r(k, 10 + x)) * 3.4, X = x + Math.cos(a) * R, Z = z + Math.sin(a) * R; if (!isMass(tile(Math.floor(X / 2), Math.floor(Z / 2)))) leaf(X, .014 + r(k, 11) * .01, Z, k + x * 7, true); } }
  const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['sway', A, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I); const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 sway; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=sway.x*.035*vec3(sin(uTime*1.7+sway.y),sin(uTime*2.3+sway.y*2.)*.6,cos(uTime*1.4+sway.y));'); }; const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; scene.add(o); return { swings };
}
export function machines(B, scene, M, lamps) {
  for (const m of MACHINES) { const F = frame(m.x, m.z, -m.dx, -m.dz); F.box(B, 'iron', 0, .92, 0, .84, 1.8, .56, { tint: [.72, .12, .07], uv: 2 }); F.box(B, 'black', 0, .05, 0, .8, .12, .5); F.sign(B, 5, 0, 1.64, .285, .78, .26, true, 1.1); F.sign(B, 4, 0, 1.12, .285, .74, .72, true, 1.35); F.box(B, 'steel', 0, .66, .29, .76, .05, .03); F.box(B, 'black', 0, .36, .284, .56, .2, .02); F.box(B, 'steel', .28, .58, .295, .1, .1, .02); const [x, , z] = F.at(0, 0, .75); lamps.push({ x, y: 1.25, z, c: 0xf6efc8, i: 4.2 }); }
}
function phoneBox(B, scene, lamps) {
  const { x, z } = PHONE, c = [.68, .13, .08]; for (const a of [-1, 1]) for (const b of [-1, 1]) B.box('iron', x + a * .43, 1.12, z + b * .43, .06, 2.24, .06, { tint: c }); B.box('iron', x, 2.3, z, .98, .14, .98, { tint: c }); B.box('floor', x, .04, z, .9, .08, .9); for (const y of [.12, .8, 2.18]) for (const a of [-1, 1]) { B.box('iron', x + a * .43, y, z, .04, .05, .86, { tint: c }); if (a > 0) B.box('iron', x, y, z + a * .43, .86, .05, .04, { tint: c }); }
  B.box('dry', x, .78, z + .28, .8, .04, .28, { grain: 'x' }); B.box('iron', x, .97, z + .32, .34, .34, .2, { tint: [.75, .1, .06] }); B.geo('steel', new THREE.CylinderGeometry(.09, .09, .02, 24).rotateX(Math.PI / 2 + .2), x, .98, z + .21); B.box('black', x, 1.17, z + .29, .3, .06, .07); B.quad('signlit', [[x + .4, 2.21, z - .5], [x - .4, 2.21, z - .5], [x - .4, 2.39, z - .5], [x + .4, 2.39, z - .5]], [[.75, .5], [1, .5], [1, .75], [.75, .75]], 1.2); B.box('cool', x, 2.2, z, .5, .03, .12, { tint: [3, 3, 3] });
  const g = new THREE.MeshPhysicalMaterial({ color: 0x9fb8b4, roughness: .06, transparent: true, opacity: .13, side: THREE.DoubleSide, depthWrite: false }); for (const [dx, dz, ry] of [[-.43, 0, Math.PI / 2], [.43, 0, Math.PI / 2], [0, .43, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.82, 1.4), g); m.position.set(x + dx, 1.48, z + dz); m.rotation.y = ry; scene.add(m); } lamps.push({ x, y: 2, z, c: 0xd8f5e4, i: 5.5 });
}
function crates(B) { for (const s of SPOTS) { const c = [[.8, .55, .06], [.62, .12, .06], [.1, .26, .42]][Math.floor(rnd(s.x, s.z) * 3)], ry = s.ry + (rnd(s.z, s.x) - .5) * .4, C = Math.cos(ry), S = Math.sin(ry), b = (a, y, o, w, h, d) => B.box('iron', s.x + C * a + S * o, y, s.z - S * a + C * o, w, h, d, { ry, tint: c }); for (const y of [.05, .15, .27]) for (const k of [-1, 1]) { b(0, y, k * .15, .44, .06, .02); b(k * .21, y, 0, .02, .06, .3); } for (const a of [-.21, .21]) for (const o of [-.15, .15]) b(a, .16, o, .035, .3, .035); b(0, .29, 0, .42, .02, .29); } }
function barricade(B) { for (const [x, z] of [[1.6, 4.9], [1.6, 7]]) { for (const y of [.45, .85]) B.box('sign', x, y, z, .04, .2, 1.8, { tint: YELLOW }); for (const y of [.45, .85]) for (let i = 0; i < 5; i++) B.box('black', x + .022, y, z - .72 + i * .36, .01, .2, .13, { rx: .5 }); for (const s of [-.8, .8]) { bar(B, 'iron', [x - .25, 0, z + s], [x, 1, z + s], .02, YELLOW); bar(B, 'iron', [x + .25, 0, z + s], [x, 1, z + s], .02, YELLOW); } } }

export function itemMeshes(M) {
  const glint = c => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.y = .06; s.scale.setScalar(.3); return s; }, mk = (fn, c) => { const g = new THREE.Group(); fn(g); g.add(glint(c)); return g; }, A = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; };
  const copper = new THREE.MeshStandardMaterial({ color: 0xc9733a, metalness: .95, roughness: .28, emissive: 0x3a1a08 }), amber = new THREE.MeshPhysicalMaterial({ color: 0xd9851c, roughness: .06, clearcoat: 1, transparent: true, opacity: .88, emissive: 0x7a3c04, emissiveIntensity: .6 }), stick = new THREE.MeshStandardMaterial({ color: 0xcbb990, roughness: .8 }), tin = new THREE.MeshStandardMaterial({ color: 0x9fb39a, metalness: .7, roughness: .3, emissive: 0x0c1a12 });
  return { c: mk(g => { A(g, new THREE.CylinderGeometry(.045, .045, .008, 28), copper, 0, .045, 0, 1.25, .1); A(g, new THREE.TorusGeometry(.041, .004, 6, 28), copper, 0, .045, .003, -.32); }, 0xffa860), a: mk(g => { for (const [x, r] of [[-.07, .3], [.02, -.2], [.1, .1]]) { A(g, new THREE.CylinderGeometry(.04, .042, .012, 24), amber, x, .05, 0, 1.45, r); A(g, new THREE.CylinderGeometry(.003, .003, .12, 6), stick, x + .02, .012, .06, 1.5, r); } }, 0xffb030), p: mk(g => { A(g, new THREE.CylinderGeometry(.055, .055, .04, 28), tin, 0, .025); A(g, new THREE.CylinderGeometry(.057, .057, .014, 28), tin, 0, .05); A(g, new THREE.CylinderGeometry(.04, .04, .002, 24), new THREE.MeshStandardMaterial({ color: 0x8c1f14, roughness: .5 }), 0, .058); }, 0x9fe0b8) };
}

export function makeTaxi(T, atlas) {
  const g = new THREE.Group(), paint = new THREE.MeshPhysicalMaterial({ color: 0x123c2c, roughness: .32, clearcoat: 1, clearcoatRoughness: .08 }), cream = new THREE.MeshPhysicalMaterial({ color: 0xb9ab7c, roughness: .32, clearcoat: 1, clearcoatRoughness: .08 }), chrome = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 1, roughness: .16 }), glass = new THREE.MeshPhysicalMaterial({ color: 0x0b1012, roughness: .05, clearcoat: 1 }), rub = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: .8 }), hl = new THREE.MeshBasicMaterial({ color: 0xfff2cf }), tl = new THREE.MeshBasicMaterial({ color: 0xa01208 });
  const ex = (pts, w, m, bev = .05) => { const s = new THREE.Shape(pts.map(V2)), e = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4 }); e.translate(0, 0, -w / 2 + bev); const o = new THREE.Mesh(e, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, bx = (m, x, y, z, a, b, c) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); o.position.set(x, y, z); g.add(o); return o; };
  ex([[-2.22, .34], [-2.28, .72], [-2.18, .84], [-1.1, .9], [1.25, .9], [2.2, .8], [2.26, .6], [2.2, .34]], 1.66, paint, .06); ex([[-1.35, .94], [-.95, 1.36], [-.8, 1.4], [.5, 1.4], [.62, 1.37], [1.12, .94]], 1.42, cream, .05); ex([[-1.24, .96], [-.93, 1.31], [.54, 1.31], [.98, .96]], 1.5, glass, .02);
  for (const s of [-1, 1]) { for (const x of [-.85, -.12, .62]) { const p = bx(cream, x, 1.14, s * .735, .06, .42, .05); if (x > .5) p.rotation.z = .85; if (x < -.5) p.rotation.z = -.7; } bx(chrome, 0, .93, s * .85, 3.4, .018, .02); bx(chrome, 0, .56, s * .87, 4, .03, .02); for (const x of [-.3, .5]) bx(chrome, x, .8, s * .87, .16, .025, .03); for (const x of [-1.4, 1.38]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.24, .085, 12, 28), rub); t.position.set(x, .32, s * .74); g.add(t); const h = new THREE.Mesh(new THREE.CylinderGeometry(.17, .19, .13, 24).rotateX(Math.PI / 2), chrome); h.position.copy(t.position); g.add(h); const a = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .1, 26).rotateX(Math.PI / 2), rub); a.position.set(x, .34, s * .795); g.add(a); } }
  for (const s of [-1, 1]) { bx(chrome, s * 2.3, .44, 0, .1, .12, 1.7); for (const z of [-.62, .62]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .05, 24).rotateZ(Math.PI / 2), s < 0 ? hl : tl); e.position.set(s * 2.31, .64, z); g.add(e); if (s < 0) { const c = new THREE.Mesh(new THREE.TorusGeometry(.105, .015, 8, 24).rotateY(Math.PI / 2), chrome); c.position.set(-2.33, .64, z); g.add(c); } } } for (let i = 0; i < 6; i++) bx(chrome, -2.31, .55 + i * .035, 0, .03, .012, .9);
  const sg = new THREE.BoxGeometry(.2, .17, .42), uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .25 + uv.getX(i) * .25, uv.getY(i) * .25); const lamp = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: atlas })); lamp.position.set(-.3, 1.55, 0); g.add(lamp); // it drives toward -x
  const beam = new THREE.SpotLight(0xffe6b0, 0, 24, .5, .6, 1.5); beam.position.set(-2.2, .7, 0); beam.target.position.set(-9, .1, 0); g.add(beam, beam.target); const inside = new THREE.PointLight(0xffd9a0, 0, 5, 1.8); inside.position.set(0, 1.9, .9); g.add(inside); g.visible = false; g.userData = { beam, inside }; return g;
}
