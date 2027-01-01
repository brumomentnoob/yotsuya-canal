// Every sign in the city belongs to a shop that does not exist.
import * as THREE from 'three';
const GO = '"Hiragino Kaku Gothic ProN","Yu Gothic","Noto Sans CJK JP","Noto Sans JP",sans-serif', MI = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Serif JP",serif';
export const TALL = ['居酒屋鬼灯', 'ラーメン黒猫', '純喫茶月影', 'カラオケ夜鳴', '質屋丸八', 'くすり千草', '焼鳥とり福', '麻雀白龍', '占いの館', '古書朧堂', '寿司みなと', '銭湯鶴の湯', 'ビデオ夢幻', '模型の銀河', '電子部品', '旅館しのぶ', '歯科医院', '写真館すず', '酒場おぼろ', 'そば処風庵', 'スナック蛍', '金券両替', '時計修理', '鍼灸柳'];
export const WIDE = ['居酒屋 鬼灯', '深夜食堂', '喫茶 月影', '薬 くすり', 'ラーメン', 'カラオケ', '古書 朧堂', '寿司 みなと', '遊技場 銀河', '電気街', '映画 夜光座', '空室あり', '立入禁止', '防災倉庫', 'お化け提灯', '終電まで営業'];
const TC = ['#ff3b30', '#ffd23b', '#3bd0ff', '#ff4fa3', '#ffffff', '#54ff9a', '#ff8a2a', '#b07bff'];
export const TINT = [0xff3b30, 0xffc43b, 0x3bb8ff, 0xff4fa3, 0xe8f0ff, 0x54ff9a, 0xff8a2a, 0x9a6bff];
let tex = null;
/** One picture holds them all: 24 tall ones in the upper half, 16 wide ones below. */
export function signTex() {
  if (tex) return tex; const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  TALL.forEach((s, i) => { const w = 2048 / 24, x = i * w, k = i % 8, lit = i % 3 !== 1; g.fillStyle = lit ? ['#fbf4e2', '#c31d18', '#12327e', '#f4d53a', '#0e6b3c', '#f8f8f4', '#1a1a1e', '#8a1150'][k] : '#0b0b10'; g.fillRect(x + 1, 1, w - 2, 510); const dark = [0, 3, 5].includes(k) && lit; g.fillStyle = lit ? (dark ? ['#b31312', '', '', '#111', '', '#123a8c'][k] || '#111' : '#fff6e0') : TC[k]; if (!lit) { g.shadowColor = TC[k]; g.shadowBlur = 14; g.strokeStyle = TC[k]; g.lineWidth = 3; g.strokeRect(x + 7, 8, w - 14, 496); } g.font = `800 64px ${i % 2 ? GO : MI}`; const n = s.length, st = Math.min(92, 470 / n); [...s].forEach((t, q) => { const y = 256 + (q - (n - 1) / 2) * st; if (t === 'ー') { g.save(); g.translate(x + w / 2, y); g.rotate(Math.PI / 2); g.fillText(t, 0, 0); g.restore(); } else g.fillText(t, x + w / 2, y); }); g.shadowBlur = 0; });
  WIDE.forEach((s, i) => { const w = 512, h = 128, x = (i % 4) * w, y = 512 + (i / 4 | 0) * h, k = i % 8, lit = i % 2 === 0; g.fillStyle = lit ? ['#c31d18', '#12327e', '#f6ead0', '#0e6b3c', '#f4d53a', '#3a1040', '#fbfbf6', '#1a1a1e'][k] : '#0a0a0f'; g.fillRect(x + 1, y + 1, w - 2, h - 2); const dk = lit && [2, 4, 6].includes(k); g.fillStyle = lit ? (dk ? '#7c1210' : '#fff6e0') : TC[k]; if (!lit) { g.shadowColor = TC[k]; g.shadowBlur = 16; g.strokeStyle = TC[k]; g.lineWidth = 3; g.strokeRect(x + 9, y + 9, w - 18, h - 18); } g.font = `800 ${Math.min(84, 460 / s.length)}px ${i % 3 ? GO : MI}`; g.fillText(s, x + w / 2, y + h / 2 + 4); g.shadowBlur = 0; });
  tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return tex;
}
export const tallUV = i => [(i % 24) / 24, .5, (i % 24 + 1) / 24, 1], wideUV = i => { i %= 16; return [(i % 4) / 4, .5 - ((i / 4 | 0) + 1) / 8, (i % 4 + 1) / 4, .5 - (i / 4 | 0) / 8]; };
/** a plate with one place name on it */
export function plate(ja, en, bg = '#0b5a3c') { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f2f4ef'; g.fillRect(0, 0, 512, 128); g.fillStyle = bg; g.fillRect(0, 96, 512, 20); g.fillStyle = '#111'; g.textAlign = 'center'; g.font = `800 58px ${GO}`; g.fillText(ja, 256, 58); g.font = `600 22px ${GO}`; g.fillText(en, 256, 88); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
