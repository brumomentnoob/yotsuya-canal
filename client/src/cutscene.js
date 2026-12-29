// The opening, filmed in the real place. Everything is a function of one clock that the server keeps, so nobody can fall out of step,
// and the last frame of it is exactly the first frame of the game.
import * as THREE from 'three';
import { REELS, samples } from './reels.js';
import { INTRO, LATE } from '../../shared/tale.js';

const P = { x: 0, y: 1.55, z: 0, g: 0, yaw: 0, pitch: 0, roll: 0, fov: 0, eye: 1, blur: 0, trail: 0, gait: 0, near: 0, home: false }, her = { x: 0, y: 0, z: 0, yaw: 0, mode: 'wander', bare: false }, M = { x: 0, z: 0, yaw: 0 }, NAMES = ['x', 'y', 'z', 'yaw', 'pitch', 'fov', 'roll'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), n3 = t => Math.sin(t) * .6 + Math.sin(t * 2.13 + 1.7) * .4;
/** Value of a track at t: [time, value] pairs, eased through the points without overshooting them. */
export function along(K, i, t) {
  const n = K.length; if (t <= K[0][0]) return K[0][i]; if (t >= K[n - 1][0]) return K[n - 1][i]; let k = 0; while (K[k + 1][0] <= t) k++; const a = K[k], b = K[k + 1], h = b[0] - a[0], d = (b[i] - a[i]) / h; // Fritsch–Carlson slopes
  const slope = j => { if (j <= 0 || j >= n - 1) return 0; const p = K[j - 1], q = K[j], r = K[j + 1]; if (q.hold || p.cut || q.cut) return 0; const u = (q[i] - p[i]) / (q[0] - p[0]), v = (r[i] - q[i]) / (r[0] - q[0]); return u * v <= 0 ? 0 : 2 * u * v / (u + v); };
  if (a.cut) return a[i]; const s = (t - a[0]) / h, s2 = s * s, s3 = s2 * s; void d; return a[i] * (2 * s3 - 3 * s2 + 1) + slope(k) * h * (s3 - 2 * s2 + s) + b[i] * (3 * s2 - 2 * s3) + slope(k + 1) * h * (s3 - s2);
}
export const key = (t, x, y, z, yaw, pitch, fov = 0, roll = 0) => [t, x, y, z, yaw, pitch, fov, roll], cutTo = k => { k.cut = true; return k; };

export class Cutscene {
  /** o: { sound, M, T, world, scene, stage, floor(x, z), calm, low } the last two as functions */
  constructor(o) { Object.assign(this, { o, on: false, P, her: null, M, t: 0 }); }
  has(ch) { return !!REELS[ch]; }
  /** Something of every material the opening adds, hidden in the scene for the compiler to find. */
  ready(scene) { if (this.kept) return; this.kept = new THREE.Group(); this.kept.visible = false; for (const m of samples(this.o.M)) { m.frustumCulled = false; this.kept.add(m); } scene.add(this.kept); }
  /** from: where this player will stand when it is over. left: how much of it there is still to see. */
  begin(ch, from, left) {
    this.stop(); this.skipped = false; const make = REELS[ch]; if (!make || !(left > LATE)) return false; const { o } = this;
    this.root = new THREE.Group(); this.root.name = 'opening'; this.lamps = []; this.loops = []; this.buses = []; this.from = { ...from }; this.t = INTRO - left; this.heard = this.t; this.on = true; this.walk = 0;
    this.kit = { root: this.root, M: o.M, T: o.T, world: o.world(), stage: o.stage(), from: this.from, low: o.low(), sfx: this, lamp: l => { const e = { f: 1, ...l }; this.lamps.push(e); o.world().lamps.push(e); return e; } };
    this.reel = make(this.kit); o.stage().add(this.root); this.root.updateMatrixWorld(true); this.pose(0); return true;
  }
  /** Where the lens is now. Reuses one object; allocates nothing. */
  pose(dt) {
    const { reel: R, t } = this, K = R.keys, px = P.x, pz = P.z; for (let i = 0; i < NAMES.length; i++) P[NAMES[i]] = along(K, i + 1, t); P.g = R.ground ? R.ground(P.x, P.z, t) : this.o.floor(P.x, P.z); P.eye = 1; P.body = true; P.blur = P.trail = 0; P.gait = 0; P.home = t > R.home; this.her = null; P.dread = 0;
    const v = dt > 0 ? Math.hypot(P.x - px, P.z - pz) / dt : 0; P.speed = v > 9 ? 0 : v; R.frame(t, dt, P, her, this); if (P.gait) { this.walk += (P.speed || 0) * dt; const b = this.walk / (P.gait > 1 ? 1.15 : .78) * Math.PI, k = P.gait > 1 ? 1.7 : .8, c = this.o.calm() ? .3 : 1; P.y += (Math.abs(Math.sin(b)) * .062 - .03) * k * c; P.roll += Math.sin(b) * .014 * k * c; P.pitch += Math.cos(b * 2) * .006 * k * c; P.x += Math.cos(P.yaw) * Math.sin(b) * .022 * k * c; P.z -= Math.sin(P.yaw) * Math.sin(b) * .022 * k * c; P.bob = b; }
    return P;
  }
  update(t, dt) {
    if (!this.on) return; dt = Math.min(dt, .1); this.t = t; this.pose(dt); for (const c of this.reel.cues) if (c[0] > this.heard && c[0] <= t && t - c[0] < .7) try { c[1](); } catch (e) { console.warn('cue', e); } this.heard = Math.max(this.heard, t);
  }
  /** Set the camera, on top of everything else that wanted it. */
  lens(cam, fov) { const f = fov + P.fov, h = this.o.calm() ? .3 : 1; cam.position.set(P.x + n3(this.t * 1.3) * .004, P.y, P.z); cam.rotation.set(P.pitch + n3(this.t * .9) * .004 * h, P.yaw + n3(this.t * .7 + 4) * .005 * h, P.roll, 'YXZ'); if (Math.abs(cam.fov - f) > .02) { cam.fov = f; cam.updateProjectionMatrix(); } }
  /** Where a companion is, while the game has nowhere for them to be yet. False once they are at their real places. */
  mate(slot) { if (!this.on || P.home || !this.reel.mate) return false; const own = this.from.slot, i = (slot - own + 4) % 4 - 1; this.reel.mate(i, this.t, M, P); return true; }
  floor(x, z) { return this.reel?.ground && !P.home ? this.reel.ground(x, z, this.t) : this.o.floor(x, z); }
  // ---- sound that belongs to the opening and dies with it
  bus(pos, g = 1, wet = .3) { const b = this.o.sound.bus(pos, g, wet); this.buses.push(b); if (this.buses.length > 24) this.buses.shift(); return b; }
  loop(buf, type, f, Q) { const s = this.o.sound, c = s.ctx; if (!c) return null; const n = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), p = s.panner(0, 0, 0, 3, .9); n.buffer = buf; n.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = Q; g.gain.value = 0; n.connect(fl).connect(g).connect(p); p.connect(s.out); n.start(); const l = { n, fl, g, p, set: (v, k = .08) => g.gain.setTargetAtTime(v, c.currentTime, k), at: (x, y, z) => s.place(p, x, y, z), rate: r => n.playbackRate.setTargetAtTime(r, c.currentTime, .05) }; this.loops.push(l); return l; }
  /** Leave nothing behind: not a mesh, a lamp, a sound or a setting. Safe to call at any time, any number of times. */
  stop() {
    if (!this.on) return; this.on = false; this.her = null; const { o } = this, c = o.sound.ctx; this.reel.done?.(); const L = o.world().lamps; for (const e of this.lamps) { const i = L.indexOf(e); if (i >= 0) L.splice(i, 1); }
    this.root.removeFromParent(); const keep = this.reel.keep; this.root.traverse(m => { if (m.isInstancedMesh) m.dispose(); if (m.geometry && !keep?.has(m.geometry)) m.geometry.dispose(); for (const q of [m.material].flat()) if (q?.userData?.mine) { if (q.userData.mine === true) q.map?.dispose(); q.dispose(); } }); this.root.clear();
    if (c) { const t = c.currentTime; for (const l of this.loops) { l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime(0, t, .12); l.n.stop(t + .8); setTimeout(() => l.p.disconnect(), 1000); } for (const b of this.buses) try { b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(0, t, .15); } catch { /* already gone */ } }
    this.loops.length = this.buses.length = this.lamps.length = 0; this.kit = this.reel = this.root = null;
  }
}
