// Chapter three: a department store after closing time. South to north and downwards: the roof garden, the upper floor, the ground floor, the shutter.
//   f  shop floor   r  side rooms   s  stairs and stopped escalators   .  the roof, in the rain   X  the street beyond the shutter
import { both } from './say.js';
import { DOLLS, DESK, SPOTS, lineOfSight } from './map.js';
export const STORE = {
  MAP: [
    '########################',
    '###########XX###########',
    '###########XX###########',
    '##ffffffffffffffffffff##',
    '##ffffffffffffffffffff##',
    '##ff#fffff#ff#fffff#ff##',
    '##ffffffffffffffffffff##',
    '##ffffffffffffffffffff##',
    '##ff#fffff#ff#fffff#ff##',
    '##ffffffffffffffffffff##',
    '####d###ffffffff###d####',
    '##rrrrr#ffffffff#rrrrr##',
    '##rrrrrdffffffffdrrrrr##',
    '##rrrrr#ffffffff#rrrrr##',
    '#########ss##ss#########',
    '#########ss##ss#########',
    '##ffffffffffffffffffff##',
    '##ff#ffffffffffffff#ff##',
    '##ffffffffffffffffffff##',
    '##ff#fff#ffffff#fff#ff##',
    '##ffffffffffffffffffff##',
    '##ffffffffffffffffffff##',
    '####d###d######d###d####',
    '##rrrrr#rrrrrrrr#rrrrr##',
    '##rrrrrdrrrrrrrrdrrrrr##',
    '##rrrrr#rrrrrrrr#rrrrr##',
    '###########ss###########',
    '###########ss###########',
    '###..................###',
    '###..................###',
    '####................####',
    '########################',
  ],
  COINS_NEEDED: 4, START: { x: 24, z: 60.4 }, PHONE: { x: -40, z: -40, r: .1 }, TAXI: { x: -60, z: -60 }, EXIT: { x: 24, z: 6 }, EXAM: null, BREAKERS: [], FIRE: [],
  /** The cosmetics counter she used to stand behind. */
  DESK: { x: 24, z: 37.4, r: .8 },
  /** Shop dummies: x, z, turn, dress (0 red coat and gauze mask, like hers; the rest are only for sale). */
  DOLLS: [[6, 14, 0], [14, 10, 1], [18, 14, 0], [30, 14, 2], [34, 10, 0], [42, 14, 3], [10, 18, 2], [38, 18, 0], [18, 22, 0], [30, 22, 1], [18, 26, 3], [30, 26, 0], [6, 34, 0], [14, 36, 2], [18, 34, 0], [30, 34, 3], [34, 36, 0], [42, 34, 1], [6, 42, 0], [14, 42, 3], [20, 42, 1], [28, 42, 0], [34, 42, 2], [42, 42, 0]],
  /** Round display tables in the aisles: x, z. */
  ISLES: [[12, 14], [20, 10], [28, 10], [36, 14], [20, 20], [28, 20], [10, 34], [38, 34], [10, 42], [38, 42]],
  /** Fluorescent tubes: [cell x, cell z, runs along x?] */
  TUBES: [[4, 4, 1], [10, 4, 1], [15, 4, 1], [20, 4, 1], [3, 7, 1], [8, 7, 1], [13, 7, 1], [18, 7, 1], [12, 10, 1], [10, 12, 1], [14, 12, 1], [4, 12, 1], [19, 12, 1], [4, 16, 1], [9, 16, 1], [14, 16, 1], [19, 16, 1], [6, 18, 1], [17, 18, 1], [4, 21, 1], [11, 20, 1], [19, 21, 1], [4, 24, 1], [11, 24, 1], [19, 24, 1]],
};
/** What was hers, in the order it goes on the counter. */
export const HERS = ['lip', 'mirror', 'powder', 'badge'], LETTER = { lip: 'l', mirror: 'm', powder: 'w', badge: 'n' };
export const CLOSE = { first: 36, every: 44, spread: 14, dark: 6.5, stands: 24, near: 2.5 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100, floor = z => z < 30 ? 0 : z < 54 ? 1 : 2;

/** Mixed into Sim; only ever called in chapter three. */
export const store = {
  freshStore() { return { next: CLOSE.first, dark: 0, moved: true, got: [], put: [], doll: -1, open: false }; },
  stockStore(last) {
    const all = this.mixed(SPOTS.length, [...(last?.it || []), ...(last?.sw || [])]), take = ok => { const k = all.findIndex(ok); return k < 0 ? undefined : all.splice(k, 1)[0]; }, on = n => i => floor(SPOTS[i].z) === n, apart = i => this.items.every(o => dist(SPOTS[o.i], SPOTS[i]) > 11);
    HERS.forEach((kind, k) => { const f = on(k % 2), i = take(i => f(i) && apart(i)) ?? take(f) ?? take(() => true); this.items.push({ i, kind }); }); // two on each floor
    for (const [n, kind] of [[1, 'candy'], [0, 'candy'], [this.rand() < .5 ? 0 : 1, 'pomade']]) { const i = take(on(n)) ?? take(() => true); this.items.push({ i, kind }); }
  },
  /** E beside the counter. True if there was something to do. */
  useStore(p) {
    const s = this.store; if (dist(DESK, p) > 2.4 || s.open) return false; const bring = s.got.filter(k => !s.put.includes(k)); if (!bring.length) { this.emit('tell', { id: p.id, msg: both('Her counter. Four things are missing from it.', '彼女の売り場。足りないものが四つある。') }); return true; }
    s.put.push(...bring); this.emit('laid', { id: p.id, n: s.put.length, x: DESK.x, z: DESK.z }); if (s.put.length >= HERS.length) { s.open = this.env.exit = true; this.emit('shutter', { id: p.id }); this.speak('taxi', { wait: 2.5, over: true }); if (this.ghost.mode === 'pose') this.wander(); } return true;
  },
  tickStore(dt) {
    const s = this.store, g = this.ghost; if (s.dark > 0) { const was = s.dark; s.dark = Math.max(0, was - dt); if (!s.moved && s.dark < CLOSE.dark * .5) { s.moved = true; this.standIn(); } if (!s.dark) this.emit('lightsOn'); return; }
    if ((s.next -= dt) > 0) return; s.next = CLOSE.every + this.rand() * CLOSE.spread - 9 * this.anger; s.dark = CLOSE.dark; s.moved = false; this.emit('chime', { s: CLOSE.dark });
    if (['approach', 'hunt'].includes(g.mode)) { const t = this.players.get(g.target); if (t) t.cool = Math.max(t.cool, 6); this.wander(); } // in the dark she has to begin again
  },
  /** While nobody can see, she takes a dummy's place. */
  standIn() {
    const s = this.store, g = this.ghost, up = this.up().filter(p => p.hide < 0); if (!['wander', 'wait', 'pose', 'banished'].includes(g.mode) || !up.length || (g.mode === 'banished' && g.timer > 3)) return;
    const who = up[Math.floor(this.rand() * up.length)], c = DOLLS.map((d, i) => i).filter(i => { const d = DOLLS[i], q = dist(d, who); return i !== s.doll && floor(d.z) === floor(who.z) && q > 5 && q < 17 && up.every(p => dist(p, d) > 4.2); }); if (!c.length) return; const best = c.filter(i => DOLLS[i].k === 0), i = (best.length ? best : c)[Math.floor(this.rand() * (best.length || c.length))], d = DOLLS[i];
    this.release(); s.doll = i; Object.assign(g, { mode: 'pose', timer: CLOSE.stands, x: d.x, z: d.z, yaw: d.yaw, path: [], bare: false, lonely: 0, ran: 0, lost: 0 });
  },
  /** She does not breathe, or blink. She waits for somebody to walk past. */
  tickPose(dt, up) {
    const g = this.ghost, s = this.store; for (const p of up) if (p.hide < 0 && p.cool <= 0 && dist(p, g) < (p.sprint ? CLOSE.near + 1.4 : CLOSE.near) && lineOfSight(g.x, g.z, p.x, p.z, this.env)) { s.doll = -1; this.emit('alive', { id: p.id, x: g.x, z: g.z }); return dist(p, g) < 1.75 ? this.startAsk(p) : this.approach(p); }
    if ((g.timer -= dt) < 0) { s.doll = -1; this.wander(); }
  },
  storeState() { const s = this.store; return { dk: r2(s.dark), ex: s.open ? 1 : 0, pt: s.put.map(k => LETTER[k]).join(''), gt: s.got.map(k => LETTER[k]).join(''), dl: this.ghost.mode === 'pose' ? s.doll : -1 }; },
};
