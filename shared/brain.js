// How the dead, the bosses and the computer's own fighters decide what to do next.
import { S, B, MOVES, KINDS } from './moves.js';
import { angle } from './body.js';
import { ray } from './city.js';
const R = Math.random, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), FEEL = [0, .6, -.6, 1.2, -1.2, 1.9, -1.9];
/** Walk toward a place, feeling for a way round whatever stands between. */
function toward(f, c, x, z, k = 1) {
  const a = Math.atan2(x - f.x, z - f.z), ai = f.ai; if ((ai.feel = (ai.feel || 0) - 1) <= 0) { ai.feel = 6 + (R() * 4 | 0); ai.way = 0; const L = Math.min(5, Math.hypot(x - f.x, z - f.z)); let best = -1; for (const q of FEEL) { const s = ai.side < 0 ? -q : q, t = ray(f.x, f.z, f.x + Math.sin(a + s) * L, f.z + Math.cos(a + s) * L, .5, KINDS[f.k].rad); const v = t - Math.abs(q) * .18; if (v > best) { best = v; ai.way = s; } if (t >= 1) break; } if (f.bump && R() < .1) ai.side = -(ai.side || 1); }
  c.mx = Math.sin(a + ai.way) * k; c.mz = Math.cos(a + ai.way) * k;
}
function strafe(f, c, T, want, k = .7) { const ai = f.ai, a = Math.atan2(T.x - f.x, T.z - f.z), d = dist(f, T); if ((ai.turnT = (ai.turnT || 0) - 1) < 0) { ai.turnT = 25 + R() * 50; ai.orb = R() < .5 ? -1 : 1; } const e = Math.max(-1, Math.min(1, (d - want) * .8)); c.mx = (Math.sin(a) * e + Math.cos(a) * ai.orb * .8) * k; c.mz = (Math.cos(a) * e - Math.sin(a) * ai.orb * .8) * k; }
const alive = f => f && f.s < S.DOWN;

/** sim: for asking who is near. Returns the command for this tick. */
export function think(sim, f) {
  const c = f.cmd, k = KINDS[f.k], ai = f.ai; c.mx = c.mz = 0; c.b = 0; c.mv = ''; c.tg = 0; c.yaw = f.yaw; if (f.s >= S.DOWN && f.s !== S.CHAN) return c; ai.wait = (ai.wait || 0) - 1 / 30;
  if ((ai.look = (ai.look || 0) - 1) <= 0 || !alive(sim.f.get(ai.tg))) { ai.look = 20 + R() * 20; const T = sim.nearest(f, k.play ? 60 : f.zone ? 90 : 40, ai.tg); ai.tg = T ? T.id : 0; }
  const T = sim.f.get(ai.tg); if (T) { c.tg = T.id; c.yaw = Math.atan2(T.x - f.x, T.z - f.z); }
  if (k.boss) boss(sim, f, c, k, T); else if (k.play) duel(sim, f, c, k, T); else if (T) small(sim, f, c, T); else if (f.home && Math.hypot(f.x - f.home.x, f.z - f.home.z) > 3) toward(f, c, f.home.x, f.home.z, .4); return c;
}
function small(sim, f, c, T) {
  const d = dist(f, T), ai = f.ai, busy = sim.busy(T, f); if (f.s !== S.FREE) return;
  if (f.k === 'husk') { if (d < 2.3 && ai.wait <= 0 && busy < 2) { c.mv = R() < .24 ? 'hG' : 'hL'; ai.wait = 1.1 + R() * 1.4; } else if (d > 2.0 && (busy < 2 || d > 5)) toward(f, c, T.x, T.z, d > 9 ? 1.25 : .9); else strafe(f, c, T, 4.2, .45); }
  else if (f.k === 'crawl') { if (d < 2 && ai.wait <= 0 && busy < 2) { c.mv = 'cL'; ai.wait = .9 + R(); } else if (d > 4 && d < 7.5 && ai.wait <= 0 && busy < 2 && ray(f.x, f.z, T.x, T.z, .5) >= 1) { c.mv = 'cJ'; ai.wait = 2 + R() * 1.5; } else if (ai.wait > .7) strafe(f, c, T, 6.5, .8); else toward(f, c, T.x, T.z, 1); }
  else { const see = ray(f.x, f.z, T.x, T.z, 1.2) >= 1; if (d < 3.4 && ai.wait <= .4 && !(f.ce > 0)) { c.mv = 'wB'; f.ce = 7; ai.wait = 1.6; } else if (d < 19 && ai.wait <= 0 && see) { c.mv = 'wP'; ai.wait = 2.2 + R() * 1.6; } else if (!see || d > 15) toward(f, c, T.x, T.z, 1); else strafe(f, c, T, 10, .8); }
}
function boss(sim, f, c, k, T) {
  const ai = f.ai, two = f.phase > 1; if (!T || f.s !== S.FREE) { if (!T && f.home) toward(f, c, f.home.x, f.home.z, .5); return; } const d = dist(f, T), use = (...o) => { let w = 0; for (const [, q, ok] of o) if (ok) w += q; if (!w) return false; let r = R() * w; for (const [mv, q, ok] of o) if (ok && (r -= q) <= 0) { if (mv === ai.last && R() < .6) continue; c.mv = ai.last = mv; ai.wait = (two ? .35 : .8) + R() * (two ? .5 : .9); return true; } return false; };
  const see = ray(f.x, f.z, T.x, T.z, 1.2) >= 1, crowd = sim.near(f, 6).length, cd = (n, s) => { ai[n] = (ai[n] || 0); if (ai[n] > sim.now) return false; return s; }, spend = (n, s) => { if (c.mv) ai[n] = sim.now + s; };
  if (f.leash && Math.hypot(f.x - f.home.x, f.z - f.home.z) > f.leash) { toward(f, c, f.home.x, f.home.z, 1); return; }
  if (ai.wait <= 0) {
    if (f.k === 'b_kuchi') { const ask = cd('ask', true); if (use(['bkL1', 4, d < 4.5], [two ? 'bkD2' : 'bkD', 3, d > 4.5 && d < 16 && see], ['bkS', two ? 3 : 1.6, crowd && d < 5], ['bkF', 2, d > 5 && see], ['bkA', 2.4, ask && d < 16])) { if (c.mv === 'bkA') spend('ask', two ? 13 : 20); return; } }
    if (f.k === 'b_oiwa') { const pool = cd('pool', true), gr = cd('grab', true), sc = cd('scr', two || crowd > 1); if (use(['boW', 4, d < 7.5], ['boG', 3, gr && d > 4 && d < 14 && see], ['boP', 3, pool], ['boB', 2, d > 9 || two], ['boS', 2.2, sc && d < 9], ['boE', 2, two && d > 4 && see])) { if (c.mv === 'boP') spend('pool', two ? 6 : 10); if (c.mv === 'boG') spend('grab', 7); if (c.mv === 'boS') spend('scr', 14); return; } }
    if (f.k === 'b_axe') { const q = cd('q', true), ch = cd('ch', true); if (use(['baL1', 4, d < 5.5], ['baH', 3, d < 6], ['baC', 3, ch && d > 6 && see], ['baQ', two ? 3 : 1.6, q && d < 8], ['baT', 2, d > 7 && see])) { if (c.mv === 'baQ') spend('q', two ? 7 : 11); if (c.mv === 'baC') spend('ch', two ? 5 : 9); return; } }
  }
  const want = f.k === 'b_oiwa' ? 6 : 3.2; if (d > want + 1.5 || !see) toward(f, c, T.x, T.z, two ? 1.1 : .9); else strafe(f, c, T, want, .5);
}
/** A computer fighter in the arena, or a partner on the street. f.skill 0..1. */
function duel(sim, f, c, k, T) {
  const ai = f.ai, sk = f.skill ?? .5, lead = f.follow && sim.f.get(f.follow);
  if (f.s === S.CHAN) { c.b = B.E; return; }
  if (lead) { const pal = sim.fallen(f, 30); if (pal && (!T || dist(f, T) > 3 || R() < .02 || ai.help)) { ai.help = pal.id; const d = dist(f, pal); c.tg = 0; if (d < 1.7) { if (f.s === S.FREE) { c.b = (f.pb & B.E) ? 0 : B.E; c.yaw = Math.atan2(pal.x - f.x, pal.z - f.z); } } else { toward(f, c, pal.x, pal.z); c.b = d > 6 ? B.RUN : 0; } return; } ai.help = 0;
    const L = dist(f, lead); if (L > 75) { sim.place(f, lead.x + 2, lead.z + 2); return; } if (!T || L > 24) { if (L > 4) { toward(f, c, lead.x, lead.z); if (L > 7) c.b = B.RUN; } c.tg = T && L < 24 ? T.id : 0; return; } }
  if (!T) return; const d = dist(f, T), m = MOVES[T.mv], facing = Math.abs(angle(T.yaw, Math.atan2(f.x - T.x, f.z - T.z)));
  // an attack is on its way: each one is noticed once, and answered or not
  const key = T.s === S.MOVE ? T.mv + T.cnt : ''; if (key && key !== ai.saw && m && m.dmg && facing < 1.1 && d < (m.reach || 12) + (m.step ? 5 : 1.5)) { ai.saw = key; const r = R(); ai.ans = r < sk * .62 ? 'guard' : r < sk * .98 ? 'dodge' : ''; ai.at = Math.max(0, m.w - T.t - .02 - R() * .16 * (1.3 - sk)); if (m.type === 'flash') ai.ans = r < sk ? 'turn' : ''; if ((m.type === 'grab' || m.pierce > .5) && ai.ans === 'guard') ai.ans = 'dodge'; }
  if (ai.ans) { ai.at -= 1 / 30; if (ai.ans === 'turn') { c.yaw = Math.atan2(f.x - T.x, f.z - T.z); c.tg = 0; c.mx = Math.sin(c.yaw); c.mz = Math.cos(c.yaw); if (T.s !== S.MOVE) ai.ans = ''; return; } if (ai.at <= 0) { if (ai.ans === 'dodge') { c.b = f.pb & B.DODGE ? 0 : B.DODGE; const q = Math.atan2(f.x - T.x, f.z - T.z) + (R() < .5 ? 1.2 : -1.2); c.mx = Math.sin(q); c.mz = Math.cos(q); if (c.b) ai.ans = ''; return; } c.b = B.HEAVY; if (T.s !== S.MOVE || T.t > (MOVES[T.mv]?.w || 0) + .22) { ai.ans = ''; ai.wait = 0; } return; } }
  if (f.s === S.GRABBED) { if (f.t > .1 && f.t < .36 && R() < sk * .13) c.b = B.HEAVY; return; }
  const near = k.L === 'oL1' ? 3.9 : 2.1; if (f.s === S.MOVE) { const q = MOVES[f.mv]; if (q?.next && f.t > q.w && R() < .25 + sk * .4) c.b = f.pb & B.LIGHT ? 0 : B.LIGHT; return; } if (f.s !== S.FREE) return;
  if (ai.wait <= 0) {
    const see = ray(f.x, f.z, T.x, T.z, 1.2) >= 1, r = R(); ai.wait = (.12 + R() * .5) * (1.5 - sk);
    if (f.cf <= 0 && r < .22 && d < (k.F === 'kF' ? 8 : 4.5)) { c.b = B.F; return; } if (see && f.cq <= 0 && r < .5 && (k.Q === 'eQ' ? d < 8 : d > 3.5 && d < 12)) { c.b = B.Q; return; } if (see && f.ce <= 0 && r < .7 && d > 5 && d < 20) { c.b = B.E; return; }
    if (d < near + .7) { if (T.s === S.GUARD && r < .7 || T.s === S.STUN || r < .16) { ai.ans = 'guard'; ai.saw = ''; ai.at = 0; c.b = f.ch > 0 ? B.LIGHT : 0; if (f.ch <= 0) c.mv = k.H, f.ch = MOVES[k.H].cd || 0; ai.ans = ''; return; } c.b = B.LIGHT; return; }
  }
  if (d > near + .4) { if (f.po < f.mpo * .3 && d < 9 && R() < .9) strafe(f, c, T, 8, .9); else { toward(f, c, T.x, T.z); if (d > 9) c.b = B.RUN; } } else strafe(f, c, T, near, .8);
}
