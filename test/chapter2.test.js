// A bot works through the clinic from start to finish.
import assert from 'node:assert';
import { Sim, RULES } from '../shared/sim.js';
import * as M from '../shared/map.js';
const step = (s, id, goal, dt, run) => {
  const p = s.players.get(id); if (p.state !== 'up' || p.hide >= 0 || s.asking(p)) return false; const way = M.findPath(p.x, p.z, goal.x, goal.z, s.env); if (!way) return false;
  const n = way.length > 1 ? way[0] : goal, d = Math.hypot(n.x - p.x, n.z - p.z), k = Math.min(1, (run ? RULES.sprint : RULES.walk) * dt / (d || 1)), [x, z] = M.resolve(p.x + (n.x - p.x) * k, p.z + (n.z - p.z) * k, RULES.radius, s.env);
  s.input(id, { x, z, yaw: Math.atan2(-(n.x - p.x), -(n.z - p.z)), pitch: 0, light: true, moving: true, sprint: run }); return Math.hypot(goal.x - x, goal.z - z) < 1.3;
};
let wins = 0; const times = [], N = 40, seen = {};
for (let r = 0; r < N; r++) {
  const s = new Sim({ solo: true, seed: 300 + r, chapter: 2 }); s.addPlayer('a', 'A', 0); const p = s.players.get('a'); assert.equal(s.items.filter(o => o.kind === 'key').length, 3);
  for (let t = 0; t < 1500 && s.phase === 'play'; t += .05) {
    const g = s.ghost, key = s.items.find(o => o.kind === 'key'), b = s.night.on.indexOf(false), goal = key ? M.SPOTS[key.i] : b >= 0 ? s.brk[b] : s.env.exit ? { x: 24, z: 3 } : { x: M.EXIT.x, z: 7 };
    if (s.asking(p) && g.ask.left < g.ask.of - 2) s.act('a', 'answer', p.soso < 3 ? 'soso' : 'yes'); if (s.asking(p) && p.soso >= 3 && p.candy) s.act('a', 'candy');
    if (step(s, 'a', goal, .05, g.mode === 'hunt' || g.mode === 'confused') && !(goal.z === 3)) s.act('a', 'use'); s.tick(.05); for (const e of s.drain()) seen[e.type] = (seen[e.type] || 0) + 1; s.snapshot();
  } if (s.phase === 'won') { wins++; times.push(Math.round(s.t)); }
}
console.log(`midnight clinic: bot escapes ${wins}/${N}, in ${Math.min(...times)}-${Math.max(...times)} s`, Object.keys(seen).length, 'kinds of event'); assert(wins > 4); assert(seen.heardYou && seen.blackout && seen.exit);
const two = (f, x = 13, z = 31) => { const s = new Sim({ seed: 5, chapter: 2 }); s.addPlayer('a', 'A', 0); s.addPlayer('b', 'B', 1); const a = s.players.get('a'), b = s.players.get('b'); a.x = x; a.z = z; Object.assign(s.ghost, { x: x - 1.5, z, mode: 'approach', target: 'a' }); s.startAsk(a); f(s, a, b); };
two((s, a) => { s.act('a', 'answer', 'no'); assert.equal(a.state, 'down'); assert(s.drain().some(e => e.type === 'player_downed' && e.why === 'answer')); });
two((s, a) => { s.act('a', 'answer', 'soso'); assert.equal(s.ghost.mode, 'confused'); assert.equal(s.ghost.timer, 5); });
two((s, a) => { a.candy = 1; s.act('a', 'candy'); assert.equal(s.ghost.mode, 'candy'); });
two((s, a, b) => { const k = s.brk[0]; b.x = k.x - .8; b.z = k.z; s.act('b', 'use'); assert(s.night.on[0]); s.act('b', 'use'); assert(!s.night.on[0] && s.night.dark > 5 && s.ghost.mode === 'confused', 'a friend cutting the fuse saves you'); });
{ const d = M.FIRE[0], s = new Sim({ seed: 5, chapter: 2 }); s.addPlayer('a', 'A', 0); s.addPlayer('b', 'B', 1); const a = s.players.get('a'), b = s.players.get('b'); a.x = d.x + 2; a.z = d.z; b.x = d.x + 1.6; b.z = d.z; Object.assign(s.ghost, { x: d.x - 2, z: d.z, mode: 'hunt', target: 'a', bare: true }); s.act('b', 'use'); assert.equal(s.ghost.mode, 'trapped'); assert(!M.lineOfSight(a.x, a.z, s.ghost.x, s.ghost.z, s.env)); for (let i = 0; i < 300; i++) s.tick(.05); assert.equal(s.env.shut, 0); }
{ const a = new Sim({ seed: 1, chapter: 1 }), b = new Sim({ seed: 1, chapter: 2 }), c = new Sim({ seed: 1, chapter: 1 }); for (const s of [a, b, c]) s.addPlayer('x', 'X', 0); for (let i = 0; i < 4000; i++) { a.tick(.05); b.tick(.05); } for (let i = 0; i < 4000; i++) c.tick(.05); assert.deepEqual(a.snapshot(), c.snapshot()); }
/** Nobody may step between two floors except by a stair: neighbouring cells meet at the same height, in both chapters. */
for (const ch of [1, 2]) { M.useChapter(ch); const env = { exit: true }; for (const [x, z] of M.walkCells) for (const [a, b] of [[1, 0], [0, 1]]) if (M.canStand(M.tile(x + a, z + b), env)) for (const k of [.2, 1, 1.8]) { const px = a ? (x + 1) * 2 : x * 2 + k, pz = b ? (z + 1) * 2 : z * 2 + k, e = .02; assert(Math.abs(M.floorY(px - a * e, pz - b * e) - M.floorY(px + a * e, pz + b * e)) < .35, `chapter ${ch}: a gap in the floor at ${px}, ${pz}`); } }
for (const chapter of [1, 2]) { let last = null; const seen = new Set(), brk = new Set(); for (let k = 0; k < 60; k++) { const s = new Sim({ seed: k, chapter, last }); assert.equal(s.laid.it.length, chapter === 2 ? 3 : 5); assert(!last || s.laid.it.every(i => !last.it.includes(i)), 'nothing lies where it lay last time'); assert.deepEqual(s.items.filter(o => o.kind === 'candy' || o.kind === 'pomade').map(o => o.kind).sort(), ['candy', 'candy', 'pomade']); assert(s.laid.br.every(i => M.BREAKERS[i].z < 32)); s.laid.it.forEach(i => { seen.add(i); if (chapter === 2) assert(M.SPOTS[i].z < 32, 'a key outside the locked door'); }); s.laid.br.forEach(i => brk.add(i)); last = s.laid; } assert(seen.size > 20, 'places used: ' + seen.size); if (chapter === 2) assert(brk.size > 7); }
{ // the front door: open until the last of them is in, then shut for good
  const s = new Sim({ seed: 5, chapter: 2 }); s.addPlayer('a', 'A', 0); s.addPlayer('b', 'B', 1); const a = s.players.get('a'), b = s.players.get('b'), out = M.findPath(23, 31, 23, 35, s.env); assert(out); Object.assign(s.ghost, { mode: 'wander', x: 20, z: 45 });
  Object.assign(a, { x: 23, z: 31 }); s.tick(.05); assert(!s.env.lock, 'not while a friend is outside'); Object.assign(b, { x: 23.6, z: 31 }); s.tick(.05); assert(s.env.lock && s.snapshot().lk === 1); assert(s.ghost.z < 32, 'she is inside too');
  assert.equal(M.findPath(23, 31, 23, 35, s.env), null); assert(!M.lineOfSight(23, 31, 23, 36, s.env)); let z = 31; for (let i = 0; i < 60; i++) z = M.resolve(23, z + .15, .32, s.env)[1]; assert(z < 33, 'nobody walks out');
  s.addPlayer('c', 'C', 2); assert(s.players.get('c').z < 32, 'latecomers join the others inside'); for (const i of s.laid.it) assert(M.findPath(23, 31, M.SPOTS[i].x, M.SPOTS[i].z, s.env), 'every key can be reached'); }
console.log('chapter two: ok');
