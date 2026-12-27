// Everything you hear is synthesised: wind, water, clogs, a heart, a temple bell, and her.
import { tileAt, isRoom } from '../../shared/map.js';
import { LINES } from '../../shared/voice.js';
import herUrl from './voice/her.mp3?url';
const R = Math.random;
export class Sound {
  constructor() { this.ctx = null; this.vol = 1; this.ghost = null; this.beat = 0; this.next = { drip: 0, bell: 20, creak: 9, shami: 30 }; this.voices = new Map(); }
  start() {
    if (this.ctx) return this.ctx.resume();
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), t = c.currentTime;
    this.out = c.createGain(); this.out.gain.value = this.vol; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; this.out.connect(comp).connect(c.destination);
    const n = c.sampleRate * 2, b = this.white = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = R() * 2 - 1;
    const p = this.brown = c.createBuffer(1, n, c.sampleRate), q = p.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = (l + .02 * d[i]) / 1.02; q[i] = l * 3.5; } for (let i = 0; i < 4000; i++) q[i] = q[i] * i / 4000 + q[n - 4000 + i] * (1 - i / 4000); // seamless
    const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate); for (let k = 0; k < 2; k++) { const a = ir.getChannelData(k); for (let i = 0; i < a.length; i++) { const x = i / a.length; a[i] = (R() * 2 - 1) * Math.pow(1 - x, 3.2) * (i < 900 ? i / 900 : 1); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .55; this.rev.connect(rg).connect(this.out);
    // beds
    this.wind = this.bed(this.brown, 'bandpass', 380, .8, .34); this.howl = this.bed(this.white, 'bandpass', 620, 14, .035); this.rain = this.bed(this.white, 'highpass', 2600, .3, .016); this.rainLow = this.bed(this.brown, 'lowpass', 900, .3, .1); this.canal = this.bed(this.brown, 'bandpass', 240, 1.5, 0);
    for (const [f, a, target] of [[.07, 170, this.wind.f.frequency], [.11, 210, this.howl.f.frequency], [.05, .14, this.wind.g.gain], [.09, .025, this.howl.g.gain]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = a; o.connect(g).connect(target); o.start(t); }
    // drone that swells with dread
    this.drone = c.createGain(); this.drone.gain.value = 0; const lp = c.createBiquadFilter(); lp.frequency.value = 210; this.drone.connect(lp).connect(this.out); for (const f of [41, 43.6, 61.7, 87.1]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(this.drone); o.start(t); }
    this.makeGhost(); this.loadVoice();
  }
  bed(buf, type, f, Q, g) { const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), ga = c.createGain(); s.buffer = buf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = Q; ga.gain.value = g; s.connect(fl).connect(ga).connect(this.out); s.start(0, R()); return { f: fl, g: ga }; }
  panner(x, y, z, ref = 1.6, roll = 1.25) { const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; this.place(p, x, y, z); return p; }
  place(p, x, y, z) { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); }
  /** a one-shot voice; pos null = inside your own head */
  bus(pos, gain = 1, wet = .3) { const g = this.ctx.createGain(); g.gain.value = gain; let o = g; if (pos) { o = this.panner(pos.x, pos.y ?? 1, pos.z); g.connect(o); } o.connect(this.out); if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; o.connect(w).connect(this.rev); } return g; }
  tone(b, f, t, dur, g, { type = 'sine', to, atk = .003 } = {}) { const c = this.ctx, o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + atk); e.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(e).connect(b); o.start(t); o.stop(t + dur + .02); }
  noise(b, t, dur, g, { type = 'bandpass', f = 1000, Q = 1, to, atk = .002 } = {}) { const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), e = c.createGain(); s.buffer = this.white; fl.type = type; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur); fl.Q.value = Q; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + atk); e.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(fl).connect(e).connect(b); s.start(t, R() * 1.5, dur + .05); }

  step(pos, x, z, run, own) { // geta: two wooden teeth, never quite together
    if (!this.ctx) return; const t = this.ctx.currentTime + .005, k = tileAt(x, z), wood = k === '=' || k === 'd', soft = k === 'r', b = this.bus(pos, (own ? .34 : .95) * (run ? 1.35 : 1), wood ? .5 : .25);
    if (soft) return this.noise(b, t, .09, .32, { f: 320, Q: .8 }); const f = (wood ? 380 : 720) * (.92 + R() * .16);
    for (const [d, g] of [[0, 1], [.052 + R() * .02, .7]]) { this.tone(b, f, t + d, wood ? .13 : .06, .30 * g, { to: f * .8 }); this.tone(b, f * 2.43, t + d, .035, .13 * g); this.noise(b, t + d, .025, .25 * g, { f: 1900, Q: 1.2 }); }
    if (!wood) this.noise(b, t + .02, .13, .09, { f: 2700, Q: .5 });
  }
  rustle(pos, own) { if (!this.ctx) return; const t = this.ctx.currentTime, b = this.bus(pos, own ? .12 : .4, .1); for (let i = 0; i < 3; i++) this.noise(b, t + i * .03 + R() * .02, .05, .18, { f: 3200 + R() * 2200, Q: 1.8 }); this.tone(b, 2100 + R() * 500, t + .02, .05, .03); }
  flame(pos, on, own) { if (!this.ctx) return; const t = this.ctx.currentTime, b = this.bus(pos, own ? .5 : .9, .1); on ? (this.noise(b, t, .05, .4, { f: 4200 }), this.noise(b, t + .06, .35, .25, { f: 500, to: 1300 })) : this.noise(b, t, .22, .4, { f: 1400, to: 300, atk: .03 }); }
  bell(g = .5, pos = null) { if (!this.ctx) return; const t = this.ctx.currentTime, b = this.bus(pos, g, 1); for (const [m, a, d] of [[.5, .5, 11], [1, .55, 9], [1.19, .28, 7], [1.51, .22, 5], [2.01, .2, 4], [2.74, .12, 2.4], [3.76, .08, 1.5]]) { this.tone(b, 98 * m, t, d, a * .5, { atk: .012 }); this.tone(b, 98 * m * 1.004, t, d, a * .35, { atk: .012 }); } this.noise(b, t, .12, .4, { f: 300, Q: .7 }); }
  clap(pos, n = 2, g = .8) { if (!this.ctx) return; const t = this.ctx.currentTime, b = this.bus(pos, g, .8); let d = 0; for (let i = 0; i < n; i++) { this.tone(b, 1250, t + d, .09, .5, { to: 1130 }); this.tone(b, 2710, t + d, .04, .25); this.noise(b, t + d, .015, .4, { f: 2600 }); d += n > 3 ? .16 * Math.pow(.88, i) : .3; } }
  ping(kind, pos) { if (!this.ctx) return; const t = this.ctx.currentTime; if (kind === 'run') return this.clap(pos, 8, 1.3); const b = this.bus(pos, 1.2, .5); if (kind === 'here') { this.tone(b, 880, t, .22, .22, { to: 1240, atk: .04 }); this.tone(b, 1240, t + .26, .34, .24, { to: 1050, atk: .04 }); this.noise(b, t, .55, .05, { f: 1900, Q: 5 }); } else this.noise(b, t, .75, .4, { f: 4300, Q: .9, to: 5600, atk: .12 }); }
  paper(pos) { if (!this.ctx) return; const t = this.ctx.currentTime, b = this.bus(pos, .8, .4); for (let i = 0; i < 6; i++) this.noise(b, t + i * .035, .06, .3 * R() + .1, { f: 2500 + R() * 3500, Q: .8 }); this.tone(b, 523, t + .15, 2.4, .1, { atk: .02 }); this.tone(b, 554, t + .22, 2.6, .07, { atk: .02 }); }
  fire(pos) { if (!this.ctx) return; const t = this.ctx.currentTime, b = this.bus(pos, 1.4, .8); this.noise(b, t, 1.3, .7, { f: 300, to: 1700, Q: .6, atk: .05 }); for (let i = 0; i < 12; i++) this.noise(b, t + .1 + R() * 1.2, .02, .5 * R(), { f: 2000 + R() * 4000 }); this.scream(pos, .5); }
  scream(pos, g = 1) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, b = this.bus(pos, g, .9); for (const [f, d] of [[610, 0], [655, .02], [935, .03], [1310, .01]]) { const o = c.createOscillator(), e = c.createGain(), v = c.createOscillator(), vg = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t + d); o.frequency.linearRampToValueAtTime(f * 1.5, t + .16); o.frequency.exponentialRampToValueAtTime(f * .42, t + 1.5); v.frequency.value = 31 + R() * 9; vg.gain.value = f * .09; v.connect(vg).connect(o.frequency); e.gain.setValueAtTime(0, t + d); e.gain.linearRampToValueAtTime(.1, t + d + .03); e.gain.exponentialRampToValueAtTime(.0001, t + 1.6); o.connect(e).connect(b); o.start(t); v.start(t); o.stop(t + 1.7); v.stop(t + 1.7); } this.noise(b, t, 1.1, .28, { f: 1700, Q: .8, to: 500, atk: .02 }); }
  /** Take the world away for a moment, so that what comes next has somewhere to land. */
  hush(on) { if (!this.ctx) return; const t = this.ctx.currentTime, g = this.out.gain; g.cancelScheduledValues(t); g.setTargetAtTime(this.vol * (on ? .16 : 1), t, on ? .22 : .008); }
  jolt(g = 1) { if (!this.ctx) return; const t = this.ctx.currentTime + .02, b = this.bus(null, g, .6); this.tone(b, 74, t, .9, .9, { to: 27, atk: .004 }); this.noise(b, t, .16, .9, { f: 900, Q: .4, to: 260 }); for (const f of [1244, 1318, 1397, 1865, 1976, 2637]) this.tone(b, f, t + R() * .012, 1.1, .085, { type: 'sawtooth', to: f * .82, atk: .006 }); this.scream(null, g * .75); }
  knock(g = .5) { if (!this.ctx) return; const t = this.ctx.currentTime, b = this.bus(null, g * 3, .8); this.tone(b, 88, t, .35, .8, { to: 34 }); this.noise(b, t, .06, .4, { f: 400, Q: .7 }); }
  splash(pos) { if (!this.ctx) return; const t = this.ctx.currentTime, b = this.bus(pos, 2.4, .6); this.noise(b, t, .7, .8, { f: 1500, to: 420, Q: .5, atk: .008 }); for (let i = 0; i < 16; i++) this.tone(b, 500 + R() * 1400, t + .1 + R() * .8, .06, .16, { to: 900 + R() * 1500 }); }
  sting(g = .7) { if (!this.ctx) return; const t = this.ctx.currentTime, b = this.bus(null, g, .7); for (const f of [52, 55.3, 311, 329, 349, 466]) this.tone(b, f, t, 2.2, .11, { type: f < 100 ? 'sawtooth' : 'triangle', atk: .015 }); this.noise(b, t, .3, .3, { f: 200, Q: .5 }); }
  door(pos) { if (!this.ctx) return; const t = this.ctx.currentTime, b = this.bus(pos, .9, .4); for (let i = 0; i < 9; i++) this.noise(b, t + i * .055, .05, .12 + R() * .1, { f: 420 + R() * 300, Q: 2 }); this.tone(b, 170, t + .52, .12, .4, { to: 110 }); }
  pluck(f, g = .25, when = 0) { const c = this.ctx, n = Math.round(c.sampleRate / f), len = c.sampleRate * 1.8 | 0, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = R() * 2 - 1; for (let i = n + 1; i < len; i++) d[i] = (d[i - n] + d[i - n - 1]) * .497; const s = c.createBufferSource(); s.buffer = buf; const a = R() * 6.28, b = this.bus({ x: this.lx + Math.cos(a) * 9, y: 3, z: this.lz + Math.sin(a) * 9 }, g * 5, 1.4); s.connect(b); s.start(c.currentTime + when); }
  gateOpen() { this.bell(.8); this.clap(null, 10, .5); if (this.ctx) { const t = this.ctx.currentTime, b = this.bus(null, .7, .6); this.noise(b, t + .3, 3, .5, { f: 140, Q: 2, to: 90, atk: .4 }); } }

  async loadVoice() { // recorded lines in one file; the solo build carries it inside the page
    try { const bytes = herUrl.startsWith('data:') ? Uint8Array.from(atob(herUrl.split(',')[1]), c => c.charCodeAt(0)).buffer : await (await fetch(herUrl)).arrayBuffer(); this.words = await new Promise((ok, no) => this.ctx.decodeAudioData(bytes, ok, no)); } catch (e) { console.warn('her voice did not load', e); }
  }
  /** Her line i. at = where she stands; null = inside your head. A new line cuts off the old one. */
  speak(i, at, wait = 0) {
    const c = this.ctx; if (!c || !this.words) return; const [, , from, len] = LINES[i], t = c.currentTime + wait, s = c.createBufferSource(), g = c.createGain(), w = c.createGain(); s.buffer = this.words; g.gain.value = at ? 2.1 : .8; w.gain.value = at ? .5 : .35; s.connect(g); let o = g, p = null; if (at) { p = this.panner(at.x, 1.5, at.z, 2.8, 1.05); g.connect(p); o = p; } o.connect(this.out); o.connect(w).connect(this.rev);
    const old = this.mouth; if (old && old.end > t) { old.g.gain.setTargetAtTime(0, t, .06); old.s.stop(t + .4); } s.start(t, from, len); this.mouth = { s, g, p, end: t + len }; this.next.creak = Math.max(this.next.creak, wait + len + .4);
  }
  makeGhost() { // breath, whisper and the slow creak in her throat, all from where she stands
    const c = this.ctx, p = this.panner(0, 1.4, 0, 1.3, 1.5), g = c.createGain(); g.gain.value = 0; g.connect(p); p.connect(this.out); const w = c.createGain(); w.gain.value = .5; p.connect(w).connect(this.rev);
    const s = c.createBufferSource(); s.buffer = this.white; s.loop = true; const f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), bg = c.createGain(); f1.type = f2.type = 'bandpass'; f1.frequency.value = 900; f2.frequency.value = 2300; f1.Q.value = 5; f2.Q.value = 7; bg.gain.value = .5; s.connect(f1).connect(bg); s.connect(f2).connect(bg); bg.connect(g); s.start(); const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .31; lg.gain.value = .42; lfo.connect(lg).connect(bg.gain); lfo.start(); const l2 = c.createOscillator(), l2g = c.createGain(); l2.frequency.value = 4.7; l2g.gain.value = 420; l2.connect(l2g).connect(f1.frequency); l2.start();
    this.ghost = { p, g, at: { x: 0, z: 0 } };
  }
  croak(pos, n) { const t = this.ctx.currentTime, b = this.bus(pos, 1.5, .5); let d = 0; for (let i = 0; i < n; i++) { this.noise(b, t + d, .028, .55, { f: 520 + R() * 160, Q: 5 }); this.tone(b, 92 + R() * 12, t + d, .03, .3, { type: 'sawtooth' }); d += .045 + i * .004 + R() * .02; } }

  update(dt, s) { // s: {x,y,z,yaw, dread, ghost:{x,z,mode}|null, nearCanal, indoor}
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime, L = c.listener, fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw); this.lx = s.x; this.lz = s.z;
    if (L.positionX) { L.positionX.value = s.x; L.positionY.value = s.y; L.positionZ.value = s.z; L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; } else { L.setPosition(s.x, s.y, s.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
    const ease = (p, v, k = .4) => p.setTargetAtTime(v, t, k), d = s.dread; ease(this.canal.g.gain, .05 + s.nearCanal * .3); ease(this.rain.g.gain, s.indoor ? .004 : .016); ease(this.rainLow.g.gain, s.indoor ? .2 : .1); ease(this.drone.gain, d * d * .055 + (s.ghost?.mode === 'hunt' ? .022 : 0), .8);
    const G = this.ghost; if (this.mouth?.p && s.ghost && t < this.mouth.end) this.place(this.mouth.p, s.ghost.x, 1.5, s.ghost.z); if (s.ghost) { this.place(G.p, s.ghost.x, 1.4, s.ghost.z); const dist = Math.hypot(s.ghost.x - s.x, s.ghost.z - s.z); ease(G.g.gain, dist < 16 ? (s.ghost.mode === 'hunt' ? .5 : .3) : 0); if ((this.next.creak -= dt) < 0) { this.next.creak = s.ghost.mode === 'hunt' ? 1.6 + R() * 1.6 : 5 + R() * 7; if (dist < 18) this.croak({ x: s.ghost.x, y: 1.5, z: s.ghost.z }, 8 + R() * 18 | 0); } } else ease(G.g.gain, 0, .1);
    if ((this.next.drip -= dt) < 0) { this.next.drip = .25 + R() * 1.6; const a = R() * 6.28, r = 2 + R() * 6, b = this.bus({ x: s.x + Math.cos(a) * r, y: .2, z: s.z + Math.sin(a) * r }, .35, .9), f = 650 + R() * 1100; this.tone(b, f, t, .07, .3, { to: f * 1.7 }); }
    if ((this.next.bell -= dt) < 0) { this.next.bell = 65 + R() * 50; this.bell(.22, { x: s.x + 14, y: 8, z: s.z - 26 }); }
    if ((this.next.shami -= dt) < 0) { this.next.shami = 24 + R() * 40; const sc = [146.8, 155.6, 196, 220, 233.1], n = 2 + (R() * 3 | 0); for (let i = 0; i < n; i++) this.pluck(sc[R() * 5 | 0], .09, i * (.45 + R() * .5)); }
    const near = s.ghost ? Math.max(0, 1 - Math.hypot(s.ghost.x - s.x, s.ghost.z - s.z) / 13) : 0, h = Math.max(d, near); if (h > .22 && (this.beat -= dt) < 0) { this.beat = 1.05 - h * .6; const b = this.bus(null, .3 + h * .75, 0); this.tone(b, 62, t, .16, .8, { to: 38 }); this.tone(b, 55, t + .19 - h * .06, .14, .55, { to: 34 }); }
  }
  // teammates' voices, from where they stand
  voice(id, stream) { this.dropVoice(id); if (!this.ctx) return; const el = new Audio(); el.srcObject = stream; el.muted = true; el.play().catch(() => {}); const src = this.ctx.createMediaStreamSource(stream), p = this.panner(0, 1.5, 0, 2.6, .9), g = this.ctx.createGain(); g.gain.value = 1.7; src.connect(g).connect(p).connect(this.out); this.voices.set(id, { src, p, g, el }); }
  dropVoice(id) { const v = this.voices.get(id); if (v) { v.src.disconnect(); v.g.disconnect(); v.p.disconnect(); v.el.srcObject = null; this.voices.delete(id); } }
  indoorAt(x, z) { return isRoom(tileAt(x, z)); }
}
