// One fighter as this page knows them: where the server last said they were, and the body that shows it.
import { S, MOVES, KINDS, KIND_IDS, MOVE_IDS } from '../../shared/moves.js';
import { give, ready, take } from './figures.js';
const near = (a, b, k) => { let d = (b - a) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; return a + d * k; };
export const TRAIL = { exo: 0xffd890, axe: 0xff6a3a, kuchi: 0xff3a4a, oiwa: 0x7ab0d0, husk: 0x8a9a8a, crawl: 0x9a8a80 };
export class Actor {
  constructor(w) { this.id = w.id; this.buf = []; this.x = this.z = 0; this.yaw = 0; this.vx = this.vz = 0; this.s = 0; this.t = 0; this.dur = 1; this.mv = ''; this.cnt = 0; this.hp = w.mhp; this.po = w.mpo; this.fl = 0; this.fig = null; this.seen = 0; this.freeze = 0; this.shake = 0; this.y = 0; this.sunk = 0; this.ease = { x: 0, z: 0 }; this.A = { s: 0, t: 0, dur: 1, mv: '', cnt: 0, v: 0, f: 1, r: 0, hx: 0, hz: 0, calm: true, weak: false, rage: false, aura: false }; this.calm = 9; this.stepT = 0; this.who(w); }
  who(w) { if (this.fig && this.k !== w.k) { give(this.fig); this.fig = null; } Object.assign(this, { k: w.k, name: w.n, team: w.team, mhp: w.mhp, mpo: w.mpo, human: w.human, bot: w.bot, sc: w.sc, zone: w.zone }); this.K = KINDS[w.k]; this.rad = this.K.rad; this.look = this.K.like || w.k; }
  /** a row from the server, stamped with its tick */
  push(k, r) { const b = this.buf; if (b.length && r[12] !== b.at(-1).r[12]) b.length = 0; b.push({ k, r }); if (b.length > 8) b.shift(); this.hp = r[4]; this.po = r[5]; this.fl = r[9]; this.hold = r[13]; this.seen = 0; }
  /** where they were at tick k */
  at(k, dt) { const b = this.buf; if (!b.length) return; let a = b[0], c = b[0]; for (let i = b.length - 1; i >= 0; i--) if (b[i].k <= k) { a = b[i]; c = b[i + 1] || b[i]; break; } const q = c.k > a.k ? (k - a.k) / (c.k - a.k) : 0, x = a.r[1] + (c.r[1] - a.r[1]) * q, z = a.r[2] + (c.r[2] - a.r[2]) * q; if (dt > 0 && this.was) { const s = Math.min(1, dt * 14); this.vx += ((x - this.x) / dt - this.vx) * s; this.vz += ((z - this.z) / dt - this.vz) * s; if (Math.hypot(this.vx, this.vz) > 50) this.vx = this.vz = 0; } this.was = true; this.x = x; this.z = z; this.yaw = near(a.r[3], c.r[3], q); this.s = a.r[6]; this.t = a.r[7] + Math.max(0, Math.min(k - a.k, 6)) / 30; this.mv = a.r[8] ? MOVE_IDS[a.r[8] - 1] : ''; this.cnt = a.r[10]; this.dur = a.r[11]; }
  /** the player's own, straight from what was just worked out here */
  own(f, ex, ez, lead) { const x = f.x + (f.vx + f.kx) * lead + ex, z = f.z + (f.vz + f.kz) * lead + ez; this.x = x; this.z = z; this.vx = f.vx; this.vz = f.vz; this.yaw = f.yaw; this.s = f.s; this.t = f.t + lead; this.mv = f.mv; this.cnt = f.cnt || this.cnt; this.dur = f.dur; }
  body(T, scene, q) { if (this.fig || !ready(this.k)) return; this.fig = take(T, this.k, q); this.fig.quality(q, false); this.fig.root.scale.setScalar(this.sc || 1); scene.add(this.fig.root); this.sunk = this.rising || 0; }
  draw(dt, time, g) {
    const f = this.fig; if (!f) return; const A = this.A, v = Math.hypot(this.vx, this.vz), s = Math.sin(this.yaw), c = Math.cos(this.yaw); if (this.s === S.MOVE || this.s === S.GUARD || this.s === S.HURT || this.s === S.STUN) this.calm = 0; else this.calm += dt; if (this.shown) this.shown = this.cnt;
    f.root.position.set(this.x, -this.sunk * 1.9 * this.sc, this.z); f.root.rotation.y = this.yaw; if (this.s === S.DODGE && v > 1) f.root.rotation.y = Math.atan2(this.vx, this.vz); if (this.shake > 0) { this.shake -= dt; f.root.position.x += (Math.random() - .5) * .07; f.root.position.z += (Math.random() - .5) * .07; }
    if (this.rising > 0) { this.rising = Math.max(0, this.rising - dt * 1.5); this.sunk = this.rising; } else if (this.s === S.DEAD && !this.K.play) this.sunk = Math.min(1, this.sunk + (this.t > .8 ? dt * .9 : 0)); else if (this.sunk) this.sunk = Math.max(0, this.sunk - dt * 2);
    if (this.freeze > 0) { this.freeze -= dt; f.root.updateMatrixWorld(true); return; }
    A.s = this.s; A.t = this.t; A.dur = this.dur; A.mv = this.mv; A.cnt = this.cnt; A.v = v; A.f = v > .1 ? (this.vx * s + this.vz * c) / v : 1; A.r = v > .1 ? (-this.vx * c + this.vz * s) / v : 0; A.calm = this.calm > 2.5; A.weak = !!(this.fl & 16); A.rage = !!(this.fl & 8) || !!(this.fl & 32); A.aura = !!(this.fl & 4); f.update(dt, time, A); void g;
  }
  drop() { if (this.fig) { give(this.fig); this.fig = null; } }
}
