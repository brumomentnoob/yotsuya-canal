// Shino. One sculpted body (shino.mesh.js, made by tools/sculpt) on one skeleton. Her face looks where she is going; her chest looks where she has been. She walks backwards, and it is always towards you.
import * as THREE from 'three';
import { makeHand } from './hand.js';
import { blobTex } from './textures.js';
import { U } from './materials.js';
import { G, unpack, skinned, rig, handOf, hairOn, hide, levelOf, EASE } from './sculpt.js';
import { SHINO } from './shinoskin.js';
import * as MESH from './shino.mesh.js';
const { L1, L2 } = MESH.HEADER, clamp = THREE.MathUtils.clamp, WAIST = .95;

const T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), T3 = new THREE.Vector3(), UP = new THREE.Vector3(), LO = new THREE.Vector3(), HA = new THREE.Vector3(), DN = new THREE.Vector3(0, -1, 0), X = new THREE.Vector3(), Yv = new THREE.Vector3(), Z = new THREE.Vector3(), MA = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), TA = new THREE.Vector3(), HN = new THREE.Vector3(), AX = new THREE.Vector3();
/** Two bones to a point. target, haft axis (or null) and the elbow's hint are in the space of the figure's root. */
function reach(root, chest, a, target, axis, hint) {
  T1.copy(target).applyMatrix4(root.matrixWorld); chest.worldToLocal(T1).sub(a.sh.position); let L = clamp(T1.length(), .12, L1 + L2 - .004); T1.normalize(); HN.copy(hint).transformDirection(root.matrixWorld); T3.setFromMatrixScale(chest.matrixWorld); Q1.setFromRotationMatrix(MA.extractRotation(chest.matrixWorld)); Q2.copy(Q1).invert(); HN.applyQuaternion(Q2); T2.copy(HN).addScaledVector(T1, -HN.dot(T1)).normalize();
  const co = clamp((L1 * L1 + L * L - L2 * L2) / (2 * L1 * L), -1, 1), si = Math.sqrt(1 - co * co); UP.copy(T1).multiplyScalar(co * L1).addScaledVector(T2, si * L1); LO.copy(T1).multiplyScalar(L).sub(UP).normalize(); UP.normalize(); a.sh.quaternion.setFromUnitVectors(DN, UP); Q3.copy(a.sh.quaternion).invert(); LO.applyQuaternion(Q3); a.el.quaternion.setFromUnitVectors(DN, LO);
  if (!axis) { a.wr.quaternion.identity(); return; } // turn the palm so the haft lies across it
  HA.copy(axis).transformDirection(root.matrixWorld).applyQuaternion(Q2).applyQuaternion(Q3); Q3.copy(a.el.quaternion).invert(); HA.applyQuaternion(Q3).normalize(); X.copy(HA).multiplyScalar(a.s < 0 ? -1 : 1); Yv.copy(DN).negate(); Yv.addScaledVector(X, -Yv.dot(X)); if (Yv.lengthSq() < .02) Yv.set(0, 0, 1).addScaledVector(X, -X.z); Yv.normalize(); Z.crossVectors(X, Yv); MA.makeBasis(X, Yv, Z); a.wr.quaternion.setFromRotationMatrix(MA);
}
function eye() {
  const m = new THREE.MeshPhysicalMaterial({ roughness: .16, clearcoat: 1, clearcoatRoughness: .03, emissive: 0x0b1216, emissiveIntensity: .6 });
  m.onBeforeCompile = s => { s.uniforms.uNoise = U.uNoise; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=normalize(position);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vE; uniform sampler2D uNoise;').replace('#include <map_fragment>', `float r=acos(clamp(vE.z,-1.,1.)),a=atan(vE.y,vE.x); vec3 n=texture2D(uNoise,vec2(a*.6366,r*.35)).rgb; float vein=smoothstep(.03,.0,abs(n.r-.5))*smoothstep(.40,.95,r);
      vec3 c=mix(vec3(.40,.43,.43),vec3(.16,.15,.17),smoothstep(.5,1.1,r+(n.g-.5)*.5)); c=mix(c,vec3(.10,.03,.04),vein*.7); float iris=smoothstep(.47,.44,r); c=mix(c,mix(vec3(.30,.33,.34),vec3(.13,.15,.16),smoothstep(.32,.46,r))+n.b*.02,iris); c=mix(c,vec3(.17,.19,.195),smoothstep(.235,.19,r)); c=mix(c,vec3(.20,.24,.26),smoothstep(.55,.75,n.g)*iris*.35); diffuseColor.rgb=c;`).replace('#include <opaque_fragment>', EASE); };
  m.customProgramCacheKey = () => 'shinoEye'; return m;
}
/** Where her hands want to be, right then left (x, y, z, before her); how far she bends over backwards; the pitch of her head; how open her mouth is; how far the hands have closed. */
const POSE = {
  drift: [-.27, .70, -.10, .29, .72, -.05, .16, .10, .12, .1], hush: [-.24, .69, -.02, .25, .69, -.02, .02, .02, .04, 0], look: [-.25, .86, .16, .30, .74, -.02, .26, -.06, .2, .3],
  hunt: [-.20, 1.22, .50, .25, 1.02, .42, .34, -.12, .55, .35], raise: [-.40, 1.74, .22, .42, 1.80, .16, -.14, -.02, 1, .05], grab: [-.17, 1.42, .50, .17, 1.42, .50, .30, -.16, .85, .6], fall: [-.24, .16, .62, .26, .14, .58, 1.02, -.72, .5, .4], led: [-.23, .70, .05, .24, .69, .02, .10, .24, .03, .2],
};
const FOR = { patrol: 'drift', wander: 'drift', investigate: 'look', listen: 'look', search: 'look', flare: 'look', stalk: 'hunt', hunt: 'hunt', windup: 'raise', raise: 'raise', scare: 'raise', lunge: 'grab', chop: 'grab', grab: 'grab', stuck: 'fall', feast: 'fall', cower: 'hush', follow: 'led' }, RATE = { raise: 8, grab: 24, fall: 13, drift: 3, led: 2.2, hush: 5 };

export function makeKiller(T, q = 'high') {
  const D = unpack(MESH), K = D.K, root = new THREE.Group(), body = G(root, 0, .90, 0), R = { arms: [], legs: [], eyes: [] }; let now = levelOf(q);
  const chest = R.chest = G(body, 0, WAIST - .90, 0); R.neck = G(chest, 0, K.NECK[1] - WAIST, K.NECK[2]); R.head = G(R.neck, ...K.HEAD.map((v, i) => v - K.NECK[i])); R.jaw = G(R.head, ...K.HINGE);
  R.arms = [-1, 1].map(s => { const sh = G(chest, s * K.SH[0], K.SH[1] - WAIST, K.SH[2]), el = G(sh, 0, -L1, 0), wr = G(el, 0, -L2, 0); sh.rotation.z = s * K.ARM; return { s, sh, el, wr }; });
  R.legs = [-1, 1].map(s => { const h = G(body, s * K.HIP[0], K.HIP[1] - .90, 0), k = G(h, 0, K.KNEE[1] - K.HIP[1], K.KNEE[2]), f = G(k, 0, K.ANK[1] - K.KNEE[1], K.ANK[2] - K.KNEE[2]); return { s, h, k, f }; });
  const [ar, al] = R.arms, [lr, ll] = R.legs, B = [body, chest, R.neck, R.head, R.jaw, al.sh, al.el, al.wr, ll.h, ll.k, ll.f, ar.sh, ar.el, ar.wr, lr.h, lr.k, lr.f], swap = b => b > 4 ? b + 6 : b, sets = {}, mats = l => sets[l] ||= SHINO(T, l, hide, K), M = [], put = (part, side = 1) => { const m = rig(root, skinned(D[part], { side, swap: side < 0 ? swap : undefined }), mats(now)[part], B); m.userData.mat = part; M.push(m); return m; };
  put('head'); put('torso'); for (const s of [1, -1]) { put('arm', s); put('leg', s); }
  for (const a of R.arms) { a.sh.rotation.z = 0; const w = G(a.wr); w.rotation.y = Math.PI; const h = a.hand = makeHand(w, mats(now).hand, { side: a.s, shape: handOf(D, 'hand', K.joints, a.s), pose: 'claw' }); h.h.castShadow = true; h.h.userData.mat = 'hand'; M.push(h.h); }
  const hair = hairOn(R.head, D, now, { color: 0x07080a, key: 'shHair' }), ball = new THREE.Mesh(new THREE.SphereGeometry(K.ER, 28, 20), eye()), good = G(R.head, ...K.EYE[1]); good.add(ball); R.eyes.push(good);
  { const e = G(R.head, .0305, .001, .060), g = new THREE.Sprite(new THREE.SpriteMaterial({ map: blobTex(), color: 0xa8d4e0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5 })); g.scale.setScalar(.024); g.position.z = .008; e.add(new THREE.Mesh(new THREE.SphereGeometry(.0022, 10, 8), new THREE.MeshBasicMaterial({ color: 0xcfe6ea })), g); R.eyes.push(e); } // something small and wet, a long way back
  const bell = G(body, .15, .02, .07); { const brass = new THREE.MeshStandardMaterial({ color: 0x9a7a3a, metalness: .85, roughness: .38 }), cord = new THREE.MeshStandardMaterial({ color: 0x7a1d16, roughness: .8 }), add = (g, m, y) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = true; bell.add(o); }; add(new THREE.CylinderGeometry(.0035, .0035, .10, 6), cord, -.05); add(new THREE.LatheGeometry([[0, .036], [.012, .034], [.020, .022], [.024, 0], [.030, -.012]].map(p => new THREE.Vector2(...p)), 20), brass, -.13); add(new THREE.SphereGeometry(.006, 8, 6), brass, -.142); }
  R.light = new THREE.PointLight(0x86a6c4, 0, 5, 2); root.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); root.visible = false;
  const quality = v => { const n = levelOf(v); for (const m of M) m.geometry.setIndex(m.geometry.userData.lod[n < 2 ? 1 : 0]); if (n === now) return false; now = n; const S = mats(n); for (const m of M) m.material = S[m.userData.mat]; hair.dress(n); return true; }; quality(q);
  const st = { pose: POSE.drift.slice(), ph: 0, lx: 0, lz: 0, speed: 0, tw: 0, twT: 1, twX: 0, rl: 0, rlX: 0, now: 'drift', breath: 0 }, tip = new THREE.Vector3(); let gape = 0;
  return {
    root, R, st, tip, quality, /** both hands to your head: how far in front of her it is, and how high */
    hold(d, y, w = .15) { const g = POSE.grab; g[0] = -w; g[3] = w; g[1] = g[4] = y; g[2] = g[5] = d; },
    /** straight into the snatch, with no easing */
    strike() { for (let i = 0; i < 10; i++) st.pose[i] = POSE.raise[i]; },
    /** mode: what the rules say she is doing. near: whether anyone is close enough to need her light. */
    update(dt, time, mode, near) {
      const name = FOR[mode] || 'drift', P = POSE[name], e = 1 - Math.exp(-(RATE[name] || 6) * dt), sp = Math.hypot(root.position.x - st.lx, root.position.z - st.lz) / Math.max(dt, .001), hunt = name === 'hunt', p = st.pose; st.lx = root.position.x; st.lz = root.position.z; st.speed += ((sp < 12 ? sp : 0) - st.speed) * Math.min(1, dt * 7); for (let i = 0; i < 10; i++) p[i] += (P[i] - p[i]) * e; st.now = name;
      st.ph += st.speed * dt * 3.9; const w = Math.min(1, st.speed / 1.2), ph = st.ph, a = Math.sin(ph), limp = Math.max(0, Math.sin(ph + .5)) * .04 * w, still = name === 'hush' ? 0 : 1; st.breath += dt * (hunt ? 4.2 : 1.7); const br = Math.sin(st.breath) * .012 * still;
      if ((st.twT -= dt) < 0) { st.twT = hunt ? .25 + Math.random() * .8 : 1.6 + Math.random() * 4; st.twX = (Math.random() - .5) * (hunt ? .5 : .8); st.rlX = (Math.random() - .5) * (hunt ? .9 : .7); } const k = Math.min(1, dt * (hunt ? 16 : 5)); st.tw += (st.twX * still - st.tw) * k; st.rl += (st.rlX * still - st.rl) * k;
      const low = clamp((p[6] - .5) / .5, 0, 1), bend = p[6]; body.position.y = .90 - .035 - limp - low * .30 - Math.abs(Math.cos(ph)) * .02 * w; body.position.z = -.03 - low * .16; body.rotation.set(.05 + (hunt ? .08 : 0) + low * .22, a * .09 * w, a * .05 * w);
      chest.rotation.set(bend + br * 1.5, -a * .13 * w, -a * .07 * w + (hunt ? .06 : .03)); chest.scale.set(1 + br, 1, 1 + br * 1.6); R.neck.rotation.set(-bend * .45 + p[7] * .4, st.tw * .3, st.rl * .3); R.head.rotation.set(-bend * .45 - body.rotation.x + p[7] * .6, st.tw * .7 + (name === 'look' ? Math.sin(time * .9) * .5 : 0), .10 + st.rl * .7 + (hunt ? Math.sin(time * 23) * .02 : 0)); good.rotation.set(-.05 + p[7] * .3, Math.sin(time * .8) * .06, 0);
      // her knees are behind her, so they fold towards you
      R.legs.forEach((l, i) => { const q = ph + i * Math.PI, s = Math.sin(q), lift = Math.max(0, Math.cos(q)) * w, stance = i ? -.16 : .14; l.h.rotation.set(.17 - s * .36 * w + lift * .10 + (1 - w) * stance + low * .62, l.s * -.10, l.s * .05); l.k.rotation.x = -(.26 + lift * .72 + low * 1.25 + (i ? 0 : .06)); l.f.rotation.x = -(l.h.rotation.x + l.k.rotation.x) * .85 - body.rotation.x; });
      bell.rotation.set(Math.sin(time * 5 + ph) * .12 * (w + .1), 0, a * .3 * w); body.updateMatrixWorld(true); root.updateMatrixWorld(true);
      for (const o of R.arms) { const i = o.s < 0 ? 0 : 3, loose = name === 'drift' || name === 'led' || name === 'hush' ? 1 : 0, sw = a * o.s * .10 * w * loose, tr = hunt || name === 'raise' ? Math.sin(time * 17 + o.s) * .010 : 0; TA.set(p[i] + tr, p[i + 1] + br * 2 + tr, p[i + 2] + sw + Math.sin(time * .9 + o.s) * .015 * still); reach(root, chest, o, TA, null, loose ? HN2.set(o.s * .5, .1, -1) : HN2.set(o.s * .9, .62, -.25)); o.wr.rotation.set((loose ? .15 : -.35 - (name === 'grab' ? .35 : 0)) + Math.sin(time * 1.3 + o.s) * .06 * still, 0, 0); o.hand.to(name === 'fall' || loose ? 'rest' : 'claw'); o.hand.update(dt, p[9], name === 'grab' ? 16 : 6); }
      al.wr.getWorldPosition(tip); gape += (p[8] + (hunt ? .10 * Math.sin(time * 19) : .03 * Math.sin(time * 1.4) * still) - gape) * Math.min(1, dt * 8); R.jaw.rotation.x = Math.max(0, gape) * .52; hair.un.uPart.value = .55 + gape * .6; hair.update(dt, root, .5); R.light.intensity = near ? .5 : 0;
    },
  };
}
const HN2 = new THREE.Vector3();
