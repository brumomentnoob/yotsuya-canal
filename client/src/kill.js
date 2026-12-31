// The moment he reaches you. One clock drives the camera, his body, the lens and the light, so the scene plays the same at 20 frames a second as at 60.
import * as THREE from 'three';
export const KILL = 3.3; // the server holds everyone for exactly this long
const clamp = THREE.MathUtils.clamp, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** value of a track of [time, value] keys, eased between them */
const k = (t, ...ks) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) { const [a, x] = ks[i - 1], [b, y] = ks[i]; let q = (t - a) / (b - a); q = q * q * (3 - 2 * q); return x + (y - x) * q; } return ks[ks.length - 1][1]; };
const jit = (t, f, s = 0) => { const v = Math.sin(Math.floor(t * f) * 91.7 + s * 13.1) * 43758.5; return (v - Math.floor(v)) * 2 - 1; };

export class Kill {
  /** o: { ev, me, cam, calm, clear(x, z), from } */
  constructor(o) {
    Object.assign(this, o); this.t = 0; this.y0 = o.me.yaw; this.p0 = o.me.pitch; this.fov = o.cam.fov; const free = (a, n) => { let d = 0; while (d < n && o.clear(o.me.x - Math.sin(a) * (d + .3), o.me.z - Math.cos(a) * (d + .3))) d += .3; return d; }, to = Math.atan2(-(o.ev.gx - o.me.x), -(o.ev.gz - o.me.z)); this.side = Math.sign(wrap(to - this.y0)) || 1;
    let best = null; for (const d of [0, .5, -.5, 1.1, -1.1, 1.9, -1.9, 3.1]) { const f = Math.min(3, free(to + d, 3)); if (!best || f > best.f + .4) best = { a: to + d, f }; if (best.f > 1.4) break; } this.yaw = best.a; this.room = Math.max(1.05, best.f); // turn to where there is room for him to stand
  }
  get done() { return this.t >= KILL; }
  /** Where the camera and he should be now, and what the lens is going through. */
  pose() {
    const t = this.t, F = this.fov, s = this.side, hit = 1.34, fall = k(t, [hit, 0], [1.78, 1.05], [1.9, .97], [2.0, 1]);
    return {
      yaw: this.y0 + wrap(this.yaw - this.y0) * k(t, [.04, 0], [.34, 1]), pitch: k(t, [.04, this.p0], [.36, .1], [1.1, .24], [1.3, .3], [hit + .05, -.35], [1.85, .16]), roll: fall * 1.36 * s + k(t, [.3, 0], [1.2, .05 * s], [hit, 0]), y: k(t, [.4, 1.55], [1.2, 1.42], [hit, 1.38], [1.8, .17]), back: k(t, [.3, 0], [1.1, .12]),
      fov: F + k(t, [.03, 0], [.34, -16], [1.15, -25], [hit, 16], [1.9, -4]), shake: k(t, [.02, 0], [.09, .9], [.4, .18], [1.15, .3], [hit, 1], [1.7, .5], [2.1, .05]),
      her: t > .05, d: t < hit ? Math.min(this.room, k(t, [.05, 1.75], [.5, 1.42], [1.2, 1.24])) : Math.min(this.room + .4, 1.18 + Math.max(0, t - 2.0) * 1.25), mode: t < 1.2 ? 'raise' : t < 1.95 ? 'chop' : 'patrol', walk: t > 1.95,
      kill: Math.max(k(t, [.03, 0], [.1, .85], [.5, .16], [1.2, .3], [hit, 1], [2.0, .25]), 0), glitch: t < .16 || (t > 1.3 && t < 1.46) ? .5 : .02, trail: k(t, [.04, 0], [.25, .6], [.7, .3], [1.3, .75], [2.1, .2]), slash: t > 1.27 && t < 1.7 ? (t - 1.27) / .43 : 0, still: k(t, [1.31, 0], [1.35, 1], [1.47, 0]), black: k(t, [2.75, 0], [3.2, 1]), lamp: t < .3 ? .7 : 0, rim: k(t, [.1, 0], [.4, .5], [1.2, .35], [1.8, .9], [2.8, .5]), cold: k(t, [.03, 0], [.2, 1], [1.9, 1], [2.4, .5]), hit,
    };
  }
  /** Camera and his feet. Call before he is animated. */
  stage(R) {
    const p = this.p = this.pose(), { cam, me, t } = this, a = (this.calm ? .2 : 1) * p.shake, f0 = this.from ? k(t, [.02, 1], [.34, 0]) : 0; cam.position.set(me.x + (this.from?.x || 0) * f0 * .5 + Math.sin(p.yaw) * p.back + jit(t, 24, 1) * .024 * a, me.y + p.y + jit(t, 24, 2) * .024 * a, me.z + (this.from?.z || 0) * f0 * .5 + Math.cos(p.yaw) * p.back + jit(t, 24, 3) * .024 * a);
    cam.rotation.set(p.pitch + jit(t, 24, 4) * .035 * a, p.yaw + jit(t, 24, 5) * .035 * a, p.roll + jit(t, 24, 6) * .05 * a); const f = this.calm ? this.fov + (p.fov - this.fov) * .5 : p.fov; if (Math.abs(cam.fov - f) > .02) { cam.fov = f; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true);
    R.visible = p.her; R.position.set(me.x - Math.sin(p.yaw) * p.d, me.y, me.z - Math.cos(p.yaw) * p.d); R.rotation.y = p.walk ? p.yaw + k(t, [1.95, 0], [2.3, Math.PI * .86]) : p.yaw;
  }
  /** Light him from behind, so he is a shape with a blade before he is a man. */
  pin(ghost, rim) {
    const { p, me, t } = this, { R } = ghost, s = this.side, sn = Math.sin(p.yaw), c = Math.cos(p.yaw), L = R.light; L.position.set(me.x - sn * (p.d + 1.0) + c * .55 * s, me.y + 2.5, me.z - c * (p.d + 1.0) - sn * .55 * s); L.intensity = p.cold * 20 * (1 + jit(t, 19, 8) * .12);
    rim.position.set(me.x - sn * p.d * .55 - c * .7 * s, me.y + 1.25, me.z - c * p.d * .55 + sn * .7 * s); return p.rim * 26;
  }
  lens(o) { o.root.visible = true; }
  /** What the final pass needs. Nothing here costs an extra pass. */
  grade(fx, dt) { const p = this.p, c = this.calm; fx.kill = p.kill * (c ? .2 : 1); fx.glitch = c ? 0 : p.glitch; fx.trail = c ? 0 : p.trail; fx.drown = 0; fx.slash = p.slash; fx.slashK = c ? .25 : 1; fx.still = c ? 0 : p.still; fx.black = p.black; fx.eye = 1; fx.blur = c ? 0 : 1.6; fx.near = .35; fx.flash = 0; fx.dread += (.12 - fx.dread) * Math.min(1, dt * 9); }
}
/** At nine. She is there, she has hold of you, and the sky is a small round thing a long way up. Same handles as Kill. */
export class WellPull {
  constructor(o) { Object.assign(this, o); this.t = 0; this.y0 = o.me.yaw; this.p0 = o.me.pitch; this.fov = o.cam.fov; this.p = { yaw: this.y0, mode: 'patrol', lamp: 0 }; }
  get done() { return this.t >= 2.4; }
  stage(R) {
    const { cam, me, t, okiku: K } = this, c = this.calm ? .25 : 1, y = this.y0, d = k(t, [0, 1.9], [.3, 1.35], [.62, .5], [.95, .42]), fall = k(t, [.85, 0], [1.7, 1]); K.root.visible = t < 1.9; K.root.position.set(me.x - Math.sin(y) * d, me.y + k(t, [0, -.3], [.35, .02], [.8, .06]) - fall * .5, me.z - Math.cos(y) * d); K.root.rotation.set(k(t, [.3, 0], [.65, .16]), y, 0, 'YXZ'); K.face(-.05); K.update(.016, t * 3, k(t, [0, .5], [.4, 1.1]), k(t, [.05, .3], [.4, 2.4]));
    cam.position.set(me.x + jit(t, 24, 1) * .03 * c, me.y + 1.5 - fall * 1.2, me.z + jit(t, 24, 2) * .03 * c); cam.rotation.set(k(t, [0, this.p0], [.16, .02], [.85, .06], [1.6, 1.25]) + jit(t, 24, 3) * .03 * c, y, fall * .5 * c, 'YXZ'); const f = this.fov + k(t, [0, 0], [.3, -10], [.65, 12], [1.6, 34]) * c; cam.fov = f; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); R.visible = false;
  }
  pin(g, rim) { rim.position.set(this.me.x + Math.sin(this.y0) * .10 + Math.cos(this.y0) * .22, this.me.y + 1.62, this.me.z + Math.cos(this.y0) * .10 - Math.sin(this.y0) * .22); g.R.light.intensity = 0; return k(this.t, [0, 0], [.15, 4.2], [1.0, 3.4], [1.6, .8]); }
  lens(o) { o.root.visible = true; }
  grade(fx, dt) { const t = this.t, c = this.calm; fx.kill = k(t, [0, 0], [.1, c ? .15 : .6], [1, .3]); fx.flash = k(t, [0, c ? .15 : .7], [.2, 0]); fx.glitch = c ? 0 : t < .2 ? .4 : .03; fx.trail = c ? 0 : k(t, [.6, 0], [1, .65]); fx.drown = k(t, [1.25, 0], [1.7, 1]); fx.slash = fx.still = 0; fx.black = k(t, [1.6, 0], [2.15, 1]); fx.eye = 1; fx.blur = c ? 0 : 1.7; fx.near = .3; void dt; }
}
/** Put the lens back as it was. */
export function clearLens(fx, o) { fx.kill = fx.drown = fx.slash = fx.still = fx.black = 0; o.root.visible = false; }

/** A light that has left someone's hand: it falls, bounces, rolls to a stop, and goes on burning low. */
export class Dropped {
  constructor(obj, scene, clear, r) { this.o = obj; this.clear = clear; this.r = r; this.pos = new THREE.Vector3(); this.v = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, -1); this.on = false; obj.visible = false; scene.add(obj); this.spin = 0; this.turn = 0; }
  drop(from, yaw, floor) { this.on = true; this.t = 0; this.floor = floor; this.pos.copy(from); this.turn = yaw + 1.1; this.v.set(-Math.sin(yaw + .5) * 1.25, .5, -Math.cos(yaw + .5) * 1.25); this.spin = 0; this.o.visible = true; this.hit = 0; }
  put() { this.on = false; this.o.visible = false; }
  /** returns 1 on the frame it knocks against the ground */
  update(dt) {
    if (!this.on) return 0; let knock = 0; this.t += dt; const v = this.v, p = this.pos, y0 = this.floor + this.r; v.y -= 9 * dt; const x = p.x + v.x * dt, z = p.z + v.z * dt; if (this.clear(x, z)) { p.x = x; p.z = z; } else { v.x *= -.4; v.z *= -.4; }
    p.y += v.y * dt; if (p.y < y0) { p.y = y0; if (v.y < -.8) { knock = 1; this.hit++; v.y *= -.32; } else v.y = 0; const f = Math.exp(-dt * 1.35); v.x *= f; v.z *= f; }
    const sp = Math.hypot(v.x, v.z); this.spin += sp * dt / this.r; const a = sp > .05 ? Math.atan2(v.x, v.z) : this.a ?? 0; this.a = a; this.o.position.copy(p); this.o.rotation.set(0, 0, 0, 'YXZ'); this.o.rotation.y = a; this.pose(this.o, this.spin); this.dir.set(-Math.cos(a), -.03, Math.sin(a)); // it points along its own axle
    return knock;
  }
  pose(o, spin) { o.children[0].rotation.x = spin; }
  get glow() { return (this.t < 1.2 ? .75 + .25 * Math.sin(this.t * 53) * Math.sin(this.t * 17) : .62 + .1 * Math.sin(this.t * 7.3) * Math.sin(this.t * 3.1)); }
}

/** One brushed character, dragged across the paper with a dry brush. */
export function brush(canvas, ch) {
  const c = canvas.getContext('2d'), S = canvas.width = canvas.height = 460; c.clearRect(0, 0, S, S); c.save(); c.translate(S / 2, S / 2); c.rotate(-.05); c.transform(1, -.03, -.06, 1, 0, 0); c.font = '400px Brush, "Hiragino Mincho ProN", "Yu Mincho", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e9e4d6'; c.fillText(ch, 0, 14); c.restore();
  let r = 7; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; c.globalCompositeOperation = 'destination-out'; // bristles that ran out of ink
  for (let i = 0; i < 260; i++) { const x = R() * S, y = R() * S, l = 30 + R() * 150; c.globalAlpha = .25 + R() * .6; c.lineWidth = .6 + R() * 1.7; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * .5, y - l * .12, x + l, y - l * (.05 + R() * .2)); c.stroke(); }
  c.globalCompositeOperation = 'source-over'; c.fillStyle = '#e9e4d6'; for (let i = 0; i < 46; i++) { const a = R() * 6.28, d = S * (.25 + R() * .24); c.globalAlpha = .3 + R() * .6; c.beginPath(); c.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, .6 + R() * R() * 4.5, 0, 7); c.fill(); } c.globalAlpha = 1;
}
