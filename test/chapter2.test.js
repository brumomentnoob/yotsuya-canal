// A bot walks the flooded manor from start to finish, alone and with a friend.
import assert from 'node:assert';
import { Sim, RULES } from '../shared/sim.js';
import * as M from '../shared/map.js';
import { wade } from '../shared/flood.js';
const step = (s, id, goal, dt, run) => {
  const p = s.players.get(id); if (p.state !== 'up' || p.hide >= 0) return false; const way = M.findPath(p.x, p.z, goal.x, goal.z, { gateOpen: s.gateOpen }); if (!way) throw new Error('no way to ' + JSON.stringify(goal));
  const n = way.length > 1 ? way[0] : goal, d = Math.hypot(n.x - p.x, n.z - p.z), v = (run ? RULES.sprint : RULES.walk) * wade(p.x, p.z, s.flood.k) * dt, k = Math.min(1, v / (d || 1)), [x, z] = M.resolve(p.x + (n.x - p.x) * k, p.z + (n.z - p.z) * k, RULES.radius, s.gateOpen);
  s.input(id, { x, z, yaw: Math.atan2(-(n.x - p.x), -(n.z - p.z)), pitch: 0, lantern: true, moving: true, sprint: run, hold: false }); return Math.hypot(goal.x - x, goal.z - z) < 1.3;
};
let wins = 0, times = []; const rung = [0, 0]; const N = 40;
for (let r = 0; r < N; r++) {
  const s = new Sim({ solo: true, seed: 100 + r, chapter: 2 }); s.addPlayer('a', 'A', 0); const p = s.players.get('a'); let plan = 'fire', b = 0, toll = false;
  for (let t = 0; t < 1500 && s.phase === 'play'; t += .05) {
    const g = s.ghost, hot = g.mode === 'hunt'; let goal;
    if (r % 2 && !s.flood.sealed && b < 4) goal = M.BRAZIERS[b]; else if (r % 2 && !s.flood.sealed && !toll) goal = M.BELL;
    else if (s.gateOpen) goal = { x: 24, z: 3 }; else if (s.ofuda.length && s.held + s.seals < 4) goal = s.ofuda.reduce((a, o) => Math.hypot(o.x - p.x, o.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? o : a); else goal = M.ALTAR;
    if (step(s, 'a', goal, .05, hot && t % 9 < 5)) { s.act('a', 'use'); if (goal === M.BELL) toll = true; else if (goal === M.BRAZIERS[b]) b++; } s.tick(.05); s.drain(); s.snapshot();
  }
  if (r % 2 && b === 4) rung[s.flood.sealed ? 0 : 1]++; if (s.phase === 'won') { wins++; times.push(Math.round(s.t)); }
}
console.log(`flooded manor: bot escapes ${wins}/${N}, in ${Math.min(...times)}-${Math.max(...times)} s`); assert(wins > 4); assert(rung[0] > rung[1] * 3, 'four fires and the bell seal the well');
{ // dark, still and silent: she passes
  let caught = 0; for (let r = 0; r < 30; r++) { const s = new Sim({ seed: r, chapter: 2 }); s.addPlayer('a', 'A', 0); s.addPlayer('b', 'B', 1); const p = s.players.get('a'); p.x = 21; p.z = 39; s.players.get('b').x = 2.6; Object.assign(s.ghost, { mode: 'roam', x: 40, z: 39, timer: 0 }); s.ghost.path = M.findPath(40, 39, 7, 39, { water: true });
    for (let t = 0; t < 26; t += .05) { s.input('a', { x: 21, z: 38.2, yaw: Math.PI, pitch: 0, lantern: r < 15, moving: false }); s.tick(.05); if (s.ghost.mode === 'hunt' && s.ghost.target === 'a') { caught++; if (r >= 15) assert.fail('heard someone who was silent in the dark'); break; } } } assert(caught > 8, 'a lit lantern should give you away: ' + caught); }
{ // two rooms, two chapters, one server
  const a = new Sim({ seed: 1, chapter: 1 }), b = new Sim({ seed: 1, chapter: 2 }), c = new Sim({ seed: 1, chapter: 1 }); a.addPlayer('x', 'X', 0); b.addPlayer('x', 'X', 0); c.addPlayer('x', 'X', 0); for (let i = 0; i < 4000; i++) { a.tick(.05); b.tick(.05); } for (let i = 0; i < 4000; i++) c.tick(.05); assert.deepEqual(a.snapshot(), c.snapshot()); assert.equal(b.snapshot().ch, 2); }
/** Nobody may step between two floors except by a stair: neighbouring cells meet at the same height, in both chapters. */
for (const ch of [1, 2]) { M.useChapter(ch); const env = true; for (const [x, z] of M.walkCells) for (const [a, b] of [[1, 0], [0, 1]]) if (M.canStand(M.tile(x + a, z + b), env)) for (const k of [.2, 1, 1.8]) { const px = a ? (x + 1) * 2 : x * 2 + k, pz = b ? (z + 1) * 2 : z * 2 + k, e = .02; assert(Math.abs(M.floorY(px - a * e, pz - b * e) - M.floorY(px + a * e, pz + b * e)) < .35, `chapter ${ch}: a gap in the floor at ${px}, ${pz}`); } }
for (const chapter of [1, 2]) { let last = null; const seen = new Set(); for (let k = 0; k < 60; k++) { const s = new Sim({ seed: k, chapter, last }); assert(!last || s.laid.it.every(i => !last.it.includes(i)), 'nothing lies where it lay last time'); if (chapter === 2) assert.equal(new Set(s.laid.it.map(i => i % 4)).size, 4, 'four different heirlooms'); s.laid.it.forEach(i => seen.add(i)); last = s.laid; } assert(seen.size > 20, 'places used: ' + seen.size); }
console.log('chapter two: ok');
