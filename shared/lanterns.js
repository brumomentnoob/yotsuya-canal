// Chapter five, the last: the night the dead go home. Her lantern has to float down the canal to the sea, and the man who put her in it has come down from the mountain to blow it out.
//   .  bank   ~  canal   b  walkway over a sluice   r  room   d  sliding door   X  the shore beyond the river mouth
import { both } from './say.js';
import { walkCells, centre, tileAt, canStand, findPath, lineOfSight } from './map.js';
export const LANTERNS = {
  MAP: [
    '########################',
    '########XX#~~#XX########',
    '########XX#~~#XX########',
    '####.......~~.......####',
    '####.......~~.......####',
    '####..##...~~...##..####',
    '####.......bb.......####',
    '##..####...~~...####..##',
    '##..#rr#...~~...#rr#..##',
    '##..#rrd...~~...drr#..##',
    '##..#rr#.#.~~.#.#rr#..##',
    '##..####...~~...####..##',
    '##.........~~.........##',
    '##.........~~.........##',
    '##.........bb.........##',
    '##..####...~~...####..##',
    '##..#rr#.#.~~.#.#rr#..##',
    '##..drr#...~~...#rrd..##',
    '##..#rr#...~~...#rr#..##',
    '##..#rrd...~~...drr#..##',
    '##..####.#.~~.#.####..##',
    '##.........~~.........##',
    '##.........bb.........##',
    '##..####...~~...####..##',
    '##..#rrd...~~...drr#..##',
    '##..#rr#...~~...#rr#..##',
    '##..####...~~...####..##',
    '####.......~~.......####',
    '####.......~~.......####',
    '#####..............#####',
    '######............######',
    '########################',
  ],
  GATE_Z: 6, GATE_X: 24, SEALS_NEEDED: 3, START: { x: 24, z: 60.2 }, WELL: { x: -60, z: -60, r: .1 }, POSTS: [[20.6, 59.4], [27.4, 59.4], [16.8, 6.8], [31.2, 6.8]].map(([x, z]) => ({ x, z, r: .3 })), OFUDA_CELLS: [], BRAZIERS: [], BELL: null, ALTAR: null,
  PROPS: [], hide: { gap: 6.5, max: 13, from: 3, out: '.' },
};
/** The three gates across the water, from the south. */
export const SLUICES = [45, 29, 13].map(z => ({ x: 24, z }));
export const BOAT = { from: 56.6, x: 24, near: 9, pace: .92, stop: 1.7, reach: 3.1, out: 6.4 };
export const CRANK = { reach: 3.4, time: 4.2 }, HANDS = { edge: 2.7, near: 9, hold: 8, rest: 12 }, SNUFF = { reach: 3.2, time: 2.3 };
/** What he says: words, seconds, English. Recorded one by one. */
export const HIS = { first: [['その灯を、消せ。', 2.2, 'Put out that light.']], hunt: [['そこか、お岩……！', 2.4, 'There you are, Oiwa...!'], ['見るな。わしを、見るな。', 3, 'Do not look at me. Do not look.']], snuff: [['消えろ。消えてしまえ。', 2.6, 'Go out. Go out, and be gone.']], held: [['放せ！お岩、放してくれ！', 2.8, 'Let go! Oiwa, let me go!']], lost: [['どこだ……。', 1.6, 'Where...']], caught: [['お前も、川へ流してやる。', 2.8, 'You can go in the river too.']] };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100, shore = o => { const d = Math.min(...[-1, 1].map(s => Math.abs(o.x - (24 + s * 2)))); return d + (tileAt(24.5, o.z) === '~' ? 0 : 3); };

/** Mixed into Sim; only ever called in chapter five. */
export const lanterns = {
  freshBoat() { return { z: BOAT.from, lit: true, move: false, gates: [0, 1, 2].map(() => ({ fit: false, k: 0 })), hands: 0, held: 0, out: false, say: 0 }; },
  boatAt() { return { x: BOAT.x, z: this.boat.z }; },
  sluiceAt(p) { return SLUICES.findIndex(q => dist(q, p) < CRANK.reach); },
  useBoat(p) {
    const b = this.boat, i = this.sluiceAt(p); if (!b.lit && dist(this.boatAt(), p) < BOAT.reach) { b.lit = true; this.emit('relit', { id: p.id, x: BOAT.x, z: r2(b.z) }); return true; }
    if (i >= 0 && !b.gates[i].fit) { if (!this.held) { this.emit('tell', { id: p.id, msg: both('The windlass has no handle. There are three of them in the houses.', '巻き上げ機に、把手がない。町のどこかに三本ある。') }); return true; } this.held--; this.seals++; b.gates[i].fit = true; this.emit('fit', { id: p.id, i, x: 24, z: SLUICES[i].z }); return true; }
    return i >= 0 && b.gates[i].k < 1; // hold E to turn it
  },
  tickBoat(dt) {
    const b = this.boat, up = this.up(); b.hands = Math.max(0, b.hands - dt); b.say = Math.max(0, b.say - dt);
    b.gates.forEach((g, i) => { g.by = 0; if (!g.fit || g.k >= 1) return; const n = up.filter(p => p.hold && p.hide < 0 && dist(SLUICES[i], p) < CRANK.reach).length; g.by = n; if (n) { const was = Math.floor(g.k * 5); g.k = Math.min(1, g.k + dt / CRANK.time * (1 + .5 * (n - 1))); if (Math.floor(g.k * 5) !== was) this.emit('crank', { i, x: 24, z: SLUICES[i].z, k: r2(g.k) }); this.noise = { x: 22, z: SLUICES[i].z, t: this.t }; if (g.k >= 1) this.emit('sluice', { i, x: 24, z: SLUICES[i].z, n: b.gates.filter(q => q.k >= 1).length }); } });
    const near = up.some(p => p.hide < 0 && dist(p, this.boatAt()) < BOAT.near), stop = SLUICES.some((s, i) => b.gates[i].k < 1 && b.z - s.z > 0 && b.z - s.z < BOAT.stop); b.move = b.lit && near && !stop && !b.out; if (b.move) b.z -= BOAT.pace * dt; b.wait = stop;
    if (b.z < BOAT.out && !b.out) { b.out = true; this.gateOpen = true; this.emit('sea', { x: BOAT.x, z: r2(b.z) }); this.emit('gate'); }
    if (b.out) b.z = Math.max(1.5, b.z - .5 * dt);
  },
  /** She cannot leave the water, but anybody beside it is hers. */
  herHands() {
    const b = this.boat, g = this.ghost; if (!b.lit || b.hands > 0 || !['hunt', 'seek', 'snuff'].includes(g.mode) || shore(g) > HANDS.edge) return false; const p = this.up().find(p => p.hide < 0 && shore(p) < HANDS.edge && dist(p, g) < HANDS.near); if (!p) return false;
    b.hands = HANDS.hold + HANDS.rest; Object.assign(g, { mode: 'held', timer: HANDS.hold, target: null, path: [], notice: 0 }); this.emit('hands', { id: p.id, x: r2(g.x), z: r2(g.z) }); this.hisWords('held', 1); return true;
  },
  hisWords(k, over = 0) { const b = this.boat, l = HIS[k]; if (!l || (b.say > 0 && !over)) return; const i = Math.floor(this.rand() * l.length); b.say = l[i][1] + 5; this.emit('his', { k, i, x: r2(this.ghost.x), z: r2(this.ghost.z) }); },
  /** The nearest place on either bank to stand over the boat. */
  bank(from) { const b = this.boat; let best = null, bd = 1e9; for (const [cx, cz] of walkCells) { const c = centre(cx, cz), d = Math.hypot(c.x - BOAT.x, c.z - b.z); if (d > 3.9 || !'.b'.includes(tileAt(c.x, c.z))) continue; const q = dist(c, from) * .3 + d; if (q < bd) { bd = q; best = c; } } return best; },
  tickIemon(dt) {
    const g = this.ghost, b = this.boat, up = this.up(); if (!up.length) return; const out = up.filter(p => p.hide < 0);
    if (g.mode === 'search') return this.tickSearch(dt, 2.2 + .6 * this.anger);
    if (g.mode === 'dormant' || g.mode === 'banished' || g.mode === 'feast') { if ((g.timer -= dt) > 0) return; if (g.mode === 'dormant') { const c = walkCells.map(([a, q]) => centre(a, q)).filter(c => c.z < 26 && tileAt(c.x, c.z) === '.' && up.every(p => dist(p, c) > 15)), q = c[Math.floor(this.rand() * c.length)]; if (q) Object.assign(g, { x: q.x, z: q.z }); this.emit('first'); this.hisWords('first', 1); } this.calmDown(); g.wait = 9; return; }
    if (g.mode === 'held') { if ((g.timer -= dt) < 0) { this.calmDown(); g.wait = 9; g.shy = 11 - 5 * this.anger; g.path = this.away(up[0]); } return; }
    if (this.herHands()) return;
    if (g.mode === 'snuff') { if ((g.timer -= dt) > 0) return; if (dist(g, this.boatAt()) < SNUFF.reach + 1 && b.lit && !b.out) { b.lit = false; this.emit('snuffed', { x: BOAT.x, z: r2(b.z) }); } this.calmDown(); g.wait = 16 - 5 * this.anger; g.path = this.away(this.boatAt()); return; }
    // whom does he see?
    let best = null, bn = 0; if (g.mode !== 'hunt') for (const p of out) { const d = dist(p, g), los = lineOfSight(g.x, g.z, p.x, p.z), n = (los && d < (p.lantern ? 12 : 5) + 3 * this.anger ? (p.lantern ? .4 : .15) * (p.moving ? 1.2 : .7) * (1 + this.anger) : 0) + (p.sprint && d < 9 ? .4 : 0); if (n > bn) { bn = n; best = p; } }
    if (g.mode === 'roam' || g.mode === 'seek') {
      g.shy = Math.max(0, (g.shy || 0) - dt); if (g.shy > 0) best = null; g.notice = Math.min(1, Math.max(0, g.notice + (best ? bn : -.25) * dt)); if (g.notice >= 1) return this.hunt(best); if ((g.mutter = (g.mutter ?? 9) - dt) < 0) { g.mutter = 12 + this.rand() * 10; if (up.some(p => dist(p, g) < 16)) this.hisWords(this.rand() < .5 ? 'first' : 'lost'); }
      g.wait = (g.wait ?? 8) - dt; if (g.mode === 'roam' && g.wait < 0 && b.lit && !b.out) { const q = this.bank(g); if (q) { g.mode = 'seek'; g.path = []; } }
      if (g.mode === 'seek') { if (!b.lit || b.out) { this.calmDown(); g.wait = 10; return; } if (dist(g, this.boatAt()) < SNUFF.reach) { g.mode = 'snuff'; g.timer = SNUFF.time; g.path = []; g.yaw = Math.atan2(BOAT.x - g.x, b.z - g.z); this.emit('snuffing', { x: r2(g.x), z: r2(g.z) }); this.hisWords('snuff', 1); return; } if ((g.repath = (g.repath || 0) - dt) < 0) { g.repath = 1.2; const q = this.bank(g); g.path = q && findPath(g.x, g.z, q.x, q.z, {}) || []; } return this.stride(dt, 1.75 + .7 * this.anger); }
      if (!g.path.length) { const heard = this.noise && this.t - this.noise.t < 5 ? this.noise : null, who = up[Math.floor(this.rand() * up.length)], c = walkCells.map(([a, q]) => centre(a, q)).filter(c => { const d = dist(c, who); return d > 3 && d < 19 - 6 * this.anger; }), q = heard || c[Math.floor(this.rand() * c.length)] || who; g.path = findPath(g.x, g.z, q.x, q.z, {}) || []; if (heard) this.noise = null; }
      return this.stride(dt, 1.5 + .6 * this.anger);
    }
    const p = this.players.get(g.target); if (!p || p.state !== 'up') return this.calmDown(); const d = dist(p, g), los = lineOfSight(g.x, g.z, p.x, p.z); g.lost = los ? 0 : g.lost + dt; g.chase = (g.chase || 0) + dt;
    if (g.lost > 3.2 - 1 * (1 - this.anger) || (!p.lantern && !p.moving && d > 4 && g.lost > .8)) { this.emit('lostTrail', { id: p.id }); this.hisWords('lost', 1); this.calmDown(); g.path = this.away(p); g.wait = 7; g.shy = 5; return; }
    if ((g.repath -= dt) < 0) { g.repath = .3; g.path = findPath(g.x, g.z, p.x, p.z, {}) || []; } if (los && d < 2.6 && canStand(tileAt((p.x + g.x) / 2, (p.z + g.z) / 2))) g.path = [{ x: p.x, z: p.z }]; this.stride(dt, 2.55 + .6 * this.anger); if (dist(p, g) < 1) { this.down(p, 'caught'); if (g.mode === 'feast') this.hisWords('caught', 1); }
  },
  boatState() { const b = this.boat; return { bz: r2(b.z), bl: b.lit ? 1 : 0, bm: b.move ? 1 : 0, bw: b.wait ? 1 : 0, bh: b.hands > 0 ? 0 : 1, sl: b.gates.map(g => g.fit ? r2(Math.max(.01, g.k)) : 0), sb: b.gates.map(g => g.by ? 1 : 0) }; },
};
