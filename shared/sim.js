// Authoritative rules. The server runs one Sim per room; solo play runs one in the browser.
import {
  CELL, START, GATE_X, GATE_Z, SEALS_NEEDED, OFUDA_CELLS, ofudaPose, walkCells, centre,
  tileAt, canStand, resolve, lineOfSight, findPath, HIDES, useChapter, setTurn,
} from './map.js';

import { LINES } from './voice.js';
import { hiding, freshHide } from './hide.js';
import { tellTales } from './tale.js';
import { both } from './say.js';
import { flood } from './flood.js';
import { theatre } from './theatre.js';
import { mountain } from './mountain.js';
import { lanterns } from './lanterns.js';

export const RULES = {
  walk: 2.5, sprint: 4.3, radius: 0.32, reach: 1.9,
  graceSeconds: 28, reviveSeconds: 3.2, bleedSeconds: 20, killSeconds: 3.3, falls: 1, crawl: .75, wardRange: 11, wardSeconds: 15,
};
export const PINGS = ['here', 'run', 'quiet'];
const TAU = Math.PI * 2;
const wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const r2 = v => Math.round(v * 100) / 100;

export class Sim {
  constructor({ solo = false, seed = (Math.random() * 2 ** 32) >>> 0, chapter = 1, last = null, intro = 0 } = {}) {
    this.ch = chapter; useChapter(chapter); if (chapter === 3) this.stage = this.freshStage(); if (chapter === 4) this.snow = this.freshSnow(); if (chapter === 5) this.boat = this.freshBoat(); setTurn(0);
    this.solo = solo; this.rng = seed; this.t = 0; this.phase = 'play';
    this.players = new Map(); this.events = [];
    this.quiet = 0; this.last = {}; // seconds until she may speak again, and what she said last
    this.held = 0; this.seals = 0; this.gateOpen = false;
    this.ofuda = []; if (chapter === 2) this.flood = this.freshFlood();
    this.last4 = last; for (let i = 0; i < SEALS_NEEDED; i++) this.placeOfuda(); this.laid = { it: this.ofuda.map(o => o.i) }; // for the next match to avoid
    this.ghost = { x: 24, z: 28, yaw: 0, mode: 'dormant', timer: RULES.graceSeconds, target: null, path: [], repath: 0, notice: 0, calm: 0, lost: 0, lonely: 0 };
    this.startTale(intro, seed, this.ofuda);
  }
  /** Make the shared map this match's own, with its scenery the way it stands here. */
  enter() { useChapter(this.ch); setTurn(this.stage?.turn); }
  rand() { // mulberry32
    let t = this.rng = (this.rng + 0x6D2B79F5) >>> 0;
    t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 2 ** 32;
  }
  emit(type, data = {}) { this.events.push({ type, ...this.tell(type, data) }); this.tellLate(); }
  drain() { const e = this.events; this.events = []; return e; }
  /** Somewhere nobody is, away from the others, and not where one lay in the match before. */
  placeOfuda() {
    const used = [...this.ofuda.map(o => o.i), ...(this.relic && !this.relic.by ? [this.relic.i] : [])], old = this.last4?.it || [], kinds = this.ch === 4 ? [...this.ofuda.map(o => o.i % 4), ...this.snow.hand, ...this.snow.put] : this.ch === 2 ? used.map(i => i % 4) : [], all = OFUDA_CELLS.map((_, i) => i).filter(i => !used.includes(i)), right = this.ch === 4 ? all.filter(i => !kinds.includes(i % 4)) : all, fresh = right.filter(i => !old.includes(i) && !kinds.includes(i % 4)), front = i => OFUDA_CELLS[i][1] < 14, half = this.ch === 3 ? fresh.filter(i => front(i) === (this.ofuda.filter(o => front(o.i)).length < 2)) : fresh, pick = half.length ? half : fresh.length ? fresh : right; // the theatre has two halves, and there is something in both
    let best = pick[0], score = -1;
    for (let k = 0; k < 3; k++) { // the best of a few random draws keeps them spread out
      const i = pick[Math.floor(this.rand() * pick.length)], p = ofudaPose(i), s = Math.min(14, ...this.ofuda.map(o => dist(o, p)), ...[...this.players.values()].map(q => dist(q, p)));
      if (s > score) { score = s; best = i; }
    }
    this.ofuda.push({ i: best, ...ofudaPose(best) });
  }

  // ---- players ----
  addPlayer(id, name, slot) {
    this.enter();
    const x = START.x - 1.8 + slot * 1.2;
    this.players.set(id, {
      id, name, slot, x, z: START.z, yaw: 0, pitch: 0, lantern: true, sprint: false, moving: false, hold: false,
      dread: 0, state: 'up', bleed: 0, revive: 0, lastIn: this.t, beto: null, betoIn: 50 + this.rand() * 30, stillFor: 0, gaze: 0, ...freshHide(),
    });
  }
  removePlayer(id) {
    this.enter();
    this.players.delete(id);
    if (this.ghost.target === id) this.calmDown();
  }
  up() { return [...this.players.values()].filter(p => p.state === 'up'); }

  /** Clients predict their own movement; the sim only accepts steps a body could have made. */
  input(id, m) {
    this.enter();
    const p = this.players.get(id);
    if (!p || ![m.x, m.z, m.yaw, m.pitch].every(Number.isFinite)) return;
    p.yaw = wrap(m.yaw); p.pitch = clamp(m.pitch, -1.5, 1.5);
    p.hold = !!m.hold; p.breath = !!m.breath;
    if (p.state !== 'up') return this.crawl(p, m, this.gateOpen);
    if (this.intro > 0) { p.lastIn = this.t; return; }
    if (p.hide >= 0) { p.lastIn = this.t; return; }
    if (p.lantern !== !!m.lantern) { p.lantern = !!m.lantern; this.emit('lantern', { id, on: p.lantern, x: p.x, z: p.z }); }
    p.sprint = !!m.sprint && !!m.moving; p.moving = !!m.moving;
    const limit = RULES.sprint * 1.25 * Math.min(1, this.t - p.lastIn) + 0.45;
    const [rx, rz] = resolve(m.x, m.z, RULES.radius - .04, this.gateOpen);
    if (Math.hypot(rx - p.x, rz - p.z) > limit || !canStand(tileAt(rx, rz), this.gateOpen)) this.emit('correct', { id, x: p.x, z: p.z });
    else { p.x = rx; p.z = rz; }
    p.lastIn = this.t;
  }

  act(id, type, arg) {
    this.enter();
    const p = this.players.get(id);
    if (!p || this.phase !== 'play') return; if (type === 'skip') return this.skip(id); if (this.intro > 0) return;
    if (type === 'ping') { if (PINGS.includes(arg) && p.state !== 'taken') this.emit('ping', { id, kind: arg, x: p.x, z: p.z }); return; }
    if (p.state !== 'up') return;
    if (type === 'burn') return this.burn(p);
    if (type !== 'use') return; if (p.hide >= 0) return this.leaveHide(p); this.use(p);
  }
  use(p) {
    if (p.hide < 0 && this.takeRelic(p)) return;
    const i = this.ofuda.findIndex(o => dist(o, p) < RULES.reach);
    if (i >= 0) {
      const o = this.ofuda.splice(i, 1)[0];
      this.held++; if (this.ch === 4) this.snow.hand.push(o.i % 4); p.dread = Math.max(0, p.dread - 12);
      this.emit('pickup', { id: p.id, i: o.i, x: o.x, z: o.z, held: this.held }); if (this.ch !== 5 && this.ghost.mode !== 'hunt') this.speak('mind', { id: p.id, wait: 1.4 });
      if (this.ghost.mode === 'dormant') this.ghost.timer = Math.min(this.ghost.timer, 6);
    } else if (this.ch === 5) { this.useBoat(p) || this.tryHide(p); } else if ((this.ch === 4 ? this.atGrave(p) : this.ch === 3 ? this.atCandles(p) : this.ch === 2 ? this.atAltar(p) : Math.abs(p.x - GATE_X) < 4 && p.z < GATE_Z + 3) && this.held > 0 && !this.gateOpen) {
      this.seals += this.held; this.held = 0; if (this.ch === 4) { this.snow.put.push(...this.snow.hand.splice(0)); this.emit('seal', { id: p.id, seals: this.seals }); if (this.seals >= SEALS_NEEDED) this.emit('laid'); return; }
      this.emit('seal', { id: p.id, seals: this.seals });
      if (this.seals >= SEALS_NEEDED) { this.gateOpen = true; this.emit('gate'); this.speak('gate', { wait: 1.2, over: true }); } else this.speak('seal', { wait: 1.5 });
    } else if (this.ch === 4) { if (this.seals >= SEALS_NEEDED && this.atGrave(p)) this.callHer(p); else this.tryHide(p); } else if (this.ch === 2) { this.useFlood(p) || this.tryHide(p); } else if (this.tryHide(p)) return; else if (this.held > 0 && this.near(p, RULES.wardRange)) this.burn(p);
  }
  near(p, r) { const m = this.ghost.mode; return m !== 'dormant' && m !== 'banished' && dist(this.ghost, p) < r; }
  burn(p) {
    if (this.ch > 3) return; if (this.ch === 2) return this.emit('tell', { id: p.id, msg: 'These will not burn by your hand. Only the shrine fire can take them.' });
    if (this.held < 1) return this.emit('tell', { id: p.id, msg: this.ch === 3 ? both('You carry no candle to hold up to her.', '彼女にかざす蝋燭を、持っていない。') : 'You carry no ofuda to burn.' });
    if (!this.near(p, RULES.wardRange)) return this.emit('tell', { id: p.id, msg: this.ch === 3 ? both('She is not close enough. Do not waste it.', 'まだ遠い。無駄にしないで。') : 'She is not close enough. Do not waste it.' });
    this.held--; this.placeOfuda();
    this.emit('burn', { id: p.id, x: p.x, z: p.z }); this.speak('ward', { wait: .5, over: true });
    this.banish(RULES.wardSeconds);
  }
  banish(s) {
    const g = this.ghost;
    this.emit('banished', { x: g.x, z: g.z });
    g.mode = 'banished'; g.timer = s; g.target = null; g.notice = 0; g.path = [];
  }
  down(p, why) {
    if (p.state !== 'up') return; if (p.hide >= 0) this.leaveHide(p, 'fled');
    if (this.solo && this.held > 0 && this.ch !== 5) { // alone, a carried ofuda burns itself for you
      this.held--; this.snow?.hand.pop(); this.placeOfuda(); p.dread = 45;
      this.emit('selfward', { id: p.id, x: p.x, z: p.z, why }); this.speak('ward', { wait: .5, over: true });
      return this.banish(RULES.wardSeconds - 3);
    }
    p.beto = null; if (this.seize(p, why)) { this.speak('caught', { id: p.id, wait: .75, over: true }); const g = this.ghost; g.mode = 'feast'; g.timer = 5; g.target = null; g.path = []; }
  }

  /** She has p. The first time it is a curse the others can lift; the second time, or with nobody left standing, it is the end. Every screen plays its own side of the same scene from this one event. */
  seize(p, why) {
    const g = this.ghost; p.state = 'down'; p.kill = RULES.killSeconds; p.falls = (p.falls || 0) + 1; p.final = this.solo || p.falls > RULES.falls || !this.up().length; p.why = why;
    p.bleed = RULES.bleedSeconds; p.revive = 0; p.moving = p.sprint = false;
    const from = { x: g.x, z: g.z }, busy = why === 'dread' && g.target && g.target !== p.id, d = dist(g, p); // fear alone does not pull her off someone else
    if (!busy) { const a = d > .2 && d < 5 ? Math.atan2(g.x - p.x, g.z - p.z) : p.yaw + Math.PI, x = p.x + Math.sin(a) * .8, z = p.z + Math.cos(a) * .8; if (canStand(tileAt(x, z), this.gateOpen)) { g.x = x; g.z = z; } else { g.x = p.x; g.z = p.z; } g.yaw = Math.atan2(p.x - g.x, p.z - g.z); if (g.x === p.x && g.z === p.z) g.yaw = a + Math.PI; }
    this.emit(p.final ? 'player_killed' : 'player_downed', { id: p.id, why, x: r2(p.x), z: r2(p.z), yaw: r2(p.yaw), gx: r2(from.x), gz: r2(from.z), her: !busy, s: RULES.killSeconds });
    return !busy;
  }
  /** While she has hold of someone nobody can help. Returns true for as long as it lasts. */
  inHerHands(p, dt) {
    if (!(p.kill > 0)) return false; if ((p.kill -= dt) > 0) return true; p.kill = 0; if (p.final) { p.state = 'taken'; this.emit('taken', { id: p.id, why: p.why }); } return true;
  }
  crawl(p, m, env) {
    if (p.state === 'down' && !(p.kill > 0)) { const lim = RULES.crawl * 1.3 * Math.min(1, this.t - p.lastIn) + .25, [x, z] = resolve(m.x, m.z, RULES.radius - .04, env); if (Math.hypot(x - p.x, z - p.z) > lim || !canStand(tileAt(x, z), env)) this.emit('correct', { id: p.id, x: p.x, z: p.z }); else { p.x = x; p.z = z; } }
    p.lastIn = this.t;
  }

  /** She says something fitting. Everyone hears the same words, from where she stands. */
  speak(kind, { id = null, wait = 0, over = false } = {}) {
    if (this.ch === 5) return; if (this.quiet > 0 && !over) return; let only = -1; if (kind === 'ward0') { kind = 'ward'; only = LINES.findIndex(l => l[0] === 'ward'); } if (this.ch > 1 && kind === 'ward') only = LINES.findIndex(l => l[0] === 'ward'); /* the other one is about paper */ const all = LINES.map((l, i) => i).filter(i => LINES[i][0] === kind), pick = all.length > 1 ? all.filter(i => i !== this.last[kind]) : all, i = only >= 0 ? only : pick[Math.floor(this.rand() * pick.length)];
    this.last[kind] = i; this.quiet = LINES[i][3] + wait + 3.5; this.emit('voice', { i, kind, id, wait, x: this.ghost.x, z: this.ghost.z });
  }

  // ---- step ----
  tick(dt) {
    if (this.phase !== 'play') return; this.enter(); if (this.opening(dt)) return;
    this.t += dt; this.quiet = Math.max(0, this.quiet - dt); if (this.ch === 2) this.tickFlood(dt); if (this.ch === 3) this.tickStage(dt); if (this.ch === 4) this.tickSnow(dt); if (this.ch === 5) this.tickBoat(dt);
    for (const p of this.players.values()) this.tickPlayer(p, dt);
    this.tickGhost(dt);
    const alive = [...this.players.values()].filter(p => p.state !== 'taken'), up = alive.filter(p => p.state === 'up');
    if (this.players.size && !up.length) { if (alive.some(p => p.kill > 0)) return; // let the scene finish
      this.phase = 'lost'; this.emit('lost'); }
    else if (this.gateOpen && up.length && alive.every(p => p.state === 'up' && p.z < GATE_Z - 1.2)) {
      this.phase = 'won'; this.emit('won', { saved: up.length, of: this.players.size });
    }
  }
  tickPlayer(p, dt) {
    if (p.state === 'taken') return;
    if (p.state === 'down') {
      if (this.inHerHands(p, dt)) return;
      const helper = this.up().find(q => q.hold && q.hide < 0 && dist(p, q) < RULES.reach);
      if (helper) {
        p.revive += dt / RULES.reviveSeconds;
        if (p.revive >= 1) {
          p.state = 'up'; p.dread = 50; p.revive = 0;
          this.emit('revive', { id: p.id, by: helper.id, x: p.x, z: p.z });
          if (this.near(p, 8)) this.banish(8); // two hands clasped is also a ward
        }
      } else {
        p.revive = Math.max(0, p.revive - dt * .5);
        p.bleed -= dt;
        if (p.bleed <= 0) { p.state = 'taken'; this.emit('taken', { id: p.id, why: 'bled' }); }
      }
      return;
    }
    this.breathe(p, dt); if (p.hide >= 0) return this.tickHidden(p, dt);
    const g = this.ghost, d = dist(p, g), shown = g.mode !== 'dormant' && g.mode !== 'banished' && g.mode !== 'rest' && g.mode !== 'come';
    const sees = shown && d < 19 && lineOfSight(p.x, p.z, g.x, g.z, this.gateOpen);
    p.gaze = sees ? this.facing(p, g) : 0;
    if (this.ch === 5) p.gaze = 0; const looking = p.gaze > .93;
    let rate = p.lantern ? -3.2 : .7;
    if (this.up().some(q => q !== p && dist(p, q) < 5)) rate -= 1.4;
    if (sees && d < 7) rate = Math.max(rate, 0) + 3.5;
    if (looking) rate = 9 + 17 * (1 - d / 19);
    if (this.ch === 2 && this.flood.full && this.pace(p) < .7) rate = Math.max(rate, 0) + 2.6; // nothing left but black water
    p.dread = clamp(p.dread + rate * dt, 0, 100);
    p.stillFor = p.moving ? 0 : p.stillFor + dt;
    this.tickBeto(p, dt, shown && d < 14);
    if (p.dread >= 100) this.down(p, 'dread');
  }
  /** cosine between where p looks and where o is */
  facing(p, o) {
    const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1;
    return (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d;
  }
  /** Betobeto-san: clogs that follow you. Stand aside and they pass. Never look back. */
  tickBeto(p, dt, busy) {
    if (!p.beto) {
      p.betoIn -= dt;
      if (p.betoIn > 0 || busy || !p.moving) return;
      p.beto = { t: 0, yaw: p.yaw }; p.stillFor = 0;
      return this.emit('beto', { id: p.id });
    }
    const b = p.beto; b.t += dt;
    b.yaw = wrap(b.yaw + wrap(p.yaw - b.yaw) * Math.min(1, dt * .55));
    if (Math.cos(p.yaw - b.yaw) < -.25) {
      p.dread = clamp(p.dread + 22, 0, 97); this.emit('betoLook', { id: p.id });
      if (this.ghost.mode === 'roam') { this.ghost.path = findPath(this.ghost.x, this.ghost.z, p.x, p.z, { water: true }) || []; }
    } else if (p.stillFor > 2.2) { p.dread = Math.max(0, p.dread - 18); this.emit('betoPass', { id: p.id }); }
    else if (b.t < 16) return;
    else this.emit('betoEnd', { id: p.id });
    p.beto = null; p.betoIn = 60 + this.rand() * 45;
  }

  // ---- the onryo ----
  get anger() { if (this.ch === 5) return this.boat.gates.filter(g => g.k >= 1).length / 3; return Math.min(1, (this.seals + this.held) / SEALS_NEEDED) * (this.flood?.sealed ? .4 : 1); }
  calmDown() { const g = this.ghost; g.mode = 'roam'; g.target = null; g.notice = 0; g.calm = 0; g.path = []; g.lonely = 0; }
  hunt(p) {
    if (this.ch === 5) this.hisWords('hunt', 1); const g = this.ghost; g.mode = 'hunt'; g.target = p.id; g.calm = g.lost = g.repath = 0;
    this.emit('hunt', { id: p.id, x: g.x, z: g.z }); this.speak('hunt', { wait: .7, over: true });
  }
  /** Rise somewhere at range [a,b] from p; in sight but behind them if `seen`. */
  manifest(p, a, b, seen) {
    const c = [];
    for (const [cx, cz] of walkCells) {
      const how = this.ch === 2 ? this.comesFrom(cx, cz) : null; if (this.ch === 2 && !how) continue;
      const q = centre(cx, cz), d = dist(q, p); q.how = this.ch === 3 && this.lifts(cx, cz) ? 'lift' : how;
      if (d < a || d > b || this.up().some(o => dist(o, q) < a)) continue;
      if (seen && (!lineOfSight(p.x, p.z, q.x, q.z) || this.facing(p, q) > .6)) continue;
      c.push(q);
    }
    if (!c.length) return false;
    const q = c[Math.floor(this.rand() * c.length)];
    Object.assign(this.ghost, { x: q.x, z: q.z, path: [] }); if (q.how) this.emit('emerge', { x: q.x, z: q.z, how: q.how });
    return true;
  }
  tickGhost(dt) {
    if (this.ch === 5) return this.tickIemon(dt); const g = this.ghost, up = this.up();
    if (!up.length) return;
    const out = up.filter(p => p.hide < 0), some = out.length ? out : up, anyone = some[Math.floor(this.rand() * some.length)];
    if (g.mode === 'rest') { if ((g.timer -= dt) < 0) g.timer = -1; return; } if (g.mode === 'come') return this.tickCome(dt); if (g.mode === 'bell') return this.tickBell(dt); if (g.mode === 'search') return this.tickSearch(dt, 2.4 + .7 * this.anger);
    if (g.mode === 'dormant' || g.mode === 'banished' || g.mode === 'feast') {
      if ((g.timer -= dt) > 0) return;
      const first = g.mode === 'dormant';
      this.manifest(anyone, 14, 30, false);
      this.calmDown(); g.lonely = 8;
      if (first) { this.emit('bell'); this.speak('first', { wait: 2.5, over: true }); } else if (this.players.size > up.length) this.speak('fallen');
      return;
    }
    // who has caught her attention?
    let best = null, bestN = 0;
    if (g.mode !== 'hunt') for (const p of out) {
      const d = dist(p, g), los = lineOfSight(g.x, g.z, p.x, p.z, this.gateOpen);
      const stare = los && p.gaze > .93, range = ((p.lantern ? 13 : 5.5) + this.anger * 3) * (this.snow?.blow > 0 ? .45 : 1);
      let n = 0;
      if (los && d < range) n = (p.lantern ? .42 : .16) * (1 + this.anger) * (p.moving ? 1.2 : .7);
      if (stare) n += .8;
      if (p.sprint && d < 10) n += .35;
      if (this.ch === 2 && !p.lantern && !p.moving && !stare) n = d < 1.7 ? n : 0; // dark, still and silent: she passes by
      if (n > bestN) { bestN = n; best = p; }
    }
    if (g.mode === 'stalk') {
      const w = this.players.get(g.target);
      if (!w || w.state !== 'up' || w.hide >= 0) return this.calmDown();
      g.yaw = Math.atan2(w.x - g.x, w.z - g.z);
      if (g.timer < 4 && this.quiet <= 0) this.speak('stalk');
      if (w.gaze > .93) g.notice += dt * .75;
      if (g.notice > 1 || dist(w, g) < 2.4) return this.hunt(w);
      if ((g.timer -= dt) < 0) { this.emit('vanish', { x: g.x, z: g.z }); g.mode = 'banished'; g.timer = 9 - 4 * this.anger; g.target = null; }
      return;
    }
    if (g.mode === 'roam') {
      g.notice = clamp(g.notice + (best ? bestN : -.25) * dt, 0, 1);
      if (g.notice >= 1) return this.hunt(best);
      g.lonely += dt;
      if ((g.mutter = (g.mutter ?? 6) - dt) < 0) { g.mutter = 11 + this.rand() * 11; const ear = up.find(p => dist(p, g) < 17); if (ear) this.speak(ear.lantern || this.rand() < .4 ? 'wander' : 'dark'); }
      if (g.lonely > (this.flood?.sealed ? 40 : 20) - 9 * this.anger && !best) { // she stops walking, and simply appears
        g.lonely = 0;
        if (out.length && this.manifest(anyone, 7, 17, true)) {
          g.mode = 'stalk'; g.timer = 9; g.target = anyone.id; g.notice = 0;
          this.emit('stalk', { id: anyone.id, x: g.x, z: g.z }); return this.speak('stalk', { wait: 1.1 });
        }
      }
      if (this.ch === 4) this.sniff(dt);
      if (!g.path.length) {
        let near = walkCells.filter(([cx, cz]) => { const d = dist(centre(cx, cz), anyone); return d > 2 && d < 16 - 7 * this.anger; });
        const [cx, cz] = near[Math.floor(this.rand() * near.length)] || walkCells[0], q = this.roundStop() || centre(cx, cz);
        g.path = findPath(g.x, g.z, q.x, q.z, { water: true, gateOpen: this.gateOpen }) || [];
      }
      return this.stride(dt, 1.35 + .7 * this.anger + (g.scent ? .55 : 0));
    }
    // hunt
    const p = this.players.get(g.target);
    if (!p || p.state !== 'up') return this.calmDown();
    const d = dist(p, g), los = lineOfSight(g.x, g.z, p.x, p.z, this.gateOpen);
    g.lost = los ? 0 : g.lost + dt;
    const hidden = !p.lantern && !p.sprint && p.gaze < .7; // eyes averted, flame out, no running
    g.calm = hidden ? g.calm + dt * (p.moving ? .7 : 1.2) : Math.max(0, g.calm - dt * 2);
    if (g.calm > 3 || g.lost > 9) { this.emit('lostTrail', { id: p.id }); this.speak('lost', { wait: .8, over: true }); this.calmDown(); g.path = this.away(p); return; }
    if ((g.repath -= dt) < 0) { g.repath = .35; g.path = findPath(g.x, g.z, p.x, p.z, { water: true, gateOpen: this.gateOpen }) || []; }
    if (this.quiet <= 0 && d < 16) this.speak('hunt');
    if (los && d < 2.6) g.path = [{ x: p.x, z: p.z }];
    this.stride(dt, hidden ? .85 : 2.85 + .85 * this.anger);
    if (dist(p, g) < .95) this.down(p, 'caught');
  }
  hideEnv() { return this.gateOpen; }
  pathEnv() { return { water: this.ch !== 5, gateOpen: this.gateOpen }; }
  startHunt(p) { this.hunt(p); }
  calmHer() { this.calmDown(); }
  giveUp(p) { this.emit('lostTrail', { id: p.id, hid: 1 }); this.speak('lost', { wait: .8, over: true }); this.calmDown(); this.ghost.path = this.away(p); }
  away(p) {
    let far = null, fd = 0;
    for (let i = 0; i < 12; i++) { const [cx, cz] = walkCells[Math.floor(this.rand() * walkCells.length)], q = centre(cx, cz), d = dist(q, p); if (d > fd) { fd = d; far = q; } }
    return findPath(this.ghost.x, this.ghost.z, far.x, far.z, { water: this.ch !== 5 }) || [];
  }
  stride(dt, speed) {
    const g = this.ghost; let left = speed * dt;
    while (left > 0 && g.path.length) {
      const n = g.path[0], dx = n.x - g.x, dz = n.z - g.z, d = Math.hypot(dx, dz);
      if (d > .01) g.yaw = Math.atan2(dx, dz);
      if (d <= left) { g.x = n.x; g.z = n.z; g.path.shift(); left -= d; }
      else { g.x += dx / d * left; g.z += dz / d * left; left = 0; }
    }
  }

  snapshot() {
    const g = this.ghost, hid = g.mode === 'dormant' || g.mode === 'banished' || (g.mode === 'rest' && g.timer < 0);
    return {
      ch: this.ch, ...this.taleState(), ...(this.ch === 2 ? this.floodState() : this.ch === 3 ? this.stageState() : this.ch === 5 ? this.boatState() : this.ch === 4 ? this.snowState() : null), t: r2(this.t), ph: this.phase, held: this.held, seals: this.seals, open: this.gateOpen,
      of: this.ofuda.map(o => o.i),
      g: hid ? null : { x: r2(g.x), z: r2(g.z), yaw: r2(g.yaw), m: g.mode === 'search' && g.here ? 'listen' : g.mode, tg: g.target },
      p: [...this.players.values()].map(p => ({
        id: p.id, n: p.name, s: p.slot, x: r2(p.x), z: r2(p.z), yaw: r2(p.yaw), pt: r2(p.pitch), l: p.lantern ? 1 : 0,
        sp: p.sprint ? 1 : 0, mv: p.moving ? 1 : 0, d: Math.round(p.dread), st: p.state, b: Math.ceil(p.bleed), ...this.hideState(p), rv: r2(p.revive), k: p.kill > 0 ? 1 : 0,
      })),
    };
  }
}
Object.assign(Sim.prototype, hiding, flood, theatre, mountain, lanterns); Object.defineProperty(Sim.prototype, 'HIDES', { get: () => HIDES });
tellTales(Sim.prototype);
