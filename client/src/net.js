// Two sessions with one face: LocalSession runs the rules in this tab, RemoteSession asks the server.
import { Sim } from '../../shared/sim.js';
import { INTRO } from '../../shared/tale.js';

const laid = {}; // where things lay last time, so they are somewhere else this time
export class LocalSession {
  constructor(name, chapter) { this.chapter = chapter; this.id = 'me'; this.solo = true; this.name = name; this.acc = 0; }
  begin(h) { this.h = h; const k = 'aip.laid' + this.chapter; let last = laid[k]; try { last ||= JSON.parse(localStorage.getItem(k)); } catch { /* private mode */ } this.sim = new Sim({ solo: true, intro: INTRO, chapter: this.chapter, last }); laid[k] = this.sim.laid; try { localStorage.setItem(k, JSON.stringify(this.sim.laid)); } catch { /* private mode */ } this.sim.addPlayer('me', this.name, 0); h.begin(this.sim.snapshot()); }
  send(m) { this.sim?.input('me', m); }
  act(type, arg) { this.sim?.act('me', type, arg); this.flush(); }
  flush() { for (const e of this.sim.drain()) this.h.event(e); }
  update(dt) { if (!this.sim) return; this.acc += Math.min(dt, .1); let n = false; while (this.acc >= .05) { this.acc -= .05; this.sim.tick(.05); n = true; } if (n) { this.flush(); this.h.snap(this.sim.snapshot()); } }
  leave() { this.sim = null; }
}

export class RemoteSession {
  static async connect(h, waking) {
    if (__STANDALONE__) return null;
    const { io } = await import('socket.io-client');
    const s = io({ transports: ['websocket', 'polling'], tryAllTransports: true, timeout: 9000, reconnectionDelay: 1500, reconnectionDelayMax: 4000 });
    const ok = await new Promise(r => { s.once('connect', () => r(true)); let n = 0; s.on('connect_error', () => { if (!n++) waking?.(); }); setTimeout(() => waking?.(), 2500); setTimeout(() => r(false), 100000); }); // a server that was asleep needs up to a minute
    if (!ok) { s.disconnect(); return null; }
    return new RemoteSession(s, h);
  }
  constructor(s, h) {
    this.s = s; this.h = h; this.solo = false; this.id = s.id; this.code = null; this.name = '';
    s.on('lobby', m => { this.lobby = m; h.lobby(m); this.voice?.sync(m); }); s.on('begin', m => h.begin(m)); s.on('s', m => h.snap(m)); s.on('ev', e => h.event(e)); s.on('idle', () => { this.code = null; h.idle(); }); s.on('gone', id => { h.gone(id); this.voice?.drop(id); }); s.on('sig', m => this.voice?.signal(m));
    s.on('disconnect', () => h.link(false));
    s.on('connect', async () => { this.id = s.id; if (!this.code) return; this.voice?.reset(); const r = await this.join(this.code, this.name); h.link(!!r.ok, r); }); // e.g. a phone that went to sleep
  }
  ask(ev, m) { return new Promise(r => { this.s.timeout(5000).emit(ev, m, (e, a) => r(e ? { ok: false, error: 'The server did not answer.' } : a)); }); }
  async enter(ev, m) { const r = await this.ask(ev, m); if (r.ok) { this.code = r.code; this.id = r.id; this.name = m.name; } return r; }
  quick(chapter) { return this.enter('quick', { name: '', chapter }); }
  create(name, chapter) { return this.enter('create', { name, chapter }); }
  chapter(n) { this.s.emit('chapter', { chapter: n }); }
  join(code, name) { return this.enter('join', { code, name }); }
  start() { this.s.emit('start', {}); }
  /** Position goes out on its own clock, 16 times a second, whatever the screen is doing; four times a second while nothing changes. */
  send(m) { const k = JSON.stringify(m), now = performance.now(); if (k === this.last && now - this.lastAt < 240) return; this.last = k; this.lastAt = now; this.s.volatile.emit('in', m); }
  act(type, arg) { this.s.emit('act', { type, arg }); }
  update() {}
  leave() { this.code = null; this.voice?.reset(); this.s.emit('leave', {}); }
}

/** Push-to-talk over WebRTC. The server only relays the handshake; audio goes phone to phone. */
export class Voice {
  constructor(net, sound) { this.net = net; this.sound = sound; this.pc = new Map(); this.stream = null; net.voice = this; }
  static get possible() { return !!(window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection); }
  async enable() {
    if (this.stream) return true;
    if (!Voice.possible) throw new Error('Voice needs a secure page. Start the server with "npm run start:https", or use the ping wheel.');
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); this.talk(false);
    this.net.s.emit('voice', { on: true }); for (const p of this.net.lobby?.players || []) if (p.id !== this.net.id) { const c = this.peer(p.id); this.addTracks(c); } return true;
  }
  talk(on) { this.stream?.getAudioTracks().forEach(t => { t.enabled = on; }); }
  addTracks(c) { if (this.stream && !c.sent) { c.sent = true; for (const t of this.stream.getTracks()) c.pc.addTrack(t, this.stream); } }
  sync(l) { if (this.stream) for (const p of l.players) if (p.id !== this.net.id) this.addTracks(this.peer(p.id)); }
  peer(id) { // "perfect negotiation": on a collision, the polite side yields
    let c = this.pc.get(id); if (c) return c; const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }); c = { pc, polite: this.net.id > id, making: false }; this.pc.set(id, c); const say = data => this.net.s.emit('sig', { to: id, data });
    pc.onnegotiationneeded = async () => { try { c.making = true; await pc.setLocalDescription(); say({ d: pc.localDescription }); } catch (e) { console.warn('voice', e); } finally { c.making = false; } };
    pc.onicecandidate = e => e.candidate && say({ i: e.candidate }); pc.ontrack = e => this.sound.voice(id, e.streams[0] || new MediaStream([e.track])); return c;
  }
  async signal({ from, data }) { const c = this.peer(from), pc = c.pc; try { if (data.d) { const clash = data.d.type === 'offer' && (c.making || pc.signalingState !== 'stable'); c.ignore = !c.polite && clash; if (c.ignore) return; await pc.setRemoteDescription(data.d); if (data.d.type === 'offer') { this.addTracks(c); await pc.setLocalDescription(); this.net.s.emit('sig', { to: from, data: { d: pc.localDescription } }); } } else if (data.i) await pc.addIceCandidate(data.i).catch(e => { if (!c.ignore) throw e; }); } catch (e) { console.warn('voice', e); } }
  drop(id) { this.pc.get(id)?.pc.close(); this.pc.delete(id); this.sound.dropVoice(id); }
  reset() { for (const id of [...this.pc.keys()]) this.drop(id); }
}
