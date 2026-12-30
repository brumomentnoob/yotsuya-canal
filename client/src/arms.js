// Arms: yours, in front of the lens, and the way everybody else moves theirs.
import * as THREE from 'three';
import { makeHand, stillHand, skinMaterial, layOn } from './hand.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, UP = V(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = V();

/** A wet sleeve, open at the wrist, hung on the forearm bone so there is never a gap between them. */
function sleeveGeo(seed) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 36, 22, true), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + .5, a = Math.atan2(p.getX(i), p.getZ(i)), hem = t < .06 ? .0035 * Math.sin(t / .06 * Math.PI) : 0, tuck = t < .001 ? -.004 : 0, bunch = Math.sin(t * 46 + Math.sin(a * 2 + seed) * 1.7) * .0032 * sm(.04, .16, t) * (1 - t * .6), fold = Math.sin(a * 5 + t * 6 + seed) * .0034 * t + Math.sin(a * 3 - t * 4) * .002, r = .041 + t * .038 + hem + tuck + bunch + fold; p.setXYZ(i, Math.sin(a) * r * 1.08, .014 + t * .42, Math.cos(a) * r * .96 + t * .004); uv.setXY(i, uv.getX(i) * 2.4, uv.getY(i) * 3.4); } g.computeVertexNormals(); return g;
}
const facing = (back, palm) => { const y = V(...back).normalize(), z = V(...palm); z.addScaledVector(y, -z.dot(y)).normalize(); const x = V().crossVectors(y, z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
const key = (p, back, palm, pose) => ({ p: V(...p), q: facing(back, palm), pose });
// where a free hand can be, as the eye sees it: x right, y up, -z away
const L = {
  away: key([-.34, -.62, -.2], [-.2, -.7, .7], [.6, -.6, 0], 'rest'), near: key([-.2, -.36, -.3], [-.3, -.6, .75], [.5, -.8, -.1], 'open'), reach: key([-.055, -.2, -.47], [-.34, -.42, .84], [.3, -.9, -.35], 'open'), take: key([-.05, -.215, -.46], [-.34, -.42, .84], [.34, -.9, -.3], 'pinch'), keep: key([-.16, -.34, -.27], [-.4, -.62, .68], [.8, -.2, .2], 'pinch'),
  cock: key([-.27, .03, -.26], [-.1, -.93, .36], [.12, .22, -1], 'pinch'), cast: key([-.05, -.05, -.5], [-.3, -.55, .78], [.22, -.8, -.6], 'open'), done: key([-.13, -.33, -.42], [-.3, -.6, .74], [.3, -.9, -.2], 'rest'),
  pump: key([-.25, -.33, -.34], [-.14, -.72, .68], [.92, -.1, .2], 'wire'), hold: key([-.135, -.225, -.4], [-.2, -.36, .91], [.55, -.8, -.25], 'reach'), grab: key([-.12, -.235, -.42], [-.2, -.36, .91], [.62, -.74, -.25], 'haft'),
}, mirror = k => ({ p: V(-k.p.x, k.p.y, k.p.z), q: new THREE.Quaternion(k.q.x, -k.q.y, -k.q.z, k.q.w), pose: k.pose }), Rk = Object.fromEntries(Object.entries(L).map(([n, k]) => [n, mirror(k)]));
const TAKE = [[0, 'away'], [.1, 'near'], [.3, 'reach'], [.42, 'take'], [.6, 'take'], [.86, 'keep'], [1.1, 'away']], THROW = [[0, 'away'], [.2, 'cock'], [.27, 'cock'], [.4, 'cast'], [.5, 'cast'], [.72, 'done'], [1.0, 'away']];
export const LASTS = { take: 1.1, flare: 1, stone: 1, candy: 1 };

/**
 * grip: how the right hand holds what it carries: { parent, at, axis, back, elbow, r, skew, pose }.
 * cloth: the sleeve's material. props: { flare, stone, candy } small meshes for the throwing hand.
 */
export function makeArms(root, { grip, cloth, props = {}, tone, glow = .02, low = false, soft = .9 }) {
  const fine = skinMaterial({ fine: 1, wet: .75, cold: .32, dirt: .55, tone, glow, soft }), plain = skinMaterial({ fine: 0, close: 1, wet: .6, cold: .32, dirt: .45, tone, glow, soft }), hands = [];
  const arm = (parent, side, pose) => { const h = makeHand(parent, low ? plain : fine, { side, fine: low ? 2 : 1, pose }), s = new THREE.Mesh(sleeveGeo(side * 2 + hands.length), cloth); h.fore.add(s); s.castShadow = s.receiveShadow = false; s.frustumCulled = false; hands.push(h); return h; };
  const held = arm(grip.parent, -1, grip.pose), aimFore = (h, e) => h.fore.quaternion.setFromUnitVectors(UP, T.copy(e).normalize().applyQuaternion(Q.copy(h.h.quaternion).invert())); layOn(held.h, -1, V(...grip.at), V(...grip.axis), V(...grip.back), grip.r, grip.skew || 0); aimFore(held, V(...grip.elbow)); const rest = held.fore.quaternion.clone();
  const mk = side => { const g = new THREE.Group(); root.add(g); const h = arm(g, side, 'rest'); g.visible = false; return { g, h, side, K: side > 0 ? L : Rk, p: V(), q: new THREE.Quaternion(), on: 0 }; }, left = mk(1), right = mk(-1); left.p.copy(L.away.p); left.q.copy(L.away.q); right.p.copy(Rk.away.p); right.q.copy(Rk.away.q);
  const carried = {}; for (const [n, m] of Object.entries(props)) { m.position.set(.012, -.108, .024); m.visible = false; m.castShadow = false; left.h.wrist.add(m); carried[n] = m; }
  let light = low, aid = 0, pump = 0, tense = 0, rise = 0;
  /** Ease a free hand toward a key. */
  const go = (a, k, e, x = 0, y = 0, z = 0) => { T.copy(k.p); T.x += x; T.y += y; T.z += z; a.p.lerp(T, e); a.q.slerp(k.q, e); a.h.to(k.pose); };
  return {
    held, left, right, /** Mobile and Battery: fewer triangles, no pores, and fingers that move in one go */ quality(low) { if (low === light) return; light = low; for (const h of hands) h.detail(low ? 2 : 1, low ? plain : fine); },
    /** s: { do: {k, t}, aid, prog, run, bob, dread, raise } */
    update(dt, time, s) {
      dt = Math.min(dt, .05); aid += ((s.aid ? 1 : 0) - aid) * (1 - Math.exp(-dt * 9)); pump += ((s.run && !s.do ? 1 : 0) - pump) * (1 - Math.exp(-dt * 6)); rise = s.prog > .97 ? 1 : Math.max(0, rise - dt * 1.5);
      tense += (clamp(s.run * .55 + s.dread * .5 + Math.abs(s.lift || 0) * .7 + aid * .5, 0, 1) - tense) * (1 - Math.exp(-dt * 7)); fine.userData.u.uTense.value = tense; held.fore.quaternion.copy(rest).multiply(Q.setFromAxisAngle(T.set(1, 0, 0), Math.sin(s.bob || 0) * .03 * (1 + s.run) + (s.lift || 0) * .12)); held.update(dt, tense, 12);
      const e = 1 - Math.exp(-dt * 16), pull = Math.sin(time * 5.2) * .5 + .5; let show = false, k = L.away;
      if (aid > .03) { const g = s.prog > .06 ? 'grab' : 'hold', y = -(1 - aid) * .4 + pull * .012 * aid + (s.prog || 0) * .075, z = (s.prog || 0) * .07 + pull * .012; go(left, L[g], e, 0, y, z); go(right, Rk[g], e, 0, y - .006, z + .008); show = true; }
      else { go(right, Rk.away, e); if (s.do) { const S = s.do.k === 'take' ? TAKE : THROW; for (const [at, n] of S) if (s.do.t >= at) k = L[n]; let i = S.findIndex(q => q[0] > s.do.t); k = i < 0 ? L.away : L[S[i][1]]; go(left, k, 1 - Math.exp(-dt * (s.do.k === 'take' ? 13 : 24))); show = true; } else if (pump > .04) { const b = Math.sin(s.bob || 0); go(left, L.pump, e, 0, -(1 - pump) * .3 + b * .05, -b * .07); show = true; } else go(left, L.away, 1 - Math.exp(-dt * 8)); }
      for (const a of [left, right]) { const out = a.p.y < -.55; a.g.visible = !out; if (out) continue; a.g.position.copy(a.p); a.g.quaternion.copy(a.q); a.g.position.x += Math.sin(time * 1.1) * .002; a.h.fore.quaternion.setFromAxisAngle(T.set(1, 0, 0), .06); a.h.update(dt, tense, light ? 30 : 15); } void show;
      for (const n in carried) carried[n].visible = !!s.do && s.do.k === n && s.do.t < .33;
    },
  };
}

// ---------- everybody else ----------
let theirs = null;
/** A hand for a figure across the road, already in its pose. */
export function figureHand(wr, s, pose = 'rest', turn = null) { theirs ||= skinMaterial({ wet: .5, cold: .5, dirt: .5 }); const side = s < 0 ? -1 : 1, m = new THREE.Mesh(stillHand(side, pose), theirs); m.rotation.y = turn ?? -side * Math.PI / 2; m.castShadow = false; wr.add(m); let now = pose; return { h: m, f: [], pose(n) { if (n !== now) { now = n; m.geometry = stillHand(side, n); } } }; }
/** Kneeling over somebody, picking something up, throwing: laid over whatever the body was doing. s.act: {k, t} or null; s.aid: 0 or 1. */
export function gesture(R, body, s, dt, time) {
  const G = R.gest ||= { aid: 0, a: 0 }, [r, l] = R.arms, e = 1 - Math.exp(-Math.min(dt, .05) * 8); G.aid += ((s.aid && s.state === 'up' ? 1 : 0) - G.aid) * e; const k = G.aid, mixTo = (o, a, v, t) => { o.rotation[a] += (v - o.rotation[a]) * t; };
  if (k > .01) { const pull = Math.sin(time * 5.2) * .1; body.position.y -= k * .4; R.legs.forEach((q, i) => { q.h.rotation.x += k * (i ? -1.5 : -.25); q.k.rotation.x += k * (i ? 1.55 : 1.75); }); R.chest.rotation.x += k * (.62 + pull * .3); for (const a of [r, l]) { mixTo(a.sh, 'x', -1.05 + pull, k); mixTo(a.el, 'x', -.42 - pull, k); } }
  let h = 0; if (s.act && s.state === 'up') { const t = s.act.t; if (s.act.k === 'take') { h = sm(0, .3, t) * (1 - sm(.6, 1.05, t)); R.chest.rotation.x += h * .32; body.position.y -= h * .07; mixTo(l.sh, 'x', -1.15, h); mixTo(l.el, 'x', -.2, h); } else { h = sm(0, .16, t) * (1 - sm(.6, 1, t)); const c = sm(.25, .42, t); R.chest.rotation.y += h * (.35 - c * .75); mixTo(l.sh, 'x', -2.7 + c * 1.75, h); mixTo(l.el, 'x', -1.3 + c * 1.1, h); } }
  l.hand?.pose(k > .4 || h > .25 ? 'reach' : 'rest');
}
