import { before } from '../shared/hide.js';
// Headless checks: the map is sound, and a scripted player can win, lose, burn, revive.
import assert from 'node:assert/strict';
import * as M from '../shared/map.js';
import { Sim, RULES } from '../shared/sim.js';

M.MAP.forEach((r, i) => assert.equal(r.length, M.W, `row ${i} width ${r.length}`));
for (const [cx, cz] of M.walkCells) { const c = M.centre(cx, cz); assert(M.findPath(M.START.x, M.START.z, c.x, c.z), `unreachable ${cx},${cz}`); }
M.OFUDA_CELLS.forEach((c, i) => { assert(M.walkCells.some(w => w[0] === c[0] && w[1] === c[1]), 'ofuda cell ' + c); M.ofudaPose(i); });
assert(M.findPath(18, 60, 24, 4, { gateOpen: false }) === null); assert(M.findPath(18, 60, 24, 4, { gateOpen: true }));

const DT = 1 / 20;
function walkTo(s, id, x, z, max = 60, opt = {}) {
  const p = s.players.get(id); let path = M.findPath(p.x, p.z, x, z, { gateOpen: s.gateOpen }).concat({ x, z });
  for (let t = 0; t < max && path.length && p.state === 'up'; t += DT) {
    let left = 2.5 * DT, px = p.x, pz = p.z, yaw = p.yaw;
    while (left > 0 && path.length) { const n = path[0], dx = n.x - px, dz = n.z - pz, d = Math.hypot(dx, dz); if (d > .01) yaw = Math.atan2(-dx, -dz); if (d <= left) { px = n.x; pz = n.z; left -= d; path.shift(); } else { px += dx / d * left; pz += dz / d * left; left = 0; } }
    s.input(id, { x: px, z: pz, yaw, pitch: 0, lantern: true, moving: true, ...opt }); s.tick(DT);
    if (path.length === 1 && Math.hypot(p.x - x, p.z - z) < .5) break;
  }
}
// win, with the ghost kept asleep
{ const s = new Sim({ seed: 7 }); s.addPlayer('a', 'A', 0); s.ghost.timer = 1e9;
  const put = s.act.bind(s);
  while (s.ofuda.length) { s.ghost.timer = 1e9; const o = s.ofuda[0]; const n = s.ofuda.length; walkTo(s, 'a', o.x, o.z); put('a', 'use'); assert.equal(s.ofuda.length, n - 1); }
  assert.equal(s.held, 5); s.ghost.mode = 'dormant'; s.ghost.timer = 1e9; walkTo(s, 'a', 24, 8); put('a', 'use'); assert(s.gateOpen); walkTo(s, 'a', 24, 3); for (let i = 0; i < 10; i++) s.tick(DT);
  assert.equal(s.phase, 'won'); console.log('win ok at', s.t.toFixed(0), 's of walking'); }
// staring kills; burning wards; revive works; cheating is refused
{ const s = new Sim({ seed: 3 }); s.addPlayer('a', 'A', 0); s.addPlayer('b', 'B', 1);
  const a = s.players.get('a'), b = s.players.get('b'); const near = () => Object.assign(s.ghost, { mode: 'hunt', target: 'a', x: 18, z: 50, path: [], repath: 0 });
  near(); let t = 0; while (a.state === 'up' && t < 30) { s.input('a', { x: a.x, z: a.z, yaw: 0, pitch: 0, lantern: true }); s.tick(DT); t += DT; }
  assert.equal(a.state, 'down'); console.log('caught after', t.toFixed(1), 's of standing and staring');
  assert(s.drain().some(e => /^player_/.test(e.type)));
  s.held = 1; s.act('b', 'burn'); assert.equal(s.ghost.mode, 'banished'); assert.equal(s.held, 0); assert.equal(s.ofuda.length, 6);
  for (let i = 0; i < 150; i++) { s.input('b', { x: b.x, z: b.z, yaw: 0, pitch: 0, lantern: true, hold: true }); s.tick(DT); } assert.equal(a.state, 'up');
  s.input('b', { x: 24, z: 8, yaw: 0, pitch: 0, lantern: true }); assert(b.z > 50); assert(s.drain().some(e => e.type === 'correct')); }
// averted eyes + dark = she passes
{ const s = new Sim({ seed: 5 }); s.addPlayer('a', 'A', 0); const a = s.players.get('a'); Object.assign(s.ghost, { mode: 'hunt', target: 'a', x: 18, z: 53 });
  for (let t = 0; t < 5; t += DT) { s.input('a', { x: a.x, z: a.z, yaw: Math.PI, pitch: 0, lantern: false }); s.tick(DT); }
  assert.equal(a.state, 'up'); assert(s.drain().some(e => e.type === 'lostTrail')); console.log('averted eyes ok'); }
// long random soak: no NaN, no crash
{ let downs = 0, stalks = 0, hunts = 0; for (let k = 0; k < 12; k++) { const s = new Sim({ seed: k, solo: k % 2 === 0 }); s.addPlayer('a', 'A', 0); s.addPlayer('b', 'B', 1);
  for (let i = 0; i < 14 && s.phase === 'play'; i++) for (const id of ['a', 'b']) { const [cx, cz] = M.walkCells[Math.floor(s.rand() * M.walkCells.length)], c = M.centre(cx, cz); walkTo(s, id, c.x, c.z, 25); s.act(id, 'use'); s.act(id, 'burn'); }
  for (const e of s.drain()) { downs += /^player_/.test(e.type); stalks += e.type === 'stalk'; hunts += e.type === 'hunt'; } assert(Number.isFinite(s.ghost.x)); JSON.stringify(s.snapshot()); }
  console.log('soak ok', { hunts, stalks, downs }); assert(hunts > 5); }
// she speaks: often enough to notice, never over herself, always a real line
{ const s = new Sim({ seed: 9 }); s.addPlayer('a', 'A', 0); const kinds = {}; let last = -9, n = 0; for (let i = 0; i < 25; i++) { const [cx, cz] = M.walkCells[Math.floor(s.rand() * M.walkCells.length)], c = M.centre(cx, cz); s.held = 1; walkTo(s, 'a', c.x, c.z, 15); s.act('a', 'use'); s.players.get('a').state = 'up'; s.players.get('a').dread = 0; s.phase = 'play'; for (const e of s.drain()) if (e.type === 'voice') { assert(Number.isInteger(e.i)); kinds[e.kind] = (kinds[e.kind] || 0) + 1; n++; } } console.log('spoken lines', n, 'in', s.t.toFixed(0), 's', kinds); assert(n > 8); }
{ // being taken: a curse first, then the end, and everybody told exactly once
  const mk = (solo, n) => { const s = new Sim({ solo, seed: 5 }); for (let i = 0; i < n; i++) s.addPlayer('p' + i, 'P' + i, i); s.ghost.timer = 1e9; for (const p of s.players.values()) { p.yaw = Math.PI; } return s; }, run = (s, t) => { const ev = []; for (let i = 0; i < t * 20; i++) { s.ghost.mode = 'dormant'; s.ghost.timer = 1e9; s.tick(.05); ev.push(...s.drain()); } return ev; }, names = ev => ev.map(e => e.type).filter(t => /player_|taken|revive|lost/.test(t));
  const s = mk(false, 3), a = s.players.get('p0'), b = s.players.get('p1'); s.down(a, 'caught'); s.down(a, 'caught'); const e = s.drain().filter(e => /^player_/.test(e.type)); assert.equal(e.length, 1); assert.equal(e[0].type, 'player_downed'); assert.equal(s.snapshot().p[0].k, 1);
  b.x = a.x + .5; b.z = a.z; b.hold = true; const x0 = a.x; run(s, 3); assert.equal(a.revive, 0, 'nobody can help while she has hold'); s.input('p0', { x: a.x, z: a.z - .3, yaw: 0, pitch: 0 }); assert.equal(a.x, x0); b.hold = false; run(s, 1); assert(a.bleed > 18 && a.bleed < 20);
  const z = a.z; for (let i = 0; i < 20; i++) { s.input('p0', { x: a.x, z: a.z - .035, yaw: 0, pitch: 0 }); s.tick(.05); } assert(Math.abs(z - a.z - .7) < .02, 'crawls'); s.input('p0', { x: a.x, z: a.z - 3, yaw: 0, pitch: 0 }); assert(s.drain().some(e => e.type === 'correct'), 'but cannot dash');
  b.x = a.x; b.z = a.z; b.hold = true; assert.deepEqual(names(run(s, 4)), ['revive']); b.hold = false; s.down(a, 'dread'); assert.deepEqual(names(run(s, 4)), ['player_killed', 'taken']); assert.equal(s.phase, 'play');
  s.down(b, 'caught'); assert.deepEqual(names(run(s, 25)), ['player_downed', 'taken']); s.down(s.players.get('p2'), 'caught'); assert.deepEqual(names(run(s, 4)), ['player_killed', 'taken', 'lost']);
  const q = mk(true, 1), p = q.players.get('p0'); q.down(p, 'caught'); assert.deepEqual(names(run(q, 3)), ['player_killed']); assert.equal(q.phase, 'play', 'the scene plays out first'); assert.deepEqual(names(run(q, 1)), ['taken', 'lost']); console.log('being taken: ok');
}
{ // hiding: unseen is safe, seen means breath, and breath is not always enough
  const mk = (seed, solo = true) => { const s = new Sim({ solo, seed }); s.addPlayer('a', 'A', 0); const p = s.players.get('a'); const h = s.HIDES[2], f = before(h); p.x = f.x; p.z = f.z; p.lantern = false; return [s, p, h, f]; }, go = (s, t, breath, until) => { const ev = []; for (let i = 0; i < t * 20; i++) { const p = s.players.get('a'); s.input('a', { x: p.x, z: p.z, yaw: 0, pitch: 0, breath: typeof breath === 'function' ? breath(s) : breath }); s.tick(.05); ev.push(...s.drain().map(e => e.type)); if (until && ev.includes(until)) break; } return ev; };
  const chase = (s, h) => { const f = before(h, 1.3); Object.assign(s.ghost, { mode: 'hunt', target: 'a', x: f.x, z: f.z, lost: 0, path: [], ask: null }); };
  for (const h of M.HIDES) { const f = before(h); assert(M.canStand(M.tileAt(f.x, f.z), false)); const [x, z] = M.resolve(f.x, f.z, RULES.radius, false); assert(Math.hypot(x - f.x, z - f.z) < .02, 'room to step out'); const c = M.centre(Math.floor(h.x / 2), Math.floor(h.z / 2)); assert(M.findPath(M.START.x, M.START.z, c.x, c.z, {}), 'reachable'); }
  { const [s, p, h, f] = mk(1); s.ghost.timer = 1e9; s.act('a', 'use'); assert.equal(p.hide, 2); assert.equal(s.drain().find(e => e.type === 'hide').seen, false); const ev = go(s, 20, false); assert(!ev.some(t => /search|pulled|player_/.test(t))); s.input('a', { x: 1, z: 1, yaw: 0, pitch: 0 }); assert.equal(p.x, h.x); s.act('a', 'use'); assert.equal(p.hide, -1); assert(Math.hypot(p.x - f.x, p.z - f.z) < .01); }
  { const [s, p] = mk(2); s.ghost.timer = 1e9; s.act('a', 'use'); const ev = go(s, 9, true); assert.equal(ev.filter(t => t === 'gasp').length, 1, 'lungs run out'); }
  let breathed = 0, held = 0; const N = 300; for (let i = 0; i < N; i++) for (const hold of [0, 1]) { const [s, p, h] = mk(100 + i); chase(s, h); s.act('a', 'use'); assert.equal(s.ghost.mode, 'search'); const ev = go(s, 14, hold ? q => q.ghost.here : false, 'lostTrail'); const got = ev.some(t => /^player_/.test(t)); hold ? held += got : breathed += got; assert(got || ev.includes('lostTrail')); if (got) assert(ev.includes('listen') && ev.includes('unhide')); }
  assert.equal(breathed, N, 'breathing always gives you away'); assert(held / N > .2 && held / N < .45, 'holding it usually, not always, saves you: ' + held / N);
  { const s = new Sim({ seed: 4 }); s.ghost.timer = 1e9; s.addPlayer('a', 'A', 0); s.addPlayer('b', 'B', 1); const f = before(s.HIDES[1]); for (const p of s.players.values()) { p.x = f.x; p.z = f.z; } s.act('a', 'use'); s.act('b', 'use'); assert.equal(s.players.get('b').hide, -1); assert(s.drain().some(e => e.type === 'tell')); }
  console.log('hiding: ok, she still finds', Math.round(held / N * 100) + '% of those who hold their breath');
}
console.log('all sim tests passed');
