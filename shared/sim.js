// Authoritative rules. The server runs one Sim per room; solo play runs one in the browser.
import { START, TORII_Z, GATE_X, LOOP_Z, HOME, SPOTS, PILES, HIDES, walkCells, centre, tileAt, canStand, isRoom, resolve, lineOfSight, findPath } from './map.js';
import { hiding, freshHide } from './hide.js';
import { tellTales } from './tale.js';

export const RULES = {
  walk: 2.5, sprint: 4.3, crouch: 1.35, radius: .32, reach: 1.8, crawl: .75, graceSeconds: 26, reviveSeconds: 3.2, bleedSeconds: 20, killSeconds: 3.3, falls: 1,
  pages: 4, flares: 1, stoneRest: 7, throwMax: 12, flareSeconds: 13, flarePull: 15, windup: .82, lunge: .42, lungeSpeed: 8.2, stuck: 2.1, blade: 1.2,
};
export const PINGS = ['here', 'run', 'quiet'], KINDS = ['page', 'page', 'page', 'page', 'key', 'flare'];
const TAU = Math.PI * 2, wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100;
const AWAY = new Set(['dormant', 'banished', 'feast']);

export class Sim {
  constructor({ solo = false, seed = (Math.random() * 2 ** 32) >>> 0, last = null, intro = 0 } = {}) {
    this.solo = solo; this.rng = seed; this.t = 0; this.phase = 'play'; this.players = new Map(); this.events = [];
    this.pages = 0; this.key = false; this.open = false; this.flares = []; this.fid = 0; this.loops = 0; this.piles = PILES.map(() => 0); this.stats = { entered: 0 };
    this.items = []; this.stock(last?.it || []); this.laid = { it: this.items.map(o => o.i) }; // for the next match to avoid
    this.ghost = { x: 26, z: 12, yaw: 0, mode: 'dormant', timer: RULES.graceSeconds, target: null, path: [], repath: 0, notice: 0, lost: 0, lonely: 0, seen: null, dx: 0, dz: 1 };
    this.startTale(intro, seed, this.items.map(o => SPOTS[o.i]));
  }
  rand() { let t = this.rng = (this.rng + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }
  emit(type, data = {}) { this.events.push({ type, ...this.tell(type, data) }); this.tellLate(); }
  drain() { const e = this.events; this.events = []; return e; }
  /** One page in each part of the village, one key, two spare flares: never where they lay in the match before. */
  stock(last) {
    for (const [set, n] of [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 2]]) {
      const all = SPOTS.map((s, i) => i).filter(i => SPOTS[i].set === set && !this.items.some(o => dist(SPOTS[o.i], SPOTS[i]) < 1)), fresh = all.filter(i => !last.includes(i)), pool = fresh.length >= n ? fresh : all;
      for (let k = 0; k < n; k++) this.items.push({ i: pool.splice(Math.floor(this.rand() * pool.length), 1)[0], kind: KINDS[set] });
    }
  }

  // ---- players ----
  addPlayer(id, name, slot) {
    this.stats.entered++; this.players.set(id, { id, name, slot, x: START.x + .2 + (slot % 2 ? .6 : -.6), z: START.z + (slot > 1 ? 1.1 : 0), yaw: 0, pitch: 0, lantern: true, sprint: false, moving: false, crouch: false, hold: false, dread: 0, state: 'up', bleed: 0, revive: 0, lastIn: 0, flares: RULES.flares, stone: 0, sound: 0, gaze: 0, ...freshHide() });
    this.players.get(id).lastIn = this.t;
  }
  removePlayer(id) { this.players.delete(id); if (this.ghost.target === id) this.patrol(); }
  up() { return [...this.players.values()].filter(p => p.state === 'up'); }

  /** Clients predict their own movement; the sim only accepts steps a body could have made. */
  input(id, m) {
    const p = this.players.get(id); if (!p || ![m.x, m.z, m.yaw, m.pitch].every(Number.isFinite)) return;
    p.yaw = wrap(m.yaw); p.pitch = clamp(m.pitch, -1.5, 1.5); p.hold = !!m.hold; p.breath = !!m.breath; if (p.state !== 'up') return this.crawl(p, m);
    if (this.intro > 0) { p.lastIn = this.t; return; }
    if (p.hide >= 0) { p.lastIn = this.t; return; } if (p.lantern !== !!m.lantern) { p.lantern = !!m.lantern; this.emit('lantern', { id, on: p.lantern, x: p.x, z: p.z }); }
    p.crouch = !!m.crouch; p.sprint = !!m.sprint && !!m.moving && !p.crouch; p.moving = !!m.moving;
    const limit = RULES.sprint * 1.25 * Math.min(1, this.t - p.lastIn) + .45, [rx, rz] = resolve(m.x, m.z, RULES.radius - .04);
    if (Math.hypot(rx - p.x, rz - p.z) > limit || !canStand(tileAt(rx, rz))) this.emit('correct', { id, x: p.x, z: p.z }); else { p.x = rx; p.z = rz; } p.lastIn = this.t;
  }
  act(id, type, arg) {
    const p = this.players.get(id); if (!p || this.phase !== 'play') return; if (type === 'skip') return this.skip(id); if (this.intro > 0) return;
    if (type === 'ping') { if (PINGS.includes(arg) && p.state !== 'taken') { this.emit('ping', { id, kind: arg, x: p.x, z: p.z }); if (arg !== 'quiet') this.noise(p, arg === 'run' ? 13 : 8); } return; }
    if (p.state !== 'up') return; if (type === 'flare') return this.throwFlare(p); if (type === 'stone') return this.throwStone(p); if (type !== 'use') return; if (p.hide >= 0) return this.leaveHide(p); this.use(p);
  }
  use(p) {
    if (p.hide < 0 && this.takeRelic(p)) return;
    let i = -1, bd = RULES.reach; this.items.forEach((o, k) => { const d = dist(SPOTS[o.i], p); if (d < bd) { bd = d; i = k; } });
    if (i >= 0) {
      const o = this.items.splice(i, 1)[0], s = SPOTS[o.i]; if (o.kind === 'page') this.pages++; else if (o.kind === 'key') this.key = true; else p.flares++;
      this.emit('pickup', { id: p.id, kind: o.kind, set: s.set, x: s.x, z: s.z, n: this.pages }); this.noise(p, 6); if (this.ghost.mode === 'dormant') this.ghost.timer = Math.min(this.ghost.timer, 6); return;
    }
    if (Math.abs(p.x - GATE_X) < 3.4 && Math.abs(p.z - TORII_Z) < 3 && !this.open) {
      const left = RULES.pages - this.pages; if (left > 0 || !this.key) return this.emit('tell', { id: p.id, msg: left > 0 ? `The register is torn. ${left} page${left > 1 ? 's are' : ' is'} still missing${this.key ? '.' : ', and the shrine key.'}` : 'The names are whole, but the seal has a lock. Find the shrine key.' });
      this.open = true; this.emit('open', { id: p.id, x: GATE_X, z: TORII_Z }); this.noise(p, 99); return;
    }
    this.tryHide(p);
  }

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
    const g = this.ghost, d = dist(q, g); if (AWAY.has(g.mode) || d > r || ['windup', 'lunge', 'stuck', 'flare', 'search'].includes(g.mode)) return; if (g.mode === 'stalk' && g.lost < .8) return;
    const k = Math.min(3, d * .12), spot = { x: q.x + (this.rand() - .5) * k, z: q.z + (this.rand() - .5) * k }; if (!canStand(tileAt(spot.x, spot.z))) { spot.x = q.x; spot.z = q.z; }
    if (g.mode === 'investigate' && g.ear && this.t - g.ear < 1.2) return; g.ear = this.t; const was = g.mode; Object.assign(g, { mode: 'investigate', target: null, path: findPath(g.x, g.z, spot.x, spot.z) || [], timer: 4.2, pause: wait + (was === 'investigate' ? 0 : .55) }); if (was !== 'investigate') this.emit('heard', { x: r2(g.x), z: r2(g.z), d: r2(d) });
  }

  // ---- being struck down ----
  down(p, why) {
    if (p.state !== 'up') return; if (p.hide >= 0) this.leaveHide(p, 'fled'); const g = this.ghost;
    p.state = 'down'; p.kill = RULES.killSeconds; p.falls = (p.falls || 0) + 1; p.final = this.solo || p.falls > RULES.falls || !this.up().length; p.why = why; p.bleed = RULES.bleedSeconds; p.revive = 0; p.moving = p.sprint = false;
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
    for (const p of this.players.values()) this.tickPlayer(p, dt); this.tickGhost(dt);
    const alive = [...this.players.values()].filter(p => p.state !== 'taken'), up = alive.filter(p => p.state === 'up');
    if (this.players.size && !up.length) { if (alive.some(p => p.kill > 0)) return; /* let the scene finish */ this.finish('lost', 0); }
    else if (this.open && up.length && alive.every(p => p.state === 'up' && p.z > TORII_Z + 2.4)) this.finish('won', up.length);
  }
  finish(how, saved) { this.phase = how; this.emit(how, { saved, of: this.stats.entered, pages: this.pages, key: this.key ? 1 : 0, loops: this.loops, t: Math.round(this.t), names: [...this.players.values()].map(p => [p.name, p.state === 'up' && how === 'won' ? 1 : 0]) }); }
  tickPlayer(p, dt) {
    if (p.state === 'taken') return; p.stone = Math.max(0, p.stone - dt);
    if (p.state === 'down') {
      if (this.underTheAxe(p, dt)) return; const helper = this.up().find(q => q.hold && q.hide < 0 && dist(p, q) < RULES.reach);
      if (helper) { p.revive += dt / RULES.reviveSeconds; if (p.revive >= 1) { p.state = 'up'; p.dread = 45; p.revive = 0; p.bleed = 0; p.kill = 0; this.emit('player_revived', { id: p.id, by: helper.id, x: p.x, z: p.z }); this.noise(p, 7); } }
      else { p.revive = Math.max(0, p.revive - dt * .5); if ((p.bleed -= dt) <= 0) { p.state = 'taken'; this.emit('taken', { id: p.id, why: 'bled' }); } } return;
    }
    this.breathe(p, dt); if (p.hide >= 0) return this.tickHidden(p, dt);
    // the road out, too soon
    if (!this.open && p.z > LOOP_Z) { p.x = HOME.x + (p.slot - 1.5) * .8; p.z = HOME.z; p.dread = Math.min(90, p.dread + 22); this.loops++; p.lastIn = this.t; this.emit('loop', { id: p.id, x: p.x, z: p.z, n: this.loops }); return; }
    // footsteps
    if (p.moving && !p.crouch && (p.sound -= dt) <= 0) { p.sound = .4; this.noise(p, p.sprint ? (tileAt(p.x, p.z) === '~' ? 19 : 14) : tileAt(p.x, p.z) === '~' ? 8.5 : 3.6); }
    if (p.moving && !p.crouch) for (let i = 0; i < PILES.length; i++) if (this.piles[i] <= 0 && dist(PILES[i], p) < .85) { this.piles[i] = 20; this.emit('bones', { id: p.id, x: PILES[i].x, z: PILES[i].z }); this.noise(p, 16); }
    // nerve
    const g = this.ghost, d = dist(p, g), sees = !AWAY.has(g.mode) && d < 20 && lineOfSight(p.x, p.z, g.x, g.z), dx = g.x - p.x, dz = g.z - p.z; p.gaze = sees ? (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / (d || 1) : 0;
    let rate = p.lantern ? -3.4 : 1.1; if (this.up().some(q => q !== p && dist(p, q) < 5)) rate -= 1.6; if (d < 6 && !AWAY.has(g.mode)) rate = Math.max(rate, 0) + 5; if (sees) rate = Math.max(rate, 0) + 6 * (1 - d / 20) + (p.gaze > .9 ? 2 : 0);
    p.dread = clamp(p.dread + rate * dt, 0, 100); if (p.dread >= 100) { p.dread = 62; this.emit('panic', { id: p.id, x: r2(p.x), z: r2(p.z) }); this.noise(p, 12); } // you cry out
  }
  /** Can he make this person out from where he stands? 0 no, up to about 1.5 */
  visible(p) {
    const g = this.ghost, d = dist(p, g); if (p.hide >= 0 || d > 22 || !lineOfSight(g.x, g.z, p.x, p.z)) return 0; const t = tileAt(p.x, p.z), dark = !p.lantern && !this.flares.some(f => dist(f, p) < 4.5), cover = t === ',' ? (p.crouch ? 1 : p.moving ? .35 : .8) : isRoom(t) ? (p.crouch || !p.moving ? .75 : .2) : 0;
    if (dark && cover > .7 && !p.sprint) return d < 1.7 ? 1.4 : 0; // out with the light, down in the brush: he walks past
    const range = (dark ? 6.5 : 17) * (p.crouch ? .72 : 1) + this.anger * 3; if (d > range) return 0; const ahead = Math.cos(wrap(Math.atan2(p.x - g.x, p.z - g.z) - g.yaw)); if (ahead < -.1 && d > 3) return 0; return (1.35 - d / range) * (p.sprint ? 1.4 : 1) * (dark ? .6 : 1) * (cover > .3 ? .6 : 1);
  }

  // ---- the man with the axe ----
  get anger() { return this.open ? 1 : Math.min(1, (this.pages + (this.key ? 1 : 0)) / 5 * .85); }
  patrol() { const g = this.ghost; g.mode = 'patrol'; g.target = null; g.notice = 0; g.path = []; g.lonely = 0; g.lost = 0; }
  startHunt(p) { const g = this.ghost, was = g.mode; Object.assign(g, { mode: 'stalk', target: p.id, lost: 0, repath: 0, notice: 0, rage: 0, seen: { x: p.x, z: p.z } }); if (was !== 'stalk') this.emit('hunt', { id: p.id, x: r2(g.x), z: r2(g.z) }); }
  calmHer() { this.patrol(); }
  giveUp(p) { this.emit('lostTrail', { id: p.id, hid: 1 }); this.patrol(); this.ghost.path = this.away(p); }
  hideEnv() { return null; } pathEnv() { return null; }
  away(p) { let far = null, fd = 0; for (let i = 0; i < 12; i++) { const [cx, cz] = walkCells[Math.floor(this.rand() * walkCells.length)], q = centre(cx, cz), d = dist(q, p); if (d > fd) { fd = d; far = q; } } return findPath(this.ghost.x, this.ghost.z, far.x, far.z) || []; }
  /** Somewhere out of everybody's sight. */
  appear(p, a, b) { const c = walkCells.map(([x, z]) => centre(x, z)).filter(q => { const d = dist(q, p); return d > a && d < b && this.up().every(o => dist(o, q) > a && !lineOfSight(o.x, o.z, q.x, q.z)); }); if (!c.length) return; const q = c[Math.floor(this.rand() * c.length)]; this.ghost.x = q.x; this.ghost.z = q.z; }
  tickGhost(dt) {
    const g = this.ghost, up = this.up(); if (!up.length) return; const out = up.filter(p => p.hide < 0), some = out.length ? out : up, any = some[Math.floor(this.rand() * some.length)];
    if (AWAY.has(g.mode)) { if ((g.timer -= dt) > 0) return; const first = g.mode === 'dormant'; if (first || g.mode === 'banished') this.appear(any, 16, 40); this.patrol(); if (first) this.emit('first', { x: r2(g.x), z: r2(g.z) }); else g.path = this.away(any); return; }
    if (g.mode === 'search') return this.tickSearch(dt, 2.3 + .7 * this.anger);
    if (g.mode === 'windup') { // the axe goes up. For most of it he still turns with you; then he is committed
      const t = this.players.get(g.target); if ((g.timer -= dt) > .2 && t?.state === 'up') { g.dx = t.x - g.x; g.dz = t.z - g.z; const l = Math.hypot(g.dx, g.dz) || 1; g.dx /= l; g.dz /= l; g.yaw = Math.atan2(g.dx, g.dz); } if (g.timer <= 0) { g.mode = 'lunge'; g.timer = RULES.lunge; this.emit('swing', { x: r2(g.x), z: r2(g.z) }); } return;
    }
    if (g.mode === 'lunge') {
      const s = RULES.lungeSpeed * dt, x = g.x + g.dx * s, z = g.z + g.dz * s; if (canStand(tileAt(x + g.dx * .3, z + g.dz * .3))) { g.x = x; g.z = z; }
      for (const p of out) if (Math.hypot(p.x - g.x - g.dx * .5, p.z - g.z - g.dz * .5) < RULES.blade) return this.down(p, 'axe');
      if ((g.timer -= dt) <= 0) { g.mode = 'stuck'; g.timer = RULES.stuck - .7 * this.anger; this.emit('miss', { x: r2(g.x + g.dx * .9), z: r2(g.z + g.dz * .9) }); } return;
    }
    if (g.mode === 'stuck') { if ((g.timer -= dt) <= 0) { const t = this.players.get(g.target); t?.state === 'up' && this.visible(t) ? this.startHunt(t) : this.patrol(); } return; }
    // a flare takes his eye from anything he is not already swinging at
    const f = this.flares.find(q => !q.done && dist(q, g) < (g.mode === 'stalk' ? 9 : RULES.flarePull) && (dist(q, g) < 6 || lineOfSight(g.x, g.z, q.x, q.z)));
    if (f && g.mode !== 'flare') { f.done = true; Object.assign(g, { mode: 'flare', target: null, fl: f.id, path: findPath(g.x, g.z, f.x, f.z) || [], timer: Math.min(f.t, 9) }); this.emit('lured', { x: r2(f.x), z: r2(f.z) }); }
    if (g.mode === 'flare') { const q = this.flares.find(o => o.id === g.fl); if (!q || (g.timer -= dt) <= 0) return this.patrol(); if (dist(q, g) > 1.3) { if (!g.path.length) g.path = [{ x: q.x, z: q.z }]; this.stride(dt, 2.6); } else g.yaw = Math.atan2(q.x - g.x, q.z - g.z); for (const p of out) if (dist(p, g) < 1.9 && this.visible(p)) return this.startHunt(p); return; }
    // who does he see?
    let best = null, bn = 0; for (const p of out) { const n = this.visible(p); if (n > bn) { bn = n; best = p; } }
    if (g.mode === 'stalk') {
      const p = this.players.get(g.target); if (!p || p.state !== 'up') return this.patrol(); if (p.hide >= 0) return this.search(p, g.lost < 1); const d = dist(p, g), los = this.visible(p) > 0 || (d < 7 && p.sprint);
      if (los) { g.lost = 0; g.seen.x = p.x; g.seen.z = p.z; g.rage = Math.min(1, (g.rage || 0) + dt / 7); } else g.lost += dt; if (best && best !== p && los === false && bn > .3) return this.startHunt(best);
      if (g.lost > 5.5 - 0 * d) { this.emit('lostTrail', { id: p.id }); Object.assign(g, { mode: 'investigate', target: null, timer: 5, pause: 0, path: [] }); return; }
      if (los && d < 2.5 && lineOfSight(g.x, g.z, p.x, p.z)) { g.mode = 'windup'; g.timer = RULES.windup - .16 * this.anger; g.dx = Math.sin(g.yaw); g.dz = Math.cos(g.yaw); this.emit('windup', { id: p.id, x: r2(g.x), z: r2(g.z) }); return; }
      if ((g.repath -= dt) < 0) { g.repath = .35; const q = los ? p : g.seen; g.path = findPath(g.x, g.z, q.x, q.z) || []; if (los && d < 5 && lineOfSight(g.x, g.z, p.x, p.z)) g.path = [{ x: p.x, z: p.z }]; }
      return this.stride(dt, (los ? 2.35 + 1.05 * g.rage : 2.2) + .5 * this.anger);
    }
    g.notice = clamp(g.notice + (best ? bn * 1.35 : -.3) * dt, 0, 1); if (g.notice >= 1 && best) return this.startHunt(best); if (best) g.yaw += wrap(Math.atan2(best.x - g.x, best.z - g.z) - g.yaw) * Math.min(1, dt * 2 * g.notice);
    if (g.mode === 'investigate') { if ((g.pause -= dt) > 0) return; if (g.path.length) return this.stride(dt, 2.1 + .6 * this.anger); g.yaw += Math.sin(this.t * 1.7) * dt * 1.3; if ((g.timer -= dt) <= 0) this.patrol(); return; }
    // patrol: the same rounds he walked that night, bending toward wherever people are
    g.lonely += dt; if (g.lonely > 42 - 18 * this.anger && dist(any, g) > 16) { g.lonely = 0; const a = any; g.path = findPath(g.x, g.z, a.x, a.z)?.slice(0, -4) || []; }
    if (!g.path.length) { const reach = 24 - 10 * this.anger, near = walkCells.filter(([cx, cz]) => { const d = dist(centre(cx, cz), any); return d > 3 && d < reach; }), [cx, cz] = near[Math.floor(this.rand() * near.length)] || walkCells[0], q = this.roundStop() || centre(cx, cz); g.path = findPath(g.x, g.z, q.x, q.z) || []; }
    this.stride(dt, best ? .5 : 1.3 + .6 * this.anger);
  }
  stride(dt, speed) {
    const g = this.ghost; let left = speed * dt;
    while (left > 0 && g.path.length) { const n = g.path[0], dx = n.x - g.x, dz = n.z - g.z, d = Math.hypot(dx, dz); if (d > .01) g.yaw = Math.atan2(dx, dz); if (d <= left) { g.x = n.x; g.z = n.z; g.path.shift(); left -= d; } else { g.x += dx / d * left; g.z += dz / d * left; left = 0; } }
  }
  snapshot() {
    const g = this.ghost, hid = g.mode === 'dormant' || g.mode === 'banished';
    return {
      ...this.taleState(), t: r2(this.t), ph: this.phase, pg: this.pages, key: this.key ? 1 : 0, open: this.open, lp: this.loops, it: this.items.map(o => o.i), fl: this.flares.map(f => [f.id, r2(f.x), r2(f.z), r2(f.t)]),
      g: hid ? null : { x: r2(g.x), z: r2(g.z), yaw: r2(g.yaw), m: g.mode === 'search' && g.here ? 'listen' : g.mode, tg: g.target },
      p: [...this.players.values()].map(p => ({ id: p.id, n: p.name, s: p.slot, x: r2(p.x), z: r2(p.z), yaw: r2(p.yaw), pt: r2(p.pitch), l: p.lantern ? 1 : 0, sp: p.sprint ? 1 : 0, cr: p.crouch ? 1 : 0, mv: p.moving ? 1 : 0, d: Math.round(p.dread), st: p.state, b: Math.ceil(p.bleed), ...this.hideState(p), rv: r2(p.revive), k: p.kill > 0 ? 1 : 0, f: p.flares, sn: Math.ceil(p.stone) })),
    };
  }
}
Object.assign(Sim.prototype, hiding); Object.defineProperty(Sim.prototype, 'HIDES', { get: () => HIDES });
tellTales(Sim.prototype);
