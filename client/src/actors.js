// Articulated figures: the man with the axe, the people in raincoats, and your own hands and legs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeLantern, setFlame } from './lantern.js';
import { loft, join, place, paint, axeHead, haft } from './shapes.js';
import { U } from './materials.js';
import { makeArms, figureHand, gesture } from './arms.js';
import { makeHand, skinMaterial } from './hand.js';
export { loadHands } from './hand.js';

const V2 = p => new THREE.Vector2(...p);
const G = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = 'YXZ'; parent.add(g); return g; };
const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; };

/** Cloth falling in folds: a lathe whose radius ripples more the further it hangs. */
function drape(h, prof, { folds = 11, depth = .09, flat = .72, seed = 0, seg = 96, rows = 30 } = {}) {
  const g = new THREE.CylinderGeometry(1, 1, h, seg, rows, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i), v = .5 - y / h, a = Math.atan2(x, z);
    let k = 0; while (k < prof.length - 2 && prof[k + 1][0] < v) k++;
    const [v0, r0] = prof[k], [v1, r1] = prof[k + 1], r = r0 + (r1 - r0) * Math.min(1, Math.max(0, (v - v0) / (v1 - v0)));
    const f = Math.sin(a * folds + seed + Math.sin(v * 5 + seed) * .8) * .65 + Math.sin(a * folds * 2.3 + seed * 3 + v * 3) * .35;
    const R = r * (1 + f * depth * (.25 + v * v * 1.5)); p.setXYZ(i, Math.sin(a) * R, y, Math.cos(a) * R * flat);
  }
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * h * 6); // fine weave
  g.computeVertexNormals(); return g;
}
const fabric = (T, color, o = {}) => new THREE.MeshPhysicalMaterial({ map: T.cloth.map, normalMap: T.cloth.normalMap, roughnessMap: T.cloth.roughnessMap, color, side: THREE.DoubleSide, sheen: .5, sheenRoughness: .6, sheenColor: new THREE.Color(.3, .32, .35), normalScale: new THREE.Vector2(.55, .55), ...o });

function limb(parent, mat, r0, r1, len) { const g = new THREE.CylinderGeometry(r0, r1, len, 12, 3); g.translate(0, -len / 2, 0); return add(parent, g, mat); }
function hand(parent, skin, long) {
  const h = G(parent), palm = loft([[0, .012, 0, .021, .017], [0, -.02, 0, .031, .0165], [.001, -.055, 0, .037, .0155], [.001, -.083, 0, .036, .0125], [.001, -.094, 0, .03, .008]], { seg: 18, rows: 12, lump: .02, uv: [1, 1] }); add(h, palm, skin); const f = [], pad = (o, r, L, r2) => add(o, loft([[0, .004, 0, r * .9, r * .9], [0, -L * .22, 0, r * .94, r * .97], [0, -L * .8, 0, r2, r2], [0, -L - .003, 0, r2 * .9, r2 * .9]], { seg: 10, rows: 6, lump: .02, uv: [.4, .4] }), skin);
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4, a = G(h, thumb ? .031 : -.0275 + i * .0186, thumb ? -.028 : -.088, thumb ? .003 : 0), L = (thumb ? .038 : .043 + (i === 1 || i === 2 ? .007 : 0)) * long, r = thumb ? .0125 : .0104;
    a.rotation.z = thumb ? .7 : (i - 1.5) * .07; pad(a, r, L, r * .92); const b = G(a, 0, -L, 0); add(b, KNUCKLE, skin).scale.setScalar(r * .95); pad(b, r * .94, L * .92, r * .68); add(b, KNUCKLE, skin, 0, -L * .92, 0).scale.set(r * .68, r * .8, r * .68);
    if (long > 1.2) { const n = new THREE.ConeGeometry(.0045, .03, 6); n.rotateX(Math.PI); add(b, n, NAIL, 0, -L * .9 - .012, 0); } f.push([a, b]);
  }
  return { h, f };
}
const KNUCKLE = new THREE.SphereGeometry(1, 10, 8), NAIL = new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: .35 });

function faceGeo() { // a head sculpted by pushing a sphere about
  const g = new THREE.SphereGeometry(1, 72, 56), p = g.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3();
  const bump = (d, x, y, z, w) => Math.exp(-((d.x - x) ** 2 + (d.y - y) ** 2 + (d.z - z) ** 2) / (w * w));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); const f = v.z > 0 ? 1 : 0; let r = 1;
    const eyeL = bump(v, -.36, .06, .9, .19), eyeR = bump(v, .36, .06, .9, .19), nose = bump(v, 0, -.12, 1, .1) + bump(v, 0, .06, 1, .075) * .55;
    const jaw = bump(v, .03, -.62, .78, .16), cheekL = bump(v, -.5, -.3, .8, .2), cheekR = bump(v, .5, -.32, .8, .2);
    r += f * (-.085 * eyeL - .085 * eyeR + .2 * nose + .035 * bump(v, 0, -.43, .9, .12) - .035 * bump(v, 0, -.46, .9, .035) + .05 * jaw + .035 * (bump(v, -.36, .24, .9, .16) + bump(v, .36, .24, .9, .16)) + .03 * (cheekL + cheekR)); const y = v.y * r, nar = y < 0 ? 1 + y * .27 : 1; p.setXYZ(i, v.x * r * .079 * nar, y * .112, v.z * r * .095);
      const lip = Math.min(1, bump(v, 0, -.45, .9, .1) * 1.1), lid = Math.min(1, (eyeL + eyeR) * .8), hair = Math.min(1, bump(v, -.36, .235, .9, .085) * 1.2 * (Math.abs(v.y - .235) < .05) + bump(v, .36, .235, .9, .085) * 1.2 * (Math.abs(v.y - .235) < .05)), q = .92 + .1 * Math.sin(v.x * 9 + 2) * Math.sin(v.y * 7); let R = .27 * q, Gc = .165 * q, B = .115 * q; const mx = (a, r2, g2, b2) => { R += (r2 - R) * a; Gc += (g2 - Gc) * a; B += (b2 - B) * a; }; mx(lid * .6, .15, .075, .055); mx(lip * .6, .23, .085, .07); mx(cheekL * .25 + cheekR * .25, .4, .16, .12); mx(hair * .9, .02, .014, .012); c.set([R, Gc, B], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}


const CLOAKS = [0x8a6a14, 0x24405c, 0x39482f, 0x6b1f1a]; // raincoats: mustard, navy, olive, red
/** Rubberised cotton: heavy folds, a wet sheen. */
const coat = (T, color, o = {}) => new THREE.MeshPhysicalMaterial({ map: T.cloth.map, normalMap: T.cloth.normalMap, color, side: THREE.DoubleSide, roughness: .74, clearcoat: .16, clearcoatRoughness: .5, normalScale: new THREE.Vector2(.6, .6), ...o });
/** A rubber boot, sole at y 0, toe toward +z. */
let bootG = null; const boot = () => bootG ||= join([loft([[0, .34, -.01, .062, .066], [0, .26, -.012, .055, .06], [0, .16, -.006, .046, .054], [0, .1, .012, .046, .07], [0, .062, .042, .046, .122], [0, .035, .062, .049, .152], [0, .012, .066, .05, .158], [0, 0, .066, .05, .158]], { seg: 20, rows: 18, folds: .025, count: 4, cap: false, uv: [1, 1] }), place(new THREE.TorusGeometry(.064, .006, 6, 22), 0, .335, -.01, Math.PI / 2)]);
/** One mesh for each joint and material instead of a hundred little ones: nothing between two joints ever moves on its own. keep: a part that must stay separate. */
function squash(root, keep) {
  const joints = []; root.updateMatrixWorld(true); root.traverse(o => { if (!o.isMesh) joints.push(o); });
  const inside = o => { for (let p = o; p; p = p.parent) if (p === keep) return true; return false; };
  for (const j of joints) {
    if (inside(j)) continue; const by = new Map(); for (const m of j.children) if (m.isMesh && !m.children.length && !m.isInstancedMesh && !inside(m)) { const l = by.get(m.material); l ? l.push(m) : by.set(m.material, [m]); }
    for (const [mat, list] of by) {
      if (list.length < 2) continue; const names = Object.keys(list[0].geometry.attributes).filter(n => list.every(m => m.geometry.attributes[n]));
      const g = mergeGeometries(list.map(m => { const s = m.geometry, c = new THREE.BufferGeometry(); for (const n of names) c.setAttribute(n, s.attributes[n].clone()); c.setIndex(s.index ? s.index.clone() : Array.from({ length: s.attributes.position.count }, (_, i) => i)); m.updateMatrix(); return c.applyMatrix4(m.matrix); })); if (!g) continue;
      const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; j.remove(...list); j.add(o);
    }
  }
  root.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * o.scale.x < .085) o.castShadow = false; } }); // buttons and fingers throw no shadow anyone would miss
}
/** Bend a hand once and for good, so its twenty small pieces can be joined. */
const clench = (f, p0, q0) => { for (const [p, q] of f) { p.rotation.x = p0; q.rotation.x = q0; } };
function fuse(wr, skin) { const L = []; wr.updateMatrixWorld(true); const inv = wr.matrixWorld.clone().invert(); wr.traverse(o => { if (o.isMesh && o.material === skin) L.push([o, inv.clone().multiply(o.matrixWorld)]); }); if (!L.length) return; for (const [o, m] of L) { o.removeFromParent(); m.decompose(o.position, o.quaternion, o.scale); wr.add(o); } }

const figures = new Map();
/** Each cloak is built once and used again, match after match. */
export function avatarOf(T, slot) { let a = figures.get(slot); if (!a) figures.set(slot, a = makeAvatar(T, slot)); return a; }
function makeAvatar(T, slot) {
  const root = new THREE.Group(), body = G(root), R = {}, cloak = coat(T, CLOAKS[slot]), dark = fabric(T, 0x1f2226), rubber = new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: .42, clearcoat: .5 }), skin = new THREE.MeshPhysicalMaterial({ color: 0xa87f63, roughness: .6, sheen: .3 }), wood = new THREE.MeshStandardMaterial({ map: T.beam.map, normalMap: T.beam.normalMap, roughness: .6 });
  R.legs = [-1, 1].map(s => { const h = G(body, s * .085, .72, 0); limb(h, dark, .07, .05, .36); const k = G(h, 0, -.36, 0); limb(k, dark, .05, .04, .28); const ft = add(k, boot(), rubber, 0, -.35, .0); return { h, k, ft }; });
  add(body, drape(.58, [[0, .178], [.3, .196], [1, .226]], { folds: 7, depth: .07, seed: slot }), cloak, 0, .775, 0);
  R.chest = G(body, 0, 1.02, 0); add(R.chest, drape(.48, [[0, .08], [.16, .185], [.5, .205], [1, .18]], { folds: 6, depth: .05, seed: slot + 4, rows: 14 }), cloak, 0, .19, 0);
  // a placket with buttons, and a canvas rucksack with its straps
  add(R.chest, loft([[0, -.5, .172, .02, .012], [0, -.2, .155, .02, .012], [0, .1, .158, .02, .012], [0, .38, .12, .018, .012]], { seg: 6, rows: 14, uv: [.2, 2] }), cloak); for (let i = 0; i < 5; i++) add(R.chest, new THREE.SphereGeometry(.0085, 8, 6).scale(1, 1, .5), rubber, 0, .33 - i * .15, i ? .176 : .145); const pack = fabric(T, 0x4a4433);
  add(R.chest, loft([[0, -.12, -.23, .135, .062], [0, -.09, -.235, .152, .082], [0, .1, -.235, .146, .084], [0, .25, -.222, .128, .074], [0, .285, -.21, .09, .04]], { seg: 26, rows: 16, folds: .02, count: 4, seed: slot, shape: (t, a) => .16 * Math.sin(a * 2) ** 2, uv: [2, 1.4] }), pack); add(R.chest, loft([[0, .16, -.243, .152, .09], [0, .24, -.232, .142, .09], [0, .3, -.212, .1, .05]], { seg: 24, rows: 8, shape: (t, a) => .16 * Math.sin(a * 2) ** 2, uv: [2, .5] }), pack); for (const q of [-1, 1]) add(R.chest, loft([[q * .1, .02, -.17, .018, .006], [q * .15, .02, .06, .018, .007], [q * .125, .2, .165, .018, .007], [q * .11, .36, .1, .018, .007], [q * .1, .39, -.06, .018, .007], [q * .09, .26, -.18, .018, .006]].map(k => { k = k.slice(); k[1] += k[2] * 1e-3; return k; }), { seg: 7, rows: 26, uv: [.2, 2] }), pack);
  R.head = G(R.chest, 0, .55, .01); add(R.head, faceGeo(), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .56, sheen: .25, sheenColor: new THREE.Color(.6, .25, .15) })); limb(R.head, skin, .04, .05, .16);
  const white = new THREE.MeshPhysicalMaterial({ color: 0x9d978a, roughness: .2, clearcoat: 1 }), iris = new THREE.MeshPhysicalMaterial({ color: 0x0d0704, roughness: .1, clearcoat: 1 }), lidM = new THREE.MeshStandardMaterial({ color: 0x8a5a42, roughness: .6 });
  for (const s of [-1, 1]) { const e = G(R.head, s * .029, .007, .0735); add(e, new THREE.SphereGeometry(.0112, 18, 14), white); add(e, new THREE.SphereGeometry(.0058, 14, 10), iris, 0, 0, .0066); const up = add(e, new THREE.SphereGeometry(.0126, 20, 8, 0, 6.29, 0, 1.22), lidM); up.rotation.x = .16; const lo = add(e, new THREE.SphereGeometry(.0122, 20, 8, 0, 6.29, 0, 1.1), lidM); lo.rotation.x = Math.PI - .12; }
  const hood = new THREE.SphereGeometry(1, 36, 26, 0, Math.PI * 2, 0, Math.PI * .86), hp = hood.attributes.position; // the hood, drawn up against the snow
  for (let i = 0; i < hp.count; i++) { let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); const fr = z > .35 && y > -.75 ? Math.min(1, (z - .35) * 2.2) : 0; z -= fr * (z - .56) * .95; x *= 1 + fr * .06; const low = y < -.2 ? (-.2 - y) * .55 : 0; hp.setXYZ(i, x * (.112 + low * .07), y * .145 + .008, z * (.13 + low * .03) - .008); } hood.computeVertexNormals(); add(R.head, hood, cloak);
  add(R.head, new THREE.TorusGeometry(.0855, .009, 8, 34).scale(1.0, 1.36, 1.2), cloak, 0, .008, .072);
  R.arms = [-1, 1].map(s => { const sh = G(R.chest, s * .175, .36, 0); add(sh, new THREE.SphereGeometry(.062, 20, 14), cloak, -s * .012, -.024, 0); add(sh, drape(.3, [[0, .065], [1, .1]], { folds: 5, depth: .08, flat: .7, seed: s, rows: 8, seg: 32 }), cloak, 0, -.13, 0); const el = G(sh, 0, -.27, 0); add(el, new THREE.SphereGeometry(.07, 16, 12), cloak); add(el, drape(.24, [[0, .088], [1, .125]], { folds: 5, depth: .1, flat: .72, seed: s + 2, rows: 8, seg: 32 }), cloak, 0, -.09, -.02); limb(el, skin, .03, .022, .25); const wr = G(el, 0, -.25, 0), hh = s < 0 ? figureHand(wr, s, 'wire', Math.PI) : figureHand(wr, s); return { s, sh, el, wr, f: hh.f, hand: hh }; });
  // the lantern hangs from the right fist (the figure faces +z, so its right is -x)
  const A = R.arms[0], stick = G(A.wr, 0, -.085, 0); R.swing = G(stick, 0, 0, 0); const L = makeLantern({ scale: .95 }); R.swing.add(L); R.lantern = L; R.stick = stick; L.traverse(o => { o.castShadow = false; });
  clench(A.f, -1.1, -1.3); root.updateMatrixWorld(true); for (const q of R.arms) fuse(q.wr, skin); squash(root, L); L.traverse(o => { o.castShadow = false; });
  let ph = 0, down = 0, lamp = 1, vy = 0, sway = 0, lp = 0; const lampPos = new THREE.Vector3();
  return {
    root, R, lampPos,
    update(dt, time, s) { // s: {speed, pitch, lantern, state}
      ph += dt * (2.2 + s.speed * 2.5) * (s.speed > .2 ? 1 : 0); const w = Math.min(1, s.speed / 2.2), run = Math.max(0, (s.speed - 2.6) / 1.6);
      down += ((s.state === 'down' ? 1 : 0) - down) * Math.min(1, dt * 5); body.rotation.x = down * 1.42; body.position.set(0, down * .2 + Math.abs(Math.sin(ph)) * .028 * w, 0);
      R.legs.forEach((l, i) => { const a = ph + i * Math.PI; l.h.rotation.x = -Math.sin(a) * (.42 + run * .3) * w; l.k.rotation.x = Math.max(0, Math.cos(a)) * (.6 + run * .6) * w; });
      const cr = R.cr = (R.cr || 0) + ((s.crouch ? 1 : 0) - (R.cr || 0)) * Math.min(1, dt * 8); if (cr > .01) { body.position.y -= cr * .3; for (const l of R.legs) { l.h.rotation.x -= cr * .95; l.k.rotation.x += cr * 1.5; } } R.chest.rotation.set(.05 + run * .22 + cr * .35, Math.sin(ph) * .07 * w, 0); R.head.rotation.x = -s.pitch * .75 + Math.sin(time * 1.1) * .02 - down * .5;
      const [a, b] = R.arms; a.sh.rotation.set(-.62 + Math.sin(ph) * .08 * w - s.pitch * .25, 0, -.14); a.el.rotation.x = -.95; a.wr.rotation.x = .25; R.stick.rotation.x = 1.32 - .05 - (R.chest.rotation.x) + s.pitch * .25 - down; b.sh.rotation.set(Math.sin(ph) * (.35 + run * .4) * w, 0, .14); b.el.rotation.x = -.25 - run * .8; gesture(R, body, s, dt, time);
      const f = Math.cos(ph) * w; vy += ((f - lp) * 6 - sway * 28 - vy * 2.4) * dt; lp = f; sway += vy * dt; R.swing.rotation.set(sway * .8 + Math.sin(time * 1.4) * .03, 0, sway * .5 + Math.sin(time * 1.1) * .04);
      lamp += ((s.lantern && s.state === 'up' ? 1 : 0) - lamp) * Math.min(1, dt * 9); setFlame(R.lantern, lamp); R.lantern.getWorldPosition(lampPos); lampPos.y -= .24; return lamp;
    },
  };
}

/** Your own legs, seen when you look down: the skirt of your raincoat, trousers, rubber boots. */
export function makeLegs(T) {
  const root = new THREE.Group(), cloth = coat(T, 0xffffff), pants = fabric(T, 0x23262b), rubber = new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: .42, clearcoat: .5 });
  root.rotation.order = 'YXZ'; const legs = [-1, 1].map(s => { const h = G(root, s * .095, .8, -.05), k = G(h, 0, -.38, .03); limb(h, pants, .078, .062, .39); limb(k, pants, .066, .064, .2); const a = G(k, 0, -.42, .02); add(a, boot(), rubber, 0, .0, .0).rotation.x = .02; return { h, k, a }; });
  add(root, drape(.46, [[0, .168], [.4, .188], [1, .2]], { folds: 9, depth: .1, flat: .68, seed: 2, rows: 16, seg: 72 }), cloth, 0, .84, -.13); const lap = new THREE.SphereGeometry(.17, 28, 12, 0, 6.2832, 0, 1.5); lap.scale(.94, .4, .66); add(root, lap, cloth, 0, 1.04, -.145); const shut = new THREE.CylinderGeometry(.176, .176, .012, 32); shut.scale(1, 1, .72); add(root, shut, cloth, 0, .99, -.13); 
  // the lantern hangs a hand's breadth from your hip: let cloth that close soak up the glare instead of burning white
  for (const m of [cloth, pants, rubber]) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight*=.22/(1.+max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))*.35);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'near'; }
  squash(root); root.traverse(o => { if (o.isMesh) o.castShadow = false; }); let amp = 0, side = 0, fwd = 1;
  return {
    root, color(slot) { cloth.color.setHex(CLOAKS[slot]); },
    /** phase: the same one that makes your view bob. f, r: how much of the movement is forwards and to the right. */
    update(dt, phase, speed, f, r) {
      const e = Math.min(1, dt * 9); amp += (Math.min(1, speed / 2.2) - amp) * e; fwd += (f - fwd) * e; side += (r - side) * e; const run = Math.max(0, Math.min(1, (speed - 2.6) / 1.6)), ph = phase + Math.PI / 2;
      legs.forEach((l, i) => { const a = ph + i * Math.PI, sw = Math.sin(a), lift = Math.max(0, Math.cos(a)) * amp; l.h.rotation.x = -.13 - (sw * (.4 + run * .2) * fwd + lift * .28) * amp; l.h.rotation.z = -sw * .2 * side * amp; l.k.rotation.x = .03 + lift * (.62 + run * .5); l.a.rotation.x = -(l.h.rotation.x + l.k.rotation.x) * .8 - Math.max(0, sw) * .12 * amp * fwd; });
      root.position.y += Math.abs(Math.sin(phase)) * .02 * amp;
    },
  };
}
/** Your own sleeve, hand and lantern. Rides the camera with spring inertia. */
const HX = .25, HY = -.085, HZ = -.46;
export function makeHands(T, low = false) {
  const root = new THREE.Group(), skin = new THREE.MeshPhysicalMaterial({ color: 0x7a5540, roughness: .72, sheen: .4, sheenColor: new THREE.Color(.5, .2, .1), emissive: 0x6b3a20, emissiveIntensity: .12 }), wood = new THREE.MeshStandardMaterial({ map: T.beam.map, normalMap: T.beam.normalMap, roughness: .5 }), cl = coat(T, 0x8a6a14, { emissive: 0x2a2010, emissiveMap: T.cloth.map, emissiveIntensity: .7 }), g = G(root, HX, HY, HZ);
  const stick = G(g, .012, -.02, .012), swing = G(stick), L = makeLantern({ scale: .62 }); swing.add(L); L.userData.glow.scale.setScalar(.7);
  const arms = makeArms(root, { cloth: cl, tone: 0xad8a76, glow: 0.1, props: { flare: new THREE.Mesh(new THREE.CylinderGeometry(.0125, .0125, .2, 14).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x8f1c12, roughness: .4, clearcoat: .5 })), stone: new THREE.Mesh(new THREE.IcosahedronGeometry(.03, 2).scale(1.15, .8, .95), new THREE.MeshStandardMaterial({ color: 0x5c5c58, roughness: .85 })) }, low, grip: { parent: g, at: [.012, -.021, .012], axis: [-1, 0, .1], back: [.12, -.3, .95], elbow: [.3, -.5, .8], r: .0024, skew: 0, pose: 'wire' } }), AS = {};
  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  let sx = 0, sz = 0, vx = 0, vz = 0, lamp = 1, raise = 1, lagX = 0, lagY = 0; const flamePos = new THREE.Vector3();
  return {
    root, flamePos, arms, L, color(slot) { cl.color.setHex(CLOAKS[slot]); },
    update(dt, time, s) { // s: {dyaw, dpitch, bobX, bobY, speed, on, dread, down}
      const k = Math.min(dt, .04); vx += (-sx * 60 - vx * 3.2 + s.dpitch * 26 - s.accel * 1.6) * k; vz += (-sz * 60 - vz * 3.2 + s.dyaw * 30 + s.bobX * 9) * k; sx += vx * k; sz += vz * k;
      const was = raise; raise += ((s.down ? -.6 : s.on ? 1 : .28) - raise) * Math.min(1, dt * 6); lagX += (THREE.MathUtils.clamp(s.dyaw * 1.1, -.09, .09) - lagX) * Math.min(1, dt * 9); lagY += (THREE.MathUtils.clamp(s.dpitch * .8, -.06, .06) - lagY) * Math.min(1, dt * 9);
      Object.assign(AS, { do: s.do, aid: s.aid, prog: s.prog, run: s.run, bob: s.bob, dread: s.dread / 100, lift: (raise - was) / Math.max(dt, .004) * .12 }); arms.quality(!!s.low); arms.update(dt, time, AS);
      const tr = s.dread / 100, sh = tr * tr * .007; g.position.set(HX + lagX + s.bobX * .012 + Math.sin(time * 31) * sh, HY - (1 - raise) * .2 - lagY + s.bobY * .012 + Math.sin(time * 37 + 1) * sh, HZ); g.rotation.set(-(1 - raise) * .5, 0, lagX * .8);
      swing.rotation.set(-g.rotation.x - (s.pitch || 0) * .8 + sx + Math.sin(time * 1.3) * .03, -.3, sz + Math.sin(time * .9) * .035); lamp += ((s.on ? 1 : 0) - lamp) * Math.min(1, dt * 11);
      const fl = lamp * (.88 + .08 * Math.sin(time * 11 + Math.sin(time * 7) * 2) + .05 * Math.sin(time * 23.7) - tr * .28 * Math.max(0, Math.sin(time * 17) * Math.sin(time * 5.3))); setFlame(L, fl); L.getWorldPosition(flamePos); flamePos.y -= .16; return fl;
    },
  };
}
