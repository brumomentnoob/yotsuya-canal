// Authoritative rules. The server runs one Sim per room; solo play runs one in the browser.
import { START, SHRINE, STONE, EXIT, TEMPLES, MOUTHS, mouthAt, SPOTS, WIRES, HIDES, walkCells, rounds, roofed, whereIs, centre, tileAt, canStand, isRoom, resolve, lineOfSight, findPath } from './map.js';
import { hiding, freshHide } from './hide.js';
import { tellTales } from './tale.js';
import { PARTS } from './story.js';

export const RULES = {
  walk: 2.5, sprint: 4.3, crouch: 1.35, radius: .32, reach: 1.8, crawl: .75, graceSeconds: 26, reviveSeconds: 3.2, bleedSeconds: 20, killSeconds: 3.3, falls: 1,
  parts: 4, warn: 2.1, back: 5.6, slack: .6, stand: 2.5, pace: .3, grace: 5.5, look: .55, view: .56, glowSeconds: 22, flares: 1, stoneRest: 7, throwMax: 12, flareSeconds: 13, flarePull: 15, windup: 1, lunge: .4, lungeSpeed: 7.4, stuck: 2.6, blade: 1.05,
};
export const PINGS = ['here', 'run', 'quiet'], KINDS = ['part', 'part', 'part', 'part', '', 'flare'];
const TAU = Math.PI * 2, wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100;
const HALLS = ['Awakening', 'Discipline', 'Enlightenment', 'Nirvana'];
const AWAY = new Set(['dormant', 'banished', 'feast']);

export class Sim {
  constructor({ solo = false, seed = (Math.random() * 2 ** 32) >>> 0, last = null, intro = 0 } = {}) {
    this.solo = solo; this.rng = seed; this.t = 0; this.phase = 'play'; this.players = new Map(); this.events = [];
    this.fitted = [0, 0, 0, 0]; this.drops = []; this.did = 0; this.crank = -1; this.quiet = { t: 32, on: 0, w: 0 }; this.stone = { t: 26, glow: 0, n: 0 }; this.turns = [1, 2, 3, 0]; this.open = false; this.flares = []; this.fid = 0; this.loops = 0; this.piles = WIRES.map(() => 0); this.stats = { entered: 0 };
    this.items = []; this.stock(last?.it || []); this.laid = { it: this.items.map(o => o.i) }; // for the next match to avoid
    this.ghost = { x: 28, z: 9, yaw: 0, mode: 'dormant', timer: RULES.graceSeconds, target: null, path: [], repath: 0, notice: 0, lost: 0, lonely: 0, seen: null, dx: 0, dz: 1 };
    this.startTale(intro, seed, this.items.map(o => SPOTS[o.i]));
  }
  rand() { let t = this.rng = (this.rng + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }
  emit(type, data = {}) { this.events.push({ type, ...this.tell(type, data) }); this.tellLate(); }
  drain() { const e = this.events; this.events = []; return e; }
  /** What the four foxes held, two spare flares: never where they lay in the match before. */
  stock(last) {
    for (const [set, n] of [[0, 1], [1, 1], [2, 1], [3, 1], [5, 2]]) {
      const all = SPOTS.map((s, i) => i).filter(i => SPOTS[i].set === set && !this.items.some(o => dist(SPOTS[o.i], SPOTS[i]) < 1)), fresh = all.filter(i => !last.includes(i)), pool = fresh.length >= n ? fresh : all;
      for (let k = 0; k < n; k++) this.items.push({ i: pool.splice(Math.floor(this.rand() * pool.length), 1)[0], kind: KINDS[set] });
    }
  }

  get pages() { return this.fitted.reduce((a, b) => a + b, 0); }

  // ---- players ----
  addPlayer(id, name, slot) {
    this.stats.entered++; this.players.set(id, { id, name, slot, x: START.x + .2 + (slot % 2 ? .6 : -.6), z: START.z + (slot > 1 ? 1.1 : 0), yaw: 0, pitch: 0, lantern: true, sprint: false, moving: false, crouch: false, hold: false, dread: 0, state: 'up', bleed: 0, revive: 0, lastIn: 0, flares: RULES.flares, carry: -1, stone: 0, sound: 0, gaze: 0, stray: 0, idle: 0, gone: 0, look: 0, ...freshHide() });
    this.players.get(id).lastIn = this.t;
  }
  removePlayer(id) { const p = this.players.get(id); if (p) this.letGo(p); this.players.delete(id); if (this.ghost.target === id) this.patrol(); }
  up() { return [...this.players.values()].filter(p => p.state === 'up'); }

  /** Clients predict their own movement; the sim only accepts steps a body could have made. */
  input(id, m) {
    const p = this.players.get(id); if (!p || ![m.x, m.z, m.yaw, m.pitch].every(Number.isFinite)) return;
    p.yaw = wrap(m.yaw); p.pitch = clamp(m.pitch, -1.5, 1.5); p.hold = !!m.hold; p.breath = !!m.breath; if (p.state !== 'up') return this.crawl(p, m);
    if (this.intro > 0) { p.lastIn = this.t; return; }
    if (p.hide >= 0) { p.lastIn = this.t; return; } if (p.lantern !== !!m.lantern) { p.lantern = !!m.lantern; this.emit('lantern', { id, on: p.lantern, x: p.x, z: p.z }); }
    p.crouch = !!m.crouch; p.sprint = !!m.sprint && !!m.moving && !p.crouch; p.moving = !!m.moving;
    const limit = RULES.sprint * 1.25 * Math.min(1, this.t - p.lastIn) + .45, [rx, rz] = resolve(m.x, m.z, RULES.radius - .04);
    if (Math.hypot(rx - p.x, rz - p.z) > limit || !canStand(tileAt(rx, rz))) this.emit('correct', { id, x: p.x, z: p.z }); else { if (this.quiet.on === 2) this.tread(p, rx - p.x, rz - p.z); p.x = rx; p.z = rz; } p.lastIn = this.t;
  }
  /** While the dead go by: how far this step went the way you are facing, and how far the other way. */
  tread(p, dx, dz) { const f = -Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz; if (f > 0) p.stray += f; else { p.gone -= f; if (p.gone > RULES.pace) { p.gone = 0; p.idle = 0; } } }
  act(id, type, arg) {
    const p = this.players.get(id); if (!p || this.phase !== 'play') return; if (type === 'skip') return this.skip(id); if (this.intro > 0) return;
    if (type === 'ping') { if (PINGS.includes(arg) && p.state !== 'taken') { this.emit('ping', { id, kind: arg, x: p.x, z: p.z }); if (arg !== 'quiet') this.noise(p, arg === 'run' ? 13 : 8); } return; }
    if (p.state !== 'up') return; if (type === 'flare') return this.throwFlare(p); if (type === 'stone') return this.throwStone(p); if (type !== 'use') return; if (p.hide >= 0) return this.leaveHide(p); this.use(p);
  }
  use(p) {
    if (p.hide < 0 && this.takeRelic(p)) return;
    const atFeet = p.carry < 0 && this.drops.some(o => dist(o, p) < RULES.reach); // dropped beside the altar: pick it up before anything else
    const hall = TEMPLES.find(t => dist(t, p) < t.reach); if (hall && !atFeet && (p.carry >= 0 || !this.items.some(o => dist(SPOTS[o.i], p) < RULES.reach))) return this.atHall(p, hall);
    if (dist(SHRINE, p) < SHRINE.reach && !atFeet && (p.carry >= 0 || !this.items.some(o => dist(SPOTS[o.i], p) < RULES.reach))) return this.atShrine(p);
    if (dist(STONE, p) < 1.9) return this.ask(p);
    let i = -1, bd = RULES.reach; this.items.forEach((o, k) => { const d = dist(SPOTS[o.i], p); if (d < bd) { bd = d; i = k; } });
    let j = -1; this.drops.forEach((o, k) => { const d = dist(o, p); if (d < bd) { bd = d; j = k; } });
    if (i >= 0 || j >= 0) {
      const o = j >= 0 ? this.drops[j] : this.items[i], s = j >= 0 ? o : SPOTS[o.i], k = j >= 0 ? o.k : s.set, part = k < 4; if (part && p.carry >= 0) return this.emit('tell', { id: p.id, msg: 'Your hands are full. Take this slip to its hall first.' });
      j >= 0 ? this.drops.splice(j, 1) : this.items.splice(i, 1); if (part) { p.carry = k; if (j < 0) this.did++; } else p.flares++;
      this.emit('pickup', { id: p.id, kind: part ? 'part' : 'flare', k, first: j < 0 ? 1 : 0, x: s.x, z: s.z }); this.noise(p, 6); if (this.ghost.mode === 'dormant') this.ghost.timer = Math.min(this.ghost.timer, 6); return;
    }
    if (this.open && this.HIDES.some(h => dist(h, p) < 1.6)) return this.emit('tell', { id: p.id, msg: 'Do not hide from her. She only wants to be taken home.' });
    if (!this.tryHide(p) && p.carry >= 0) { const q = this.landing(p, .9); this.letGo(p, q); this.noise(p, 5); } // both hands free, and you can run
  }
  /** Whatever you were carrying stays where you fell. */
  letGo(p, q = p) { if (p.carry < 0) return; this.drops.push({ k: p.carry, x: r2(q.x), z: r2(q.z) }); this.emit('drop', { id: p.id, k: p.carry, x: r2(q.x), z: r2(q.z) }); p.carry = -1; }
  /** A slip belongs to one hall. Lay it down there, and the stone Kannon turns round to look at you. */
  atHall(p, t) {
    if (p.carry < 0) return this.emit('tell', { id: p.id, msg: this.fitted[t.k] ? 'Kannon is looking out of the door again.' : 'She has turned Kannon to the wall. The offering box is empty: a slip is missing.' });
    if (p.carry !== t.k) return this.emit('tell', { id: p.id, msg: `This is the hall of ${HALLS[t.k]}. What you have is ${PARTS[p.carry]}.` });
    p.carry = -1; this.fitted[t.k] = 1; this.emit('fit', { id: p.id, k: t.k, n: this.pages, x: t.x, z: t.z }); this.noise(p, 9);
  }
  atShrine(p) {
    if (p.carry >= 0) return this.emit('tell', { id: p.id, msg: 'She does not look up. The slips do not belong here. Each has its own hall.' });
    if (this.open) return; if (this.pages < RULES.parts) return this.emit('tell', { id: p.id, msg: ['Her mother is counting beads, backwards. Four halls are still turned round.', 'Her mother has lost count. Three halls are still turned round.', 'Her mother is crying. Two halls are still turned round.', 'Her mother is listening. One hall is still turned round.'][this.pages] });
    this.open = true; this.crank = 1; if (this.quiet.on) { this.quiet.on = 0; this.emit('sing', {}); } this.quiet.t = 1e9; this.emit('crank', { id: p.id, x: SHRINE.x, z: SHRINE.z }); this.emit('open', { x: SHRINE.x, z: SHRINE.z, s: RULES.grace }); this.lead();
  }
  /** The bell has told her which way is home. She will walk behind you to the river, for as long as nobody looks. */
  lead() { const g = this.ghost; if (g.target) this.emit('lostTrail', { id: g.target }); for (const p of this.players.values()) p.look = 0; g.x = SHRINE.x - 1; g.z = SHRINE.z - 8.4; g.yaw = 0; Object.assign(g, { mode: 'follow', target: null, path: [], repath: 0, touch: 0, grace: RULES.grace, call: 7 }); for (const p of this.players.values()) if (p.hide >= 0) this.leaveHide(p, 'fled'); }
  tickFollow(dt) {
    const g = this.ghost, up = this.up(); if (!up.length) return; let p = up[0]; for (const q of up) if (dist(q, g) < dist(p, g)) p = q; const d = dist(p, g), early = (g.grace -= dt) > 0;
    // whoever turns round sees her, and she sees that she is dead
    for (const q of up) { const e = dist(q, g), dx = g.x - q.x, dz = g.z - q.z, at = (-Math.sin(q.yaw) * dx - Math.cos(q.yaw) * dz) / (e || 1), sees = !early && e < 19 && at > RULES.view && lineOfSight(q.x, q.z, g.x, g.z); q.look = clamp(q.look + (sees ? dt : -dt * 1.4), 0, 1); if (q.look >= RULES.look) { q.look = 0; return this.down(q, 'look'); } }
    if (early && g.grace > 3) return; if ((g.call -= dt) <= 0) { g.call = 8 + this.rand() * 5; this.emit('mama', { x: r2(g.x), z: r2(g.z) }); }
    if ((g.repath -= dt) < 0) { g.repath = .3; g.path = d < 4 && lineOfSight(g.x, g.z, p.x, p.z) ? [{ x: p.x, z: p.z }] : findPath(g.x, g.z, p.x, p.z) || []; }
    const run = up.some(q => q.sprint && q.moving && true);
    g.touch = d < (run ? 1.6 : 1.15) ? g.touch + dt : 0; if (g.touch > (run ? .1 : .7)) { g.touch = 0; return this.down(p, 'axe'); }
    if (d > .9) this.stride(dt, run ? 7.2 : d > 8 ? 4.6 : d > 3.8 ? 3.1 : d > 2.6 ? 2.3 : .85); // when you run, she runs
  }
  /** A wayside god, for people who have lost the road. Ask it, and a light goes ahead of you. */
  ask(p) {
    const f = this.stone; if (!(f.glow > 0)) return this.emit('tell', { id: p.id, msg: 'A wayside god, worn smooth. Not now.' }); f.glow = 0; f.t = 44 + this.rand() * 26; f.n++;
    const left = [...this.items.filter(o => o.kind === 'part').map(o => ({ k: SPOTS[o.i].set, ...SPOTS[o.i] })), ...this.drops], q = left[Math.floor(this.rand() * left.length)]; this.emit('call', { id: p.id, x: STONE.x, z: STONE.z, k: q ? q.k : -1, w: q ? whereIs(q.x, q.z) : '', tx: q ? r2(q.x) : 0, tz: q ? r2(q.z) : 0 });
  }
  tickStone(dt) { const f = this.stone; if (f.glow > 0) { if ((f.glow -= dt) <= 0) { f.glow = 0; f.t = 24 + this.rand() * 18; this.emit('hush', {}); } return; } if (!this.items.some(o => o.kind === 'part')) return; if ((f.t -= dt) <= 0) { f.glow = RULES.glowSeconds; this.emit('ring', { x: STONE.x, z: STONE.z }); } }
  /** The dead go by, the way she called them: backwards. Walk the way they walk until they have passed, or they will take you for somebody who is alive. Not under a temple roof. When they have gone, the roads have changed places. */
  tickQuiet(dt) {
    const c = this.quiet; if (this.open) return; if (!c.on) { if ((c.t -= dt) > 0) return; c.on = 1; c.w = RULES.warn; this.emit('quiet', { s: RULES.warn }); return; }
    if (c.on === 1) { if ((c.w -= dt) > 0) return; c.on = 2; c.w = RULES.back; for (const p of this.players.values()) p.stray = p.idle = p.gone = 0; this.emit('still', { s: RULES.back }); const g = this.ghost; if (!AWAY.has(g.mode) && !['windup', 'lunge', 'stuck'].includes(g.mode)) this.cower(); return; }
    for (const p of this.up()) { if (p.hide >= 0 || p.busy || roofed(tileAt(p.x, p.z))) { p.stray = p.idle = 0; continue; } p.idle += dt; if (p.stray > RULES.slack || p.idle > RULES.stand) { p.stray = p.idle = 0; this.down(p, 'roots'); } }
    if ((c.w -= dt) > 0) return; c.on = 0; c.t = 38 + this.rand() * 20 - 9 * this.anger; const t = [1, 2, 3, 0]; for (let i = 3; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } this.turns = t.map((v, i) => v === i ? (i + 1) % 4 : v); this.emit('sing', {}); if (this.ghost.mode === 'cower') this.patrol();
  }
  /** She stops where she is and lets them by. */
  cower() { const g = this.ghost; if (g.target) this.emit('lostTrail', { id: g.target }); this.patrol(); g.mode = 'cower'; }

  // ---- things you throw ----
  landing(p, far) { // as far as the arm, the slope and the walls allow
    let d = .6; for (; d < far; d += .3) if (!canStand(tileAt(p.x - Math.sin(p.yaw) * (d + .3), p.z - Math.cos(p.yaw) * (d + .3)))) break; return { x: p.x - Math.sin(p.yaw) * d, z: p.z - Math.cos(p.yaw) * d };
  }
  throwFlare(p) {
    if (p.hide >= 0) return; if (p.flares < 1) return this.emit('tell', { id: p.id, msg: 'You have no flares left.' }); p.flares--; const q = this.landing(p, 4 + RULES.throwMax * .6 * clamp(.6 + p.pitch, .1, 1)); q.id = ++this.fid; q.t = RULES.flareSeconds; this.flares.push(q);
    this.emit('flare', { id: p.id, f: q.id, fx: r2(p.x), fz: r2(p.z), x: r2(q.x), z: r2(q.z) });
  }
  throwStone(p) {
    if (p.hide >= 0 || p.stone > 0) return; p.stone = RULES.stoneRest; const q = this.landing(p, 5 + RULES.throwMax * clamp(.55 + p.pitch, .1, 1)); this.emit('stone', { id: p.id, fx: r2(p.x), fz: r2(p.z), x: r2(q.x), z: r2(q.z) }); this.noise(q, 17, .5);
  }
  /** A sound at q that carries r metres. How sure he is falls off with distance; wait: seconds until it happens. */
  noise(q, r, wait = 0) {
    const g = this.ghost, d = dist(q, g); if (AWAY.has(g.mode) || d > r || ['windup', 'lunge', 'stuck', 'flare', 'search', 'follow', 'cower'].includes(g.mode)) return; if (g.mode === 'stalk' && g.lost < .8) return;
    const k = Math.min(3, d * .12), spot = { x: q.x + (this.rand() - .5) * k, z: q.z + (this.rand() - .5) * k }; if (!canStand(tileAt(spot.x, spot.z))) { spot.x = q.x; spot.z = q.z; }
    if (g.mode === 'investigate' && g.ear && this.t - g.ear < 1.2) return; g.ear = this.t; const was = g.mode; Object.assign(g, { mode: 'investigate', target: null, path: findPath(g.x, g.z, spot.x, spot.z) || [], timer: 4.2, pause: wait + (was === 'investigate' ? 0 : .55) }); if (was !== 'investigate') this.emit('heard', { x: r2(g.x), z: r2(g.z), d: r2(d) });
  }

  // ---- being struck down ----
  down(p, why) {
    if (p.state !== 'up') return; if (p.hide >= 0) this.leaveHide(p, 'fled'); const g = this.ghost;
    p.state = 'down'; p.kill = RULES.killSeconds; p.falls = (p.falls || 0) + 1; p.final = this.solo || p.falls > RULES.falls || !this.up().length; p.why = why; p.bleed = RULES.bleedSeconds; p.revive = 0; p.moving = p.sprint = false; this.letGo(p);
    if (why === 'roots') { p.kill = 2.4; this.emit(p.final ? 'player_killed' : 'player_downed', { id: p.id, why, x: r2(p.x), z: r2(p.z), yaw: r2(p.yaw), gx: r2(p.x), gz: r2(p.z), her: false, s: p.kill }); if (g.target === p.id) this.patrol(); return; }
    const from = { x: g.x, z: g.z }, d = dist(g, p), a = d > .2 ? Math.atan2(g.x - p.x, g.z - p.z) : p.yaw + Math.PI, x = p.x + Math.sin(a) * 1.05, z = p.z + Math.cos(a) * 1.05; if (canStand(tileAt(x, z))) { g.x = x; g.z = z; } g.yaw = Math.atan2(p.x - g.x, p.z - g.z);
    this.emit(p.final ? 'player_killed' : 'player_downed', { id: p.id, why, x: r2(p.x), z: r2(p.z), yaw: r2(p.yaw), gx: r2(from.x), gz: r2(from.z), her: true, s: RULES.killSeconds }); Object.assign(g, { mode: 'feast', timer: 5, target: null, path: [] });
  }
  /** While he stands over someone nobody can help. Returns true for as long as it lasts. */
  underTheAxe(p, dt) { if (!(p.kill > 0)) return false; if ((p.kill -= dt) > 0) return true; p.kill = 0; if (p.final) { p.state = 'taken'; this.emit('taken', { id: p.id, why: p.why }); } return true; }
  crawl(p, m) {
    if (p.state === 'down' && !(p.kill > 0)) { const lim = RULES.crawl * 1.3 * Math.min(1, this.t - p.lastIn) + .25, [x, z] = resolve(m.x, m.z, RULES.radius - .04); if (Math.hypot(x - p.x, z - p.z) > lim || !canStand(tileAt(x, z))) this.emit('correct', { id: p.id, x: p.x, z: p.z }); else { p.x = x; p.z = z; } } p.lastIn = this.t;
  }

  // ---- step ----
  tick(dt) {
    if (this.phase !== 'play') return; if (this.opening(dt)) return; this.t += dt; for (let i = 0; i < this.piles.length; i++) this.piles[i] = Math.max(0, this.piles[i] - dt);
    for (let i = this.flares.length - 1; i >= 0; i--) if ((this.flares[i].t -= dt) <= 0) this.flares.splice(i, 1);
    for (const p of this.players.values()) this.tickPlayer(p, dt); this.tickGhost(dt); this.tickQuiet(dt); this.tickStone(dt);
    const alive = [...this.players.values()].filter(p => p.state !== 'taken'), up = alive.filter(p => p.state === 'up');
    if (this.players.size && !up.length) { if (alive.some(p => p.kill > 0)) return; /* let the scene finish */ this.finish('lost', 0); }
    else if (this.open && up.length && alive.every(p => p.state === 'up' && dist(p, EXIT) < EXIT.r)) this.finish('won', up.length);
  }
  finish(how, saved) { this.phase = how; this.emit(how, { saved, of: this.stats.entered, pages: this.pages, calls: this.stone.n, loops: this.loops, t: Math.round(this.t), names: [...this.players.values()].map(p => [p.name, p.state === 'up' && how === 'won' ? 1 : 0]) }); }
  tickPlayer(p, dt) {
    if (p.state === 'taken') return; p.stone = Math.max(0, p.stone - dt); p.busy = Math.max(0, (p.busy || 0) - dt);
    if (p.state === 'down') {
      if (this.underTheAxe(p, dt)) return; const helper = this.up().find(q => q.hold && q.hide < 0 && dist(p, q) < RULES.reach); if (helper) helper.busy = .2;
      if (helper) { p.revive += dt / RULES.reviveSeconds; if (p.revive >= 1) { p.state = 'up'; p.dread = 45; p.revive = 0; p.bleed = 0; p.kill = 0; this.emit('player_revived', { id: p.id, by: helper.id, x: p.x, z: p.z }); this.noise(p, 7); } }
      else { p.revive = Math.max(0, p.revive - dt * .5); if ((p.bleed -= dt) <= 0) { p.state = 'taken'; this.emit('taken', { id: p.id, why: 'bled' }); } } return;
    }
    this.breathe(p, dt); if (p.hide >= 0) return this.tickHidden(p, dt);
    // the road out, too soon
    { const m = mouthAt(p.x, p.z); if (m >= 0 && !(this.open && m === 0)) { const to = this.open ? 0 : this.turns[m], q = MOUTHS[to]; p.x = q.x + (to ? 0 : (p.slot - 1.5) * .5); p.z = q.z; p.dread = Math.min(90, p.dread + 7); this.loops++; p.lastIn = this.t; this.emit('loop', { id: p.id, x: p.x, z: p.z, yaw: q.yaw, n: this.loops }); return; } }
    // footsteps
    if (p.moving && !p.crouch && (p.sound -= dt) <= 0) { p.sound = .4; this.noise(p, p.sprint ? 14 : 3.6); }
    if (p.moving && !p.crouch) for (let i = 0; i < WIRES.length; i++) { const w = WIRES[i]; if (this.piles[i] > 0 || p.x < w.x0 || p.x > w.x1 || p.z < w.z0 || p.z > w.z1) continue; this.piles[i] = 9; this.emit('cans', { id: p.id, i, x: r2(p.x), z: r2(p.z) }); this.noise(p, 20); }
    // nerve
    const g = this.ghost, d = dist(p, g), sees = !AWAY.has(g.mode) && d < 20 && lineOfSight(p.x, p.z, g.x, g.z), dx = g.x - p.x, dz = g.z - p.z; p.gaze = sees ? (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / (d || 1) : 0;
    let rate = p.lantern ? -3.4 : 1.1; if (this.up().some(q => q !== p && dist(p, q) < 5)) rate -= 1.6; if (d < 6 && !AWAY.has(g.mode)) rate = Math.max(rate, 0) + 5; if (sees) rate = Math.max(rate, 0) + 6 * (1 - d / 20) + (p.gaze > .9 ? 2 : 0);
    p.dread = clamp(p.dread + rate * dt, 0, 100); if (p.dread >= 100) { p.dread = 62; this.emit('panic', { id: p.id, x: r2(p.x), z: r2(p.z) }); this.noise(p, 12); } // you cry out
  }
  /** Can he make this person out from where he stands? 0 no, up to about 1.5 */
  visible(p) {
    const g = this.ghost, d = dist(p, g); if (p.hide >= 0 || d > 22 || !lineOfSight(g.x, g.z, p.x, p.z)) return 0; const t = tileAt(p.x, p.z), dark = !p.lantern && !this.flares.some(f => dist(f, p) < 4.5), cover = t === ',' ? (p.crouch ? 1 : p.moving ? .35 : .8) : isRoom(t) ? (p.crouch || !p.moving ? .75 : .2) : 0;
    if (dark && cover > .7 && !p.sprint) return d < 1.7 ? 1.4 : 0; // out with the light, down in the brush: he walks past
    const range = (dark ? 5 : 12.5) * (p.crouch ? .72 : 1) + this.anger * 3; if (d > range) return 0; const ahead = Math.cos(wrap(Math.atan2(p.x - g.x, p.z - g.z) - g.yaw)); if (ahead < -.1 && d > 3) return 0; return (1.35 - d / range) * (p.sprint ? 1.4 : 1) * (dark ? .6 : 1) * (cover > .3 ? .6 : 1);
  }

  // ---- the watchman ----
  get anger() { return this.open ? 1 : (this.solo ? .75 : 1) * Math.min(1, (this.pages + this.did) / 8 * .85); }
  patrol() { const g = this.ghost; g.mode = 'patrol'; g.target = null; g.notice = 0; g.path = []; g.lonely = 0; g.lost = 0; }
  startHunt(p) { const g = this.ghost, was = g.mode; Object.assign(g, { mode: 'stalk', target: p.id, lost: 0, repath: 0, notice: 0, rage: 0, seen: { x: p.x, z: p.z } }); if (was !== 'stalk') this.emit('hunt', { id: p.id, x: r2(g.x), z: r2(g.z) }); }
  /** After she has had somebody she stands a while, and then comes on behind the rest of you. */
  trail() { const g = this.ghost, p = this.up()[0]; Object.assign(g, { mode: 'follow', target: null, path: [], repath: 0, touch: 0, grace: 3.2, call: 6 }); if (p && dist(p, g) < 5) { const way = findPath(p.x, p.z, SHRINE.x, SHRINE.z - 6) || [], q = way[Math.min(way.length - 1, 4)]; if (q) { g.x = q.x; g.z = q.z; } } }
  calmHer() { this.patrol(); }
  giveUp(p) { this.emit('lostTrail', { id: p.id, hid: 1 }); this.patrol(); this.ghost.path = this.away(p); }
  hideEnv() { return null; } pathEnv() { return null; }
  away(p) { let far = null, fd = 0; for (let i = 0; i < 12; i++) { const [cx, cz] = rounds[Math.floor(this.rand() * rounds.length)], q = centre(cx, cz), d = dist(q, p); if (d > fd) { fd = d; far = q; } } return findPath(this.ghost.x, this.ghost.z, far.x, far.z) || []; }
  /** Somewhere out of everybody's sight. */
  appear(p, a, b) { const c = rounds.map(([x, z]) => centre(x, z)).filter(q => { const d = dist(q, p); return d > a && d < b && this.up().every(o => dist(o, q) > a && !lineOfSight(o.x, o.z, q.x, q.z)); }); if (!c.length) return; const q = c[Math.floor(this.rand() * c.length)]; this.ghost.x = q.x; this.ghost.z = q.z; }
  tickGhost(dt) {
    const g = this.ghost, up = this.up(); if (!up.length) return; if (g.mode === 'cower') return; if (g.mode === 'follow') return this.tickFollow(dt); const out = up.filter(p => p.hide < 0), some = out.length ? out : up, any = some[Math.floor(this.rand() * some.length)];
    if (AWAY.has(g.mode)) { if ((g.timer -= dt) > 0) return; if (this.open) return this.trail(); const first = g.mode === 'dormant'; if (first || g.mode === 'banished') this.appear(any, 16, 44); this.patrol(); if (first) this.emit('first', { x: r2(g.x), z: r2(g.z) }); else g.path = this.away(any); return; }
    if (g.mode === 'search') return this.tickSearch(dt, 2.3 + .7 * this.anger);
    if (g.mode === 'windup') { // the axe goes up. For most of it he still turns with you; then he is committed
      const t = this.players.get(g.target); if ((g.timer -= dt) > .38 && t?.state === 'up') { g.dx = t.x - g.x; g.dz = t.z - g.z; const l = Math.hypot(g.dx, g.dz) || 1; g.dx /= l; g.dz /= l; g.yaw = Math.atan2(g.dx, g.dz); } if (g.timer <= 0) { g.mode = 'lunge'; g.timer = RULES.lunge; this.emit('swing', { x: r2(g.x), z: r2(g.z) }); } return;
    }
    if (g.mode === 'lunge') {
      const s = RULES.lungeSpeed * dt, x = g.x + g.dx * s, z = g.z + g.dz * s; if (canStand(tileAt(x + g.dx * .3, z + g.dz * .3))) { g.x = x; g.z = z; }
      for (const p of out) if (Math.hypot(p.x - g.x - g.dx * .5, p.z - g.z - g.dz * .5) < RULES.blade) return this.down(p, 'axe');
      if ((g.timer -= dt) <= 0) { g.mode = 'stuck'; g.rage = 0; g.timer = RULES.stuck - .7 * this.anger; this.emit('miss', { x: r2(g.x + g.dx * .9), z: r2(g.z + g.dz * .9) }); } return;
    }
    if (g.mode === 'stuck') { if ((g.timer -= dt) <= 0) { const t = this.players.get(g.target); t?.state === 'up' && this.visible(t) ? this.startHunt(t) : this.patrol(); } return; }
    // a flare takes his eye from anything he is not already swinging at
    const f = this.flares.find(q => !q.done && dist(q, g) < (g.mode === 'stalk' ? 9 : RULES.flarePull) && (dist(q, g) < 6 || lineOfSight(g.x, g.z, q.x, q.z)));
    if (f && g.mode !== 'flare') { f.done = true; Object.assign(g, { mode: 'flare', target: null, fl: f.id, path: findPath(g.x, g.z, f.x, f.z) || [], timer: Math.min(f.t, 9) }); this.emit('lured', { x: r2(f.x), z: r2(f.z) }); }
    if (g.mode === 'flare') { const q = this.flares.find(o => o.id === g.fl); if (!q || (g.timer -= dt) <= 0) return this.patrol(); if (dist(q, g) > 1.3) { if (!g.path.length) g.path = [{ x: q.x, z: q.z }]; this.stride(dt, 2.6); } else g.yaw = Math.atan2(q.x - g.x, q.z - g.z); for (const p of out) if (dist(p, g) < 1.9 && this.visible(p)) return this.startHunt(p); return; }
    // who does he see?
    let best = null, bn = 0; for (const p of out) { const n = this.visible(p); if (n > bn) { bn = n; best = p; } }
    if (g.mode === 'stalk') {
      const p = this.players.get(g.target); if (!p || p.state !== 'up') return this.patrol(); if (p.hide >= 0) return this.search(p, g.lost < 1); const d = dist(p, g), los = this.visible(p) > 0 || (d < 4 && p.sprint);
      if (los) { g.lost = 0; g.seen.x = p.x; g.seen.z = p.z; g.rage = Math.min(1, (g.rage || 0) + dt / 10); } else g.lost += dt; if (best && best !== p && los === false && bn > .3) return this.startHunt(best);
      if (g.lost > (d > 9 ? 2.4 : 3.8)) { this.emit('lostTrail', { id: p.id }); Object.assign(g, { mode: 'investigate', target: null, timer: 5, pause: 0, path: [] }); return; }
      if (los && d < 2.5 && lineOfSight(g.x, g.z, p.x, p.z)) { g.mode = 'windup'; g.timer = RULES.windup - .16 * this.anger; g.dx = Math.sin(g.yaw); g.dz = Math.cos(g.yaw); this.emit('windup', { id: p.id, x: r2(g.x), z: r2(g.z) }); return; }
      if ((g.repath -= dt) < 0) { g.repath = .35; const q = los ? p : g.seen; g.path = findPath(g.x, g.z, q.x, q.z) || []; if (los && d < 5 && lineOfSight(g.x, g.z, p.x, p.z)) g.path = [{ x: p.x, z: p.z }]; }
      return this.stride(dt, (los ? 2.1 + .75 * g.rage : 1.9) + .4 * this.anger );
    }
    g.notice = clamp(g.notice + (best ? bn * 1.3 : -.35) * dt, 0, 1); if (g.notice >= 1 && best) return this.startHunt(best); if (best) g.yaw += wrap(Math.atan2(best.x - g.x, best.z - g.z) - g.yaw) * Math.min(1, dt * 2 * g.notice);
    if (g.mode === 'investigate') { if ((g.pause -= dt) > 0) return; if (g.path.length) return this.stride(dt, 2.1 + .6 * this.anger); g.yaw += Math.sin(this.t * 1.7) * dt * 1.3; if ((g.timer -= dt) <= 0) this.patrol(); return; }
    // patrol: the same rounds he walked that night, bending toward wherever people are
    g.lonely += dt; if (g.lonely > 48 - 16 * this.anger && dist(any, g) > 16) { g.lonely = 0; const a = any.z > 64 ? centre(14, 30) : any; g.path = findPath(g.x, g.z, a.x, a.z)?.slice(0, -4) || []; }
    if (!g.path.length) { const reach = 44 - 14 * this.anger, near = rounds.filter(([cx, cz]) => { const d = dist(centre(cx, cz), any); return d > (g.lonely > 30 ? 3 : 11) && d < reach; }), [cx, cz] = near[Math.floor(this.rand() * near.length)] || rounds[Math.floor(this.rand() * rounds.length)], q = this.roundStop() || centre(cx, cz); g.path = findPath(g.x, g.z, q.x, q.z) || []; }
    this.stride(dt, best ? .5 : 1.55 + .6 * this.anger + 0);
  }
  stride(dt, speed) {
    const g = this.ghost; let left = speed * dt;
    while (left > 0 && g.path.length) { const n = g.path[0], dx = n.x - g.x, dz = n.z - g.z, d = Math.hypot(dx, dz); if (d > .01) g.yaw = Math.atan2(dx, dz); if (d <= left) { g.x = n.x; g.z = n.z; g.path.shift(); left -= d; } else { g.x += dx / d * left; g.z += dz / d * left; left = 0; } }
  }
  snapshot() {
    const g = this.ghost, hid = g.mode === 'dormant' || g.mode === 'banished';
    return {
      ...this.taleState(), t: r2(this.t), ph: this.phase, pg: this.fitted.join(''), dp: this.drops.map(o => [o.k, o.x, o.z]), rd: this.quiet.on, rg: this.stone.glow > 0 ? 1 : 0, cr: r2(this.crank), open: this.open, lp: this.loops, it: this.items.map(o => o.i), fl: this.flares.map(f => [f.id, r2(f.x), r2(f.z), r2(f.t)]),
      g: hid ? null : { x: r2(g.x), z: r2(g.z), yaw: r2(g.yaw), m: g.mode === 'search' && g.here ? 'listen' : g.mode, tg: g.target },
      p: [...this.players.values()].map(p => ({ id: p.id, n: p.name, s: p.slot, x: r2(p.x), z: r2(p.z), yaw: r2(p.yaw), pt: r2(p.pitch), l: p.lantern ? 1 : 0, sp: p.sprint ? 1 : 0, cr: p.crouch ? 1 : 0, mv: p.moving ? 1 : 0, d: Math.round(p.dread), st: p.state, b: Math.ceil(p.bleed), ...this.hideState(p), rv: r2(p.revive), k: p.kill > 0 ? 1 : 0, f: p.flares, c: p.carry, sn: Math.ceil(p.stone), lk: r2(p.look) })),
    };
  }
}
Object.assign(Sim.prototype, hiding); Object.defineProperty(Sim.prototype, 'HIDES', { get: () => HIDES });
tellTales(Sim.prototype);
