// Authoritative rules. The server runs one Sim per room; solo play runs one in the browser.
import { START, PHONE, TAXI, COINS_NEEDED, SPOTS, POLES, RAIL_Z0, RAIL_Z1, walkCells, centre, tileAt, canStand, resolve, lineOfSight, findPath, trainAt, HIDES, useChapter } from './map.js';

import { LINES } from './voice.js';
import { hiding, freshHide } from './hide.js';
import { tellTales } from './tale.js';
import { night, NIGHT } from './night.js';
import { both } from './say.js';
import { store, HERS, LETTER } from './store.js';
import { ward } from './ward.js';
import { home, PAPERS, MARK, GLASS } from './home.js';

export const RULES = {
  walk: 2.5, sprint: 4.3, radius: .32, reach: 1.75, graceSeconds: 24, reviveSeconds: 3.2, bleedSeconds: 20, killSeconds: 3.3, falls: 1, crawl: .75,
  answerSeconds: 8, soSoSeconds: [11, 8, 5], candyRange: 18, candySeconds: 13, candyCalm: 8, pomadeRange: 10, pomadeSeconds: 24, taxiSeconds: 75, markSeconds: 100,
};
export const PINGS = ['here', 'run', 'quiet'], ANSWERS = ['yes', 'no', 'soso', 'name'];
const TAU = Math.PI * 2, wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100;

export class Sim {
  constructor({ solo = false, seed = (Math.random() * 2 ** 32) >>> 0, chapter = 1, last = null, intro = 0 } = {}) {
    this.ch = chapter; useChapter(chapter);
    this.solo = solo; this.rng = seed; this.t = 0; this.phase = 'play'; this.players = new Map(); this.events = [];
    this.quiet = 0; this.last = {}; this.coins = 0; this.call = -1; this.taxi = false; this.items = []; this.env = { train: false, taxi: false, shut: 0, exit: false, lock: false }; if (chapter === 2) { this.night = this.freshNight(last); this.stockNight(last); } else if (chapter === 3) { this.store = this.freshStore(); this.stockStore(last); } else if (chapter === 5) { this.ward = this.freshWard(); this.env.lock = true; this.stockWard(last); } else if (chapter === 4) { this.home = this.freshHome(); this.stockHome(last); } else this.stock(last);
    this.laid = { it: this.items.filter(o => o.kind !== 'candy' && o.kind !== 'pomade').map(o => o.i), sw: this.items.filter(o => o.kind === 'candy' || o.kind === 'pomade').map(o => o.i), br: this.night?.site || [] }; // for the next match to avoid
    this.ghost = { x: 24, z: 20, yaw: 0, mode: 'dormant', timer: RULES.graceSeconds, target: null, path: [], repath: 0, lost: 0, ran: 0, lonely: 0, ask: null, bare: false };
    this.startTale(intro, seed, this.items.map(o => SPOTS[o.i]));
  }
  /** Every place in a fresh order, the ones used last time at the very end. */
  mixed(n, last = []) { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return [...a.filter(i => !last.includes(i)), ...a.filter(i => last.includes(i))]; }
  stock(last) {
    const left = this.mixed(SPOTS.length, [...(last?.it || []), ...(last?.sw || [])]).reverse();
    // coins are spread across both sides of the line; sweets and pomade fill what is left
    const north = left.filter(i => SPOTS[i].z < 32), south = left.filter(i => SPOTS[i].z >= 32), take = (l, kind) => { const i = l.pop() ?? (l === north ? south : north).pop(); if (i !== undefined) this.items.push({ i, kind }); };
    take(south, 'coin'); take(south, 'coin'); take(north, 'coin'); take(north, 'coin'); take(north, 'coin');
    for (const [l, k] of [[south, 'candy'], [north, 'candy'], [this.rand() < .5 ? south : north, 'pomade']]) take(l, k); // two sweets and one tin for everybody, all night
  }
  rand() { let t = this.rng = (this.rng + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }
  emit(type, data = {}) { this.events.push({ type, ...this.tell(type, data) }); this.tellLate(); }
  drain() { const e = this.events; this.events = []; return e; }

  addPlayer(id, name, slot) {
    useChapter(this.ch);
    this.players.set(id, { id, name, slot, x: this.ch === 2 && this.env.lock ? 22.4 + slot * .5 : START.x - 1.8 + slot * 1.2, z: this.ch === 2 && this.env.lock ? 31 : START.z, yaw: 0, pitch: 0, light: true, sprint: false, moving: false, hold: false, dread: 0, state: 'up', bleed: 0, revive: 0, lastIn: this.t, candy: 0, pomade: 0, chant: 0, chantT: 0, soso: 0, cool: 0, marked: 0, gaze: 0, ...freshHide() });
  }
  removePlayer(id) { useChapter(this.ch); this.players.delete(id); if (this.ghost.target === id) this.wander(); }
  up() { return [...this.players.values()].filter(p => p.state === 'up'); }
  asking(p) { return this.ghost.mode === 'ask' && this.ghost.target === p.id; }

  input(id, m) {
    useChapter(this.ch);
    const p = this.players.get(id); if (!p || ![m.x, m.z, m.yaw, m.pitch].every(Number.isFinite)) return;
    p.yaw = wrap(m.yaw); p.pitch = clamp(m.pitch, -1.5, 1.5); p.hold = !!m.hold; p.breath = !!m.breath; if (p.state !== 'up') return this.crawl(p, m, this.env);
    if (this.intro > 0) { p.lastIn = this.t; return; }
    if (p.hide >= 0) { p.lastIn = this.t; return; }
    if (p.light !== !!m.light) { p.light = !!m.light; this.emit('light', { id, on: p.light, x: p.x, z: p.z }); }
    p.sprint = !!m.sprint && !!m.moving; p.moving = !!m.moving;
    const limit = (this.asking(p) ? .2 : RULES.sprint * 1.25 * Math.min(1, this.t - p.lastIn)) + .45, [rx, rz] = resolve(m.x, m.z, RULES.radius - .04, this.env);
    if (Math.hypot(rx - p.x, rz - p.z) > limit || !canStand(tileAt(rx, rz), this.env)) this.emit('correct', { id, x: p.x, z: p.z }); else { p.x = rx; p.z = rz; }
    p.lastIn = this.t;
  }

  act(id, type, arg) {
    useChapter(this.ch);
    const p = this.players.get(id); if (!p || this.phase !== 'play') return; if (type === 'skip') return this.skip(id); if (this.intro > 0) return;
    if (type === 'ping') { if (PINGS.includes(arg) && p.state !== 'taken') this.emit('ping', { id, kind: arg, x: p.x, z: p.z }); return; }
    if (p.state !== 'up') return;
    if (type === 'answer') { if (this.asking(p) && ANSWERS.includes(arg)) this.answer(p, arg); }
    else if (type === 'candy') this.throwCandy(p); else if (type === 'pomade') this.sayPomade(p); else if (type === 'use') this.use(p);
  }
  use(p) {
    if (this.asking(p)) return; if (p.hide < 0 && this.takeRelic(p)) return;
    if (this.asking(p)) return; if (p.hide >= 0) return this.leaveHide(p);
    const i = this.items.findIndex(o => dist(SPOTS[o.i], p) < RULES.reach);
    if (i >= 0) { const o = this.items.splice(i, 1)[0], s = SPOTS[o.i]; if (o.kind === 'slip') this.coins++; else if (o.kind === 'coin' || o.kind === 'key' || HERS.includes(o.kind) || PAPERS.includes(o.kind)) { this.coins++; (this.store || this.home)?.got.push(o.kind); } else p[o.kind]++; if (this.ghost.mode === 'dormant') this.ghost.timer = Math.min(this.ghost.timer, 7); this.emit('pickup', { id: p.id, kind: o.kind, x: s.x, z: s.z, coins: this.coins }); return; }
    if (this.ch === 5) { this.useWard(p) || this.tryHide(p); return; } if (this.ch === 2) { this.useNight(p) || this.tryHide(p); return; } if (this.ch === 4) { this.useHome(p) || this.tryHide(p); return; } if (this.ch === 3) { this.useStore(p) || this.tryHide(p); return; }
    if (dist(PHONE, p) < 2.1 && this.call < 0) {
      if (this.coins < COINS_NEEDED) return this.emit('tell', { id: p.id, msg: `The line is dead without ${COINS_NEEDED - this.coins} more ten-yen coins.` });
      this.call = RULES.taxiSeconds; this.emit('call', { id: p.id });
    } else this.tryHide(p);
  }
  ghostNear(p, r) { const m = this.ghost.mode; return m !== 'dormant' && m !== 'banished' && m !== 'glass' && m !== 'rest' && dist(this.ghost, p) < r; }
  throwCandy(p) {
    const g = this.ghost, no = (en, ja) => this.emit('tell', { id: p.id, msg: both(en, ja) }); if (p.hide >= 0) return; if (p.candy < 1) return no('You have no candy left.', '飴はもうない。');
    if (g.mode === 'candy') return no('She is already picking candy up. Go.', '彼女は飴を拾っている。今のうちに。'); if (['trapped', 'feast'].includes(g.mode) || !this.ghostNear(p, RULES.candyRange)) return no('She is not near enough. Keep the candy until she is.', 'まだ遠い。彼女が近づくまで、飴はとっておこう。');
    const d = dist(p, g), sees = lineOfSight(p.x, p.z, g.x, g.z, this.env), way = sees ? null : findPath(g.x, g.z, p.x, p.z, this.env); let q; // round a corner she hears it land, and comes a few steps to look
    if (way) q = way[Math.min(1, Math.max(0, way.length - 3))]; else { const k = d > 3 ? .45 : -1.1 / Math.max(d, .4); q = { x: g.x + (p.x - g.x) * k * .5, z: g.z + (p.z - g.z) * k }; } // it lands short of her, or behind her if she is on top of you
    if (!q || !canStand(tileAt(q.x, q.z), this.env)) q = { x: g.x, z: g.z };
    p.candy--; const s = this.ch === 2 ? NIGHT.candy : RULES.candySeconds; this.release(); Object.assign(g, { mode: 'candy', timer: s, path: [q], bare: false, lost: 0, ran: 0 });
    for (const o of this.players.values()) { o.cool = Math.max(o.cool, s + RULES.candyCalm); if (dist(o, g) < 20) o.dread = Math.max(0, o.dread - 25); } // and when she has eaten she is in no hurry to ask again
    this.emit('candy', { id: p.id, x: q.x, z: q.z, fx: p.x, fz: p.z }); this.speak('candy', { wait: .8, over: true });
  }
  sayPomade(p) { // the word has to be said three times
    if (p.pomade < 1) return this.emit('tell', { id: p.id, msg: 'You have no pomade. The word alone will not do.' });
    if (!this.ghostNear(p, RULES.pomadeRange)) return this.emit('tell', { id: p.id, msg: 'She cannot smell it from there.' });
    p.chant = p.chantT > 0 ? p.chant + 1 : 1; p.chantT = 2.6; this.emit('chant', { id: p.id, n: p.chant, x: p.x, z: p.z });
    if (p.chant >= 3) { p.chant = 0; p.pomade--; p.marked = 0; this.banish(RULES.pomadeSeconds); this.emit('pomade', { id: p.id, x: p.x, z: p.z }); this.speak('pomade', { over: true }); }
  }

  // ---- "Am I pretty?" ----
  startAsk(p) {
    const g = this.ghost; g.mode = 'ask'; g.target = p.id; g.path = []; g.yaw = Math.atan2(p.x - g.x, p.z - g.z); p.moving = p.sprint = false;
    this.question(p, 1);
  }
  question(p, stage) { const s = RULES.answerSeconds - (stage - 1) * 1.5 - this.anger * 1.5 - (p.dread > 70 ? 1.2 : 0); const said = this.speak(stage === 1 ? 'ask1' : 'ask2', { id: p.id, wait: stage === 1 ? .35 : .9, over: true }); this.ghost.ask = { id: p.id, stage, left: s + said * .7, of: s + said * .7 }; this.ghost.bare = stage === 2; this.emit('ask', { id: p.id, stage, x: this.ghost.x, z: this.ghost.z }); }
  answer(p, a) {
    const g = this.ghost, { stage } = g.ask; if (a === 'name' && !this.home?.called) return; this.emit('answer', { id: p.id, a, stage });
    if (a === 'name') return this.sayName(p);
    if (a === 'soso') {
      let wait = RULES.soSoSeconds[p.soso++]; if (this.ch === 2 && wait) wait = NIGHT.soso + (stage - 1) * 2; g.ask = null; p.cool = (wait || 0) + 14;
      if (!wait) { this.emit('heard', { id: p.id }); this.speak('heard', { over: true }); return this.hunt(p); }
      this.speak('soso', { wait: .3, over: true }); g.mode = 'confused'; g.timer = wait - (stage - 1) * 2; return this.emit('confused', { id: p.id, s: g.timer });
    }
    if (a === 'yes' && stage === 1) return this.question(p, 2);
    if (a === 'yes' && this.ch !== 2) { // she is pleased. she will see you home.
      g.ask = null; p.marked = RULES.markSeconds; p.cool = 20; p.dread = clamp(p.dread + 15, 0, 95); this.emit('marked', { id: p.id }); this.speak('yes', { over: true }); g.mode = 'banished'; g.timer = 9; g.target = null; return;
    }
    this.speak('no', { over: true }); if (stage === 1 && this.ch !== 2) return this.hunt(p); // in the clinic there is no running from the wrong answer
    g.ask = null; this.down(p, 'answer');
  }
  release() { this.ghost.ask = null; this.ghost.target = null; }
  banish(s) { const g = this.ghost; this.emit('vanish', { x: g.x, z: g.z }); this.release(); g.mode = 'banished'; g.timer = s; g.path = []; g.bare = false; }
  down(p, why) {
    if (p.state !== 'up') return; const g = this.ghost; if (p.hide >= 0) this.leaveHide(p, 'fled');
    if (this.solo && (p.pomade > 0 || p.candy > 0)) { // alone, whatever is in your pocket buys one more breath
      const k = p.pomade > 0 ? 'pomade' : 'candy'; p[k]--; p.dread = 50; p.cool = 12; this.emit('selfward', { id: p.id, k, x: p.x, z: p.z }); this.speak(k === 'candy' ? 'candy' : 'pomade', { wait: .5, over: true }); return this.banish(12);
    }
    if (this.seize(p, why)) { why === 'caught' ? this.speak('ask1', { id: p.id, wait: .08, over: true }) : this.speak('caught', { id: p.id, wait: .35, over: true }); this.release(); g.mode = 'feast'; g.timer = 4.5; g.path = []; g.bare = true; }
  }

  /** She has p. The first time it is a curse the others can lift; the second time, or with nobody left standing, it is the end. Every screen plays its own side of the same scene from this one event. */
  seize(p, why) {
    const g = this.ghost; p.state = 'down'; p.kill = RULES.killSeconds; p.falls = (p.falls || 0) + 1; p.final = this.solo || p.falls > RULES.falls || !this.up().length; p.why = why;
    p.bleed = RULES.bleedSeconds; p.revive = 0; p.moving = p.sprint = false;
    const from = { x: g.x, z: g.z }, busy = why === 'dread' && g.target && g.target !== p.id, d = dist(g, p); // fear alone does not pull her off someone else
    if (!busy) { const a = d > .2 && d < 5 ? Math.atan2(g.x - p.x, g.z - p.z) : p.yaw + Math.PI, x = p.x + Math.sin(a) * .8, z = p.z + Math.cos(a) * .8; if (canStand(tileAt(x, z), this.env)) { g.x = x; g.z = z; } else { g.x = p.x; g.z = p.z; } g.yaw = Math.atan2(p.x - g.x, p.z - g.z); if (g.x === p.x && g.z === p.z) g.yaw = a + Math.PI; }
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
    if (this.ch === 5) return 0;
    if (this.quiet > 0 && !over) return 0; const all = LINES.map((l, i) => i).filter(i => LINES[i][0] === kind), pick = all.length > 1 ? all.filter(i => i !== this.last[kind]) : all, i = pick[Math.floor(this.rand() * pick.length)];
    this.last[kind] = i; this.quiet = LINES[i][3] + wait + 3; this.emit('voice', { i, kind, id, wait, x: this.ghost.x, z: this.ghost.z }); return LINES[i][3] + wait;
  }

  tick(dt) {
    if (this.phase !== 'play') return; useChapter(this.ch); if (this.opening(dt)) return; this.t += dt; this.quiet = Math.max(0, this.quiet - dt); if (this.ch === 2) this.tickNight(dt); if (this.ch === 3) this.tickStore(dt); if (this.ch === 4) this.tickHome(dt); if (this.ch === 5) this.tickWard(dt); const tr = trainAt(this.t);
    if (tr.pass && !this.env.train) for (const o of [...this.players.values(), this.ghost]) if (tileAt(o.x, o.z) === '=') { o.z = o.z < 32 ? RAIL_Z0 - .5 : RAIL_Z1 + .5; if (o.id) { this.emit('correct', { id: o.id, x: o.x, z: o.z }); this.emit('gust', { id: o.id }); } }
    this.env.train = tr.pass;
    if (this.call > 0 && (this.call -= dt) <= 0) { this.call = 0; this.taxi = this.env.taxi = true; this.emit('taxi'); this.speak('taxi', { wait: 4 }); for (const p of this.players.values()) { const [x, z] = resolve(p.x, p.z, RULES.radius, this.env); if (x !== p.x || z !== p.z) { p.x = x; p.z = z; this.emit('correct', { id: p.id, x, z }); } } }
    for (const p of this.players.values()) this.tickPlayer(p, dt); this.tickGhost(dt);
    const alive = [...this.players.values()].filter(p => p.state !== 'taken'), up = alive.filter(p => p.state === 'up');
    if (this.players.size && !up.length) { if (alive.some(p => p.kill > 0)) return; // let the scene finish
      this.phase = 'lost'; this.emit('lost'); }
    else if (this.ch > 1) { if (this.env.exit && up.length && alive.every(p => p.state === 'up' && p.z < 5.6 && !this.asking(p)) && !(this.ward && (this.ward.z > 7.4 || !this.ward.by))) { this.phase = 'won'; this.emit('won', { saved: up.length, of: this.players.size }); } }
    else if (this.taxi && up.length && alive.every(p => p.state === 'up' && dist(p, TAXI) < 4 && !this.asking(p))) { this.phase = 'won'; this.emit('won', { saved: up.length, of: this.players.size }); }
  }
  tickPlayer(p, dt) {
    p.cool = Math.max(0, p.cool - dt); p.chantT = Math.max(0, p.chantT - dt); if (p.marked > 0 && (p.marked -= dt) <= 0) { p.marked = 0; this.emit('unmarked', { id: p.id }); }
    if (p.state === 'taken') return;
    if (p.state === 'down') {
      if (this.inHerHands(p, dt)) return;
      const h = this.up().find(q => q.hold && q.hide < 0 && dist(p, q) < RULES.reach + .2 && !this.asking(q));
      if (h) { p.revive += dt / RULES.reviveSeconds; if (p.revive >= 1) { p.state = 'up'; p.dread = 45; p.cool = 10; p.revive = 0; this.emit('revive', { id: p.id, by: h.id, x: p.x, z: p.z }); } }
      else { p.revive = Math.max(0, p.revive - dt * .5); if ((p.bleed -= dt) <= 0) { p.state = 'taken'; this.emit('taken', { id: p.id, why: 'bled' }); } }
      return;
    }
    this.breathe(p, dt); if (p.hide >= 0) return this.tickHidden(p, dt);
    const g = this.ghost, d = dist(p, g), sees = this.ghostNear(p, 18) && lineOfSight(p.x, p.z, g.x, g.z, this.env); p.gaze = sees ? this.facing(p, g) : 0;
    let rate = p.light ? -3 : .6; if (this.up().some(q => q !== p && dist(p, q) < 5)) rate -= 1.4; if (sees && d < 8 && g.mode !== 'candy') rate = Math.max(rate, 0) + 2.2; if (sees && g.bare && p.gaze > .9) rate = 8 + 9 * (1 - d / 18); if (this.asking(p)) rate = g.bare ? 5 : 2.5;
    p.dread = clamp(p.dread + rate * dt, 0, 100); if (p.dread >= 100) this.down(p, 'dread');
  }
  facing(p, o) { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1; return (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d; }

  // ---- her ----
  get anger() { if (this.ch === 5) return Math.min(1, this.coins / 3 * .45 + (this.ward.open ? .15 : 0) + (this.ward.free ? .25 : 0)); return this.ch === 4 ? this.home.called ? .6 : (this.coins + this.home.put.length) / 8 * .85 : this.ch === 3 ? this.env.exit ? 1 : (this.coins + this.store.put.length) / 8 * .85 : this.ch === 2 ? this.env.exit ? 1 : (this.coins + this.lit) / 6 * .85 : this.call >= 0 ? 1 : Math.min(1, this.coins / COINS_NEEDED * .85); }
  wander() { const g = this.ghost; g.mode = 'wander'; this.release(); g.path = []; g.lonely = 0; g.lost = g.ran = 0; g.bare = false; }
  hunt(p) { const g = this.ghost; g.mode = 'hunt'; g.ask = null; g.target = p.id; g.lost = g.repath = 0; g.bare = this.ch !== 5; this.emit('hunt', { id: p.id, x: g.x, z: g.z }); }
  place(list, p, a, b, seen) { const c = list.filter(q => { const d = dist(q, p); return d > a && d < b && !this.up().some(o => dist(o, q) < a) && (seen === undefined || lineOfSight(p.x, p.z, q.x, q.z, this.env) === seen); }); if (!c.length) return false; const q = c[Math.floor(this.rand() * c.length)]; this.ghost.x = q.x; this.ghost.z = q.z; this.ghost.path = []; return true; }
  tickGhost(dt) {
    if (this.ch === 5) return this.tickSaeki(dt);
    const g = this.ghost, up = this.up(), out = up.filter(p => p.hide < 0), some = out.length ? out : up; if (!up.length) return; if ((g.mutter = (g.mutter ?? 8) - dt) < 0) { g.mutter = 13 + this.rand() * 12; if (g.mode === 'wander' && up.some(p => dist(p, g) < 18)) this.speak('wander'); } const any = out.find(p => p.marked && p.cool <= 0) || some[Math.floor(this.rand() * some.length)], t = this.players.get(g.target);
    const cells = () => { const c = walkCells.map(([a, b]) => centre(a, b)); return this.env.lock ? c.filter(q => q.z < 32) : c; };
    switch (g.mode) {
      case 'search': return this.tickSearch(dt, 2.5 + .6 * this.anger);
      case 'glass': return this.tickGlass(dt, up);
      case 'rest': if ((g.timer -= dt) < 0) Object.assign(g, { mode: 'dormant', timer: 1e9 }); return;
      case 'dormant': case 'banished': case 'feast': if ((g.timer -= dt) > 0) return; if (this.ch === 4) { const first = g.mode === 'dormant'; if (first) this.emit('first'); if (first && !this.home.open.size) this.home.next = Math.min(this.home.next, 2); return this.intoGlass(first ? 1 : 4); } { const first = g.mode === 'dormant'; this.place(cells(), any, 13, 30, false); this.wander(); g.lonely = first ? 14 : 6; if (first) { this.emit('first'); this.speak('first', { wait: 2 }); } else if (any.marked > 0) this.speak('marked', { wait: 1 }); } return;
      case 'pose': return this.tickPose(dt, up);
      case 'trapped': if ((g.timer -= dt) < 0) this.wander(); return;
      case 'confused': if ((g.timer -= dt) < 0) this.wander(); return;
      case 'candy': this.stride(dt, 3); if ((g.timer -= dt) < 0) { this.emit('ate', { x: g.x, z: g.z }); this.wander(); if (any) { const c = cells().map(c => [dist(c, any), c]).filter(([d]) => d > 14); if (c.length) g.path = findPath(g.x, g.z, ...Object.values(c[Math.floor(this.rand() * c.length)][1]), this.env) || []; } } return;
      case 'ask': if (!t || t.state !== 'up') return this.wander(); if ((g.ask.left -= dt) <= 0) { this.emit('silence', { id: t.id }); this.speak('silence', { over: true }); this.hunt(t); } return;
      case 'wait': { // under a street lamp, facing you
        g.yaw = Math.atan2(any.x - g.x, any.z - g.z); const c = this.notice(up, 8.5); if (c) return this.approach(c); if ((g.timer -= dt) < 0) this.wander(); return;
      }
      case 'wander': {
        const c = this.notice(up, 11 + 3 * this.anger); if (c) return this.approach(c); g.lonely += dt;
        if (this.home) { if (this.home.called) { const n = this.nearestUp(); if (n && g.lonely > 2.5) { n.cool = 0; return this.approach(n); } } else if (g.lonely > GLASS.stay && g.haste === undefined && !(g.goin > 0) && this.goIn()) { if (g.mode === 'glass') return; g.goin = .5; } g.goin = Math.max(0, (g.goin || 0) - dt); }
        else if (g.lonely > 21 - 9 * this.anger) { g.lonely = 0; const lamps = POLES.filter(p => p.lit && !(this.env.lock && p.z > 32)).map(p => ({ x: p.x - p.dx * .75, z: p.z - p.dz * .75 })); if (this.place(lamps, any, 9, 21, true) || this.place(cells(), any, 9, 18, false)) { g.mode = 'wait'; g.timer = 13; this.emit('stand', { x: g.x, z: g.z }); return this.speak('stand', { wait: 1.6 }); } }
        if (!g.path.length) { let q; if (any.marked && any.cool <= 0) q = any; else { const near = cells().filter(c => { const d = dist(c, any); return d > 2 && d < 17 - 7 * this.anger; }); q = this.roundStop() || near[Math.floor(this.rand() * near.length)] || any; } g.path = findPath(g.x, g.z, q.x, q.z, this.env)?.slice(0, any.marked ? 4 : 99) || []; }
        return this.stride(dt, any.marked ? 2 : g.haste > 0 ? 2.5 : 1.35 + .5 * this.anger);
      }
      case 'approach': { // she walks. so should you.
        if (!t || t.state !== 'up') return this.wander(); const d = dist(t, g), los = lineOfSight(g.x, g.z, t.x, t.z, this.env);
        g.lost = los ? 0 : g.lost + dt; g.ran = t.sprint && los && d < 12 ? g.ran + dt : Math.max(0, g.ran - dt * .5);
        if (g.ran > .8) { this.emit('ran', { id: t.id }); this.speak('ran', { over: true }); return this.hunt(t); } if (g.lost > (t.light ? 5.5 : 3)) { this.emit('lostTrail', { id: t.id }); this.speak('lost'); t.cool = Math.max(t.cool, 5); return this.wander(); }
        if (d < 1.75 && los) return this.startAsk(t); this.chase(t, los, dt); return this.stride(dt, 2.35 + .35 * this.anger);
      }
      case 'hunt': {
        if (!t || t.state !== 'up') return this.wander(); const los = lineOfSight(g.x, g.z, t.x, t.z, this.env); g.lost = los ? 0 : g.lost + dt;
        if (g.lost > (t.light ? 7 : 4.5)) { this.emit('lostTrail', { id: t.id }); this.speak('lost'); t.cool = 9; return this.wander(); }
        if (this.quiet <= 0) this.speak('hunt');
        this.chase(t, los, dt); this.stride(dt, 3.25 + .75 * this.anger); if (dist(t, g) < .95) this.down(t, 'caught');
      }
    }
  }
  hideEnv() { return this.env; }
  pathEnv() { return this.env; }
  startHunt(p) { this.hunt(p); }
  calmHer() { this.wander(); }
  giveUp(p) { this.emit('lostTrail', { id: p.id, hid: 1 }); this.speak('lost', { wait: .5 }); p.cool = Math.max(p.cool, 8); this.wander(); }
  notice(up, range) { if (this.night?.dark > 0 || this.store?.dark > 0) range *= .45; let best = null, bd = 99; for (const p of up) { if (p.hide >= 0) continue; const d = dist(p, this.ghost), r = p.light ? range : range * .55; if (p.cool <= 0 && d < r && d < bd && lineOfSight(this.ghost.x, this.ghost.z, p.x, p.z, this.env)) { best = p; bd = d; } } return best; }
  approach(p) { const g = this.ghost; g.mode = 'approach'; g.target = p.id; g.lost = g.ran = g.repath = 0; this.emit('approach', { id: p.id, x: g.x, z: g.z }); this.speak('approach', { wait: .4 }); }
  chase(t, los, dt) { const g = this.ghost; if ((g.repath -= dt) < 0) { g.repath = .35; g.path = findPath(g.x, g.z, t.x, t.z, this.env) || []; } if (los && dist(t, g) < 2.8) g.path = [{ x: t.x, z: t.z }]; }
  stride(dt, speed) { const g = this.ghost; let left = speed * dt; while (left > 0 && g.path.length) { const n = g.path[0]; if (this.env.train && tileAt(n.x, n.z) === '=') return; const dx = n.x - g.x, dz = n.z - g.z, d = Math.hypot(dx, dz); if (d > .01) g.yaw = Math.atan2(dx, dz); if (d <= left) { g.x = n.x; g.z = n.z; g.path.shift(); left -= d; } else { g.x += dx / d * left; g.z += dz / d * left; left = 0; } } }

  snapshot() {
    const g = this.ghost, hid = g.mode === 'dormant' || g.mode === 'banished' || (g.mode === 'glass' && this.home.in < 0);
    return {
      ...this.taleState(), ch: this.ch, ...(this.ch === 2 ? this.nightState() : this.ch === 5 ? this.wardState() : this.ch === 4 ? this.homeState() : this.ch === 3 ? this.storeState() : null), t: r2(this.t), ph: this.phase, coins: this.coins, call: Math.ceil(this.call), taxi: this.taxi, it: this.items.map(o => [o.i, { coin: 'c', candy: 'a', pomade: 'p', key: 'k', slip: 's', ...LETTER, ...MARK }[o.kind]]),
      g: hid ? null : { x: r2(g.x), z: r2(g.z), yaw: r2(g.yaw), m: g.mode === 'search' && g.here ? 'listen' : g.mode, tg: g.target, bare: g.bare ? 1 : 0 }, q: g.ask && { id: g.ask.id, st: g.ask.stage, l: r2(g.ask.left), of: r2(g.ask.of) },
      p: [...this.players.values()].map(p => ({ id: p.id, n: p.name, s: p.slot, x: r2(p.x), z: r2(p.z), yaw: r2(p.yaw), pt: r2(p.pitch), l: p.light ? 1 : 0, sp: p.sprint ? 1 : 0, mv: p.moving ? 1 : 0, d: Math.round(p.dread), st: p.state, b: Math.ceil(p.bleed), ...this.hideState(p), rv: r2(p.revive), k: p.kill > 0 ? 1 : 0, c: p.candy, pm: p.pomade, mk: p.marked > 0 ? 1 : 0, ...(this.ch === 2 ? { no: r2(p.noise || 0) } : null) })),
    };
  }
}
Object.assign(Sim.prototype, hiding, store, home, ward); Object.defineProperties(Sim.prototype, Object.getOwnPropertyDescriptors(night)); Object.defineProperty(Sim.prototype, 'HIDES', { get: () => HIDES });
tellTales(Sim.prototype);
