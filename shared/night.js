// Chapter two's own rules: keys, breakers, blackouts, fire doors, and how far a running footstep carries on wet tile.
import { BREAKERS, DOORS, FIRE, EXIT, COINS_NEEDED, SPOTS, tileAt, findPath, walkCells, centre } from './map.js';
const DOOR = () => DOORS.find(d => d.main);
export const NIGHT = { blackout: 7, blind: 5, shut: 13, rest: 9, trapped: 7, carry: 27, buzz: 3.2, soso: 5, candy: 9 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100, TILE = 'uhrs1234';
const AWAY = new Set(['dormant', 'banished', 'feast', 'trapped']);

/** Mixed into Sim; only ever called in chapter two. */
export const night = {
  /** last: where things lay in the match before this one, so they are somewhere else now. */
  freshNight(last) { const site = []; for (const i of this.mixed(BREAKERS.length, last?.br)) if (site.length < 3 && site.every(j => dist(BREAKERS[i], BREAKERS[j]) > 13)) site.push(i); for (const i of this.mixed(BREAKERS.length)) if (site.length < 3 && !site.includes(i)) site.push(i); return { site, on: site.map(() => false), door: FIRE.map(() => 0), rest: FIRE.map(() => 0), dark: 0, next: 40, cut: false, exit: false, hush: 0 }; },
  stockNight(last) {
    const all = this.mixed(SPOTS.length, [...(last?.it || []), ...(last?.sw || [])]), take = ok => { const k = all.findIndex(ok); return k < 0 ? undefined : all.splice(k, 1)[0]; }, put = (i, kind) => { if (i !== undefined) this.items.push({ i, kind }); }, room = i => SPOTS[i].z < 32 && tileAt(SPOTS[i].x, SPOTS[i].z) === 'r';
    for (let k = 0; k < COINS_NEEDED; k++) put(take(i => room(i) && this.items.every(o => dist(SPOTS[o.i], SPOTS[i]) > 12)) ?? take(room), 'key'); // well apart, in the wards
    put(take(i => SPOTS[i].z > 38), 'candy'); put(take(i => SPOTS[i].z < 32), 'candy'); put(take(i => SPOTS[i].z < 32), 'pomade'); // one sweet down in the underpass, one in the clinic, and a single tin
  },
  /** The breakers in use tonight. */
  get brk() { return this.night.site.map(i => BREAKERS[i]); },
  get lit() { return this.night.on.filter(Boolean).length; },
  useNight(p) {
    const n = this.night, B = this.brk, i = B.findIndex(b => dist(b, p) < 1.75); if (this.env.lock && dist(DOOR(), p) < 1.7) { this.emit('tell', { id: p.id, msg: 'Locked. Nobody is coming to open it.' }); return true; }
    if (i >= 0) {
      if (n.on[i]) { n.on[i] = false; this.blackout(NIGHT.blackout, p); } else { n.on[i] = true; this.emit('breaker', { id: p.id, i, n: this.lit, x: B[i].x, z: B[i].z }); this.hear(p, 16); }
      return true;
    }
    const k = FIRE.findIndex(d => dist(d, p) < 2.1); if (k >= 0) { this.slam(p, k); return true; }
    if (dist(EXIT, p) < 2.3 && !n.exit) {
      const more = this.brk.length - this.lit; if (this.coins < COINS_NEEDED || more) { this.emit('tell', { id: p.id, msg: this.coins < COINS_NEEDED ? `Three locks. You still need ${COINS_NEEDED - this.coins} more key${COINS_NEEDED - this.coins > 1 ? 's' : ''}.` : `The lock has no power. ${more} breaker${more > 1 ? 's are' : ' is'} still off.` }); return true; }
      n.exit = this.env.exit = true; this.emit('exit', { id: p.id }); this.speak('taxi', { wait: 2.5, over: true }); this.hear(p, 99); return true;
    }
    return false;
  },
  /** Someone has pulled a breaker. For a few seconds nobody can see anything, and neither can she. */
  blackout(s, by) {
    const n = this.night, g = this.ghost; n.dark = Math.max(n.dark, s); n.next = 45 + this.rand() * 40; this.emit('blackout', { s, id: by?.id ?? null });
    if (by && ['ask', 'hunt', 'approach', 'wander', 'wait', 'search'].includes(g.mode)) { const t = g.target; this.release(); g.mode = 'confused'; g.timer = NIGHT.blind + 1; g.path = []; g.bare = false; const v = this.players.get(t); if (v) v.cool = Math.max(v.cool, 9); this.emit('confused', { id: t, s: g.timer, dark: 1 }); }
  },
  slam(p, k) {
    const n = this.night, d = FIRE[k], g = this.ghost, tell = msg => this.emit('tell', { id: p.id, msg });
    if (n.door[k] > 0) return tell('It has latched. It will let go in a moment.'); if (n.rest[k] > 0) return tell('The closer is still winding back.');
    if (dist(d, p) < .95 || [...this.players.values()].some(q => q.state !== 'taken' && dist(q, d) < .95)) return tell('Someone is standing in the doorway.'); if (!AWAY.has(g.mode) && dist(g, d) < .8) return tell('She is in the doorway.');
    const near = !AWAY.has(g.mode) && dist(g, d) < 6.5, side = o => d.dx ? Math.sign(o.x - d.x) : Math.sign(o.z - d.z), cut = near && side(g) !== side(p); n.door[k] = NIGHT.shut; this.env.shut |= 1 << k; this.emit('slam', { id: p.id, k, x: d.x, z: d.z, caught: cut });
    if (cut) { const t = this.players.get(g.target); if (t) t.cool = Math.max(t.cool, 10); this.release(); Object.assign(g, { mode: 'trapped', timer: NIGHT.trapped, path: [], bare: false, yaw: Math.atan2(d.x - g.x, d.z - g.z) }); this.speak('silence', { wait: 1.4, over: true }); } else this.hear(p, 14);
  },
  /** A sound at p that carries r metres. If she is free, she comes to see. */
  hear(p, r) {
    const g = this.ghost, n = this.night; if (n.hush > 0 || (g.mode !== 'wander' && g.mode !== 'wait') || dist(p, g) > r) return; const way = findPath(g.x, g.z, p.x, p.z, this.env); if (!way) return;
    n.hush = 5; g.mode = 'wander'; g.path = way; g.haste = 5; g.lonely = 0; this.emit('heardYou', { id: p.id, x: r2(g.x), z: r2(g.z) });
  },
  /** Once everyone still alive is inside, the front door locks behind them. From then on there is one way out. */
  lockIn() {
    const live = [...this.players.values()].filter(p => p.state !== 'taken'), d = DOOR(), g = this.ghost; if (this.env.lock || !live.length || live.some(p => p.z > d.z - .5)) return;
    this.env.lock = true; this.emit('lockin', { x: d.x, z: d.z }); if (g.z < d.z || AWAY.has(g.mode)) return; // if she is still outside, she is not for long
    const cells = walkCells.map(([a, b]) => centre(a, b)).filter(c => c.z < 32), who = live[0]; this.wander(); this.place(cells, who, 11, 26, false) || this.place(cells, who, 9, 40);
  },
  tickNight(dt) {
    this.lockIn();
    const n = this.night; n.hush = Math.max(0, n.hush - dt); n.dark = Math.max(0, n.dark - dt); if (this.ghost.haste > 0) this.ghost.haste -= dt;
    if (n.dark <= 0 && (n.next -= dt) <= 0) this.blackout(NIGHT.buzz, null);
    n.door.forEach((v, k) => { if (v > 0) { if ((n.door[k] = v - dt) <= 0) { n.door[k] = 0; n.rest[k] = NIGHT.rest; this.env.shut &= ~(1 << k); this.emit('unlatch', { k, x: FIRE[k].x, z: FIRE[k].z }); } } else n.rest[k] = Math.max(0, n.rest[k] - dt); });
    for (const p of this.players.values()) { const tiled = TILE.includes(tileAt(p.x, p.z)); p.noise = p.state !== 'up' || p.hide >= 0 || !p.moving ? 0 : p.sprint ? (tiled ? 1 : .55) : .22; p.din = p.noise > .9 ? (p.din || 0) + dt : Math.max(0, (p.din || 0) - dt * 2); if (p.din > .9) { p.din = .3; this.hear(p, NIGHT.carry); } }
  },
  nightState() { const n = this.night; return { bs: n.site, lk: this.env.lock ? 1 : 0, bk: n.on.map(Number), fd: n.door.map((v, k) => v > 0 ? 1 : n.rest[k] > 0 ? 2 : 0), dk: r2(n.dark), ex: n.exit ? 1 : 0 }; },
};
