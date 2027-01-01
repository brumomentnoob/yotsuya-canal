// What one fighter does with one thirtieth of a second. The server and the player's own page both run exactly this, so a button answers at once and the two still agree.
import { S, B, MOVES, KINDS, DODGE_T } from './moves.js';
import { push } from './city.js';
export const DT = 1 / 30, TAU = Math.PI * 2;
export const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + (Math.abs(d) < k ? d : Math.sign(d) * k); };
export const angle = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
/** These travel to the player's own page whole. */
export const OWN = ['x', 'z', 'yaw', 'vx', 'vz', 'kx', 'kz', 's', 't', 'mv', 'n', 'nt', 'buf', 'bt', 'pb', 'hp', 'mhp', 'po', 'mpo', 'st', 'cq', 'ce', 'cf', 'ch', 'rush', 'calm', 'dur', 'dx', 'dz', 'rage', 'slow', 'tg', 'gt'];
export function fresh(id, kind, x, z, team) { const k = KINDS[kind]; return { id, k: kind, team, x, z, yaw: 0, vx: 0, vz: 0, kx: 0, kz: 0, s: S.FREE, t: 0, mv: '', n: 0, nt: 0, buf: 0, bt: 0, pb: 0, hp: k.hp, mhp: k.hp, po: k.po, mpo: k.po, st: 100, cq: 0, ce: 0, cf: 0, ch: 0, rush: 0, calm: 9, dur: 0, dx: 0, dz: 0, rage: 0, slow: 0, tg: 0, gt: 0 }; }
const CD = { Q: 'cq', E: 'ce', F: 'cf', H: 'ch' };
const go = (f, s, dur = 0) => { f.s = s; f.t = 0; f.dur = dur; f.mv = ''; };
export { go };
/** Start a move. Turns toward whoever is being fought, if they are close enough. */
export function begin(f, id, c, env) {
  const m = MOVES[id]; f.s = S.MOVE; f.t = 0; f.mv = id; f.dur = m.T; f.buf = 0; f.calm = 0; f.rush = 0;
  const T = f.tg ? env.find(f.tg) : null, d = T ? Math.hypot(T.x - f.x, T.z - f.z) : 99, lim = Math.max(6, m.far || 0, m.reach || 0, m.speed ? 30 : 0); f.yaw = T && d < lim && d > .05 ? Math.atan2(T.x - f.x, T.z - f.z) : c.yaw; env.start?.(f, m);
}
function act(f, c, env, k) {
  if (!f.buf || f.bt <= 0) return false; const b = f.buf;
  if (b === B.DODGE) { if (f.st < 16) return false; f.st -= 20; go(f, S.DODGE, DODGE_T); f.buf = 0; f.calm = 0; const l = Math.hypot(c.mx, c.mz); if (l > .2) { f.dx = c.mx / l; f.dz = c.mz / l; } else { f.dx = -Math.sin(f.yaw); f.dz = -Math.cos(f.yaw); } env.start?.(f, null); return true; }
  if (b === B.LIGHT) { if (!k.L) return false; const m = MOVES[f.n && f.nt > 0 ? MOVES[f.n]?.next : 0] ? MOVES[f.n].next : k.L; begin(f, m, c, env); f.n = m; f.nt = MOVES[m].T + .35; return true; }
  if (b === B.HEAVY) { f.buf = 0; if (c.b & B.HEAVY) { go(f, S.GUARD); return true; } if (f.ch > 0) return false; begin(f, k.H, c, env); f.ch = MOVES[k.H].cd || 0; return true; }
  const q = b === B.Q ? 'Q' : b === B.E ? 'E' : 'F'; if (!k[q] || f[CD[q]] > 0) return false; begin(f, k[q], c, env); f[CD[q]] = MOVES[k[q]].cd * (f.cdk || 1); return true;
}
/** somebody stands right in front */
function ahead(f, k, env) { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); for (const t of env.all()) { if (t.id === f.id || t.s >= S.DOWN) continue; const dx = t.x - f.x, dz = t.z - f.z, r = k.rad + KINDS[t.k].rad + .3; if (dx * dx + dz * dz < r * r && dx * s + dz * c > 0) return true; } return false; }
/** c: { mx, mz: where they want to go (world), yaw: where they look, b: buttons, tg: who they are fighting, mv: a move asked for by name (only the dead do this) } */
export function step(f, c, dt, env) {
  const k = KINDS[f.k]; f.tg = c.tg || 0; const edge = c.b & ~f.pb; f.pb = c.b; if (edge & 63) { for (const b of [B.DODGE, B.HEAVY, B.LIGHT, B.Q, B.E, B.F]) if (edge & b) { f.buf = b; f.bt = .3; break; } }
  f.t += dt; f.bt -= dt; if (f.nt > 0 && (f.nt -= dt) <= 0) f.n = 0; f.calm += dt; if (f.slow > 0) f.slow -= dt; if (f.rage > 0) f.rage -= dt; if (f.gt > 0) f.gt -= dt;
  const quick = f.rage > 0 ? 1.25 : 1; for (const q of ['cq', 'ce', 'cf', 'ch']) if (f[q] > 0) f[q] -= dt * quick;
  let wx = 0, wz = 0, acc = 16, drive = 0; const l = Math.hypot(c.mx, c.mz), nx = l > 1 ? c.mx / l : c.mx, nz = l > 1 ? c.mz / l : c.mz, move = l > .08; let run = k.run * (f.slow > 0 ? .55 : 1) * (f.rage > 0 ? 1.18 : 1) * (f.haste || 1);
  switch (f.s) {
    case S.FREE: {
      if (c.mv && MOVES[c.mv]) { begin(f, c.mv, c, env); break; }
      if (act(f, c, env, k)) break;
      const sprint = move && (c.b & B.RUN) && f.st > 1; if (sprint) { if (f.calm < 4) { f.st -= 11 * dt; run *= 1.35; f.rush = 0; } else { f.rush = Math.min(1, f.rush + dt * .5); run *= 1.55 + f.rush * .95; } } else f.rush = 0;
      if (!sprint && f.st < 100) f.st = Math.min(100, f.st + 30 * dt);
      wx = nx * run; wz = nz * run; if (move) f.yaw = f.tg && !sprint ? turn(f.yaw, c.yaw, 12 * dt) : turn(f.yaw, Math.atan2(nx, nz), (k.turn || 13) * dt); else if (f.calm < 3 || f.tg) f.yaw = turn(f.yaw, c.yaw, 10 * dt); break;
    }
    case S.MOVE: {
      const m = MOVES[f.mv]; if (!m) { go(f, S.FREE); break; } if (m.step && f.t >= m.step[0] && f.t - dt < m.step[1]) { if (m.ghost || !ahead(f, k, env)) drive = m.step[2] * Math.min(1, (m.step[1] - (f.t - dt)) / dt); acc = 60; }
      if (f.t < m.w * .7 && !m.stuck) { const T = f.tg ? env.find(f.tg) : null; if (T) f.yaw = turn(f.yaw, Math.atan2(T.x - f.x, T.z - f.z), (k.boss ? 3.2 : 5) * dt); }
      if (m.type === 'flash' || m.slow) { wx = nx * run * .35; wz = nz * run * .35; } if (f.t >= m.w && f.t - dt < m.w + m.a) env.live?.(f, m, dt);
      if (f.s !== S.MOVE || f.mv !== m.id) break; // something happened to them meanwhile
      const over = (f.t - m.w - m.a) / m.r; if (over > 0 && m.auto && over >= 1) { begin(f, m.auto, c, env); break; }
      if (over > 0 && m.type === 'blink' && f.buf === B.LIGHT && f.bt > 0) { begin(f, m.next, c, env); f.buf = 0; break; }
      if (over > 0 && f.buf === B.DODGE && act(f, c, env, k)) break; if (over >= m.cut && f.buf && act(f, c, env, k)) break; if (over >= 1) go(f, S.FREE); break;
    }
    case S.GUARD: {
      f.yaw = turn(f.yaw, c.yaw, 14 * dt); wx = nx * run * .38; wz = nz * run * .38; if (edge & B.DODGE && act(f, c, env, k)) break;
      if (edge & B.LIGHT && act(f, c, env, k)) break; if (!(c.b & B.HEAVY) && f.t > .05) { const quickTap = f.t < .24; go(f, S.FREE); if (quickTap && f.ch <= 0) { begin(f, k.H, c, env); f.ch = MOVES[k.H].cd || 0; } } if (f.st < 100) f.st = Math.min(100, f.st + 8 * dt); break;
    }
    case S.DODGE: { const q = Math.max(0, 1 - f.t / f.dur); wx = f.dx * (4 + 13 * q); wz = f.dz * (4 + 13 * q); acc = 80; if (f.t > f.dur * .78 && f.buf && f.buf !== B.DODGE && act(f, c, env, k)) break; if (f.t >= f.dur) go(f, S.FREE); break; }
    case S.HURT: case S.STUN: if (f.t >= f.dur) { const was = f.s; go(f, S.FREE); if (was === S.STUN) f.po = f.mpo; } break;
    case S.KNOCK: if (f.t >= f.dur) go(f, S.RISE, .5); break;
    case S.RISE: if (f.t > .12 && f.buf === B.DODGE && act(f, c, env, k)) break; if (f.t >= f.dur) go(f, S.FREE); break;
    case S.GRABBED: if (edge & (B.HEAVY | B.DODGE | B.LIGHT) && f.t < .42) env.escape?.(f); else if (f.t > 1.6) go(f, S.FREE); break;
    case S.CHAN: if (move || edge & 15 || !(c.b & B.E) || f.t >= f.dur) { const done = f.t >= f.dur; go(f, S.FREE); env.done?.(f, done); } break;
    case S.DOWN: wx = nx * .55; wz = nz * .55; if (move) f.yaw = turn(f.yaw, Math.atan2(nx, nz), 3 * dt); break;
  }
  const e = Math.min(1, acc * dt); if (drive) { f.vx = Math.sin(f.yaw) * drive; f.vz = Math.cos(f.yaw) * drive; } else { f.vx += (wx - f.vx) * e; f.vz += (wz - f.vz) * e; }
  const fade = Math.exp(-5.5 * dt); f.kx *= fade; f.kz *= fade; if (Math.abs(f.kx) + Math.abs(f.kz) < .05) f.kx = f.kz = 0;
  const X = (f.vx + f.kx) * dt, Z = (f.vz + f.kz) * dt, n = Math.ceil(Math.hypot(X, Z) / .4) || 1; let bump = false; for (let i = 0; i < n; i++) { f.x += X / n; f.z += Z / n; bump = push(f, k.rad, env.gone) || bump; } f.bump = bump;
  if (f.s !== S.GRABBED && !(f.s === S.MOVE && MOVES[f.mv]?.ghost) && f.s < S.DOWN) for (const t of env.all()) { if (t.id === f.id || t.s >= S.DOWN || t.s === S.GRABBED) continue; const dx = f.x - t.x, dz = f.z - t.z, r = k.rad + KINDS[t.k].rad, d = dx * dx + dz * dz; if (d >= r * r || d < 1e-6) continue; const q = Math.sqrt(d), e = (r - q) * (KINDS[t.k].boss ? .8 : .45) / q; f.x += dx * e; f.z += dz * e; push(f, k.rad, env.gone); } // bodies have width
  env.hold?.(f);
}
