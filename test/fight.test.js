import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, S, B, DT } from '../shared/sim.js';
import { KINDS, MOVES, PLAYABLE } from '../shared/moves.js';
import { ZONES, DOJO, STATIONS, push, cell } from '../shared/city.js';
const arena = (a = 'exo', b = 'axe') => { const s = new Sim({ mode: 'duel', place: 'shibuya' }); const p = s.join('A', 'A', a), q = s.join('B', 'B', b); s.begin(); while (s.phase !== 'play') s.tick(); p.x = ZONES[0].x; p.z = ZONES[0].z; q.x = p.x; q.z = p.z + 2; p.yaw = 0; q.yaw = Math.PI; return { s, p, q, n: { A: 0, B: 0 } }; };
const send = (w, who, o) => w.s.input(who, [{ q: ++w.n[who] + (w.base ||= 1), mx: 0, mz: 0, yaw: who === 'A' ? 0 : Math.PI, b: 0, tg: 0, k: w.s.k, ...o }]);
const run = (w, n, a = {}, b = {}) => { for (let i = 0; i < n; i++) { send(w, 'A', a); send(w, 'B', b); w.s.tick(); } };
const evs = (w, t) => w.s.ev.filter(e => e.type === t);

test('the city is the same every time and every open place can be stood in', () => {
  for (const p of [...ZONES, DOJO]) { let free = 0; for (let i = 0; i < 60; i++) { const a = i * 2.4, r = Math.sqrt(i / 60) * (p.r - 3), o = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }; if (!push(o, .5)) free++; } assert.ok(free > 33, p.id + ' ' + free); }
  for (const s of STATIONS) assert.ok(!push({ x: s.x, z: s.z + 4.5 }, .5), s.id); assert.equal(JSON.stringify(cell(9, 27).b[0]), JSON.stringify(cell(9, 27).b[0]));
});
test('a light attack costs health once, and says so', () => { const w = arena(); run(w, 1, { b: B.LIGHT }); run(w, 14); const h = evs(w, 'combat_hit'); assert.equal(h.length, 1); assert.ok(w.q.hp < w.q.mhp && w.q.hp > w.q.mhp - 90); });
test('light attacks chain and the third knocks down', () => { const w = arena('exo', 'oiwa'); let d = 0; for (let i = 0; i < 60; i++) { run(w, 1, { b: i % 4 ? 0 : B.LIGHT }); if (w.q.s === S.KNOCK) d = 1; } assert.ok(d); assert.ok(evs(w, 'combat_hit').length >= 3); });
test('guarding cuts damage, and a guard raised in time parries and staggers', () => {
  const w = arena(); run(w, 20, {}, { b: B.HEAVY }); run(w, 1, { b: B.LIGHT }, { b: B.HEAVY }); run(w, 12, {}, { b: B.HEAVY }); const h = evs(w, 'combat_hit')[0]; assert.equal(h.block, 1); assert.ok(h.dmg < 15);
  const v = arena(); run(v, 1, { b: B.LIGHT }); run(v, 2); run(v, 10, {}, { b: B.HEAVY }); assert.equal(evs(v, 'combat_parry').length, 1); assert.equal(v.p.s, S.STUN); assert.equal(v.q.hp, v.q.mhp);
});
test('the overhead chop goes through a guard', () => { const w = arena('axe', 'exo'); run(w, 10, {}, { b: B.HEAVY }); run(w, 2, { b: B.HEAVY }, { b: B.HEAVY }); run(w, 30, {}, { b: B.HEAVY }); assert.ok(w.q.mhp - w.q.hp > 50); });
test('a dodge at the right moment is untouched', () => { const w = arena('exo', 'kuchi'); run(w, 1, { b: B.LIGHT }); run(w, 3); run(w, 1, {}, { b: B.DODGE, mx: 0, mz: 1 }); run(w, 10); assert.equal(w.q.hp, w.q.mhp); });
test('skills have to cool down', () => { const w = arena('exo', 'axe'); w.q.z += 30; run(w, 1, { b: B.Q }); run(w, 40); const c = w.p.cnt; run(w, 1, { b: B.Q }); run(w, 5); assert.equal(w.p.cnt, c); assert.ok(w.p.cq > 0); });
test('buttons cannot be sent faster than time passes', () => { const w = arena(); const x = w.p.z; for (let i = 0; i < 30; i++) { for (let k = 0; k < 10; k++) send(w, 'A', { mz: -1, b: B.RUN }); w.s.tick(); } assert.ok(Math.abs(w.p.z - x) < 12.5, String(w.p.z - x)); });
test('nonsense from a page does no harm', () => { const w = arena(); w.s.input('A', [{ q: 1e9, mx: NaN, mz: 'x', yaw: Infinity, b: -1, tg: {}, k: null }, null, 5]); w.s.input('A', 'x'); w.s.act('A', 'travel', '../'); w.s.act('A', 'kind', 'b_axe'); w.s.tick(); assert.equal(w.p.k, 'exo'); assert.ok(Number.isFinite(w.p.x + w.p.yaw)); });
test('hair takes hold, and can be broken', () => {
  const w = arena('oiwa', 'exo'); w.q.z = w.p.z + 5; run(w, 2, { b: B.HEAVY }); run(w, 13); assert.equal(w.q.s, S.GRABBED); run(w, 1, {}, { b: B.LIGHT }); assert.equal(w.p.s, S.STUN);
  const v = arena('oiwa', 'exo'); v.q.z = v.p.z + 5; v.q.po = 1; v.s.stagger(v.q, v.p, 2); run(v, 2, { b: B.HEAVY }); run(v, 40); assert.ok(evs(v, 'slam').length === 1 && v.q.mhp - v.q.hp > 200);
});
test('"Am I pretty" stops those who look, not those who turn away', () => { const w = arena('kuchi', 'exo'); run(w, 1, { b: B.F }); run(w, 22); assert.equal(w.q.s, S.STUN); const v = arena('kuchi', 'exo'); v.q.yaw = 0; run(v, 1, { b: B.F }, { yaw: 0 }); run(v, 22, {}, { yaw: 0 }); assert.notEqual(v.q.s, S.STUN); });
test('the axe gets a second wind once', () => { const w = arena('exo', 'axe'); w.q.hp = 320; w.s.wound(w.q, 50, w.p, ''); assert.ok(w.q.rage > 0); const h = w.q.hp; w.s.wound(w.q, 10, w.p, ''); assert.ok(w.q.hp < h); });
test('a duel is rounds, and ends; everyone starts each round whole', () => { const w = arena(); for (let r = 0; r < 3; r++) { w.q.cq = 9; w.s.wound(w.q, 9999, w.p, ''); w.s.wound(w.q, 9999, w.p, ''); assert.equal(w.q.s, S.DEAD); while (w.s.phase === 'play' || w.s.phase === 'end') w.s.tick(); if (r < 2) { assert.equal(w.q.hp, w.q.mhp); assert.equal(w.q.cq, 0); assert.equal(w.q.s, S.FREE); while (w.s.phase !== 'play') w.s.tick(); } } assert.equal(w.s.phase, 'over'); assert.equal(evs(w, 'result')[0].win, w.p.team); });
test('a fallen friend is lifted with E, with nothing left over', () => { const s = new Sim({ mode: 'raid', place: 'yotsuya' }), a = s.join('A', 'a', 'exo'), b = s.join('B', 'b', 'kuchi'); b.x = a.x + 1.2; b.z = a.z; b.bleed = 4; b.cq = 5; s.wound(b, 9999, null, ''); assert.equal(b.s, S.DOWN); for (let i = 0; i < 80 && b.s === S.DOWN; i++) { s.input('A', [{ q: i + 1, mx: 0, mz: 0, yaw: 0, b: B.E, tg: 0, k: s.k }]); a.hp = a.mhp; s.tick(); } assert.ok(b.s !== S.DOWN && b.hp > 300 && b.bleed === 0); });
test('nobody is stuck dead: falling alone in the open city brings you back', () => { const s = new Sim({ mode: 'explore' }), a = s.join('A', 'a', 'exo'); s.wound(a, 9999, null, ''); s.wound(a, 9999, null, ''); assert.equal(a.s, S.DEAD); for (let i = 0; i < 180; i++) s.tick(); assert.ok(a.s < S.DOWN && a.hp > 0); });
test('a vending machine hit hard goes up, hurts, and comes back', () => { const s = new Sim({ mode: 'explore' }), a = s.join('A', 'a', 'axe'); let p; for (let i = 0; i < 1600 && !p; i++) p = cell(i % 40, i / 40 | 0).prop.find(q => q.t === 'v'); a.x = p.x + 1.5; a.z = p.z; a.safe = 0; s.knock(p, null, 2); for (let i = 0; i < 40; i++) s.tick(); assert.ok(s.gone.has(p.id) && a.hp < a.mhp); for (let i = 0; i < 76 * 30; i++) s.tick(); assert.ok(!s.gone.has(p.id)); });
test('a boss changes at half health, and a broken boss is open', () => { const s = new Sim({ mode: 'raid', place: 'yard' }); s.join('A', 'a', 'exo'); const Z = s.zones.get('yard'); Z.wave = 3; Z.st = 'boss'; Z.bn = 0; s.summon(Z, 'b_axe'); const b = s.f.get(Z.boss); b.safe = 0; s.wound(b, b.mhp * .52, null, ''); assert.equal(b.phase, 2); assert.equal(b.mv, 'roar'); b.safe = 0; s.wear(null, b, 9999); assert.equal(b.s, S.STUN); assert.ok(b.weak > 3); });
test('every move used by someone exists, and finishes', () => { for (const k of PLAYABLE) for (const q of 'LHQEF') assert.ok(MOVES[KINDS[k][q]], k + q); for (const m of Object.values(MOVES)) { for (const q of ['next', 'auto', 'hold']) if (m[q]) assert.ok(MOVES[m[q]], m.id); } });
test('computer fighters finish every kind of match, and no fighter always loses', { timeout: 120000 }, () => {
  const won = {}, met = {}; for (let n = 0; n < 48; n++) { const a = PLAYABLE[n % 4], b = PLAYABLE[(n + 1 + (n / 4 | 0) % 3) % 4], s = new Sim({ mode: 'duel', place: ZONES[n % 6].id }), p = s.join('A', 'a', a), q = s.join('B', 'b', b); p.human = q.human = false; p.bot = q.bot = true; p.skill = q.skill = .6; s.begin(); let t = 0; while (s.phase !== 'over' && t++ < 30 * 600) { s.tick(); s.ev = s.ev.filter(e => e.type === 'result'); } assert.equal(s.phase, 'over', a + b); const w = s.ev[0].win === p.team ? a : b; won[w] = (won[w] || 0) + 1; met[a] = (met[a] || 0) + 1; met[b] = (met[b] || 0) + 1; s.T = t; (globalThis.len ||= []).push(t / 30); }
  console.log('wins', won, 'of', met, 'average seconds', (len.reduce((a, b) => a + b) / len.length).toFixed(0)); for (const k of PLAYABLE) assert.ok((won[k] || 0) > 1, k);
});
