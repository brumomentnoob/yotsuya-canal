// Chapter two's own rules: the rising water, the four fire pots, the temple bell and the well.
import { ALTAR, BELL, BRAZIERS, WELL, SEALS_NEEDED, walkCells, centre, tile, tileAt, floorY, DOORS, findPath } from './map.js';
export const FLOOD = { burn: 110, burnSolo: 170, bellHold: 6, bellRest: 40, sealed: 70, slow: .52, rise: 1 / 900, rush: 1 / 95 };
export const HEIRLOOMS = ['tortoiseshell comb', 'silver hairpin', 'bronze mirror', 'lacquer medicine box'];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100;
/** Height of the black water for a flood level 0..1. */
export const waterY = k => .07 + .78 * k;
/** How much of your pace is left, wading here. Rules and screen both use this. */
export const wade = (x, z, k) => 1 - FLOOD.slow * Math.min(1, Math.max(0, (waterY(k) - floorY(x, z) - .06) / .62));

/** Mixed into Sim; only ever called in chapter two. */
export const flood = {
  freshFlood() { return { k: 0, fire: BRAZIERS.map(() => 0), rest: 0, sealed: false, full: false }; },
  atAltar(p) { return dist(ALTAR, p) < 2.2; },
  /** E beside something that belongs to this chapter. True if it did something. */
  useFlood(p) {
    const f = this.flood, i = BRAZIERS.findIndex(b => dist(b, p) < 1.9);
    if (i >= 0 && f.fire[i] < 8 && !f.sealed) {
      if (!p.lantern) { this.emit('tell', { id: p.id, msg: 'You need a lit lantern to light it from.' }); return true; }
      f.fire[i] = this.solo ? FLOOD.burnSolo : FLOOD.burn; this.emit('brazier', { id: p.id, i, x: BRAZIERS[i].x, z: BRAZIERS[i].z, n: f.fire.filter(v => v > 0).length }); return true;
    }
    if (dist(BELL, p) < 2.2) {
      if (f.rest > 0) { this.emit('tell', { id: p.id, msg: 'The bell is still humming. Wait.' }); return true; }
      f.rest = FLOOD.bellRest; const all = !f.sealed && f.fire.every(v => v > 0), g = this.ghost; this.emit('toll', { id: p.id, x: BELL.x, z: BELL.z, all });
      if (all) { f.sealed = true; f.fire = f.fire.map(() => 1); this.emit('wellSealed', { x: WELL.x, z: WELL.z }); this.speak('ward0', { wait: 1, over: true }); this.banish(FLOOD.sealed); } else if (g.mode !== 'dormant' && g.mode !== 'banished' && g.mode !== 'feast') { const way = findPath(g.x, g.z, BELL.x + 1.4, BELL.z, { water: true, gateOpen: this.gateOpen }) || []; Object.assign(g, { mode: 'bell', timer: FLOOD.bellHold, target: null, path: [], after: way, notice: 0, calm: 0 }); }
      return true;
    }
    return false;
  },
  tickFlood(dt) {
    const f = this.flood; f.rest = Math.max(0, f.rest - dt); f.k = Math.min(1, f.k + dt * (this.gateOpen ? FLOOD.rush : f.k < .5 ? FLOOD.rise : 0));
    if (!f.sealed) f.fire.forEach((v, i) => { if (v > 0 && (f.fire[i] = v - dt) <= 0) { f.fire[i] = 0; this.emit('gutter', { i, x: BRAZIERS[i].x, z: BRAZIERS[i].z }); } });
    if (f.k >= 1 && !f.full) { f.full = true; this.emit('deep'); }
  },
  /** While the bell sounds she cannot move; then she goes to see who rang it. */
  tickBell(dt) { const g = this.ghost; g.yaw = Math.atan2(BELL.x - g.x, BELL.z - g.z); if ((g.timer -= dt) > 0) return; const way = g.after; this.calmDown(); g.path = way; g.lonely = -4; },
  /** She only comes up out of standing water, or from behind a paper door. */
  comesFrom(cx, cz) { return tile(cx, cz) === ',' ? 'water' : tile(cx, cz) !== 'd' && DOORS.some(d => Math.abs(d.cx - cx) + Math.abs(d.cz - cz) === 1) ? 'shoji' : null; },
  pace(p) { return wade(p.x, p.z, this.flood.k); },
  floodState() { const f = this.flood; return { w: r2(f.k), br: f.fire.map(v => Math.ceil(v)), bl: Math.ceil(f.rest), ws: f.sealed ? 1 : 0 }; },
};
