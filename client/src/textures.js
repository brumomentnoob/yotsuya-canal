// Surfaces are baked by recipes.js on spare processor cores. Materials get their (still empty) textures at once and the pictures arrive later, each made exactly one time.
import * as THREE from 'three';
import { recipes } from './recipes.js';
import Baker from './bake.worker.js?worker&inline';

const KEYS = ['map', 'normalMap', 'roughnessMap'];
const blank = srgb => { const t = new THREE.DataTexture(null, 1, 1, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.flipY = true; t.anisotropy = 8; t.unpackAlignment = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const fill = (t, n, data) => { t.image = { data, width: n, height: n }; t.needsUpdate = true; };

/** T: every surface by name. need(ch): a promise for the pictures that chapter uses, baked now if they never were. */
export function makeTextures(n) {
  const R = recipes(n), T = {}, done = {}, slot = {};
  for (const name in R) { const s = slot[name] = { map: blank(name !== 'noise'), normalMap: blank(), roughnessMap: blank() }; T[name] = name === 'noise' ? s.map : name === 'ripple' ? s.normalMap : s; }
  const put = (name, raw) => { for (const k of KEYS) if (raw[k]) fill(slot[name][k], raw.n, raw[k]); };
  const bakeHere = async (names, tick) => { for (const name of names) { put(name, R[name].make()); tick(); await new Promise(r => setTimeout(r)); } };
  /** Hand the list out to a few workers, each taking the next one when it is free. If this page may not start workers, do it here. */
  const bakeAway = (names, tick) => new Promise(ok => {
    const todo = names.slice(), left = new Set(names), crew = []; let over = false; const end = () => { over = true; crew.forEach(w => w.terminate()); ok(); }, here = () => { if (over) return; over = true; crew.forEach(w => w.terminate()); bakeHere([...left], tick).then(ok); };
    const next = w => { const name = todo.shift(); if (name) w.postMessage({ name, n }); }, size = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1, names.length));
    try { for (let i = 0; i < size; i++) { const w = new Baker(); crew.push(w); w.onerror = e => { e.preventDefault?.(); here(); }; w.onmessage = e => { if (over) return; put(e.data.name, e.data.raw); left.delete(e.data.name); tick(); left.size ? next(w) : end(); }; next(w); } } catch { here(); }
    setTimeout(() => { if (left.size === names.length) here(); }, 2500); // a worker that never answers
  });
  T.need = (ch, tick = () => {}) => { const names = Object.keys(R).filter(k => (!R[k].ch || R[k].ch === ch) && !done[k]); const p = names.length ? bakeAway(names, () => tick(1 / names.length)) : Promise.resolve(); for (const k of names) done[k] = p; return Promise.all(Object.keys(R).filter(k => !R[k].ch || R[k].ch === ch).map(k => done[k])); };
  return T;
}

const JP = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Serif JP",serif';
export function draw(w, h, fn, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Ofuda: a paper charm in brush strokes. */
export const ofudaTex = () => draw(128, 320, (g, w, h) => {
  g.fillStyle = '#c9b98c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${60 + Math.random() * 60},40,20,${Math.random() * .09})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 16, 1); }
  g.strokeStyle = '#8d1b12'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = '#1a0f0a'; g.textAlign = 'center'; g.font = `700 54px ${JP}`;
  [...'封怨霊退散'].forEach((c, i) => g.fillText(c, w / 2 + (i % 2) * 2 - 1, 66 + i * 55));
  g.fillStyle = 'rgba(150,20,12,.75)'; g.fillRect(w / 2 - 20, h - 48, 40, 32); g.fillStyle = '#c9b98c'; g.font = `700 24px ${JP}`; g.fillText('印', w / 2, h - 23);
});
/** Lantern paper, wrapped once round the body. `face` gives the split grin of the lantern ghost. */
export const chochinTex = (label, red = false) => draw(512, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, red ? '#6d2314' : '#8a5a2c'); gr.addColorStop(.55, red ? '#d9573a' : '#ffd08a'); gr.addColorStop(1, red ? '#7a2817' : '#a86c34');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(60,25,5,${Math.random() * .1})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 40, 6 + Math.random() * 20, 0, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(50,22,6,.55)'; g.lineWidth = 2.4; for (let y = 6; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = 'rgba(24,8,4,.86)'; g.textAlign = 'center'; g.font = `700 76px ${JP}`;
  for (const x of [w * .25, w * .75]) [...label].forEach((c, i) => g.fillText(c, x, h / 2 + 26 + (i - (label.length - 1) / 2) * 82));
});
export const blobTex = () => draw(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, false);

/** Chapter two: a six-panel screen in gold leaf, ink pine and moon, ruined by water. */
export const byobuTex = () => draw(1024, 512, (g, w, h) => {
  let r = 11; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; g.fillStyle = '#6d5424'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) { const k = .8 + R() * .5; g.fillStyle = `rgb(${128 * k | 0},${98 * k | 0},${42 * k | 0})`; g.fillRect(x * 64 + 1, y * 64 + 1, 63, 63); }
  g.fillStyle = 'rgba(214,206,178,.8)'; g.beginPath(); g.arc(770, 120, 58, 0, 7); g.fill();
  g.strokeStyle = '#150e08'; g.lineCap = 'round'; const limb = (x, y, a, l, t) => { if (t < 2.5) { for (let i = 0; i < 16; i++) { const b = -Math.PI * (i / 15); g.lineWidth = 1.5; g.strokeStyle = 'rgba(16,26,14,.8)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * 34, y + Math.sin(b) * 15); g.stroke(); } g.strokeStyle = '#150e08'; return; } const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; g.lineWidth = t; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + .4) * l * .5, y + Math.sin(a + .4) * l * .5, x2, y2); g.stroke(); limb(x2, y2, a - .35 - R() * .5, l * .8, t * .66); limb(x2, y2, a + .3 + R() * .6, l * .74, t * .58); };
  limb(120, 520, -1.0, 150, 30); limb(430, 540, -1.9, 110, 18);
  for (let i = 0; i < 90; i++) { const x = R() * w, l = 40 + R() * 260; const q = g.createLinearGradient(0, h - l, 0, h); q.addColorStop(0, 'rgba(18,14,8,0)'); q.addColorStop(1, `rgba(18,14,8,${.2 + R() * .4})`); g.fillStyle = q; g.fillRect(x, h - l, 6 + R() * 40, l); }
  for (let i = 0; i < 24; i++) { g.fillStyle = '#241a0f'; g.beginPath(); const x = R() * w, y = R() * h; for (let k = 0; k < 7; k++) g.lineTo(x + Math.cos(k) * (8 + R() * 26), y + Math.sin(k) * (5 + R() * 18)); g.fill(); }
});
/** Moonlight that came through a broken lattice: white where it lands. */
export const latticeTex = () => draw(256, 256, (g, w) => {
  let r = 5; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.filter = 'blur(2px)';
  for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) { const k = R(), v = k < .3 ? 255 : 60 + R() * 40; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(14 + x * 46, 10 + y * 40, 38, 33); }
}, false);
