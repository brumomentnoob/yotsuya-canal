// The story: the opening holds everyone still, beats follow the night, and the ending depends on what you carry and whom you leave.
import assert from 'node:assert'; import { Sim } from '../shared/sim.js'; import { STORY, relicPlaces } from '../shared/story.js'; import { INTRO } from '../shared/tale.js';
for (const ch of Object.keys(STORY).map(Number)) {
  const s = new Sim({ chapter: ch, seed: 5, intro: INTRO }); s.addPlayer('a', 'A', 0); s.addPlayer('b', 'B', 1); const x0 = s.players.get('a').x, seen = [], pump = () => { for (const e of s.drain()) seen.push(e); };
  for (let i = 0; i < 40; i++) { s.input('a', { x: x0 + .2, z: s.players.get('a').z, yaw: 0, pitch: 0, lantern: true, light: true }); s.tick(.05); } assert.equal(s.players.get('a').x, x0, 'nobody moves during the opening'); assert.equal(s.t, 0); assert(s.snapshot().in > 0);
  s.act('b', 'skip'); assert(s.intro > 0, 'one guest cannot skip for all'); s.skip('a', true); assert.equal(s.intro, 0, 'the host can'); pump(); assert(seen.some(e => e.type === 'intro_vote') && seen.some(e => e.type === 'intro_end' && e.skipped)); s.tick(.05); assert(s.t > 0);
  const run = new Sim({ chapter: ch, seed: 6, intro: INTRO }); run.addPlayer('a', 'A', 0); for (let i = 0; i < INTRO * 20 + 3; i++) run.tick(.05); assert.equal(run.intro, 0, 'it ends by itself');
  // the keepsake lies clear of other things, can be taken once
  for (let seed = 0; seed < 60; seed++) { const q = new Sim({ chapter: ch, seed }), r = q.relicAt(); assert(r && Number.isFinite(r.x + r.y + r.z)); const it = q.ofuda || q.items.map(o => relicPlaces()[o.i]); assert(it.every(o => Math.hypot(o.x - r.x, o.z - r.z) > .9), 'keepsake on top of another item'); }
  const p = s.players.get('a'), r = s.relicAt(); p.x = r.x; p.z = r.z; s.act('a', 'use'); pump(); assert(seen.some(e => e.type === 'relic' && e.id === 'a')); assert.equal(s.snapshot().rl, -1);
  // endings
  const end = (rel, st) => { const q = new Sim({ chapter: ch, seed: 9 }); q.addPlayer('a', 'A', 0); q.addPlayer('b', 'B', 1); if (rel) q.relic.by = 'a'; q.players.get('b').state = st; q.emit(q.phase === 'play' ? 'player_revived' : '', { id: 'b', by: 'a' }); q.drain(); q.emit('won', { saved: 1, of: 2 }); return q.drain()[0]; };
  assert.equal(end(1, 'up').end, 'true'); assert.equal(end(0, 'up').end, 'cursed'); assert.equal(end(1, 'taken').end, 'cursed'); assert.deepEqual(end(1, 'up').team.map(t => t.slice(2, 4)), [[0, 1], [1, 0]]);
  assert(STORY[ch].intro.length === 4 && STORY[ch].beats.length === 4); console.log('chapter', ch, 'story ok');
}
