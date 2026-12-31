// Chapter 2 as you see it: what you carry, what the place is about to do to you, and where to go next. The rules are in shared/two.js.
import * as THREE from 'three';
import { START, STATIONS, FIRES, FIN, EXIT, SPOTS, HIDES, floorY, tileAt } from '../../shared/map.js';
import { DEF } from '../../shared/def2.js';
import { REACH, TWO } from '../../shared/two.js';
import { TEXT2 } from '../../shared/text2.js';
import { STORY } from '../../shared/story.js';
import { both, live, isJa } from '../../shared/say.js';
import { before, HIDE } from '../../shared/hide.js';
import { VOICE } from './twovoice.js';
import { chapter, goTo } from './chapter.js';
import { U } from './materials.js';
import { glow } from './halls.js';

const HOMEWARD = chapter === 2 && far0(EXIT, START) < 6, X = live(TEXT2), clamp = THREE.MathUtils.clamp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), $ = id => document.getElementById(id), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const W = live({ take: both('Take', '取る'), pick: both('Pick up', '拾う'), use: both('Use', '使う'), hide: both('Hide', '隠れる'), full: both('Your hands are full', '手がふさがっている'), flare: both('Take the flare', '発煙筒を取る'), inside: both('Someone is inside', '誰かが入っている'), tub: both('Hide in here', 'この中に隠れる'), down: both('Put down', '置く'), putDown: both('Put down', '下ろす'), climb: both('Climb out', '外へ出る'), locked: both('It will not open yet', 'まだ開かない'), first: both('Something is in here with you.', 'この中に、何かがいる。'), wait: both('Wait', '待つ'), chose: both('Chapter', '章'), next: both('Go on to Chapter 2', '第二章へ進む'), flareGot: both('A flare. It still looks dry.', '発煙筒だ。まだ湿っていない。') });
const got = (who, mine, k) => isJa() ? `${mine ? '' : who + 'が'}${X.parts[k]}を見つけた。` : `${mine ? 'You have' : who + ' has'} ${X.parts[k]}.`;
const CSS = `#two{position:absolute;left:50%;top:17%;transform:translate(-50%,0) scale(1.3);font:800 clamp(76px,15vmin,138px)/1 var(--mincho,serif);color:#e9e2d0;opacity:0;pointer-events:none;text-shadow:0 0 26px #000,0 2px 6px #000;transition:opacity .5s;text-align:center}#two.on{opacity:.9;transform:translate(-50%,0);transition:opacity .08s,transform .4s cubic-bezier(.1,.9,.3,1)}#two.hot{color:#ff5a3c;opacity:1}#two b{display:block;font:600 clamp(17px,2.6vmin,24px)/1.3 var(--mincho,serif);letter-spacing:.02em;margin-top:6px}#cold{position:absolute;left:50%;bottom:23%;transform:translateX(-50%);width:min(230px,46vw);font:600 14px/1.3 var(--mincho,serif);color:#dbeaf0;text-align:center;text-shadow:0 1px 4px #000}#cold i{display:block;height:7px;margin-top:4px;background:#0008;border:1px solid #dbeaf055;border-radius:4px;overflow:hidden}#cold i::after{content:"";display:block;height:100%;width:var(--k,100%);background:linear-gradient(90deg,#7fc4e8,#ffb46a);transition:width .3s}#cold.low{color:#8fd4ff}#frost{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,transparent 45%,#cfeaf8b0 100%)}.cine #two,.gone #two,.cine #cold,.gone #cold,.opening #cold{display:none}body[data-ch="2"] #seals i{width:auto;min-width:34px;height:26px;padding:0 6px;clip-path:none;font:600 14px/24px var(--mincho,serif);font-style:normal;text-align:center;color:#d9cfb8a0}body[data-ch="2"] #seals i.held{color:#17120d}body[data-ch="2"] #seals i.set{color:#f6e9d2}
.chap2{display:grid;grid-template-columns:1fr 1fr;gap:0 8px;margin:0 0 12px}.chap2 button{text-align:left;padding:9px 12px;line-height:1.3;opacity:.66;min-height:44px}.chap2 button[aria-pressed=true]{opacity:1;border-color:var(--paper,#e9dfc8);background:#d9cfb81f}.chap2 p{grid-column:1/-1;font-size:14px;line-height:1.45;padding-top:7px;opacity:.8}`;

/** The two buttons on the title screen, and one more after chapter 1 is over. */
export function chapterMenu() {
  const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); document.body.dataset.ch = chapter; if (__STANDALONE__) return; const d = document.createElement('div'); d.className = 'chap2'; d.setAttribute('role', 'group'); const p = document.createElement('p'), bs = [1, 2].map(n => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', n === chapter); b.onclick = () => n !== chapter && goTo(n); d.append(b); return b; }); d.append(p); d.dataset.own = '';
  let rules = null; const say = () => { rules?.(); d.setAttribute('aria-label', W.chose); bs[0].textContent = X.first; bs[1].textContent = X.name; p.textContent = chapter === 2 ? X.card : X.firstCard; go.textContent = W.next; }, go = document.createElement('button'); go.type = 'button'; go.className = 'primary'; go.dataset.own = ''; go.hidden = true; go.onclick = () => goTo(2, '&go=solo'); $('again').before(go); $('entry').prepend(d); { const l = document.querySelector('#rules dl'); if (l && chapter === 2) { const a = document.createElement('dt'), b = document.createElement('dd'); a.dataset.own = b.dataset.own = ''; l.prepend(a, b); rules = () => { a.textContent = X.name; b.textContent = `${X.opener} ${X.card}`; }; } } say(); document.addEventListener('click', () => setTimeout(say, 30)); addEventListener('storage', say); return { won(solo) { go.hidden = !(chapter === 1 && solo); }, clear() { go.hidden = true; } };
}

/** Lost to the place itself. The same handles as the other endings. */
function far0(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
const track = (t, ...K) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const [a, x] = K[i - 1], [b, y] = K[i]; let q = (t - a) / (b - a); q = q * q * (3 - 2 * q); return x + (y - x) * q; } return K[K.length - 1][1]; };
export class Lost {
  constructor(o) { Object.assign(this, o); this.t = 0; this.yaw = this.y0 = o.me.yaw; this.p0 = o.me.pitch; this.fov = o.cam.fov; this.p = { yaw: this.y0, mode: 'patrol', lamp: 1 }; this.wet = o.ev.why === 'flood'; }
  get done() { return this.t >= 2.4; }
  stage(R) { const { cam, me, t } = this, c = this.calm ? .3 : 1, y = this.y0, f = track(t, [.1, 0], [1.3, 1]), sw = this.wet ? Math.sin(t * 7) * .12 * c : 0; this.p.lamp = t < .5 ? 1 : 0; cam.position.set(me.x + sw + Math.cos(y) * f * .3, me.y + 1.5 - f * (this.wet ? 1.0 : 1.12), me.z + sw * .6); cam.rotation.set(track(t, [0, this.p0], [.5, this.wet ? .3 : -.5], [1.5, this.wet ? .7 : .25]), y + sw, f * (this.wet ? .7 : 1.1) * c, 'YXZ'); cam.fov = this.fov + track(t, [0, 0], [.4, this.wet ? 14 : -8], [2, -14]) * c; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); R.visible = false; }
  pin(g, rim) { rim.position.set(this.me.x, this.me.y + 1.8, this.me.z); g.R.light.intensity = 0; return this.wet ? 1.5 : 2.5; }
  lens(o) { o.root.visible = true; }
  grade(fx) { const t = this.t, c = this.calm; fx.kill = 0; fx.flash = 0; fx.glitch = c ? 0 : this.wet && t < .3 ? .3 : 0; fx.trail = c ? 0 : track(t, [.2, 0], [.9, .6]); fx.drown = this.wet ? track(t, [.15, 0], [.5, 1]) : 0; fx.slash = fx.still = 0; fx.black = track(t, [1.3, 0], [2.2, 1]); fx.eye = 1; fx.blur = c ? 0 : 1.6; fx.near = .2; }
}

export class Two {
  /** c: { scene, cam, me, mates, items, sound, world(), net(), snap(), say(text, s), jolt(k), low(), M } */
  constructor(c) {
    Object.assign(this, { c, held: null, heldK: '', loads: new Map(), flameL: { x: 0, y: 0, z: 0, c: 0xffa24a, i: 0, own: true, k: 0 }, open_: 0, level: -1, wind: 0, fireK: [0, 0, 0, 0], doneT: 0 }); const w = c.world(); this.w = w; w.lamps.push(this.flameL);
    const e = this.big = document.createElement('div'); e.id = 'two'; e.lang = 'ja'; e.setAttribute('role', 'status'); this.k = document.createElement('span'); this.b = document.createElement('b'); e.append(this.k, this.b); $('hud').append(e); e.dataset.own = '';
    if (DEF.kind === 'cold') { const q = this.coldE = document.createElement('div'); q.id = 'cold'; q.dataset.own = ''; q.append(X.warmth, document.createElement('i')); const f = this.frost = document.createElement('div'); f.id = 'frost'; $('hud').append(q); $('hud').prepend(f); }
    if (DEF.kind === 'flood') { const g = new THREE.PlaneGeometry(DEF.W * 2, DEF.H * 2, 1, 1).rotateX(-Math.PI / 2); this.sea = new THREE.Mesh(g, c.M.water); this.sea.position.set(DEF.W, -9, DEF.H); this.sea.renderOrder = 2; this.sea.visible = false; c.scene.add(this.sea); }
    for (const u of Object.values(VOICE)) if (!u.startsWith('data:')) fetch(u).catch(() => {});
  }
  open() { this.c.say(X.opener, 9); }
  marks() { return [...STATIONS.map((s, i) => ({ x: s.x, z: s.z, k: '-', g: DEF.kind === 'flame' ? '祭' : DEF.kind === 'cold' ? '炉' : X.tags[i] })), ...FIRES.map(f => ({ x: f.x, z: f.z, k: 'fire' })), ...(FIN ? [{ x: FIN.x, z: FIN.z, k: '-', g: DEF.kind === 'flood' ? '操' : '鐘' }] : []), { x: EXIT.x, z: EXIT.z, k: 'exit' }]; }
  death(why) { return TEXT2.death[why] ? X.death[why] : null; }
  tally(e) { return [[X.found, isJa() ? `4のうち${e.pages}` : `${e.pages} of 4`], ...(TEXT2.tally && e.trouble ? [[X.tally, isJa() ? `${e.trouble}回` : e.trouble > 1 ? `${e.trouble} times` : 'Once']] : [])]; }
  reset() { this.open_ = 0; this.level = -1; this.wind = 0; this.fireK = [0, 0, 0, 0]; this.last = ''; this.w.spots.forEach(s => s.set(false)); this.w.exit.open(0); this.big.className = ''; this.carry(null); for (const [m, o] of this.loads) m.a.root.remove(o.o); this.loads.clear(); this.quietT = 0; if (this.w.okiku?.root?.isObject3D) this.w.okiku.root.visible = false; }
  show(k, text, hot) { this.k.textContent = k; this.b.textContent = text || ''; this.b.lang = isJa() ? 'ja' : 'en'; const c = this.big; c.className = ''; void c.offsetWidth; c.className = 'on' + (hot ? ' hot' : ''); }
  hush() { this.big.className = ''; }
  async line(name, pos, g = 1.6) { const s = this.c.sound, c = s.ctx, u = VOICE[name]; if (!c || !u) return; try { const L = this.lines ||= new Map(); let b = L.get(u); if (!b) { const raw = u.startsWith('data:') ? Uint8Array.from(atob(u.split(',')[1]), q => q.charCodeAt(0)).buffer : await (await fetch(u)).arrayBuffer(); b = await new Promise((ok, no) => c.decodeAudioData(raw, ok, no)); L.set(u, b); } const n = c.createBufferSource(); n.buffer = b; n.connect(s.bus(pos, g, .6)); n.start(); } catch { /* no voice tonight */ } }

  // ---- what the rules say ----
  snap(s) {
    const { items, me } = this.c, my = s.p.find(p => p.id === this.c.net().id); if (my) { me.carry = my.c; me.lit = my.lt; me.cold = my.cd; } const keys = s.dp.map(d => 'd' + d.join()); s.dp.forEach((d, i) => { if (items.has(keys[i])) return; const o = this.w.part(d[0]); o.position.set(d[1], floorY(d[1], d[2]) + .02, d[2]); o.rotation.y = d[1] * 3; const g = glow(0xffd9a0, .7, .18); g.position.y = .12; o.add(g); this.c.scene.add(o); items.set(keys[i], o); }); for (const [k, o] of items) if (typeof k === 'string' && !keys.includes(k)) { this.c.scene.remove(o); items.delete(k); }
    if (s.st !== this.last) { this.last = s.st; this.w.spots.forEach((q, i) => q.set(DEF.kind === 'flame' ? s.st : s.st[i] === '1')); } this.carry(me.state === 'up' && me.carry >= 0 ? me.carry : null); for (const p of s.p) { const m = this.c.mates.get(p.id); if (m) this.load(m, p.st === 'up' ? p.c : -1, p.lt); }
    for (const m of [...this.loads.keys()]) if (![...this.c.mates.values()].includes(m)) this.loads.delete(m);
  }
  carry(k) { if (k === this.heldK) return; this.heldK = k; if (this.held) this.c.cam.remove(this.held); this.held = null; if (k === null) return; this.held = this.w.part(k); this.held.traverse(o => { o.castShadow = false; }); this.c.cam.add(this.held); }
  load(m, k, lit) { const o = this.loads.get(m); if (o?.k === k) { if (o.o) o.o.userData.flame?.(lit); return; } if (o?.o) m.a.root.remove(o.o); if (!(k >= 0)) return this.loads.set(m, { k }); const q = this.w.part(k); q.position.set(-.2, .98, .26); q.userData.flame?.(lit); m.a.root.add(q); this.loads.set(m, { k, o: q }); }
  /** True when this chapter has dealt with it. */
  event(e, mine, who, at) {
    const { say, sound: S, me } = this.c, T = S.ctx ? S.ctx.currentTime : 0, bus = (p, g = 1, w = .4) => S.bus(p, g, w); if (!S.ctx && !['pickup', 'fit'].includes(e.type)) { /* silent, but the words still matter */ }
    const snd = f => { if (S.ctx) f(); };
    switch (e.type) {
      case 'first': S.scrape(null, 1.4, .5); say(W.first, 4); return true;
      case 'pickup': this.c.took(mine); if (e.kind !== 'part') { S.hideDoor(mine ? null : at, 'closet'); if (mine) say(W.flareGot, 3); return true; } S.relic(mine ? null : at); say(got(who, mine, e.k) + (mine ? ' ' + X.carry + (isJa() ? '。' : '.') : ''), 5); return true;
      case 'drop': S.knock?.(.25); return true;
      case 'nope': say(e.why === 'full' ? X.full : e.why === 'early' ? X.finEarly : X.wrong, 4); return true;
      case 'fit': S.relic(mine ? null : at); snd(() => { const b = bus(at, 1); S.tone(b, 220, T, 1.6, .3, { to: 210 }); S.tone(b, 331, T + .08, 1.8, .2, { to: 328 }); }); if (e.n < 4) say(X.fitted + (isJa() ? `　四つのうち、${e.n}。` : ` ${e.n} of 4.`), 5); return true;
      case 'ready': setTimeout(() => this.c.net() && say(X.ready, 8), 1200); if (DEF.kind === 'flame') { this.risen = 0; this.line('minna', { x: STATIONS[0].x, y: 1.5, z: STATIONS[0].z }, 2.4); } return true;
      case 'open': this.opening = true; this.w.fin?.pull?.(); this.c.jolt(.7); S.sting(.6); snd(() => { const b = bus(null, .9, .8); if (DEF.kind === 'flood') { S.noise(b, T, 3.2, .7, { f: 140, Q: .7, to: 60 }); S.tone(b, 58, T, 3, .8, { to: 40 }); } else if (DEF.kind === 'cold') { for (let i = 0; i < 14; i++) S.noise(b, T + i * .09 + Math.random() * .1, .3, .5, { f: 900 + Math.random() * 2600, Q: 3 }); } else for (let i = 0; i < 4; i++) S.bell(.8 - i * .15, null); }); say(X.opened, 8); return true;
      case 'hunt': if (!mine) return false; return false;
      // still
      case 'sing': this.show(X.mark[0], X.sing); this.line('daruma', null, 1.7); return true;
      case 'look': this.show(X.mark[1], X.look, true); this.line('koronda', null, 1.9); snd(() => S.thump(1)); return true;
      case 'safe': this.hush(); if (!e.bad) say(X.safe, 2.5); return true;
      case 'caught': if (mine) { S.sting(1); this.c.jolt(1); say(X.caught, 5); } return true;
      // flood
      case 'siren': this.show(X.mark[0], X.siren); this.sirenT = TWO.siren; snd(() => { const b = bus({ x: DEF.W, y: 3, z: DEF.H }, 5, .9); for (let k = 0; k < 3; k++) { S.tone(b, 230, T + k * 3.6, 2.2, .5, { type: 'sawtooth', to: 460, atk: .5 }); S.tone(b, 460, T + k * 3.6 + 2.1, 1.4, .42, { type: 'sawtooth', to: 220, atk: .05 }); } }); setTimeout(() => this.c.net() && this.line('horyu', null, 1.5), 900); return true;
      case 'flood': this.show(X.mark[1], X.flood, true); this.c.jolt(1); snd(() => { const b = bus(null, 1.2, .5); S.noise(b, T, 7, .8, { f: 260, Q: .5, to: 420, atk: .9 }); S.noise(b, T + .3, 6, .4, { f: 1500, Q: .6, atk: 1.2 }); }); return true;
      case 'drain': this.hush(); say(X.drain, 3); return true;
      // flame
      case 'draft': if (me.lit || this.w.look.windAlways) this.show(X.mark[0], X.draft); this.wind = 1; snd(() => { const b = bus(null, .8, .8); S.noise(b, T, 5, .55, { f: 300, Q: 5, to: 760, atk: 2.4 }); S.noise(b, T, 5.2, .3, { f: 120, Q: 1, atk: 2 }); }); return true;
      case 'gust': this.wind = 2; setTimeout(() => { this.hush(); this.wind = 0; }, 1700); return true;
      case 'lit': S.flame(mine ? null : at, true, mine); if (mine) say(X.lit, 6); return true;
      case 'out': S.flame(mine ? null : at, false, mine); if (mine) say(X.out[e.why], 5); return true;
      // cold
      case 'chill': if (mine) { say(e.l > 70 ? X.freeze : X.chill, 5); S.gasp?.(null); if (e.l > 70) this.line('samui', null, 1.2); } return true;
      // behind
      case 'name': this.show(X.mark[0], X.name1, true); { const a = me.yaw, p = { x: me.x + Math.sin(a) * 3.5, y: me.y + 1.5, z: me.z + Math.cos(a) * 3.5 }; this.line(['nee', 'koko2', 'namae'][e.v] || 'nee', p, 2.6); } return true;
      case 'hush': this.hush(); say(X.hush, 2.5); return true;
      case 'player_downed': case 'player_killed': if (mine) this.hush(); else if (e.her === false) setTimeout(() => say(isJa() ? `${who}が${DEF.kind === 'flood' ? '水にのまれた' : '寒さで倒れた'}。${e.type === 'player_killed' ? '' : '助けに行こう。'}` : `${who} ${DEF.kind === 'flood' ? 'was taken by the water' : 'has collapsed from the cold'}.${e.type === 'player_killed' ? '' : ' Go and help.'}`, 5), 0); return false;
    } return false;
  }
  // ---- words on the screen ----
  hud(s) { const e = $('seals'); if (e.dataset.two !== '1') { e.dataset.two = '1'; e.textContent = ''; for (const t of X.tags) { const i = document.createElement('i'); i.lang = 'ja'; i.textContent = t; e.append(i); } } const any = DEF.any, held = new Set(s.p.filter(p => p.st === 'up' && p.c >= 0).map(p => p.c)); [...e.children].forEach((q, i) => { q.className = (any && DEF.kind !== 'flame' ? i < s.n : s.st[i] === '1') ? 'set' : any && DEF.kind !== 'flame' ? (i < s.n + held.size ? 'held' : '') : held.has(i) ? 'held' : ''; }); const me = this.c.me, left = 4 - s.n; const t = s.open ? X.exitGoal : s.n === 4 ? X.finGoal : me.carry >= 0 ? (DEF.kind === 'flame' && me.lit ? X.carryLit : X.carry) : isJa() ? `${left}${X.goal}` : `${left} ${X.goal}`; const g = $('goal'); if (g.textContent !== t) g.textContent = t; }
  context(s) {
    const { me, relic } = this.c, near = (o, r) => far(o, me) < r, R = REACH + (DEF.stationR || 0), rl = relic(); if (rl && near(rl.position, 1.8)) return { t: STORY[2].relic.take, b: W.take };
    if (me.carry >= 0) { const i = DEF.any && DEF.kind !== 'flame' ? STATIONS.findIndex((q, k) => s.st[k] !== '1' && near(q, R)) : DEF.kind === 'flame' ? (near(STATIONS[0], R) ? me.carry : -1) : near(STATIONS[me.carry], R) ? me.carry : -1; if (i >= 0) return DEF.kind === 'flame' && !me.lit ? { t: X.wrong, b: W.use, idle: 1 } : { t: X.put, b: W.use }; if (DEF.kind === 'flame' && !me.lit && FIRES.some(f => near(f, REACH))) return { t: X.light, b: W.use }; if (STATIONS.some(q => near(q, R))) return { t: X.wrong, b: W.use, idle: 1 }; }
    let best = null, bd = REACH; for (const d of s.dp) { const q = Math.hypot(d[1] - me.x, d[2] - me.z); if (q < bd) { bd = q; best = d[0]; } } if (FIN && near(FIN, REACH) && !s.open && best === null) return s.n < 4 ? { t: W.locked, b: W.use, idle: 1 } : { t: X.finUse, b: W.use }; for (const i of s.it) { const q = far(SPOTS[i], me); if (q < bd) { bd = q; best = SPOTS[i].set; } }
    if (best !== null) return best > 3 ? { t: W.flare, b: W.take } : me.carry >= 0 ? { t: W.full, b: W.take, idle: 1 } : { t: isJa() ? `${X.parts[best]}を取る` : `Take ${X.parts[best]}`, b: W.take };
    const h = HIDES.findIndex(q => near(before(q, .45), HIDE.reach)); if (h >= 0) return s.p.some(p => p.h === h) ? { t: W.inside, b: W.use, idle: 1 } : { t: W.tub, b: W.hide }; if (!s.open && !HOMEWARD && near(EXIT, EXIT.r)) return { t: W.locked, b: W.use, idle: 1 }; return me.carry >= 0 ? { t: W.putDown, b: W.down, idle: 2 } : null;
  }
  needed() { return this.c.me.carry >= 0 ? null : [...this.c.items.entries()].filter(([i]) => typeof i === 'string' || SPOTS[i].set < 4).map(([id, o]) => ({ id, x: o.position.x, y: o.position.y, z: o.position.z })); }
  /** When there is nothing left to look for, the ring on the small map shows where to go instead. */
  guide(mini) { const s = this.c.snap(), me = this.c.me; if (!s || mini.lead || s.in > 0) return; const near = L => L.slice().sort((a, b) => far(a, me) - far(b, me))[0]; mini.lead = s.open ? EXIT : s.n === 4 ? (FIN || (DEF.kind === 'cold' ? EXIT : null)) : me.carry >= 0 ? (DEF.kind === 'flame' ? (me.lit ? STATIONS[0] : near(FIRES)) : DEF.any ? near(STATIONS.filter((_, i) => s.st[i] !== '1')) : STATIONS[me.carry]) : null; }

  // ---- every frame ----
  tick(dt, time) {
    const { me, sound: S, cam } = this.c, s = this.c.snap(), w = this.w; w.spots.forEach(q => q.tick?.(time, dt)); w.fires.forEach(q => q.tick?.(time, dt)); w.fin?.tick?.(time, dt); w.look.tick?.(time, dt, this); if (!s) return;
    this.open_ = damp(this.open_, s.open ? 1 : 0, 1.1, dt); w.exit.open(this.open_); w.exit.tick?.(time, dt);
    if (this.held) { const nar = clamp((1.25 - innerWidth / innerHeight) / .8, 0, 1), o = this.held; o.position.set(-.25 + .12 * nar, -.24 + Math.abs(Math.sin(me.bob)) * .016 * Math.min(1, me.speed / 2), -.52); o.scale.setScalar(w.look.holdScale || 1); o.rotation.set((w.look.holdTilt ?? 1.0) + (me.dpitch || 0) * 2, .25 + (me.dyaw || 0) * 2, 0); o.visible = me.hide < 0 && this.c.free() && !(me.do && me.do.t < 1); o.userData.flame?.(me.lit, time, this.wind); }
    { const l = this.flameL, on = me.lit && me.carry >= 0 ? 1 : 0; l.k = on; l.i = on ? 2.1 * (.85 + .15 * Math.sin(time * 13)) * (this.wind ? .6 + .4 * Math.sin(time * 31) : 1) : 0; l.x = cam.position.x - Math.sin(me.yaw) * .5 - Math.cos(me.yaw) * .3; l.y = cam.position.y - .1; l.z = cam.position.z - Math.cos(me.yaw) * .5 + Math.sin(me.yaw) * .3; }
    if (this.sea) { this.level = damp(this.level, s.hl, 9, dt); const v = s.hl > -.9; this.sea.visible = v; this.sea.position.y = v ? s.hl + Math.sin(time * 2.1) * .02 : -9; U.uWater.value = v ? s.hl : -.16; if (s.hz === 2 && floorY(me.x, me.z) > .8) this.c.jolt(.12); if (s.hz === 1) { this.sirenT -= dt; const up = floorY(me.x, me.z) > .8; const t = `${up ? X.away : X.low}  ${Math.max(0, Math.ceil(this.sirenT))}`; if (this.b.textContent !== t) this.b.textContent = t; this.big.classList.toggle('hot', !up); } }
    if (this.coldE) { const c = me.cold || 0; this.coldE.lastChild.style.setProperty('--k', 100 - c + '%'); this.coldE.classList.toggle('low', c > 55); this.coldE.style.opacity = c > 12 ? 1 : 0; this.frost.style.opacity = clamp((c - 45) / 50, 0, 1) * .85; }
    void S; void tileAt;
  }
}
