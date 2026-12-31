// Chapter five, the last: the Saeki clinic on the night it happened, in 1968. She is on the table and her face is still her own.
//   .  yard   h  corridor   r  room   d  sliding door   D  the theatre's double door   X  the front steps, where somebody is waiting
import { both } from './say.js';
import { MIRRORS, SPOTS, DOORS, walkCells, centre, tileAt, resolve, lineOfSight, findPath } from './map.js';
export const WARD = {
  MAP: [
    '########################',
    '##########XXXX##########',
    '##########XXXX##########',
    '##hhhhhhhhhhhhhhhhhhhh##',
    '##hhhhhhhhhhhhhhhhhhhh##',
    '##hhhhhhhhhhhhhhhhhhhh##',
    '##h#####d##hh##d#####h##',
    '##h#rrrrrr#hh#rrrrrr#h##',
    '##h#rrrrrrdhhdrrrrrr#h##',
    '##h#rrrrrr#hh#rrrrrr#h##',
    '##h##d#####hh#####d##h##',
    '##hhhhhhhhhhhhhhhhhhhh##',
    '##h##d############d##h##',
    '##h#rrr#rrrrrrrr#rrr#h##',
    '##h#rrr#rrrrrrrr#rrr#h##',
    '##hdrrr#rrrrrrrr#rrrdh##',
    '##h#rrr#rrrrrrrr#rrr#h##',
    '##h##d#####DD#####d##h##',
    '##hhhhhhhhhhhhhhhhhhhh##',
    '##h#####d##hh##d#####h##',
    '##h#rrrrrr#hh#rrrrrr#h##',
    '##h#rrrrrrdhhdrrrrrr#h##',
    '##h#rrrrrr#hh#rrrrrr#h##',
    '##h##d#####hh#####d##h##',
    '##hhhhhhhhhhhhhhhhhhhh##',
    '###########dd###########',
    '###..................###',
    '####................####',
    '#########......#########',
    '#########......#########',
    '#########......#########',
    '########################',
  ],
  COINS_NEEDED: 3, START: { x: 24, z: 60.4 }, PHONE: { x: -40, z: -40, r: .1 }, TAXI: { x: -60, z: -60 }, EXIT: { x: 24, z: 6 }, EXAM: null, BREAKERS: [], FIRE: [],
  /** The operating table, and the desk at the front. */
  DESK: { x: 24, z: 29.4, r: .62 }, ISLES: [[13, 8.2], [35, 8.2]],
  /** Wash-hand mirrors: [cell x, cell z, wall side]. */
  MIRRORS: [[8, 11, 0, 1], [15, 11, 0, 1], [9, 11, 0, -1], [17, 11, 0, -1], [2, 8, -1, 0], [21, 14, 1, 0], [2, 20, -1, 0], [21, 21, 1, 0], [7, 18, 0, -1], [16, 18, 0, -1], [11, 7, -1, 0], [6, 24, 0, 1], [17, 24, 0, 1], [6, 5, 0, 1], [17, 5, 0, 1]],
  LAMPS: [[4, 4, 1], [9, 4, 1], [14, 4, 1], [19, 4, 1], [2, 8, 0], [21, 8, 0], [11.5, 8, 0], [6, 8, 1], [16, 8, 1], [5, 11, 1], [11, 11, 1], [18, 11, 1], [2, 14, 0], [21, 14, 0], [5, 14, 0], [18, 14, 0], [4, 18, 1], [12, 18, 1], [19, 18, 1], [2, 21, 0], [21, 21, 0], [11.5, 21, 0], [6, 21, 1], [16, 21, 1], [5, 24, 1], [12, 24, 1], [18, 24, 1]],
};
export const TABLE = { x: 24, z: 29.4, yaw: Math.PI / 2 }, BESIDE = { x: 24.95, z: 30.3 };
export const LEAD = { reach: 2, slip: 3.7, pace: 3.05, gap: 1.0 }, GLASS5 = { near: 2.6, sees: 10, hold: 7, rest: 34 };
/** What he says and what she says: words, seconds, English. */
export const HIS = { first: [['次の患者さん、どうぞ。', 2.4, 'Next patient, please.']], hunt: [['手術の途中です。出て行きなさい。', 3.4, 'We are in the middle of an operation. Leave.']], fetch: [['動かないで。すぐ、終わります。', 3.3, 'Keep still. It will soon be over.']], lost: [['次の患者さん、どうぞ。', 2.4, 'Next patient, please.']], held: [['その鏡を、どけなさい！', 2.5, 'Take that mirror away!']], caught: [['きれいになりますよ。', 2.1, 'You will be beautiful.']] };
export const HERS5 = { free: [['帰りたい。', 1.3, 'I want to go home.']], slip: [['手を、離さないで。', 1.8, 'Do not let go of my hand.']], mother: [['お母さん！', 1.4, 'Mother!']], guard: [['わたし、きれい？', 2.1, 'Am I pretty?']] };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100;

/** Mixed into Sim; only ever called in chapter five. */
export const ward = {
  freshWard() { return { open: false, free: false, table: true, x: TABLE.x, z: TABLE.z, yaw: TABLE.yaw, by: null, path: [], repath: 0, moved: 0, cool: MIRRORS.map(() => 0), i: -1, say: 0, sheSays: 0, seen: false, rushed: 0 }; },
  stockWard(last) {
    const all = this.mixed(SPOTS.length, last?.it || []), band = i => SPOTS[i].z < 22 ? 0 : SPOTS[i].z < 38 ? 1 : 2, take = ok => { const k = all.findIndex(ok); return k < 0 ? undefined : all.splice(k, 1)[0]; }; // one in each part of the building, never close together
    for (const n of [0, 1, 2]) this.items.push({ i: take(i => band(i) === n && this.items.every(o => dist(SPOTS[o.i], SPOTS[i]) > 12)) ?? take(i => band(i) === n) ?? take(() => true), kind: 'slip' });
  },
  girl() { return this.ward; },
  words5(who, k, over = 0) { const w = this.ward, L = (who ? HERS5 : HIS)[k], f = who ? 'sheSays' : 'say'; if (!L || (w[f] > 0 && !over)) return; w[f] = L[0][1] + 5; const at = who ? k === 'guard' ? this.ghost : w : this.ghost; this.emit('line', { w: who, k, x: r2(at.x), z: r2(at.z) }); },
  useWard(p) {
    const w = this.ward, d = DOORS.filter(q => q.main).some(q => dist(q, p) < 2.8);
    if (!w.open && d) { if (this.coins < 3) { this.emit('tell', { id: p.id, msg: both(`The theatre is locked while the red lamp is on. She signed a paper to stop this, and somebody tore it up. ${3 - this.coins} pieces still missing.`, `赤い灯がついている間、手術室は開かない。彼女は中止願いを書いた。誰かがそれを破った。あと${3 - this.coins}片。`) }); return true; } w.open = true; this.env.lock = false; this.emit('theatre', { id: p.id, x: 24, z: 35 }); if (this.ghost.mode === 'dormant') this.ghost.timer = Math.min(this.ghost.timer, 4); return true; }
    if (w.open && w.by !== p.id && dist(w, p) < LEAD.reach && !(w.by && this.players.get(w.by)?.state === 'up')) { w.by = p.id; w.slack = 0; if (w.table) Object.assign(w, { table: false, ...BESIDE }); const g = this.ghost; if (g.mode === 'lead') { this.wander(); g.path = []; this.hunt(p); } this.emit('hand', { id: p.id, x: r2(w.x), z: r2(w.z), first: w.free ? 0 : 1 }); if (!w.free) { w.free = true; this.env.exit = true; this.words5(1, 'free', 1); } return true; }
    return false;
  },
  letGo(why) { const w = this.ward; if (!w.by) return; const id = w.by; w.by = null; w.path = []; this.emit('slipped', { id, why, x: r2(w.x), z: r2(w.z) }); this.words5(1, 'slip', 1); },
  walkGirl(dt, to, speed, gap) {
    const w = this.ward, d = dist(w, to); w.moved = 0; if (d < gap) return; let n = to; if (!lineOfSight(w.x, w.z, to.x, to.z, this.env) || d > 3) { if ((w.repath -= dt) < 0 || !w.path.length) { w.repath = .4; w.path = findPath(w.x, w.z, to.x, to.z, this.env) || []; } while (w.path.length > 1 && dist(w.path[0], w) < .45) w.path.shift(); n = w.path[0] || to; } else w.path = [];
    const k = Math.min(speed * dt, Math.max(0, dist(w, n) - (n === to ? gap * .9 : 0))), a = Math.atan2(n.x - w.x, n.z - w.z), [x, z] = resolve(w.x + Math.sin(a) * k, w.z + Math.cos(a) * k, .24, this.env); w.moved = Math.hypot(x - w.x, z - w.z) / dt; w.x = x; w.z = z; w.yaw = a;
  },
  tickWard(dt) {
    const w = this.ward, g = this.ghost, p = this.players.get(w.by); w.say = Math.max(0, w.say - dt); w.sheSays = Math.max(0, w.sheSays - dt); w.cool = w.cool.map(v => Math.max(0, v - dt)); if (w.by && (!p || p.state !== 'up')) this.letGo('fell');
    if (w.by && p.hide >= 0) { w.x = p.x; w.z = p.z; w.in = true; } else { w.in = false; if (w.by) { this.walkGirl(dt, p, LEAD.pace, LEAD.gap); w.yaw = Math.atan2(p.x - w.x, p.z - w.z); const d = dist(w, p); w.slack = d > LEAD.slip ? (w.slack || 0) + dt : 0; if (w.slack > .35) this.letGo('far'); } }
    if (w.free && !w.seen && w.z < 13) { w.seen = true; this.words5(1, 'mother', 1); this.emit('mother', { x: 24, z: 3 }); } void g;
  },
  /** Is there a glass beside him, and somebody he is hurting in front of it? */
  mirrorHelp() {
    const g = this.ghost, w = this.ward, near = this.up().some(p => p.hide < 0 && dist(p, g) < GLASS5.sees) || (w.by && dist(w, g) < GLASS5.sees); if (!near) return false; const i = MIRRORS.findIndex((m, i) => w.cool[i] <= 0 && dist({ x: m.x - m.dx * .5, z: m.z - m.dz * .5 }, g) < GLASS5.near && lineOfSight(g.x, g.z, m.x - m.dx * .6, m.z - m.dz * .6, this.env)); if (i < 0) return false;
    w.cool = w.cool.map((v, k) => k === i ? GLASS5.hold + GLASS5.rest : Math.max(v, GLASS5.hold + 5)); w.i = i; Object.assign(g, { mode: 'held', timer: GLASS5.hold, path: [], target: null }); const m = MIRRORS[i]; g.yaw = Math.atan2(m.x - g.x, m.z - g.z); this.emit('guard', { i, x: r2(g.x), z: r2(g.z) }); this.words5(1, 'guard', 1); return true;
  },
  tickSaeki(dt) {
    const g = this.ghost, w = this.ward, up = this.up(); if (!up.length) return; const out = up.filter(p => p.hide < 0);
    if (g.mode === 'search') return this.tickSearch(dt, 2.1 + .5 * this.anger);
    if (g.mode === 'held') { if ((g.timer -= dt) < 0) { this.wander(); g.shy = 5; w.i = -1; const c = walkCells.map(([a, b]) => centre(a, b)).filter(c => up.every(p => dist(p, c) > 14)), q = c[Math.floor(this.rand() * c.length)]; if (q) g.path = findPath(g.x, g.z, q.x, q.z, this.env) || []; } return; }
    if (['dormant', 'banished', 'feast'].includes(g.mode)) { if ((g.timer -= dt) > 0) return; if (g.mode === 'dormant') { const c = walkCells.map(([a, b]) => centre(a, b)).filter(c => tileAt(c.x, c.z) === 'h' && up.every(p => dist(p, c) > 15)), q = c[Math.floor(this.rand() * c.length)]; if (q) Object.assign(g, { x: q.x, z: q.z }); this.emit('first'); this.words5(0, 'first', 1); } this.wander(); g.shy = 3; return; }
    const loose = w.free && !w.by && !w.table && !w.in;
    if (g.mode === 'lead') { // back to the table with her
      if (w.by) return this.wander(); const c = out.find(p => dist(p, g) < 1.2 && lineOfSight(g.x, g.z, p.x, p.z, this.env)); if (c) return this.hunt(c); if ((g.repath -= dt) < 0) { g.repath = .8; g.path = findPath(g.x, g.z, BESIDE.x, BESIDE.z, this.env) || []; } this.stride(dt, 1.35); this.walkGirl(dt, g, 1.7, .9); w.yaw = Math.atan2(g.x - w.x, g.z - w.z); if (dist(g, BESIDE) < 1.3) { Object.assign(w, { table: true, x: TABLE.x, z: TABLE.z, yaw: TABLE.yaw }); this.emit('table', { x: TABLE.x, z: TABLE.z }); this.wander(); g.shy = 6; } return;
    }
    if (g.mode === 'hunt' || g.mode === 'fetch') if (this.mirrorHelp()) return;
    let best = null, bn = 0; if (g.mode !== 'hunt') for (const p of out) { const d = dist(p, g), los = lineOfSight(g.x, g.z, p.x, p.z, this.env), n = (los && d < (p.light ? 11 : 4.5) + 3 * this.anger ? (p.light ? .42 : .16) * (p.moving ? 1.2 : .7) * (1 + this.anger) : 0) + (p.sprint && d < 9 ? .4 : 0); if (n > bn) { bn = n; best = p; } }
    if (g.mode !== 'hunt') {
      g.shy = Math.max(0, (g.shy || 0) - dt); if (g.shy > 0) best = null; g.notice = Math.min(1, Math.max(0, (g.notice || 0) + (best ? bn : -.25) * dt)); if (g.notice >= 1) { g.notice = 0; this.words5(0, 'hunt', 1); return this.hunt(best); }
      if ((g.mutter = (g.mutter ?? 9) - dt) < 0) { g.mutter = 13 + this.rand() * 10; if (up.some(p => dist(p, g) < 16)) this.words5(0, 'first'); }
      if (loose) { if (g.mode !== 'fetch') { g.mode = 'fetch'; g.repath = 0; this.words5(0, 'fetch', 1); this.emit('fetch', { x: r2(w.x), z: r2(w.z) }); } if ((g.repath -= dt) < 0) { g.repath = .5; g.path = findPath(g.x, g.z, w.x, w.z, this.env) || []; } if (dist(g, w) < 2.9 && lineOfSight(g.x, g.z, w.x, w.z, this.env)) g.path = [{ x: w.x, z: w.z }]; this.stride(dt, 2.0 + .4 * this.anger); if (dist(g, w) < 1.3) { g.mode = 'lead'; g.repath = 0; this.emit('taken5', { x: r2(w.x), z: r2(w.z) }); } return; } if (g.mode === 'fetch') this.wander();
      if (!g.path.length) { const who = up[Math.floor(this.rand() * up.length)], c = walkCells.map(([a, b]) => centre(a, b)).filter(c => { const d = dist(c, who); return tileAt(c.x, c.z) !== '.' && d > 3 && d < 20 - 6 * this.anger; }), q = c[Math.floor(this.rand() * c.length)] || who; g.path = findPath(g.x, g.z, q.x, q.z, this.env) || []; }
      return this.stride(dt, 1.4 + .5 * this.anger);
    }
    const p = this.players.get(g.target); if (!p || p.state !== 'up') return this.wander(); const d = dist(p, g), los = lineOfSight(g.x, g.z, p.x, p.z, this.env); g.lost = los ? 0 : g.lost + dt;
    if (g.lost > 3 - this.anger || (!p.light && !p.moving && d > 4 && g.lost > .8)) { this.emit('lostTrail', { id: p.id }); this.words5(0, 'lost', 1); this.wander(); g.shy = 5; const q = walkCells.map(([a, b]) => centre(a, b)).filter(c => dist(c, p) > 14), c = q[Math.floor(this.rand() * q.length)]; if (c) g.path = findPath(g.x, g.z, c.x, c.z, this.env) || []; return; }
    this.chase(p, los, dt); this.stride(dt, 2.5 + .45 * this.anger); if (dist(p, g) < .95) { this.down(p, 'caught'); if (g.mode === 'feast') this.words5(0, 'caught', 1); }
  },
  wardState() { const w = this.ward; let mc = 0; w.cool.forEach((v, i) => { if (v > 0) mc |= 1 << i; }); return { op: w.open ? 1 : 0, lk: w.open ? 0 : 1, ex: w.free ? 1 : 0, gx: r2(w.x), gz: r2(w.z), gw: r2(w.yaw), gt: w.table ? 1 : 0, gh: w.by, gi: w.in ? 1 : 0, gm: r2(w.moved || 0), mi: w.i, mc }; },
};
