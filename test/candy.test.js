import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../shared/map.js'; import { Sim } from '../shared/sim.js';
const AT = { 1: [24, 60.6], 2: [20, 60.6], 3: [24, 49], 4: [23, 37] };
for (const ch of [1, 2, 3, 4]) test(`chapter ${ch}: candy stops her in every mood, seen or not, and she leaves you alone after`, () => {
  M.useChapter(ch); const near = M.walkCells.map(([a, b]) => M.centre(a, b)).filter(c => { const d = Math.hypot(c.x - AT[ch][0], c.z - AT[ch][1]); return d > 1 && d < 17 && M.findPath(...AT[ch], c.x, c.z, {}); });
  for (const mode of ['wander', 'wait', 'approach', 'ask', 'hunt', 'search', 'confused']) for (let k = 0; k < near.length; k += 9) { const s = new Sim({ chapter: ch, seed: k }); s.addPlayer('a', 'A', 0); const p = s.players.get('a'); Object.assign(p, { x: AT[ch][0], z: AT[ch][1], candy: 1, dread: 60 }); Object.assign(s.ghost, near[k], { mode, target: 'a', timer: 9, bare: mode === 'hunt', ask: mode === 'ask' ? { id: 'a', stage: 1, left: 5, of: 5 } : null });
    s.act('a', 'candy'); assert.equal(s.ghost.mode, 'candy', mode); assert.equal(p.candy, 0); let t = 0; for (; t < 40; t += .05) { s.tick(.05); if (['approach', 'ask', 'hunt', 'feast'].includes(s.ghost.mode)) break; } assert.ok(t > (ch === 2 ? 15 : 19), `${mode} back after ${t}`); assert.equal(p.state, 'up'); }
});
test('it is never wasted when she is far away or gone', () => { const s = new Sim({ chapter: 1, seed: 1 }); s.addPlayer('a', 'A', 0); const p = s.players.get('a'); p.candy = 1; s.act('a', 'candy'); assert.equal(p.candy, 1); });
