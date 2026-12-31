// Chapter four: the hermitage on Snake Mountain, in deep snow. South to north: the path up, the hermitage, her grave, the pass.
//   .  snow   e  veranda   r  room   d  sliding door   %  a wall of the house   #  bamboo and rock
import { ALTAR, walkCells, centre, tileAt, findPath, lineOfSight } from './map.js';
export const MOUNTAIN = {
  MAP: [
    '########################',
    '##########XXXX##########',
    '##########XXXX##########',
    '########........########',
    '######............######',
    '#####....##..##....#####',
    '####...####..####...####',
    '###...##........##...###',
    '###..##..........##..###',
    '###..#............#..###',
    '###..##..........##..###',
    '###...###......###...###',
    '####................####',
    '###..................###',
    '###..eeeeeeeeeeeeee..###',
    '###..e%%%d%%%%d%%%e..###',
    '###..e%rrrrr%rrrr%e..###',
    '###..e%rrrrrdrrrr%e..###',
    '###..e%rrrrr%rrrr%e..###',
    '###..e%%d%%%%%d%%%e..###',
    '###..e%rrrr%rrrrr%e..###',
    '###..edrrrrdrrrrrde..###',
    '###..e%rrrr%rrrrr%e..###',
    '###..e%%%d%%%%d%%%e..###',
    '###..eeeeeeeeeeeeee..###',
    '###..................###',
    '####..##........##..####',
    '####..###......###..####',
    '#####....##..##....#####',
    '######............######',
    '##########....##########',
    '########################',
  ],
  GATE_Z: 6, GATE_X: 24, SEALS_NEEDED: 4, START: { x: 24, z: 60.6 }, WELL: { x: -60, z: -60, r: .1 }, OFUDA_CELLS: [], BRAZIERS: [], BELL: null, ALTAR: { x: 24, z: 17.6, r: .62 },
  /** Old gravestones, each as wide as it is. */
  POSTS: [[18, 16], [30, 16], [18, 20], [30, 20], [20, 22], [28, 22], [8, 16], [40, 16], [8, 24], [40, 24], [8, 36], [40, 36], [8, 46], [40, 46], [14, 8], [34, 8], [18, 58], [30, 58], [12, 57.6], [36, 57.6]].map(([x, z]) => ({ x, z, r: .34 })),
  PROPS: [], hide: { gap: 5, max: 13, from: 4, out: 'e' },
};
export const THINGS = [{ en: "Oiwa's comb", ja: 'お岩の櫛' }, { en: "Iemon's confession", ja: '伊右衛門の告白' }, { en: 'the last page', ja: '最後の一枚' }, { en: 'her name tablet', ja: 'お岩の位牌' }];
export const SNOW = { first: 26, every: 40, spread: 12, blow: 9, fresh: 36, step: .95, smell: 5.2, calls: 3, gap: 2.4, near: 3.2, from: 13, pace: 1.12 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100;

/** Mixed into Sim; only ever called in chapter four. */
export const mountain = {
  freshSnow() { return { next: SNOW.first, blow: 0, trail: new Map(), hand: [], put: [], calls: 0, last: -9, named: false }; },
  atGrave(p) { return dist(ALTAR, p) < 2.5; },
  /** Once all four are laid down: her name, three times, while she walks up to you. */
  callHer(p) {
    const s = this.snow, g = this.ghost; if (s.named || s.put.length < 4 || !this.atGrave(p) || this.t - s.last < SNOW.gap) return; s.last = this.t; s.calls++;
    if (s.calls === 1) { const c = walkCells.map(([a, b]) => centre(a, b)).filter(q => Math.abs(dist(q, ALTAR) - SNOW.from) < 3.5 && this.up().every(o => dist(o, q) > 7)), seen = c.filter(q => lineOfSight(q.x, q.z, p.x, p.z)), l = seen.length ? seen : c, q = l[Math.floor(this.rand() * l.length)]; if (q) Object.assign(g, { x: q.x, z: q.z }); }
    this.emit('called', { id: p.id, n: s.calls, x: p.x, z: p.z });
    if (s.calls >= SNOW.calls) { s.named = this.gateOpen = true; Object.assign(g, { mode: 'rest', timer: 7, target: null, path: [] }); this.emit('named', { x: g.x, z: g.z }); this.emit('gate'); return; }
    Object.assign(g, { mode: 'come', target: p.id, path: [], repath: 0, notice: 0, calm: 0 });
  },
  tickSnow(dt) {
    const s = this.snow; if (s.blow > 0) s.blow = Math.max(0, s.blow - dt); else if ((s.next -= dt) <= 0) { s.next = SNOW.every + this.rand() * SNOW.spread; s.blow = SNOW.blow; s.trail.clear(); this.emit('squall', { s: SNOW.blow }); }
    for (const p of this.players.values()) { if (p.state !== 'up' || p.hide >= 0 || tileAt(p.x, p.z) !== '.' || s.blow > 0) continue; let l = s.trail.get(p.id); if (!l) s.trail.set(p.id, l = []); const e = l.at(-1); if (!e || dist(e, p) > SNOW.step) l.push({ x: p.x, z: p.z, t: this.t }); while (l.length && this.t - l[0].t > SNOW.fresh) l.shift(); }
    if (s.calls > 0 && !s.named && !this.up().some(p => dist(p, ALTAR) < 6)) { s.calls = 0; this.emit('silent'); if (this.ghost.mode === 'come') { const p = this.up().find(p => p.hide < 0); p ? this.hunt(p) : this.calmDown(); } }
  },
  /** She looks down. If somebody has walked here, she goes the way they went. */
  sniff(dt) {
    const g = this.ghost, s = this.snow; if ((g.sniff = (g.sniff ?? 0) - dt) > 0) return; g.sniff = .45; let best = null;
    for (const [id, l] of s.trail) l.forEach((q, i) => { if (dist(q, g) < SNOW.smell && (!best || q.t > best.q.t)) best = { q, i, l, id }; });
    if (!best) { g.scent = null; return; } const to = best.l[Math.min(best.l.length - 1, best.i + 6)], way = findPath(g.x, g.z, to.x, to.z, { water: true }); if (way?.length) g.path = way; if (g.scent !== best.id) { g.scent = best.id; this.emit('tracks', { id: best.id, x: r2(g.x), z: r2(g.z) }); }
  },
  tickCome(dt) {
    const g = this.ghost, near = this.up().filter(p => p.hide < 0).sort((a, b) => dist(a, g) - dist(b, g))[0]; if (!near) return; if ((g.repath -= dt) < 0) { g.repath = .4; g.path = findPath(g.x, g.z, near.x, near.z, {}) || []; } if (lineOfSight(g.x, g.z, near.x, near.z) && dist(near, g) < 3) g.path = [{ x: near.x, z: near.z }];
    this.stride(dt, SNOW.pace); if (dist(near, g) < .95) { this.snow.calls = 0; this.down(near, 'caught'); }
  },
  snowState() { const s = this.snow; return { sn: r2(s.blow), pt: s.put.join(''), hd: s.hand.join(''), cl: s.calls, nm: s.named ? 1 : 0, sc: this.ghost.scent ?? null }; },
};
