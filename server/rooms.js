// Lobby, rooms and the authoritative loop.
import { Sim } from '../shared/sim.js';
import { INTRO } from '../shared/tale.js';
import { finished } from './runs.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MAX = 4, HZ = 20, MAX_ROOMS = 150;
const clean = s => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || 'Traveller';

const STRANGERS = ['Lamplighter', 'Ferryman', 'Pilgrim', 'Night watch'], IDLE = 75; // seconds a stranger may stand still

const which = n => n === 2 || n === 3 ? n : 1;

export function attachRooms(io) {
  const rooms = new Map();
  const newCode = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); while (rooms.has(c)); return c; };
  const lobby = r => io.to(r.code).emit('lobby', {
    code: r.code, open: !!r.open, chapter: r.chapter, host: r.host, playing: !!r.sim,
    players: [...r.members].map(([id, m]) => ({ id, name: m.name, slot: m.slot, voice: m.voice })),
  });
  const flush = r => {
    for (const e of r.sim.drain()) (e.type === 'correct' || e.type === 'tell') ? io.to(e.id).emit('ev', e) : io.to(r.code).emit('ev', e);
  };
  function begin(r) {
    r.sim = new Sim({ intro: INTRO, chapter: r.chapter, last: r.laid?.[r.chapter] }); (r.laid ||= {})[r.chapter] = r.sim.laid; // never the same places twice running
    for (const [id, m] of r.members) r.sim.addPlayer(id, m.name, m.slot);
    io.to(r.code).emit('begin', r.sim.snapshot());
    clearInterval(r.loop);
    let last = performance.now();
    r.loop = setInterval(() => {
      const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
      r.sim.tick(dt); flush(r);
      if (r.open) for (const [id, m] of [...r.members]) if (r.sim.players.get(id)?.state !== 'up') m.seen = now; else if (now - m.seen > IDLE * 1000) { io.to(id).emit('idle'); m.leave(); if (!r.members.size) return; } // nobody is held up by an empty chair
      io.to(r.code).volatile.emit('s', r.sim.snapshot());
      if (r.sim.phase !== 'play') { io.to(r.code).emit('s', r.sim.snapshot()); clearInterval(r.loop); r.loop = null; finished(r, io, 'yotsuya'); }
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
      name = r.open ? STRANGERS[slot] : clean(name); // strangers see no typed names
      r.members.set(socket.id, { name, slot, voice: false, seen: performance.now(), leave });
      room = r; socket.join(r.code);
      if (r.sim?.phase === 'play') { r.sim.addPlayer(socket.id, name, slot); }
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
    on('create', (m, ack) => { if (rooms.size >= MAX_ROOMS) return ack({ ok: false, error: 'Every room is taken. Try again in a few minutes.' }); leave(); const code = newCode(), r = { code, chapter: which(m.chapter), host: socket.id, members: new Map(), sim: null, loop: null }; rooms.set(code, r); ack(enter(r, m.name)); });
    on('join', (m, ack) => {
      const r = rooms.get(String(m.code ?? '').toUpperCase());
      if (!r) return ack({ ok: false, error: 'No room has that code.' });
      if (r === room) return ack({ ok: true, code: r.code, id: socket.id, playing: null });
      if (r.members.size >= MAX) return ack({ ok: false, error: 'That room already holds four.' });
      leave(); ack(enter(r, m.name));
    });
    on('quick', (m, ack) => { // fall in with whoever is already out there, or start walking and let others find you
      leave(); const chapter = which(m.chapter); let r = [...rooms.values()].filter(q => q.open && q.chapter === chapter && q.members.size < MAX && q.sim?.phase === 'play').sort((a, b) => b.members.size - a.members.size)[0]; if (r) return ack(enter(r));
      if (rooms.size >= MAX_ROOMS) return ack({ ok: false, error: 'Every room is taken. Try again in a few minutes.' }); const code = newCode(); r = { code, chapter, open: true, host: socket.id, members: new Map(), sim: null, loop: null }; rooms.set(code, r); const a = enter(r); begin(r); ack({ ...a, playing: r.sim.snapshot() });
    });
    on('count', (_, ack) => ack({ ok: true, n: [...rooms.values()].reduce((n, r) => n + r.members.size, 0) }));
    on('start', () => { if (room && room.host === socket.id && room.sim?.phase !== 'play') { begin(room); lobby(room); } });
    on('chapter', m => { if (room && !room.open && room.host === socket.id && room.sim?.phase !== 'play') { room.chapter = which(m.chapter); lobby(room); } }); // the host decides where everyone goes
    on('leave', leave);
    on('in', m => { if (room?.sim?.phase !== 'play') return; const me = room.members.get(socket.id), k = `${m.x},${m.z},${m.yaw},${m.breath}`; if (me && me.k !== k) { me.k = k; me.seen = performance.now(); } room.sim.input(socket.id, m); });
    on('act', m => { if (room?.sim?.phase === 'play') { m.type === 'skip' ? room.sim.skip(socket.id, room.host === socket.id) : room.sim.act(socket.id, m.type, m.arg); flush(room); } });
    // WebRTC voice: the server only passes notes between people in the same room
    on('voice', m => { if (room?.open) return; const me = room?.members.get(socket.id); if (me) { me.voice = !!m.on; lobby(room); } });
    on('sig', m => { if (!room?.open && room?.members.has(m.to)) io.to(m.to).emit('sig', { from: socket.id, data: m.data }); });
    socket.on('disconnect', leave);
  });
  return rooms;
}
