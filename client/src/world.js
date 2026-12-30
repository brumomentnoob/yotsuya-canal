// Pillar 1: the mountain and the village on it, built from the tile map. Everything here is made once and shared.
import * as THREE from 'three';
import { W, H, CELL, tile, isRoom, isMass, inTunnel, DOORS, HOUSES, groundY, floorY, FLOOR, POOL, WELL, POSTS, SIGN, LAW, CAR, PHONE, TUNNEL, NICHES, centre, HIDES, SPOTS, WIRES, GRAVES, brush } from '../../shared/map.js';
import { Batch } from './batch.js';
import { buildHides } from './hideaway.js';
import { U } from './materials.js';
import { L as FX, WAKE } from './fx.js';
import { signTex, lawTex, plaqueTex, sprayTex, splatTex, scrawlTex, glowBlob } from './pictures.js';
import { streetlamp, makeCar, booth, partOf, kennel, scarecrow } from './props.js';
import { haft, place, join, paint, loft } from './shapes.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]], EAVE = 2.75;
export const rnd = (a, b, s = 1) => { const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const soft = (x, z) => { const X = Math.floor(x), Z = Math.floor(z), f = x - X, g = z - Z, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = rnd(X, Z, 7), b = rnd(X + 1, Z, 7), c = rnd(X, Z + 1, 7), d = rnd(X + 1, Z + 1, 7); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const smooth = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };

/** A wall's own coordinate frame: a runs along it, y up from y0, o out into the open. */
export function frame(mx, mz, nx, nz, y0 = 0) {
  const ry = Math.atan2(nx, nz), tx = Math.cos(ry), tz = -Math.sin(ry), at = (a, y, o) => [mx + tx * a + nx * o, y + y0, mz + tz * a + nz * o];
  return { ry, y0, at, box: (B, mat, a, y, o, sa, sy, so, opt = {}) => { const [x, Y, z] = at(a, y, o); B.box(mat, x, Y, z, sa, sy, so, { ...opt, ry: ry + (opt.ry || 0) }); } };
}
export const CAP = new THREE.CircleGeometry(.075, 8), POLE = new THREE.CylinderGeometry(1, 1, 1, 10, 1), BALL = new THREE.SphereGeometry(1, 12, 9);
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
  else if (k < .62) lattice('paper', .3);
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

export function doorway(B, F) {
  for (const a of [-.95, .95]) F.box(B, 'beam', a, EAVE / 2, .01, .13, EAVE, .16, { c: .8, foot: .55, uv: .8 });
  F.box(B, 'beam', 0, 2.24, 0, 2, .12, .16, { grain: 'x', c: .8, uv: .8 }); F.box(B, 'plaster', 0, 2.48, -.03, 2, .4, .06, { c: .7 });
  F.box(B, 'dry', 0, .27, -.14, 2, .07, .32, { grain: 'x' }); F.box(B, 'dry', 0, .13, -.02, 2, .24, .04, { grain: 'x', c: .4 });
  F.box(B, 'stone', 0, .07, .28, .95, .14, .42, { grain: 'x', c: .8 });
}
function interior(B, cx, cz, nx, nz, t, y0) {
  const F = frame((cx + .5 + nx * .5) * CELL, (cz + .5 + nz * .5) * CELL, -nx, -nz, y0), k = rnd(cx + nx * 2, cz + nz * 3, 12);
  for (const a of [-1, 1]) F.box(B, 'dry', a, 1.4, .03, .1, 2.4, .1, { c: .7 });
  F.box(B, 'dry', 0, 2.1, .03, 2, .09, .08, { grain: 'x', c: .75 }); F.box(B, 'wall', 0, 2.35, .01, 2, .5, .03, { c: .65 }); F.box(B, 'dry', 0, .34, .03, 2, .08, .08, { grain: 'x', c: .7 });
  if (k < .45 || t === 'd') F.box(B, 'wall', 0, 1.2, .01, 2, 1.8, .03, { c: .72, foot: .7, uv: 2 });
  else { // fusuma screens, water-stained
    F.box(B, 'paper', 0, 1.2, .015, 2, 1.8, .02, { uv: 2, c: .72, foot: .6 }); for (const a of [-.98, 0, .98]) F.box(B, 'dry', a, 1.2, .03, .03, 1.75, .025, { c: .25 }); F.box(B, 'dry', 0, .4, .03, 2, .03, .03, { grain: 'x', c: .25 });
    for (const a of [-.12, .12]) { const [x, , z] = F.at(a, 0, .035); B.geo('iron', CAP, x, 1.12, z, { ry: F.ry, s: .45 }); }
  }
}

// ---------- the ground ----------
const open = (cx, cz) => { const t = tile(cx, cz); return t !== '#'; };
/** Metres from here to the nearest place that is not cedar slope; 0 when you stand on one. */
function inland(x, z) { const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); if (open(cx, cz)) return 0; let d = 9; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (open(cx + a, cz + b)) { const x0 = (cx + a) * CELL, z0 = (cz + b) * CELL; d = Math.min(d, Math.hypot(x - Math.max(x0, Math.min(x, x0 + CELL)), z - Math.max(z0, Math.min(z, z0 + CELL)))); } return d; }
const HOUSE = (x, z) => HOUSES.find(h => x >= h.x0 * CELL && x <= h.x1 * CELL && z >= h.z0 * CELL && z <= h.z1 * CELL);
/** The hill the tunnel goes through. */
export const hillY = (x, z) => groundY(x, z) + 5.3 + 2.4 * Math.min(smooth(86, 78, z), smooth(44, 52, z)) + soft(x * .4, z * .4) * 1.1 + Math.abs(x - 28) * .05;
export function landY(x, z) {
  const h = HOUSE(x, z), g = groundY(x, z); if (h) return h.y + (h.ruin ? .05 : 0); const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), t = tile(cx, cz);
  if (t === '~') { let e = 9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (tile(cx + a, cz + b) !== '~') { const x0 = (cx + a) * CELL, z0 = (cz + b) * CELL; e = Math.min(e, Math.hypot(x - Math.max(x0, Math.min(x, x0 + CELL)), z - Math.max(z0, Math.min(z, z0 + CELL)))); } return g - .34 * smooth(0, .25, e); }
  if (t !== '#' && t !== 'B') return g; if (z > 43.9 && z < 86.1 && Math.abs(x - 28) < 2.3) return g; if (z > 44.2 && z < 85.8 && x > 8 && x < 48) return hillY(x, z); const d = inland(x, z), road = smooth(98, 104, z), n = soft(x * .45, z * .45); // road: cut deep into the slope, with a ditch along its foot
  return g - road * .26 * Math.sin(Math.min(1, d / .7) * Math.PI) + (smooth(.1, 1.5, d) * (1.05 + road * .8) + Math.max(0, d - .5) * (.42 + road * .22)) * (.6 + n * .8) + (soft(x * 1.7, z * 1.7) - .5) * .4 * Math.min(1, d);
}
function ground(scene, M) {
  const S = .5, X0 = -6, Z0 = -4, nx = (W * CELL + 12) / S, nz = (H * CELL + 8) / S, P = [], C = [], T = [], I = [], wild = { '.': .02, X: .05, T: 0, n: 0, g: 0, B: 0, s: .3, ',': .62, c: .5, '~': .1, W: 0, o: .35, '#': 1.1 };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = X0 + i * S, z = Z0 + j * S; P.push(x, landY(x, z), z); T.push(x / 2.4, -z / 2.4); let w = 0, k = 0, near = 9; const u = x / CELL - .5, v = z / CELL - .5, a = Math.floor(u), b = Math.floor(v);
    for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const m = (p ? u - a : 1 - u + a) * (q ? v - b : 1 - v + b); w += m * (wild[tile(a + p, b + q)] ?? .1); k += m; } for (const h of HOUSES) if (!h.ruin) near = Math.min(near, Math.hypot(Math.max(h.x0 * CELL - x, 0, x - h.x1 * CELL), Math.max(h.z0 * CELL - z, 0, z - h.z1 * CELL)));
    C.push((inTunnel(tile(Math.floor(u + .5), Math.floor(v + .5))) ? .62 : 1) * (.62 + .38 * smooth(0, 1.1, near)) * (.86 + .22 * soft(x * .8, z * .8)), w / k, z > 43 ? 1 : 0); if (i < nx && j < nz) { const n = j * (nx + 1) + i; I.push(n, n + nx + 1, n + 1, n + 1, n + nx + 1, n + nx + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
  const CH = 7, chunks = new Map(); for (let i = 0; i < I.length; i += 6) { const c = Math.floor(P[I[i] * 3 + 2] / 16) * CH + Math.floor(P[I[i] * 3] / 16); let l = chunks.get(c); if (!l) chunks.set(c, l = []); l.push(I[i], I[i + 1], I[i + 2], I[i + 3], I[i + 4], I[i + 5]); } g.setIndex(I); g.computeVertexNormals();
  for (const l of chunks.values()) { const q = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'color', 'uv']) q.setAttribute(n, g.attributes[n]); q.setIndex(l); const b = new THREE.Box3(), v = new THREE.Vector3(); for (const i of l) b.expandByPoint(v.fromBufferAttribute(g.attributes.position, i)); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const o = new THREE.Mesh(q, M.ground); o.receiveShadow = true; o.matrixAutoUpdate = false; scene.add(o); }
}

// ---------- cedars and brush: one shape each, drawn many times ----------
const tmp = new THREE.Object3D(), tint = new THREE.Color();
function many(scene, geo, mat, list, cast = false) { const o = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => { tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0, 'YXZ'); tmp.scale.set(p.s ?? 1, (p.s ?? 1) * (p.h ?? 1), p.s ?? 1); tmp.updateMatrix(); o.setMatrixAt(i, tmp.matrix); o.setColorAt(i, tint.setScalar(p.c ?? 1)); }); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; o.userData.all = list.length; scene.add(o); return o; }
/** The same, cut into strips along the valley, so that what is behind you or too far off is never drawn. */
function strips(scene, geo, mat, list, cast) { const by = new Map(); for (const p of list) { const k = Math.floor(p.z / 14); by.get(k)?.push(p) || by.set(k, [p]); } return [...by.values()].map(l => { const o = many(scene, geo, mat, l, cast); o.computeBoundingSphere(); o.boundingSphere.radius += .6; o.frustumCulled = true; return o; }); }
function cedars(scene, M) {
  const spots = []; for (let cz = -2; cz < H + 2; cz++) for (let cx = -2; cx < W + 2; cx++) { if (tile(cx, cz) !== '#') continue; const x = (cx + .18 + rnd(cx, cz, 1) * .64) * CELL, z = (cz + .18 + rnd(cx, cz, 2) * .64) * CELL, d = inland(x, z); if ((d < .62 && !(z > 48 && z < 82)) || d > 5.4 || rnd(cx, cz, 3) > (d < 2.4 ? .78 : .62)) continue; spots.push({ x, z, y: landY(x, z) - .15, ry: rnd(cx, cz, 4) * 6.3, rx: (rnd(cx, cz, 5) - .5) * .05, rz: (rnd(cx, cz, 6) - .5) * .05, s: .78 + rnd(cx, cz, 8) * .55, h: .95 + rnd(cx, cz, 9) * .25, c: .7 + rnd(cx, cz, 10) * .5, d }); }
  spots.sort((a, b) => a.d - b.d);
  const trunk = loft([[0, -.3, 0, .52, .5], [.01, .12, 0, .34, .33], [.02, .7, .01, .255, .25], [0, 2.4, 0, .225, .22], [.03, 5, -.02, .19, .185], [0, 8, 0, .13, .13], [0, 12, 0, .05, .05]], { seg: 12, rows: 18, lump: .12, folds: .05, count: 7, cap: false, uv: [2, 7] }), dead = [];
  for (let i = 0; i < 13; i++) { const y = 2.5 + i * .37 + rnd(i, 1) * .2, a = i * 2.4 + rnd(i, 2), l = .35 + rnd(i, 3) * .75; const g = new THREE.CylinderGeometry(.006, .02, l, 5); g.translate(0, l / 2, 0); dead.push(place(g, Math.sin(a) * .19, y, Math.cos(a) * .19, 1.35 + rnd(i, 4) * .4, a)); } const T = join([trunk, ...dead]);
  const P = [], N = [], V = [], I = []; for (let i = 0; i < 46; i++) { const t = i / 46, y0 = 4.6 + t * 7.6, a = i * 2.399 + rnd(i, 5) * .5, len = (1 - t * .8) * (2.1 + rnd(i, 6) * .7), wd = .62 * (1 - t * .5), droop = .55 + rnd(i, 7) * .4; for (const tw of [-.55, .55]) { const b0 = P.length / 3; for (let k = 0; k <= 3; k++) { const q = k / 3, r = .12 + q * len, y = y0 + q * .25 - q * q * len * droop * .62, ca = Math.cos(a), sa = Math.sin(a); for (const e of [-1, 1]) { const w = wd * e * (.7 + .5 * Math.sin(q * 2.6)); P.push(sa * r + ca * w * Math.cos(tw), y + w * Math.sin(tw), ca * r - sa * w * Math.cos(tw)); N.push(sa * .5, .8, ca * .5); V.push(e * .5 + .5, q); } if (k) I.push(b0 + k * 2 - 2, b0 + k * 2 - 1, b0 + k * 2, b0 + k * 2, b0 + k * 2 - 1, b0 + k * 2 + 1); } } }
  const F = new THREE.BufferGeometry(); F.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); F.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); F.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); F.setIndex(I);
  const leaf = new THREE.MeshStandardMaterial({ map: sprayTex(), alphaTest: .42, side: THREE.DoubleSide, roughness: .85 }); leaf.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*1.3+instanceMatrix[3].z; float gu=.5+.5*sin(uTime*.23+ph*.11); transformed.x+=sin(uTime*.9+ph+position.y)*.05*uv.y*(1.+gu)*2.; transformed.y+=cos(uTime*1.2+ph+position.x*2.)*.035*uv.y*gu;\n#endif'); };
  // a plain post stands in for each near trunk in the lantern's shadow map, which is drawn six ways round
  const post = strips(scene, new THREE.CylinderGeometry(.2, .27, 3.4, 7, 1, true).translate(0, 1.5, 0), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), spots.filter(p => p.d < 2.6), true); for (const o of post) { o.receiveShadow = false; o.renderOrder = -1; }
  return [...strips(scene, T, M.bark, spots), ...strips(scene, F, leaf, spots)];
}
function grass(scene) {
  const P = [], N = [], C = [], A = [], I = []; for (let i = 0; i < 21; i++) { const a = i * 2.4, r0 = .04 + rnd(i, 1) * .2, h = .8 + rnd(i, 2) * .75, lean = .18 + rnd(i, 3) * .5, w = .0045 + rnd(i, 4) * .0055, SEG = 4, plume = i % 6 === 0; for (let k = 0; k <= SEG; k++) { const t = k / SEG, y = h * (t - lean * t * t * .45), o = r0 + lean * h * t * t * .8, b = P.length / 3, W2 = plume ? (t > .7 ? .013 * (1 - (t - .75) * 3.4) : .0025) : w * (1 - t * t * .97); for (const e of [-1, 1]) { P.push(Math.sin(a) * o + Math.cos(a) * W2 * e, y, Math.cos(a) * o - Math.sin(a) * W2 * e); N.push(Math.sin(a) * .5 + e * Math.cos(a) * .5, .55, Math.cos(a) * .5 - e * Math.sin(a) * .5); const q = (.32 + t * .85) * (.7 + rnd(i, 5) * .5); C.push(...(plume && t > .7 ? [.30, .275, .23] : [.215 * q, .185 * q, .105 * q])); A.push(t); } if (k) I.push(b - 2, b - 1, b, b, b - 1, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.uniforms.uWake = FX.uWake; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float tip; uniform float uTime; uniform vec3 uWake[${WAKE}];`).replace('#include <project_vertex>', `vec4 mvPosition=vec4(transformed,1.); mvPosition=instanceMatrix*mvPosition; vec3 root=instanceMatrix[3].xyz; float gu=.4+.6*sin(uTime*.31+root.z*.12); mvPosition.x+=(sin(uTime*1.3+root.x*2.+root.z)*.05+.05*gu)*tip*tip; mvPosition.z+=cos(uTime*1.1+root.z*2.)*.045*tip*tip;
      for(int i=0;i<${WAKE};i++){ vec2 d=mvPosition.xz-uWake[i].xy; float l=length(d), k=smoothstep(.95,.15,l)*step(.01,uWake[i].z); mvPosition.xz+=d/max(l,.05)*k*.42*tip; mvPosition.y-=k*.45*tip*tip; } // it parts for whoever walks through, and gives them away
      mvPosition=modelViewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition;`); };
  const L = []; brush.forEach(([cx, cz], n) => { for (let i = 0; i < 13; i++) { const x = (cx + rnd(n, i, 1)) * CELL, z = (cz + rnd(n, i, 2)) * CELL; if (SPOTS.some(s => Math.hypot(s.x - x, s.z - z) < .5)) continue; L.push({ x, z, y: groundY(x, z) - .03, ry: rnd(n, i, 3) * 6.3, s: .95 + rnd(n, i, 4) * .35, h: 1 + rnd(n, i, 5) * .25, c: .8 + rnd(n, i, 6) * .5 }); } });
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if (tile(cx, cz) === '#' && !(cz > 21 && cz < 43) && DIRS.some(([a, b]) => open(cx + a, cz + b))) for (let i = 0; i < 5; i++) { const x = (cx + rnd(cx, cz + i, 11)) * CELL, z = (cz + rnd(cx + i, cz, 12)) * CELL, d = inland(x, z); if (d < .25) continue; L.push({ x, z, y: landY(x, z) - .04, ry: i * 1.7 + cx, s: .4 + rnd(cx + i, cz, 13) * .5, c: .55 + rnd(cx, cz + i, 14) * .5 }); }
  L.sort((a, b) => b.s - a.s); return strips(scene, g, m, L);
}

// ---------- roofs ----------
function roof(B, scene, M, h) {
  const X0 = h.x0 * CELL, X1 = h.x1 * CELL, Z0 = h.z0 * CELL, Z1 = h.z1 * CELL, along = X1 - X0 >= Z1 - Z0, xm = (X0 + X1) / 2, zm = (Z0 + Z1) / 2, L = (along ? X1 - X0 : Z1 - Z0) / 2, D = (along ? Z1 - Z0 : X1 - X0) / 2, over = .72, rise = D * (h.steep || .78), yE = h.y + EAVE - .12, NA = Math.round(L * 5), NB = 9, id = h.x0 * 3 + h.z0;
  const gone = (a, b, s) => { if (!h.caved) return false; const dx = a - h.caved[0], dz = b * s - h.caved[1]; return dx * dx + dz * dz * 1.7 < h.caved[2] * h.caved[2] * (.75 + .5 * soft(a * 3 + 9, b * 3 + s)); }, pt = (a, b, s, dn = 0) => { // b: 0 ridge .. 1 eave
    const w = (soft(a * 1.3 + id, b * 2 + s * 7) - .5) * .17, near = h.caved ? Math.exp(-((a - h.caved[0]) ** 2 + (b * s * D - h.caved[1] * D) ** 2) / (h.caved[2] ** 2 * 1.6)) : 0, y = yE + rise * (1 - b) + w * (1 - .4 * b) - (1 - (a / L) ** 2) * .16 * (1 - b) - near * .5 - (b > 1 ? 0 : 0) + Math.sin(b * Math.PI) * .07 - dn, o = s * b * (D + over); return along ? [xm + a, y, zm + o] : [xm + o, y, zm - a]; };
  const mat = h.board ? 'cedar' : 'thatch', LE = L + over * .8; for (const s of [-1, 1]) for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) {
    const a0 = -LE + i / NA * LE * 2, a1 = -LE + (i + 1) / NA * LE * 2, b0 = j / NB, b1 = (j + 1) / NB; if (gone((a0 + a1) / 2, (b0 + b1) / 2, s)) continue; const uv = (a, b) => [a / 1.7, -b * (D + over) / 1.5 + 9]; const q = [[a0, b1], [a1, b1], [a1, b0], [a0, b0]], up = (s > 0); const top = q.map(([a, b]) => pt(a, b, s)), U1 = q.map(([a, b]) => uv(a, b)), c = .55 + .45 * b0 + .15 * soft(a0 * 2, b0 * 4);
    B.quad(mat, up ? top : top.slice().reverse(), up ? U1 : U1.slice().reverse(), c); const und = q.map(([a, b]) => pt(a, b, s, h.board ? .07 : .3 * (1 - .15 * b))); B.quad(mat, up ? und.reverse() : und, up ? U1.slice().reverse() : U1, .32);
    if (j === NB - 1) { const e = [pt(a0, 1, s, h.board ? .07 : .27), pt(a1, 1, s, h.board ? .07 : .27), pt(a1, 1, s), pt(a0, 1, s)]; B.quad(mat, s > 0 ? e : e.slice().reverse(), [[a0, 0], [a1, 0], [a1, .3], [a0, .3]], .5); }
    if (i === 0 || i === NA - 1) { const a = i ? LE : -LE, e = [pt(a, b1, s, h.board ? .07 : .28), pt(a, b0, s, h.board ? .07 : .3), pt(a, b0, s), pt(a, b1, s)]; B.quad(mat, (s > 0) === !!i ? e.reverse() : e, [[b1, 0], [b0, 0], [b0, .3], [b1, .3]], .5); }
  }
  // ridge: a bundle held down by crossed poles; rafters that show wherever the straw has gone
  for (let i = 0; i < NA; i++) { const a = -LE + (i + .5) / NA * LE * 2; if (gone(a, .02, 1)) continue; const [x, y, z] = pt(a, 0, 1), W2 = LE * 2 / NA + .03; B.box(mat, x, y + .06, z, along ? W2 : .5, .22, along ? .5 : W2, { c: .55, uv: 1.4, grain: along ? 'x' : 'z' }); if (i % 6 === 2) for (const s of [-1, 1]) B.box('dry', x + (along ? 0 : s * .16), y + .2, z + (along ? s * .16 : 0), .09, .95, .09, { [along ? 'rx' : 'rz']: (along ? -1 : 1) * s * .75, c: .6 }); }
  for (let i = 0; i <= Math.round(L * 1.6); i++) { const a = -L + .1 + i / Math.round(L * 1.6) * (L * 2 - .2); for (const s of [-1, 1]) { if (h.caved && gone(a, .5, s) && rnd(i, id) < .6) continue; const p = pt(a, .02, s, .36), q = pt(a, .96, s, .36), v = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), len = v.length(), g = new THREE.CylinderGeometry(.045, .055, len, 6); g.rotateX(Math.PI / 2); g.lookAt(v); B.geo('dry', g, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, { tint: [.5, .5, .5] }); } }
  for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const k = (i + .5) / 6 * 2 - 1, y = rise * (1 - Math.abs(k)) - .3, F = along ? frame(xm + e * (L - .04), zm, e, 0, yE) : frame(xm, zm + e * (L - .04), 0, e, yE); if (y > .05 && rnd(i, id + e) > .12) F.box(B, 'cedar', k * D, y / 2 + .05, 0, D / 3 - .02, y, .04, { c: .5 + rnd(i, e + id) * .35 }); }
  if (h.caved) { const a = h.caved[0], o = h.caved[1] * D, [cx, cz] = along ? [xm + a, zm + o] : [xm + o, zm - a]; for (let i = 0; i < 6; i++) B.box('beam', cx + (rnd(i, 1, id) - .5) * 2.2, h.y + .55 + rnd(i, 2, id) * .9, cz + (rnd(i, 3, id) - .5) * 1.8, .11, 1.7 + rnd(i, 4, id) * 1.5, .1, { rx: .8 + rnd(i, 5, id) * .6, ry: rnd(i, 6, id) * 6, c: .55 }); for (let i = 0; i < 5; i++) { const g = new THREE.SphereGeometry(.5 + rnd(i, 7, id) * .35, 14, 8), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) * .38 + (rnd(k, i, id) - .5) * .1); g.computeVertexNormals(); B.geo('thatch', g, cx + (rnd(i, 8, id) - .5) * 1.9, h.y + .36, cz + (rnd(i, 9, id) - .5) * 1.5, { uv: 2, tint: [.8, .8, .8] }); } }
}

// ---------- the tunnel ----------
/** Its section: half-width 2 m, walls to 2.2 m, then a flat arch. */
const ARC = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [-Math.cos(a) * 2, 2.2 + Math.sin(a) * (TUNNEL.h - 2.2)]; });
function tunnel(scene, B, M, lamps) {
  const { x, z0, z1 } = TUNNEL, L = z1 - z0, wallC = (z, y) => .5 + .22 * soft(z * .9, y * 1.7) + .1 * rnd(Math.floor(z / 2), 3);
  const face = (p, q, c, mat = 'plaster') => B.quad(mat, p, q, c);
  for (let i = 0; i < L; i++) {
    const a = z0 + i, b = a + 1, ya = groundY(x, a), yb = groundY(x, b), cz = a + .5;
    for (let k = 0; k < 12; k++) { const [x0, y0] = ARC[k], [x1, y1] = ARC[k + 1]; face([[x + x1, ya + y1, a], [x + x1, yb + y1, b], [x + x0, yb + y0, b], [x + x0, ya + y0, a]], [[a / 2, k * .28 + .28], [b / 2, k * .28 + .28], [b / 2, k * .28], [a / 2, k * .28]], wallC(cz, k) * .8); }
    for (const s of [-1, 1]) { if (NICHES.some(n => n.s === s && Math.abs(n.z - cz) < 1)) continue; for (let k = 0; k < 2; k++) { const y0 = k * 1.1 - .05, y1 = y0 + 1.15, X = x + s * 2, q = [[X, ya + y0, a], [X, yb + y0, b], [X, yb + y1, b], [X, ya + y1, a]], u = [[a / 2, y0 / 2], [b / 2, y0 / 2], [b / 2, y1 / 2], [a / 2, y1 / 2]]; face(s < 0 ? q.reverse() : q, s < 0 ? u.reverse() : u, wallC(cz, k + s) * (k ? 1 : .78), k ? 'plaster' : 'stone'); } B.box('stone', x + s * 1.86, (ya + yb) / 2 + .06, cz, .3, .2, 1.02, { c: .5, grain: 'z' }); }
    if (i % 6 === 0) for (let k = 0; k < 12; k++) { const [x0, y0] = ARC[k], [x1, y1] = ARC[k + 1], mx = (x0 + x1) / 2, my = (y0 + y1) / 2; B.box('stone', x + mx * .985, ya + my * .99, a, Math.hypot(x1 - x0, y1 - y0) + .03, .07, .26, { rz: Math.atan2(y1 - y0, x1 - x0), c: .42 }); } // ribs
  }
  for (const n of NICHES) { // a man's depth, cut for the men who mended the road
    const y = groundY(n.x, n.z), s = n.s, X = x + s * 2, Xb = X + s * 1.55; B.box('stone', Xb + s * .06, y + 1.2, n.z, .12, 2.5, 2.1, { c: .42 }); for (const e of [-1, 1]) B.box('stone', (X + Xb) / 2, y + 1.2, n.z + e * 1.03, 1.62, 2.5, .1, { c: .38 }); B.box('stone', (X + Xb) / 2, y + 2.32, n.z, 1.62, .16, 2.1, { c: .36 }); for (const e of [-1, 1]) B.box('stone', X, y + 1.15, n.z + e * 1.0, .14, 2.3, .16, { c: .7 }); B.box('stone', X, y + 2.3, n.z, .14, .16, 2.1, { c: .7, grain: 'z' });
    B.box('dry', Xb - s * .22, y + .2, n.z + .3, .3, .3, .5, { ry: rnd(n.z, 1), c: .5 }); }
  // the cable, the dead lamps, and the two that are not dead
  for (const s of [-1, 1]) for (let i = 0; i < L / 2; i++) { const z = z0 + i * 2 + 1; if (s > 0 && rnd(i, 5) < .2) continue; B.box('iron', x + s * 1.86, groundY(x, z) + 2.32 - (rnd(i, s) < .2 ? .12 : 0), z, .035, .035, 2.02, { grain: 'z', rx: (rnd(i, 7) - .5) * .05, c: .6 }); }
  for (let i = 0; i < 7; i++) { const z = z0 + 4 + i * 5.7, y = groundY(x, z) + TUNNEL.h - .16, on = i === 2 || i === 5; B.box('iron', x, y, z, .3, .1, .55, { c: .7 }); if (!on) { B.box('black', x, y - .06, z, .22, .03, .46); continue; } const o = new THREE.Mesh(new THREE.BoxGeometry(.2, .04, .44), new THREE.MeshBasicMaterial({ color: 0xffa04a })), g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBlob(), color: 0xff8a30, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending })); o.position.set(x, y - .07, z); g.position.set(x, y - .2, z); g.scale.setScalar(1.2); scene.add(o, g); lamps.push({ x, y: y - .5, z, c: 0xff8c36, i: 3.2, tube: true, bulb: [o, g] }); }
  // fallen plaster and what has washed in
  for (let i = 0; i < 60; i++) { const s = i % 2 ? 1 : -1, z = z0 + 1 + rnd(i, 81) * (L - 2), k = rnd(i, 82), X = x + s * (1.2 + rnd(i, 83) * .5); if (NICHES.some(n => Math.abs(n.z - z) < 1.2 && n.s === s)) continue; B.box(k < .7 ? 'stone' : 'dry', X, groundY(x, z) + .06, z, .1 + k * .3, .08 + k * .12, .1 + rnd(i, 84) * .35, { ry: k * 6, rx: k, c: .4 + rnd(i, 85) * .4 }); }
  const spray = (i, F, a, y, w, h2, r = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h2), new THREE.MeshStandardMaterial({ map: scrawlTex(i), transparent: true, depthWrite: false, roughness: .85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.position.set(...F.at(a, y, .035)); m.rotation.set(0, F.ry, r, 'YXZ'); m.renderOrder = 1; scene.add(m); };
  for (const [i, s, z, y, w, h2, r] of [[0, -1, 80.2, 1.35, 2.2, 1.1, .03], [1, 1, 74.6, 1.4, 2.4, 1.2, -.05], [2, -1, 68, 1.2, 2, 1.5, 0], [3, 1, 60.4, 1.45, 1.6, 1.6, .06], [4, -1, 56.4, 1.4, 3, 1.1, -.02], [3, -1, 50.2, 1.1, 1.3, 1.3, -.3]]) spray(i, frame(x + s * 2, z, -s, 0, groundY(x, z)), 0, y, w, h2, r);
  portal(B, z1, 1); portal(B, z0, -1); blocks(B);
  // the hill over it
  { const nx = 20, nz = 82, P = [], C = [], T = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const X = 23 + i * .5, Z = 44.4 + j * .5; P.push(X, hillY(X, Z), Z); C.push(.85, 1.1, 0); T.push(X / 2.4, -Z / 2.4); if (i < nx && j < nz) { const n = j * (nx + 1) + i; I.push(n, n + nx + 1, n + 1, n + 1, n + nx + 1, n + nx + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, M.ground); o.matrixAutoUpdate = false; scene.add(o); }
}
/** A stone face with a dressed arch. n: which way it looks along z. */
function portal(B, z, n) {
  const x = TUNNEL.x, y = groundY(x, z), F = frame(x, z, 0, n, y), top = 5.6, W2 = n > 0 ? 8.4 : 6.2;
  for (let r = 0; r < 14; r++) { const Y = r * .4 + .2, off = r % 2 * .45; for (let a = -W2 + off; a < W2; a += .9) { const in0 = Math.abs(a + .45) < 2.35 && Y < 2.3, e = ((a + .45) / 2.35) ** 2 + ((Y - 2.2) / 2.05) ** 2 < 1 && Y >= 2.2; if (in0 || e) continue; F.box(B, 'stone', a + .45, Y, -.16 - rnd(r, a) * .03, .885, .385, .36, { c: .42 + rnd(r, a, 4) * .3, uv: 1.7, grain: 'x' }); } }
  for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI, X = -Math.cos(a) * 2.16, Y = 2.2 + Math.sin(a) * (TUNNEL.h - 2.2 + .16); F.box(B, 'stone', X, Y, .03, .34, .5, .34, { rz: Math.PI / 2 - a, c: .78 }); } for (const s of [-1, 1]) for (let k = 0; k < 5; k++) F.box(B, 'stone', s * 2.16, .22 + k * .44, .03, .36, .42, .34, { c: .66 + rnd(k, s) * .2 });
  F.box(B, 'stone', 0, TUNNEL.h + .32, .1, .5, .62, .36, { c: .85 }); F.box(B, 'stone', 0, top, .02, W2 * 2 + .3, .24, .62, { grain: 'x', c: .7 }); F.box(B, 'stone', 0, 4.72, .06, 2.7, .56, .1, { grain: 'x', c: .5 });
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const o = .4 + k * .8, h = top - k * .75; F.box(B, 'stone', s * (W2 + .1 + k * .12), h / 2, o, .5, h, .82, { c: .45 + rnd(k, s) * .15, grain: 'z' }); }
  for (let i = 0; i < 26; i++) { const a = (rnd(i, 91, n) - .5) * W2 * 2, l = .5 + rnd(i, 92) * 1.9; if (Math.abs(a) < 2 && l > 1.4) continue; F.box(B, 'bark', a, top - l / 2 + .1, .08, .035, l, .03, { rz: (rnd(i, 93) - .5) * .25, tint: [.3, .36, .2] }); } // ivy, mostly dead
}
/** Four courses of concrete blocks, and the hole somebody made in them. */
function blocks(B) {
  const x = TUNNEL.x, z = 85.1, y = groundY(x, z); for (let r = 0; r < 5; r++) for (let k = 0; k < 4; k++) { const X = x - 1.55 + k * 1.03 + (r % 2 ? .22 : 0), Y = y + .4 + r * .8; if (X < x + .02 && r < 3) continue; if (r === 4 && (k === 0 || k === 3)) continue; B.box('stone', X, Y, z + (rnd(r, k) - .5) * .12, 1.0, .77, .95, { c: .75 + rnd(r, k, 2) * .3, ry: (rnd(r, k, 3) - .5) * .06, uv: 1.2 }); }
  for (const [X, Z, a, t] of [[25.2, 88, .7, .1], [26.4, 89.3, -.4, 1.35], [24.9, 90.1, 1.2, 0]]) B.box('stone', X, groundY(X, Z) + .3, Z, 1, .77, .95, { ry: a, rx: t, c: .8, uv: 1.2 }); // the ones that are missing
}
/** Cans on a string. One group each, so that they can shake. */
function wires(scene, M) {
  return WIRES.map((w, n) => { const g = new THREE.Group(), B = new Batch(), L = w.x1 - w.x0, y = X => landY(X, w.z) + .46; for (const X of [w.x0 + .06, w.x1 - .06, ...(L > 5 ? [w.x] : [])]) B.box('dry', X, landY(X, w.z) + .3, w.z, .045, .85, .045, { rz: (rnd(X, 1) - .5) * .2, c: .6 });
    const sag = t => .1 * Math.sin(Math.PI * (L > 5 ? (t * 2) % 1 : t)), N = Math.round(L * 3); for (let i = 0; i < N; i++) { const t = (i + .5) / N, X = w.x0 + t * L; B.box('cloth', X, y(X) - sag(t), w.z, L / N + .02, .012, .012, { tint: [.5, .44, .3] }); } B.build(M, scene); const cans = []; const N2 = Math.round(L * .9); for (let i = 0; i < N2; i++) { const t = (i + .5 + (rnd(i, n) - .5) * .5) / N2, X = w.x0 + t * L, c = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(.036, .036, .1, 10), CANS[i % 3] ||= new THREE.MeshStandardMaterial({ color: [0x8d2b1e, 0xa39a88, 0x55606a][i % 3], roughness: .38, metalness: .6 })); m.position.y = -.09; c.add(m); c.position.set(X, y(X) - sag(t), w.z); g.add(c); cans.push(c); } scene.add(g); return { cans, t: 9 }; });
}
const CANS = [];

// ---------- everything they left lying about ----------
function graves(B) {
  for (const g of GRAVES) { const y = groundY(g.x, g.z), ry = (g.k - .5) * .7, fall = g.k > .82, t = g.k * 7 % 1, h = .52 + t * .5; B.box('stone', g.x, y + .06, g.z, .62, .22, .56, { ry, c: .7, uv: 1.3 }); B.box('stone', g.x, y + .22, g.z, .46, .16, .42, { ry, c: .8, uv: 1.1 });
    if (fall) B.box('stone', g.x + .1, y + .16, g.z + .62, .27, h, .25, { rx: 1.42, ry, c: .85, uv: 1.2 }); else { B.box('stone', g.x, y + .3 + h / 2, g.z, .27, h, .25, { ry, rz: (t - .5) * .16, rx: (g.k - .4) * .12, c: .9, uv: 1.2 }); B.geo('stone', new THREE.ConeGeometry(.19, .09, 4).rotateY(Math.PI / 4), g.x, y + .33 + h, g.z, { ry, rz: (t - .5) * .16 }); }
    if (t > .35) for (let i = 0; i < 3; i++) B.box('dry', g.x + (i - 1) * .1 + .02, y + .75, g.z - .36, .075, 1.5 + rnd(i, g.x) * .3, .014, { ry, rz: (rnd(i, g.z) - .5) * .32, c: .42 + rnd(i, g.x, 4) * .3 }); }
}
function tools(B) {
  const lean = (x, z, a, kind) => { const y = floorY(x, z); B.geo('dry', haft(1.35), x, y, z, { ry: a, rx: -.2, tint: [.6, .54, .45] }); const tx = Math.sin(a) * -.27, tz = Math.cos(a) * -.27; if (kind) B.box('iron', x + tx, y + 1.3, z + tz, .2, .3, .02, { ry: a, rx: .9, uv: .6 }); else for (let i = -2; i < 3; i++) B.box('iron', x + tx + Math.cos(a) * i * .05, y + 1.42, z + tz - Math.sin(a) * i * .05, .014, .26, .014, { ry: a, rx: -.2 }); };
  for (const [x, z, a, k] of [[17.6, 8.4, -Math.PI / 2, 1], [29.6, 13.2, Math.PI / 2, 0], [9.6, 28.4, Math.PI / 2, 1], [39.6, 25, Math.PI / 2, 0]]) lean(x, z, a, k);
  for (const [x, z, a, l] of [[33.4, 24.6, .3, 1.2], [27, 5.4, 1.9, .16]]) { const y = floorY(x, z) + (l > 1 ? .1 : .72), g = []; g.push(new THREE.TorusGeometry(.66, .05, 7, 28)); for (let i = 0; i < 10; i++) g.push(place(new THREE.BoxGeometry(.045, .62, .035), Math.sin(i * .628) * .33, Math.cos(i * .628) * .33, 0, 0, 0, -i * .628)); g.push(new THREE.CylinderGeometry(.09, .09, .16, 10).rotateX(Math.PI / 2)); B.geo('dry', join(g), x, y, z, { ry: a, rx: l > 1 ? Math.PI / 2 - .1 : l, tint: [.6, .56, .5] }); }
}
function well(B) {
  const { x, z } = WELL, y = groundY(x, z); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (let k = 0; k < 3; k++) B.box('stone', x + Math.cos(a + k * .2) * .74, y + .13 + k * .25, z + Math.sin(a + k * .2) * .74, .31, .25, .24, { ry: -a - k * .2 + Math.PI / 2, c: .6 + rnd(i, k) * .5, uv: 1.2 }); } B.geo('black', new THREE.CircleGeometry(.65, 20).rotateX(-Math.PI / 2), x, y + .5, z, {});
  for (const p of POSTS) { B.box('beam', p.x, y + 1.15, p.z, .13, 2.4, .13, { c: .7, rz: (rnd(p.x, p.z) - .5) * .05 }); } for (const s of [-1, 1]) B.box('beam', x, y + 2.3, z + s * 1.35, 3.5, .13, .12, { grain: 'x', c: .6 }); B.box('beam', x, y + 2.42, z, .12, .12, 2.9, { grain: 'z', c: .6 }); pole(B, 'iron', x, y + 2.2, z, .16, .05, { rx: Math.PI / 2 }); pole(B, 'cloth', x + .15, y + 1.5, z, .013, 1.5, { tint: [.4, .34, .22] });
  for (let i = 0; i < 3; i++) B.box('cedar', x - .42 + i * .3, y + .83, z + .12, .26, .04, 1.35, { ry: .12, rz: i === 2 ? .3 : 0, grain: 'z', c: .7 });
}
/** The headman kept things: number plates, hubcaps, radios, off everything that ever came through. */
function hall(B, h) {
  const y = h.y + FLOOR, F = frame(34, 12, 0, 1, y); for (let i = 0; i < 12; i++) { const a = -1.5 + (i % 4) * .92, q = .95 + Math.floor(i / 4) * .32; F.box(B, 'iron', a, q, .05, .44, .22, .01, { rz: (rnd(i, 6) - .5) * .2, tint: [[.75, .78, .72], [.8, .7, .2], [.7, .74, .7]][i % 3] }); F.box(B, 'black', a, q, .058, .3, .06, .004); }
  for (let i = 0; i < 7; i++) B.geo('iron', new THREE.CylinderGeometry(.19, .21, .05, 20), 36.9 + rnd(i, 1) * .5, y + .04 + i * .055, 14.9 + rnd(i, 2) * .3, { rx: (rnd(i, 3) - .5) * .2, tint: [.8, .8, .8] });
  for (let i = 0; i < 30; i++) { const x = 32.4 + rnd(i, 1, 21) * 5.2, z = 12.3 + rnd(i, 2, 21) * 3.2; B.box('paper', x, y + .008 + i * .0004, z, .15, .002, .2, { ry: rnd(i, 3, 21) * 6, c: .5 + rnd(i, 5, 21) * .35 }); }
}
function lanterns(B, lamps) {
  for (const [x, z, on] of [[23.4, 41.4, 1], [33, 41.2, 0], [27.4, 17.2, 1], [12.6, 22.4, 1], [40.4, 32.4, 0]]) { const q = groundY(x, z); pole(B, 'stone', x, q + .09, z, .26, .18); pole(B, 'stone', x, q + .5, z, .095, .8); pole(B, 'stone', x, q + .94, z, .2, .11); for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) B.box('stone', x + a * .12, q + 1.14, z + b * .12, .065, .3, .065); B.geo('stone', new THREE.ConeGeometry(.35, .27, 6), x, q + 1.42, z, { uv: [1.4, .25] }); if (on) lamps.push({ x, y: q + 1.18, z, c: 0xff8a3a, i: 1.8, candle: 1 }); }
}
/** A dark, dried spill. */
function stains(scene, B) {
  const t = splatTex(), m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: .38, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), G = [], add = (F, a, y, w, h, r) => { const g = new THREE.PlaneGeometry(w, h); g.rotateZ(r); g.rotateY(F.ry); const [x, Y, z] = F.at(a, y, .045); G.push(g.translate(x, Y, z)); }, flat = (x, z, y, s, r) => { const g = new THREE.PlaneGeometry(s, s * .8, 1, 1); g.rotateX(-Math.PI / 2); g.rotateY(r); G.push(g.translate(x, y + .012, z)); };
  const y = h => h.y + FLOOR, [n, hallH, w, , e] = HOUSES; for (const [h, x, z, q, r] of [[hallH, 34.6, 13.4, 1.9, .4], [n, 22, 9.4, 1.5, 2], [w, 14, 27, 2, 1], [e, 44, 27.6, 1.6, 0]]) flat(x, z, y(h), q, r); flat(28.3, 71, groundY(28, 71), 2.4, 1.2);
  void B; for (const g of G) { g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.renderOrder = 1; o.receiveShadow = true; o.matrixAutoUpdate = false; scene.add(o); }
}
function rags(scene, T, sway) { for (const [x, z, y, w, h, a] of [[12.4, 21.6, 1.9, .5, .9, .4], [30.6, 21, 1.9, .4, .8, 1.4], [38.6, 33.4, 1.7, .55, 1, 0], [18.4, 30.2, 1.7, .5, .85, 1.2]]) { const g = new THREE.PlaneGeometry(w, h, 8, 10), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const v = (h / 2 - p.getY(k)) / h, u = p.getX(k) / w; p.setZ(k, Math.sin(u * 11 + x) * .04 * (v + .2)); if (v > .75) p.setY(k, p.getY(k) + Math.abs(Math.sin(u * 23 + x * 3)) * .3 * h * (v - .7)); } g.computeVertexNormals(); g.translate(0, -h / 2, 0); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: T.cloth.map, normalMap: T.cloth.normalMap, roughness: .85, color: 0x4a4238, side: THREE.DoubleSide })); o.position.set(x, floorY(x, z) + y, z); o.rotation.order = 'YXZ'; o.rotation.y = a; scene.add(o); if (z !== 78.6) { const R = []; for (const q of [-1, 1]) R.push(place(new THREE.CylinderGeometry(.018, .024, y + .35, 7), q * (w / 2 + .3), (y + .35) / 2 - .1, 0, 0, 0, q * .04)); R.push(place(new THREE.CylinderGeometry(.013, .015, w + 1, 7), 0, y, 0, 0, 0, Math.PI / 2 + .03)); const r = new THREE.Mesh(join(R), new THREE.MeshStandardMaterial({ map: T.beam.map, color: 0x9a8a68, roughness: .8 })); r.position.set(x, floorY(x, z), z); r.rotation.y = a; r.castShadow = true; scene.add(r); } /* a bamboo rail to hang washing on */ sway.push({ o, ax: 'x', amp: .16, sp: 1.2, ph: x }); } }

export function buildWorld(scene, M, T) {
  const B = new Batch(), root = new THREE.Group(), lamps = [], doors = [], sway = [], mass = (x, z) => isMass(tile(x, z)); scene.add(root);
  // map texture for shaders: r = roofed, g = standing water, b = open, a = height of the ground
  const px = new Uint8Array(W * H * 4); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const t = tile(x, z), k = (z * W + x) * 4, c = centre(x, z), f = t === '~' || tile(x, z) === 'c' ? 1 : t === ',' ? .55 : z > 42 && !inTunnel(t) ? .5 : 0; px[k] = isMass(t) || inTunnel(t) ? 255 : 0; px[k + 1] = f * 255; px[k + 2] = isMass(t) || inTunnel(t) ? 0 : 255; px[k + 3] = Math.round(Math.min(1, (t === '#' ? groundY(c.x, c.z) + .4 : groundY(c.x, c.z)) / 5) * 255); }
  const mt = new THREE.DataTexture(px, W, H); mt.magFilter = mt.minFilter = THREE.LinearFilter; mt.needsUpdate = true; U.uMap.value = mt; U.uMapSize.value.set(W * CELL, H * CELL); U.uNoise.value = T.noise;
  ground(scene, M); const trees = cedars(scene, M), reeds = grass(scene);

  // houses
  HOUSES[1].steep = .95; HOUSES[2].caved = [1.6, .5, 1.3]; HOUSES[4].board = true; HOUSES[4].steep = .55;
  for (const h of HOUSES) {
    if (h.ruin) { // only the sill, the corner stones and what the fire left
      const X0 = h.x0 * CELL, X1 = h.x1 * CELL, Z0 = h.z0 * CELL, Z1 = h.z1 * CELL; for (const [x, z, a, l] of [[(X0 + X1) / 2, Z0, 0, X1 - X0], [(X0 + X1) / 2, Z1, 0, X1 - X0], [X0, (Z0 + Z1) / 2, 1, Z1 - Z0], [X1, (Z0 + Z1) / 2, 1, Z1 - Z0]]) for (let i = 0; i < l; i++) if (rnd(i, x + z, 3) > .22) B.box('stone', x + (a ? 0 : i + .5 - l / 2), h.y + .05, z + (a ? i + .5 - l / 2 : 0), a ? .34 : .96, .2, a ? .96 : .34, { c: .5 + rnd(i, z) * .4, ry: (rnd(i, x) - .5) * .12 }); for (const [x, z] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1], [(X0 + X1) / 2, Z0]]) B.box('beam', x, h.y + .8, z, .17, 1.4 + rnd(x, z) * 1.1, .17, { tint: [.09, .08, .075], rz: (rnd(z, x) - .5) * .2, rx: (rnd(x, z, 4) - .5) * .15 });
      for (let i = 0; i < 7; i++) B.box('beam', X0 + 1 + rnd(i, 41) * 4, h.y + .13 + rnd(i, 45) * .1, Z0 + 1 + rnd(i, 42) * 4, .15, 1.6 + rnd(i, 43) * 1.8, .14, { rx: Math.PI / 2 - .05, ry: rnd(i, 44) * 6, tint: [.08, .07, .065] }); continue; }
    roof(B, scene, M, h);
    for (let cz = h.z0; cz < h.z1; cz++) for (let cx = h.x0; cx < h.x1; cx++) for (const [nx, nz] of DIRS) { if (mass(cx + nx, cz + nz)) continue; const F = frame((cx + .5 + nx * .5) * CELL, (cz + .5 + nz * .5) * CELL, nx, nz, h.y); if (tile(cx, cz) === 'd') { doorway(B, F); continue; } facade(B, F, cx, cz, nx, nz, 1, 1); B.quad('contact', [F.at(-1, .02, .8), F.at(1, .02, .8), F.at(1, .02, 0), F.at(-1, .02, 0)], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    for (let cz = h.z0; cz < h.z1; cz++) for (let cx = h.x0; cx < h.x1; cx++) { const t = tile(cx, cz); if (!isRoom(t)) continue; const c = centre(cx, cz), hole = h.caved && Math.hypot(c.x - (h.x0 + h.x1), c.z - (h.z0 + h.z1)) < 2.4; B.box('dry', c.x, h.y + .1, c.z, 2, .04, 2, { c: .3 }); if (t === 'r') B.box(h === HOUSES[4] ? 'board' : 'tatami', c.x, h.y + FLOOR - .03, c.z, 2, .06, 2, { uv: 2, grain: (cx + cz) & 1 && h !== HOUSES[4] ? 'x' : 'z', c: h === HOUSES[4] ? .55 : .8 });
      if (!hole) { B.box('board', c.x, h.y + 2.56, c.z, 2, .04, 2, { uv: 2, grain: 'x', c: .4 }); for (let i = -1; i < 2; i++) B.box('dry', c.x, h.y + 2.51, c.z + i * .66, 2, .06, .05, { grain: 'x', c: .45 }); } for (const [nx, nz] of DIRS) if (tile(cx + nx, cz + nz) === 'H') interior(B, cx, cz, nx, nz, t, h.y); }
  }
  for (const d of DOORS) { // half open, or off their runners
    const ry = Math.atan2(d.dx, d.dz), g = new THREE.Group(), h = HOUSES.find(q => d.cx >= q.x0 && d.cx < q.x1 && d.cz >= q.z0 && d.cz < q.z1); g.position.set(d.x - d.dx * .12, h.y + FLOOR, d.z - d.dz * .12); g.rotation.y = ry; const a = shojiLeaf(M), b = shojiLeaf(M); a.position.x = -.5; b.position.x = .5; b.position.z = -.04; b.rotation.z = (rnd(d.cx, d.cz) - .5) * .06; g.add(a, b); scene.add(g); doors.push({ x: d.x, z: d.z, a, b, open: 0, want: 0 });
    const F = frame(d.x, d.z, d.dx, d.dz, h.y); plaque(scene, F, 1.32, 1.72, rnd(d.cx, d.cz, 6) * 5 | 0); }

  // the pond
  { const w = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2), M.water); w.position.set(POOL.x, POOL.y - .13, POOL.z); w.renderOrder = 2; w.receiveShadow = false; scene.add(w); U.uWater.value = POOL.y - .13; for (const [x, z, a] of [[45, 18, 0], [45, 24, 0], [42, 21, 1], [48, 21, 1]]) for (let i = 0; i < 6; i++) B.box('stone', x + (a ? 0 : i - 2.5), groundY(x, 21) + .02, z + (a ? i - 2.5 : 0), a ? .3 : .97, .24, a ? .97 : .3, { c: .55 + rnd(i, x + z) * .4 }); for (let i = 0; i < 4; i++) B.box('beam', 43.4 + rnd(i, 61) * 3, POOL.y - .12 + rnd(i, 62) * .2, 19.4 + rnd(i, 63) * 3, .16, 1.8 + rnd(i, 64), .15, { rx: 1.35 + rnd(i, 65) * .3, ry: rnd(i, 66) * 6, tint: [.1, .09, .08] }); }
  tunnel(scene, B, M, lamps); const cans = wires(scene, M);
  graves(B); tools(B); well(B); hall(B, HOUSES[1]); lanterns(B, lamps); buildHides(B, (x, z, a, b) => frame(x, z, a, b), HIDES); stains(scene, B); rags(scene, T, sway);
  for (const [x, z, a] of [[8.8, 20.6, .4], [41, 34.2, 3.6], [22.2, 36.8, 2.6]]) kennel(B, x, landY(x, z), z, a); const crows = [[10.4, 33.2, .5], [36.4, 36.4, -.6], [22.4, 21.4, 2.2], [47.6, 31.6, -1.2]].map(([x, z, a], i) => scarecrow(scene, T, x, landY(x, z), z, a, i));
  for (const s of SPOTS) stand(B, s); const board = sign(scene, M, SIGN, signTex, 1.3, .96), law = sign(scene, M, LAW, lawTex, 1.7, 1.15, true);
  // your car, with its bonnet up; the white one, which waits out of sight; and a telephone box
  const car = makeCar(T, { color: 0x1d2c46, open: true, dark: true }); car.g.position.set(CAR.x, groundY(CAR.x, CAR.z), CAR.z); scene.add(car.g); B.quad('contact', [[CAR.x - 1.3, .015, CAR.z + 2.5], [CAR.x + 1.3, .015, CAR.z + 2.5], [CAR.x + 1.3, .015, CAR.z - 2.5], [CAR.x - 1.3, .015, CAR.z - 2.5]], [[0, 1], [1, 1], [1, 1], [0, 1]]);
  const ghostCar = makeCar(T, { color: 0xc9cdc9, rust: true }); ghostCar.g.visible = false; ghostCar.g.rotation.y = Math.PI; scene.add(ghostCar.g); const box = booth(scene, T, PHONE, groundY(PHONE.x, PHONE.z)); lamps.push(box.lamp, streetlamp(scene, T, 21.4, landY(21.4, 92.6), 92.6, -.1));
  B.build(M, root); root.updateMatrixWorld(true); lamps.push({ x: 33, y: HOUSES[1].y + 1.2, z: 13, c: 0xff8432, i: 1.7, candle: 1 }, { x: 14.8, y: HOUSES[2].y + 1.1, z: 28.6, c: 0xff8a3a, i: 1.3, candle: 1 });
  for (const l of lamps) if (l.candle) { const o = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 8).scale(1, 2.1, 1), new THREE.MeshBasicMaterial({ color: 0xffb060 })), g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBlob(), color: 0xff8a3a, transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending })); o.position.set(l.x, l.y - .06, l.z); g.position.copy(o.position); g.scale.setScalar(.55); scene.add(o, g); const c = new THREE.Mesh(new THREE.CylinderGeometry(.017, .021, .12, 8), new THREE.MeshStandardMaterial({ color: 0x9c8f76, roughness: .6, emissive: 0x3a1c08 })); c.position.set(l.x, l.y - .16, l.z); scene.add(c); }

  return { root, lamps, doors, sway, sign: board, law, trees, reeds, cans, car, ghostCar, box, crows, item: itemOf(T), part: k => partOf(T, k).clone() };
}
/** Something low for a thing to lie on, wherever a thing might lie. */
function stand(B, s) {
  const y = floorY(s.x, s.z), k = rnd(s.x, s.z, 51), F = frame(s.x, s.z, Math.sin(s.ry), Math.cos(s.ry), y); s.y = y + .33;
  if (isRoom(tileAt2(s.x, s.z))) { F.box(B, 'dry', 0, .3, 0, .5, .035, .34, { grain: 'x', c: .55 }); for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) F.box(B, 'dry', a * .21, .14, b * .13, .035, .28, .035, { c: .5 }); }
  else if (k < .5) { B.geo('cedar', new THREE.CylinderGeometry(.19, .15, .32, 16), s.x, y + .15, s.z, { uv: [3, .5], tint: [.6, .56, .5] }); for (const q of [.07, .24]) B.geo('iron', new THREE.TorusGeometry(.165 + q * .09, .008, 5, 20).rotateX(Math.PI / 2), s.x, y + q, s.z, {}); } else F.box(B, 'stone', 0, .13, 0, .52, .36, .4, { c: .8, uv: 1.2, rz: .02 });
}
const tileAt2 = (x, z) => tile(Math.floor(x / CELL), Math.floor(z / CELL));
function plaque(scene, F, a, y, i) { const t = plaqueTex(i), o = new THREE.Mesh(new THREE.BoxGeometry(.17, .52, .025), new THREE.MeshStandardMaterial({ map: t, roughness: .8 })); o.position.set(...F.at(a, y, .1)); o.rotation.set(0, F.ry, .06, 'YXZ'); scene.add(o); }
function sign(scene, M, SIGN, signTex, w = 1.42, h = 1.02, wood = false) {
  const g = new THREE.Group(), B = new Batch(), y = landY(SIGN.x, SIGN.z); for (const s of [-1, 1]) B.geo(wood ? 'dry' : 'iron', POLE.clone().scale(.035, 2.5, .035), s * w * .43, 1.05, -.03, { tint: [.8, .7, .62] }); for (const q of [.95, 1.95]) B.box(wood ? 'dry' : 'iron', 0, q, -.02, w * .95, .05, .03, { grain: 'x' }); B.build(M, g); g.traverse(o => { o.matrixAutoUpdate = true; });
  const plate = new THREE.PlaneGeometry(w, h, 14, 10), p = plate.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), Y = p.getY(i); p.setZ(i, .05 * Math.max(0, x - .35) ** 2 * 4 + .02 * Math.sin(x * 5 + Y * 3) - (Math.hypot(x + .3, Y - .2) < .12 ? .02 : 0)); } plate.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ map: signTex(0), roughness: wood ? .85 : .5, metalness: wood ? 0 : .15, alphaTest: .5 }), o = new THREE.Mesh(plate, m); o.position.set(0, 1.46, .02); o.castShadow = true; const back = new THREE.Mesh(plate, new THREE.MeshStandardMaterial({ color: 0x3b2013, roughness: .92, side: THREE.BackSide })); back.position.copy(o.position); g.add(o, back); g.position.set(SIGN.x, y, SIGN.z); g.rotation.set(-.05, SIGN.ry + .0, .09, 'YXZ'); scene.add(g); return { g, say: i => { m.map = signTex(i); } };
}
function itemOf(T) {
  const kinds = new Map(); return i => { const s = SPOTS[i], g = s.set === 5 ? flareOf() : partOf(T, s.set).clone(); g.position.set(s.x, s.y, s.z); g.rotation.y = s.ry + (rnd(i, 3) - .5) * .7; const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBlob(), color: s.set === 5 ? 0xff6a4a : 0xffd9a0, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending })); h.scale.setScalar(.7); h.position.y = .12; g.add(h); void kinds; return g; };
}
const flareOf = () => { const flare = new THREE.Group(), fm = new THREE.Mesh(new THREE.CylinderGeometry(.021, .021, .24, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8f1c12, roughness: .55, emissive: 0x330805 })), cap = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, .05, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb9b2a0, roughness: .5 })); fm.position.y = cap.position.y = .03; cap.position.x = .11; flare.add(fm, cap); return flare; };
