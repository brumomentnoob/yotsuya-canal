// Lobby, rooms and the authoritative loop.
import { Sim } from '../shared/sim.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MAX = 4, HZ = 20, MAX_ROOMS = 150;
const clean = s => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || 'Traveller';

export function attachRooms(io) {
  const rooms = new Map();
  const newCode = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); while (rooms.has(c)); return c; };
  const lobby = r => io.to(r.code).emit('lobby', {
    code: r.code, host: r.host, playing: !!r.sim,
    players: [...r.members].map(([id, m]) => ({ id, name: m.name, slot: m.slot, voice: m.voice })),
  });
  const flush = r => {
    for (const e of r.sim.drain()) (e.type === 'correct' || e.type === 'tell') ? io.to(e.id).emit('ev', e) : io.to(r.code).emit('ev', e);
  };
  function begin(r) {
    r.sim = new Sim();
    for (const [id, m] of r.members) r.sim.addPlayer(id, m.name, m.slot);
    io.to(r.code).emit('begin', r.sim.snapshot());
    clearInterval(r.loop);
    let last = performance.now();
    r.loop = setInterval(() => {
      const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
      r.sim.tick(dt); flush(r);
      io.to(r.code).volatile.emit('s', r.sim.snapshot());
      if (r.sim.phase !== 'play') { io.to(r.code).emit('s', r.sim.snapshot()); clearInterval(r.loop); r.loop = null; }
    }, 1000 / HZ);
  }

  io.on('connection', socket => {
    let room = null, budget = 120, since = Date.now();
    socket.use((_, next) => { // about 20 inputs a second is normal; drop floods
      const now = Date.now(); budget = Math.min(120, budget + (now - since) * .06); since = now;
      if (budget >= 1) { budget--; next(); }
    });
    const enter = (r, name) => {
      const taken = [...r.members.values()].map(m => m.slot), slot = [0, 1, 2, 3].find(s => !taken.includes(s));
      r.members.set(socket.id, { name: clean(name), slot, voice: false });
      room = r; socket.join(r.code);
      if (r.sim?.phase === 'play') { r.sim.addPlayer(socket.id, clean(name), slot); }
      lobby(r);
      return { ok: true, code: r.code, id: socket.id, playing: r.sim?.phase === 'play' ? r.sim.snapshot() : null };
    };
    const leave = () => {
      const r = room; if (!r) return; room = null;
      r.members.delete(socket.id); socket.leave(r.code);
      if (r.sim) r.sim.removePlayer(socket.id);
      io.to(r.code).emit('gone', socket.id);
      if (!r.members.size) { clearInterval(r.loop); rooms.delete(r.code); return; }
      if (r.host === socket.id) r.host = r.members.keys().next().value;
      lobby(r);
    };
    const on = (name, fn) => socket.on(name, (a, ack) => {
      const reply = typeof a === 'function' ? a : typeof ack === 'function' ? ack : () => {};
      fn(typeof a === 'object' && a ? a : {}, reply);
    });
    on('create', (m, ack) => { if (rooms.size >= MAX_ROOMS) return ack({ ok: false, error: 'Every room is taken. Try again in a few minutes.' }); leave(); const code = newCode(), r = { code, host: socket.id, members: new Map(), sim: null, loop: null }; rooms.set(code, r); ack(enter(r, m.name)); });
    on('join', (m, ack) => {
      const r = rooms.get(String(m.code ?? '').toUpperCase());
      if (!r) return ack({ ok: false, error: 'No room has that code.' });
      if (r === room) return ack({ ok: true, code: r.code, id: socket.id, playing: null });
      if (r.members.size >= MAX) return ack({ ok: false, error: 'That room already holds four.' });
      leave(); ack(enter(r, m.name));
    });
    on('start', () => { if (room && room.host === socket.id && room.sim?.phase !== 'play') { begin(room); lobby(room); } });
    on('leave', leave);
    on('in', m => { if (room?.sim?.phase === 'play') room.sim.input(socket.id, m); });
    on('act', m => { if (room?.sim?.phase === 'play') { room.sim.act(socket.id, m.type, m.arg); flush(room); } });
    // WebRTC voice: the server only passes notes between people in the same room
    on('voice', m => { const me = room?.members.get(socket.id); if (me) { me.voice = !!m.on; lobby(room); } });
    on('sig', m => { if (room?.members.has(m.to)) io.to(m.to).emit('sig', { from: socket.id, data: m.data }); });
    socket.on('disconnect', leave);
  });
  return rooms;
}
