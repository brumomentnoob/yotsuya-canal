// Chapter 2, for every game of the family: carry four things to where they belong, live through what this place does, and get everybody out.
// What the place does is one of five: still, flood, flame, cold, behind. The one who hunts you is the same as in chapter 1, and so are hiding, flares, stones and falling.
import { useChapter, SPOTS, STATIONS, FIRES, FIN, EXIT, floorY, tileAt, canStand, centre, rounds, lineOfSight } from './map.js';
import { DEF } from './def2.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), AWAY = new Set(['dormant', 'banished', 'feast']);
export const REACH = 1.9, TWO = { sing: 3.4, look: 2.7, siren: 12, high: 5.5, wind: 3.4, gust: 1.6, call: 6.2, coldTime: 66, waterTop: .8 };

export function chapterTwo(Sim) {
  class Two extends Sim {
    constructor(o) {
      useChapter(2); super(o); this.ch = 2; this.fitted = [0, 0, 0, 0]; this.drops ||= []; this.did = 0; this.hz = { on: 0, t: 36, w: 0, n: 0 }; this.level = -1; this.trouble = 0; this.startTale(o?.intro || 0, o?.seed ?? this.rng, this.items.map(i => SPOTS[i.i]));
      const far = rounds.map(([x, z]) => centre(x, z)).sort((a, b) => dist(b, STATIONS[0]) - dist(a, STATIONS[0]))[0]; this.ghost.x = far.x; this.ghost.z = far.z;
    }
    get set() { return this.fitted.reduce((a, b) => a + b, 0); }
    /** One of each of the four, and two flares. */
    stock(last) {
      for (const [set, n] of [[0, 1], [1, 1], [2, 1], [3, 1], [5, 2]]) { const all = SPOTS.map((_, i) => i).filter(i => SPOTS[i].set === set && !this.items.some(o => o.i === i)), fresh = all.filter(i => !last.includes(i)), pool = fresh.length >= n ? fresh : all; for (let k = 0; k < n; k++) this.items.push({ i: pool.splice(Math.floor(this.rand() * pool.length), 1)[0], kind: set < 4 ? 'part' : 'flare' }); }
    }
    addPlayer(id, name, slot) { useChapter(2); super.addPlayer(id, name, slot); Object.assign(this.players.get(id), { carry: -1, lit: false, cold: 0, wet: 0, turned: 0, yaw: 0 }); }
    removePlayer(id) { useChapter(2); const p = this.players.get(id); if (p) this.letGo(p); super.removePlayer(id); }
    input(id, m) { useChapter(2); super.input(id, m); }
    act(id, type, arg) { useChapter(2); super.act(id, type, arg); }
    skip(id, host) { useChapter(2); super.skip(id, host); }

    // ---- hands ----
    use(p) {
      if (p.hide < 0 && this.takeRelic(p)) return; let j = -1, bd = REACH; this.drops.forEach((o, k) => { const d = dist(o, p); if (d < bd) { bd = d; j = k; } });
      if (p.carry >= 0) {
        const s = this.stationFor(p); if (s >= 0) return this.place(p, s); if (DEF.kind === 'flame' && !p.lit && FIRES.some(f => dist(f, p) < REACH)) { p.lit = true; p.wet = 0; this.emit('lit', { id: p.id, x: r2(p.x), z: r2(p.z) }); return; }
        if (STATIONS.some(s2 => dist(s2, p) < REACH + (DEF.stationR || 0))) return this.emit('nope', { id: p.id, why: DEF.kind === 'flame' && !p.lit ? 'unlit' : 'wrong', k: p.carry });
      }
      if (FIN && dist(FIN, p) < REACH && !this.open && j < 0) { if (this.set < 4) return this.emit('nope', { id: p.id, why: 'early', n: 4 - this.set }); return this.unlock(p); }
      let i = -1; this.items.forEach((o, k) => { const d = dist(SPOTS[o.i], p); if (d < bd) { bd = d; i = k; } });
      if (i >= 0 || j >= 0) {
        const o = i >= 0 ? this.items[i] : this.drops[j], s = i >= 0 ? SPOTS[o.i] : o, k = i >= 0 ? s.set : o.k, part = k < 4; if (part && p.carry >= 0) return this.emit('nope', { id: p.id, why: 'full', k: p.carry });
        i >= 0 ? this.items.splice(i, 1) : this.drops.splice(j, 1); if (part) { p.carry = k; p.lit = false; if (i >= 0) this.did++; } else p.flares++;
        this.emit('pickup', { id: p.id, kind: part ? 'part' : 'flare', k, n: this.did, x: r2(s.x), z: r2(s.z) }); this.noise(p, 6); if (this.ghost.mode === 'dormant') this.ghost.timer = Math.min(this.ghost.timer, 14); return;
      }
      if (!this.tryHide(p) && p.carry >= 0) { this.letGo(p, this.landing(p, .9)); this.noise(p, 5); }
    }
    /** Where what this person carries can go, from where they stand. */
    stationFor(p) { const near = REACH + (DEF.stationR || 0); if (DEF.kind === 'flame') return p.lit && dist(STATIONS[0], p) < near ? p.carry : -1; if (DEF.any) return STATIONS.findIndex((s, i) => !this.fitted[i] && dist(s, p) < near); return !this.fitted[p.carry] && dist(STATIONS[p.carry], p) < near ? p.carry : -1; }
    place(p, s) {
      const k = p.carry; p.carry = -1; p.lit = false; this.fitted[s] = 1; if (!Object.getOwnPropertyDescriptor(Sim.prototype, 'pages')) this.pages = this.set; const q = STATIONS[s] || STATIONS[0]; this.emit('fit', { id: p.id, k, s, n: this.set, x: r2(q.x), z: r2(q.z) }); this.noise(p, 9);
      if (this.set === 4) { this.emit('ready', { x: r2(q.x), z: r2(q.z) }); if (!FIN) this.thaw = 3; }
    }
    unlock(p) { this.open = true; const q = FIN || EXIT; this.emit('open', { id: p?.id ?? null, x: r2(q.x), z: r2(q.z), ex: r2(EXIT.x), ez: r2(EXIT.z) }); this.noise(q, 99); this.hz.t = Math.min(this.hz.t, 16); }
    letGo(p, q = p) { if (!(p.carry >= 0)) return; this.drops.push({ k: p.carry, x: r2(q.x), z: r2(q.z) }); this.emit('drop', { id: p.id, k: p.carry, x: r2(q.x), z: r2(q.z) }); p.carry = -1; p.lit = false; }

    // ---- what the place does ----
    /** Taken by the place and not by the one who hunts. */
    lose(p, why) {
      if (p.state !== 'up') return; if (p.hide >= 0) this.leaveHide(p, 'fled'); this.letGo(p); p.state = 'down'; p.kill = 2.4; p.falls = (p.falls || 0) + 1; p.final = this.solo || p.falls > 1 || !this.up().length; p.why = why; p.bleed = 20; p.revive = 0; p.moving = p.sprint = false; p.cold = 40;
      this.emit(p.final ? 'player_killed' : 'player_downed', { id: p.id, why, x: r2(p.x), z: r2(p.z), yaw: r2(p.yaw), gx: r2(p.x), gz: r2(p.z), her: false, s: 2.4 }); if (this.ghost.target === p.id) this.patrol();
    }
    /** Indoors he makes you out no further off than you make out him. */
    visible(p) { return dist(p, this.ghost) > 10.5 + 2 * this.anger ? 0 : super.visible(p); }
    down(p, why) { this.letGo(p); super.down(p, why); }
    /** He, or she, knows exactly where you are. */
    betray(p, near = 7) { const g = this.ghost; if (['windup', 'lunge', 'stuck'].includes(g.mode)) return; if (dist(g, p) > 15 || AWAY.has(g.mode)) { this.patrol(); this.appear(p, near, near + 9); } this.startHunt(p); }
    next(a, b) { this.hz.on = 0; this.hz.t = (a + this.rand() * (b - a)) * (this.open ? .6 : 1) - 5 * this.set * .5; }
    tickPlace(dt) {
      const h = this.hz, up = this.up(), out = up.filter(p => p.hide < 0); h.t -= dt;
      if (DEF.kind === 'still') {
        if (h.on === 0 && h.t <= 0) { h.on = 1; h.t = TWO.sing; h.n++; this.emit('sing', { n: h.n }); }
        else if (h.on === 1 && h.t <= 0) { h.on = 2; h.t = TWO.look; h.s = new Map(); this.emit('look', {}); }
        else if (h.on === 2) { if (h.t < TWO.look - .55) for (const p of out) { const s = h.s.get(p.id); if (!s) h.s.set(p.id, { x: p.x, z: p.z, yaw: p.yaw }); else if (!s.hit && Math.hypot(p.x - s.x, p.z - s.z) > .3) { s.hit = 1; h.bad = 1; this.trouble++; p.dread = Math.min(92, p.dread + 24); this.emit('caught', { id: p.id, x: r2(p.x), z: r2(p.z) }); this.betray(p); } } if (h.t <= 0) { this.emit('safe', { bad: h.bad ? 1 : 0 }); h.bad = 0; this.next(26, 44); } }
      } else if (DEF.kind === 'flood') {
        if (h.on === 0 && h.t <= 0) { h.on = 1; h.t = TWO.siren; h.n++; this.emit('siren', { s: TWO.siren }); }
        else if (h.on === 1 && h.t <= 0) { h.on = 2; h.t = TWO.high + 1.4; this.emit('flood', {}); const g = this.ghost; if (!AWAY.has(g.mode)) Object.assign(g, { mode: 'banished', timer: TWO.high + 5, target: null, path: [] }); }
        else if (h.on === 2 && h.t <= 0) { h.on = 3; h.t = 3.5; this.emit('drain', {}); } else if (h.on === 3 && h.t <= 0) this.next(40, 58);
        this.level = h.on === 2 ? -.1 + (TWO.waterTop + .1) * Math.min(1, (TWO.high + 1.4 - h.t) / 1.4) : h.on === 3 ? -.1 + (TWO.waterTop + .1) * Math.max(0, h.t / 3.5) : -1; if (h.on === 2) for (const p of up) if (floorY(p.x, p.z) < this.level - .3) this.lose(p, 'flood');
      } else if (DEF.kind === 'flame') {
        if (h.on === 0 && h.t <= 0) { h.on = 1; h.t = TWO.wind; h.n++; this.emit('draft', {}); } else if (h.on === 1 && h.t <= 0) { h.on = 2; h.t = TWO.gust; this.emit('gust', {}); } else if (h.on === 2 && h.t <= 0) this.next(24, 40);
        for (const p of up) if (p.lit) { p.run = p.sprint ? (p.run || 0) + dt : 0; p.wet = tileAt(p.x, p.z) === '~' ? p.wet + dt : 0; const why = p.run > .7 ? 'run' : p.wet > .6 ? 'water' : h.on === 2 && !p.crouch && p.hide < 0 ? 'wind' : p.hide >= 0 ? 'hide' : null; if (why) { p.lit = false; p.run = 0; this.emit('out', { id: p.id, why, x: r2(p.x), z: r2(p.z) }); } }
      } else if (DEF.kind === 'cold') {
        const warm = [...FIRES, ...STATIONS.filter((_, i) => this.fitted[i])]; for (const p of up) { const f = warm.some(q => dist(q, p) < 4.6), was = p.cold, near = up.some(q => q !== p && dist(q, p) < 2.2), fl = this.flares.some(q => dist(q, p) < 3.4); p.cold = Math.min(100, Math.max(0, p.cold + dt * (f ? -17 : fl ? -8 : 100 / TWO.coldTime * (near ? .6 : 1) * (p.hide >= 0 ? .7 : 1)))); for (const l of [55, 82]) if (was < l && p.cold >= l) this.emit('chill', { id: p.id, l }); if (p.cold >= 100) this.lose(p, 'cold'); }
      } else if (DEF.kind === 'behind') {
        if (h.on === 0 && h.t <= 0) { h.on = 1; h.t = TWO.call; h.n++; h.s = null; this.emit('name', { v: h.n % 3 }); }
        else if (h.on === 1) { if (h.t < TWO.call - 1.1 && !h.s) h.s = new Map(up.map(p => [p.id, { yaw: p.yaw, hit: 0 }])); if (h.s) for (const p of out) { const s = h.s.get(p.id); if (!s || s.hit || Math.abs(wrap(p.yaw - s.yaw)) < 1.75) continue; s.hit = 1; p.turned++; this.trouble++; if (p.turned > 1) { const g = this.ghost, x = p.x - Math.sin(p.yaw) * 1.4, z = p.z - Math.cos(p.yaw) * 1.4; if (canStand(tileAt(x, z))) { g.x = x; g.z = z; } this.down(p, 'axe'); } else { p.dread = Math.min(92, p.dread + 40); this.emit('caught', { id: p.id, x: r2(p.x), z: r2(p.z) }); this.betray(p, 6); } } if (h.t <= 0) { this.emit('hush', {}); this.next(27, 44); } }
      }
      if (this.thaw > 0 && (this.thaw -= dt) <= 0) this.unlock(null);
    }

    tick(dt) {
      if (this.phase !== 'play') return; useChapter(2); if (this.opening(dt)) return; this.t += dt; for (let i = this.flares.length - 1; i >= 0; i--) if ((this.flares[i].t -= dt) <= 0) this.flares.splice(i, 1);
      for (const p of this.players.values()) this.tickPlayer(p, dt); this.tickGhost(dt); this.tickPlace(dt);
      const alive = [...this.players.values()].filter(p => p.state !== 'taken'), up = alive.filter(p => p.state === 'up');
      if (this.players.size && !up.length) { if (alive.some(p => p.kill > 0)) return; this.finish('lost', 0); } else if (this.open && up.length && alive.every(p => p.state === 'up' && dist(p, EXIT) < EXIT.r)) this.finish('won', up.length);
    }
    finish(how, saved) { this.phase = how; this.emit(how, { saved, of: this.stats.entered, pages: this.set, trouble: this.trouble, loops: 0, t: Math.round(this.t), names: [...this.players.values()].map(p => [p.name, p.state === 'up' && how === 'won' ? 1 : 0]) }); }
    snapshot() {
      useChapter(2); const s = super.snapshot(); Object.assign(s, { ch: 2, st: this.fitted.join(''), n: this.set, open: this.open, dp: this.drops.map(o => [o.k, o.x, o.z]), hz: this.hz.on, hl: r2(this.level), rd: 0, rg: 0, cr: -1 });
      for (const q of s.p) { const p = this.players.get(q.id); q.c = p.carry; q.lt = p.lit ? 1 : 0; q.cd = Math.round(p.cold); } return s;
    }
  }
  return Two;
}
