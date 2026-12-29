// Pillar 1: the mountain and the village on it, built from the tile map. Everything here is made once and shared.
import * as THREE from 'three';
import { W, H, CELL, tile, isRoom, isMass, DOORS, HOUSES, groundY, floorY, FLOOR, POOL, WELL, POSTS, TORII_Z, GATE_X, SIGN, centre, HIDES, SPOTS, PILES, GRAVES, brush } from '../../shared/map.js';
import { Batch } from './batch.js';
import { buildHides } from './hideaway.js';
import { U } from './materials.js';
import { L as FX, WAKE } from './fx.js';
import { signTex, plaqueTex, pageTex, sprayTex, splatTex, glowBlob } from './pictures.js';
import { skull, longBone, ribs, axeHead, haft, place, join, paint, loft } from './shapes.js';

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
export function landY(x, z) {
  const h = HOUSE(x, z), g = groundY(x, z); if (h) return h.y + (h.ruin ? .05 : 0); const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), t = tile(cx, cz);
  if (t === '~') { let e = 9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (tile(cx + a, cz + b) !== '~') { const x0 = (cx + a) * CELL, z0 = (cz + b) * CELL; e = Math.min(e, Math.hypot(x - Math.max(x0, Math.min(x, x0 + CELL)), z - Math.max(z0, Math.min(z, z0 + CELL)))); } return g - .34 * smooth(0, .25, e); }
  if (t !== '#') return g; const d = inland(x, z), road = smooth(60, 74, z), n = soft(x * .45, z * .45); // road: cut deep into the slope, with a ditch along its foot
  return g - road * .26 * Math.sin(Math.min(1, d / .7) * Math.PI) + (smooth(.1, 1.5, d) * (1.05 + road * .8) + Math.max(0, d - .5) * (.42 + road * .22)) * (.6 + n * .8) + (soft(x * 1.7, z * 1.7) - .5) * .4 * Math.min(1, d);
}
function ground(scene, M) {
  const S = .5, X0 = -6, Z0 = -4, nx = (W * CELL + 12) / S, nz = (H * CELL + 8) / S, P = [], C = [], T = [], I = [], wild = { '.': .02, X: .05, s: .3, ',': .62, c: .5, '~': .1, W: 0, o: .35, '#': 1.1 };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = X0 + i * S, z = Z0 + j * S; P.push(x, landY(x, z), z); T.push(x / 2.4, -z / 2.4); let w = 0, k = 0, near = 9; const u = x / CELL - .5, v = z / CELL - .5, a = Math.floor(u), b = Math.floor(v);
    for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const m = (p ? u - a : 1 - u + a) * (q ? v - b : 1 - v + b); w += m * (wild[tile(a + p, b + q)] ?? .1); k += m; } for (const h of HOUSES) if (!h.ruin) near = Math.min(near, Math.hypot(Math.max(h.x0 * CELL - x, 0, x - h.x1 * CELL), Math.max(h.z0 * CELL - z, 0, z - h.z1 * CELL)));
    C.push((.62 + .38 * smooth(0, 1.1, near)) * (.86 + .22 * soft(x * .8, z * .8)), w / k, smooth(58, 72, z)); if (i < nx && j < nz) { const n = j * (nx + 1) + i; I.push(n, n + nx + 1, n + 1, n + 1, n + nx + 1, n + nx + 2); }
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
  const spots = []; for (let cz = -2; cz < H + 2; cz++) for (let cx = -2; cx < W + 2; cx++) { if (tile(cx, cz) !== '#') continue; const x = (cx + .18 + rnd(cx, cz, 1) * .64) * CELL, z = (cz + .18 + rnd(cx, cz, 2) * .64) * CELL, d = inland(x, z); if (d < .62 || d > 5.4 || rnd(cx, cz, 3) > (d < 2.4 ? .78 : .62)) continue; spots.push({ x, z, y: landY(x, z) - .15, ry: rnd(cx, cz, 4) * 6.3, rx: (rnd(cx, cz, 5) - .5) * .05, rz: (rnd(cx, cz, 6) - .5) * .05, s: .78 + rnd(cx, cz, 8) * .55, h: .95 + rnd(cx, cz, 9) * .25, c: .7 + rnd(cx, cz, 10) * .5, d }); }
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
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if (tile(cx, cz) === '#' && DIRS.some(([a, b]) => open(cx + a, cz + b))) for (let i = 0; i < 5; i++) { const x = (cx + rnd(cx, cz + i, 11)) * CELL, z = (cz + rnd(cx + i, cz, 12)) * CELL, d = inland(x, z); if (d < .25) continue; L.push({ x, z, y: landY(x, z) - .04, ry: i * 1.7 + cx, s: .4 + rnd(cx + i, cz, 13) * .5, c: .55 + rnd(cx, cz + i, 14) * .5 }); }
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

// ---------- torii ----------
const RED = [.42, .105, .06], ROT = [.13, .1, .085];
function torii(B, x, z, k, o = {}) {
  const y = groundY(x, z) - .05, w = o.w || 1.85, h = o.h || 3.3, lean = o.lean ?? (rnd(k, 1) - .5) * .09, mix = t => RED.map((v, i) => v + (ROT[i] - v) * t), age = o.age ?? .25 + rnd(k, 2) * .65, R = o.r || .155;
  for (const s of [-1, 1]) { if (o.stump === s) { B.geo('beam', loft([[0, -.2, 0, R * 1.1, R * 1.1], [0, .5, 0, R, R], [.03 * s, 1.15, .02, R * .9, R * .75], [.07 * s, 1.5, .05, R * .3, R * .25]], { seg: 12, rows: 12, lump: .16, folds: .1, count: 5, uv: [1, 1] }), x + s * w, y, z, { tint: mix(age + .2) }); B.box('beam', x + s * (w - .5), y + .2, z + .9, .28, .28, 2.5, { ry: .35 * s, rx: .06, grain: 'z', tint: mix(age + .1), uv: .9 }); continue; }
    B.geo('beam', loft([[0, -.3, 0, R * 1.2, R * 1.2], [0, .35, 0, R * 1.08, R * 1.08], [0, h * .5, 0, R, R], [0, h, 0, R * .9, R * .9]], { seg: 14, rows: 14, lump: .05, uv: [1, 3] }), x + s * w, y, z, { rz: -s * .035 + lean, tint: mix(age) }); B.geo('stone', loft([[0, -.2, 0, R * 1.9, R * 1.9], [0, .16, 0, R * 1.75, R * 1.75], [0, .26, 0, R * 1.35, R * 1.35]], { seg: 12, rows: 5, lump: .12, uv: [1, .3] }), x + s * w, y, z, {}); pole(B, 'dry', x + s * w, y + .42, z, R * 1.16, .4, { tint: [.06, .055, .05] });
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + k, g = loft([[Math.sin(a) * .1, .42, Math.cos(a) * .1, .022, .022], [Math.sin(a) * .3, .12, Math.cos(a) * .3, .035, .03], [Math.sin(a + .4) * .62, .0, Math.cos(a + .4) * .62, .03, .025], [Math.sin(a + .7) * .95, -.08, Math.cos(a + .7) * .95, .012, .012]], { seg: 6, rows: 9, lump: .2 }); B.geo('bark', g, x + s * w, y, z, { tint: [.55, .5, .45] }); } }
  const dx = lean * -h; if (!o.noNuki) B.box('beam', x + dx * .8, y + h * .78, z, w * 2 + .7, .2, .12, { rz: lean + (o.hang || 0), grain: 'x', tint: mix(age), uv: .9 });
  if (!o.noTop) { for (let i = -7; i < 7; i++) { const t = (i + .5) / 7; if (o.broken && t * o.broken > .35) continue; const Y = y + h + .1 + t * t * .24 + t * w * lean, X = x + dx + t * (w + .95); B.box('beam', X, Y, z, (w + .95) / 7 + .02, .2, .24, { rz: t * .16 + lean, grain: 'x', tint: mix(age), uv: .9 }); B.box('dry', X, Y + .15, z, (w + 1.05) / 7 + .02, .1, .34, { rz: t * .16 + lean, grain: 'x', tint: [.07, .07, .065] }); } if (!o.noNuki) B.box('beam', x + dx * .9, y + h * .9, z, .2, h * .2, .1, { rz: lean, tint: mix(age) }); }
  else B.box('beam', x + .4, y + .16, z - .75, w * 1.7, .2, .22, { ry: .28 + k, rz: .03, grain: 'x', tint: mix(age + .15), uv: .9 }); // it lies where it fell
}
/** The boundary: rope, boards and iron, until the names are whole again. */
function seal(scene, M) {
  const g = new THREE.Group(), y = groundY(GATE_X, TORII_Z), pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * 2 - 1; pts.push(new THREE.Vector3(t * 1.9, 2.35 - (1 - t * t) * .4, 0)); } const rope = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, .06, 10), p = rope.attributes.position, u = rope.attributes.uv; for (let i = 0; i < p.count; i++) { const k = .02 * Math.sin((u.getX(i) * 46 + u.getY(i) * 2) * Math.PI); p.setY(i, p.getY(i) + k * Math.sin(u.getY(i) * 6.283)); p.setZ(i, p.getZ(i) * (1 + k * 6)); } rope.computeVertexNormals();
  const B = new Batch(); B.geo('cloth', rope, 0, y, 0, { tint: [.42, .35, .22], uv: [22, 1] }); for (const t of [-.7, -.25, .22, .68]) for (let k = 0; k < 4; k++) B.box('paper', t * 1.9 + (k % 2 ? .045 : -.03), y + 2.26 - (1 - t * t) * .4 - k * .13, .03, .11, .15, .003, { rz: k % 2 ? .3 : -.3, c: .6 });
  for (const [h, r] of [[.75, .05], [1.35, -.07]]) B.box('dry', 0, y + h, .06, 3.95, .17, .045, { rz: r, grain: 'x', c: .55 }); for (let i = 0; i < 15; i++) { const t = i / 14 * 2 - 1, q = new THREE.TorusGeometry(.055, .012, 6, 12); q.scale(1, .7, 1); B.geo('iron', q, t * 1.85, y + 1.08 - (1 - t * t) * .16, .1, { rx: i % 2 ? 1.4 : 0 }); } B.box('iron', 0, y + .9, .13, .17, .2, .06, { uv: .5 }); B.geo('iron', new THREE.TorusGeometry(.06, .013, 6, 14, Math.PI), 0, y + 1, .13, {});
  B.build(M, g); g.traverse(o => { o.matrixAutoUpdate = true; o.castShadow = false; }); g.position.set(GATE_X, 0, TORII_Z); scene.add(g); return g;
}

// ---------- everything the dead left lying about ----------
function graves(B) {
  for (const g of GRAVES) { const y = groundY(g.x, g.z), ry = (g.k - .5) * .7, fall = g.k > .82, t = g.k * 7 % 1, h = .52 + t * .5; B.box('stone', g.x, y + .06, g.z, .62, .22, .56, { ry, c: .7, uv: 1.3 }); B.box('stone', g.x, y + .22, g.z, .46, .16, .42, { ry, c: .8, uv: 1.1 });
    if (fall) B.box('stone', g.x + .1, y + .16, g.z + .62, .27, h, .25, { rx: 1.42, ry, c: .85, uv: 1.2 }); else { B.box('stone', g.x, y + .3 + h / 2, g.z, .27, h, .25, { ry, rz: (t - .5) * .16, rx: (g.k - .4) * .12, c: .9, uv: 1.2 }); B.geo('stone', new THREE.ConeGeometry(.19, .09, 4).rotateY(Math.PI / 4), g.x, y + .33 + h, g.z, { ry, rz: (t - .5) * .16 }); }
    if (t > .35) for (let i = 0; i < 3; i++) B.box('dry', g.x + (i - 1) * .1 + .02, y + .75, g.z - .36, .075, 1.5 + rnd(i, g.x) * .3, .014, { ry, rz: (rnd(i, g.z) - .5) * .32, c: .42 + rnd(i, g.x, 4) * .3 }); }
}
function bones(B) {
  const S1 = skull(true), S2 = skull(false), LB = longBone(.41), SB = longBone(.24), RB = ribs(8, 1), RB2 = ribs(6, 5); PILES.forEach((p, n) => {
    const y = floorY(p.x, p.z), r = k => rnd(n * 7 + 1, k * 3 + 2, 5), put = (g, a, d, h, rx, rz, s, k) => { const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; B.geo('bone', g, x, floorY(x, z) + h, z, { rx, ry: r(k) * 6.28, rz, s, tint: [.75 + r(k + 1) * .35, .75 + r(k + 1) * .35, .75 + r(k + 1) * .35] }); };
    put(n % 3 === 1 ? S2 : S1, r(1) * 6, .1, .075, -.35 + r(2) * .5, .4 * (r(3) - .5), 1, 9); if (n % 2) put(S2, r(4) * 6, .34, .06, .2, 1.2, .96, 13); put(n % 2 ? RB : RB2, r(5) * 6, .3, -.02, 0, .2 * (r(6) - .5), 1.15, 17); for (let i = 0; i < 7; i++) put(i % 2 ? LB : SB, r(20 + i) * 6.28, .1 + r(30 + i) * .42, .02 + (i > 4 ? .03 : 0), 0, (r(40 + i) - .5) * .25, 1, 50 + i * 2); void y; });
}
const AXES = [[17.2, 27.1, .7], [44.8, 52.6, -1.9], [13.2, 50.5, 2.6], [20.6, 66.6, .3]];
function tools(B) {
  const head = axeHead(), h1 = haft(.95); for (const [x, z, a] of AXES) { const y = landY(x, z); B.geo('bark', loft([[0, -.25, 0, .42, .4], [0, .05, 0, .33, .32], [0, .42, 0, .29, .28]], { seg: 18, rows: 9, lump: .13, folds: .05, count: 8, cap: false, uv: [2, .6] }), x, y, z, {}); B.geo('dry', new THREE.CircleGeometry(.285, 18).rotateX(-Math.PI / 2), x, y + .42, z, { uv: .4, tint: [.7, .6, .5] }); // an axe left standing in the block
    const rz = .62, sx = Math.cos(a), sz = -Math.sin(a); B.geo('iron', head, x + sx * .02, y + .47, z + sz * .02, { ry: a, rz: rz + Math.PI / 2 - .35, s: 1.05, tint: [.8, .55, .42] }); B.geo('dry', h1, x + sx * .02, y + .47, z + sz * .02, { ry: a, rz: -(Math.PI / 2 - rz) + .12, tint: [.6, .5, .4] }); }
  const lean = (x, z, a, kind) => { const y = floorY(x, z); B.geo('dry', haft(1.35), x, y, z, { ry: a, rx: -.2, tint: [.6, .54, .45] }); const tx = Math.sin(a) * -.27, tz = Math.cos(a) * -.27; if (kind) { B.box('iron', x + tx, y + 1.3, z + tz, .2, .3, .02, { ry: a, rx: .9, uv: .6 }); } else for (let i = -2; i < 3; i++) B.box('iron', x + tx + Math.cos(a) * i * .05, y + 1.42, z + tz - Math.sin(a) * i * .05, .014, .26, .014, { ry: a, rx: -.2 }); };
  for (const [x, z, a, k] of [[15.6, 34.3, -Math.PI / 2, 1], [15.65, 33.5, -Math.PI / 2, 0], [25.6, 31.2, -Math.PI / 2, 1], [46.4, 43.2, Math.PI / 2, 0], [17.6, 57.4, -Math.PI / 2, 1], [8.3, 47, 0, 1]]) lean(x, z, a, k);
  for (const [x, z, a, l] of [[13.6, 46.7, .3, 1.2], [31.1, 41.2, 1.9, .16]]) { const y = floorY(x, z) + (l > 1 ? .1 : .72), g = []; g.push(new THREE.TorusGeometry(.66, .05, 7, 28)); for (let i = 0; i < 10; i++) g.push(place(new THREE.BoxGeometry(.045, .62, .035), Math.sin(i * .628) * .33, Math.cos(i * .628) * .33, 0, 0, 0, -i * .628)); g.push(new THREE.CylinderGeometry(.09, .09, .16, 10).rotateX(Math.PI / 2)); B.geo('dry', join(g), x, y, z, { ry: a, rx: l > 1 ? Math.PI / 2 - .1 : l, tint: [.6, .56, .5] }); }
}
function well(B) {
  const { x, z } = WELL, y = groundY(x, z); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (let k = 0; k < 3; k++) B.box('stone', x + Math.cos(a + k * .2) * .74, y + .13 + k * .25, z + Math.sin(a + k * .2) * .74, .31, .25, .24, { ry: -a - k * .2 + Math.PI / 2, c: .6 + rnd(i, k) * .5, uv: 1.2 }); } B.geo('black', new THREE.CircleGeometry(.65, 20).rotateX(-Math.PI / 2), x, y + .5, z, {});
  for (const p of POSTS) { B.box('beam', p.x, y + 1.15, p.z, .13, 2.4, .13, { c: .7, rz: (rnd(p.x, p.z) - .5) * .05 }); } for (const s of [-1, 1]) B.box('beam', x, y + 2.3, z + s * 1.35, 3.5, .13, .12, { grain: 'x', c: .6 }); B.box('beam', x, y + 2.42, z, .12, .12, 2.9, { grain: 'z', c: .6 }); pole(B, 'iron', x, y + 2.2, z, .16, .05, { rx: Math.PI / 2 }); pole(B, 'cloth', x + .15, y + 1.5, z, .013, 1.5, { tint: [.4, .34, .22] });
  for (let i = 0; i < 3; i++) B.box('cedar', x - .42 + i * .3, y + .83, z + .12, .26, .04, 1.35, { ry: .12, rz: i === 2 ? .3 : 0, grain: 'z', c: .7 });
}
/** Overturned desks, spilled registers, shelves nobody emptied. */
function hall(B, h) {
  const y = h.y + FLOOR, desk = (x, z, ry, tip) => { const g = [], b = (a, q, c, w, H2, d) => g.push(place(new THREE.BoxGeometry(w, H2, d), a, q, c)); b(0, .7, 0, 1.15, .04, .6); for (const s of [-1, 1]) for (const e of [-1, 1]) b(s * .52, .35, e * .25, .05, .7, .05); b(.36, .5, 0, .36, .34, .52); b(-.1, .62, .27, .8, .12, .03); const G = join(g); tip ? B.geo('dry', G, x, y + .3, z, { ry, rz: Math.PI / 2 - .03, uv: 1.2, tint: [.62, .5, .38] }) : B.geo('dry', G, x, y, z, { ry, uv: 1.2, tint: [.62, .5, .38] }); };
  desk(38.6, 27.6, .4, 1); desk(41, 25.4, -1.2, 1); desk(36.8, 24.9, 1.5, 0);
  for (let i = 0; i < 46; i++) { const x = 34.3 + rnd(i, 1, 21) * 7.3, z = 24.3 + rnd(i, 2, 21) * 5.3; B.box('paper', x, y + .008 + i * .0004, z, .19, .002, .26, { ry: rnd(i, 3, 21) * 6, rx: (rnd(i, 4, 21) - .5) * .1, c: .5 + rnd(i, 5, 21) * .35 }); }
  const F = frame(38, 24, 0, 1, y); for (const a of [-1.6, 1.4]) { for (const q of [.05, .5, .95, 1.4]) F.box(B, 'dry', a, q, .2, 1.5, .03, .32, { grain: 'x', c: .6 }); for (const s of [-.76, .76]) F.box(B, 'dry', a + s, .75, .2, .04, 1.5, .34, { c: .5 }); for (let i = 0; i < 22; i++) if (rnd(i, a, 31) < .7) { const q = [.07, .52, .97][i % 3], H2 = .24 + rnd(i, a, 32) * .1; F.box(B, 'cloth', a - .66 + Math.floor(i / 3) * .18, q + H2 / 2, .2, .05 + rnd(i, a, 33) * .05, H2, .2, { rz: (rnd(i, a, 34) - .5) * .25, tint: [[.12, .1, .08], [.16, .07, .05], [.08, .1, .11]][i % 3] }); } }
}
function shrine(B, h, lamps) {
  const z = 12.35, x = 27, y = groundY(x, z); /* the door faces south */ for (let i = 0; i < 3; i++) B.box('stone', 27, h.y - .02 - i * .1, 12.2 + i * .3, 2.2, .14, .4, { grain: 'x', c: .8 }); void y;
  const bx = 30.2, bz = 12.9, by = groundY(bx, bz); B.box('dry', bx, by + .32, bz, .95, .6, .5, { c: .6 }); for (let i = 0; i < 6; i++) B.box('dry', bx - .4 + i * .16, by + .64, bz, .05, .04, .5, { grain: 'z', c: .5 });
  // split logs, moss and a hole where the god was
  for (const [hx, hz, a] of [[31.2, 57.2, -.9], [12.8, 25.1, .5], [30.9, 34.6, -1.2]]) { const q = groundY(hx, hz), F = frame(hx, hz, Math.sin(a), Math.cos(a), q); F.box(B, 'stone', 0, .12, 0, .8, .3, .7, { c: .7 }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) F.box(B, 'bark', s * .24, .34 + i * .15, 0, .09, .15, .5, { grain: 'z', c: .7 }); F.box(B, 'bark', 0, .62, -.22, .5, .7, .07, { c: .6 }); F.box(B, 'black', 0, .6, -.17, .4, .56, .01); for (const s of [-1, 1]) F.box(B, 'thatch', s * .23, 1.08, .02, .62, .07, .85, { rz: -s * .62, c: .8 }); F.box(B, 'cloth', 0, .86, .27, .5, .07, .05, { tint: [.4, .33, .2] }); }
  for (const [lx, lz, on] of [[24.6, 16.6, 1], [29.4, 16.6, 0], [23.9, 63.6, 0], [28.3, 31.7, 0], [17.4, 24.6, 1]]) { const q = groundY(lx, lz); pole(B, 'stone', lx, q + .09, lz, .26, .18); pole(B, 'stone', lx, q + .5, lz, .095, .8); pole(B, 'stone', lx, q + .94, lz, .2, .11); for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) B.box('stone', lx + a * .12, q + 1.14, lz + b * .12, .065, .3, .065); B.geo('stone', new THREE.ConeGeometry(.35, .27, 6), lx, q + 1.42, lz, { uv: [1.4, .25] }); if (on) lamps.push({ x: lx, y: q + 1.18, z: lz, c: 0xff8a3a, i: 1.7, candle: 1 }); }
}
/** A dark, dried spill. */
function stains(scene, B) {
  const t = splatTex(), m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: .38, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), G = [], add = (F, a, y, w, h, r) => { const g = new THREE.PlaneGeometry(w, h); g.rotateZ(r); g.rotateY(F.ry); const [x, Y, z] = F.at(a, y, .045); G.push(g.translate(x, Y, z)); }, flat = (x, z, y, s, r) => { const g = new THREE.PlaneGeometry(s, s * .8, 1, 1); g.rotateX(-Math.PI / 2); g.rotateY(r); G.push(g.translate(x, y + .012, z)); };
  const y = h => h.y + FLOOR, [, hallH, a, b, c, , d] = HOUSES; for (const [h, x, z, s, r] of [[hallH, 39.6, 26.4, 1.9, .4], [hallH, 36, 28.6, 1.1, 2], [a, 20, 34, 2, 1], [b, 10.6, 40.6, 1.4, 0], [c, 41, 46.8, 2.2, 2.6], [c, 38.8, 49.2, 1.2, .3], [d, 22, 58.6, 1.7, 1.2]]) flat(x, z, y(h), s, r);
  add(frame(42, 27, -1, 0, y(hallH)), 0, 1.25, 1.7, 1.5, .3); add(frame(20, 32, 0, 1, y(a)), 0, 1.2, 1.5, 1.6, 2); add(frame(44, 47, -1, 0, y(c)), .6, 1.1, 1.8, 1.4, 4); void B; for (const g of G) { g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.renderOrder = 1; o.receiveShadow = true; o.matrixAutoUpdate = false; scene.add(o); }
}
function rags(scene, T, sway) { for (const [x, z, y, w, h, a] of [[24.05, 78.6, 2.2, .5, .9, .4], [30.4, 60.4, 1.9, .4, .8, 1.4], [33.95, 27, 1.7, .55, 1, 0], [17, 46.05, 1.5, .5, .85, 0], [25.6, 34.6, 2, .4, .7, 1.57]]) { const g = new THREE.PlaneGeometry(w, h, 8, 10), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const v = (h / 2 - p.getY(k)) / h, u = p.getX(k) / w; p.setZ(k, Math.sin(u * 11 + x) * .04 * (v + .2)); if (v > .75) p.setY(k, p.getY(k) + Math.abs(Math.sin(u * 23 + x * 3)) * .3 * h * (v - .7)); } g.computeVertexNormals(); g.translate(0, -h / 2, 0); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: T.cloth.map, normalMap: T.cloth.normalMap, roughness: .85, color: 0x4a4238, side: THREE.DoubleSide })); o.position.set(x, floorY(x, z) + y, z); o.rotation.order = 'YXZ'; o.rotation.y = a; scene.add(o); if (z !== 78.6) { const R = []; for (const q of [-1, 1]) R.push(place(new THREE.CylinderGeometry(.018, .024, y + .35, 7), q * (w / 2 + .3), (y + .35) / 2 - .1, 0, 0, 0, q * .04)); R.push(place(new THREE.CylinderGeometry(.013, .015, w + 1, 7), 0, y, 0, 0, 0, Math.PI / 2 + .03)); const r = new THREE.Mesh(join(R), new THREE.MeshStandardMaterial({ map: T.beam.map, color: 0x9a8a68, roughness: .8 })); r.position.set(x, floorY(x, z), z); r.rotation.y = a; r.castShadow = true; scene.add(r); } /* a bamboo rail to hang washing on */ sway.push({ o, ax: 'x', amp: .16, sp: 1.2, ph: x }); } }

export function buildWorld(scene, M, T) {
  const B = new Batch(), root = new THREE.Group(), lamps = [], doors = [], sway = [], mass = (x, z) => isMass(tile(x, z)); scene.add(root);
  // map texture for shaders: r = roofed, g = standing water, b = open, a = height of the ground
  const px = new Uint8Array(W * H * 4); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const t = tile(x, z), k = (z * W + x) * 4, c = centre(x, z), f = t === '~' || tile(x, z) === 'c' ? 1 : t === ',' ? .55 : t === 's' || z > 32 ? .5 : 0; px[k] = isMass(t) ? 255 : 0; px[k + 1] = f * 255; px[k + 2] = isMass(t) ? 0 : 255; px[k + 3] = Math.round(Math.min(1, (t === '#' ? groundY(c.x, c.z) + .4 : groundY(c.x, c.z)) / 5) * 255); }
  const mt = new THREE.DataTexture(px, W, H); mt.magFilter = mt.minFilter = THREE.LinearFilter; mt.needsUpdate = true; U.uMap.value = mt; U.uMapSize.value.set(W * CELL, H * CELL); U.uNoise.value = T.noise;
  ground(scene, M); const trees = cedars(scene, M), reeds = grass(scene);

  // houses
  const [sh, , , , , , cav] = HOUSES; sh.steep = 1.05; HOUSES[1].board = true; HOUSES[1].steep = .5; HOUSES[4].caved = [1.4, .45, 1.7]; cav.caved = [-.9, -.4, 1.55]; HOUSES[3].caved = [2.4, .5, 1.2];
  for (const h of HOUSES) {
    if (h.ruin) { // only the sill, the corner stones and what the fire left
      const X0 = h.x0 * CELL, X1 = h.x1 * CELL, Z0 = h.z0 * CELL, Z1 = h.z1 * CELL; for (const [x, z, a, l] of [[(X0 + X1) / 2, Z0, 0, X1 - X0], [(X0 + X1) / 2, Z1, 0, X1 - X0], [X0, (Z0 + Z1) / 2, 1, Z1 - Z0], [X1, (Z0 + Z1) / 2, 1, Z1 - Z0]]) for (let i = 0; i < l; i++) if (rnd(i, x + z, 3) > .22) B.box('stone', x + (a ? 0 : i + .5 - l / 2), h.y + .05, z + (a ? i + .5 - l / 2 : 0), a ? .34 : .96, .2, a ? .96 : .34, { c: .5 + rnd(i, z) * .4, ry: (rnd(i, x) - .5) * .12 }); for (const [x, z] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1], [(X0 + X1) / 2, Z0]]) B.box('beam', x, h.y + .8, z, .17, 1.4 + rnd(x, z) * 1.1, .17, { tint: [.09, .08, .075], rz: (rnd(z, x) - .5) * .2, rx: (rnd(x, z, 4) - .5) * .15 });
      for (let i = 0; i < 7; i++) B.box('beam', X0 + 1 + rnd(i, 41) * 4, h.y + .13 + rnd(i, 45) * .1, Z0 + 1 + rnd(i, 42) * 4, .15, 1.6 + rnd(i, 43) * 1.8, .14, { rx: Math.PI / 2 - .05, ry: rnd(i, 44) * 6, tint: [.08, .07, .065] }); continue; }
    roof(B, scene, M, h);
    for (let cz = h.z0; cz < h.z1; cz++) for (let cx = h.x0; cx < h.x1; cx++) for (const [nx, nz] of DIRS) { if (mass(cx + nx, cz + nz)) continue; const F = frame((cx + .5 + nx * .5) * CELL, (cz + .5 + nz * .5) * CELL, nx, nz, h.y); if (tile(cx, cz) === 'd') { doorway(B, F); continue; } facade(B, F, cx, cz, nx, nz, 1, 1); B.quad('contact', [F.at(-1, .02, .8), F.at(1, .02, .8), F.at(1, .02, 0), F.at(-1, .02, 0)], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    for (let cz = h.z0; cz < h.z1; cz++) for (let cx = h.x0; cx < h.x1; cx++) { const t = tile(cx, cz); if (!isRoom(t)) continue; const c = centre(cx, cz), hole = h.caved && Math.hypot(c.x - (h.x0 + h.x1), c.z - (h.z0 + h.z1)) < 2.4; B.box('dry', c.x, h.y + .1, c.z, 2, .04, 2, { c: .3 }); if (t === 'r') B.box(h === HOUSES[1] ? 'board' : 'tatami', c.x, h.y + FLOOR - .03, c.z, 2, .06, 2, { uv: 2, grain: (cx + cz) & 1 && h !== HOUSES[1] ? 'x' : 'z', c: h === HOUSES[1] ? .55 : .8 });
      if (!hole) { B.box('board', c.x, h.y + 2.56, c.z, 2, .04, 2, { uv: 2, grain: 'x', c: .4 }); for (let i = -1; i < 2; i++) B.box('dry', c.x, h.y + 2.51, c.z + i * .66, 2, .06, .05, { grain: 'x', c: .45 }); } for (const [nx, nz] of DIRS) if (tile(cx + nx, cz + nz) === 'H') interior(B, cx, cz, nx, nz, t, h.y); }
  }
  for (const d of DOORS) { // half open, or off their runners
    const ry = Math.atan2(d.dx, d.dz), g = new THREE.Group(), h = HOUSES.find(q => d.cx >= q.x0 && d.cx < q.x1 && d.cz >= q.z0 && d.cz < q.z1); g.position.set(d.x - d.dx * .12, h.y + FLOOR, d.z - d.dz * .12); g.rotation.y = ry; const a = shojiLeaf(M), b = shojiLeaf(M); a.position.x = -.5; b.position.x = .5; b.position.z = -.04; b.rotation.z = (rnd(d.cx, d.cz) - .5) * .06; g.add(a, b); scene.add(g); doors.push({ x: d.x, z: d.z, a, b, open: 0, want: 0 });
    const F = frame(d.x, d.z, d.dx, d.dz, h.y); if (h !== sh) plaque(scene, F, 1.32, 1.72, rnd(d.cx, d.cz, 6) * 5 | 0); }

  // the flooded foundation
  { const w = new THREE.Mesh(new THREE.PlaneGeometry(8.3, 8.3).rotateX(-Math.PI / 2), M.water); w.position.set(42, POOL.y - .13, 38); w.renderOrder = 2; w.receiveShadow = false; scene.add(w); U.uWater.value = POOL.y - .13; for (const [x, z, a] of [[42, 34, 0], [42, 42, 0], [38, 38, 1], [46, 38, 1]]) for (let i = 0; i < 8; i++) B.box('stone', x + (a ? 0 : i - 3.5), groundY(x, z) + .0, z + (a ? i - 3.5 : 0), a ? .3 : .97, .24, a ? .97 : .3, { c: .55 + rnd(i, x + z) * .4 }); for (let i = 0; i < 6; i++) B.box('beam', 39.6 + rnd(i, 61) * 5, POOL.y - .12 + rnd(i, 62) * .2, 35.6 + rnd(i, 63) * 5, .16, 1.8 + rnd(i, 64) * 1.7, .15, { rx: 1.35 + rnd(i, 65) * .3, ry: rnd(i, 66) * 6, tint: [.1, .09, .08] }); }
  // stone steps, worn hollow
  for (let cz = 0; cz < H; cz++) { const xs = []; for (let cx = 0; cx < W; cx++) if (tile(cx, cz) === 's') xs.push(cx); if (!xs.length) continue; const x = (xs[0] + xs[xs.length - 1] + 1) * CELL / 2; for (let k = 0; k < 4; k++) { const z = cz * CELL + .25 + k * .5, y = groundY(x, z); for (const s of [-1, 0, 1]) if (rnd(cz, k * 3 + s, 8) > .08) B.box('stone', x + s * .86 + (rnd(cz, k + s, 9) - .5) * .1, y - .035 - Math.abs(s) * -.012, z, .83, .15, .46, { ry: (rnd(cz + k, s, 10) - .5) * .09, rz: (rnd(cz, k, 11 + s) - .5) * .03, c: .62 + rnd(k, cz, 12 + s) * .4, uv: 1.6, grain: 'x' }); } }

  // torii, from the road to the village
  torii(B, 26, 76.5, 1, { broken: 1 }); torii(B, 26, 74.2, 2, { noTop: true, age: .9 }); torii(B, 26, 72, 3); torii(B, 26, 69.7, 4, { stump: 1, noTop: true, noNuki: true, age: 1 }); torii(B, 26, 67.6, 5, { hang: .12 }); torii(B, 26, 65.4, 6, { lean: .1, broken: -1, age: .95 }); torii(B, 26, 18.6, 7, { h: 3.5 }); torii(B, 26, 15.4, 8, { age: .6, broken: 1 });
  torii(B, GATE_X, TORII_Z, 9, { w: 1.95, h: 4.1, r: .23, lean: .012, age: .35 }); const bound = seal(scene, M);
  for (const [x, z, f] of [[23.1, 83.4, 0], [28.9, 83.2, 1], [22.6, 92, 1], [30.8, 89.2, 0]]) { const y = landY(x, z); B.box('stone', x, y + (f ? .16 : .55), z, .3, 1.35, .28, f ? { rx: 1.4, ry: x, c: .8, uv: 1.2 } : { rz: .12, c: .85, uv: 1.2 }); B.box('stone', x + (f ? .5 : .1), y + .06, z + .3, .5, .24, .4, { ry: 1.1, rz: .3, c: .65 }); } // boundary stones

  graves(B); bones(B); tools(B); well(B); hall(B, HOUSES[1]); shrine(B, sh, lamps); buildHides(B, (x, z, a, b) => frame(x, z, a, b), HIDES); stains(scene, B); rags(scene, T, sway);
  for (const s of SPOTS) stand(B, s); const board = sign(scene, M); B.build(M, root); root.updateMatrixWorld(true);
  lamps.push({ x: 27, y: sh.y + 1.1, z: 9.4, c: 0xff8a3a, i: 1.9, candle: 1 }, { x: 40.9, y: HOUSES[1].y + 1.35, z: 25, c: 0xff8432, i: 1.5, candle: 1 });
  for (const l of lamps) if (l.candle) { const o = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 8).scale(1, 2.1, 1), new THREE.MeshBasicMaterial({ color: 0xffb060 })), g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBlob(), color: 0xff8a3a, transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending })); o.position.set(l.x, l.y - .06, l.z); g.position.copy(o.position); g.scale.setScalar(.55); scene.add(o, g); const c = new THREE.Mesh(new THREE.CylinderGeometry(.017, .021, .12, 8), new THREE.MeshStandardMaterial({ color: 0x9c8f76, roughness: .6, emissive: 0x3a1c08 })); c.position.set(l.x, l.y - .16, l.z); scene.add(c); }

  return { root, lamps, doors, sway, bound, sign: board, trees, reeds, item: itemOf(M) };
}
/** Something low for a thing to lie on, wherever a thing might lie. */
function stand(B, s) {
  const y = floorY(s.x, s.z), k = rnd(s.x, s.z, 51), F = frame(s.x, s.z, Math.sin(s.ry), Math.cos(s.ry), y); s.y = y + .33;
  if (isRoom(tileAt2(s.x, s.z))) { F.box(B, 'dry', 0, .3, 0, .5, .035, .34, { grain: 'x', c: .55 }); for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) F.box(B, 'dry', a * .21, .14, b * .13, .035, .28, .035, { c: .5 }); }
  else if (k < .5) { B.geo('cedar', new THREE.CylinderGeometry(.19, .15, .32, 16), s.x, y + .15, s.z, { uv: [3, .5], tint: [.6, .56, .5] }); for (const q of [.07, .24]) B.geo('iron', new THREE.TorusGeometry(.165 + q * .09, .008, 5, 20).rotateX(Math.PI / 2), s.x, y + q, s.z, {}); } else F.box(B, 'stone', 0, .13, 0, .52, .36, .4, { c: .8, uv: 1.2, rz: .02 });
}
const tileAt2 = (x, z) => tile(Math.floor(x / CELL), Math.floor(z / CELL));
function plaque(scene, F, a, y, i) { const t = plaqueTex(i), o = new THREE.Mesh(new THREE.BoxGeometry(.17, .52, .025), new THREE.MeshStandardMaterial({ map: t, roughness: .8 })); o.position.set(...F.at(a, y, .1)); o.rotation.set(0, F.ry, .06, 'YXZ'); scene.add(o); }
function sign(scene, M) {
  const g = new THREE.Group(), B = new Batch(), y = landY(SIGN.x, SIGN.z); for (const s of [-1, 1]) B.geo('iron', POLE.clone().scale(.035, 2.5, .035), s * .62, 1.05, -.03, { tint: [.8, .7, .62] }); for (const q of [.95, 1.95]) B.box('iron', 0, q, -.02, 1.36, .05, .03, { grain: 'x' }); B.build(M, g); g.traverse(o => { o.matrixAutoUpdate = true; });
  const plate = new THREE.PlaneGeometry(1.42, 1.02, 14, 10), p = plate.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), Y = p.getY(i); p.setZ(i, .05 * Math.max(0, x - .35) ** 2 * 4 + .02 * Math.sin(x * 5 + Y * 3) - (Math.hypot(x + .3, Y - .2) < .12 ? .02 : 0)); } plate.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ map: signTex(0), roughness: .5, metalness: .15, alphaTest: .5 }), o = new THREE.Mesh(plate, m); o.position.set(0, 1.46, .02); o.castShadow = true; const back = new THREE.Mesh(plate, new THREE.MeshStandardMaterial({ color: 0x3b2013, roughness: .92, side: THREE.BackSide })); back.position.copy(o.position); g.add(o, back); g.position.set(SIGN.x, y, SIGN.z); g.rotation.set(-.05, SIGN.ry + .0, .09, 'YXZ'); scene.add(g); return { g, say: i => { m.map = signTex(i); } };
}
function itemOf(M) {
  let made = null; const make = () => { const pg = new THREE.PlaneGeometry(.24, .33, 6, 8), p = pg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 17) * .008 + Math.max(0, p.getY(i) - .08) ** 2 * .9); pg.computeVertexNormals(); const pages = [0, 1, 2, 3].map(i => { const t = pageTex(i), o = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: t, alphaTest: .4, side: THREE.DoubleSide, roughness: .85, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .1 })); o.rotation.x = -Math.PI / 2 + .12; o.position.y = .03; const g = new THREE.Group(); g.add(o); return g; });
    const iron = new THREE.MeshStandardMaterial({ color: 0x8a6a50, map: null, metalness: .8, roughness: .45, emissive: 0x3a2412, emissiveIntensity: .5 }), kg = join([place(new THREE.TorusGeometry(.036, .008, 7, 18), 0, 0, 0), place(new THREE.CylinderGeometry(.008, .008, .16, 8), 0, -.115, 0), place(new THREE.BoxGeometry(.04, .012, .01), .022, -.18, 0), place(new THREE.BoxGeometry(.03, .012, .01), .018, -.15, 0), place(new THREE.TorusGeometry(.02, .003, 5, 12), 0, .05, 0, 0, 1.2)]), key = new THREE.Group(), km = new THREE.Mesh(kg, iron); km.rotation.x = -Math.PI / 2; km.position.y = .02; key.add(km);
    const flare = new THREE.Group(), fm = new THREE.Mesh(new THREE.CylinderGeometry(.021, .021, .24, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8f1c12, roughness: .55, emissive: 0x330805 })), cap = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, .05, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb9b2a0, roughness: .5 })); fm.position.y = cap.position.y = .03; cap.position.x = .11; flare.add(fm, cap); return { pages, key, flare }; };
  return i => { made ||= make(); const s = SPOTS[i], o = (s.set < 4 ? made.pages[s.set] : s.set === 4 ? made.key : made.flare).clone(); const g = new THREE.Group(); g.add(o); g.position.set(s.x, s.y, s.z); g.rotation.y = s.ry + (rnd(i, 3) - .5) * .7; const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBlob(), color: s.set === 5 ? 0xff6a4a : 0xffd9a0, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending })); h.scale.setScalar(.62); h.position.y = .08; g.add(h); void M; return g; };
}
