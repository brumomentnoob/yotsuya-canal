// Pillar 2: every surface is synthesised, not downloaded. Pure arithmetic with no page and no graphics in it, so it can run on another processor core while the page stays awake.
// Each recipe returns height, colour and roughness per texel; the height field becomes a tangent-space normal map.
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
    const l = 1 / Math.sqrt(dx * dx + dy * dy + 1), k = (y * n + x) * 4;
    nrm[k] = (-dx * l * .5 + .5) * 255; nrm[k + 1] = (dy * l * .5 + .5) * 255; nrm[k + 2] = (l * .5 + .5) * 255; nrm[k + 3] = 255;
  }
  return { n, map: col, normalMap: nrm, roughnessMap: rgh };
}

/** Distance to the nearest and second-nearest jittered cell centre: masonry, cracks. */
export function voronoi(n, cx, cy, seed) {
  const f1 = new Float32Array(n * n), f2 = new Float32Array(n * n), id = new Float32Array(n * n), N = cx * cy, X = new Float32Array(N), Z = new Float32Array(N), W = new Float32Array(N); for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) { const k = j * cx + i; X[k] = .5 + (hash(i, j, seed) - .5) * .75; Z[k] = .5 + (hash(i, j, seed + 9) - .5) * .6; W[k] = hash(i, j, seed + 5); } // each cell's centre, worked out once
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n * cx, v = y / n * cy, iu = u | 0, iv = v | 0; let a = 81, b = 81, who = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const q = (iv + j + cy) % cy * cx + (iu + i + cx) % cx, ex = iu + i + X[q] - u, ey = (iv + j + Z[q] - v) * 1.1;
      const d = ex * ex + ey * ey;
      if (d < a) { b = a; a = d; who = W[q]; } else if (d < b) b = d;
    }
    const k = y * n + x; f1[k] = Math.sqrt(a); f2[k] = Math.sqrt(b); id[k] = who;
  }
  return { f1, f2, id };
}

/** name -> { make, ch }. n: texels a side. ch: the only chapter that needs it, if there is one. */
export function recipes(n) {
  const R = {}, go = (name, make, ch = 0) => { R[name] = { make, ch }; };
  const F = (px, oct, seed, py = px) => field(n, px, py, oct, seed);

  const boards = (count, base, seed, worn) => () => { // weatherboard: grain runs along v
    const grain = F(64, 4, seed, 3), broad = F(5, 4, seed + 3), wear = F(12, 4, seed + 8);
    return bake(n, 5, (u, v, i, o) => {
      const b = u * count, id = b | 0, f = b - id, tone = hash(id, 1, seed), seam = smooth(0, .04, Math.min(f, 1 - f)), g = grain[i], w = smooth(.45, .72, wear[i]) * worn;
      o.h = seam * .6 + g * .35 + f * .12; const l = (.58 + tone * .34 + (g - .5) * .8) * seam;
      o.r = mix(base[0] * l, .42 * (.7 + g * .5), w); o.g = mix(base[1] * l, .41 * (.7 + g * .5), w); o.b = mix(base[2] * l, .39 * (.7 + g * .5), w); o.rough = sat(.5 + (g - .5) * .5 + w * .25) * mix(.9, 1.05, broad[i]);
    });
  };
  go('wood', boards(8, [.44, .33, .25], 3, .8));
  go('beam', boards(1, [.42, .37, .32], 21, .6));

  go('asphalt', () => {
    const v = voronoi(n, 58, 58, 4), g = F(60, 3, 6), b = F(4, 5, 8), c = voronoi(n, 3, 3, 12), j = F(16, 4, 14), p = F(3, 3, 17);
    return bake(n, 4, (x, y, i, o) => {
      const st = smooth(.5, .2, v.f1[i]), crack = (1 - smooth(0, .012, c.f2[i] - c.f1[i] + (j[i] - .5) * .07)) * smooth(.4, .55, b[i]), patch = smooth(.6, .612, p[i]);
      o.h = st * .5 + g[i] * .25 + b[i] * .4 - crack * .9 + patch * .15; const l = (.52 + v.id[i] * .4 * st + (g[i] - .5) * .25) * mix(.8, 1.08, b[i]) * (1 - crack * .7) * mix(1, .72, patch);
      o.r = .40 * l; o.g = .405 * l; o.b = .415 * l; o.rough = sat(.78 - st * .25 + (1 - b[i]) * .12);
    });
  });
  go('block', () => { // the grey burokku-bei of every back lane: 400 x 200 mm, half bond
    const g = F(70, 3, 31), b = F(5, 5, 33), st = F(20, 4, 35, 2), m = F(6, 5, 37);
    return bake(n, 5, (u, v, i, o) => {
      const r = v * 8, ri = r | 0, x = u * 4 + (ri & 1) * .5, xi = Math.floor(x), fx = x - xi, fy = r - ri, e = Math.min(fx * 2, (1 - fx) * 2, fy, 1 - fy), s = smooth(.03, .075, e), id = hash(xi & 3, ri, 5), pit = smooth(.74, .82, g[i]), stain = smooth(.42, .72, st[i]), moss = smooth(.62, .78, m[i] + (1 - s) * .1);
      o.h = s * .55 + g[i] * .22 - pit * .3 + id * .04; const l = (.62 + id * .16 + g[i] * .25) * mix(.62, 1, s) * (1 - pit * .4) * mix(1, .55, stain) * mix(.85, 1.1, b[i]);
      o.r = mix(.60 * l, .16, moss * .7); o.g = mix(.60 * l, .20, moss * .7); o.b = mix(.575 * l, .11, moss * .7); o.rough = .86 - stain * .22;
    });
  });
  go('mortar', () => {
    const g = F(80, 3, 41), b = F(4, 6, 43), st = F(30, 4, 45, 2), c = voronoi(n, 3, 3, 47), j = F(14, 4, 49);
    return bake(n, 1.5, (u, v, i, o) => {
      const crack = 1 - smooth(0, .014, c.f2[i] - c.f1[i] + (j[i] - .5) * .09), off = smooth(.68, .7, b[i]), stain = smooth(.35, .75, st[i]);
      o.h = (g[i] * .6 + b[i] * .3) * (1 - off * .5) + (1 - off) * .3 - crack * .4; const l = (.86 + g[i] * .14) * (1 - crack * .55) * mix(1.02, .55, stain);
      o.r = mix(.66 * l, .40 * l, off); o.g = mix(.625 * l, .385 * l, off); o.b = mix(.54 * l, .36 * l, off); o.rough = .9 - stain * .15;
    });
  });
  go('tin', () => {
    const p = F(5, 6, 51), g = F(50, 3, 52), st = F(26, 4, 53, 2);
    return bake(n, 6, (u, v, i, o) => {
      const w = Math.sin(u * Math.PI * 2 * 14), r = smooth(.47, .64, p[i] * .7 + st[i] * .36), nail = Math.hypot(((u * 7) % 1 - .5) * .5, ((v * 2) % 1 - .5) * 2) < .035;
      o.h = w * .55 + g[i] * .3 * r + (nail ? .5 : 0); const l = .6 + g[i] * .7; o.r = mix(.36 * (.85 + w * .1), .36 * l, r); o.g = mix(.43 * (.85 + w * .1), .175 * l, r); o.b = mix(.42 * (.85 + w * .1), .085 * l, r); o.rough = mix(.44, .93, r); o.metal = (1 - r) * .55;
    });
  });
  go('iron', () => {
    const p = F(9, 6, 61), g = F(60, 3, 62), d = F(20, 4, 63, 3);
    return bake(n, 2.4, (u, v, i, o) => { const r = smooth(.66, .74, p[i]), halo = smooth(.55, .68, p[i]), run = smooth(.5, .85, d[i]); o.h = (1 - r) * .5 + g[i] * .3 * r; const l = (.92 - run * .3) * (.95 + g[i] * .08); o.r = mix(.9 * l, .52 + g[i] * .3, Math.max(r * .9, halo * .25)); o.g = mix(.9 * l, .4 + g[i] * .2, Math.max(r, halo * .4)); o.b = mix(.9 * l, .3 + g[i] * .15, Math.max(r, halo * .5)); o.rough = mix(.38 + g[i] * .12, .92, r); o.metal = 0; });
  });
  go('floor', () => {
    const g = F(50, 2, 71), d = F(3, 5, 72);
    return bake(n, 3, (u, v, i, o) => { const x = u * 10, y = v * 10, xi = x | 0, yi = y | 0, e = Math.min(x - xi, xi + 1 - x, y - yi, yi + 1 - y), s = smooth(.02, .06, e), id = hash(xi, yi, 7), dirt = smooth(.45, .7, d[i]); o.h = s * .6 + id * .05; const l = mix(.4, .82 + id * .2, s) * mix(1, .5, dirt) * (.9 + g[i] * .2); o.r = .56 * l; o.g = .62 * l; o.b = .57 * l; o.rough = mix(.8, mix(.2, .6, dirt), s); });
  });
  go('cloth', () => {
    const g = F(6, 5, 81), s = F(90, 2, 82);
    return bake(n, 3, (u, v, i, o) => { const k = (u * 64 + v * 64) % 1, w = Math.sin(k * Math.PI), t = Math.abs(Math.sin(u * Math.PI * 128)); o.h = w * .5 + s[i] * .3; const l = .68 + w * .2 + s[i] * .2; o.r = o.g = o.b = sat(l * mix(.75, 1.1, g[i]) * (.95 + t * .05)); o.rough = .78 + s[i] * .18; });
  });
  go('kawara', () => {
    const g = F(30, 4, 91), m = F(5, 4, 92);
    return bake(n, 6, (u, v, i, o) => { const row = v * 6, f = row - (row | 0), id = hash(u * 8 | 0, row | 0, 7), moss = smooth(.62, .78, m[i] + (1 - f) * .1); o.h = f * .9 + g[i] * .12; const l = (.6 + id * .45) * (.65 + g[i] * .5) * mix(.45, 1, smooth(0, .12, f)); o.r = mix(.33 * l, .2, moss); o.g = mix(.36 * l, .23, moss); o.b = mix(.42 * l, .12, moss); o.rough = mix(.3 + g[i] * .3, .9, moss); });
  });
  go('ballast', () => {
    const v = voronoi(n, 22, 22, 101), g = F(50, 3, 102), r = F(4, 4, 103);
    return bake(n, 7, (x, y, i, o) => { const e = v.f2[i] - v.f1[i], s = smooth(.02, .2, e); o.h = s * .5 + Math.sqrt(sat(e)) * .6 + v.id[i] * .4; const l = (.4 + v.id[i] * .55) * (.7 + g[i] * .5) * mix(.25, 1, s), k = smooth(.4, .7, r[i]); o.r = mix(.52, .46, k) * l; o.g = mix(.5, .36, k) * l; o.b = mix(.47, .27, k) * l; o.rough = .85; });
  });
  go('earth', () => {
    const g = F(34, 4, 111), b = F(4, 5, 112), st = voronoi(n, 13, 13, 113);
    return bake(n, 5, (u, v, i, o) => { const peb = st.id[i] > .7 ? smooth(.3, .12, st.f1[i]) : 0; o.h = b[i] * .8 + g[i] * .35 + peb * .3; const l = mix(.6, 1.15, b[i]) * (.62 + g[i] * .55); o.r = mix(.47 * l, .5 * l, peb); o.g = mix(.41 * l, .48 * l, peb); o.b = mix(.32 * l, .45 * l, peb); o.rough = .8 - b[i] * .2; });
  });
  go('glass', () => { // patterned glass with a curtain behind
    const g = F(26, 3, 121), s = F(4, 5, 122), c = F(18, 3, 123, 1);
    return bake(n, 2, (u, v, i, o) => { const f = .5 + .5 * Math.sin(u * Math.PI * 22 + c[i] * 7), d = smooth(.5, .8, s[i]), l = (.55 + f * .4) * mix(1, .6, d); o.h = g[i]; o.r = .78 * l; o.g = .74 * l; o.b = .62 * l; o.rough = .16 + d * .4; });
  });

  go('noise', () => { // packed noise for shaders: r,g = two fbm fields, b = fine, a = 1
    const a = field(256, 6, 6, 5, 101), b = field(256, 9, 9, 5, 102), c = field(256, 40, 40, 3, 103), d = new Uint8ClampedArray(256 * 256 * 4);
    for (let i = 0; i < a.length; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = 255; }
    return { n: 256, map: d };
  });
  go('ripple', () => { const w1 = field(256, 9, 7, 4, 111), b = bake(256, 3, (u, v, i, o) => { o.h = w1[i]; }); return { n: 256, normalMap: b.normalMap }; });
  // chapter two only: small glazed wall tile, run with rust, and the speckled floor of every clinic of that age
  go('wtile', () => { const g = F(50, 2, 201), d = F(4, 5, 202), run = field(n, 30, 2, 4, 203); return bake(n, 4, (u, v, i, o) => { const x = u * 12, y = v * 12, xi = x | 0, yi = y | 0, e = Math.min(x - xi, xi + 1 - x, y - yi, yi + 1 - y), s = smooth(.03, .1, e), id = hash(xi, yi, 5), gone = id > .965, rust = smooth(.6, .82, run[i] * .8 + d[i] * .35), l = mix(.3, .88 + id * .12, s) * (.92 + g[i] * .12); o.h = gone ? .1 : s * .7 + id * .06; if (gone) { o.r = .3 * (.7 + g[i] * .6); o.g = .28 * (.7 + g[i] * .6); o.b = .25 * (.7 + g[i] * .6); o.rough = .9; return; } o.r = mix(.74, .42, rust) * l; o.g = mix(.8, .3, rust) * l; o.b = mix(.74, .17, rust) * l; o.rough = mix(.75, mix(.13, .5, rust), s); }); }, 2);
  go('ftile', () => { const g = F(70, 2, 211), d = F(3, 5, 212), sp = voronoi(n, 40, 40, 213); return bake(n, 3, (u, v, i, o) => { const x = u * 6, y = v * 6, xi = x | 0, yi = y | 0, e = Math.min(x - xi, xi + 1 - x, y - yi, yi + 1 - y), s = smooth(.008, .03, e), chk = (xi + yi) & 1, dirt = smooth(.42, .72, d[i]), fleck = sp.id[i] > .82 ? .75 : 1, l = mix(.35, 1, s) * mix(1, .5, dirt) * fleck * (.9 + g[i] * .2); o.h = s * .5 + hash(xi, yi, 3) * .05; o.r = (chk ? .5 : .34) * l; o.g = (chk ? .55 : .42) * l; o.b = (chk ? .5 : .4) * l; o.rough = mix(.8, mix(.2, .55, dirt), s); }); }, 2);
  return R;
}
