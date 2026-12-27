// Visions only you can see. They set up a moment, break it, and never touch the rules: no dread, no damage, nothing sent to the server.
const R = Math.random, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const FIRST = 32, GAP = 48, SPREAD = 45, SOON = 22; // seconds: before the first one, between two, random extra, and the least gap before one you walk into
export class Scares {
  /** h: { me, sound, stand(x,z), sees(x,z), water(x,z)|null, calm(), face(seconds), kinds, whisper(pos) } */
  constructor(h) { this.h = h; this.reset(); }
  reset() { this.now = null; this.dark = 0; this.wait = FIRST + R() * 20; this.since = 0; this.last = ''; this.lag = null; }
  stop() { if (!this.now) return; this.now = null; this.dark = 0; this.h.sound.hush(false); this.since = 0; this.wait = GAP + R() * SPREAD; }
  get ready() { return this.live && !this.now && this.since > SOON; }
  /** You slid a door open. */
  door(d) {
    if (!this.ready || R() > .4) return; const { me } = this.h, l = dist(d, me) || 1, p = { x: d.x + (d.x - me.x) / l * .7, z: d.z + (d.z - me.z) / l * .7 };
    if (this.h.stand(p.x, p.z)) this.go('door', p);
  }
  /** You picked something up: sometimes that is when she comes to stand behind you. */
  took() { if (this.ready && R() < .5) this.go('behind', { hold: .9 }); }
  go(kind, more) { this.now = { kind, t: 0, n: 0, ...more }; this.last = kind; }
  ahead(d, turn = 0) { const { me } = this.h, y = me.yaw + turn; return { x: me.x - Math.sin(y) * d, z: me.z - Math.cos(y) * d }; }
  clear(p) { return this.h.stand(p.x, p.z) && this.h.sees(p.x, p.z); }
  find(from, to, spread = .3) { for (let d = from; d >= to; d -= .5) for (const a of [0, spread / 2, -spread / 2, spread, -spread]) { const p = this.ahead(d, a); if (this.clear(p)) return p; } return null; }
  jolt(g = 1) { this.h.sound.hush(false); this.h.sound.jolt(g * (this.h.calm() ? .5 : 1)); }
  face() { this.jolt(1); this.h.face(this.h.calm() ? .3 : .62); this.stop(); }
  pick() {
    const w = this.last !== 'canal' && this.pool(); if (w) return this.go('canal', w); // the water is only there sometimes, so use it
    const all = this.h.kinds.filter(k => k !== this.last);
    while (all.length) {
      const k = all.splice(R() * all.length | 0, 1)[0]; let m = {};
      if (k === 'rush' && !(m = this.find(11, 7))) continue; if (k === 'blink' && !this.find(8, 6)) continue; if (k === 'canal' && !(m = this.pool())) continue;
      return this.go(k, m);
    }
  }
  pool() { for (let d = 2.4; d < 7; d += .4) for (const a of [0, .15, -.15, .28, -.28]) { const p = this.ahead(d, a); if (this.h.water?.(p.x, p.z) && this.h.water(p.x + .4, p.z) && this.h.water(p.x - .4, p.z) && this.h.sees(p.x, p.z)) return p; } return null; }
  /** Once a frame. Returns where the vision stands, { x, z, yaw, lift, bare }, or null. */
  update(dt, live) {
    this.live = live; const { me, sound } = this.h; if (this.lag === null) this.lag = me.yaw; const turn = wrap(me.yaw - this.lag), rate = Math.abs(wrap(me.yaw - (this.was ?? me.yaw))) / Math.max(dt, .001); this.was = me.yaw; this.lag += turn * Math.min(1, dt * 1.6);
    if (!live) { this.stop(); return null; } this.since += dt; if (!this.now) { if ((this.wait -= dt) <= 0) { this.wait = 4; this.pick(); } if (!this.now) return null; }
    const n = this.now, was = n.t; n.t += dt; const at = s => was < s && n.t >= s, show = (o = {}) => ({ x: n.x, z: n.z, yaw: Math.atan2(me.x - n.x, me.z - n.z), lift: 0, bare: true, ...o });
    switch (n.kind) {
      case 'rush': // far off, quite still; then not
        if (!was) sound.hush(true); if (n.t < 1.5) return show({ bare: false }); if (at(1.5)) { sound.hush(false); sound.scream({ x: n.x, y: 1.5, z: n.z }, 1.1); } { const d = dist(n, me), s = Math.min(d, dt * 13); n.x += (me.x - n.x) / (d || 1) * s; n.z += (me.z - n.z) / (d || 1) * s; if (d < 1.3) { this.face(); return null; } if (n.t > 3.5) { this.stop(); return null; } } return show();
      case 'behind': // something at your back, until you turn
        if (n.x === undefined) {
          if (n.t < (n.hold || 0)) return null; if ((n.say = (n.say ?? 0) - dt) <= 0) { if (++n.n > 4) { this.go('dark'); return null; } n.say = 4; this.h.whisper(this.ahead(-1.3)); }
          if (n.t > .4 && Math.abs(turn) > 1.1) n.turned = 0; if (n.turned !== undefined && (rate < 1.6 || (n.turned += dt) > .7)) { // wait for the view to settle, or she is gone before you see her
            let p = null; for (const d of [1.25, 1, .85]) { p = this.ahead(d, 0); if (this.clear(p)) break; p = null; } if (!p) return null; n.x = p.x; n.z = p.z; n.end = n.t + (this.h.calm() ? .45 : .75); this.jolt(.95); } else return null;
        } if (n.t > n.end) { this.stop(); return null; } return show();
      case 'dark': // the light dies, everything goes quiet
        if (!was) sound.hush(true); this.dark = n.t < .7 ? (Math.sin(n.t * 47) > .1 ? .9 : .2) : 1; if (n.t > 2.3) this.face(); return null;
      case 'blink': { // every time the light comes back she is nearer
        if (!was) sound.hush(true); const i = Math.floor(n.t / 1.05), k = n.t - i * 1.05; this.dark = k < .4 ? 1 : 0; if (i > 2) { this.face(); return null; } if (k < .4) { n.x = undefined; return null; }
        if (n.x === undefined) { const p = this.find([8, 5, 2.6][i], 1.4, .2); if (!p) { this.face(); return null; } n.x = p.x; n.z = p.z; sound.knock(.35 + i * .25); } return show({ bare: i > 0 }); }
      case 'door': // someone was already in the room
        if (n.t < .32) return null; if (at(.32)) this.jolt(.95); { const d = dist(n, me); if (n.t > .55 && d > 1.15) { const s = Math.min(d - 1.15, dt * 5); n.x += (me.x - n.x) / d * s; n.z += (me.z - n.z) / d * s; } } if (n.t > 1.15) { this.stop(); return null; } return show();
      case 'canal': // what was put in the water comes up
        if (!was) { sound.splash({ x: n.x, y: 0, z: n.z }); this.jolt(.85); } if (n.t > 1.5) { this.stop(); return null; } return show({ lift: n.t < 1 ? -.35 - 1.7 * Math.exp(-n.t * 13) : -.35 - (n.t - 1) * 3.6, water: true });
    }
    return null;
  }
}
