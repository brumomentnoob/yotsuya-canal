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
  T.need = (ch, tick = () => {}) => { const fits = k => !R[k].ch || R[k].ch === ch || ((ch === 3 || ch === 5) && R[k].ch === 2), names = Object.keys(R).filter(k => fits(k) && !done[k]); const p = names.length ? bakeAway(names, () => tick(1 / names.length)) : Promise.resolve(); for (const k of names) done[k] = p; return Promise.all(Object.keys(R).filter(fits).map(k => done[k])); };
  return T;
}

const JP = '"Hiragino Kaku Gothic StdN","Hiragino Sans","Yu Gothic","Noto Sans CJK JP","Noto Sans JP",sans-serif';
export function draw(w, h, fn, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const grime = (g, w, h, k = 1) => { for (let i = 0; i < 140; i++) { const x = Math.random() * w; g.fillStyle = `rgba(30,22,12,${Math.random() * .07 * k})`; g.fillRect(x, Math.random() * h * .5, 1 + Math.random() * 5, h * Math.random()); } };
const vert = (g, s, x, y, size, step = 1.06) => { g.textAlign = 'center'; [...s].forEach((c, i) => g.fillText(c, x, y + size * step * (i + .85))); };
/** One sheet for every printed thing in town, 4 x 4 cells. All shops and brands are invented. */
export const signAtlas = () => draw(1024, 1024, (g, W) => {
  const S = W / 4, cell = (i, fn) => { g.save(); g.translate(i % 4 * S, (i / 4 | 0) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip(); fn(); grime(g, S, S); g.restore(); };
  const bg = c => { g.fillStyle = c; g.fillRect(0, 0, S, S); }, f = (px, wgt = 800) => { g.font = `${wgt} ${px}px ${JP}`; };
  cell(0, () => { bg('#d9cba8'); g.fillStyle = '#b3201a'; f(58); vert(g, '不審者', S * .74, 14, 58); g.fillStyle = '#1b1712'; f(34); vert(g, 'に注意', S * .74, 196, 17); f(22); vert(g, '夜道のひとり歩き', S * .42, 18, 24); vert(g, 'はやめましょう', S * .27, 18, 24); g.strokeStyle = '#1b1712'; g.lineWidth = 5; g.strokeRect(8, 8, S - 16, S - 16); });
  cell(1, () => { bg('#b52a1e'); g.fillStyle = '#f0e2bf'; f(74); g.textAlign = 'center'; g.fillText('たばこ', S / 2, S * .42); f(40); g.fillText('塩・切手', S / 2, S * .72); });
  cell(2, () => { bg('#20466b'); g.fillStyle = '#efe6cc'; f(54); vert(g, '松乃湯', S * .7, 24, 62); g.font = `800 150px ${JP}`; g.fillText('ゆ', S * .32, S * .68); });
  cell(3, () => { bg('#e5d9b6'); g.fillStyle = '#8a2a18'; f(60); g.textAlign = 'center'; g.fillText('だがし', S / 2, S * .4); g.fillStyle = '#20303a'; f(46); g.fillText('みどりや', S / 2, S * .76); });
  cell(4, () => { bg('#1f2a24'); for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { const x = 14 + c * 38, y = 20 + r * 74; g.fillStyle = '#e8ecd0'; g.fillRect(x, y, 34, 62); g.fillStyle = ['#b3301f', '#d98b22', '#3f7a3a', '#5a3a22', '#c9b23a', '#2e5c8a'][(c + r * 2) % 6]; g.beginPath(); g.moveTo(x + 13, y + 5); g.lineTo(x + 21, y + 5); g.lineTo(x + 21, y + 18); g.quadraticCurveTo(x + 29, y + 24, x + 28, y + 34); g.lineTo(x + 28, y + 58); g.lineTo(x + 6, y + 58); g.lineTo(x + 6, y + 34); g.quadraticCurveTo(x + 5, y + 24, x + 13, y + 18); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x + 9, y + 36, 16, 10); } });
  cell(5, () => { bg('#c8412b'); g.fillStyle = '#fff3d8'; f(52); g.textAlign = 'center'; g.fillText('つめたい', S / 2, S * .42); f(46); g.fillText('のみもの', S / 2, S * .72); });
  cell(6, () => { bg('#d8d2bd'); g.fillStyle = '#222'; f(30); g.textAlign = 'center'; g.fillText('町内掲示板', S / 2, 34); for (const [x, y, w, h, c, t] of [[12, 48, 104, 90, '#efe9d6', '火の用心'], [126, 48, 118, 60, '#e8c65a', '映画'], [126, 116, 118, 128, '#f1ecdd', '迷い犬'], [12, 148, 104, 96, '#cfe0d2', '集会']]) { g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = '#322'; f(22); g.fillText(t, x + w / 2, y + 28); for (let i = 0; i < 4; i++) g.fillRect(x + 10, y + 40 + i * 12, w - 20 - Math.random() * 20, 3); } });
  cell(7, () => { bg('#cfd4cf'); g.fillStyle = '#1c4a86'; f(40); g.textAlign = 'center'; g.fillText('公衆電話', S / 2, S * .4); f(52); g.fillText('TELEPHONE', S / 2, S * .8, S - 20); });
  cell(8, () => { bg('#e7c21e'); g.fillStyle = '#15130d'; for (let i = -4; i < 12; i++) { g.beginPath(); g.moveTo(i * 52, 0); g.lineTo(i * 52 + 26, 0); g.lineTo(i * 52 + 26 + S, S); g.lineTo(i * 52 + S, S); g.fill(); } });
  cell(9, () => { bg('#e4dcc4'); g.fillStyle = '#7e1512'; f(44); vert(g, '口裂け女', S * .78, 12, 50); g.fillStyle = '#1c1a17'; f(26); vert(g, '県内で目撃相次ぐ', S * .52, 14, 26); for (let i = 0; i < 9; i++) g.fillRect(14 + i * 11, 16, 5, 90 + Math.random() * 110); g.fillStyle = '#8c8676'; g.fillRect(14, 150, 96, 90); });
  cell(10, () => { bg('#f0ead8'); g.fillStyle = '#c2281c'; f(70); g.textAlign = 'center'; g.fillText('止まれ', S / 2, S * .6); });
  cell(11, () => { bg('#2d5b38'); g.fillStyle = '#efe8cf'; f(58); vert(g, '理容', S * .68, 26, 70); f(38); vert(g, 'ポマード', S * .3, 34, 44); });
  cell(12, () => { bg('#e8b23a'); g.fillStyle = '#2a1208'; f(44); g.textAlign = 'center'; g.fillText('べっこう飴', S / 2, S * .44, S - 14); g.fillStyle = '#a53415'; f(38); g.fillText('十円', S / 2, S * .8); });
  cell(13, () => { bg('#1c1f22'); g.fillStyle = '#ffdf9a'; f(72); g.textAlign = 'center'; g.fillText('TAXI', S / 2, S * .6, S - 20); });
  cell(14, () => { bg('#e9e4d4'); g.fillStyle = '#26364a'; f(34); g.textAlign = 'center'; g.fillText('桜町 三丁目', S / 2, S * .45, S - 14); f(28, 600); g.fillText('Sakura-machi 3', S / 2, S * .72, S - 20); });
  cell(15, () => { bg('#7d2018'); g.fillStyle = '#f3dfb5'; f(110); vert(g, '酒', S * .5, 40, 150); });
});
export const blobTex = () => draw(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, false);
/** The uneven rings a cheap torch throws. */
export const beamTex = () => draw(256, 256, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); const r = g.createRadialGradient(124, 130, 0, 128, 128, 126); for (const [p, v] of [[0, 255], [.16, 235], [.24, 168], [.32, 196], [.46, 110], [.6, 74], [.7, 86], [.8, 30], [1, 0]]) r.addColorStop(p, `rgb(${v},${v * .97 | 0},${v * .9 | 0})`); g.fillStyle = r; g.beginPath(); g.arc(128, 128, 127, 0, 7); g.fill(); });
/** Street directions painted on the road. */
export const roadTex = t => draw(128, 384, (g, w) => { g.clearRect(0, 0, w, 384); g.fillStyle = 'rgba(214,214,204,.8)'; g.font = `800 112px ${JP}`; vert(g, t, w / 2, 8, 112, 1.12); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(0,0,0,${Math.random()})`; g.fillRect(Math.random() * w, Math.random() * 384, 1 + Math.random() * 5, 1 + Math.random() * 4); } });

/** Everything printed in the clinic, 4 x 4 cells. The clinic is invented. */
export const clinicAtlas = () => draw(1024, 1024, (g, W) => {
  const S = W / 4, cell = (i, fn) => { g.save(); g.translate(i % 4 * S, (i / 4 | 0) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip(); fn(); grime(g, S, S, 1.3); g.restore(); }, bg = c => { g.fillStyle = c; g.fillRect(0, 0, S, S); }, f = (px, w = 800) => { g.font = `${w} ${px}px ${JP}`; }, mid = (t, y, px, c, w) => { f(px); g.textAlign = 'center'; g.fillStyle = c; g.fillText(t, S / 2, y, w || S - 14); };
  cell(0, () => { bg('#dfe9df'); mid('桜町医院', 118, 60, '#1d5a44'); mid('外科・歯科・小児科', 178, 27, '#1d5a44'); g.fillStyle = '#b3231a'; g.fillRect(S / 2 - 9, 14, 18, 46); g.fillRect(S / 2 - 23, 28, 46, 18); mid('夜間診療', 228, 32, '#b3231a'); });
  cell(1, () => { bg('#0f7a4a'); mid('出口', 118, 92, '#f2fff6'); mid('EXIT', 200, 66, '#f2fff6'); });
  cell(2, () => { bg('#0d8a50'); mid('非常口', 120, 78, '#f4fff8'); g.fillStyle = '#f4fff8'; g.beginPath(); g.moveTo(200, 186); g.lineTo(150, 156); g.lineTo(150, 176); g.lineTo(56, 176); g.lineTo(56, 196); g.lineTo(150, 196); g.lineTo(150, 216); g.fill(); });
  for (const [i, t, e] of [[3, '受付', 'RECEPTION'], [4, '診察室', 'EXAMINATION'], [5, '手術室', 'OPERATING ROOM'], [12, '薬局', 'PHARMACY']]) cell(i, () => { bg(i === 5 ? '#d7e6dc' : '#e6e8dc'); mid(t, 126, 78, i === 5 ? '#a81f16' : '#22382f'); mid(e, 190, 26, '#4a5a52'); });
  cell(6, () => { bg('#e3bd22'); mid('配電盤', 96, 70, '#16140c'); g.fillStyle = '#16140c'; g.beginPath(); g.moveTo(136, 118); g.lineTo(96, 186); g.lineTo(124, 186); g.lineTo(112, 238); g.lineTo(162, 164); g.lineTo(132, 164); g.fill(); });
  cell(7, () => { bg('#1f4f86'); mid('地下道', 118, 80, '#eef4fb'); mid('↓ 桜町医院', 194, 40, '#eef4fb'); });
  cell(8, () => { bg('#e8e4d2'); mid('おしずかに', 70, 46, '#234'); g.strokeStyle = '#a5261b'; g.lineWidth = 9; g.beginPath(); g.arc(S / 2, 158, 62, 0, 7); g.stroke(); mid('夜間', 172, 44, '#a5261b'); });
  cell(9, () => { bg('#e9ebe2'); g.strokeStyle = '#1a1c1a'; for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) { const s = 17 - r * 2.4; g.lineWidth = s * .42; const a = (c * 7 + r * 5) % 4 * 1.57 + .5; g.beginPath(); g.arc(38 + c * 45, 26 + r * 40, s * .8, a, a + 5.1); g.stroke(); } });
  cell(10, () => { bg('#cfe3e6'); mid('きれいな歯', 62, 46, '#1f4a86'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(88, 98); g.quadraticCurveTo(128, 78, 168, 98); g.quadraticCurveTo(184, 150, 160, 206); g.quadraticCurveTo(146, 216, 140, 168); g.quadraticCurveTo(128, 154, 116, 168); g.quadraticCurveTo(110, 216, 96, 206); g.quadraticCurveTo(72, 150, 88, 98); g.fill(); g.strokeStyle = '#a5261b'; g.lineWidth = 5; g.beginPath(); g.arc(128, 112, 74, .35, 2.8); g.stroke(); });
  cell(11, () => { bg('#a5261b'); mid('防火戸', 120, 74, '#fbeee0'); mid('開放厳禁', 194, 48, '#fbeee0'); });
  cell(13, () => { bg('#ecebe2'); g.strokeStyle = '#1b1d1c'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke(); for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 6); g.fillStyle = '#1b1d1c'; g.fillRect(-3, -102, 6, i % 3 ? 12 : 24); g.restore(); } g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 62); g.moveTo(128, 128); g.lineTo(132, 40); g.stroke(); });
  cell(14, () => { bg('#eae6d6'); mid('診療時間', 46, 40, '#22382f'); f(24, 600); g.textAlign = 'left'; ['午前  九時〜十二時', '午後  二時〜六時', '夜間  応相談', '日曜  休診'].forEach((t, i) => g.fillText(t, 22, 98 + i * 42, S - 40)); });
  cell(15, () => { bg('#ece3cc'); mid('立入', 104, 88, '#b3201a'); mid('禁止', 206, 88, '#b3201a'); });
});
