// The oldest tree, up on its feet. One sculpted body (tree.mesh.js, made by tools/sculpt) on one skeleton: root wound round root, a cold light where a heart would be. Both hands really hold the branch, whatever it is doing.
import * as THREE from 'three';
import { loft, join, place } from './shapes.js';
import { makeHand } from './hand.js';
import { tube } from './props.js';
import { blobTex } from './textures.js';
import { G, unpack, skinned, rig, handOf, hide, levelOf } from './sculpt.js';
import { BARK } from './treeskin.js';
import * as MESH from './tree.mesh.js';
const add = (p, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
const L1 = .325, L2 = .295, clamp = THREE.MathUtils.clamp, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

const T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), T3 = new THREE.Vector3(), UP = new THREE.Vector3(), LO = new THREE.Vector3(), HA = new THREE.Vector3(), DN = new THREE.Vector3(0, -1, 0), X = new THREE.Vector3(), Yv = new THREE.Vector3(), Z = new THREE.Vector3(), MA = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), TA = new THREE.Vector3(), HN = new THREE.Vector3(), AX = new THREE.Vector3();
/** Two bones to a point. target, haft axis (or null) and the elbow's hint are in the space of the figure's root. */
function reach(root, chest, a, target, axis, hint) {
  T1.copy(target).applyMatrix4(root.matrixWorld); chest.worldToLocal(T1).sub(a.sh.position); let L = clamp(T1.length(), .12, L1 + L2 - .004); T1.normalize(); HN.copy(hint).transformDirection(root.matrixWorld); T3.setFromMatrixScale(chest.matrixWorld); Q1.setFromRotationMatrix(MA.extractRotation(chest.matrixWorld)); Q2.copy(Q1).invert(); HN.applyQuaternion(Q2); T2.copy(HN).addScaledVector(T1, -HN.dot(T1)).normalize();
  const co = clamp((L1 * L1 + L * L - L2 * L2) / (2 * L1 * L), -1, 1), si = Math.sqrt(1 - co * co); UP.copy(T1).multiplyScalar(co * L1).addScaledVector(T2, si * L1); LO.copy(T1).multiplyScalar(L).sub(UP).normalize(); UP.normalize(); a.sh.quaternion.setFromUnitVectors(DN, UP); Q3.copy(a.sh.quaternion).invert(); LO.applyQuaternion(Q3); a.el.quaternion.setFromUnitVectors(DN, LO);
  if (!axis) { a.wr.quaternion.identity(); return; } // turn the palm so the haft lies across it
  HA.copy(axis).transformDirection(root.matrixWorld).applyQuaternion(Q2).applyQuaternion(Q3); Q3.copy(a.el.quaternion).invert(); HA.applyQuaternion(Q3).normalize(); X.copy(HA).multiplyScalar(a.s < 0 ? -1 : 1); Yv.copy(DN).negate(); Yv.addScaledVector(X, -Yv.dot(X)); if (Yv.lengthSq() < .02) Yv.set(0, 0, 1).addScaledVector(X, -X.z); Yv.normalize(); Z.crossVectors(X, Yv); MA.makeBasis(X, Yv, Z); a.wr.quaternion.setFromRotationMatrix(MA);
}
/** How he holds it: grip x, y, z; the angle of the haft (0 straight up, + forward, - back over the shoulder); its lean to one side; the chest's bend; whether the left hand is on it. */
const POSE = { drag: [-.36, .80, -.10, -2.46, -.10, .38, 0], carry: [-.2, .98, .24, .62, .55, .34, 1], raise: [-.05, 1.86, .03, -.92, .10, -.10, 1], chop: [-.02, 1.0, .66, 2.0, .04, .62, 1], stuck: [-.02, .72, .62, 2.22, .04, .74, 1], look: [-.22, .92, .2, .35, .4, .5, 1], shoulder: [-.2, 1.12, .2, -.75, -.1, .24, 0], cower: [-.3, 1.0, .02, .12, -.1, -.02, 0] };
const FOR = { patrol: 'drag', investigate: 'carry', stalk: 'carry', hunt: 'carry', windup: 'raise', raise: 'raise', scare: 'raise', lunge: 'chop', chop: 'chop', stuck: 'stuck', flare: 'look', search: 'carry', listen: 'look', feast: 'stuck', wander: 'drag', cower: 'cower' }, RATE = { raise: 7.5, chop: 26, stuck: 16, drag: 3.2 };

const wood = (t, a) => { const m = Math.sin(a * 2 + t * 5) * .5 + Math.sin(a * 5 + t * 11) * .3; return m > .35 ? [.5, .72, .34] : [.8 + m * .3, .78 + m * .3, .72 + m * .3]; };
export function makeKiller(T, q = 'high') {
  const D = unpack(MESH), K = D.K, root = new THREE.Group(), body = G(root, 0, .98, 0), R = { arms: [], legs: [], eyes: [] }; let now = levelOf(q);
  // the skeleton, standing the way it was sculpted: arms a little away from the sides
  const chest = R.chest = G(body, 0, .06, 0); R.neck = G(chest, 0, K.NECK[1] - 1.04, K.NECK[2]); R.head = G(R.neck, ...K.HEAD.map((v, i) => v - K.NECK[i])); R.jaw = G(R.head, ...K.HINGE);
  R.arms = [-1, 1].map(s => { const sh = G(chest, s * K.SH[0], K.SH[1] - 1.04, K.SH[2]), el = G(sh, 0, -L1, 0), wr = G(el, 0, -L2, 0); sh.rotation.z = s * K.ARM; return { s, sh, el, wr }; });
  R.legs = [-1, 1].map(s => { const h = G(body, s * K.HIP[0], K.HIP[1] - .98, 0), k = G(h, 0, K.KNEE[1] - K.HIP[1], K.KNEE[2]), f = G(k, 0, K.ANK[1] - K.KNEE[1], K.ANK[2] - K.KNEE[2]); return { s, h, k, f }; });
  const [ar, al] = R.arms, [lr, ll] = R.legs, B = [body, chest, R.neck, R.head, R.jaw, al.sh, al.el, al.wr, ll.h, ll.k, ll.f, ar.sh, ar.el, ar.wr, lr.h, lr.k, lr.f], swap = b => b > 4 ? b + 6 : b, sets = {}, uHeart = { value: 1 }, mats = l => sets[l] ||= BARK(T, l, hide, uHeart), M = [], put = (part, side = 1) => { const m = rig(root, skinned(D[part], { side, swap: side < 0 ? swap : undefined }), mats(now).wood, B); m.userData.mat = 'wood'; M.push(m); return m; };
  put('head'); put('torso'); for (const s of [1, -1]) { put('arm', s); put('leg', s); }
  for (const a of R.arms) { a.sh.rotation.z = 0; const h = a.hand = makeHand(a.wr, mats(now).hand, { side: a.s, shape: handOf(D, 'hand', K.joints, a.s), pose: 'haft' }); h.h.castShadow = true; h.h.userData.mat = 'hand'; M.push(h.h); }
  const glow = new THREE.SpriteMaterial({ map: blobTex(), color: 0x6fb8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .8 });
  for (const s of [-1, 1]) { const e = G(R.head, s * .0345, .012, .060), h = new THREE.Sprite(glow); e.add(new THREE.Mesh(new THREE.SphereGeometry(.0036, 10, 8), new THREE.MeshBasicMaterial({ color: 0xcfeaff })), h); h.scale.setScalar(.052); h.position.z = .010; R.eyes.push(e); }
  const heart = new THREE.Sprite(glow.clone()); heart.scale.setScalar(.34); heart.position.set(0, .225, .10); chest.add(heart); const axe = R.axe = G(root); { // what it carries: one of its own dead branches
    const dead = new THREE.MeshStandardMaterial({ map: T.beam.map, normalMap: T.beam.normalMap, roughness: .8, vertexColors: true, color: 0xb0a89a }), g = [loft([[0, -.34, 0, .02, .02], [.01, -.05, .0, .022, .022], [-.012, .3, .006, .026, .026], [.012, .6, 0, .034, .034], [0, .78, .01, .05, .046]], { seg: 14, rows: 26, lump: .2, folds: .1, count: 5, uv: [1, 4], color: wood })]; for (let i = 0; i < 6; i++) { const a = -.9 + i * .36; g.push(tube([[Math.sin(a) * .03, .74, .02], [Math.sin(a) * .1, .88, .06], [Math.sin(a) * .13, .93, .16], [Math.sin(a) * .1, .86, .26 + (i % 2) * .05]], .017, 10, 6, .85)); } for (let i = 0; i < 9; i++) { const a = i * 2.1, y = .1 + i * .07; g.push(place(new THREE.ConeGeometry(.009, .05, 5), Math.sin(a) * .035, y, Math.cos(a) * .035, 1.4, a)); } add(axe, join(g), dead); }
  R.light = new THREE.PointLight(0x86a6c4, 0, 5, 2); root.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); root.visible = false; root.scale.setScalar(1.2); const rags = []; let gape = 0;
  const quality = v => { const n = levelOf(v); for (const m of M) m.geometry.setIndex(m.geometry.userData.lod[n < 2 ? 1 : 0]); if (n === now) return false; now = n; const S = mats(n); for (const m of M) m.material = S[m.userData.mat]; return true; }; quality(q);
  const st = { pose: POSE.drag.slice(), ph: 0, lx: 0, lz: 0, speed: 0, tw: 0, twT: 1, twX: 0, now: 'drag', breath: 0 }, head3 = new THREE.Vector3(), tip = new THREE.Vector3();
  return {
    root, R, st, tip, quality,
    /** straight into the swing, with no easing */
    strike() { const p = POSE.raise; for (let i = 0; i < p.length; i++) st.pose[i] = p[i]; },
    /** mode: what the rules say he is doing. near: whether anyone is close enough to need his light. */
    update(dt, time, mode, near) {
      const name = FOR[mode] || 'drag', P = POSE[name], e = 1 - Math.exp(-(RATE[name] || 6) * dt), sp = Math.hypot(root.position.x - st.lx, root.position.z - st.lz) / Math.max(dt, .001), hunt = mode === 'stalk' || mode === 'hunt'; st.lx = root.position.x; st.lz = root.position.z; st.speed += ((sp < 12 ? sp : 0) - st.speed) * Math.min(1, dt * 7); for (let i = 0; i < 7; i++) st.pose[i] += (P[i] - st.pose[i]) * e; st.now = name;
      st.ph += st.speed * dt * 3.7; const w = Math.min(1, st.speed / 1.2), ph = st.ph, a = Math.sin(ph), limp = Math.max(0, Math.sin(ph + .5)) * .035 * w; st.breath += dt * (hunt ? 4.4 : 2.1); const br = Math.sin(st.breath) * .012; if ((st.twT -= dt) < 0) { st.twT = 1.4 + Math.random() * 4; st.twX = (Math.random() - .5) * (hunt ? .25 : .7); } st.tw += (st.twX - st.tw) * Math.min(1, dt * 5);
      const raise = clamp((st.pose[1] - 1.1) / .7, 0, 1), low = clamp((.98 - st.pose[1]) / .3, 0, 1) * clamp(st.pose[2] * 2, 0, 1), bend = st.pose[5]; body.position.y = .98 - .05 - limp - low * .2 - Math.abs(Math.cos(ph)) * .022 * w; body.position.z = -.06 + raise * .03 - low * .1; body.rotation.set(.08 + (hunt ? .1 : 0), a * .07 * w, a * .035 * w + (name === 'drag' ? .05 : 0));
      chest.rotation.set(bend + br * 1.5, -a * .1 * w + (name === 'drag' ? -.1 : 0), -a * .05 * w); chest.scale.set(1 + br, 1, 1 + br * 1.6); R.neck.rotation.set(-bend * .42 + .16, 0, 0); R.head.rotation.set(-bend * .42 - .1 - raise * .22 + (mode === 'stuck' ? .3 : 0), st.tw * .8 + (name === 'look' ? Math.sin(time * .9) * .5 : 0), .09 + st.tw * .22 + (hunt ? Math.sin(time * 13) * .012 : 0)); for (const q of R.eyes) q.rotation.set(-.06, Math.sin(time * 2.3) * .05, 0);
      R.legs.forEach((l, i) => { const q = ph + i * Math.PI, s = Math.sin(q), lift = Math.max(0, Math.cos(q)) * w, stance = i ? -.22 : .16, plant = (raise + low) * stance * 1.5; l.h.rotation.set(-.12 - s * .42 * w - lift * .22 + (1 - w) * plant - low * .5, l.s * .12, l.s * .05); l.k.rotation.x = .22 + lift * .78 + low * .85 + (i === 0 ? .05 : 0); l.f.rotation.x = -(l.h.rotation.x + l.k.rotation.x) * .85 - body.rotation.x; }); rags.forEach((o, i) => { o.rotation.x = Math.sin(time * 1.6 + i * 2) * .06 - st.speed * .1 * Math.cos(o.rotation.y); });
      // the axe first, then the hands to it
      const [gx, gy, gz, th, lean, , both] = st.pose, bob = a * .02 * w; axe.position.set(gx, gy + bob + br, gz); AX.set(lean, Math.cos(th), Math.sin(th)).normalize(); axe.quaternion.setFromUnitVectors(T1.set(0, 1, 0), AX); axe.quaternion.multiply(Q1.setFromAxisAngle(T2.set(0, 1, 0), raise * .85)); if (name === 'drag') { const y = gy + bob + AX.y * .86; axe.position.y += Math.max(0, .12 - y); }
      body.updateMatrixWorld(true); root.updateMatrixWorld(true); const [r, l] = R.arms; TA.copy(axe.position).addScaledVector(AX, -.02); reach(root, chest, r, TA, AX, HN2.set(-.9, -.5, -.35)); if (both > .5) { TA.copy(axe.position).addScaledVector(AX, .3 + .1 * raise); reach(root, chest, l, TA, AX, HN2.set(.9, -.5, -.3)); } else reach(root, chest, l, TA.set(.33 + a * .02, .74, .1 - a * .2 * w), null, HN2.set(.6, -.1, -1)); r.hand.update(dt, raise, 9); l.hand.to(both > .5 ? 'haft' : 'claw'); l.hand.update(dt, raise, 7); axe.updateMatrixWorld(true); tip.set(0, .8, 0).applyMatrix4(axe.matrixWorld); void head3;
      { const still = mode === 'cower', beat = still ? .12 : hunt ? .75 + .45 * Math.max(0, Math.sin(time * 7.5)) : .5 + .2 * Math.sin(time * 1.7); uHeart.value += (beat - uHeart.value) * Math.min(1, dt * 8); glow.opacity = Math.min(1, .25 + uHeart.value * .7); heart.material.opacity = uHeart.value * .30; gape += ((still ? 0 : hunt || name === 'raise' || name === 'chop' ? .34 + .08 * Math.sin(time * 17) : .06 + .05 * Math.sin(time * 1.1)) - gape) * Math.min(1, dt * 6); R.jaw.rotation.x = gape; }
      R.light.intensity = near ? .5 : 0;
    },
  };
}
const HN2 = new THREE.Vector3();
