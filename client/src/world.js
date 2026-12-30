// Pillar 1: the castle yard and the houses in it, built from the tile map. Everything here is made once and shared.
import * as THREE from 'three';
import { W, H, CELL, tile, isRoom, isMass, inTunnel, DOORS, HOUSES, groundY, floorY, FLOOR, POOL, WELL, PLUM, POSTS, GATE, SIGN, centre, HIDES, SPOTS, WIRES, GRAVES, brush } from '../../shared/map.js';
import { Batch } from './batch.js';
import { buildHides } from './hideaway.js';
import { U } from './materials.js';
import { L as FX, WAKE } from './fx.js';
import { signTex, plaqueTex, sprayTex, splatTex, screenTex, glowBlob } from './pictures.js';
import { partOf, wholePlate, mended, plum, moths, chochin, cuirass, helmet, sword } from './props.js';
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
const TOP = 2.5, LEAN = .42; // the castle wall: how high its stones go, and how far they lean back
export function landY(x, z) {
  const h = HOUSE(x, z), g = groundY(x, z); if (h) return h.y; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), t = tile(cx, cz);
  if (t === '~') return floorY(x, z); if (t !== '#') return g; const d = inland(x, z); return d < .5 ? g : g + TOP + (d - .5) * .5 + soft(x * .5, z * .5) * .5;
}
function ground(scene, M) {
  const S = .5, X0 = -6, Z0 = -4, nx = (W * CELL + 12) / S, nz = (H * CELL + 8) / S, P = [], C = [], T = [], I = [], wild = { '.': .03, X: .05, G: 0, ',': .62, c: .0, '~': .1, W: 0, '#': 1.1 };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = X0 + i * S, z = Z0 + j * S; P.push(x, landY(x, z), z); T.push(x / 2.4, -z / 2.4); let w = 0, k = 0, near = 9; const u = x / CELL - .5, v = z / CELL - .5, a = Math.floor(u), b = Math.floor(v);
    for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const m = (p ? u - a : 1 - u + a) * (q ? v - b : 1 - v + b); w += m * (wild[tile(a + p, b + q)] ?? .1); k += m; } for (const h of HOUSES) near = Math.min(near, Math.hypot(Math.max(h.x0 * CELL - x, 0, x - h.x1 * CELL), Math.max(h.z0 * CELL - z, 0, z - h.z1 * CELL)));
    C.push((inTunnel(tile(Math.floor(u + .5), Math.floor(v + .5))) ? .62 : 1) * (.62 + .38 * smooth(0, 1.1, near)) * (.86 + .22 * soft(x * .8, z * .8)), w / k, 0); if (i < nx && j < nz) { const n = j * (nx + 1) + i; I.push(n, n + nx + 1, n + 1, n + 1, n + nx + 1, n + nx + 2); }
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
  const spots = []; for (let cz = -2; cz < H + 2; cz++) for (let cx = -2; cx < W + 2; cx++) { if (tile(cx, cz) !== '#') continue; const x = (cx + .18 + rnd(cx, cz, 1) * .64) * CELL, z = (cz + .18 + rnd(cx, cz, 2) * .64) * CELL, d = inland(x, z); if (d < 1.5 || d > 5.4 || rnd(cx, cz, 3) > (d < 2.4 ? .78 : .62)) continue; spots.push({ x, z, y: landY(x, z) - .15, ry: rnd(cx, cz, 4) * 6.3, rx: (rnd(cx, cz, 5) - .5) * .05, rz: (rnd(cx, cz, 6) - .5) * .05, s: .78 + rnd(cx, cz, 8) * .55, h: .95 + rnd(cx, cz, 9) * .25, c: .7 + rnd(cx, cz, 10) * .5, d }); }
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

// ---------- roofs ----------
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

// ---------- the castle ----------
/** Fitted stones that lean back as they rise, white plaster on top with holes to shoot through, and a little roof of its own. */
function walls(B) {
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) { const t = tile(cx, cz); if (t === '#' || isMass(t)) continue;
    for (const [nx, nz] of DIRS) { if (tile(cx + nx, cz + nz) !== '#') continue; const mx = (cx + .5 + nx * .5) * CELL, mz = (cz + .5 + nz * .5) * CELL, F = frame(mx, mz, -nx, -nz, 0), tx = Math.cos(F.ry), tz = -Math.sin(F.ry), y0 = groundY(mx, mz) - .1, end = [-1, 1].map(e => { const sx = Math.round(tx) * e, sz = Math.round(tz) * e, s = tile(cx + sx, cz + sz); if (s === '#') return 1; if (isMass(s)) return 1; return tile(cx + sx + nx, cz + sz + nz) === '#' ? 0 : -1; });
      const e = (q, k) => q < 0 ? -1 - end[0] * k : 1 + end[1] * k, cc = .5 + rnd(cx, cz, 31) * .22, N = 4; for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, o = q => -LEAN * (1.6 * q - .6 * q * q), ya = y0 + a * (TOP + .1), yb = y0 + b * (TOP + .1), u = q => (q * 1 + (nx ? mz : mx)) / 2.6; B.quad('rock', [F.at(e(-1, -o(a)), ya, o(a)), F.at(e(1, -o(a)), ya, o(a)), F.at(e(1, -o(b)), yb, o(b)), F.at(e(-1, -o(b)), yb, o(b))], [[u(e(-1, -o(a))), ya / 2.6], [u(e(1, -o(a))), ya / 2.6], [u(e(1, -o(b))), yb / 2.6], [u(e(-1, -o(b))), yb / 2.6]], cc * (.7 + .3 * b)); }
      const Y = y0 + TOP + .1, x0 = e(-1, LEAN), x1 = e(1, LEAN), L = x1 - x0, m = (x0 + x1) / 2, O = -LEAN - .14; F.box(B, 'plaster', m, Y + .55, O, L, 1.15, .24, { c: .9 }); F.box(B, 'beam', m, Y + .05, O + .03, L, .1, .26, { grain: 'x', c: .5 }); const k = rnd(cx + nx, cz + nz, 32); if (k < .6) { F.box(B, 'black', m, Y + .62, O + .115, k < .3 ? .13 : .2, k < .3 ? .42 : .2, .02); F.box(B, 'plaster', m, Y + .62, O + .108, k < .3 ? .21 : .28, k < .3 ? .5 : .28, .02, { c: .6 }); }
      for (const s of [-1, 1]) { const P = [F.at(x0, Y + 1.06, O + s * .36), F.at(x1, Y + 1.06, O + s * .36), F.at(x1, Y + 1.34, O), F.at(x0, Y + 1.34, O)]; B.quad('kawara', s > 0 ? P : [P[1], P[0], P[3], P[2]], [[0, 0], [L / 1.6, 0], [L / 1.6, .3], [0, .3]], .8); } F.box(B, 'kawara', m, Y + 1.36, O, L, .1, .15, { grain: 'x', c: .7 }); B.quad('contact', [F.at(-1, y0 + .115, .9), F.at(1, y0 + .115, .9), F.at(1, y0 + .115, 0), F.at(-1, y0 + .115, 0)], [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
}
/** The gate you came in by: four posts, a room above it, and doors that stand open. */
function gate(B, scene, lamps) {
  const y = groundY(28, 64); for (const p of GATE) { B.box('beam', p.x, y + 1.75, p.z, .5, 3.6, .5, { c: .75 }); for (const q of [.5, 1.6, 2.7]) B.box('iron', p.x, y + q, p.z, .53, .07, .53, { c: .8 }); } for (const z of [62.2, 65.8]) { B.box('beam', 28, y + 3.45, z, 8.6, .46, .5, { grain: 'x', c: .7 }); } for (let i = 0; i < 9; i++) B.box('dry', 24.2 + i * .95, y + 3.72, 64, .16, .2, 4.4, { grain: 'z', c: .5 }); B.box('board', 28, y + 3.86, 64, 8.6, .06, 4.4, { uv: 2, c: .4 });
  for (const n of [-1, 1]) { const F = frame(28, 64 + n * 2.1, 0, n, y); for (let a = -4; a < 4; a += 1) { F.box(B, a % 2 ? 'plaster' : 'cedar', a + .5, 4.75, 0, .98, 1.7, .1, { c: .8 }); if (a % 2 === 0) for (let k = 0; k < 6; k++) F.box(B, 'dry', a + .12 + k * .15, 4.85, .07, .05, 1.1, .05, { c: .5 }); } F.box(B, 'beam', 0, 3.95, .04, 8.3, .16, .16, { grain: 'x' }); }
  for (const s of [-1, 1]) { B.box('plaster', 28 + s * 4.1, y + 4.75, 64, .1, 1.7, 4.2, { c: .8 }); B.box('rock', 28 + s * 3.95, y + 1.2, 64, .3, 2.6, 4, { uv: 2.6, c: .5 }); const X = 28 + s * 3.35, a = s * 1.42; void X; for (let i = 0; i < 5; i++) B.box('cedar', 28 + s * (3.4 - .06), y + 1.65, 62.6 - i * .38, .09, 3.1, .36, { c: .55 + rnd(i, s) * .2 }); for (const q of [.5, 1.6, 2.7]) for (let i = 0; i < 6; i++) B.geo('iron', new THREE.SphereGeometry(.035, 8, 6), 28 + s * 3.28, y + q, 62.7 - i * .33, {}); void a; }
  roofOver(B, 28, 64, 5.3, 3.3, y + 5.6, 1.5, 0); const l = chochin(B, scene, 25.4, y + 2.65, 61.7), l2 = chochin(B, scene, 30.6, y + 2.65, 61.7, false); B.box('cloth', 25.4, y + 3.05, 61.7, .012, .5, .012, {}); B.box('cloth', 30.6, y + 3.05, 61.7, .012, .5, .012, {}); lamps.push(l); void l2;
}
/** A hipped, tiled roof with lifted corners over anything rectangular. hx, hz: half sizes at the eaves. */
function roofOver(B, x, z, hx, hz, y, rise, top = .45) {
  const N = 8, R = 6, lift = (u, b) => Math.max(0, Math.abs(u) - .55) ** 2 * 2.6 * b * b, pt = (side, u, b) => { const k = top + (1 - top) * b, bend = Math.sin(b * Math.PI) * -.1 * rise, Y = y + rise * (1 - b) + bend + lift(u, b); const X = hx * (side < 2 ? u * k + 0 : (side === 2 ? 1 : -1) * k), Z = hz * (side < 2 ? (side ? -1 : 1) * k : -u * k * 1); return [x + (side < 2 && !top ? u * (hx - hz * (1 - b)) : side > 1 && !top ? (side === 2 ? 1 : -1) * (hx - hz * (1 - b)) : X), Y, z + Z]; };
  for (let s = 0; s < 4; s++) for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const u0 = i / N * 2 - 1, u1 = (i + 1) / N * 2 - 1, b0 = j / R, b1 = (j + 1) / R, q = [pt(s, u0, b1), pt(s, u1, b1), pt(s, u1, b0), pt(s, u0, b0)], f = s === 1 ? [q[1], q[0], q[3], q[2]] : s === 3 ? [q[1], q[0], q[3], q[2]] : q, w2 = s < 2 ? hx : hz; B.quad('kawara', f, [[u0 * w2 / 1.6, -b1 * hz / 1.6], [u1 * w2 / 1.6, -b1 * hz / 1.6], [u1 * w2 / 1.6, -b0 * hz / 1.6], [u0 * w2 / 1.6, -b0 * hz / 1.6]], .5 + .35 * b0); if (j === R - 1) { const e = f.slice(0, 2), d = p => [p[0], p[1] - .16, p[2]]; B.quad('dry', [d(e[0]), d(e[1]), e[1], e[0]], [[0, 0], [1, 0], [1, .1], [0, .1]], .5); } }
}
/** The keep, standing on the great hall. Mostly you will see it as a thing that blocks the stars. */
function keep(B) {
  const h = HOUSES[0], y = h.y; let Y = y + 4.4; for (const [hx, hz, t, r] of [[9.2, 3.7, 3.1, 1.3], [7, 3, 2.8, 1.2], [5, 2.4, 2.6, 1.9]]) { B.box('plaster', 28, Y + t / 2, 8, hx * 2, t, hz * 2, { c: .95, uv: 3 }); for (const n of [-1, 1]) for (let a = -hx + 1; a < hx - .4; a += 1.5) { B.box('black', 28 + a, Y + t * .55, 8 + n * (hz + .02), .62, .85, .03); for (let k = -1; k < 2; k++) B.box('plaster', 28 + a + k * .19, Y + t * .55, 8 + n * (hz + .05), .08, .85, .05, { c: .8 }); } B.box('beam', 28, Y + .25, 8, hx * 2 + .06, .5, hz * 2 + .06, { grain: 'x', c: .4 }); roofOver(B, 28, 8, hx + 1.2, hz + 1.2, Y + t, r, hx > 5.5 ? .7 : 0); Y += t + r * .72; }
}
/** Boards that sing. */
function singing(B) { for (const w of WIRES) { const y = floorY(w.x, w.z), L = w.x1 - w.x0, D = w.z1 - w.z0, n = Math.round(D / .22); for (let i = 0; i < n; i++) B.box('dry', w.x, y + .012, w.z0 + (i + .5) * D / n, L, .03, D / n - .012, { grain: 'x', c: 1.0 + rnd(i, w.x) * .35, uv: 1.1 }); for (const s of [-1, 1]) for (let i = 0; i < n; i += 2) B.box('iron', w.x + s * (L / 2 - .12), y + .03, w.z0 + (i + .5) * D / n, .05, .012, .03, { c: 1.2 }); } }

// ---------- everything they left lying about ----------
function garden(B) { // raked gravel: lines that bend round the stones, as water would
  const x0 = 24, x1 = 36, z0 = 20, z1 = 26; for (const [x, z, w, d] of [[30, z0, 12.3, .2], [30, z1, 12.3, .2], [x0, 23, .2, 6], [x1, 23, .2, 6]]) B.box('stone', x, groundY(x, z) + .05, z, w, .2, d, { grain: w > d ? 'x' : 'z', c: .7 });
  for (let r = 0; r < 26; r++) { const z = z0 + .25 + r * .22; let was = null; for (let i = 0; i <= 40; i++) { const x = x0 + .2 + i * .29; let Z = z; for (const g of GRAVES) { const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz) || .01, R = g.r * 1.7; if (d < R + .8) Z += Math.sign(dz || 1) * Math.max(0, R - Math.abs(dz)) * Math.exp(-(dx * dx) / (R * R * .7)); } const p = [x, groundY(x, Z) + .02, Z]; if (was && GRAVES.every(g => Math.hypot(x - g.x, Z - g.z) > g.r * .9)) { const L = Math.hypot(p[0] - was[0], p[2] - was[2]); B.box('plaster', (p[0] + was[0]) / 2, p[1], (p[2] + was[2]) / 2, L + .01, .035, .1, { ry: Math.atan2(-(p[2] - was[2]), p[0] - was[0]), c: .55 }); } was = p; } }
  for (const g of GRAVES) { const q = new THREE.IcosahedronGeometry(1, 3), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), k = 1 + .16 * Math.sin(X * 3.1 + g.k * 9) * Math.sin(Y * 2.7 + g.k * 5) + .08 * Math.sin(Z * 6 + X * 5 + g.k * 20); p.setXYZ(i, X * k * g.r * 1.05, Y * k * g.r * (.9 + g.k * .7), Z * k * g.r * .95); } q.computeVertexNormals(); B.geo('rock', q, g.x, groundY(g.x, g.z) + g.r * .2, g.z, { ry: g.k * 9, tint: [.62, .64, .62], uv: 2 }); }
}
function tools(B) {
  const lean = (x, z, a, kind) => { const y = floorY(x, z); B.geo('dry', haft(1.35), x, y, z, { ry: a, rx: -.2, tint: [.6, .54, .45] }); const tx = Math.sin(a) * -.27, tz = Math.cos(a) * -.27; if (kind) B.box('iron', x + tx, y + 1.3, z + tz, .2, .3, .02, { ry: a, rx: .9, uv: .6 }); else for (let i = -2; i < 3; i++) B.box('iron', x + tx + Math.cos(a) * i * .05, y + 1.42, z + tz - Math.sin(a) * i * .05, .014, .26, .014, { ry: a, rx: -.2 }); };
  for (const [x, z, a, k] of [[13.8, 50.8, 1.57, 1], [42.2, 50.6, -1.57, 0]]) lean(x, z, a, k);
  for (const [x, z, a, l] of [[11.6, 53.4, .3, 1.2]]) { const y = floorY(x, z) + (l > 1 ? .1 : .72), g = []; g.push(new THREE.TorusGeometry(.66, .05, 7, 28)); for (let i = 0; i < 10; i++) g.push(place(new THREE.BoxGeometry(.045, .62, .035), Math.sin(i * .628) * .33, Math.cos(i * .628) * .33, 0, 0, 0, -i * .628)); g.push(new THREE.CylinderGeometry(.09, .09, .16, 10).rotateX(Math.PI / 2)); B.geo('dry', join(g), x, y, z, { ry: a, rx: l > 1 ? Math.PI / 2 - .1 : l, tint: [.6, .56, .5] }); }
}
function well(B, scene) {
  const { x, z } = WELL, y = groundY(x, z); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; for (let k = 0; k < 3; k++) B.box('rock', x + Math.cos(a + k * .16) * .98, y + .12 + k * .25, z + Math.sin(a + k * .16) * .98, .33, .26, .26, { ry: -a - k * .16 + Math.PI / 2, c: .55 + rnd(i, k) * .4, uv: 1.6 }); } for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; B.box('stone', x + Math.cos(a) * .97, y + .83, z + Math.sin(a) * .97, .34, .1, .34, { ry: -a + Math.PI / 2, c: .85 }); }
  for (let k = 0; k < 9; k++) for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + k * .17; B.box('rock', x + Math.cos(a) * .9, y + .6 - k * .3, z + Math.sin(a) * .9, .32, .3, .1, { ry: -a + Math.PI / 2, c: .4 * (1 - k / 11), uv: 1.5 }); } B.geo('black', new THREE.CircleGeometry(1, 22).rotateX(-Math.PI / 2), x, y - 2.05, z, {}); // it goes down further than you would like
  for (const p of POSTS) { B.box('beam', p.x, y + 1.35, p.z, .16, 2.8, .16, { c: .7 }); B.box('stone', p.x, y + .06, p.z, .36, .16, .36, { c: .7 }); } for (const s of [-1, 1]) { B.box('beam', x, y + 2.72, z + s * 1.7, 4.3, .16, .15, { grain: 'x', c: .6 }); B.box('beam', x + s * 1.9, y + 2.8, z, .15, .16, 3.8, { grain: 'z', c: .6 }); } B.box('beam', x, y + 2.86, z, 4, .14, .14, { grain: 'x', c: .6 }); roofOver(B, x, z, 2.7, 2.45, y + 2.9, 1.25, 0);
  B.geo('beam', new THREE.CylinderGeometry(.2, .2, .1, 20).rotateX(Math.PI / 2), x, y + 2.55, z, { tint: [.7, .66, .6] }); for (const s of [-1, 1]) { pole(B, 'cloth', x + s * .2, y + (s > 0 ? 1.1 : 1.6), z, .015, s > 0 ? 2.9 : 1.9, { tint: [.5, .44, .3] }); } B.geo('cedar', new THREE.CylinderGeometry(.17, .14, .3, 16, 1, true), x - .2, y + .55, z, { uv: [3, .5], tint: [.7, .66, .6] });
  B.box('cedar', x, y + .92, z + .92, 1.05, .05, .44, { grain: 'x', c: .9 }); for (const s of [-1, 1]) B.box('dry', x + s * .42, y + .895, z + .92, .06, .05, .4, { c: .6 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .4; if (Math.abs(Math.sin(a) - 1) < .2) continue; B.geo('cloth', new THREE.TorusGeometry(.03, .012, 5, 10), x + Math.cos(a) * 1.13, y + .8, z + Math.sin(a) * 1.13, { ry: -a, tint: [.75, .72, .62] }); } B.geo('cloth', new THREE.TorusGeometry(1.14, .028, 6, 44).rotateX(Math.PI / 2), x, y + .74, z, { tint: [.72, .68, .56] }); // a straw rope, to keep something in
  return mended(scene, x, y + .945, z + .92);
}
/** What stands in each house. */
function furnish(B, scene, T, lamps) {
  const [hall, arm, store, kit, maid] = HOUSES, y = h => h.y + FLOOR, put = (o, x, Y, z, ry = 0) => { o.position.set(x, Y, z); o.rotation.y = ry; scene.add(o); return o; };
  { // the great hall: a dais, a gold screen gone black, and an empty suit of armour that is not empty at night
    const Y = y(hall); B.box('board', 21, Y + .1, 6.7, 7.6, .2, 1.2, { grain: 'x', c: .8 }); const m = new THREE.MeshStandardMaterial({ map: screenTex(), roughness: .5, metalness: .35, side: THREE.DoubleSide }); for (let i = 0; i < 6; i++) { const g = new THREE.PlaneGeometry(.62, 1.6), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setX(k, (i + u.getX(k)) / 6); const o = put(new THREE.Mesh(g, m), 33 + i * .59, Y + .82, 6.6, i % 2 ? .3 : -.3); o.castShadow = true; }
    for (const x of [20, 36]) for (const z of [8.9, 9.9]) B.box('beam', x, Y + 1.25, z < 9 ? 7.1 : 11.6, .2, 2.5, .2, { c: .7 }); for (let i = 0; i < 6; i++) { B.box('dry', 17 + i * .9, Y + .16, 9.5, .3, .025, .3, { c: .5 }); B.box('cloth', 17.4 + i * .9, Y + .04, 10.4, .62, .07, .62, { tint: [.2, .06, .07] }); } }
  { // the armoury
    const Y = y(arm); for (const [x, z, a] of [[7.2, 20.6, .4], [9.1, 20.6, -.1], [11.2, 20.6, -.5]]) { const g = new THREE.Group(), c = new THREE.Mesh(cuirass(), ARM ||= new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, clearcoat: .4, side: THREE.DoubleSide })), h = helmet(); c.castShadow = true; c.position.y = .95; h.position.set(0, 1.62, 0); g.add(c, h); B.box('dry', x, Y + .5, z, .07, 1, .07); B.box('cedar', x, Y + .16, z, .5, .3, .42, { c: .5 }); put(g, x, Y, z, a); } B.box('dry', 8.6, Y + 1, 25.6, 3.4, .06, .1, { grain: 'x' }); B.box('dry', 8.6, Y + .3, 25.6, 3.4, .06, .1, { grain: 'x' }); for (let i = 0; i < 6; i++) { if (i === 3) continue; const s = sword(T); s.rotation.set(0, 0, 1.57); const g = new THREE.Group(); g.add(s); put(g, 7.6, Y + .5 + i * .2, 25.55); } for (let i = 0; i < 7; i++) { B.geo('dry', haft(2.1), 11.9 + rnd(i, 3) * .1, Y, 24.4 + i * .17, { rz: .1, tint: [.5, .4, .3] }); B.box('iron', 11.7, Y + 2.14, 24.4 + i * .17, .03, .2, .012, { rz: .1, c: 1.2 }); } }
  { // where the plates were kept: room for ten
    const Y = y(store); for (const [q, n] of [[.55, 5], [1.05, 5]]) { B.box('dry', 48.2, Y + q, 25.62, 3.4, .05, .42, { grain: 'x', c: .8 }); for (let i = 0; i < n; i++) { if (q > 1 && i === 4) { B.box('dry', 46.8 + i * .7, Y + q + .035, 25.6, .3, .015, .1, { c: .35 }); continue; } const p = wholePlate(); p.rotation.x = 1.25; const g = new THREE.Group(); g.add(p); put(g, 46.8 + i * .7, Y + q + .17, 25.68, Math.PI); } } for (const x of [46.5, 49.9]) B.box('beam', x, Y + .8, 25.62, .08, 1.6, .44); for (let i = 0; i < 5; i++) B.box('cedar', 50.6 + rnd(i, 1) * .4, Y + .16 + (i % 3) * .3, 20.8 + (i > 2 ? .7 : 0), .55, .28, .5, { ry: (rnd(i, 2) - .5) * .2, c: .7 }); }
  { // the kitchen: two fires, one of them warm
    const Y = y(kit); B.box('plaster', 9.4, Y + .32, 44.6, 2.2, .66, .85, { c: .5 }); for (const s of [-1, 1]) { B.box('black', 9.4 + s * .5, Y + .24, 45.03, .42, .34, .02); B.geo('iron', new THREE.CylinderGeometry(.34, .26, .2, 20), 9.4 + s * .5, Y + .72, 44.6, {}); B.geo('cedar', new THREE.CylinderGeometry(.36, .36, .05, 20), 9.4 + s * .5, Y + .84, 44.6, { tint: [.7, .65, .6] }); } lamps.push({ x: 8.9, y: Y + .42, z: 45.5, c: 0xff6a24, i: 2.6, tube: true }); { const o = new THREE.Mesh(new THREE.PlaneGeometry(.36, .26), new THREE.MeshBasicMaterial({ color: 0xc2410f })); put(o, 8.9, Y + .22, 45.045); } for (const [x, z, r] of [[12.4, 45, .3], [6.9, 49, .34], [7.5, 49.3, .26]]) { B.geo('stone', loft([[0, 0, 0, r * .6, r * .6], [0, r * .9, 0, r, r], [0, r * 1.8, 0, r * .8, r * .8], [0, r * 2, 0, r * .62, r * .62]], { seg: 20, rows: 12, uv: [2, 1] }), x, Y, z, { tint: [.42, .3, .22] }); } B.box('cedar', 11.4, Y + .5, 49.3, 1.5, .07, .6, { grain: 'x', c: .8 }); for (const s of [-1, 1]) B.box('dry', 11.4 + s * .65, Y + .24, 49.3, .07, .48, .5); for (let i = 0; i < 4; i++) { B.box('iron', 11 + i * .22, Y + .55, 49.3, .045, .006, .3, { ry: .2 * i, c: 1.3 }); } }
  { // the room where the maids slept: seven sleeping mats, one rolled up
    const Y = y(maid); for (let i = 0; i < 4; i++) { B.box('cloth', 44.3 + i * 1.35, Y + .05, 49, .85, .1, 1.6, { tint: [[.18, .2, .3], [.3, .16, .16], [.2, .24, .2], [.22, .2, .28]][i], uv: 1.2 }); B.box('cloth', 44.3 + i * 1.35, Y + .13, 49.62, .42, .1, .2, { tint: [.5, .47, .4] }); } B.geo('cloth', new THREE.CylinderGeometry(.2, .2, .85, 16).rotateZ(1.57), 50.9, Y + .2, 45, { tint: [.42, .42, .46] }); B.box('dry', 47.4, Y + .25, 44.5, .5, .5, .3, { c: .7 }); B.geo('iron', new THREE.CylinderGeometry(.14, .14, .012, 26).rotateX(1.35), 47.4, Y + .68, 44.55, { tint: [1.4, 1.4, 1.4] }); }
}
let ARM = null;
function lanterns(B, lamps) {
  for (const [x, z, on] of [[23.4, 57.4, 1], [33, 57.2, 0], [22.6, 18.4, 1], [17.4, 33.2, 1], [38.4, 30.4, 0], [19.6, 44.4, 1], [40.6, 54.6, 1]]) { const q = groundY(x, z); pole(B, 'stone', x, q + .09, z, .26, .18); pole(B, 'stone', x, q + .5, z, .095, .8); pole(B, 'stone', x, q + .94, z, .2, .11); for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) B.box('stone', x + a * .12, q + 1.14, z + b * .12, .065, .3, .065); B.geo('stone', new THREE.ConeGeometry(.35, .27, 6), x, q + 1.42, z, { uv: [1.4, .25] }); if (on) lamps.push({ x, y: q + 1.18, z, c: 0xff8a3a, i: 1.8, candle: 1 }); }
}
/** A dark, dried spill. */
function stains(scene, B) {
  const t = splatTex(), m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: .38, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), G = [], add = (F, a, y, w, h, r) => { const g = new THREE.PlaneGeometry(w, h); g.rotateZ(r); g.rotateY(F.ry); const [x, Y, z] = F.at(a, y, .045); G.push(g.translate(x, Y, z)); }, flat = (x, z, y, s, r) => { const g = new THREE.PlaneGeometry(s, s * .8, 1, 1); g.rotateX(-Math.PI / 2); g.rotateY(r); G.push(g.translate(x, y + .012, z)); };
  const y = h => h.y + FLOOR, [hall, arm, , , maid] = HOUSES; for (const [h, x, z, q, r] of [[hall, 28.4, 9.6, 2.2, .4], [arm, 10, 23, 1.4, 2], [maid, 50.6, 46.2, 1.1, 0]]) flat(x, z, y(h), q, r); flat(29.6, 41.8, groundY(28, 41), 1.8, 1.2);
  void B; for (const g of G) { g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.renderOrder = 1; o.receiveShadow = true; o.matrixAutoUpdate = false; scene.add(o); }
}
function rags(scene, T, sway) { for (const [x, z, y, w, h, a] of [[16.4, 53.6, 1.9, .5, .9, .4], [39.4, 48.4, 1.8, .45, .95, 1.4]]) { const g = new THREE.PlaneGeometry(w, h, 8, 10), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const v = (h / 2 - p.getY(k)) / h, u = p.getX(k) / w; p.setZ(k, Math.sin(u * 11 + x) * .04 * (v + .2)); if (v > .75) p.setY(k, p.getY(k) + Math.abs(Math.sin(u * 23 + x * 3)) * .3 * h * (v - .7)); } g.computeVertexNormals(); g.translate(0, -h / 2, 0); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: T.cloth.map, normalMap: T.cloth.normalMap, roughness: .85, color: 0x4a4238, side: THREE.DoubleSide })); o.position.set(x, floorY(x, z) + y, z); o.rotation.order = 'YXZ'; o.rotation.y = a; scene.add(o); if (z !== 78.6) { const R = []; for (const q of [-1, 1]) R.push(place(new THREE.CylinderGeometry(.018, .024, y + .35, 7), q * (w / 2 + .3), (y + .35) / 2 - .1, 0, 0, 0, q * .04)); R.push(place(new THREE.CylinderGeometry(.013, .015, w + 1, 7), 0, y, 0, 0, 0, Math.PI / 2 + .03)); const r = new THREE.Mesh(join(R), new THREE.MeshStandardMaterial({ map: T.beam.map, color: 0x9a8a68, roughness: .8 })); r.position.set(x, floorY(x, z), z); r.rotation.y = a; r.castShadow = true; scene.add(r); } /* a bamboo rail to hang washing on */ sway.push({ o, ax: 'x', amp: .16, sp: 1.2, ph: x }); } }

export function buildWorld(scene, M, T) {
  const B = new Batch(), root = new THREE.Group(), lamps = [], doors = [], sway = [], mass = (x, z) => isMass(tile(x, z)); scene.add(root);
  // map texture for shaders: r = roofed, g = standing water, b = open, a = height of the ground
  const px = new Uint8Array(W * H * 4); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const t = tile(x, z), k = (z * W + x) * 4, c = centre(x, z), f = t === '~' ? 1 : t === ',' ? .55 : Math.hypot(c.x - WELL.x, c.z - WELL.z) < 6 ? .9 : .28; px[k] = isMass(t) || inTunnel(t) ? 255 : 0; px[k + 1] = f * 255; px[k + 2] = isMass(t) || inTunnel(t) ? 0 : 255; px[k + 3] = Math.round(Math.min(1, (t === '#' ? groundY(c.x, c.z) + .4 : groundY(c.x, c.z)) / 5) * 255); }
  const mt = new THREE.DataTexture(px, W, H); mt.magFilter = mt.minFilter = THREE.LinearFilter; mt.needsUpdate = true; U.uMap.value = mt; U.uMapSize.value.set(W * CELL, H * CELL); U.uNoise.value = T.noise;
  ground(scene, M); const trees = cedars(scene, M), reeds = grass(scene);

  // houses
  for (const h of HOUSES) {
    roof(B, scene, M, h);
    for (let cz = h.z0; cz < h.z1; cz++) for (let cx = h.x0; cx < h.x1; cx++) for (const [nx, nz] of DIRS) { if (mass(cx + nx, cz + nz)) continue; const F = frame((cx + .5 + nx * .5) * CELL, (cz + .5 + nz * .5) * CELL, nx, nz, h.y); if (tile(cx, cz) === 'd') { doorway(B, F); continue; } facade(B, F, cx, cz, nx, nz, 1, 1); B.quad('contact', [F.at(-1, .02, .8), F.at(1, .02, .8), F.at(1, .02, 0), F.at(-1, .02, 0)], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    for (let cz = h.z0; cz < h.z1; cz++) for (let cx = h.x0; cx < h.x1; cx++) { const t = tile(cx, cz); if (!isRoom(t)) continue; const c = centre(cx, cz), hole = h.caved && Math.hypot(c.x - (h.x0 + h.x1), c.z - (h.z0 + h.z1)) < 2.4; B.box('dry', c.x, h.y + .1, c.z, 2, .04, 2, { c: .3 }); if (t === 'r') B.box(h === HOUSES[3] ? 'board' : 'tatami', c.x, h.y + FLOOR - .03, c.z, 2, .06, 2, { uv: 2, grain: (cx + cz) & 1 && h !== HOUSES[3] ? 'x' : 'z', c: h === HOUSES[3] ? .55 : .8 });
      if (!hole) { B.box('board', c.x, h.y + 2.56, c.z, 2, .04, 2, { uv: 2, grain: 'x', c: .4 }); for (let i = -1; i < 2; i++) B.box('dry', c.x, h.y + 2.51, c.z + i * .66, 2, .06, .05, { grain: 'x', c: .45 }); } for (const [nx, nz] of DIRS) if (tile(cx + nx, cz + nz) === 'H') interior(B, cx, cz, nx, nz, t, h.y); }
  }
  for (const d of DOORS) { // half open, or off their runners
    const ry = Math.atan2(d.dx, d.dz), g = new THREE.Group(), h = HOUSES.find(q => d.cx >= q.x0 && d.cx < q.x1 && d.cz >= q.z0 && d.cz < q.z1); g.position.set(d.x - d.dx * .12, h.y + FLOOR, d.z - d.dz * .12); g.rotation.y = ry; const a = shojiLeaf(M), b = shojiLeaf(M); a.position.x = -.5; b.position.x = .5; b.position.z = -.04; b.rotation.z = (rnd(d.cx, d.cz) - .5) * .06; g.add(a, b); scene.add(g); doors.push({ x: d.x, z: d.z, a, b, open: 0, want: 0 });
    const F = frame(d.x, d.z, d.dx, d.dz, h.y); plaque(scene, F, 1.32, 1.72, HOUSES.indexOf(h)); }

  // the pond
  { const w = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 6.4).rotateX(-Math.PI / 2), M.water); w.position.set(POOL.x, POOL.y - .13, POOL.z); w.renderOrder = 2; w.receiveShadow = false; scene.add(w); U.uWater.value = POOL.y - .13; for (const [x, z, a, n] of [[12, 34, 0, 9], [12, 40, 0, 9], [16, 37, 1, 7]]) for (let i = 0; i < n; i++) { const g = new THREE.IcosahedronGeometry(.42, 1); B.geo('rock', g, x + (a ? (rnd(i, x) - .5) * .2 : (i - (n - 1) / 2) * .92), POOL.y - .02, z + (a ? (i - (n - 1) / 2) * .92 : (rnd(i, z) - .5) * .2), { ry: rnd(i, z + x) * 6, tint: [.55, .57, .55], s: .75 + rnd(i, a) * .5, uv: 1.5 }); } }
  walls(B); gate(B, scene, lamps); keep(B); singing(B); garden(B); tools(B); const plate = well(B, scene); furnish(B, scene, T, lamps); lanterns(B, lamps); buildHides(B, (x, z, a, b) => frame(x, z, a, b), HIDES); stains(scene, B); rags(scene, T, sway);
  for (const s of SPOTS) stand(B, s); const board = sign(scene, M, SIGN, signTex, 1.3, .96, true);
  const tree = plum(scene, T, PLUM.x, groundY(PLUM.x, PLUM.z), PLUM.z), swarm = moths(scene); lamps.push(tree.lamp, swarm.lamp); for (const [x, z, on] of [[20.4, 14.4, 1], [35.6, 14.4, 0], [15.6, 44.6, 1], [40.4, 44.4, 1], [15.4, 21.4, 0], [40.6, 21.4, 1]]) { const y = groundY(x, z); B.box('dry', x, y + 1.1, z, .06, 2.3, .06, { c: .6 }); B.box('dry', x, y + 2.2, z + .12, .05, .05, .34, { grain: 'z', c: .6 }); const l = chochin(B, scene, x, y + 1.95, z + .24, !!on); if (l) lamps.push(l); }
  B.build(M, root); root.updateMatrixWorld(true); lamps.push({ x: 24.6, y: HOUSES[0].y + 1.1, z: 6.9, c: 0xff8432, i: 1.7, candle: 1 }, { x: 45.4, y: HOUSES[2].y + 1.1, z: 25.4, c: 0xff8a3a, i: 1.3, candle: 1 }, { x: 46.5, y: HOUSES[4].y + .95, z: 44.7, c: 0xff8a3a, i: 1.2, candle: 1 });
  for (const l of lamps) if (l.candle) { const o = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 8).scale(1, 2.1, 1), new THREE.MeshBasicMaterial({ color: 0xffb060 })), g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBlob(), color: 0xff8a3a, transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending })); o.position.set(l.x, l.y - .06, l.z); g.position.copy(o.position); g.scale.setScalar(.55); scene.add(o, g); const c = new THREE.Mesh(new THREE.CylinderGeometry(.017, .021, .12, 8), new THREE.MeshStandardMaterial({ color: 0x9c8f76, roughness: .6, emissive: 0x3a1c08 })); c.position.set(l.x, l.y - .16, l.z); scene.add(c); }

  return { root, lamps, doors, sway, sign: board, trees, reeds, plate, tree, swarm, okiku: null, item: itemOf(T), part: k => partOf(T, k) };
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
  const kinds = new Map(); return i => { const s = SPOTS[i], g = s.set === 5 ? flareOf() : partOf(T, s.set); g.position.set(s.x, s.y, s.z); g.rotation.y = s.ry + (rnd(i, 3) - .5) * .7; const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBlob(), color: s.set === 5 ? 0xff6a4a : 0xffd9a0, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending })); h.scale.setScalar(.7); h.position.y = .12; g.add(h); void kinds; return g; };
}
const flareOf = () => { const flare = new THREE.Group(), fm = new THREE.Mesh(new THREE.CylinderGeometry(.021, .021, .24, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8f1c12, roughness: .55, emissive: 0x330805 })), cap = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, .05, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb9b2a0, roughness: .5 })); fm.position.y = cap.position.y = .03; cap.position.x = .11; flare.add(fm, cap); return flare; };
