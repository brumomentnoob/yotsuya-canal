// Chapter four: her mother's house at Nagara, where every mirror is covered. South to north: the front path, the hall, six rooms, the back garden, the lane.
//   .  outside   h  corridor   r  room   d  sliding door   X  the lane behind the back gate
import { both } from './say.js';
import { MIRRORS, DESK, SPOTS, lineOfSight, findPath, floorY } from './map.js';
export const HOME = {
  MAP: [
    '########################',
    '###########XX###########',
    '###########XX###########',
    '####................####',
    '####................####',
    '####d#######d######d####',
    '####rrrr#rrrrrr#rrrr####',
    '####rrrrdrrrrrrdrrrr####',
    '####rrrr#rrrrrr#rrrr####',
    '#####d#####d#####d######',
    '##hhhhhhhhhhhhhhhhhhhh##',
    '##h##d#####d######d##h##',
    '##h#rrrr#rrrrrr#rrrr#h##',
    '##h#rrrrdrrrrrrdrrrr#h##',
    '##hdrrrr#rrrrrr#rrrrdh##',
    '##h##d#####d######d##h##',
    '##hhhhhhhhhhhhhhhhhhhh##',
    '##h##d#####d######d##h##',
    '##h#rrrr#rrrrrr#rrrr#h##',
    '##h#rrrrdrrrrrrdrrrr#h##',
    '##h#rrrr#rrrrrr#rrrr#h##',
    '##h##d#####d######d##h##',
    '##hhhhhhhhhhhhhhhhhhhh##',
    '###########d############',
    '###..................###',
    '###..................###',
    '####................####',
    '#########......#########',
    '#########......#########',
    '#########......#########',
    '#########......#########',
    '########################',
  ],
  COINS_NEEDED: 4, START: { x: 24, z: 60.4 }, PHONE: { x: -40, z: -40, r: .1 }, TAXI: { x: -60, z: -60 }, EXIT: { x: 24, z: 6 }, EXAM: null, BREAKERS: [], FIRE: [],
  /** Her mother's dressing table, the one mirror that was never covered: it has been turned to the wall. */
  DESK: { x: 27, z: 24.75, r: .5 },
  /** Low tables: x, z. */
  ISLES: [[26, 38], [12, 26], [36, 38], [24, 14]],
  /** Tall mirrors: [cell x, cell z, wall side]. Behind each the wall is hollow, and she knows it. */
  MIRRORS: [[6, 6, 0, -1], [10, 6, 0, -1], [17, 6, 0, -1], [7, 12, 0, -1], [10, 12, 0, -1], [17, 12, 0, -1], [7, 20, 0, 1], [13, 20, 0, 1], [17, 20, 0, 1], [2, 10, -1, 0], [21, 16, 1, 0], [8, 22, 0, 1]],
  /** Paper lamps on their cords: [cell x, cell z]. */
  LAMPS: [[5, 7], [11, 7], [17, 7], [5, 13], [11, 13], [17, 13], [5, 19], [11, 19], [17, 19], [4, 10], [11, 10], [18, 10], [4, 16], [11, 16], [18, 16], [4, 22], [11, 22], [18, 22], [2, 13], [21, 13], [2, 19], [21, 19]],
};
/** What is left of her, on paper, in the order it goes on the table. */
export const PAPERS = ['snap', 'chart', 'custom', 'strip'], MARK = { snap: 'g', chart: 'r', custom: 't', strip: 'v' };
export const GLASS = { first: 15, every: 17, spread: 9, most: 5, look: 7.5, rest: 9, reach: 1.9, stay: 30, depth: 1.05 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100;

/** Mixed into Sim; only ever called in chapter four. */
export const home = {
  freshHome() { return { next: GLASS.first, open: new Set(), in: -1, got: [], put: [], called: false, named: false }; },
  stockHome(last) {
    const all = this.mixed(SPOTS.length, [...(last?.it || []), ...(last?.sw || [])]), take = ok => { const k = all.findIndex(ok); return k < 0 ? undefined : all.splice(k, 1)[0]; }, third = n => i => Math.min(2, Math.floor((SPOTS[i].z - 10) / 12.7)) === n, apart = i => this.items.every(o => dist(SPOTS[o.i], SPOTS[i]) > 9);
    [0, 1, 2, this.rand() < .5 ? 0 : 2].forEach((n, k) => { const f = third(n), i = take(i => f(i) && apart(i)) ?? take(f) ?? take(() => true); this.items.push({ i, kind: PAPERS[k] }); }); { const k = this.items.map(o => o.kind); for (let i = 3; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [k[i], k[j]] = [k[j], k[i]]; } this.items.forEach((o, i) => { o.kind = k[i]; }); } // spread through the house, and never the same paper in the same part
    for (const [n, kind] of [[2, 'candy'], [0, 'candy'], [1, 'pomade']]) this.items.push({ i: take(third(n)) ?? take(() => true), kind });
  },
  mirrorAt(p) { let b = -1, d = GLASS.reach; MIRRORS.forEach((m, i) => { const q = dist({ x: m.x - m.dx * .5, z: m.z - m.dz * .5 }, p); if (this.home.open.has(i) && q < d) { d = q; b = i; } }); return b; },
  /** E: the papers on the table, or the cloth back over the glass. True if there was something to do. */
  useHome(p) {
    const s = this.home, i = s.called ? -1 : this.mirrorAt(p);
    if (i >= 0) { s.open.delete(i); const m = MIRRORS[i], in_ = s.in === i && this.ghost.mode === 'glass'; this.emit('cover', { id: p.id, i, x: m.x, z: m.z, in: in_ ? 1 : 0 }); if (in_) this.intoGlass(GLASS.rest); return true; }
    if (dist(DESK, p) > 2.1 || s.named) return false; const bring = s.got.filter(k => !s.put.includes(k)); if (!bring.length) { this.emit('tell', { id: p.id, msg: s.called ? both('She knows you are here. Wait for the question.', '彼女は、もう気づいている。問いかけを待つこと。') : both('Her mother\'s dressing table. Four papers would lie here, side by side.', '母の鏡台。ここに、四枚の紙を並べられる。') }); return true; }
    s.put.push(...bring); this.emit('laid', { id: p.id, n: s.put.length, x: DESK.x, z: DESK.z }); if (s.put.length >= PAPERS.length) this.lastAsk(p); return true;
  },
  /** Her name is whole again. Every cloth in the house comes down, and she comes to ask once more. */
  lastAsk(p) {
    const s = this.home, g = this.ghost; s.called = true; MIRRORS.forEach((_, i) => s.open.add(i)); this.emit('unveil', { id: p.id });
    if (['ask', 'approach', 'hunt'].includes(g.mode)) return; const c = MIRRORS.map((m, i) => [dist(m, p), i]).filter(([d]) => d > 3).sort((a, b) => a[0] - b[0])[0]; this.release(); Object.assign(g, { mode: 'glass', timer: 4.5, bare: false }); this.stepBehind(c[1]);
  },
  stepBehind(i) { const m = MIRRORS[i], g = this.ghost; this.home.in = i; Object.assign(g, { x: m.x + m.dx * GLASS.depth, z: m.z + m.dz * GLASS.depth, yaw: Math.atan2(-m.dx, -m.dz), path: [] }); },
  /** Gone from the rooms. For as long as t she is nowhere; after that, in whichever glass is bare. */
  intoGlass(t = 0) { const g = this.ghost, s = this.home; this.release(); s.in = -1; Object.assign(g, { mode: 'glass', timer: t, path: [], bare: false, lonely: 0, ran: 0, lost: 0 }); },
  stepOut() { const s = this.home, g = this.ghost, m = MIRRORS[s.in]; this.emit('stepout', { i: s.in, x: m.x, z: m.z }); s.in = -1; Object.assign(g, { x: m.x - m.dx * .75, z: m.z - m.dz * .75 }); this.wander(); if (s.called) { const p = this.nearestUp(); if (p) this.approach(p); } },
  nearestUp() { return this.up().filter(p => p.hide < 0).sort((a, b) => dist(a, this.ghost) - dist(b, this.ghost))[0]; },
  tickHome(dt) {
    const s = this.home, g = this.ghost; if (s.called) return; if ((s.next -= dt) > 0) return; s.next = GLASS.every + this.rand() * GLASS.spread - 7 * this.anger; if (s.open.size >= GLASS.most) return;
    const up = this.up(), c = MIRRORS.map((m, i) => i).filter(i => !s.open.has(i) && up.every(p => dist(MIRRORS[i], p) > 2.6)), near = c.filter(i => up.some(p => dist(MIRRORS[i], p) < 15)), l = near.length && this.rand() < .7 ? near : c; if (!l.length) return; const i = l[Math.floor(this.rand() * l.length)]; s.open.add(i); this.emit('slip', { i, x: MIRRORS[i].x, z: MIRRORS[i].z }); void g;
  },
  tickGlass(dt, up) {
    const s = this.home, g = this.ghost; if (s.in < 0) { if ((g.timer -= dt) > 0 || !s.open.size) return; const c = [...s.open].map(i => [Math.min(...up.map(p => dist(MIRRORS[i], p))) + this.rand() * 5, i]).sort((a, b) => a[0] - b[0])[0]; this.stepBehind(c[1]); g.timer = GLASS.look - 2.5 * this.anger; this.emit('inglass', { i: c[1], x: MIRRORS[c[1]].x, z: MIRRORS[c[1]].z }); return; }
    if (!s.open.has(s.in)) return this.intoGlass(GLASS.rest); const m = MIRRORS[s.in], f = { x: m.x - m.dx * .6, z: m.z - m.dz * .6 }; for (const p of up) if (p.hide < 0 && dist(p, m) < 8 && this.facing(p, m) > .85 && lineOfSight(p.x, p.z, f.x, f.z, this.env)) p.dread = Math.min(99, p.dread + 6 * dt); // do not stand there looking
    if ((g.timer -= dt) <= 0) this.stepOut();
  },
  /** Nobody about: she goes back in by the nearest bare glass. */
  goIn() { const g = this.ghost, s = this.home, c = [...s.open].map(i => { const m = MIRRORS[i]; return [dist(m, g), i, findPath(g.x, g.z, m.x - m.dx * .9, m.z - m.dz * .9, this.env)]; }).filter(q => q[2]).sort((a, b) => a[0] - b[0])[0]; if (!c) return false; if (c[0] < 1.6) { const m = MIRRORS[c[1]]; this.emit('stepin', { i: c[1], x: m.x, z: m.z }); this.intoGlass(6); return true; } g.path = c[2]; return true; },
  /** The fourth answer. */
  sayName(p) {
    const s = this.home, g = this.ghost; s.named = this.env.exit = true; g.ask = null; Object.assign(g, { mode: 'rest', timer: 9, target: null, path: [], bare: false }); for (const o of this.players.values()) { o.dread = Math.min(o.dread, 20); o.marked = 0; } this.emit('named', { id: p.id, x: g.x, z: g.z });
  },
  homeState() { const s = this.home; let ub = 0; for (const i of s.open) ub |= 1 << i; return { ub, mi: s.in, ex: s.named ? 1 : 0, pt: s.put.map(k => MARK[k]).join(''), gt: s.got.map(k => MARK[k]).join(''), cd: s.called ? 1 : 0 }; },
};
void floorY;
