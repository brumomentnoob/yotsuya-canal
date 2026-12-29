// Bots walk the village from start to finish, and every rule is poked once.
import assert from 'node:assert';
import { Sim, RULES } from '../shared/sim.js';
import * as M from '../shared/map.js';
const DT = .05, D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const step = (s, id, goal, run, o = {}) => {
  const p = s.players.get(id); if (p.state !== 'up' || p.hide >= 0) return false; const way = M.findPath(p.x, p.z, goal.x, goal.z); assert(way, 'no way to ' + JSON.stringify(goal));
  const n = way.length > 1 ? way[0] : goal, d = D(n, p), k = Math.min(1, (o.crouch ? RULES.crouch : run ? RULES.sprint : RULES.walk) * DT / (d || 1)), [x, z] = M.resolve(p.x + (n.x - p.x) * k, p.z + (n.z - p.z) * k, RULES.radius);
  s.input(id, { x, z, yaw: Math.atan2(-(n.x - p.x), -(n.z - p.z)), pitch: 0, lantern: o.lantern ?? true, moving: true, sprint: run, crouch: !!o.crouch, hold: false }); return D(goal, { x, z }) < 1.4;
};
{ // nothing lies where it lay last time; every place gets used
  let last = null; const seen = new Set(); for (let k = 0; k < 200; k++) { const s = new Sim({ seed: k, last }); assert.equal(s.items.length, 7); assert.deepEqual(s.items.map(o => o.kind).sort(), ['flare', 'flare', 'key', 'page', 'page', 'page', 'page']); assert.equal(new Set(s.items.map(o => o.i)).size, 7); assert(!last || s.laid.it.every(i => !last.it.includes(i))); s.laid.it.forEach(i => seen.add(i)); last = s.laid; } assert.equal(seen.size, M.SPOTS.length); }
let wins = 0; const times = [], seen = {}, N = 60;
for (let r = 0; r < N; r++) {
  const s = new Sim({ solo: true, seed: 50 + r }); s.addPlayer('a', 'A', 0); const p = s.players.get('a'); let breath = 0;
  for (let t = 0; t < 1200 && s.phase === 'play'; t += DT) {
    const g = s.ghost, hot = g.target === 'a' && ['stalk', 'windup', 'lunge'].includes(g.mode), want = s.items.filter(o => o.kind !== 'flare').map(o => M.SPOTS[o.i]).sort((a, b) => D(a, p) - D(b, p))[0], goal = want || (s.open ? { x: 26, z: 87 } : { x: 26, z: 80.6 });
    if (hot && D(g, p) < 7 && p.flares) { p.yaw = Math.atan2(p.x - g.x, p.z - g.z) ; s.act('a', 'flare'); }
    breath = hot ? 6 : Math.max(0, breath - DT); if (step(s, 'a', goal, breath > 0 && t % 9 < 5.5)) s.act('a', 'use'); s.tick(DT); for (const e of s.drain()) seen[e.type] = (seen[e.type] || 0) + 1; s.snapshot();
  } if (s.phase === 'won') { wins++; times.push(Math.round(s.t)); }
}
console.log(`village: a careless bot escapes ${wins}/${N}` + (wins ? `, in ${Math.min(...times)}-${Math.max(...times)} s` : ''), JSON.stringify(seen)); assert(wins > 8 && wins < N, 'neither hopeless nor harmless'); for (const e of ['heard', 'windup', 'swing', 'miss', 'player_killed', 'bones', 'lured', 'open', 'hunt', 'lostTrail']) assert(seen[e], 'never saw ' + e);
const two = (seed = 5) => { const s = new Sim({ seed }); s.addPlayer('a', 'A', 0); s.addPlayer('b', 'B', 1); const a = s.players.get('a'), b = s.players.get('b'); return [s, a, b]; }, run = (s, t, f) => { const ev = []; for (let i = 0; i < t / DT; i++) { f?.(i * DT); s.tick(DT); ev.push(...s.drain()); } return ev; }, off = s => Object.assign(s.ghost, { mode: 'dormant', timer: 1e9 });
{ // struck down, lifted up, and nothing left of it
  const [s, a, b] = two(); Object.assign(a, { x: 26, z: 60 }); Object.assign(b, { x: 26, z: 63 }); Object.assign(s.ghost, { mode: 'lunge', timer: .3, x: 26, z: 58.6, dx: 0, dz: 1, target: 'a' }); let ev = run(s, .3); assert.equal(a.state, 'down'); assert(ev.some(e => e.type === 'player_downed')); run(s, RULES.killSeconds + .2); off(s); assert.equal(a.state, 'down');
  Object.assign(b, { x: a.x + .9, z: a.z }); ev = run(s, 4, () => { b.hold = true; }); assert(ev.some(e => e.type === 'player_revived' && e.id === 'a' && e.by === 'b')); assert.equal(a.state, 'up'); assert.equal(a.bleed, 0); assert.equal(s.snapshot().p[0].k, 0);
  Object.assign(b, { x: 10, z: 60, hold: false }); Object.assign(s.ghost, { mode: 'lunge', timer: .3, x: a.x, z: a.z - 1.2, dx: 0, dz: 1, target: 'a' }); ev = run(s, .3); assert(ev.some(e => e.type === 'player_killed'), 'the second time is the last'); run(s, 4); assert.equal(a.state, 'taken'); }
{ const [s, a] = two(); off(s); a.state = 'down'; a.bleed = RULES.bleedSeconds; const ev = run(s, 20.3); assert(ev.some(e => e.type === 'taken' && e.why === 'bled')); }
{ // the road that does not leave
  const [s, a] = two(); off(s); Object.assign(a, { x: 26, z: 91.5 }); const ev = run(s, .1); assert(ev.some(e => e.type === 'loop')); assert(a.z < 70); s.open = true; Object.assign(a, { x: 26, z: 91.5 }); Object.assign(s.players.get('b'), { x: 26.5, z: 86 }); run(s, .1); assert.equal(s.phase, 'won'); }
{ // the seal wants four pages and the key
  const [s, a] = two(); off(s); Object.assign(a, { x: 26, z: 80 }); s.pages = 4; s.act('a', 'use'); assert(!s.open); s.key = true; s.pages = 3; s.act('a', 'use'); assert(!s.open); s.pages = 4; s.act('a', 'use'); assert(s.open); }
{ // light out, down in the brush, he goes by
  let lit = 0, dark = 0; for (let r = 0; r < 24; r++) for (const lamp of [true, false]) { const [s, a, b] = two(r); Object.assign(b, { x: 25, z: 8 }); Object.assign(a, { x: 31, z: 35.4, lantern: lamp, crouch: true, moving: false, lastIn: 0 }); Object.assign(s.ghost, { mode: 'patrol', x: 31, z: 45, path: [{ x: 33, z: 40 }, { x: 33.4, z: 30 }], yaw: Math.PI }); let hit = 0; run(s, 9, () => { s.input('a', { x: a.x, z: a.z, yaw: 0, pitch: 0, lantern: lamp, crouch: true, moving: false }); if (s.ghost.target === 'a') hit = 1; }); lamp ? lit += hit : dark += hit; } assert(lit > 18 && dark < 5, `lit ${lit}, dark ${dark}`); }
{ const [s, a] = two(); Object.assign(a, { x: 26, z: 64, yaw: 0 }); Object.assign(s.ghost, { mode: 'patrol', x: 26, z: 48, path: [] }); s.act('a', 'stone'); assert.equal(s.ghost.mode, 'investigate'); assert(a.stone > 6); s.act('a', 'flare'); assert.equal(a.flares, 0); assert.equal(s.flares.length, 1); s.act('a', 'flare'); assert(s.drain().some(e => e.type === 'tell')); }
{ const s = new Sim({ seed: 9 }); for (let i = 0; i < 4; i++) s.addPlayer('p' + i, 'P' + i, i); const ids = [...s.players.keys()]; for (let t = 0; t < 900 && s.phase === 'play'; t += DT) { for (const id of ids) { const p = s.players.get(id); if (p.state === 'up' && p.hide < 0) { if (!p.goal || D(p, p.goal) < 1.5) { const [cx, cz] = M.walkCells[Math.floor(Math.random() * M.walkCells.length)]; p.goal = M.centre(cx, cz); } step(s, id, p.goal, Math.random() < .3); if (Math.random() < .004) s.act(id, ['use', 'stone', 'flare'][Math.random() * 3 | 0]); } } s.tick(DT); s.drain(); const n = s.snapshot(); assert(JSON.stringify(n).indexOf('null,null') < 0 && Number.isFinite(n.g?.x ?? 0)); } console.log('soak: ended', s.phase, 'at', Math.round(s.t), 's'); }
for (const [x, z] of M.walkCells) for (const [a, b] of [[1, 0], [0, 1]]) if (M.canStand(M.tile(x + a, z + b))) for (const k of [.2, 1, 1.8]) { const px = a ? (x + 1) * 2 : x * 2 + k, pz = b ? (z + 1) * 2 : z * 2 + k, e = .02; assert(Math.abs(M.floorY(px - a * e, pz - b * e) - M.floorY(px + a * e, pz + b * e)) < .42, `a gap in the floor at ${px}, ${pz}`); }
console.log('all rules ok');
