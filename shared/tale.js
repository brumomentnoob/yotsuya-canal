// The story, kept by whoever keeps the rules: one opening, four things you learn on the way, one keepsake, two ways out.
// It listens to what already happens in a night, so the rules themselves do not have to know there is a story.
import { STORY, relicPlaces } from './story.js';

export const INTRO = 15; // seconds, unless somebody skips it
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), HERS = new Set(['revive', 'player_revived']);
export const tale = {
  startTale(intro = 0, seed = 1, taken = []) {
    this.intro = intro; this.votes = new Set(); this.beats = []; this.rounds = []; this.turn = 0; this.kin = new Map(); this.places = relicPlaces();
    const free = this.places.map((_, i) => i).filter(i => !taken.some(o => near(o, this.places[i]) < 1.2)); this.relic = { i: free[(Math.imul(seed ^ 0x5bd1e995, 2654435761) >>> 0) % free.length], by: null }; // its own arithmetic: the story must not shuffle the night's other dice
  },
  get story() { return STORY[this.ch || 1]; },
  relicAt() { return this.places[this.relic.i]; },
  /** The host may skip for everybody; otherwise it takes all of you. */
  skip(id, host = this.solo) { if (!(this.intro > 0) || !this.players.has(id)) return; this.votes.add(id); if (host || [...this.players.keys()].every(k => this.votes.has(k))) { this.intro = 0; this.emit('intro_end', { id, skipped: 1 }); } else this.emit('intro_vote', { id, n: this.votes.size, of: this.players.size }); },
  /** True while the opening plays and nothing else may move. */
  opening(dt) { if (!(this.intro > 0)) return false; if ((this.intro -= dt) <= 0) { this.intro = 0; this.emit('intro_end', { skipped: 0 }); } return true; },
  takeRelic(p) { if (this.relic.by || near(this.relicAt(), p) > 1.8) return false; this.relic.by = p.id; const q = this.relicAt(); this.emit('relic', { id: p.id, x: q.x, z: q.z }); return true; },
  /** Everything the rules announce passes through here first. */
  tell(type, data) {
    if (!this.kin) return data; const at = this.players.get(data.id);
    if (HERS.has(type)) { for (const [k, f] of [[data.id, 'got'], [data.by, 'gave']]) { const o = this.kin.get(k) || { got: 0, gave: 0 }; o[f]++; this.kin.set(k, o); } }
    if (type === 'won' || type === 'lost') return this.reckon(type, data);
    if (type !== 'beat') this.story.beats.forEach((b, k) => { if (this.beats.includes(k) || !b.on({ type, ...data }, this)) return; this.beats.push(k); const x = data.x ?? at?.x ?? 0, z = data.z ?? at?.z ?? 0; this.rounds.push({ x, z }); this.late = [...(this.late || []), { k, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, id: data.id ?? null, n: this.beats.length }]; });
    return data;
  },
  /** Beats follow the thing that caused them, never go ahead of it. */
  tellLate() { if (this.late) { const l = this.late; this.late = null; for (const b of l) this.emit('beat', b); } },
  /** Every other time, the round goes past a place you have already emptied. */
  roundStop() { if (!this.rounds?.length || this.turn++ % 2) return null; return this.rounds[(this.turn >> 1) % this.rounds.length]; },
  reckon(type, data) {
    const all = [...this.players.values()], home = p => type === 'won' && p.state === 'up', end = type === 'lost' ? 'lost' : this.relic.by && all.every(home) ? 'true' : 'cursed';
    return { ...data, end, relic: this.relic.by ? 1 : 0, beats: this.beats.length, t: Math.round(this.t), team: all.map(p => { const k = this.kin.get(p.id) || { got: 0, gave: 0 }; return [p.name, home(p) ? 1 : 0, k.got, k.gave, p.slot]; }) };
  },
  taleState() { return { in: Math.round(this.intro * 10) / 10, bt: this.beats.length, rl: this.relic.by ? -1 : this.relic.i }; },
};
/** Mix into a Sim. A getter has to be copied by hand. */
export function tellTales(P) { for (const k of Object.keys(tale)) Object.defineProperty(P, k, Object.getOwnPropertyDescriptor(tale, k)); }
