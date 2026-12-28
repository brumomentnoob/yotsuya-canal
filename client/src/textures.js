// Pillar 2: every surface is synthesised here. Each recipe returns height, colour and roughness
// per texel; the height field becomes a tangent-space normal map.
import * as THREE from 'three';

const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2147483647 / 7 | 0); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const mix = (a, b, t) => a + (b - a) * t, sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
const smooth = (a, b, v) => { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); };

/** Tileable fractal value noise, 0..1. px/py: lattice cells across the tile. */
export function field(n, px, py, oct, seed) {
  const out = new Float32Array(n * n); let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++, px *= 2, py *= 2, amp *= .5) {
    if (px > n / 2 || py > n / 2) break;
    sum += amp;
    const lat = new Float32Array(px * py); for (let j = 0; j < py; j++) for (let i = 0; i < px; i++) lat[j * px + i] = hash(i, j, seed + o * 17);
    for (let y = 0; y < n; y++) {
      const fy = y / n * py, iy = fy | 0; let ty = fy - iy; ty = ty * ty * (3 - 2 * ty); const a = iy * px, b = (iy + 1) % py * px;
      for (let x = 0; x < n; x++) {
        const fx = x / n * px, ix = fx | 0; let tx = fx - ix; tx = tx * tx * (3 - 2 * tx); const c = (ix + 1) % px;
        const t = lat[a + ix] + (lat[a + c] - lat[a + ix]) * tx, u = lat[b + ix] + (lat[b + c] - lat[b + ix]) * tx;
        out[y * n + x] += (t + (u - t) * ty) * amp;
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

function canvasTex(n, data, srgb) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  c.getContext('2d').putImageData(new ImageData(data, n, n), 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function bake(n, strength, recipe) {
  const col = new Uint8ClampedArray(n * n * 4), rgh = new Uint8ClampedArray(n * n * 4), nrm = new Uint8ClampedArray(n * n * 4), h = new Float32Array(n * n);
  const o = { r: 0, g: 0, b: 0, a: 1, h: 0, rough: .8, metal: 0 };
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    o.a = 1; o.metal = 0; recipe(x / n, y / n, i, o, x, y);
    const k = i * 4; col[k] = o.r * 255; col[k + 1] = o.g * 255; col[k + 2] = o.b * 255; col[k + 3] = o.a * 255;
    rgh[k + 1] = o.rough * 255; rgh[k + 2] = o.metal * 255; rgh[k + 3] = 255; h[i] = o.h;
  }
  const s = strength * n / 256;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * s, dy = (h[(y + 1) % n * n + x] - h[(y + n - 1) % n * n + x]) * s;
    const l = 1 / Math.hypot(dx, dy, 1), k = (y * n + x) * 4;
    nrm[k] = (-dx * l * .5 + .5) * 255; nrm[k + 1] = (dy * l * .5 + .5) * 255; nrm[k + 2] = (l * .5 + .5) * 255; nrm[k + 3] = 255;
  }
  return { map: canvasTex(n, col, true), normalMap: canvasTex(n, nrm), roughnessMap: canvasTex(n, rgh) };
}

/** Distance to the nearest and second-nearest jittered cell centre: masonry, cracks. */
export function voronoi(n, cx, cy, seed) {
  const f1 = new Float32Array(n * n), f2 = new Float32Array(n * n), id = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n * cx, v = y / n * cy, iu = u | 0, iv = v | 0; let a = 9, b = 9, who = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const gx = (iu + i + cx) % cx, gy = (iv + j + cy) % cy;
      const d = Math.hypot(iu + i + .5 + (hash(gx, gy, seed) - .5) * .75 - u, (iv + j + .5 + (hash(gx, gy, seed + 9) - .5) * .6 - v) * 1.1);
      if (d < a) { b = a; a = d; who = hash(gx, gy, seed + 5); } else if (d < b) b = d;
    }
    const k = y * n + x; f1[k] = a; f2[k] = b; id[k] = who;
  }
  return { f1, f2, id };
}

export async function makeTextures(n, step) {
  const T = {}, go = async (name, label, fn) => { T[name] = fn(); await step(label); };

  // boards run along v
  const planks = (count, base, seed) => () => {
    const grain = field(n, 64, 3, 4, seed), broad = field(n, 5, 4, 4, seed + 3), wear = field(n, 12, 10, 4, seed + 8);
    return bake(n, 5, (u, v, i, o) => {
      const b = u * count, id = b | 0, f = b - id, tone = hash(id, 1, seed), gap = Math.min(f, 1 - f), seam = smooth(.0, .035, gap);
      const knot = Math.hypot((f - .3 - tone * .4) * .5, v - hash(id, 2, seed)) * 9, ring = knot < 1 && tone > .68 ? (Math.sin(knot * 13 + grain[i] * 5) * .3 + .6) * (1 - knot) : 0;
      const g = grain[i], w = smooth(.45, .75, wear[i]);
      o.h = seam * .6 + g * .35 + (tone - .5) * .08 - ring * .1;
      const l = (.55 + tone * .4 + (g - .5) * .9) * seam * (1 - ring * .35) * mix(.75, 1.15, broad[i]);
      o.r = mix(base[0], .46, w * .28) * l; o.g = mix(base[1], .45, w * .3) * l; o.b = mix(base[2], .44, w * .32) * l;
      o.rough = sat(.5 + (g - .5) * .5 + w * .22 + (1 - seam) * .2);
    });
  };
  await go('cedar', 'Charring cedar boards', planks(7, [.52, .42, .335], 3));
  await go('beam', 'Cutting beams', planks(1, [.43, .335, .26], 21));

  await go('stone', 'Stacking the canal walls', () => {
    const v = voronoi(n, 5, 6, 4), g = field(n, 24, 24, 4, 6), m = field(n, 5, 5, 5, 8), c = field(n, 3, 3, 3, 2);
    return bake(n, 6, (x, y, i, o) => {
      const edge = v.f2[i] - v.f1[i], s = smooth(.02, .16, edge), dome = Math.sqrt(sat(edge * 1.4)) * .5;
      const moss = smooth(.5, .68, m[i] + (1 - s) * .22 - g[i] * .12), t = .5 + v.id[i] * .5;
      o.h = s * .4 + dome * .7 + g[i] * .3 + moss * .12;
      const l = t * (.55 + g[i] * .7) * mix(.35, 1, s) * mix(.8, 1.1, c[i]);
      o.r = mix(.62 * l, .2 + g[i] * .16, moss); o.g = mix(.62 * l, .27 + g[i] * .23, moss); o.b = mix(.76 * l, .11 + g[i] * .07, moss);
      o.rough = mix(.38 + g[i] * .3, .93, moss);
    });
  });

  await go('plaster', 'Peeling the plaster', () => {
    const p = field(n, 4, 4, 6, 31), g = field(n, 60, 60, 3, 33), st = field(n, 26, 2, 4, 35), cr = voronoi(n, 5, 5, 37);
    return bake(n, 5, (u, v, i, o) => {
      const off = smooth(.575, .6, p[i]), rim = smooth(.55, .578, p[i]) * (1 - off), crack = 1 - smooth(0, .025, cr.f2[i] - cr.f1[i] + (g[i] - .5) * .05);
      const lath = Math.abs(((v * 26) % 1) - .5) * 2, straw = g[i];
      const stain = mix(.5, 1.05, smooth(.25, .7, st[i]));
      o.h = off ? .25 + (1 - lath * lath) * .2 + straw * .2 : .8 + g[i] * .1 + rim * .12 - crack * .3;
      const l = stain * (.88 + g[i] * .2) * (1 - crack * .45);
      o.r = mix(.76 * l, (.24 + straw * .13) * (1.05 - lath * .45), off); o.g = mix(.73 * l, (.175 + straw * .1) * (1.05 - lath * .45), off); o.b = mix(.66 * l, (.11 + straw * .06) * (1.05 - lath * .45), off);
      o.rough = mix(.72 + g[i] * .2, .95, off);
    });
  });

  await go('iron', 'Rusting the iron', () => {
    const p = field(n, 6, 6, 6, 41), g = field(n, 50, 50, 3, 42);
    return bake(n, 4, (u, v, i, o) => {
      const r = smooth(.42, .6, p[i]);
      o.h = r * .3 + g[i] * .4 * r + p[i] * .2; const l = .6 + g[i] * .8;
      o.r = mix(.1, .34 * l, r); o.g = mix(.105, .15 * l, r); o.b = mix(.11, .07 * l, r); o.rough = mix(.42, .95, r); o.metal = 1 - r;
    });
  });

  await go('tatami', 'Laying damp tatami', () => {
    const g = field(n, 40, 40, 2, 51), d = field(n, 3, 3, 5, 52);
    return bake(n, 3.2, (u, v, i, o) => {
      const row = v * 64, r = row - (row | 0), weave = Math.sin(r * Math.PI), warp = Math.abs(((u * 24) % 1) - .5) * 2, damp = smooth(.5, .68, d[i]);
      const border = Math.min(u, 1 - u) < .035;
      o.h = weave * .5 - (warp > .85 ? .25 : 0); const l = (.62 + weave * .35 + g[i] * .3) * mix(1, .42, damp);
      if (border) { const k = .5 + g[i]; o.r = .05 * k; o.g = .06 * k; o.b = .055 * k; o.rough = .8; o.h = .7; }
      else { o.r = .62 * l; o.g = .55 * l; o.b = .34 * l; o.rough = mix(.8, .34, damp); }
    });
  });

  await go('cloth', 'Weaving hemp', () => {
    const g = field(n, 6, 6, 5, 61), s = field(n, 90, 90, 2, 62);
    return bake(n, 3, (u, v, i, o, x, y) => {
      const a = Math.sin(u * Math.PI * 128), b = Math.sin(v * Math.PI * 128), over = ((u * 64 | 0) + (v * 64 | 0)) & 1, w = over ? Math.abs(a) : Math.abs(b);
      o.h = w * .5 + s[i] * .3; const l = (.62 + w * .25 + s[i] * .22) * mix(.62, 1.12, g[i]);
      o.r = o.g = o.b = sat(l); o.b *= .96; o.rough = .82 + s[i] * .15;
    });
  });

  await go('kawara', 'Tiling the roofs', () => {
    const g = field(n, 30, 30, 4, 71), m = field(n, 5, 5, 4, 72);
    return bake(n, 6, (u, v, i, o) => {
      const row = v * 6, f = row - (row | 0), id = hash(u * 8 | 0, row | 0, 7), moss = smooth(.6, .75, m[i] + (1 - f) * .1);
      o.h = f * .9 + g[i] * .12; const l = (.6 + id * .45) * (.65 + g[i] * .5) * mix(.45, 1, smooth(0, .12, f));
      o.r = mix(.36 * l, .2, moss); o.g = mix(.385 * l, .245, moss); o.b = mix(.41 * l, .11, moss); o.rough = mix(.36 + g[i] * .3, .9, moss);
    });
  });

  await go('earth', 'Soaking the alleys', () => {
    const g = field(n, 34, 34, 4, 81), b = field(n, 4, 4, 5, 82), st = voronoi(n, 13, 13, 83);
    return bake(n, 5, (u, v, i, o) => {
      const peb = st.id[i] > .62 ? smooth(.42, .2, st.f1[i]) : 0;
      o.h = b[i] * .8 + g[i] * .35 + peb * .3; const l = mix(.55, 1.15, b[i]) * (.62 + g[i] * .55);
      o.r = mix(.43 * l, .5 * l, peb); o.g = mix(.365 * l, .48 * l, peb); o.b = mix(.29 * l, .46 * l, peb); o.rough = mix(.72, .42, peb) - b[i] * .15;
    });
  });

  await go('paper', 'Tearing the shoji', () => {
    const g = field(n, 40, 8, 4, 91), s = field(n, 3, 3, 5, 92);
    return bake(n, 1.5, (u, v, i, o) => {
      const st = smooth(.52, .74, s[i]), l = .8 + g[i] * .22; o.h = g[i] * .4 + s[i] * .5;
      o.r = mix(.70, .40, st) * l; o.g = mix(.665, .33, st) * l; o.b = mix(.57, .22, st) * l; o.rough = .86;
    });
  });

  // packed noise for shaders: r,g = two fbm fields, b = fine, a = 1
  const a = field(256, 6, 6, 5, 101), b = field(256, 9, 9, 5, 102), c = field(256, 40, 40, 3, 103), d = new Uint8ClampedArray(256 * 256 * 4);
  for (let i = 0; i < a.length; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = 255; }
  T.noise = canvasTex(256, d);
  // water ripples
  const w1 = field(256, 9, 7, 4, 111);
  T.ripple = bake(256, 3, (u, v, i, o) => { o.h = w1[i]; }).normalMap;
  await step('Reading the names of the dead');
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
