// Pillar 1: the district, built plank by plank from the tile map.
import * as THREE from 'three';
import { MAP, W, H, CELL, tile, isRoom, isMass, DOORS, bridgeY, floorY, WELL, PILLARS, GATE_X, GATE_Z, centre, HIDES, ofudaPose } from '../../shared/map.js';
import { Batch } from './batch.js';
import { buildHides } from './hideaway.js';
import { U } from './materials.js';
import { ofudaTex } from './textures.js';
import { makeChochin } from './lantern.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]], EAVE = 2.75, WATER_Y = -1.15;
export const rnd = (a, b, s = 1) => { const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

/** A wall's own coordinate frame: a runs along it, y up, o out into the alley. */
export function frame(mx, mz, nx, nz) {
  const ry = Math.atan2(nx, nz), tx = Math.cos(ry), tz = -Math.sin(ry);
  const at = (a, y, o) => [mx + tx * a + nx * o, y, mz + tz * a + nz * o];
  return { ry, at, box: (B, mat, a, y, o, sa, sy, so, opt = {}) => { const [x, , z] = at(a, y, o); B.box(mat, x, y, z, sa, sy, so, { ...opt, ry: ry + (opt.ry || 0) }); } };
}
/** Walls and hipped roofs around any set of cells. */
export function shell(B, inSet, { y0, yE, eave = '~', inset = 0, over = .62, depth = 1, rise = .62, wall }) {
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if (inSet(cx, cz)) for (const [nx, nz] of DIRS) {
    if (inSet(cx + nx, cz + nz)) continue;
    const F = frame((cx + .5 + nx * .5) * CELL, (cz + .5 + nz * .5) * CELL, nx, nz), tx = Math.round(Math.cos(F.ry)), tz = Math.round(-Math.sin(F.ry));
    const end = s => { const m = inSet(cx + tx * s, cz + tz * s), o = inSet(cx + nx + tx * s, cz + nz + tz * s); return !m ? 'convex' : o ? 'concave' : 'flat'; };
    const L = end(-1), R = end(1), ext = (t, d) => t === 'convex' ? d : t === 'concave' ? -d : 0;
    wall?.(F, cx, cz, nx, nz, 1 + ext(L, -inset), 1 + ext(R, -inset));
    const D = over + depth, eL = 1 + ext(L, over - inset), eR = 1 + ext(R, over - inset), tL = 1 + ext(L, -depth - inset), tR = 1 + ext(R, -depth - inset);
    const oE = over - inset, oT = -depth - inset, yT = yE + rise, sag = (rnd(cx, cz, 4) - .5) * .03;
    const P = [[-eL, yE + sag, oE], [eR, yE + sag, oE], [tR, yT, oT], [-tL, yT, oT]].map(p => F.at(...p));
    B.quad('kawara', P, [[-eL / 1.6, 0], [eR / 1.6, 0], [tR / 1.6, 1], [-tL / 1.6, 1]]);
    B.quad('board', [[eR, yE - .07 + sag, oE], [-eL, yE - .07 + sag, oE], [-tL, yT - .07, oT], [tR, yT - .07, oT]].map(p => F.at(...p)), [[eR, 0], [-eL, 0], [-tL, 1], [tR, 1]], .5);
    F.box(B, 'dry', (eR - eL) / 2, yE - .035 + sag, oE - .02, eR + eL, .09, .05, { grain: 'x', c: .7 });
    F.box(B, 'kawara', (tR - tL) / 2, yT + .05, oT, tR + tL, .16, .2, { grain: 'x', c: .8 }); // ridge
    // ribs of round tiles, clipped to the hip, each with its end cap
    for (let a = -Math.floor(eL / .27) * .27; a <= eR; a += .27) {
      let top = 1; if (a > tR && eR > tR) top = (eR - a) / (eR - tR); if (a < -tL && eL > tL) top = Math.min(top, (eL + a) / (eL - tL)); if (a > eR || a < -eL || top < .06) continue;
      const y1 = yE + sag + rise * top, o1 = oE - D * top, w = .055, h = .06;
      const p = (da, y, o) => F.at(a + da, y, o), uv = [[0, 0], [.1, 0], [.1, top], [0, top]];
      B.quad('kawara', [p(-w, yE + sag, oE + .02), p(0, yE + sag + h, oE + .02), p(0, y1 + h, o1), p(-w, y1, o1)], uv, .85);
      B.quad('kawara', [p(0, yE + sag + h, oE + .02), p(w, yE + sag, oE + .02), p(w, y1, o1), p(0, y1 + h, o1)], uv, .85);
      const [x, , z] = p(0, 0, oE + .03); B.geo('kawara', CAP, x, yE + sag + .015, z, { ry: F.ry, tint: [.75, .75, .75] });
    }
    for (let a = -.75; a < 1; a += .5) { // rafters
      const len = over - .04, ang = Math.atan2(rise, D);
      F.box(B, 'dry', a, yE - .1 + rise * (over / 2) / D, over / 2 - inset, .06, .08, len / Math.cos(ang), { rx: ang, grain: 'z', c: .6 });
    }
  }
}
export const CAP = new THREE.CircleGeometry(.075, 8), POLE = new THREE.CylinderGeometry(1, 1, 1, 10, 1), BARREL = new THREE.LatheGeometry([[.2, 0], [.25, .12], [.27, .3], [.25, .48], [.21, .6], [.19, .6], [.19, .55], [0, .55]].map(p => new THREE.Vector2(...p)), 14), BALL = new THREE.SphereGeometry(1, 12, 9);
export const pole = (B, mat, x, y, z, r, h, o = {}) => { const g = POLE.clone().scale(r, h, r); B.geo(mat, g, x, y, z, o); };

export function facade(B, F, cx, cz, nx, nz, L, R) {
  const k = rnd(cx * 3 + nx, cz * 5 + nz, 9), w = L + R, mid = (R - L) / 2, tone = .75 + rnd(cx, cz, 2) * .5, G = .55;
  F.box(B, 'stone', mid, .1, .02, w, .26, .16, { uv: 2.2, grain: 'x', c: .8 });
  for (const a of [-L + .06, R - .06]) F.box(B, 'beam', a, EAVE / 2, .015, .13, EAVE, .13, { c: .7, foot: G, uv: .8 });
  F.box(B, 'beam', mid, 2.62, .02, w, .16, .15, { grain: 'x', c: .65, uv: .8 });
  const sill = (y, h = .09, o = .03) => F.box(B, 'beam', mid, y, o, w, h, .11, { grain: 'x', c: .75, uv: .8 });
  const skin = (mat, y0, y1, o = -.02, c = tone, opt = {}) => F.box(B, mat, mid, (y0 + y1) / 2, o, w, y1 - y0, .06, { c, foot: y0 < .3 ? G : 1, uv: 2, ...opt });
  const lattice = (mat, c) => { // koshi window with paper behind the bars
    skin('cedar', .2, .95); skin('plaster', 2.05, 2.6); F.box(B, mat, mid, 1.5, -.05, w, 1.1, .02, { uv: 1.7, c });
    sill(.95, .1, .06); sill(2.06, .1, .06); for (let a = -L + .2; a < R - .12; a += .11) F.box(B, 'dry', a, 1.5, .03, .035, 1.05, .05, { c: .55, uv: .8 }); sill(1.5, .035, .03);
  };
  if (k < .2) { skin('cedar', .2, 1.3); skin('plaster', 1.3, 2.6); sill(1.32); }
  else if (k < .4) { skin('cedar', .2, 2.6); sill(1.05, .05); sill(1.95, .05); }
  else if (k < .55) lattice('paper', .42);
  else if (k < .62) lattice('lit', 1);
  else if (k < .77) { skin('plaster', .2, 2.6); if (rnd(cx, cz, 7) < .5) F.box(B, 'beam', mid + .1, 1.45, .02, .09, 2.35, .08, { c: .7, uv: .8 }); }
  else if (k < .9) { // closed shoji behind a narrow veranda
    F.box(B, 'paper', mid, 1.25, -.05, w, 1.85, .02, { uv: 1.9, c: .55 }); skin('plaster', 2.15, 2.6); sill(2.14, .1); sill(.3, .12);
    for (let a = -L + .16; a < R - .1; a += .3) F.box(B, 'dry', a, 1.23, -.03, Math.abs(a - mid) < .16 ? .07 : .02, 1.8, .03, { c: .7 }); for (let y = .62; y < 2.1; y += .3) F.box(B, 'dry', mid, y, -.03, w, .02, .03, { grain: 'x', c: .7 });
    F.box(B, 'dry', mid, .3, .16, w, .05, .28, { grain: 'x', c: .8 });
  } else { // storm shutters
    skin('cedar', .2, 2.2, -.02, tone, { grain: 'x' }); skin('plaster', 2.2, 2.6); sill(2.2); for (const a of [-L / 2, 0, R / 2]) F.box(B, 'dry', a, 1.2, .02, .05, 2, .04, { c: .6 }); F.box(B, 'iron', mid + .25, 1.15, .05, .07, .16, .03);
  }
}

/** Two shoji leaves that slide into the walls when someone comes near. */
export function shojiLeaf(M) {
  const B = new Batch(); B.box('paper', 0, 1.02, 0, .96, 1.62, .012, { uv: 1.7, c: .9 }); B.box('dry', 0, .14, 0, .98, .26, .03, { grain: 'x', c: .8 });
  for (const x of [-.475, .475]) B.box('dry', x, .95, 0, .045, 1.88, .035, { c: .7 }); B.box('dry', 0, 1.87, 0, .98, .045, .035, { grain: 'x', c: .7 });
  for (const x of [-.24, 0, .24]) B.box('dry', x, 1.05, 0, .014, 1.6, .026, { c: .8 }); for (let y = .5; y < 1.8; y += .27) B.box('dry', 0, y, 0, .95, .014, .026, { grain: 'x', c: .8 });
  const g = new THREE.Group(); B.build(M, g); g.traverse(o => { o.matrixAutoUpdate = true; }); return g;
}

export function buildWorld(scene, M, T) {
  const B = new Batch(), root = new THREE.Group(); scene.add(root);
  const mass = (x, z) => isMass(tile(x, z)), lamps = [], doors = [], sway = [];

  // ---- map texture for shaders: r = roofed, g = water, b = open ground ----
  const px = new Uint8Array(W * H * 4);
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const t = tile(x, z), k = (z * W + x) * 4; px[k] = isMass(t) ? 255 : 0; px[k + 1] = t === '~' || t === '=' ? 255 : 0; px[k + 2] = isMass(t) ? 0 : 255; px[k + 3] = 255; }
  const mt = new THREE.DataTexture(px, W, H); mt.magFilter = mt.minFilter = THREE.LinearFilter; mt.needsUpdate = true;
  U.uMap.value = mt; U.uMapSize.value.set(W * CELL, H * CELL); U.uNoise.value = T.noise;

  // ---- ground, canal, bridges ----
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) {
    const t = tile(cx, cz), x = cx * CELL, z = cz * CELL, q = (mat, y, s, c = 1) => {
      const N = mat === 'water' ? 1 : 1, uv = (a, b) => [a / s, -b / s];
      B.quad(mat, [[x, y, z + CELL], [x + CELL * N, y, z + CELL], [x + CELL, y, z], [x, y, z]], [uv(x, z + CELL), uv(x + CELL, z + CELL), uv(x + CELL, z), uv(x, z)], c);
    };
    if (t === '.' || t === 'W' || t === 'X') {
      q(cz < 4 || (cx > 9 && cx < 14 && cz < 8) || cz > 28 ? 'flag' : 'ground', 0, 2.6);
      for (const [nx, nz] of DIRS) if (mass(cx + nx, cz + nz)) { // contact shadow
        const F = frame((cx + .5 + nx * .5) * CELL, (cz + .5 + nz * .5) * CELL, -nx, -nz);
        B.quad('contact', [F.at(-1, .006, .75), F.at(1, .006, .75), F.at(1, .006, 0), F.at(-1, .006, 0)], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
    }
    if (t === '~' || t === '=') {
      q('water', WATER_Y, 1); 
      for (const [nx, nz] of DIRS) { const o = tile(cx + nx, cz + nz); if (o === '~' || o === '=') continue;
        const F = frame((cx + .5 + nx * .5) * CELL, (cz + .5 + nz * .5) * CELL, -nx, -nz);
        F.box(B, 'stone', 0, -.95, -.1, 2, 1.9, .22, { uv: 1.9, foot: .5 });
        for (let i = 0; i < 3; i++) F.box(B, 'stone', -.667 + i * .667, .03 + rnd(cx * 3 + i, cz, nx + 2) * .03, -.12, .64, .16, .36, { uv: 2.4, grain: 'x', c: .75 + rnd(cx + i, cz, 5) * .5, ry: (rnd(cx, cz + i, 6) - .5) * .05 });
        if (isMass(o)) F.box(B, 'cedar', 0, 1.4, 0, 2, 2.8, .08, { foot: .5 });
      }
    }
    if (isRoom(t)) {
      const c = centre(cx, cz), fy = .3;
      q('dry', .02, 2, .4); // under-floor
      if (t === 'r') B.box('tatami', c.x, fy - .03, c.z, 2, .06, 2, { uv: 2, grain: (cx + cz) & 1 ? 'x' : 'z', c: .9 });
      B.box('board', c.x, 2.56, c.z, 2, .04, 2, { uv: 2, grain: 'x', c: .5 });
      for (let i = -1; i < 2; i++) B.box('dry', c.x, 2.51, c.z + i * .66, 2, .06, .05, { grain: 'x', c: .5 });
      for (const [nx, nz] of DIRS) if (tile(cx + nx, cz + nz) === '#') interior(B, cx, cz, nx, nz, t);
    }
  }
  bridges(B);

  // ---- houses ----
  shell(B, mass, { y0: 0, yE: EAVE, wall: (F, cx, cz, nx, nz, L, R) => {
    const o = tile(cx + nx, cz + nz); if (o === '~') return;
    tile(cx, cz) === 'd' ? doorway(B, F) : facade(B, F, cx, cz, nx, nz, L, R);
  } });
  const upper = (x, z) => x > 0 && z > 0 && x < W - 1 && z < H - 1 && tile(x, z) === '#' && z > 3 && rnd(Math.floor(x / 4), Math.floor(z / 3), 3) < .55;
  shell(B, upper, { y0: 2.7, yE: 4.9, inset: .5, over: .5, depth: .9, rise: .7, wall: (F, cx, cz, nx, nz, L, R) => {
    const w = L + R, mid = (R - L) / 2, lit = rnd(cx, cz + nx, 8) < .12;
    F.box(B, 'cedar', mid, 3.3, -.5, w, 1.3, .06, { c: .7 }); F.box(B, lit ? 'lit' : 'paper', mid, 4.2, -.54, w, .6, .02, { c: lit ? .8 : .3 }); F.box(B, 'plaster', mid, 4.7, -.5, w, .5, .06, { c: .6 });
    F.box(B, 'dry', mid, 3.92, -.46, w, .08, .1, { grain: 'x', c: .6 }); for (let a = -L + .1; a < R; a += .16) F.box(B, 'dry', a, 4.2, -.48, .04, .6, .05, { c: .5 });
  } });

  // ---- sliding doors ----
  for (const d of DOORS) {
    const ry = Math.atan2(d.dx, d.dz), g = new THREE.Group(); g.position.set(d.x - d.dx * .12, .3, d.z - d.dz * .12); g.rotation.y = ry;
    const a = shojiLeaf(M), b = shojiLeaf(M); a.position.x = -.5; b.position.x = .5; b.position.z = -.04; g.add(a, b); scene.add(g);
    doors.push({ x: d.x, z: d.z, a, b, open: 0, want: 0, rx: Math.cos(ry), rz: -Math.sin(ry) });
  }

  torii(B, scene, M, sway);
  props(B, scene, M, T, lamps, sway); buildHides(B, frame, HIDES);
  const willows = willow(scene, M, T);
  B.build(M, root); root.updateMatrixWorld(true);

  // ---- ofuda meshes ----
  const otex = ofudaTex(), omat = new THREE.MeshStandardMaterial({ map: otex, roughness: .9, side: THREE.DoubleSide, emissive: 0xffd9a0, emissiveMap: otex, emissiveIntensity: .32 });
  const ogeo = new THREE.PlaneGeometry(.17, .42, 3, 8); { const p = ogeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = .21 - p.getY(i); p.setZ(i, y * y * .5 + Math.sin(p.getX(i) * 14) * .012); } ogeo.computeVertexNormals(); }
  const gate = scene.getObjectByName('gate');
  return { root, lamps, doors, sway, gate, willows, item: i => { const p = ofudaPose(i), o = new THREE.Mesh(ogeo, omat); o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.ry, (i % 5 - 2) * .05, 'YXZ'); return o; } };
}

export function doorway(B, F) {
  for (const a of [-.95, .95]) F.box(B, 'beam', a, EAVE / 2, .01, .13, EAVE, .16, { c: .8, foot: .55, uv: .8 });
  F.box(B, 'beam', 0, 2.24, 0, 2, .12, .16, { grain: 'x', c: .8, uv: .8 }); F.box(B, 'plaster', 0, 2.48, -.03, 2, .4, .06, { c: .7 });
  F.box(B, 'dry', 0, .27, -.14, 2, .07, .32, { grain: 'x' }); F.box(B, 'dry', 0, .13, -.02, 2, .24, .04, { grain: 'x', c: .4 });
  F.box(B, 'stone', 0, .07, .28, .95, .14, .42, { grain: 'x', c: .8 });
}
export function interior(B, cx, cz, nx, nz, t) {
  const F = frame((cx + .5 + nx * .5) * CELL, (cz + .5 + nz * .5) * CELL, -nx, -nz), k = rnd(cx + nx * 2, cz + nz * 3, 12);
  for (const a of [-1, 1]) F.box(B, 'dry', a, 1.4, .03, .1, 2.4, .1, { c: .7 });
  F.box(B, 'dry', 0, 2.1, .03, 2, .09, .08, { grain: 'x', c: .75 }); F.box(B, 'wall', 0, 2.35, .01, 2, .5, .03, { c: .65 }); F.box(B, 'dry', 0, .34, .03, 2, .08, .08, { grain: 'x', c: .7 });
  if (k < .45 || t === 'd') F.box(B, 'wall', 0, 1.2, .01, 2, 1.8, .03, { c: .72, foot: .7, uv: 2 });
  else { // fusuma screens, water-stained
    F.box(B, 'paper', 0, 1.2, .015, 2, 1.8, .02, { uv: 2, c: .72, foot: .6 }); for (const a of [-.98, 0, .98]) F.box(B, 'dry', a, 1.2, .03, .03, 1.75, .025, { c: .25 }); F.box(B, 'dry', 0, .4, .03, 2, .03, .03, { grain: 'x', c: .25 });
    for (const a of [-.12, .12]) { const [x, , z] = F.at(a, 0, .035); B.geo('iron', CAP, x, 1.12, z, { ry: F.ry, s: .45 }); }
  }
}
function bridges(B) {
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if (tile(cx, cz) === '=' && tile(cx - 1, cz) !== '=') {
    let n = 1; while (tile(cx + n, cz) === '=') n++; const x0 = cx * CELL, L = n * CELL, zc = (cz + .5) * CELL, N = 22;
    for (let i = 0; i < N; i++) {
      const t = (i + .5) / N, dy = (bridgeY(t + .5 / N) - bridgeY(t - .5 / N)), len = L / N;
      B.box('cedar', x0 + t * L, bridgeY(t) - .035, zc, Math.hypot(len, dy) - .012, .07, 2.05 + rnd(i, cz) * .1, { rz: Math.atan2(dy, len), grain: 'z', c: .8 + rnd(i, cz, 3) * .45 });
      for (const s of [-1, 1]) { B.box('beam', x0 + t * L, bridgeY(t) - .2, zc + s * .85, len * 1.05, .24, .16, { rz: Math.atan2(dy, len), grain: 'x', c: .6 }); B.box('beam', x0 + t * L, bridgeY(t) + .78, zc + s * .98, len * 1.06, .09, .11, { rz: Math.atan2(dy, len), grain: 'x', c: .9 }); B.box('beam', x0 + t * L, bridgeY(t) + .42, zc + s * .98, len * 1.06, .06, .05, { rz: Math.atan2(dy, len), grain: 'x', c: .8 }); }
    }
    for (const s of [-1, 1]) for (const t of [0, .33, .67, 1]) { const x = x0 + t * L, y = bridgeY(t), big = t === 0 || t === 1; pole(B, 'beam', x, y + .38, zc + s * .98, big ? .085 : .05, big ? 1.1 : .85); if (big) { pole(B, 'iron', x, y + .97, zc + s * .98, .095, .1); B.geo('iron', BALL.clone().scale(.085, .11, .085), x, y + 1.08, zc + s * .98); } if (!big) pole(B, 'beam', x, -.9, zc + s * .8, .11, 2.6, { tint: [.5, .5, .5] }); }
  }
}

function torii(B, scene, M, sway) {
  const red = [.62, .13, .07], z = PILLARS[0].z;
  for (const p of PILLARS.slice(0, 2)) { const s = Math.sign(GATE_X - p.x); B.geo('beam', new THREE.CylinderGeometry(.2, .25, 4.2, 16, 1), p.x + s * .06, 2.1, z, { rz: -s * .035, tint: red }); B.geo('stone', new THREE.CylinderGeometry(.33, .4, .3, 14), p.x, .15, z); pole(B, 'dry', p.x, .5, z, .27, .5, { tint: [.1, .1, .1] }); }
  B.box('beam', GATE_X, 3.45, z, 5.9, .26, .2, { grain: 'x', tint: red }); B.box('beam', GATE_X, 3.8, z, .34, .5, .16, { tint: red });
  for (let i = -8; i < 8; i++) { const t = (i + .5) / 8, y = 4.22 + t * t * .32; B.box('beam', GATE_X + t * 3.5, y, z, .46, .24, .3, { rz: t * .18, grain: 'x', tint: red }); B.box('dry', GATE_X + t * 3.62, y + .18, z, .48, .14, .42, { rz: t * .18, grain: 'x', tint: [.12, .12, .12] }); }
  // twisted straw rope with paper lightning
  const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * 2 - 1; pts.push(new THREE.Vector3(GATE_X + t * 2.2, 3.05 - (1 - t * t) * .42, z)); }
  const rope = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .085, 8), rp = rope.attributes.position, ru = rope.attributes.uv; for (let i = 0; i < rp.count; i++) { const k = 1 + .22 * Math.sin((ru.getX(i) * 90 + ru.getY(i) * 2) * Math.PI); rp.setY(i, (rp.getY(i)) * 1 + (k - 1) * .05); }
  B.geo('cloth', rope, 0, 0, 0, { tint: [.52, .43, .26], uv: 6 });
  for (const t of [-.66, -.22, .22, .66]) { const y0 = 2.98 - (1 - t * t) * .42; for (let k = 0; k < 4; k++) B.box('paper', GATE_X + t * 2.2 + (k % 2 ? .05 : -.03), y0 - .1 - k * .15, z + .02, .13, .17, .004, { rz: k % 2 ? .3 : -.3 }); }
  gateDoors(B, scene, M);
}
/** Broken lid, wet rope. */
export function well(B) {
  const { x, z } = WELL; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (let k = 0; k < 3; k++) B.box('stone', x + Math.cos(a + k * .2) * .74, .13 + k * .25, z + Math.sin(a + k * .2) * .74, .3, .24, .22, { ry: -a - k * .2 + Math.PI / 2, c: .7 + rnd(i, k) * .5, uv: 1.2 }); } B.geo('dry', new THREE.CircleGeometry(.65, 20), x, .55, z, { rx: -Math.PI / 2, tint: [0, 0, 0] });
    for (const s of [-1, 1]) pole(B, 'beam', x + s * .85, 1.15, z, .06, 2.3); B.box('beam', x, 2.25, z, 2.1, .1, .1, { grain: 'x' }); pole(B, 'cloth', x + .12, 1.4, z, .014, 1.7, { tint: [.5, .42, .28] }); for (const i of [0, 1, 3]) B.box('cedar', x - .5 + i * .27, .82, z + .1, .24, .04, 1.3, { ry: .1, grain: 'z' });
}
/** The sealed gate itself: iron-bound doors that open when the last seal is set. */
export function gateDoors(B, scene, M) {
  const gate = new THREE.Group(); gate.name = 'gate';
  for (const s of [-1, 1]) { const D = new Batch(), g = new THREE.Group(); for (let i = 0; i < 8; i++) D.box('board', -s * (.13 + i * .25), 1.5, 0, .245, 3, .1, { c: .75 + rnd(i, s) * .4 }); for (const y of [.4, 1.5, 2.6]) { D.box('iron', -s * 1, y, .06, 2, .13, .03, { grain: 'x' }); D.box('beam', -s * 1, y, -.08, 2, .16, .08, { grain: 'x' }); for (let i = 0; i < 6; i++) D.geo('iron', BALL, -s * (.2 + i * .33), y, .08, { s: .035 }); } D.build(M, g); g.traverse(o => { o.matrixAutoUpdate = true; }); g.position.set(GATE_X + s * 2, 0, GATE_Z - .1); g.userData.s = s; gate.add(g); }
  for (const s of [-1, 1]) { B.box('plaster', GATE_X + s * 3, 1.5, GATE_Z - .1, 2, 3, .22, { c: .8, foot: .5 }); B.box('beam', GATE_X + s * 2.05, 1.6, GATE_Z - .1, .22, 3.3, .3); B.box('kawara', GATE_X + s * 3.05, 3.08, GATE_Z - .1, 2.1, .16, .6, { grain: 'x' }); }
  B.box('beam', GATE_X, 3.2, GATE_Z - .1, 4.4, .24, .32, { grain: 'x' }); B.box('kawara', GATE_X, 3.42, GATE_Z - .1, 4.6, .16, .8, { grain: 'x' });
  scene.add(gate);
}

function props(B, scene, M, T, lamps, sway) {
  const barrel = (x, z, y = 0, s = 1) => { B.geo('cedar', BARREL, x, y, z, { s, ry: x * 9, uv: 2, tint: [.7, .7, .7] }); for (const h of [.12, .46]) B.geo('iron', new THREE.TorusGeometry(.262, .012, 5, 18), x, y + h * s, z, { rx: Math.PI / 2, s }); };
  for (const [x, z] of [[10.4, 6.5], [36.9, 7.2], [4.45, 13], [29.5, 25], [13.6, 39.5], [40, 35.5], [4.5, 55.4], [15.5, 57.6], [27.4, 42.5], [4.4, 29], [42.5, 28.5]]) { barrel(x, z); if (rnd(x, z) > .4) barrel(x + .06, z + .55); if (rnd(x, z, 2) > .6) barrel(x + .02, z + .28, .6, .9); }
  // bamboo leaning in corners
  for (const [x, z, s] of [[19.7, 17.4, 1], [31.7, 19, -1], [5.7, 41, 1], [43.6, 41.5, -1], [15.7, 48, 1]]) for (let i = 0; i < 5; i++) pole(B, 'cloth', x - s * i * .05, 1.35, z + i * .09, .026, 2.9, { rz: s * (.05 + i * .02), rx: .05 * i, tint: [.3, .33, .15] });
  // jizo with red bibs
  for (const [x, z, ry] of [[35.0, 20.6, .5], [35.7, 20.5, .1], [36.4, 20.55, -.2], [39.4, 41.2, -1.2], [10.5, 6.45, 0], [20.6, 58.4, -1.4]]) { const h = .5 + rnd(x, z) * .2, d = [Math.sin(ry), Math.cos(ry)]; B.geo('stone', new THREE.LatheGeometry([[.17, 0], [.18, .05], [.15, .2], [.13, .4], [.07, .5], [0, .52]].map(p => new THREE.Vector2(...p)), 12), x, .1, z, { s: h * 2 }); B.box('stone', x, .06, z, .42, .14, .42, { ry }); B.geo('stone', BALL, x, .1 + h * 1.16, z, { s: .13 * h * 2 }); B.geo('cloth', new THREE.ConeGeometry(.19, .2, 10, 1, true, -1.6, 3.2), x + d[0] * .02, .1 + h * .86, z + d[1] * .02, { ry, s: h * 2, tint: [.45, .03, .02] }); }
  // the well: broken lid, wet rope
  well(B);
  // stone lanterns
  for (const [x, z, on] of [[20.5, 7.4, 1], [27.5, 7.4, 1], [14.5, 61.5, 0], [35, 25.3, 1]]) { pole(B, 'stone', x, .09, z, .28, .18); pole(B, 'stone', x, .55, z, .1, .9); pole(B, 'stone', x, 1.04, z, .22, .12); for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) B.box('stone', x + a * .13, 1.26, z + b * .13, .07, .32, .07); B.geo('stone', new THREE.ConeGeometry(.38, .3, 6), x, 1.57, z, { uv: [1.4, .25] }); B.geo('stone', BALL, x, 1.76, z, { s: .07 }); if (on) { B.box('lit', x, 1.26, z, .19, .28, .19, { tint: [2.2, 2, 1.8] }); lamps.push({ x, y: 1.35, z, c: 0xff8a3a, i: 2.4 }); } }
  // andon lamps burning in empty rooms
  for (const [x, z] of [[33.4, 11.4], [8.6, 24.5], [13.3, 34.5], [27.4, 46.6]]) { const y = .3; B.box('lit', x, y + .32, z, .2, .42, .2, { tint: [2.4, 2.1, 1.8] }); for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) B.box('dry', x + a * .12, y + .3, z + b * .12, .02, .6, .02, { c: .3 }); B.box('dry', x, y + .02, z, .28, .04, .28, { c: .3 }); lamps.push({ x, y: y + .5, z, c: 0xff9240, i: 2.2 }); }
  // tattered noren and washing nobody took in
  for (const [x, z, ry, n, t] of [[9.95, 12.9, Math.PI / 2, 3, [.09, .12, .22]], [38.05, 12.9, -Math.PI / 2, 3, [.24, .06, .05]], [29, 17.2, 0, 4, [.5, .48, .43]], [7, 29.2, Math.PI / 2, 4, [.42, .4, .38]], [31, 41.6, 0, 3, [.09, .12, .22]]]) {
    const tx = Math.cos(ry), tz = -Math.sin(ry); B.box('dry', x, 2.32, z, n * .42 + .2, .035, .035, { ry, grain: 'x', c: .5 });
    for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .42, h = .7 + rnd(i, x) * .35, g = new THREE.PlaneGeometry(.38, h, 6, 8), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const v = (h / 2 - p.getY(k)) / h; p.setZ(k, Math.sin(p.getX(k) * 22 + i) * .035 * v); if (v > .98) p.setY(k, p.getY(k) + rnd(k, i, x) * .12); } g.computeVertexNormals(); g.translate(0, -h / 2, 0);
      const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: T.cloth.map, normalMap: T.cloth.normalMap, roughness: .8, color: new THREE.Color(...t), side: THREE.DoubleSide })); o.position.set(x + tx * a, 2.3, z + tz * a); o.rotation.order = 'YXZ'; o.rotation.y = ry; o.castShadow = true; scene.add(o); sway.push({ o, ax: 'x', amp: .13, sp: 1.1 + i * .13, ph: i + x }); }
  }
  // hanging street lanterns: [x, z, label, lit]
  for (const [x, z, s, on] of [[13, 7, '灯', 1], [35, 7, '岩', 1], [21, 29, '水', 1], [31.4, 35, '宿', 1], [41, 41, '夜', 0], [5, 41, '酒', 1], [17, 51, '橋', 1], [12.6, 55, '米', 0], [5, 17, '薬', 0], [29.4, 29, '岩', 1]]) {
    const L = makeChochin(s, { red: s === '岩', scale: 1.25, lit: !!on }); L.position.set(x, 2.55, z); scene.add(L); sway.push({ o: L, ax: 'z', amp: .1, sp: 1.3, ph: x * 2 + z }, { o: L, ax: 'x', amp: .07, sp: .9, ph: z });
    if (on) lamps.push({ x, y: 2.0, z, c: s === '岩' ? 0xff5a30 : 0xff9446, i: 3.4, L });
  }
}

/** Yanagi: the tree the dead of Yotsuya stand under. Fronds sway on the GPU. */
export function willow(scene, M, T, spots = [[21.6, 20.6], [26.5, 33.2], [15.7, 45.4], [20.4, 53], [26.4, 24.8]]) {
  const bark = [], P = [], N = [], A = [], I = [], C = [];
  for (const [x, z] of spots) {
    const r = k => rnd(x * 3, z * 7, k), top = 4 + r(1), curve = new THREE.CatmullRomCurve3([[0, -.6, 0], [.1 + r(2) * .2, 1, .1], [-.15, 2.2, -.1 + r(3) * .2], [.1, 3.3, 0], [.2, top, .1]].map(p => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(curve, 24, .2, 9), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const c = curve.getPointAt(uv.getX(i)), k = (1.25 - uv.getX(i) * .95) * (1 + .16 * Math.sin(uv.getY(i) * 25 + uv.getX(i) * 9)); p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k); } g.computeVertexNormals(); g.translate(x, 0, z); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).fill(.6), 3));
    const m = new THREE.Mesh(g, M.beam); m.castShadow = m.receiveShadow = true; scene.add(m);
    for (let s = 0; s < 230; s++) { // each strand is a thin ribbon with leaf-notched edges
      const a = r(s + 20) * 6.283, rad = .25 + Math.sqrt(r(s + 300)) * 1.75, len = 1.3 + r(s + 600) * 2.3, y0 = top + .35 - rad * .42 + r(s + 900) * .3, bx = x + .15 + Math.cos(a) * rad, bz = z + Math.sin(a) * rad, dir = r(s + 1200) * 3.14, SEG = 9;
      for (let k = 0; k <= SEG; k++) { const t = k / SEG, w = (.012 + .028 * (k % 2)) * (1.2 - t * .6), bow = Math.min(1, t * 3), ox = Math.cos(a) * .22 * bow, oz = Math.sin(a) * .22 * bow, base = P.length / 3; for (const e of [-1, 1]) { P.push(bx + ox + Math.cos(dir) * w * e, y0 + Math.sin(bow * 1.57) * .12 - t * len, bz + oz + Math.sin(dir) * w * e); N.push(-Math.sin(dir), .3, Math.cos(dir)); A.push(t * len, r(s + 40) * 9); const q = .5 + r(s) * .7; C.push(.09 * q, .125 * q, .05 * q); } if (k) I.push(base - 2, base - 1, base, base, base - 1, base + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('sway', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 sway; uniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
    float gust=.6+.4*sin(uTime*.31+position.z*.1); transformed.x+=sin(uTime*1.1+sway.y+sway.x*1.3)*.05*sway.x*gust; transformed.z+=cos(uTime*.8+sway.y*1.7+sway.x)*.06*sway.x*gust;`); };
  const o = new THREE.Mesh(g, mat); o.castShadow = false; o.receiveShadow = true; scene.add(o); return o;
}
