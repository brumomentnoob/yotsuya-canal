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
export const blobTex = () => draw(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, false);
