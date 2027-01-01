// The same four doors whether the fight is on a server or in this page.
import { io } from 'socket.io-client';
import { Sim, DT } from '../../shared/sim.js';
const OWN = ['combat_hit', 'combat_parry', 'combat_stagger', 'combat_kill', 'health_sync'];
export class Net {
  constructor(on) { this.on = on; this.sim = null; this.sock = null; this.online = false; }
  // ---- alone
  solo(o, name, kind) { this.leave(); const s = this.sim = new Sim(o); this.owe = 0; const f = s.join('me', name, kind); if (o.ally && !s.M.arena) s.ally(f); if (s.M.arena) s.begin(); this.on.hello(s.hello(f)); s.drain(); }
  /** called once a frame; only does anything when playing alone */
  run(dt, paused) { const s = this.sim; if (!s || paused) return; this.owe = Math.min(.15, this.owe + dt); let n = 0; while (this.owe >= DT) { this.owe -= DT; s.tick(); n++; } if (!n) return; for (const e of s.drain()) this.on.ev(e); s.frame(); this.on.snap(s.view(s.bySock('me'))); }
  send(c) { if (this.sim) this.sim.input('me', [c]); else if (this.live) this.sock.volatile.emit('in', { c: this.tail = [...(this.tail || []).slice(-2), c] }); }
  act(t, a) { if (this.sim) { this.sim.act('me', t, a); } else this.sock?.emit('act', { t, a }); }
  get delay() { return this.sim ? 1.4 : 4.2; }
  // ---- with others
  connect() {
    if (this.sock) { if (!this.sock.connected) this.sock.connect(); return this.sock.connected ? Promise.resolve(true) : new Promise(r => { this.sock.once('connect', () => r(true)); setTimeout(() => r(this.sock.connected), 9000); }); }
    const s = this.sock = io({ transports: ['websocket', 'polling'], reconnection: true }); for (const n of OWN) s.on(n, e => this.live && this.on.ev(e)); s.on('ev', e => this.live && this.on.ev(e)); s.on('s', v => this.live && this.on.snap(v)); s.on('hello', h => { this.live = true; this.on.hello(h); }); s.on('lobby', l => this.on.lobby(l)); s.on('back', () => { this.live = false; this.on.back(); }); s.on('idle', () => { this.live = false; this.on.drop('idle'); }); s.on('disconnect', () => { if (this.live || this.inRoom) { this.live = this.inRoom = false; this.on.drop('lost'); } }); return new Promise(r => { s.once('connect', () => r(true)); s.once('connect_error', () => setTimeout(() => r(s.connected), 4000)); setTimeout(() => r(s.connected), 10000); });
  }
  ask(n, m = {}) { return new Promise(r => { const t = setTimeout(() => r({ ok: false, error: 'offline' }), 8000); this.sock.emit(n, m, a => { clearTimeout(t); r(a); }); }); }
  async enter(how, m) { this.sim = null; if (!await this.connect()) return { ok: false, error: 'offline' }; const a = await this.ask(how, m); if (a.ok) { this.inRoom = true; this.id = a.id; if (a.hello) { this.live = true; this.on.hello(a.hello); } } return a; }
  tell(n, m) { this.sock?.emit(n, m || {}); }
  leave() { this.sim = null; this.live = false; this.tail = null; if (this.inRoom) { this.sock.emit('leave'); this.inRoom = false; } }
}
