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
  go('kawara', () => {
    const g = field(n, 30, 30, 4, 71), m = field(n, 5, 5, 4, 72);
    return bake(n, 6, (u, v, i, o) => {
      const row = v * 6, f = row - (row | 0), id = hash(u * 8 | 0, row | 0, 7), moss = smooth(.6, .75, m[i] + (1 - f) * .1);
      o.h = f * .9 + g[i] * .12; const l = (.6 + id * .45) * (.65 + g[i] * .5) * mix(.45, 1, smooth(0, .12, f));
      o.r = mix(.36 * l, .2, moss); o.g = mix(.385 * l, .245, moss); o.b = mix(.41 * l, .11, moss); o.rough = mix(.36 + g[i] * .3, .9, moss);
    });
  });

  go('cedar', planks(7, [.52, .42, .335], 3));
  go('beam', planks(1, [.43, .335, .26], 21));

  go('stone', () => { // hewn granite: chisel marks, pits, a crack or two, lichen, and moss where the wet stays
    const v = voronoi(n, 3, 3, 4), g = field(n, 60, 60, 3, 6), m = field(n, 4, 4, 6, 8), c = field(n, 3, 3, 3, 2), k = field(n, 14, 90, 3, 12), q = field(n, 9, 9, 5, 21), li = field(n, 22, 22, 3, 33);
    return bake(n, 5, (x, y, i, o) => {
      const crack = (1 - smooth(.004, .03, v.f2[i] - v.f1[i] + (q[i] - .5) * .05)) * smooth(.5, .62, c[i]), pit = smooth(.62, .74, q[i]), moss = smooth(.4, .6, m[i] + (g[i] - .5) * .2 + crack * .12), lich = smooth(.7, .77, li[i]) * (1 - moss);
      o.h = g[i] * .3 + k[i] * .1 + m[i] * .5 - pit * .22 - crack * .7 + moss * (.12 + g[i] * .2);
      const l = (.2 + g[i] * .26 + (c[i] - .5) * .22 + (k[i] - .5) * .08) * (1 - pit * .25) * (1 - crack * .75);
      o.r = mix(mix(l * 1.02, .47, lich * .5), .09 + g[i] * .1, moss); o.g = mix(mix(l, .48, lich * .5), .13 + g[i] * .16, moss); o.b = mix(mix(l * .96, .42, lich * .5), .045 + g[i] * .035, moss); o.rough = mix(.66 + g[i] * .2 - pit * .2, .95, moss);
    });
  });

  go('plaster', () => {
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

  go('iron', () => {
    const p = field(n, 6, 6, 6, 41), g = field(n, 50, 50, 3, 42);
    return bake(n, 4, (u, v, i, o) => {
      const r = smooth(.42, .6, p[i]);
      o.h = r * .3 + g[i] * .4 * r + p[i] * .2; const l = .6 + g[i] * .8;
      o.r = mix(.1, .34 * l, r); o.g = mix(.105, .15 * l, r); o.b = mix(.11, .07 * l, r); o.rough = mix(.42, .95, r); o.metal = 1 - r;
    });
  });

  go('tatami', () => {
    const g = field(n, 40, 40, 2, 51), d = field(n, 3, 3, 5, 52);
    return bake(n, 3.2, (u, v, i, o) => {
      const row = v * 64, r = row - (row | 0), weave = Math.sin(r * Math.PI), warp = Math.abs(((u * 24) % 1) - .5) * 2, damp = smooth(.5, .68, d[i]);
      const border = Math.min(u, 1 - u) < .035;
      o.h = weave * .5 - (warp > .85 ? .25 : 0); const l = (.62 + weave * .35 + g[i] * .3) * mix(1, .42, damp);
      if (border) { const k = .5 + g[i]; o.r = .05 * k; o.g = .06 * k; o.b = .055 * k; o.rough = .8; o.h = .7; }
      else { o.r = .62 * l; o.g = .55 * l; o.b = .34 * l; o.rough = mix(.8, .34, damp); }
    });
  });

  go('cloth', () => {
    const g = field(n, 6, 6, 5, 61), s = field(n, 90, 90, 2, 62);
    return bake(n, 3, (u, v, i, o, x, y) => {
      const a = Math.sin(u * Math.PI * 128), b = Math.sin(v * Math.PI * 128), over = ((u * 64 | 0) + (v * 64 | 0)) & 1, w = over ? Math.abs(a) : Math.abs(b);
      o.h = w * .5 + s[i] * .3; const l = (.62 + w * .25 + s[i] * .22) * mix(.62, 1.12, g[i]);
      o.r = o.g = o.b = sat(l); o.b *= .96; o.rough = .82 + s[i] * .15;
    });
  });

  go('thatch', () => { // straw laid course on course, rotten, with moss coming through
    const g = field(n, 90, 5, 3, 71), m = field(n, 5, 5, 4, 72), w = field(n, 14, 6, 3, 73);
    return bake(n, 7, (u, v, i, o) => {
      const row = v * 5 + w[i] * .55, f = row - Math.floor(row), moss = smooth(.52, .68, m[i] + f * .08), lip = smooth(0, .16, f);
      o.h = f * .7 + g[i] * .75; const l = (.32 + g[i] * .85) * mix(.4, 1, lip) * mix(.7, 1.1, m[i]);
      o.r = mix(.40 * l, .17 * l + .05, moss); o.g = mix(.355 * l, .23 * l + .06, moss); o.b = mix(.29 * l, .09 * l + .03, moss); o.rough = mix(.78, .95, moss) - g[i] * .12;
    });
  });
  go('mud', () => { // trodden, wet, with stones pressed into it
    const g = field(n, 30, 30, 4, 81), b = field(n, 4, 4, 5, 82), st = voronoi(n, 11, 11, 83), k = field(n, 10, 10, 4, 84);
    return bake(n, 6, (u, v, i, o) => {
      const peb = st.id[i] > .74 ? smooth(.4, .22, st.f1[i] + (g[i] - .5) * .1) : 0, lump = Math.abs(k[i] - .5) * 2;
      o.h = b[i] * .9 + lump * .5 + g[i] * .3 + peb * .35; const l = mix(.5, 1.1, b[i]) * (.6 + g[i] * .55) * (.8 + lump * .35);
      o.r = mix(.315 * l, .44 * l, peb); o.g = mix(.262 * l, .43 * l, peb); o.b = mix(.205 * l, .42 * l, peb); o.rough = mix(.34 + b[i] * .5, .5, peb);
    });
  });
  go('litter', () => { // fallen cedar needles, laid down one at a time, with moss coming through
    const H = new Float32Array(n * n), S = new Float32Array(n * n), m = field(n, 4, 4, 5, 87), g = field(n, 40, 40, 3, 88), N = n * n / 95 | 0;
    for (let k = 0; k < N; k++) { const x0 = hash(k, 1, 7) * n, y0 = hash(k, 2, 7) * n, a = hash(k, 3, 7) * 6.283, twig = hash(k, 4, 7) > .985, L = n * (twig ? .16 : .035 + hash(k, 5, 7) * .045), bend = (hash(k, 6, 7) - .5) * 1.1, sh = .35 + hash(k, 8, 7) * .65, w = twig ? 1.6 : .62, z = k / N; for (let q = 0; q < L; q += .7) { const t = q / L, b = a + bend * t, x = x0 + Math.cos(b) * q, y = y0 + Math.sin(b) * q, R = Math.ceil(w); for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { if (Math.hypot(u, v) > w + .4) continue; const i = (Math.floor(y + v) % n + n) % n * n + (Math.floor(x + u) % n + n) % n; H[i] = z + (twig ? .5 : .12); S[i] = twig ? .5 : sh; } } }
    return bake(n, 4, (u, v, i, o) => {
      const moss = smooth(.34, .56, m[i] + (g[i] - .5) * .3), h = H[i], l = 1.35 * (.3 + S[i] * .75) * (.35 + h * .75) * (.8 + g[i] * .4); o.h = h * .55 + g[i] * .25 + moss * .2;
      o.r = mix(.2 * l + .012, .11 * l + .05 * g[i] + .015, moss); o.g = mix(.135 * l + .009, .17 * l + .1 * g[i] + .025, moss); o.b = mix(.08 * l + .006, .05 * l + .012, moss); o.rough = .9 + g[i] * .08;
    });
  });
  go('bark', () => { // cedar: long grey-red strips, split and lifting
    const a = field(n, 22, 2, 4, 95), b = field(n, 70, 6, 3, 96), m = field(n, 4, 4, 4, 97), w = field(n, 5, 4, 3, 98);
    return bake(n, 9, (u, v, i, o) => {
      const s = u * 11 + w[i] * 1.5, f = s - Math.floor(s), rib = smooth(0, .2, f) * smooth(1, .72, f), crack = smooth(.62, .7, a[i]), moss = smooth(.45, .66, m[i] * .72 + b[i] * .3) * .8;
      o.h = rib * .8 + b[i] * .5 - crack * .3; const l = (.32 + rib * .5 + b[i] * .5) * mix(1, .5, crack);
      o.r = mix(.34 * l, .2 * l + .03, moss); o.g = mix(.265 * l, .265 * l + .035, moss); o.b = mix(.215 * l, .13 * l + .02, moss); o.rough = .86 + b[i] * .12;
    });
  });
  go('bone', () => { // chalky, pitted, stained by the ground it lay in
    const p = voronoi(n, 60, 60, 111), m = field(n, 4, 4, 5, 112), c = field(n, 18, 18, 4, 113), g = field(n, 60, 60, 2, 114);
    return bake(n, 3.4, (u, v, i, o) => {
      const pit = p.id[i] > .6 ? smooth(.34, .12, p.f1[i]) : 0, stain = smooth(.42, .7, m[i]), hair = smooth(.02, .004, Math.abs(c[i] - .5)) * .6; o.h = .6 + g[i] * .15 - pit * .3 - hair * .3;
      const l = (.8 + g[i] * .25) * (1 - pit * .35 - hair * .4); o.r = mix(.62, .33, stain) * l; o.g = mix(.575, .25, stain) * l; o.b = mix(.47, .155, stain) * l; o.rough = .9 + g[i] * .08;
    });
  });

  go('paper', () => {
    const g = field(n, 40, 8, 4, 91), s = field(n, 3, 3, 5, 92);
    return bake(n, 1.5, (u, v, i, o) => {
      const st = smooth(.52, .74, s[i]), l = .8 + g[i] * .22; o.h = g[i] * .4 + s[i] * .5;
      o.r = mix(.70, .40, st) * l; o.g = mix(.665, .33, st) * l; o.b = mix(.57, .22, st) * l; o.rough = .86;
    });
  });

  go('noise', () => { // packed noise for shaders: r,g = two fbm fields, b = fine, a = 1
    const a = field(256, 6, 6, 5, 101), b = field(256, 9, 9, 5, 102), c = field(256, 40, 40, 3, 103), d = new Uint8ClampedArray(256 * 256 * 4);
    for (let i = 0; i < a.length; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = 255; }
    return { n: 256, map: d };
  });
  go('ripple', () => { const w1 = field(256, 9, 7, 4, 111), b = bake(256, 3, (u, v, i, o) => { o.h = w1[i]; }); return { n: 256, normalMap: b.normalMap }; });
  go('skin', () => { // weathered skin
    const big = field(n, 4, 4, 4, 401), mid = field(n, 16, 16, 3, 402), fine = field(n, 128, 128, 1, 403), warp = field(n, 6, 6, 3, 404), w2 = field(n, 5, 5, 4, 405), pores = voronoi(n, 128, 128, 406), lines = voronoi(n, 58, 58, 407);
    return bake(n, 1.25, (u, v, i, o) => { // pores, the diamond creases between them, and veins just under the surface
    const p = smooth(.34, .1, pores.f1[i]) * (.4 + pores.id[i] * .6), cr = smooth(.10, .0, lines.f2[i] - lines.f1[i]) * .5, vein = smooth(.016, .003, Math.abs(warp[i] - .5)) * smooth(.42, .56, w2[i]) + smooth(.009, .002, Math.abs(w2[i] - .47)) * .5, m = .84 + big[i] * .16 + (mid[i] - .5) * .16, k = 1 - p * .3 - cr * .16;
    o.h = .5 + (mid[i] - .5) * .35 + (fine[i] - .5) * .10 - p * .22 - cr * .16 + vein * .07; o.r = m * k * (1 - vein * .34); o.g = m * k * (1 - vein * .22); o.b = m * k * (1 - vein * .04); o.a = 1; o.rough = .35 + mid[i] * .4 + p * .25; });
  });
  return R;
}
