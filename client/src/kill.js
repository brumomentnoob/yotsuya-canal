// The moment she has you. One clock drives the camera, her body, the lens and the light, so the scene plays the same at 20 frames a second as at 60.
import * as THREE from 'three';
export const KILL = 3.3; // the server holds everyone for exactly this long
const clamp = THREE.MathUtils.clamp, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), V = new THREE.Vector3(), H = new THREE.Vector3(), R3 = new THREE.Vector3(), U3 = new THREE.Vector3();
/** value of a track of [time, value] keys, eased between them */
const k = (t, ...ks) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) { const [a, x] = ks[i - 1], [b, y] = ks[i]; let q = (t - a) / (b - a); q = q * q * (3 - 2 * q); return x + (y - x) * q; } return ks[ks.length - 1][1]; };
const jit = (t, f, s = 0) => { const v = Math.sin(Math.floor(t * f) * 91.7 + s * 13.1) * 43758.5; return (v - Math.floor(v)) * 2 - 1; };

export class Kill {
  /** o: { kind: 'oiwa' | 'kuchisake', ev, me, cam, calm, clear(x, z), water(x, z) | null } */
  constructor(o) {
    Object.assign(this, o); this.t = 0; this.y0 = o.me.yaw; this.p0 = o.me.pitch; this.fov = o.cam.fov; this.said = false;
    const free = (a, n) => { let d = 0; while (d < n && o.clear(o.me.x - Math.sin(a) * (d + .3), o.me.z - Math.cos(a) * (d + .3))) d += .3; return d; }, toHer = Math.atan2(-(o.ev.gx - o.me.x), -(o.ev.gz - o.me.z)), side = Math.sign(wrap(toHer - this.y0)) || 1;
    let best = null; const tries = o.kind === 'oiwa' || o.kind === 'drown' ? [o.from ? toHer : null, this.shore(), this.y0 + side * 1.9, this.y0 - side * 1.9, this.y0 + side * 2.6, toHer, this.y0] : [toHer, this.y0, ...[1.6, -1.6, 3.1, .8, -.8].map(a => toHer + a)], want = o.kind === 'oiwa' || o.kind === 'drown' ? 1 : 3;
    for (const a of tries) { if (a === null) continue; const f = Math.min(want, free(a, want)); if (!best || f > best.f + .25) best = { a, f }; } this.yaw = best.a; this.room = best.f; this.side = side; this.back = o.kind === 'oiwa' ? Math.min(1.6, free(this.yaw + Math.PI, 1.6)) : o.kind === 'clinic' ? Math.min(2.6, free(this.yaw + Math.PI, 2.6)) : 0;
  }
  /** Turn so that the canal is at your back, if there is one within reach. */
  shore() { if (!this.water) return null; for (let d = 1; d < 6; d += .5) for (let a = 0; a < 16; a++) { const b = this.y0 + a * Math.PI / 8; if (this.water(this.me.x + Math.sin(b) * d, this.me.z + Math.cos(b) * d) && Math.abs(wrap(b - this.y0)) > .9) return b; } return null; }
  get done() { return this.t >= KILL; }
  /** Where the camera, she and the lens should be now. */
  pose() {
    const t = this.t, F = this.fov, s = this.side, turn = this.y0 + wrap(this.yaw - this.y0) * k(t, [.1, 0], [.46, 1]);
    if (this.kind === 'drown') return this.under(turn, F, s);
    if (this.kind === 'clinic') return this.chair(turn, F, s);
    if (this.kind === 'blade') return this.cut(turn, F, s);
    if (this.kind === 'oiwa') return {
      yaw: turn, pitch: k(t, [.1, this.p0], [.42, 0], [1.4, .03], [2.08, -.04], [2.5, .5], [3.1, .2]), roll: k(t, [.4, 0], [1.2, .05 * s], [2.08, .12 * s], [2.6, -.3 * s]), y: k(t, [2.08, 1.55], [2.45, .4], [2.75, .02]), back: this.back * k(t, [2.08, 0], [2.7, 1]),
      fov: F + k(t, [.1, 0], [.44, -24], [.62, -14], [1.4, -22], [2.05, -31], [2.22, 26], [3.1, 10]), shake: k(t, [.05, 0], [.14, 1], [.6, .35], [1.9, .3], [2.1, 1], [2.6, .25]),
      her: t > .1 && t < 3.05, d: k(t, [.1, 1.5], [.42, .40], [.62, .50], [1.4, .41], [2.05, .32], [2.4, .5], [3.1, 1.3]), up: k(t, [.4, -.02], [2.1, 0], [2.6, .1]), tilt: k(t, [.55, 0], [.85, .5], [1.0, .42], [1.35, .8], [2.1, .95]) * s + (t > .5 && t < 2.2 ? jit(t, 13) * .05 : 0), jaw: k(t, [.5, 0], [.75, .4], [1.2, .55], [2.0, 1.1], [2.5, 1.3]) * (t < 2.2 ? .72 + .28 * jit(t, 17, 3) : 1), mode: 'scare', bare: 1,
      hair: k(t, [.65, 0], [1.6, .82], [2.05, 1], [2.5, .55]), hand: k(t, [1.3, 0], [1.75, .72], [2.02, 1], [2.2, 1], [2.5, 0]), shears: 0, prompt: 0,
      kill: Math.max(k(t, [.08, 0], [.16, 1], [.6, .22], [1.9, .3], [2.08, 1], [2.6, .3]), 0), glitch: t < .3 || (t > 2.03 && t < 2.2) ? .5 : .03, trail: k(t, [.1, 0], [.3, .74], [.9, .4], [2.0, .5], [2.2, .8]), drown: k(t, [2.4, 0], [2.62, 1]), slash: 0, still: k(t, [2.92, 0], [3.0, 1], [3.14, 1]), black: k(t, [3.1, 0], [3.2, 1]), lamp: t < .42 ? (Math.sin(t * 61) > 0 ? .9 : .15) : 0, rim: k(t, [.3, 0], [.5, 1], [2.4, 1], [2.7, .3]), cold: k(t, [.1, 0], [.3, 1]),
    };
    const asked = this.ev.why === 'caught', fall = k(t, [1.72, 0], [2.12, 1.06], [2.24, .96], [2.34, 1]), walk = Math.max(0, t - 2.15);
    return {
      yaw: turn, pitch: k(t, [.1, this.p0], [.42, .02], [1.75, .02], [2.2, .13]), roll: fall * 1.42 * s, y: k(t, [1.72, 1.55], [2.12, .19]), back: 0,
      fov: F + k(t, [.1, 0], [.45, -16], [1.1, -24], [1.55, -20], [1.7, 12], [2.3, -4]), shake: k(t, [.05, 0], [.14, .7], [.5, .12], [1.55, .15], [1.66, 1], [2.1, .5], [2.4, .04]),
      her: t > .06, d: k(t, [.06, 1.0], [.42, .56], [1.1, .47], [1.6, .44]), up: -.01, tilt: k(t, [.4, 0], [1.2, .28]) * s, jaw: 0, mode: t < 1.72 ? 'hunt' : 'wander', bare: asked ? k(t, [.86, 0], [1.08, 1]) : 1, off: t < 1.72 ? 0 : Math.min(this.room + .2, .95 + walk * 1.7),
      hair: 0, hand: 0, shears: k(t, [1.1, 0], [1.42, .5], [1.54, .5], [1.7, 1]), prompt: asked && t > .14 && t < 1.12 ? 1 : 0,
      kill: k(t, [.06, 0], [.16, .7], [.5, .12], [1.52, .15], [1.64, 1], [2.1, .3], [2.5, .05]), glitch: t > 1.6 && t < 1.76 ? .3 : 0, trail: k(t, [.1, 0], [.25, .5], [.6, .15], [1.6, .8], [2.3, .2]), drown: 0, slash: t > 1.52 && t < 1.95 ? (t - 1.52) / .43 : 0, still: 0, black: k(t, [2.6, 0], [3.2, 1]), lamp: t < .4 ? (Math.sin(t * 57) > 0 ? .9 : .1) : 0, rim: k(t, [.2, 0], [.45, 1], [2.4, .8]), cold: k(t, [.06, 0], [.3, 1]),
    };
  }
  /** The flooded manor: the paper door beside you comes apart, and the hair takes you down under the floor. */
  under(turn, F, s) {
    const t = this.t, dn = k(t, [1.05, 0], [1.6, 1]), seen = (t > 1.92 && t < 2.1) || (t > 2.38 && t < 2.56) || (t > 2.84 && t < 3.0) ? 1 : 0;
    return {
      yaw: turn, pitch: k(t, [.1, this.p0], [.38, 0], [1.0, -.12], [1.45, -.5], [1.66, .4], [1.9, .04], [3.1, .1]), roll: k(t, [.3, 0], [1.0, .16 * s], [1.6, .55 * s], [2.3, -.22 * s], [3.1, .1 * s]), y: k(t, [.7, 1.55], [1.1, 1.2], [1.55, .02], [1.8, -.32], [3.1, -.62]), back: 0,
      fov: F + k(t, [.08, 0], [.36, -20], [.9, -10], [1.4, 18], [1.9, -6], [3.1, -16]), shake: k(t, [.05, 0], [.12, 1], [.5, .3], [1.0, .5], [1.5, .9], [1.8, .1]),
      her: (t > .1 && t < 1.5) || !!seen, d: t < 1.5 ? k(t, [.1, 1.3], [.36, .5], [1.0, .44], [1.5, .62]) : .4 - .05 * (t - 1.9), up: t < 1.5 ? k(t, [.3, -.02], [1.4, .16]) : .01, tilt: k(t, [.4, 0], [.9, .5]) * s + (seen ? Math.floor(t * 2.2) % 2 * -1.2 * s : 0), jaw: seen ? 1.2 : k(t, [.5, 0], [1.1, .8]), mode: 'scare', bare: 1,
      hair: k(t, [.45, 0], [1.0, .95], [1.6, 1], [2.0, .42], [3.1, .7]), hand: k(t, [.7, 0], [1.05, .9], [1.5, 1], [1.7, 0]), shears: 0, prompt: 0,
      kill: k(t, [.05, 0], [.13, 1], [.5, .25], [1.0, .4], [1.5, 1], [1.8, .1]), glitch: t < .28 || seen ? .3 : 0, trail: k(t, [.1, 0], [.3, .7], [.9, .5], [1.5, .8], [2.0, .45]), drown: k(t, [1.42, 0], [1.6, 1]), slash: 0, still: 0, black: k(t, [1.5, 0], [1.72, .38], [2.9, .5], [3.2, 1]), lamp: t < .42 ? (Math.sin(t * 61) > 0 ? .9 : .15) : 0, rim: k(t, [.2, 0], [.4, 1], [1.5, .8], [1.75, 0]), cold: t > 1.5 ? seen * 1.5 : k(t, [.1, 0], [.3, 1]), dn,
    };
  }
  /** A man with something sharp, and all the time in the world. */
  cut(turn, F, s) {
    const t = this.t, fall = k(t, [1.42, 0], [1.86, 1.05], [1.98, .96], [2.08, 1]), walk = Math.max(0, t - 2.2);
    return { yaw: turn, pitch: k(t, [.1, this.p0], [.42, .03], [1.1, .10], [1.42, 0], [2.0, .16]), roll: fall * 1.38 * s, y: k(t, [1.42, 1.55], [1.86, .20]), back: 0, fov: F + k(t, [.1, 0], [.45, -14], [1.08, -20], [1.26, 10], [2.2, -6]), shake: k(t, [.05, 0], [.14, .7], [.5, .12], [1.12, .2], [1.24, 1], [1.8, .5], [2.3, .04]),
      her: t > .05, d: 0, off: t < 1.5 ? k(t, [.05, 1.7], [.5, 1.36], [1.1, 1.22], [1.3, 1.02]) : Math.min(this.room + .2, 1.05 + walk * 1.5), up: 0, tilt: 0, jaw: 0, mode: t < 1.14 ? 'raise' : t < 2.0 ? 'cut' : 'roam', bare: 1, hair: 0, hand: 0, shears: 0, prompt: 0,
      kill: k(t, [.05, 0], [.14, .7], [.5, .1], [1.14, .15], [1.26, 1], [1.8, .3], [2.4, .05]), glitch: t > 1.2 && t < 1.36 ? .3 : 0, trail: k(t, [.1, 0], [.25, .5], [.6, .12], [1.2, .75], [2.1, .2]), drown: 0, slash: t > 1.18 && t < 1.56 ? (t - 1.18) / .38 : 0, still: 0, black: k(t, [2.6, 0], [3.2, 1]), lamp: t < .4 ? (Math.sin(t * 57) > 0 ? .9 : .1) : 0, rim: k(t, [.2, 0], [.45, 1.3], [2.4, .9]), cold: k(t, [.05, 0], [.3, 1.2]) };
  }
  /** The clinic: pulled over backwards, along the floor, and when the lights come back you are in the chair. */
  chair(turn, F, s) {
    const t = this.t, sat = t >= 1.16, blink = (t > 1.04 && t < 1.2) ? 1 : 0, lamp = sat ? (t < 1.34 ? +(Math.sin(t * 90) > .2) : .82 + .18 * Math.sin(t * 47) * Math.sin(t * 13)) : 0;
    if (!sat) return { yaw: turn, pitch: k(t, [.05, this.p0], [.22, .1], [.42, .55], [.7, .16], [1.1, .3]), roll: k(t, [.2, 0], [.45, .22 * s], [.8, -.12 * s], [1.1, .1 * s]), y: k(t, [.14, 1.55], [.46, .42]), back: this.back * k(t, [.3, 0], [1.1, 1]), fov: F + k(t, [.06, 0], [.4, 20], [1.1, 8]), shake: k(t, [.03, 0], [.1, .8], [.45, 1], [1.1, .7]),
      her: t > .05, d: 0, off: k(t, [.05, .95], [.4, .8], [1.1, 1.0]), up: 0, tilt: 0, jaw: 0, mode: 'hunt', bare: 1, hair: 0, hand: 0, shears: 0, prompt: this.ev.why === 'caught' && t < .9 ? 1 : 0, kill: k(t, [.05, 0], [.14, .8], [.6, .5], [1.1, .9]), glitch: .1, trail: .5, drown: 0, slash: 0, still: 0, black: blink, lamp: t < .4 ? .6 : 0, rim: .8, cold: .8, slide: k(t, [.4, 0], [1.1, 1]) };
    return { seat: true, yaw: this.seat.yaw, pitch: k(t, [1.2, .75], [1.7, .62], [2.5, .5]), roll: k(t, [1.2, -.12 * s], [2.2, .06 * s]), y: this.seat.y, back: 0, fov: F + k(t, [1.2, -6], [2.0, -20], [2.6, -30]), shake: .1, her: t > 1.42, d: k(t, [1.42, .95], [2.1, .56], [2.6, .46]), up: k(t, [1.42, .12], [2.2, .02]), tilt: .22 * s, jaw: 0, mode: 'hunt', bare: 1, hair: 0, hand: 0, shears: k(t, [1.6, 0], [2.02, .5], [2.36, .5], [2.52, 1]), prompt: 0,
      kill: k(t, [1.2, .8], [1.4, .05], [2.3, .1], [2.46, 1]), glitch: 0, trail: .15, drown: 0, slash: t > 2.3 && t < 2.6 ? (t - 2.3) / .34 : 0, still: k(t, [2.5, 0], [2.56, 1]), black: Math.max(blink, k(t, [3.12, 0], [3.2, 1])), lamp: 0, rim: 0, cold: 1.25 * lamp, bulb: lamp };
  }
  /** Camera and her feet. Call before she is animated. */
  stage(R) {
    const p = this.p = this.pose(), { cam, me, t } = this, a = (this.calm ? .2 : 1) * p.shake; const X = p.seat ? this.seat.x : me.x, Y = p.seat ? 0 : me.y, Z = p.seat ? this.seat.z : me.z, f0 = this.from && !p.seat ? k(t, [.02, 1], [.34, 0]) : 0; cam.position.set(X + (this.from?.x || 0) * f0 * .5 + Math.sin(p.yaw) * p.back + jit(t, 24, 1) * .022 * a, Y + p.y + jit(t, 24, 2) * .022 * a, Z + (this.from?.z || 0) * f0 * .5 + Math.cos(p.yaw) * p.back + jit(t, 24, 3) * .022 * a);
    cam.rotation.set(p.pitch + jit(t, 24, 4) * .035 * a, p.yaw + jit(t, 24, 5) * .035 * a, p.roll + jit(t, 24, 6) * .05 * a); const f = this.calm ? this.fov + (p.fov - this.fov) * .5 : p.fov; if (Math.abs(cam.fov - f) > .02) { cam.fov = f; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true);
    R.visible = p.her; const d = (p.off || p.d + .1) - (p.slide ? p.back : 0); R.position.set(X - Math.sin(p.yaw) * d, Y, Z - Math.cos(p.yaw) * d); R.rotation.y = p.off && !p.slide && t > 2.0 ? p.yaw + Math.PI : p.yaw;
  }
  /** Her face, held exactly in front of the lens. Call after she is animated. */
  pin(ghost, rim) {
    const { p, cam, t } = this, { R, root } = ghost, s = this.side; cam.getWorldDirection(V); R3.set(1, 0, 0).transformDirection(cam.matrixWorld); U3.set(0, 1, 0).transformDirection(cam.matrixWorld);
    if (p.her && !p.off) { R.head.rotation.z += p.tilt; root.updateMatrixWorld(true); R.head.getWorldPosition(H); root.position.sub(H).add(cam.position).addScaledVector(V, p.d).addScaledVector(U3, p.up + .008); root.updateMatrixWorld(true); }
    if (R.hair.userData.under) R.hair.userData.under.value = p.drown; // hair goes everywhere, slowly, under water
    if (R.hair.userData.jaw) R.hair.userData.jaw.value = Math.max(0, p.jaw);
    const L = R.light; L.position.copy(cam.position).addScaledVector(R3, .16 * s).addScaledVector(U3, .16).addScaledVector(V, p.off ? .5 : .02); L.intensity = p.cold * (p.off ? 2.2 : .5 + p.d * .9) * (1 + jit(t, 19, 8) * .14); // cold, from beside your own head
    rim.position.copy(cam.position).addScaledVector(V, p.off ? p.off * .8 : p.d * .95).addScaledVector(R3, -.34 * s).addScaledVector(U3, .06); return p.rim; // and one warm edge
  }
  /** Things that touch the lens itself. */
  lens(o) {
    const { p, t } = this, s = this.side; o.root.visible = true;
    if (o.hair) { o.hair.visible = p.hair > .01; o.hair.position.set(Math.sin(t * 2.3) * .006, .5 * (1 - p.hair) + (t > 2.2 ? (t - 2.2) * .12 : 0), 0); o.hair.rotation.z = Math.sin(t * 1.7) * .03; }
    if (o.hand) { const h = p.hand; o.hand.visible = h > .01; o.hand.position.set(.13 * s * (1 - h) + .015 * s, -.42 + .27 * h, -.70 + .39 * h); o.hand.rotation.set(-2.75 + .12 * h, 0, .25 * s * (1 - h) + jit(t, 15, 9) * .03); const c = t > 2.0 ? 1.1 : .12 + .25 * (1 - h) + .1 * jit(t, 11, 2); o.fingers.forEach(([a, b], i) => { a.rotation.x = c * (i === 4 ? .4 : .55); b.rotation.x = c * 1.1 + .12; }); }
    if (o.shears) { const q = p.shears; o.shears.visible = q > .01 && q < .995; const up = Math.min(1, q * 2), cut = Math.max(0, q * 2 - 1); o.shears.position.set((.20 - .07 * up - .36 * cut) * s, -.30 + .27 * up + .13 * cut, -.40 + .07 * cut); o.shears.rotation.set(-.2, .5 * s, (.75 - .55 * up + 1.5 * cut) * s); const w = .34 * (1 - cut); o.b1.rotation.z = w; o.b2.rotation.z = -w; }
  }
  /** What the final pass needs. Nothing here costs an extra pass. */
  grade(fx, dt) {
    const p = this.p, c = this.calm; fx.kill = p.kill * (c ? .2 : 1); fx.glitch = c ? 0 : p.glitch; fx.trail = c ? 0 : p.trail; fx.drown = p.drown; fx.slash = p.slash; fx.slashK = c ? .25 : 1; fx.still = c ? 0 : p.still; fx.black = p.black; fx.eye = 1; fx.blur = c ? 0 : 1.6; fx.near = .35; fx.flash = 0; fx.dread += (.12 - fx.dread) * Math.min(1, dt * 9);
  }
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
