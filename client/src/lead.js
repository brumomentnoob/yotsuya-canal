// Help for the last thing. Everything you still need gives off a small light when you are near it; and when only one is left, or you have searched a long time, the small map shows where to look.
import * as THREE from 'three';
import { blobTex } from './textures.js';
const LAST = 6, LONG = 100, N = 8, clamp = THREE.MathUtils.clamp; // seconds
const TEXT = { ja: { last: '最後のひとつの場所を、小さな地図に示した。', one: '探し物のひとつを、小さな地図に示した。', lastAt: d => `最後のひとつは、${d}の方にある。`, oneAt: d => `探し物のひとつは、${d}の方にある。`, ways: ['北', '北東', '東', '南東', '南', '南西', '西', '北西'] }, en: { last: 'The last one is marked on your small map.', one: 'One of them is marked on your small map.', lastAt: d => `The last one is to the ${d} of you.`, oneAt: d => `One of them is to the ${d} of you.`, ways: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] } };
const words = () => { let l = null; try { l = localStorage.getItem('hj.lang'); } catch { /* private browsing */ } return TEXT[l || ((navigator.language || '').toLowerCase().startsWith('ja') ? 'ja' : 'en')] || TEXT.en; };
export class Lead {
  /** mini: the small map, which draws what `mini.lead` says. say: how the game speaks to you. */
  constructor(scene, mini, say) {
    this.mini = mini; this.say = say; const mk = (fog, c) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blobTex(), color: c, transparent: true, opacity: 0, depthWrite: false, fog, blending: THREE.AdditiveBlending })); s.visible = false; s.renderOrder = 7; scene.add(s); return s; };
    this.glints = Array.from({ length: N }, () => mk(true, 0xffdf9e)); this.beam = mk(false, 0xffd08a); this.reset();
  }
  reset() { this.t = 0; this.still = 0; this.key = ''; this.mark = null; this.said = 0; this.hide(); }
  hide() { for (const g of this.glints) g.visible = false; this.beam.visible = false; this.mini.lead = null; }
  /** list: [{ id, x, y, z }] what is still lying about and still needed, or null while nobody is playing. */
  update(dt, list, eye) {
    if (!list) return this.hide(); this.t += dt; const key = list.map(o => o.id).sort().join(); if (key !== this.key) { this.key = key; this.still = 0; this.said = 0; if (this.mark && !list.some(o => o.id === this.mark)) this.mark = null; } this.still += dt; const one = list.length === 1;
    if (this.mark === null && list.length && this.still > (one ? LAST : LONG)) this.mark = list.map(o => [o.id, Math.hypot(o.x - eye.x, o.z - eye.z)]).sort((a, b) => a[1] - b[1])[0][0];
    const m = list.find(o => o.id === this.mark); this.mini.lead = m ? { x: m.x, z: m.z } : null;
    if (m && (this.said -= dt) <= 0) { const w = words(); if (this.mini.on) { this.say(one ? w.last : w.one, 5); this.said = Infinity; } else { const d = w.ways[(Math.round(Math.atan2(m.x - eye.x, eye.z - m.z) / (Math.PI / 4)) + 8) % 8]; this.say(one ? w.lastAt(d) : w.oneAt(d), 5); this.said = 40; } }
    for (let i = 0; i < N; i++) { const g = this.glints[i], o = list[i]; if (!o) { g.visible = false; continue; } const dx = eye.x - o.x, dy = eye.y - o.y, dz = eye.z - o.z, d = Math.hypot(dx, dy, dz) || 1, near = clamp((13 - d) / 7, 0, 1), k = near * (.34 + .30 * Math.max(0, Math.sin(this.t * 2.1 + i * 1.7)) ** 3); g.material.depthTest = d > 3; g.visible = k > .01; g.position.set(o.x + dx / d * .22, o.y + .10 + dy / d * .22, o.z + dz / d * .22); g.scale.setScalar(.42 + .16 * near); g.material.opacity = k; }
    const b = this.beam; if (m) { const d = Math.hypot(eye.x - m.x, eye.z - m.z), k = clamp((26 - d) / 10, 0, 1) * clamp((d - 1.2) / 2, 0, 1); b.visible = k > .01; b.position.set(m.x, m.y + 1.15, m.z); b.scale.set(.5, 3.4, 1); b.material.opacity = k * (.26 + .08 * Math.sin(this.t * 1.7)); } else b.visible = false;
  }
}
