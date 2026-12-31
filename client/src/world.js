// Sakase: a village the pilgrim road goes round, built from the tile map. Everything here is made once and shared.
import * as THREE from 'three';
import { W, H, CELL, tile, isRoom, isMass, DOORS, HOUSES, FLOOR, groundY, floorY, SHRINE, MOTHER, BELL, STONE, TEMPLES, TORII, SIGN, RIVER, centre, HIDES, SPOTS, WIRES, GRAVES, brush } from '../../shared/map.js';
import { Batch } from './batch.js';
import { buildHides } from './hideaway.js';
import { U } from './materials.js';
import { L as FX, WAKE } from './fx.js';
import { signTex, plaqueTex, sprayTex, splatTex, glowBlob, stageTex } from './pictures.js';
import { partOf, foxfire, wayside, tube, afloat, hearth } from './props.js';
import { place, join, paint, loft, haft } from './shapes.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const EAVE = 2.75;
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
/** The river does not stop where you do. */
const flood = (x, z) => z > 67.9 && z < 74.2;
export function landY(x, z) {
  const h = HOUSE(x, z); if (h) return h.y; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), t = tile(cx, cz), g = groundY(x, z); if (flood(x, z)) return floorY(x, z) - (t === '#' ? .55 * smooth(67.9, 69.5, z) * smooth(74.2, 73, z) : 0);
  if (t !== '#') return floorY(x, z); const d = inland(x, z), n = soft(x * .45, z * .45); return g + (smooth(.1, 1.5, d) * 1.05 + Math.max(0, d - .5) * .42) * (.6 + n * .8) + (soft(x * 1.7, z * 1.7) - .5) * .45 * Math.min(1, d);
}
function ground(scene, M) {
  const S = .5, X0 = -6, Z0 = -4, nx = (W * CELL + 12) / S, nz = (H * CELL + 8) / S, P = [], C = [], T = [], I = [], wild = { '.': .3, X: .2, '~': .2, c: .55, ',': .85, r: .0, d: .1, H: .7, '#': 1.25 };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = X0 + i * S, z = Z0 + j * S; P.push(x, landY(x, z), z); T.push(x / 2.4, -z / 2.4); let w = 0, k = 0, near = 9; const u = x / CELL - .5, v = z / CELL - .5, a = Math.floor(u), b = Math.floor(v);
    for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const m = (p ? u - a : 1 - u + a) * (q ? v - b : 1 - v + b); w += m * (wild[tile(a + p, b + q)] ?? .1); k += m; } for (const h of HOUSES) near = Math.min(near, Math.hypot(Math.max(h.x0 * CELL - x, 0, x - h.x1 * CELL), Math.max(h.z0 * CELL - z, 0, z - h.z1 * CELL)));
    C.push((.62 + .38 * smooth(0, 1.1, near)) * (.86 + .22 * soft(x * .8, z * .8)), w / k, 0); if (i < nx && j < nz) { const n = j * (nx + 1) + i; I.push(n, n + nx + 1, n + 1, n + 1, n + nx + 1, n + nx + 2); }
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
  const spots = []; for (let cz = -2; cz < H + 2; cz++) for (let cx = -2; cx < W + 2; cx++) { if (tile(cx, cz) !== '#') continue; const x = (cx + .18 + rnd(cx, cz, 1) * .64) * CELL, z = (cz + .18 + rnd(cx, cz, 2) * .64) * CELL, d = inland(x, z); if (d < .62 || flood(x, z) || d > 5.4 || rnd(cx, cz, 3) > (d < 2.4 ? .78 : .62)) continue; spots.push({ x, z, y: landY(x, z) - .15, ry: rnd(cx, cz, 4) * 6.3, rx: (rnd(cx, cz, 5) - .5) * .05, rz: (rnd(cx, cz, 6) - .5) * .05, s: .78 + rnd(cx, cz, 8) * .55, h: .95 + rnd(cx, cz, 9) * .25, c: .7 + rnd(cx, cz, 10) * .5, d }); }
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
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if (tile(cx, cz) === '#' && DIRS.some(([a, b]) => open(cx + a, cz + b))) for (let i = 0; i < 5; i++) { const x = (cx + rnd(cx, cz + i, 11)) * CELL, z = (cz + rnd(cx + i, cz, 12)) * CELL, d = inland(x, z); if (d < .8) continue; L.push({ x, z, y: landY(x, z) - .04, ry: i * 1.7 + cx, s: .4 + rnd(cx + i, cz, 13) * .5, c: .55 + rnd(cx, cz + i, 14) * .5 }); }
  L.sort((a, b) => b.s - a.s); return strips(scene, g, m, L);
}
function roof(B, scene, M, h) {
  const X0 = h.x0 * CELL, X1 = h.x1 * CELL, Z0 = h.z0 * CELL, Z1 = h.z1 * CELL, along = X1 - X0 >= Z1 - Z0, xm = (X0 + X1) / 2, zm = (Z0 + Z1) / 2, L = (along ? X1 - X0 : Z1 - Z0) / 2, D = (along ? Z1 - Z0 : X1 - X0) / 2, over = .95, rise = D * (h.steep || .62), yE = h.y + EAVE - .12, NA = Math.round(L * 5), NB = 9, id = h.x0 * 3 + h.z0;
  const gone = (a, b, s) => { if (!h.caved) return false; const dx = a - h.caved[0], dz = b * s - h.caved[1]; return dx * dx + dz * dz * 1.7 < h.caved[2] * h.caved[2] * (.75 + .5 * soft(a * 3 + 9, b * 3 + s)); }, pt = (a, b, s, dn = 0) => { // b: 0 ridge .. 1 eave
    const w = (soft(a * 1.3 + id, b * 2 + s * 7) - .5) * .17, near = h.caved ? Math.exp(-((a - h.caved[0]) ** 2 + (b * s * D - h.caved[1] * D) ** 2) / (h.caved[2] ** 2 * 1.6)) : 0, y = yE + rise * (1 - b) + w * (1 - .4 * b) - (1 - (a / L) ** 2) * .1 * (1 - b) + Math.max(0, Math.abs(a / L) - .7) ** 2 * 2.2 * b * b - near * .5 - (b > 1 ? 0 : 0) + - Math.sin(b * Math.PI) * .16 - dn, o = s * b * (D + over); return along ? [xm + a, y, zm + o] : [xm + o, y, zm - a]; };
  const mat = 'kawara', LE = L + over * .8; for (const s of [-1, 1]) for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) {
    const a0 = -LE + i / NA * LE * 2, a1 = -LE + (i + 1) / NA * LE * 2, b0 = j / NB, b1 = (j + 1) / NB; if (gone((a0 + a1) / 2, (b0 + b1) / 2, s)) continue; const uv = (a, b) => [a / 1.7, -b * (D + over) / 1.5 + 9]; const q = [[a0, b1], [a1, b1], [a1, b0], [a0, b0]], up = (s > 0); const top = q.map(([a, b]) => pt(a, b, s)), U1 = q.map(([a, b]) => uv(a, b)), c = .55 + .45 * b0 + .15 * soft(a0 * 2, b0 * 4);
    B.quad(mat, up ? top : top.slice().reverse(), up ? U1 : U1.slice().reverse(), c); const und = q.map(([a, b]) => pt(a, b, s, .11)); B.quad(mat, up ? und.reverse() : und, up ? U1.slice().reverse() : U1, .32);
    if (j === NB - 1) { const e = [pt(a0, 1, s, .11), pt(a1, 1, s, .11), pt(a1, 1, s), pt(a0, 1, s)]; B.quad(mat, s > 0 ? e : e.slice().reverse(), [[a0, 0], [a1, 0], [a1, .3], [a0, .3]], .5); }
    if (i === 0 || i === NA - 1) { const a = i ? LE : -LE, e = [pt(a, b1, s, .11), pt(a, b0, s, .11), pt(a, b0, s), pt(a, b1, s)]; B.quad(mat, (s > 0) === !!i ? e.reverse() : e, [[b1, 0], [b0, 0], [b0, .3], [b1, .3]], .5); }
  }
  // ridge: a bundle held down by crossed poles; rafters that show wherever the straw has gone
  for (let i = 0; i < NA; i++) { const a = -LE + (i + .5) / NA * LE * 2; if (gone(a, .02, 1)) continue; const [x, y, z] = pt(a, 0, 1), W2 = LE * 2 / NA + .03; B.box(mat, x, y + .06, z, along ? W2 : .5, .22, along ? .5 : W2, { c: .55, uv: 1.4, grain: along ? 'x' : 'z' }); if (i === 0 || i === NA - 1) { const e = i ? 1 : -1; B.box('kawara', x + (along ? e * .1 : 0), y + .32, z - (along ? 0 : e * .1), along ? .16 : .5, .62, along ? .5 : .16, { c: .8, uv: .5 }); } }
  for (const s of [-1, 1]) for (let i = 0; i <= NA * 2; i++) { const a = -LE + i / (NA * 2) * LE * 2, n = 6; for (let j = 0; j < n; j++) { const p = pt(a, j / n, s, -.02), q = pt(a, (j + 1) / n, s, -.02), v = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), g = new THREE.CylinderGeometry(.045, .045, v.length(), 6, 1, true); g.rotateX(Math.PI / 2); g.lookAt(v); B.geo('kawara', g, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, { tint: [.8, .8, .8], uv: .4 }); } } // the round tiles
  for (let i = 0; i <= Math.round(L * 1.6); i++) { const a = -L + .1 + i / Math.round(L * 1.6) * (L * 2 - .2); for (const s of [-1, 1]) { if (h.caved && gone(a, .5, s) && rnd(i, id) < .6) continue; const p = pt(a, .02, s, .36), q = pt(a, .96, s, .36), v = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), len = v.length(), g = new THREE.CylinderGeometry(.045, .055, len, 6); g.rotateX(Math.PI / 2); g.lookAt(v); B.geo('dry', g, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, { tint: [.5, .5, .5] }); } }
  for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const k = (i + .5) / 6 * 2 - 1, y = rise * (1 - Math.abs(k)) - .3, F = along ? frame(xm + e * (L - .04), zm, e, 0, yE) : frame(xm, zm + e * (L - .04), 0, e, yE); if (y > .05 && rnd(i, id + e) > .12) F.box(B, 'plaster', k * D, y / 2 + .05, 0, D / 3 + .002, y, .04, { c: .75 }); }
  if (h.caved) { const a = h.caved[0], o = h.caved[1] * D, [cx, cz] = along ? [xm + a, zm + o] : [xm + o, zm - a]; for (let i = 0; i < 6; i++) B.box('beam', cx + (rnd(i, 1, id) - .5) * 2.2, h.y + .55 + rnd(i, 2, id) * .9, cz + (rnd(i, 3, id) - .5) * 1.8, .11, 1.7 + rnd(i, 4, id) * 1.5, .1, { rx: .8 + rnd(i, 5, id) * .6, ry: rnd(i, 6, id) * 6, c: .55 }); for (let i = 0; i < 5; i++) { const g = new THREE.SphereGeometry(.5 + rnd(i, 7, id) * .35, 14, 8), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) * .38 + (rnd(k, i, id) - .5) * .1); g.computeVertexNormals(); B.geo('kawara', g, cx + (rnd(i, 8, id) - .5) * 1.9, h.y + .36, cz + (rnd(i, 9, id) - .5) * 1.5, { uv: 2, tint: [.8, .8, .8] }); } }
}
/** A hipped, tiled roof with lifted corners over anything rectangular. hx, hz: half sizes at the eaves. */
function roofOver(B, x, z, hx, hz, y, rise, top = .45) {
  const N = 8, R = 6, lift = (u, b) => Math.max(0, Math.abs(u) - .55) ** 2 * 2.6 * b * b, pt = (side, u, b) => { const k = top + (1 - top) * b, bend = Math.sin(b * Math.PI) * -.1 * rise, Y = y + rise * (1 - b) + bend + lift(u, b); const X = hx * (side < 2 ? u * k + 0 : (side === 2 ? 1 : -1) * k), Z = hz * (side < 2 ? (side ? -1 : 1) * k : -u * k * 1); return [x + (side < 2 && !top ? u * (hx - hz * (1 - b)) : side > 1 && !top ? (side === 2 ? 1 : -1) * (hx - hz * (1 - b)) : X), Y, z + Z]; };
  for (let s = 0; s < 4; s++) for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const u0 = i / N * 2 - 1, u1 = (i + 1) / N * 2 - 1, b0 = j / R, b1 = (j + 1) / R, q = [pt(s, u0, b1), pt(s, u1, b1), pt(s, u1, b0), pt(s, u0, b0)], f = s === 1 ? [q[1], q[0], q[3], q[2]] : s === 3 ? [q[1], q[0], q[3], q[2]] : q, w2 = s < 2 ? hx : hz; B.quad('kawara', f, [[u0 * w2 / 1.6, -b1 * hz / 1.6], [u1 * w2 / 1.6, -b1 * hz / 1.6], [u1 * w2 / 1.6, -b0 * hz / 1.6], [u0 * w2 / 1.6, -b0 * hz / 1.6]], .5 + .35 * b0); if (j === R - 1) { const e = f.slice(0, 2), d = p => [p[0], p[1] - .16, p[2]]; B.quad('dry', [d(e[0]), d(e[1]), e[1], e[0]], [[0, 0], [1, 0], [1, .1], [0, .1]], .5); } }
}
function graves(B) {
  for (const g of GRAVES) { const y = groundY(g.x, g.z), ry = (g.k - .5) * .7, fall = g.k > .82, t = g.k * 7 % 1, h = .52 + t * .5; B.box('stone', g.x, y + .06, g.z, .62, .22, .56, { ry, c: .7, uv: 1.3 }); B.box('stone', g.x, y + .22, g.z, .46, .16, .42, { ry, c: .8, uv: 1.1 });
    if (fall) B.box('stone', g.x + .1, y + .16, g.z + .62, .27, h, .25, { rx: 1.42, ry, c: .85, uv: 1.2 }); else { B.box('stone', g.x, y + .3 + h / 2, g.z, .27, h, .25, { ry, rz: (t - .5) * .16, rx: (g.k - .4) * .12, c: .9, uv: 1.2 }); B.geo('stone', new THREE.ConeGeometry(.19, .09, 4).rotateY(Math.PI / 4), g.x, y + .33 + h, g.z, { ry, rz: (t - .5) * .16 }); }
    if (t > .35) for (let i = 0; i < 3; i++) B.box('dry', g.x + (i - 1) * .1 + .02, y + .75, g.z - .36, .075, 1.5 + rnd(i, g.x) * .3, .014, { ry, rz: (rnd(i, g.z) - .5) * .32, c: .42 + rnd(i, g.x, 4) * .3 }); }
}
/** Dead branches across the path. */
function sticks(B) { WIRES.forEach((w, n) => { const L = w.x1 - w.x0; for (let i = 0; i < L * 11; i++) { const x = w.x0 + .1 + rnd(i, n, 71) * (L - .2), z = w.z0 + .15 + rnd(i, n, 72) * (w.z1 - w.z0 - .3), l = .35 + rnd(i, n, 73) * .95, r = .006 + rnd(i, n, 74) ** 2 * .017; if (tile(Math.floor(x / CELL), Math.floor(z / CELL)) === '#') continue; B.geo('dry', new THREE.CylinderGeometry(r * .5, r, l, 5), x, groundY(x, z) + .03 + rnd(i, n, 75) * .09, z, { rx: 1.57 + (rnd(i, n, 76) - .5) * .35, ry: rnd(i, n, 77) * 6.28, tint: [.95, .9, .82], uv: [.3, 1] }); } }); }
function lanterns(B, lamps) {
  for (const [x, z, on] of [[25, 45.6, 1], [31.2, 45.2, 1], [22.4, 21.6, 1], [33.8, 21.4, 0], [15, 48.2, 0], [41.2, 47.6, 1], [25.2, 60.2, 0], [31, 60.4, 1], [19.8, 17.4, 1], [35.6, 17, 1]]) { const q = groundY(x, z); pole(B, 'stone', x, q + .09, z, .26, .18); pole(B, 'stone', x, q + .5, z, .095, .8); pole(B, 'stone', x, q + .94, z, .2, .11); for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) B.box('stone', x + a * .12, q + 1.14, z + b * .12, .065, .3, .065); B.geo('stone', new THREE.ConeGeometry(.35, .27, 6), x, q + 1.42, z, { uv: [1.4, .25] }); if (on) lamps.push({ x, y: q + 1.18, z, c: 0xff8a3a, i: 1.8, candle: 1 }); }
}
/** The gate on the road up from the river. Two guardians used to stand in it. */
function sanmon(B) {
  const [[x, z, w, h]] = TORII, y = groundY(x, z); for (const s of [-1, 1]) { for (const o of [-.75, .75]) { B.box('beam', x + s * w, y + h / 2, z + o, .24, h, .24, { c: .8, foot: .6 }); B.box('stone', x + s * w, y + .06, z + o, .46, .2, .46, { c: .8 }); } B.box('beam', x + s * w, y + h - .5, z, .16, .2, 2.1, { grain: 'z', c: .7 }); B.box('beam', x + s * w, y + .9, z, .12, .14, 1.6, { grain: 'z', c: .7 }); }
  for (const o of [-.75, .75]) { B.box('beam', x, y + h - .12, z + o, w * 2 + 1.1, .26, .22, { grain: 'x', c: .75 }); B.box('beam', x, y + h - .62, z + o, w * 2 + .5, .16, .14, { grain: 'x', c: .7 }); } for (let i = 0; i < 9; i++) B.box('dry', x - w - .3 + i * (w * 2 + .6) / 8, y + h + .1, z, .1, .13, 3, { grain: 'z', c: .55 }); roofOver(B, x, z, w + 1.15, 1.75, y + h + .2, 1.25, 0);
}
/** The bell of the village, in its frame. */
function belfry(B, scene) {
  const y = groundY(BELL.x, BELL.z), { x, z } = BELL; for (const s of [-1, 1]) { B.geo('beam', new THREE.CylinderGeometry(.07, .09, 2.5, 9), x + s * .62, y + 1.15, z, { rz: s * .09 }); B.box('stone', x + s * .72, y + .04, z, .3, .16, .3, { c: .8 }); } B.box('beam', x, y + 2.3, z, 1.7, .15, .15, { grain: 'x' }); B.box('beam', x, y + 1.95, z, 1.25, .08, .1, { grain: 'x' }); roofOver(B, x, z, 1.15, .62, y + 2.42, .46, 0);
  const g = new THREE.Group(), bronze = new THREE.MeshStandardMaterial({ color: 0x51604c, metalness: .7, roughness: .48 }), add = (q, dy) => { const o = new THREE.Mesh(q, bronze); o.position.y = dy; o.castShadow = o.receiveShadow = true; g.add(o); }; g.position.set(x, y + 2.22, z); add(new THREE.LatheGeometry([[0, .02], [.09, .012], [.165, -.05], [.19, -.14], [.20, -.44], [.215, -.60], [.245, -.68], [.245, -.72], [.21, -.72], [.17, -.5], [.15, -.1], [0, -.05]].map(p => new THREE.Vector2(...p)), 34), -.12); for (const q of [-.22, -.52, -.66]) add(new THREE.TorusGeometry(q === -.22 ? .197 : q === -.52 ? .207 : .24, .007, 6, 34).rotateX(Math.PI / 2), q - .1); add(new THREE.TorusGeometry(.045, .014, 7, 16), -.08); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; const k = new THREE.SphereGeometry(.013, 7, 5); k.translate(Math.sin(a) * .195, -.30 - (i % 3) * .035, Math.cos(a) * .195); add(k, 0); } scene.add(g); return g;
}
/** Where she sits: a square of ground roped off, a fire that has been fed for sixteen years, and what she gave it. */
function altar(B, scene, lamps, sway) {
  const { x, z } = SHRINE, y = groundY(x, z); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; B.geo('rock', new THREE.IcosahedronGeometry(.17, 1), x + Math.sin(a) * .58, y + .06, z + Math.cos(a) * .58, { ry: a * 3, tint: [.42, .40, .38], uv: 1.2 }); } for (let i = 0; i < 9; i++) B.box('beam', x + (rnd(i, 1, 5) - .5) * .5, y + .16 + i * .028, z + (rnd(i, 2, 5) - .5) * .5, .075, .85, .07, { rx: 1.45 + rnd(i, 3) * .25, ry: i * 1.9, tint: [.10, .085, .075] });
  lamps.push({ x, y: y + .75, z, c: 0xff7a2c, i: 4.2, own: true, fire: 1 }); const P = [[-2.3, -2.2], [2.3, -2.2], [2.3, 3.1], [-2.3, 3.1]]; void sway; P.forEach(([a, b], i) => { const X = x + a, Z = z + b, q = groundY(X, Z); B.geo('dry', new THREE.CylinderGeometry(.028, .036, 2.1, 8), X, q + 1, Z, { rz: (rnd(i, 7) - .5) * .06, tint: [.8, .85, .6] }); });
  const rope = [], paper = []; for (let i = 0; i < 4; i++) { if (i === 2) continue; const [a, b] = P[i], [c, d] = P[(i + 1) % 4], L = 12; for (let k = 0; k < L; k++) { const t = k / L, u = (k + 1) / L, q = v => new THREE.Vector3(x + a + (c - a) * v, y + 1.72 - Math.sin(v * Math.PI) * .2, z + b + (d - b) * v), p0 = q(t), p1 = q(u), v = p1.clone().sub(p0), g = new THREE.CylinderGeometry(.013, .013, v.length() + .01, 6).rotateX(Math.PI / 2); g.lookAt(v); rope.push(g.translate((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2)); if (k % 2) for (let s = 0; s < 3; s++) paper.push(new THREE.PlaneGeometry(.055, .10).rotateY(Math.atan2(v.x, v.z) + Math.PI / 2).translate(p0.x + (s - 1) * .022, p0.y - .06 - s * .085, p0.z)); } }
  const r = new THREE.Mesh(join(rope.map(q => paint(q, 1, 1, 1))), new THREE.MeshStandardMaterial({ color: 0x8d7a4e, roughness: .9 })), pp = new THREE.Mesh(join(paper.map(q => paint(q, 1, 1, 1))), new THREE.MeshStandardMaterial({ color: 0xb8b6aa, roughness: .9, side: THREE.DoubleSide })); r.castShadow = pp.castShadow = true; scene.add(r, pp);
  for (let i = 0; i < 16; i++) { const a = -1.5 + i * .2, R = 1.55 + (i % 3) * .2, X = x + Math.sin(a) * R * -1, Z = z - Math.cos(a) * R * .9, h = .5 + rnd(i, 9) * .5; B.box('dry', X, groundY(X, Z) + h / 2, Z, .10, h, .018, { ry: a + .2 * rnd(i, 4), rz: (rnd(i, 5) - .5) * .25, c: .55 + rnd(i, 6) * .4 }); } // one for every year
}
/** Inside each hall: a step for Kannon, an offering box, two candles, and what people have left. */
function halls(B, scene, lamps) {
  const tex = new THREE.MeshStandardMaterial({ roughness: .8 }); for (const t of TEMPLES) { const y = floorY(t.x, t.z + .6); B.box('stone', t.x, y + .13, t.z, 1.05, .28, .95, { c: .85, uv: 1.4 }); B.box('beam', t.x, y + .2, t.z + 1.02, .95, .36, .3, { grain: 'x', c: .7 }); for (let i = 0; i < 6; i++) B.box('dry', t.x, y + .39, t.z + .91 + i * .044, .9, .02, .02, { grain: 'x', c: .8 });
    for (const s of [-1, 1]) { B.box('dry', t.x + s * .72, y + .28, t.z + .3, .2, .56, .2, { c: .6 }); lamps.push({ x: t.x + s * .72, y: y + .82, z: t.z + .3, c: 0xff8a3a, i: s > 0 ? 1.5 : .9, candle: 1 }); } for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1; B.box('paper', t.x + s * (1.86 + rnd(i, t.k) * .0), y + .9 + rnd(i, t.k, 3) * 1.1, t.z - .4 + rnd(i, t.k, 4) * 2.4, .012, .24, .07, { c: .8, rx: (rnd(i, t.k, 5) - .5) * .2 }); }
    const m = tex.clone(); m.map = stageTex(t.k); const o = new THREE.Mesh(new THREE.BoxGeometry(1.3, .46, .05), m); const h = HOUSES.find(q => t.x > q.x0 * CELL && t.x < q.x1 * CELL && t.z > q.z0 * CELL && t.z < q.z1 * CELL), d = DOORS.find(q => q.cz === h.z1 - 1 && q.cx >= h.x0 && q.cx < h.x1); o.position.set(d.x, h.y + 2.56, d.z + .16); o.rotation.x = .16; o.castShadow = true; scene.add(o); } // the name over the door
}
/** Water, the stones along it, and a flat boat that has not crossed for a long time. */
function river(B, scene, M) {
  const w = new THREE.Mesh(new THREE.PlaneGeometry(76, 6.9).rotateX(-Math.PI / 2), M.water); w.position.set(28, RIVER, 71.1); w.renderOrder = 2; w.receiveShadow = false; scene.add(w); U.uWater.value = RIVER;
  for (let i = 0; i < 74; i++) { const far = i % 3 === 0, x = -4 + rnd(i, 71) * 64, z = far ? 73.6 + rnd(i, 72) * .8 : 67.7 + rnd(i, 72) * .9; if (!far && Math.abs(x - 28) < 7 && i % 4) continue; const s = .5 + rnd(i, 73) * .9; if (!far && Math.abs(x - 28) < 14 && s > .75) continue; B.geo('rock', new THREE.IcosahedronGeometry(.34, 1), x, landY(x, z) + .03, z, { ry: i, s, tint: [.55, .58, .56], uv: 1.4 }); }
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const z = 68.2 + i * .48, x = 28 + s * (14.35 + rnd(i, s + 5) * .5); B.geo('rock', new THREE.IcosahedronGeometry(.55, 1), x, RIVER - .05 + rnd(i, 4) * .15, z, { ry: i * 2, s: .8 + rnd(i, 75) * .7, tint: [.5, .54, .52], uv: 1.6 }); }
  const bx = 21.4, bz = 68.7, a = .22; for (const s of [-1, 1]) B.box('cedar', bx - Math.sin(a) * s * .5, .12, bz + Math.cos(a) * s * .5 - .2, 4.2, .36, .05, { ry: a, grain: 'x', rx: s * .22, c: .7 }); B.box('cedar', bx, -.03, bz - .2, 4.1, .05, .95, { ry: a, grain: 'x', c: .6 }); for (const s of [-1, 1]) B.box('cedar', bx + Math.cos(a) * s * 2.1, .13, bz - Math.sin(a) * s * 2.1 - .2, .05, .34, .95, { ry: a, c: .6, rz: s * -.35 });
}
/** The markers that tell a pilgrim which way to walk. Every one of them has been turned about. */
function markers(B) { for (const [x, z, a] of [[26.2, 55.4, .3], [21, 36.8, 1.4], [36.6, 35, -1.2], [16.4, 30.6, .4], [40, 30.4, -.5], [24.4, 11.4, .2]]) { const y = groundY(x, z); B.box('stone', x, y + .42, z, .2, .95, .18, { ry: a, rz: (rnd(x, z) - .5) * .12, c: .85, uv: 1 }); B.geo('stone', new THREE.ConeGeometry(.145, .1, 4).rotateY(Math.PI / 4), x, y + .94, z, { ry: a }); } }
export function buildWorld(scene, M, T) {
  const B = new Batch(), root = new THREE.Group(), lamps = [], doors = [], sway = [], mass = (x, z) => isMass(tile(x, z)); scene.add(root);
  // map texture for shaders: r = roofed, g = standing water, b = open, a = height of the ground
  const px = new Uint8Array(W * H * 4); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const t = tile(x, z), k = (z * W + x) * 4, c = centre(x, z), f = t === '~' || t === 'X' && z > 30 ? 1 : t === ',' || t === 'c' ? .55 : .34; px[k] = isMass(t) ? 255 : 0; px[k + 1] = f * 255; px[k + 2] = isMass(t) ? 0 : 255; px[k + 3] = Math.round(Math.min(1, (t === '#' ? groundY(c.x, c.z) + .4 : floorY(c.x, c.z)) / 5) * 255); }
  const mt = new THREE.DataTexture(px, W, H); mt.magFilter = mt.minFilter = THREE.LinearFilter; mt.needsUpdate = true; U.uMap.value = mt; U.uMapSize.value.set(W * CELL, H * CELL); U.uNoise.value = T.noise;
  ground(scene, M); const trees = cedars(scene, M), reeds = grass(scene);

  // houses
  for (const h of HOUSES) {
    roof(B, scene, M, h);
    for (let cz = h.z0; cz < h.z1; cz++) for (let cx = h.x0; cx < h.x1; cx++) for (const [nx, nz] of DIRS) { if (mass(cx + nx, cz + nz)) continue; const F = frame((cx + .5 + nx * .5) * CELL, (cz + .5 + nz * .5) * CELL, nx, nz, h.y); if (tile(cx, cz) === 'd') { doorway(B, F); continue; } facade(B, F, cx, cz, nx, nz, 1, 1); B.quad('contact', [F.at(-1, .02, .8), F.at(1, .02, .8), F.at(1, .02, 0), F.at(-1, .02, 0)], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    for (let cz = h.z0; cz < h.z1; cz++) for (let cx = h.x0; cx < h.x1; cx++) { const t = tile(cx, cz); if (!isRoom(t)) continue; const c = centre(cx, cz), hole = h.caved && Math.hypot(c.x - (h.x0 + h.x1), c.z - (h.z0 + h.z1)) < 2.4; B.box('dry', c.x, h.y + .1, c.z, 2, .04, 2, { c: .3 }); if (t === 'r') B.box(true ? 'board' : 'tatami', c.x, h.y + FLOOR - .03, c.z, 2, .06, 2, { uv: 2, grain: (cx + cz) & 1 && false ? 'x' : 'z', c: true ? .55 : .8 });
      if (!hole) { B.box('board', c.x, h.y + 2.56, c.z, 2, .04, 2, { uv: 2, grain: 'x', c: .4 }); for (let i = -1; i < 2; i++) B.box('dry', c.x, h.y + 2.51, c.z + i * .66, 2, .06, .05, { grain: 'x', c: .45 }); } for (const [nx, nz] of DIRS) if (tile(cx + nx, cz + nz) === 'H') interior(B, cx, cz, nx, nz, t, h.y); }
  }
  for (const d of DOORS) { // half open, or off their runners
    const ry = Math.atan2(d.dx, d.dz), g = new THREE.Group(), h = HOUSES.find(q => d.cx >= q.x0 && d.cx < q.x1 && d.cz >= q.z0 && d.cz < q.z1); g.position.set(d.x - d.dx * .12, h.y + FLOOR, d.z - d.dz * .12); g.rotation.y = ry; const a = shojiLeaf(M), b = shojiLeaf(M); a.position.x = -.5; b.position.x = .5; b.position.z = -.04; b.rotation.z = (rnd(d.cx, d.cz) - .5) * .06; g.add(a, b); scene.add(g); doors.push({ x: d.x, z: d.z, a, b, open: 0, want: 0 });
    const F = frame(d.x, d.z, d.dx, d.dz, h.y); plaque(scene, F, 1.32, 1.72, TEMPLES.findIndex(t => t.x > h.x0 * CELL && t.x < h.x1 * CELL && t.z > h.z0 * CELL && t.z < h.z1 * CELL)); }

  { const h = HOUSES[0]; void h; }
  river(B, scene, M); sanmon(B); markers(B); const bell = belfry(B, scene); altar(B, scene, lamps, sway); halls(B, scene, lamps); graves(B); sticks(B); lanterns(B, lamps); buildHides(B, (x, z, a, b) => frame(x, z, a, b), HIDES);
  const god = wayside(scene, T, STONE.x, groundY(STONE.x, STONE.z), STONE.z, .9), fire = foxfire(scene), boats = afloat(scene), hearthFire = hearth(scene, SHRINE.x, groundY(SHRINE.x, SHRINE.z), SHRINE.z); lamps.push(god.lamp, fire.lamp, ...fire.lamps, ...boats.lamps); void MOTHER;
  for (const s of SPOTS) stand(B, s); const board = sign(scene, M, SIGN, signTex, 1.3, .96, true); B.build(M, root); root.updateMatrixWorld(true);
  for (const l of lamps) if (l.candle) { const o = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 8).scale(1, 2.1, 1), new THREE.MeshBasicMaterial({ color: 0xffb060 })), g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBlob(), color: 0xff8a3a, transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending })); o.position.set(l.x, l.y - .06, l.z); g.position.copy(o.position); g.scale.setScalar(.55); scene.add(o, g); const c = new THREE.Mesh(new THREE.CylinderGeometry(.017, .021, .12, 8), new THREE.MeshStandardMaterial({ color: 0x9c8f76, roughness: .6, emissive: 0x3a1c08 })); c.position.set(l.x, l.y - .16, l.z); scene.add(c); }

  return { root, lamps, doors, sway, sign: board, trees, reeds, bell, god, fire, boats, hearth: hearthFire, item: itemOf(T), part: k => partOf(T, k) };
}
/** Something low for a thing to lie on, wherever a thing might lie. */
function stand(B, s) {
  const y = floorY(s.x, s.z), k = rnd(s.x, s.z, 51), F = frame(s.x, s.z, Math.sin(s.ry), Math.cos(s.ry), y); s.y = y + .33;
  if (isRoom(tile(Math.floor(s.x / CELL), Math.floor(s.z / CELL)))) { F.box(B, 'dry', 0, .3, 0, .5, .035, .34, { grain: 'x', c: .55 }); for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) F.box(B, 'dry', a * .21, .14, b * .13, .035, .28, .035, { c: .5 }); }
  else if (k < .5) { B.geo('cedar', new THREE.CylinderGeometry(.19, .15, .32, 16), s.x, y + .15, s.z, { uv: [3, .5], tint: [.6, .56, .5] }); for (const q of [.07, .24]) B.geo('iron', new THREE.TorusGeometry(.165 + q * .09, .008, 5, 20).rotateX(Math.PI / 2), s.x, y + q, s.z, {}); } else F.box(B, 'stone', 0, .13, 0, .52, .36, .4, { c: .8, uv: 1.2, rz: .02 });
}
function plaque(scene, F, a, y, i) { const t = plaqueTex(i), o = new THREE.Mesh(new THREE.BoxGeometry(.17, .52, .025), new THREE.MeshStandardMaterial({ map: t, roughness: .8 })); o.position.set(...F.at(a, y, .1)); o.rotation.set(0, F.ry, .06, 'YXZ'); scene.add(o); }
function sign(scene, M, SIGN, signTex, w = 1.42, h = 1.02, wood = false) {
  const g = new THREE.Group(), B = new Batch(), y = landY(SIGN.x, SIGN.z); for (const s of [-1, 1]) B.geo(wood ? 'dry' : 'iron', POLE.clone().scale(.035, 2.5, .035), s * w * .43, 1.05, -.03, { tint: [.8, .7, .62] }); for (const q of [.95, 1.95]) B.box(wood ? 'dry' : 'iron', 0, q, -.02, w * .95, .05, .03, { grain: 'x' }); B.build(M, g); g.traverse(o => { o.matrixAutoUpdate = true; });
  const plate = new THREE.PlaneGeometry(w, h, 14, 10), p = plate.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), Y = p.getY(i); p.setZ(i, .05 * Math.max(0, x - .35) ** 2 * 4 + .02 * Math.sin(x * 5 + Y * 3) - (Math.hypot(x + .3, Y - .2) < .12 ? .02 : 0)); } plate.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ map: signTex(0), roughness: wood ? .85 : .5, metalness: wood ? 0 : .15, alphaTest: .5 }), o = new THREE.Mesh(plate, m); o.position.set(0, 1.46, .02); o.castShadow = true; const back = new THREE.Mesh(plate, new THREE.MeshStandardMaterial({ color: 0x3b2013, roughness: .92, side: THREE.BackSide })); back.position.copy(o.position); g.add(o, back); g.position.set(SIGN.x, y, SIGN.z); g.rotation.set(-.05, SIGN.ry + .0, .09, 'YXZ'); scene.add(g); return { g, say: i => { m.map = signTex(i); } };
}
function itemOf(T) {
  const kinds = new Map(); return i => { const s = SPOTS[i], g = s.set === 5 ? flareOf() : partOf(T, s.set); g.position.set(s.x, s.y, s.z); g.rotation.y = s.ry + (rnd(i, 3) - .5) * .7; const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBlob(), color: s.set === 5 ? 0xff6a4a : 0xffd9a0, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending })); h.scale.setScalar(.7); h.position.y = .12; g.add(h); void kinds; return g; };
}
const flareOf = () => { const flare = new THREE.Group(), fm = new THREE.Mesh(new THREE.CylinderGeometry(.021, .021, .24, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8f1c12, roughness: .55, emissive: 0x330805 })), cap = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, .05, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb9b2a0, roughness: .5 })); fm.position.y = cap.position.y = .03; cap.position.x = .11; flare.add(fm, cap); return flare; };
