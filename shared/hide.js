// Hiding, for both games. If she did not see you go in, she does not know. If she did, she comes to where you are and listens.
import { lineOfSight, findPath } from './map.js';
export const HIDE = { reach: 1.45, air: 7.5, refill: 4.5, gasp: 1.6, listen: 5, unsure: 3.2, odds: .3, again: .13, most: .7 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), r2 = v => Math.round(v * 100) / 100;
/** The floor in front of a hiding place, d metres from its middle. */
export const before = (h, d = .82) => ({ x: h.x + h.dx * d, z: h.z + h.dz * d });
const DEAF = new Set(['dormant', 'banished', 'feast', 'candy', 'confused', 'ask', 'bell', 'trapped', 'glass', 'rest', 'held', 'lead']); // she is not here, or has other things on her mind
const AFTER = new Set(['hunt', 'approach', 'stalk']);

/** Mixed into Sim. The host provides HIDES, hideEnv(), giveUp(p), startHunt(p) and calmHer(). */
export const hiding = {
  hideAt(p) { let best = -1, bd = HIDE.reach; this.HIDES.forEach((h, i) => { const d = dist(before(h, .45), p); if (d < bd) { bd = d; best = i; } }); return best; },
  /** E beside a hiding place. True if it did something. */
  tryHide(p) {
    if (p.hide >= 0) { this.leaveHide(p); return true; } const i = this.hideAt(p); if (i < 0) return false;
    if ([...this.players.values()].some(q => q !== p && q.hide === i)) { this.emit('tell', { id: p.id, msg: 'Someone is already in there.' }); return true; }
    const g = this.ghost, h = this.HIDES[i], f = before(h), los = !DEAF.has(g.mode) && lineOfSight(g.x, g.z, f.x, f.z, this.hideEnv()), mine = g.target === p.id && AFTER.has(g.mode), lit = p.lantern ?? p.light;
    const seen = mine ? los || (g.lost || 0) < 1 : los && !g.target && dist(g, f) < (lit ? 9 : 4);
    Object.assign(p, { hide: i, x: h.x, z: h.z, moving: false, sprint: false, ears: 0, beto: null, gaze: 0 }); this.emit('hide', { id: p.id, i, x: r2(h.x), z: r2(h.z), seen });
    if (mine || seen) this.search(p, seen); return true;
  },
  leaveHide(p, how = 'left') { const h = this.HIDES[p.hide], f = before(h); p.hide = -1; p.holding = false; p.x = f.x; p.z = f.z; p.lastIn = this.t; this.emit('unhide', { id: p.id, how, hx: r2(h.x), hz: r2(h.z), x: r2(f.x), z: r2(f.z) }); },
  /** sure: she watched the door close. Otherwise she only knows you were near here. */
  search(p, sure) {
    const g = this.ghost; Object.assign(g, { mode: 'search', target: p.id, sure, here: false, seek: 16, path: this.wayTo(p), ask: null, notice: 0 }); this.emit('search', { id: p.id, sure, x: r2(g.x), z: r2(g.z) });
  },
  wayTo(p) { const h = this.HIDES[p.hide], f = before(h, .8), way = findPath(this.ghost.x, this.ghost.z, f.x, f.z, this.pathEnv()); return way ? [...way, before(h, 1.06)] : null; },
  /** Breath, for everyone; and the dark, for whoever is shut in it. */
  breathe(p, dt) {
    p.gasp = Math.max(0, p.gasp - dt); p.holding = p.hide >= 0 && p.breath && p.gasp <= 0;
    p.air = clamp(p.air + (p.holding ? -dt / HIDE.air : dt / HIDE.refill), 0, 1);
    if (p.holding && p.air <= 0) { p.gasp = HIDE.gasp; p.holding = false; this.emit('gasp', { id: p.id, x: r2(p.x), z: r2(p.z) }); if (this.ghost.here && this.ghost.target === p.id) p.ears = 1; }
  },
  tickHidden(p, dt) {
    const g = this.ghost, close = !DEAF.has(g.mode) && dist(g, p) < 4; p.gaze = 0;
    p.dread = clamp(p.dread + (close ? 3.2 : 1.1) * dt, 0, 100); if (p.dread >= 100) { this.leaveHide(p, 'fled'); this.down(p, 'dread'); }
  },
  tickSearch(dt, speed) {
    const g = this.ghost, p = this.players.get(g.target); if (!p || p.state !== 'up') return this.calmHer();
    if (p.hide < 0) return lineOfSight(g.x, g.z, p.x, p.z, this.hideEnv()) ? this.startHunt(p) : this.giveUp(p); // you came out
    const h = this.HIDES[p.hide];
    if (!g.here) {
      if (!g.path && !(g.path = this.wayTo(p))) return this.giveUp(p); if (g.path.length) this.stride(dt, speed); if (g.path.length) { if ((g.seek -= dt) < 0) this.giveUp(p); return; }
      g.here = true; g.timer = g.sure ? HIDE.listen : HIDE.unsure; p.ears = 0; // whether silence will save you is settled now, but not told
      const odds = g.sure ? Math.min(HIDE.most, HIDE.odds + .12 * this.anger + HIDE.again * (p.found || 0)) : 0; g.grab = this.rand() < odds ? 1.6 + this.rand() * 2.8 : 99; this.emit('listen', { id: p.id, x: r2(g.x), z: r2(g.z) }); return;
    }
    g.yaw = Math.atan2(h.x - g.x, h.z - g.z); g.timer -= dt; g.grab -= dt;
    if (!p.holding) p.ears += dt * (g.sure ? 1.05 : .5); // about a second to stop breathing, two if she is only guessing
    if (p.ears >= 1 || g.grab <= 0) return this.pullOut(p);
    if (g.timer <= 0) { if (g.sure) p.found = (p.found || 0) + 1; this.giveUp(p); }
  },
  pullOut(p) { p.found = (p.found || 0) + 1; this.leaveHide(p, 'pulled'); this.down(p, 'pulled'); },
  hideState(p) { return { h: p.hide, a: r2(p.air), hb: p.holding ? 1 : 0, gs: p.gasp > 0 ? 1 : 0 }; },
};
export const freshHide = () => ({ hide: -1, air: 1, gasp: 0, breath: false, holding: false, ears: 0, found: 0 });
