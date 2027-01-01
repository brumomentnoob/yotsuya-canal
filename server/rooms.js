// Rooms, and the clock that runs each fight. Pages send buttons; everything else is decided in shared/sim.js.
import { Sim, MODES, DT } from '../shared/sim.js';
import { ZONES } from '../shared/city.js';
import { PLAYABLE } from '../shared/moves.js';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MAX_ROOMS = 60, IDLE = 150e3, clean = s => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14), OWNNAME = { combat_hit: 1, combat_parry: 1, combat_stagger: 1, combat_kill: 1, health_sync: 1 };
const opts = m => ({ mode: MODES[m.mode] ? m.mode : 'explore', place: ZONES.some(z => z.id === m.place) ? m.place : 'shibuya', ally: !!m.ally, clean: Array.isArray(m.clean) ? m.clean.filter(z => typeof z === 'string').slice(0, 12) : [] });
export function attachRooms(io) {
  const rooms = new Map(), code = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[Math.random() * LETTERS.length | 0]).join(''); while (rooms.has(c)); return c; };
  const lobby = r => io.to(r.code).emit('lobby', { code: r.code, open: r.open, host: r.host, mode: r.o.mode, place: r.o.place, playing: !!r.sim, max: MODES[r.o.mode].max, wait: r.until ? Math.max(0, Math.round((r.until - Date.now()) / 1000)) : 0, players: [...r.m].map(([id, m]) => ({ id, name: m.name, kind: m.kind })) });
  function begin(r) {
    clearTimeout(r.timer); r.until = 0; const s = r.sim = new Sim({ ...r.o }); for (const [id, m] of r.m) { const f = s.join(id, m.name, m.kind); if (r.o.ally && r.m.size === 1 && !s.M.arena) s.ally(f); } if (s.M.arena) s.begin(); for (const id of r.m.keys()) io.to(id).emit('hello', s.hello(s.bySock(id))); s.drain(); clearInterval(r.loop); let last = performance.now(), owe = 0, n = 0;
    r.loop = setInterval(() => {
      const now = performance.now(); owe = Math.min(.2, owe + (now - last) / 1000); last = now; let ran = 0; while (owe >= DT) { owe -= DT; s.tick(); ran++; } if (!ran) return;
      const E = s.drain(); for (const e of E) { if (e.type === 'who' || e.type === 'gone' || e.x === undefined || s.mode !== 'explore') { if (OWNNAME[e.type]) io.to(r.code).emit(e.type, e); else io.to(r.code).emit('ev', e); } else for (const id of r.m.keys()) { const f = s.bySock(id); if (f && Math.hypot(f.x - e.x, f.z - e.z) < 150) OWNNAME[e.type] ? io.to(id).emit(e.type, e) : io.to(id).emit('ev', e); } }
      if (++n % 2 === 0) { s.frame(); for (const id of r.m.keys()) io.to(id).volatile.emit('s', s.view(s.bySock(id))); }
      const t = Date.now(); if (r.open) for (const m of [...r.m.values()]) if (t - m.seen > IDLE) m.kick();
    }, 1000 / 30); lobby(r);
  }
  io.on('connection', socket => {
    let room = null, budget = 200, since = Date.now(); socket.use((_, next) => { const n = Date.now(); budget = Math.min(200, budget + (n - since) * .09); since = n; if (budget >= 1) { budget--; next(); } });
    const enter = (r, m) => { const kind = PLAYABLE.includes(m.kind) ? m.kind : 'exo', me = { name: clean(m.name) || ['Traveller', 'Night owl', 'Last train', 'Lantern'][Math.random() * 4 | 0], kind, seen: Date.now(), k: '', kick: () => { socket.emit('idle'); leave(); } }; r.m.set(socket.id, me); room = r; socket.join(r.code); let hello = null; if (r.sim) { const f = r.sim.join(socket.id, me.name, kind); hello = r.sim.hello(f); } lobby(r); return { ok: true, code: r.code, id: socket.id, hello }; };
    const leave = () => { const r = room; if (!r) return; room = null; r.m.delete(socket.id); socket.leave(r.code); r.sim?.leave(socket.id); if (!r.m.size) { clearInterval(r.loop); clearTimeout(r.timer); rooms.delete(r.code); return; } if (r.host === socket.id) r.host = r.m.keys().next().value; lobby(r); };
    const on = (n, fn) => socket.on(n, (a, b) => { const ack = typeof a === 'function' ? a : typeof b === 'function' ? b : () => {}; try { fn(a && typeof a === 'object' ? a : {}, ack); } catch (e) { console.error(n, e); } });
    const make = (m, open) => { const r = { code: code(), o: opts(m), open, host: socket.id, m: new Map(), sim: null, loop: null, timer: null, until: 0 }; rooms.set(r.code, r); return r; }, full = ack => { ack({ ok: false, error: 'full' }); };
    on('create', (m, ack) => { if (rooms.size >= MAX_ROOMS) return full(ack); leave(); ack(enter(make(m, false), m)); });
    on('join', (m, ack) => { const r = rooms.get(String(m.code ?? '').toUpperCase()); if (!r) return ack({ ok: false, error: 'none' }); if (r === room) return ack({ ok: true, code: r.code, id: socket.id }); if (r.m.size >= MODES[r.o.mode].max) return ack({ ok: false, error: 'max' }); leave(); ack(enter(r, m)); });
    on('quick', (m, ack) => { leave(); const o = opts(m), r = [...rooms.values()].find(q => q.open && q.o.mode === o.mode && (o.mode !== 'raid' || q.o.place === o.place) && q.m.size < MODES[o.mode].max && !(q.sim && (q.sim.phase === 'over' || MODES[o.mode].arena && o.mode !== 'ffa'))); if (r) { const a = enter(r, m); ack(a); if (!r.sim && r.m.size >= (MODES[o.mode].need || MODES[o.mode].max)) begin(r); return; } if (rooms.size >= MAX_ROOMS) return full(ack); const n = make(m, true); if (MODES[o.mode].arena) { n.until = Date.now() + 12e3; n.timer = setTimeout(() => { if (!n.sim && n.m.size) begin(n); }, 12e3); ack(enter(n, m)); } else { ack(enter(n, m)); begin(n); } });
    on('count', (_, ack) => ack({ ok: true, n: [...rooms.values()].reduce((n, r) => n + r.m.size, 0) }));
    on('start', () => { if (room && room.host === socket.id && !room.sim) begin(room); });
    on('set', m => { if (!room || room.open || room.host !== socket.id || room.sim) return; room.o = { ...room.o, ...opts({ ...room.o, ...m }) }; lobby(room); });
    on('kind', m => { const me = room?.m.get(socket.id); if (me && !room.sim && PLAYABLE.includes(m.kind)) { me.kind = m.kind; lobby(room); } });
    on('again', () => { const s = room?.sim; if (s && room.host === socket.id && s.phase === 'over') s.again(); });
    on('lobby', () => { if (room && room.host === socket.id && room.sim?.phase === 'over' && !room.open) { clearInterval(room.loop); room.sim = null; lobby(room); io.to(room.code).emit('back'); } });
    on('in', m => { const s = room?.sim; if (!s) return; const me = room.m.get(socket.id), c = m.c?.at?.(-1); if (me && c) { const k = `${c.mx},${c.b},${c.yaw}`; if (k !== me.k) { me.k = k; me.seen = Date.now(); } } s.input(socket.id, m.c); });
    on('act', m => { const t = String(m.t); if (t !== 'retry') room?.sim?.act(socket.id, t, m.a); }); on('leave', leave); socket.on('disconnect', leave);
  }); return rooms;
}
