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

function bake(n, strength, recipe) {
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
function voronoi(n, cx, cy, seed) {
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
  const F = (px, oct, seed, py = px) => field(n, px, py, oct, seed);

  const boards = (count, base, seed, worn) => () => { // weatherboard: grain runs along v
    const grain = F(64, 4, seed, 3), broad = F(5, 4, seed + 3), wear = F(12, 4, seed + 8);
    return bake(n, 5, (u, v, i, o) => {
      const b = u * count, id = b | 0, f = b - id, tone = hash(id, 1, seed), seam = smooth(0, .04, Math.min(f, 1 - f)), g = grain[i], w = smooth(.45, .72, wear[i]) * worn;
      o.h = seam * .6 + g * .35 + f * .12; const l = (.58 + tone * .34 + (g - .5) * .8) * seam;
      o.r = mix(base[0] * l, .42 * (.7 + g * .5), w); o.g = mix(base[1] * l, .41 * (.7 + g * .5), w); o.b = mix(base[2] * l, .39 * (.7 + g * .5), w); o.rough = sat(.5 + (g - .5) * .5 + w * .25) * mix(.9, 1.05, broad[i]);
    });
  };
  await go('wood', 'Sawing weatherboard', boards(8, [.44, .33, .25], 3, .8));
  await go('beam', 'Raising the poles', boards(1, [.42, .37, .32], 21, .6));

  await go('asphalt', 'Laying wet asphalt', () => {
    const v = voronoi(n, 58, 58, 4), g = F(60, 3, 6), b = F(4, 5, 8), c = voronoi(n, 3, 3, 12), j = F(16, 4, 14), p = F(3, 3, 17);
    return bake(n, 4, (x, y, i, o) => {
      const st = smooth(.5, .2, v.f1[i]), crack = (1 - smooth(0, .012, c.f2[i] - c.f1[i] + (j[i] - .5) * .07)) * smooth(.4, .55, b[i]), patch = smooth(.6, .612, p[i]);
      o.h = st * .5 + g[i] * .25 + b[i] * .4 - crack * .9 + patch * .15; const l = (.52 + v.id[i] * .4 * st + (g[i] - .5) * .25) * mix(.8, 1.08, b[i]) * (1 - crack * .7) * mix(1, .72, patch);
      o.r = .40 * l; o.g = .405 * l; o.b = .415 * l; o.rough = sat(.78 - st * .25 + (1 - b[i]) * .12);
    });
  });
  await go('block', 'Stacking block walls', () => { // the grey burokku-bei of every back lane: 400 x 200 mm, half bond
    const g = F(70, 3, 31), b = F(5, 5, 33), st = F(20, 4, 35, 2), m = F(6, 5, 37);
    return bake(n, 5, (u, v, i, o) => {
      const r = v * 8, ri = r | 0, x = u * 4 + (ri & 1) * .5, xi = Math.floor(x), fx = x - xi, fy = r - ri, e = Math.min(fx * 2, (1 - fx) * 2, fy, 1 - fy), s = smooth(.03, .075, e), id = hash(xi & 3, ri, 5), pit = smooth(.74, .82, g[i]), stain = smooth(.42, .72, st[i]), moss = smooth(.62, .78, m[i] + (1 - s) * .1);
      o.h = s * .55 + g[i] * .22 - pit * .3 + id * .04; const l = (.62 + id * .16 + g[i] * .25) * mix(.62, 1, s) * (1 - pit * .4) * mix(1, .55, stain) * mix(.85, 1.1, b[i]);
      o.r = mix(.60 * l, .16, moss * .7); o.g = mix(.60 * l, .20, moss * .7); o.b = mix(.575 * l, .11, moss * .7); o.rough = .86 - stain * .22;
    });
  });
  await go('mortar', 'Streaking the mortar', () => {
    const g = F(80, 3, 41), b = F(4, 6, 43), st = F(30, 4, 45, 2), c = voronoi(n, 3, 3, 47), j = F(14, 4, 49);
    return bake(n, 1.5, (u, v, i, o) => {
      const crack = 1 - smooth(0, .014, c.f2[i] - c.f1[i] + (j[i] - .5) * .09), off = smooth(.68, .7, b[i]), stain = smooth(.35, .75, st[i]);
      o.h = (g[i] * .6 + b[i] * .3) * (1 - off * .5) + (1 - off) * .3 - crack * .4; const l = (.86 + g[i] * .14) * (1 - crack * .55) * mix(1.02, .55, stain);
      o.r = mix(.66 * l, .40 * l, off); o.g = mix(.625 * l, .385 * l, off); o.b = mix(.54 * l, .36 * l, off); o.rough = .9 - stain * .15;
    });
  });
  await go('tin', 'Rusting corrugated iron', () => {
    const p = F(5, 6, 51), g = F(50, 3, 52), st = F(26, 4, 53, 2);
    return bake(n, 6, (u, v, i, o) => {
      const w = Math.sin(u * Math.PI * 2 * 14), r = smooth(.47, .64, p[i] * .7 + st[i] * .36), nail = Math.hypot(((u * 7) % 1 - .5) * .5, ((v * 2) % 1 - .5) * 2) < .035;
      o.h = w * .55 + g[i] * .3 * r + (nail ? .5 : 0); const l = .6 + g[i] * .7; o.r = mix(.36 * (.85 + w * .1), .36 * l, r); o.g = mix(.43 * (.85 + w * .1), .175 * l, r); o.b = mix(.42 * (.85 + w * .1), .085 * l, r); o.rough = mix(.44, .93, r); o.metal = (1 - r) * .55;
    });
  });
  await go('iron', 'Chipping old paint', () => {
    const p = F(9, 6, 61), g = F(60, 3, 62), d = F(20, 4, 63, 3);
    return bake(n, 2.4, (u, v, i, o) => { const r = smooth(.66, .74, p[i]), halo = smooth(.55, .68, p[i]), run = smooth(.5, .85, d[i]); o.h = (1 - r) * .5 + g[i] * .3 * r; const l = (.92 - run * .3) * (.95 + g[i] * .08); o.r = mix(.9 * l, .52 + g[i] * .3, Math.max(r * .9, halo * .25)); o.g = mix(.9 * l, .4 + g[i] * .2, Math.max(r, halo * .4)); o.b = mix(.9 * l, .3 + g[i] * .15, Math.max(r, halo * .5)); o.rough = mix(.38 + g[i] * .12, .92, r); o.metal = 0; });
  });
  await go('floor', 'Tiling the bathhouse', () => {
    const g = F(50, 2, 71), d = F(3, 5, 72);
    return bake(n, 3, (u, v, i, o) => { const x = u * 10, y = v * 10, xi = x | 0, yi = y | 0, e = Math.min(x - xi, xi + 1 - x, y - yi, yi + 1 - y), s = smooth(.02, .06, e), id = hash(xi, yi, 7), dirt = smooth(.45, .7, d[i]); o.h = s * .6 + id * .05; const l = mix(.4, .82 + id * .2, s) * mix(1, .5, dirt) * (.9 + g[i] * .2); o.r = .56 * l; o.g = .62 * l; o.b = .57 * l; o.rough = mix(.8, mix(.2, .6, dirt), s); });
  });
  await go('cloth', 'Weaving the coat', () => {
    const g = F(6, 5, 81), s = F(90, 2, 82);
    return bake(n, 3, (u, v, i, o) => { const k = (u * 64 + v * 64) % 1, w = Math.sin(k * Math.PI), t = Math.abs(Math.sin(u * Math.PI * 128)); o.h = w * .5 + s[i] * .3; const l = .68 + w * .2 + s[i] * .2; o.r = o.g = o.b = sat(l * mix(.75, 1.1, g[i]) * (.95 + t * .05)); o.rough = .78 + s[i] * .18; });
  });
  await go('kawara', 'Tiling the roofs', () => {
    const g = F(30, 4, 91), m = F(5, 4, 92);
    return bake(n, 6, (u, v, i, o) => { const row = v * 6, f = row - (row | 0), id = hash(u * 8 | 0, row | 0, 7), moss = smooth(.62, .78, m[i] + (1 - f) * .1); o.h = f * .9 + g[i] * .12; const l = (.6 + id * .45) * (.65 + g[i] * .5) * mix(.45, 1, smooth(0, .12, f)); o.r = mix(.33 * l, .2, moss); o.g = mix(.36 * l, .23, moss); o.b = mix(.42 * l, .12, moss); o.rough = mix(.3 + g[i] * .3, .9, moss); });
  });
  await go('ballast', 'Tipping ballast', () => {
    const v = voronoi(n, 22, 22, 101), g = F(50, 3, 102), r = F(4, 4, 103);
    return bake(n, 7, (x, y, i, o) => { const e = v.f2[i] - v.f1[i], s = smooth(.02, .2, e); o.h = s * .5 + Math.sqrt(sat(e)) * .6 + v.id[i] * .4; const l = (.4 + v.id[i] * .55) * (.7 + g[i] * .5) * mix(.25, 1, s), k = smooth(.4, .7, r[i]); o.r = mix(.52, .46, k) * l; o.g = mix(.5, .36, k) * l; o.b = mix(.47, .27, k) * l; o.rough = .85; });
  });
  await go('earth', 'Raking the playground', () => {
    const g = F(34, 4, 111), b = F(4, 5, 112), st = voronoi(n, 13, 13, 113);
    return bake(n, 5, (u, v, i, o) => { const peb = st.id[i] > .7 ? smooth(.3, .12, st.f1[i]) : 0; o.h = b[i] * .8 + g[i] * .35 + peb * .3; const l = mix(.6, 1.15, b[i]) * (.62 + g[i] * .55); o.r = mix(.47 * l, .5 * l, peb); o.g = mix(.41 * l, .48 * l, peb); o.b = mix(.32 * l, .45 * l, peb); o.rough = .8 - b[i] * .2; });
  });
  await go('glass', 'Frosting the windows', () => { // patterned glass with a curtain behind
    const g = F(26, 3, 121), s = F(4, 5, 122), c = F(18, 3, 123, 1);
    return bake(n, 2, (u, v, i, o) => { const f = .5 + .5 * Math.sin(u * Math.PI * 22 + c[i] * 7), d = smooth(.5, .8, s[i]), l = (.55 + f * .4) * mix(1, .6, d); o.h = g[i]; o.r = .78 * l; o.g = .74 * l; o.b = .62 * l; o.rough = .16 + d * .4; });
  });

  // packed noise for shaders: r,g = two fbm fields, b = fine, a = 1
  const a = field(256, 6, 6, 5, 101), b = field(256, 9, 9, 5, 102), c = field(256, 40, 40, 3, 103), d = new Uint8ClampedArray(256 * 256 * 4);
  for (let i = 0; i < a.length; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = 255; }
  T.noise = canvasTex(256, d);
  // water ripples
  const w1 = field(256, 9, 7, 4, 111);
  T.ripple = bake(256, 3, (u, v, i, o) => { o.h = w1[i]; }).normalMap;
  await step('Turning on the street lamps');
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

/** Chapter two's surfaces: small glazed wall tile, run with rust, and the speckled floor of every clinic of that age. */
export function clinicTextures(n) {
  const F = (c, o, s) => field(n, c, c, o, s), T = {};
  { const g = F(50, 2, 201), d = F(4, 5, 202), run = field(n, 30, 2, 4, 203); T.wtile = bake(n, 4, (u, v, i, o) => { const x = u * 12, y = v * 12, xi = x | 0, yi = y | 0, e = Math.min(x - xi, xi + 1 - x, y - yi, yi + 1 - y), s = smooth(.03, .1, e), id = hash(xi, yi, 5), gone = id > .965, rust = smooth(.6, .82, run[i] * .8 + d[i] * .35), l = mix(.3, .88 + id * .12, s) * (.92 + g[i] * .12); o.h = gone ? .1 : s * .7 + id * .06; if (gone) { o.r = .3 * (.7 + g[i] * .6); o.g = .28 * (.7 + g[i] * .6); o.b = .25 * (.7 + g[i] * .6); o.rough = .9; return; } o.r = mix(.74, .42, rust) * l; o.g = mix(.8, .3, rust) * l; o.b = mix(.74, .17, rust) * l; o.rough = mix(.75, mix(.13, .5, rust), s); }); }
  { const g = F(70, 2, 211), d = F(3, 5, 212), sp = voronoi(n, 40, 40, 213); T.ftile = bake(n, 3, (u, v, i, o) => { const x = u * 6, y = v * 6, xi = x | 0, yi = y | 0, e = Math.min(x - xi, xi + 1 - x, y - yi, yi + 1 - y), s = smooth(.008, .03, e), chk = (xi + yi) & 1, dirt = smooth(.42, .72, d[i]), fleck = sp.id[i] > .82 ? .75 : 1, l = mix(.35, 1, s) * mix(1, .5, dirt) * fleck * (.9 + g[i] * .2); o.h = s * .5 + hash(xi, yi, 3) * .05; o.r = (chk ? .5 : .34) * l; o.g = (chk ? .55 : .42) * l; o.b = (chk ? .5 : .4) * l; o.rough = mix(.8, mix(.2, .55, dirt), s); }); }
  return T;
}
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
