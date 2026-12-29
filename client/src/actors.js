// Articulated figures: the onryo, the hooded companions, and your own hand holding the lantern.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeChochin, setFlame } from './lantern.js';
import { buildOiwa, lensHair } from './oiwa.js';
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
  const h = G(parent), palm = new THREE.SphereGeometry(1, 14, 10); palm.scale(.034, .05, .017); add(h, palm, skin, 0, -.045, 0); const f = [];
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4, a = G(h, thumb ? .03 : -.026 + i * .0175, thumb ? -.03 : -.085, 0), L = (thumb ? .035 : .042 + (i === 1 || i === 2 ? .008 : 0)) * long;
    a.rotation.z = thumb ? .7 : (i - 1.5) * .09; limb(a, skin, .0092, .0082, L); add(a, KNUCKLE, skin).scale.setScalar(.0096); const b = G(a, 0, -L, 0); add(b, KNUCKLE, skin).scale.setScalar(.0084); limb(b, skin, .0082, .0062, L * .9); add(b, KNUCKLE, skin, 0, -L * .9, 0).scale.setScalar(.0063);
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
      const lip = Math.min(1, bump(v, 0, -.45, .9, .1) * 1.1), lid = Math.min(1, (eyeL + eyeR) * .8), hair = Math.min(1, bump(v, -.36, .235, .9, .085) * 1.2 * (Math.abs(v.y - .235) < .05) + bump(v, .36, .235, .9, .085) * 1.2 * (Math.abs(v.y - .235) < .05)), q = .92 + .1 * Math.sin(v.x * 9 + 2) * Math.sin(v.y * 7); let R = .36 * q, Gc = .205 * q, B = .135 * q; const mx = (a, r2, g2, b2) => { R += (r2 - R) * a; Gc += (g2 - Gc) * a; B += (b2 - B) * a; }; mx(lid * .6, .15, .075, .055); mx(lip * .6, .23, .085, .07); mx(cheekL * .25 + cheekR * .25, .4, .16, .12); mx(hair * .9, .02, .014, .012); c.set([R, Gc, B], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}

const lag = new THREE.Vector3();
export function makeOnryo(T, q) {
  const root = new THREE.Group(), { R, body, quality, hand: spare } = buildOiwa(T, root, q), turn = new THREE.Matrix4(), tilt = new THREE.Euler(0, 0, 0, 'YXZ');
  R.light = new THREE.PointLight(0x7fb4c4, 0, 5, 2); R.light.position.set(0, 1.5, .5); root.add(R.light);
  root.visible = false; const st = { twitch: 0, tw: new THREE.Vector3(), lastX: 0, lastZ: 0, pose: 0 };
  return {
    root, R, st, quality, spare,
    /** snap straight into the lunge, hair thrown back off her eyes */
    strike() { st.pose = 1; st.tw.set(0, 0, 0); st.twitch = .25; R.hair.userData.lag.set(0, 0, 0); },
    /** mode drives the posture; `time` is quantised so she moves like missing frames */
    update(dt, time, mode, near) {
      const hunt = mode === 'hunt' || mode === 'scare', tq = Math.floor(time * (hunt ? 11 : 7)) / (hunt ? 11 : 7), s = (f, p = 0) => Math.sin(tq * f + p);
      if ((st.twitch -= dt) < 0) { st.twitch = hunt ? .12 + Math.random() * .5 : .7 + Math.random() * 3; st.tw.set((Math.random() - .5) * .7, (Math.random() - .5) * .9, (Math.random() - .5) * 1.1).multiplyScalar(hunt ? 1 : .55); }
      st.tw.multiplyScalar(Math.exp(-dt * 6)); st.pose += ((hunt ? 1 : 0) - st.pose) * Math.min(1, dt * 3); const h = st.pose, feast = mode === 'feast';
      body.position.y = .02 + s(1.4) * .025; body.rotation.set(.05 + h * .2, s(.9) * .04, s(.7) * .05); R.chest.rotation.set(.16 + h * .28 + s(1.1) * .03 + (feast ? .6 : 0), s(1.3) * .06, .07 + s(.8) * .05);
      R.neck.rotation.set(-.05 - h * .3, 0, .16 + h * .22); R.head.rotation.set(.2 - h * .28 + st.tw.x, st.tw.y * .6, .24 + st.tw.z + s(.6) * .05);
      tilt.set(-(R.head.rotation.x + R.neck.rotation.x + R.chest.rotation.x + body.rotation.x) * .8, 0, -(R.head.rotation.z + R.neck.rotation.z + R.chest.rotation.z) * .8); R.hair.userData.under.value = 0; // rooted in the scalp, but it still hangs straight down
      R.hair.userData.part.value = mode === 'scare' ? 1 : 0;
      if (mode === 'scare') { R.head.rotation.x = -(body.rotation.x + R.chest.rotation.x + R.neck.rotation.x) - .06 + st.tw.x * .3; R.head.rotation.z = -.12 + st.tw.z * .4; tilt.set(-.12, 0, .06); } R.hair.userData.turn.value.setFromMatrix4(turn.makeRotationFromEuler(tilt)); // chin up, so you get all of her face
      for (const a of R.arms) { const o = a.s > 0 ? 1.3 : 0; a.sh.rotation.set(-.55 - h * .95 + s(1.2, o) * .08 + (a.s < 0 ? .12 : 0), 0, a.s * (.16 + s(.9, o) * .03)); a.el.rotation.set(-.75 + h * .35 + s(1.5, o) * .07, 0, 0); a.wr.rotation.set(1.15 - h * 1.0 + s(2.1, o) * .1, 0, a.s * .15); a.f.forEach(([p, q], i) => { const c = i === 4 ? .2 : .16 + h * .22 + Math.max(0, s(3.3, i + o)) * .3; p.rotation.x = c * (h > .5 ? -.7 : -.6); q.rotation.x = -c - .2; }); }
      const vx = (root.position.x - st.lastX) / Math.max(dt, .001), vz = (root.position.z - st.lastZ) / Math.max(dt, .001); st.lastX = root.position.x; st.lastZ = root.position.z;
      const c = Math.cos(root.rotation.y), sn = Math.sin(root.rotation.y), lx = -(vx * c - vz * sn), lz = -(vx * sn + vz * c); if (Math.hypot(vx, vz) > 18) lag.set(0, 0, 0); else lag.set(THREE.MathUtils.clamp(lx, -2, 2) * .06, 0, THREE.MathUtils.clamp(lz, -2, 2) * .06); R.hair.userData.lag.lerp(lag, Math.min(1, dt * 4));
      R.light.intensity = mode === 'scare' ? .8 + s(23) * .3 : near ? .55 + s(9) * .15 : 0; for (const e of R.eyes) e.rotation.set(s(7) * .04, s(5) * .08, 0);
    },
  };
}

const CLOAKS = [0x2f3b52, 0x5a2f2a, 0x37452f, 0x4d4152];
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
  const root = new THREE.Group(), body = G(root), R = {}, cloak = fabric(T, CLOAKS[slot]), dark = fabric(T, new THREE.Color(CLOAKS[slot]).multiplyScalar(.5)), skin = new THREE.MeshPhysicalMaterial({ color: 0xa87f63, roughness: .6, sheen: .3 }), wood = new THREE.MeshStandardMaterial({ map: T.beam.map, normalMap: T.beam.normalMap, roughness: .6 });
  R.legs = [-1, 1].map(s => { const h = G(body, s * .085, .72, 0); limb(h, dark, .07, .05, .36); const k = G(h, 0, -.36, 0); limb(k, dark, .05, .04, .28); const ft = add(k, new THREE.BoxGeometry(.085, .035, .24), wood, 0, -.32, .04); add(k, new THREE.BoxGeometry(.08, .05, .02), wood, 0, -.345, .09); add(k, new THREE.BoxGeometry(.08, .05, .02), wood, 0, -.345, -.02); const f = new THREE.SphereGeometry(1, 10, 8); f.scale(.036, .03, .1); add(k, f, fabric(T, 0x9a978c), 0, -.285, .045); return { h, k, ft }; });
  add(body, drape(.78, [[0, .17], [.3, .2], [1, .27]], { folds: 9, depth: .1, seed: slot }), cloak, 0, .66, 0);
  R.chest = G(body, 0, 1.02, 0); add(R.chest, drape(.48, [[0, .08], [.16, .185], [.5, .205], [1, .18]], { folds: 6, depth: .05, seed: slot + 4, rows: 14 }), cloak, 0, .19, 0);
  const obi = new THREE.CylinderGeometry(.19, .195, .12, 32, 1, true); obi.scale(1, 1, .75); add(R.chest, obi, dark, 0, .0, 0);
  R.head = G(R.chest, 0, .55, .01); add(R.head, faceGeo(), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .56, sheen: .25, sheenColor: new THREE.Color(.6, .25, .15) })); limb(R.head, skin, .04, .05, .16);
  const white = new THREE.MeshPhysicalMaterial({ color: 0x9d978a, roughness: .2, clearcoat: 1 }), iris = new THREE.MeshPhysicalMaterial({ color: 0x0d0704, roughness: .1, clearcoat: 1 }), lidM = new THREE.MeshStandardMaterial({ color: 0x8a5a42, roughness: .6 });
  for (const s of [-1, 1]) { const e = G(R.head, s * .029, .007, .0735); add(e, new THREE.SphereGeometry(.0112, 18, 14), white); add(e, new THREE.SphereGeometry(.0058, 14, 10), iris, 0, 0, .0066); const up = add(e, new THREE.SphereGeometry(.0126, 20, 8, 0, 6.29, 0, 1.22), lidM); up.rotation.x = .16; const lo = add(e, new THREE.SphereGeometry(.0122, 20, 8, 0, 6.29, 0, 1.1), lidM); lo.rotation.x = Math.PI - .12; }
  const mask = new THREE.SphereGeometry(1, 40, 24, Math.PI, Math.PI, 1.72, 1.1), mk = mask.attributes.position; for (let i = 0; i < mk.count; i++) { const x = mk.getX(i), y = mk.getY(i), z = Math.abs(mk.getZ(i)), n = Math.exp(-x * x * 14); mk.setXYZ(i, x * .09, y * .118 + .004 + n * .012 * (y > -.35), z * (.104 + n * .014 * (y > -.6)) + Math.sin(x * 14 + y * 9) * .0012); } mask.computeVertexNormals(); add(R.head, mask, fabric(T, new THREE.Color(CLOAKS[slot]).multiplyScalar(.75)), 0, 0, -.001); // the zukin's end, drawn across nose and mouth against the rain
  const hood = new THREE.SphereGeometry(1, 36, 26, 0, Math.PI * 2, 0, Math.PI * .86), hp = hood.attributes.position; // okoso-zukin: a cloth hood open at the face
  for (let i = 0; i < hp.count; i++) { let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); const fr = z > .35 && y > -.75 ? Math.min(1, (z - .35) * 2.2) : 0; z -= fr * (z - .42) * .95; x *= 1 + fr * .06; const low = y < -.2 ? (-.2 - y) * .55 : 0; hp.setXYZ(i, x * (.112 + low * .07), y * .145 + .008, z * (.13 + low * .03) - .008); } hood.computeVertexNormals(); add(R.head, hood, cloak);
  add(R.head, new THREE.TorusGeometry(.088, .013, 8, 30).scale(.98, 1.28, 1), dark, 0, .005, .058);
  R.arms = [-1, 1].map(s => { const sh = G(R.chest, s * .175, .36, 0); add(sh, new THREE.SphereGeometry(.066, 20, 14), cloak, 0, -.016, 0); add(sh, drape(.3, [[0, .065], [1, .1]], { folds: 5, depth: .08, flat: .7, seed: s, rows: 8, seg: 32 }), cloak, 0, -.13, 0); const el = G(sh, 0, -.27, 0); add(el, new THREE.SphereGeometry(.07, 16, 12), cloak); add(el, drape(.24, [[0, .088], [1, .125]], { folds: 5, depth: .1, flat: .72, seed: s + 2, rows: 8, seg: 32 }), cloak, 0, -.09, -.02); limb(el, skin, .03, .022, .25); const wr = G(el, 0, -.25, 0), hh = s < 0 ? figureHand(wr, s, 'pole', 0) : figureHand(wr, s); if (s < 0) hh.h.rotation.z = .95; return { s, sh, el, wr, f: hh.f, hand: hh }; });
  // lantern on its pole in the right hand (the avatar faces +z, so its right is -x)
  const A = R.arms[0], stick = G(A.wr, 0, -.07, 0); const st = new THREE.CylinderGeometry(.009, .012, .5, 8); st.rotateX(Math.PI / 2); add(stick, st, wood, 0, 0, .17); R.swing = G(stick, 0, 0, .4); const L = makeChochin('御用', { scale: .95 }); R.swing.add(L); R.lantern = L; R.stick = stick; L.traverse(o => { o.castShadow = false; });
  clench(A.f, -1.1, -1.3); root.updateMatrixWorld(true); for (const q of R.arms) fuse(q.wr, skin); squash(root, L); L.traverse(o => { o.castShadow = false; });
  let ph = 0, down = 0, lamp = 1, vy = 0, sway = 0, lp = 0; const lampPos = new THREE.Vector3();
  return {
    root, R, lampPos,
    update(dt, time, s) { // s: {speed, pitch, lantern, state}
      ph += dt * (2.2 + s.speed * 2.5) * (s.speed > .2 ? 1 : 0); const w = Math.min(1, s.speed / 2.2), run = Math.max(0, (s.speed - 2.6) / 1.6);
      down += ((s.state === 'down' ? 1 : 0) - down) * Math.min(1, dt * 5); body.rotation.x = down * 1.42; body.position.set(0, down * .2 + Math.abs(Math.sin(ph)) * .028 * w, 0);
      R.legs.forEach((l, i) => { const a = ph + i * Math.PI; l.h.rotation.x = -Math.sin(a) * (.42 + run * .3) * w; l.k.rotation.x = Math.max(0, Math.cos(a)) * (.6 + run * .6) * w; });
      R.chest.rotation.set(.05 + run * .22, Math.sin(ph) * .07 * w, 0); R.head.rotation.x = -s.pitch * .75 + Math.sin(time * 1.1) * .02 - down * .5;
      const [a, b] = R.arms; a.sh.rotation.set(-.75 + Math.sin(ph) * .08 * w - s.pitch * .3, 0, -.12); a.el.rotation.x = -.85; a.wr.rotation.x = 0; R.stick.rotation.x = 1.45 + s.pitch * .3 - down; b.sh.rotation.set(Math.sin(ph) * (.35 + run * .4) * w, 0, .14); b.el.rotation.x = -.25 - run * .8; gesture(R, body, s, dt, time);
      const f = Math.cos(ph) * w; vy += ((f - lp) * 6 - sway * 28 - vy * 2.4) * dt; lp = f; sway += vy * dt; R.swing.rotation.set(sway * .8 + Math.sin(time * 1.4) * .03, 0, sway * .5 + Math.sin(time * 1.1) * .04);
      lamp += ((s.lantern && s.state === 'up' ? 1 : 0) - lamp) * Math.min(1, dt * 9); setFlame(R.lantern, lamp); R.lantern.getWorldPosition(lampPos); lampPos.y -= .25; return lamp;
    },
  };
}

/** What touches the lens when she has you: a curtain of wet hair, and a hand. */
export function makeLens(ghost) {
  const root = new THREE.Group(), hair = lensHair(), arm = G(root), h = ghost.spare(arm); root.visible = false; root.add(hair); arm.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });
  return { root, hair, hand: arm, fingers: h.f };
}
/** Your own legs, seen when you look down: robe tucked up out of the wet, gaiters, tabi, wooden sandals. */
export function makeLegs(T) {
  const root = new THREE.Group(), cloth = fabric(T, 0x39465c), wrap = fabric(T, 0x23262e), tabi = fabric(T, 0xb4bcc6), wood = new THREE.MeshStandardMaterial({ map: T.beam.map, normalMap: T.beam.normalMap, roughness: .55, color: 0x9c8468 }), thong = new THREE.MeshStandardMaterial({ color: 0x5a1512, roughness: .7 }), skin = new THREE.MeshPhysicalMaterial({ color: 0x857062, roughness: .6 });
  root.rotation.order = 'YXZ'; const legs = [-1, 1].map(s => {
    const h = G(root, s * .095, .8, -.05), k = G(h, 0, -.38, .03); limb(h, cloth, .074, .06, .34); limb(h, skin, .056, .05, .39); add(k, new THREE.SphereGeometry(.053, 14, 10), skin); limb(k, wrap, .047, .033, .34); for (const y of [-.07, -.2, -.3]) { const c = new THREE.TorusGeometry(.05 + y * .035, .0045, 5, 18); c.rotateX(Math.PI / 2); add(k, c, thong, 0, y, 0); }
    const a = G(k, 0, -.345, .03), f = new THREE.SphereGeometry(1, 20, 14), p = f.attributes.position; // a split-toed sock
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), toe = Math.max(0, z), cut = z > .45 ? Math.exp(-((x + s * .28) ** 2) * 160) * (z - .45) * 1.1 : 0; p.setXYZ(i, x * (.036 + toe * .012), y * (.044 - toe * .02) * (1 - cut * .8) + (z < 0 ? .012 : 0), z * .118 - cut * .03); } f.computeVertexNormals(); add(a, f, tabi, 0, 0, .062); limb(a, tabi, .038, .036, .06).position.y = .055;
    const b = new THREE.BoxGeometry(.098, .02, .255, 3, 1, 8), q = b.attributes.position; for (let i = 0; i < q.count; i++) { const e = Math.abs(q.getZ(i)) / .1275; q.setX(i, q.getX(i) * (1 - e ** 6 * .28)); } b.computeVertexNormals(); add(a, b, wood, 0, -.034, .066); for (const z of [.095, -.025]) add(a, new THREE.BoxGeometry(.092, .04, .02), wood, 0, -.06, z);
    for (const e of [-1, 1]) { const c = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-s * .012, -.018, .15), new THREE.Vector3(e * .024, .03, .108), new THREE.Vector3(e * .046, -.018, .035)]), 10, .0062, 6); add(a, c, thong); }
    return { h, k, a };
  });
  add(root, drape(.46, [[0, .168], [.4, .188], [1, .2]], { folds: 9, depth: .1, flat: .68, seed: 2, rows: 16, seg: 72 }), cloth, 0, .84, -.13); const lap = new THREE.SphereGeometry(.17, 28, 12, 0, 6.2832, 0, 1.5); lap.scale(.94, .4, .66); add(root, lap, cloth, 0, 1.04, -.145); const shut = new THREE.CylinderGeometry(.176, .176, .012, 32); shut.scale(1, 1, .72); add(root, shut, cloth, 0, .99, -.13); const obi = new THREE.CylinderGeometry(.166, .172, .09, 32, 1, true); obi.scale(1, 1, .72); add(root, obi, wrap, 0, 1.03, -.13);
  // the lantern hangs a hand's breadth from your hip: let cloth that close soak up the glare instead of burning white
  for (const m of [cloth, wrap, tabi, wood, thong, skin]) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight*=.22/(1.+max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))*.35);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'near'; }
  squash(root); root.traverse(o => { if (o.isMesh) o.castShadow = false; }); let amp = 0, side = 0, fwd = 1;
  return {
    root,
    /** phase: the same one that makes your view bob. f, r: how much of the movement is forwards and to the right. */
    update(dt, phase, speed, f, r) {
      const e = Math.min(1, dt * 9); amp += (Math.min(1, speed / 2.2) - amp) * e; fwd += (f - fwd) * e; side += (r - side) * e; const run = Math.max(0, Math.min(1, (speed - 2.6) / 1.6)), ph = phase + Math.PI / 2;
      legs.forEach((l, i) => { const a = ph + i * Math.PI, sw = Math.sin(a), lift = Math.max(0, Math.cos(a)) * amp; l.h.rotation.x = -.13 - (sw * (.4 + run * .2) * fwd + lift * .28) * amp; l.h.rotation.z = -sw * .2 * side * amp; l.k.rotation.x = .03 + lift * (.62 + run * .5); l.a.rotation.x = -(l.h.rotation.x + l.k.rotation.x) * .8 - Math.max(0, sw) * .12 * amp * fwd; });
      root.position.y += Math.abs(Math.sin(phase)) * .02 * amp;
    },
  };
}
/** Your own sleeve, hand, pole and lantern. Rides the camera with spring inertia. */
export function makeHands(T, low = false) {
  const root = new THREE.Group(), skin = new THREE.MeshPhysicalMaterial({ color: 0x7a5540, roughness: .72, sheen: .4, sheenColor: new THREE.Color(.5, .2, .1), emissive: 0x6b3a20, emissiveIntensity: .12 }), wood = new THREE.MeshStandardMaterial({ map: T.beam.map, normalMap: T.beam.normalMap, roughness: .5 }), cl = fabric(T, 0x39465c, { sheen: 0, normalScale: new THREE.Vector2(.25, .25), roughness: 1, roughnessMap: null, emissive: 0x4a4038, emissiveMap: T.cloth.map, emissiveIntensity: .8 }), g = G(root, .27, -.215, -.42);
  const pole = new THREE.CylinderGeometry(.0062, .0085, .46, 10); pole.rotateX(Math.PI / 2); pole.translate(0, 0, -.13); const stick = G(g, .035, .0, -.0); stick.rotation.set(.42, .16, 0); add(stick, pole, wood);
  const swing = G(stick, 0, 0, -.35), L = makeChochin('御用', { scale: .62 }); swing.add(L); L.userData.glow.scale.setScalar(.95);
  const arms = makeArms(root, { cloth: cl, tone: 0xad8a76, glow: 0.12, low, grip: { parent: g, at: [.035, .012, -.018], axis: [-.14, .4, -.9], back: [.86, -.42, .2], elbow: [.42, -.6, .68], r: .0078, skew: .5, pose: 'pole' } }), AS = {};
  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  const ofuda = new THREE.Group(); root.add(ofuda);
  let sx = 0, sz = 0, vx = 0, vz = 0, lamp = 1, raise = 1, lagX = 0, lagY = 0; const flamePos = new THREE.Vector3();
  return {
    root, flamePos, arms, L,
    update(dt, time, s) { // s: {dyaw, dpitch, bobX, bobY, speed, on, dread, down}
      const k = Math.min(dt, .04); vx += (-sx * 60 - vx * 3.2 + s.dpitch * 26 - s.accel * 1.6) * k; vz += (-sz * 60 - vz * 3.2 + s.dyaw * 30 + s.bobX * 9) * k; sx += vx * k; sz += vz * k;
      const was = raise; raise += ((s.down ? -.6 : s.on ? 1 : .28) - raise) * Math.min(1, dt * 6); lagX += (THREE.MathUtils.clamp(s.dyaw * 1.1, -.09, .09) - lagX) * Math.min(1, dt * 9); lagY += (THREE.MathUtils.clamp(s.dpitch * .8, -.06, .06) - lagY) * Math.min(1, dt * 9);
      Object.assign(AS, { do: s.do, aid: s.aid, prog: s.prog, run: s.run, bob: s.bob, dread: s.dread / 100, lift: (raise - was) / Math.max(dt, .004) * .12 }); arms.quality(!!s.low); arms.update(dt, time, AS);
      const tr = s.dread / 100, sh = tr * tr * .007; g.position.set(.27 + lagX + s.bobX * .012 + Math.sin(time * 31) * sh, -.215 - (1 - raise) * .24 - lagY + s.bobY * .012 + Math.sin(time * 37 + 1) * sh, -.42); g.rotation.set(-(1 - raise) * .5, 0, lagX * .8);
      swing.rotation.set(-.42 - g.rotation.x + sx + Math.sin(time * 1.3) * .03, -.16, sz + Math.sin(time * .9) * .035); lamp += ((s.on ? 1 : 0) - lamp) * Math.min(1, dt * 11);
      const fl = lamp * (.88 + .08 * Math.sin(time * 11 + Math.sin(time * 7) * 2) + .05 * Math.sin(time * 23.7) - tr * .28 * Math.max(0, Math.sin(time * 17) * Math.sin(time * 5.3))); setFlame(L, fl); L.getWorldPosition(flamePos); flamePos.y -= .16; return fl;
    },
  };
}
