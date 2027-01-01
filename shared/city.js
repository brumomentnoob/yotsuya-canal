// Tokyo at night, four kilometres on a side. Every street, lot, lamp and tree is worked out from its cell's number, so the server and every phone agree on it without sending any of it.
export const SIZE = 4000, HALF = 2000, CELL = 100, N = SIZE / CELL;
export const rng = s => { s = Math.imul(s ^ 0x9e3779b9, 0x85ebca6b) >>> 0; return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/** h: lowest and highest roofs. neon: how many signs. */
export const DISTRICTS = [
  { id: 'shibuya', en: 'Shibuya', ja: '渋谷', x: -1450, z: 950, r: 420, t: 'neon', h: [14, 48], neon: 1 },
  { id: 'shinjuku', en: 'Shinjuku', ja: '新宿', x: -1500, z: -250, r: 430, t: 'neon', h: [16, 56], neon: 1 },
  { id: 'nishi', en: 'West Shinjuku', ja: '西新宿', x: -1850, z: -350, r: 330, t: 'tower', h: [70, 190], neon: .2 },
  { id: 'ikebukuro', en: 'Ikebukuro', ja: '池袋', x: -1200, z: -1550, r: 400, t: 'neon', h: [12, 42], neon: .8 },
  { id: 'yotsuya', en: 'Yotsuya', ja: '四谷', x: -700, z: 0, r: 330, t: 'low', h: [5, 11], neon: .15 },
  { id: 'meiji', en: 'Meiji Forest', ja: '明治の森', x: -1700, z: 400, r: 260, t: 'park', h: [5, 9], neon: 0 },
  { id: 'yanaka', en: 'Yanaka', ja: '谷中', x: 350, z: -1550, r: 380, t: 'low', h: [4, 9], neon: .05 },
  { id: 'ueno', en: 'Ueno', ja: '上野', x: 800, z: -1150, r: 300, t: 'shop', h: [8, 26], neon: .5 },
  { id: 'asakusa', en: 'Asakusa', ja: '浅草', x: 1080, z: -1120, r: 260, t: 'low', h: [5, 13], neon: .45 },
  { id: 'mukojima', en: 'Mukojima', ja: '向島', x: 1750, z: -900, r: 700, t: 'low', h: [4, 9], neon: .05 },
  { id: 'akiba', en: 'Akihabara', ja: '秋葉原', x: 820, z: -480, r: 340, t: 'neon', h: [16, 44], neon: 1 },
  { id: 'kanda', en: 'Kanda', ja: '神田', x: 200, z: -700, r: 420, t: 'shop', h: [8, 30], neon: .4 },
  { id: 'marunouchi', en: 'Marunouchi', ja: '丸の内', x: 420, z: 150, r: 300, t: 'tower', h: [60, 150], neon: .1 },
  { id: 'ginza', en: 'Ginza', ja: '銀座', x: 400, z: 600, r: 330, t: 'shop', h: [22, 46], neon: .8 },
  { id: 'roppongi', en: 'Roppongi', ja: '六本木', x: -700, z: 820, r: 340, t: 'neon', h: [14, 60], neon: .7 },
  { id: 'shiba', en: 'Shiba', ja: '芝', x: -200, z: 1020, r: 260, t: 'park', h: [6, 16], neon: .1 },
  { id: 'akasaka', en: 'Akasaka', ja: '赤坂', x: -500, z: 420, r: 300, t: 'shop', h: [10, 40], neon: .5 },
  { id: 'shinagawa', en: 'Shinagawa', ja: '品川', x: -500, z: 1700, r: 420, t: 'tower', h: [40, 120], neon: .2 },
  { id: 'docks', en: 'Shibaura Docks', ja: '芝浦', x: 300, z: 1600, r: 360, t: 'dock', h: [9, 15], neon: .05 },
  { id: 'setagaya', en: 'Setagaya', ja: '世田谷', x: -1500, z: 1700, r: 560, t: 'low', h: [4, 9], neon: .05 },
  { id: 'nakano', en: 'Nakano', ja: '中野', x: -1800, z: -1200, r: 480, t: 'low', h: [4, 11], neon: .1 },
  { id: 'bunkyo', en: 'Bunkyo', ja: '文京', x: -450, z: -1000, r: 520, t: 'shop', h: [6, 22], neon: .2 },
  { id: 'fukagawa', en: 'Fukagawa', ja: '深川', x: 1500, z: 300, r: 560, t: 'low', h: [5, 14], neon: .1 },
];
/** Cursed districts. Each is an open place to fight in. boss: who waits there. */
export const ZONES = [
  { id: 'shibuya', x: -1400, z: 900, r: 40, look: 'crossing', boss: 'b_kuchi', en: 'Shibuya Crossing', ja: '渋谷交差点' },
  { id: 'shinjuku', x: -1400, z: -300, r: 34, look: 'crossing', boss: null, en: 'Shinjuku Lantern Alley', ja: '新宿提灯横丁' },
  { id: 'yotsuya', x: -700, z: 0, r: 36, look: 'shrine', boss: 'b_oiwa', en: 'Yotsuya Shrine', ja: '四谷の社' },
  { id: 'meiji', x: -1700, z: 400, r: 36, look: 'forest', boss: null, en: 'Meiji Forest', ja: '明治の森' },
  { id: 'yanaka', x: 300, z: -1500, r: 36, look: 'grave', boss: null, en: 'Yanaka Cemetery', ja: '谷中墓地' },
  { id: 'asakusa', x: 1100, z: -1100, r: 38, look: 'temple', boss: null, en: 'Asakusa Temple', ja: '浅草の寺' },
  { id: 'akiba', x: 900, z: -500, r: 34, look: 'crossing', boss: null, en: 'Akihabara', ja: '秋葉原' },
  { id: 'yard', x: 300, z: 300, r: 40, look: 'yard', boss: 'b_axe', en: 'The Rail Yard', ja: '操車場' },
  { id: 'docks', x: 200, z: 1500, r: 38, look: 'dock', boss: null, en: 'Shibaura Docks', ja: '芝浦埠頭' },
  { id: 'tower', x: -200, z: 1000, r: 42, look: 'tower', boss: 'final', en: 'The Red Tower', ja: '紅の塔' },
];
export const DOJO = { id: 'dojo', x: -1100, z: 700, r: 26, look: 'dojo', en: 'Training Ground', ja: '稽古場' };
export const PLACES = [...ZONES, DOJO];
/** The loop line, over the middle of the avenues. */
export const LOOP = [[-1500, 1000], [-1500, -1000], [-1200, -1000], [-1200, -1700], [600, -1700], [600, -900], [700, -900], [700, 0], [500, 0], [500, 1300], [500, 1800], [-900, 1800], [-900, 1000]];
export const STATIONS = [
  { id: 's_shibuya', en: 'Shibuya', ja: '渋谷', x: -1480, z: 840 }, { id: 's_shinjuku', en: 'Shinjuku', ja: '新宿', x: -1480, z: -240 }, { id: 's_ikebukuro', en: 'Ikebukuro', ja: '池袋', x: -1180, z: -1560 }, { id: 's_ueno', en: 'Ueno', ja: '上野', x: 680, z: -840 }, { id: 's_akiba', en: 'Akihabara', ja: '秋葉原', x: 720, z: -540 }, { id: 's_tokyo', en: 'Tokyo', ja: '東京', x: 520, z: 140 }, { id: 's_shinagawa', en: 'Shinagawa', ja: '品川', x: -440, z: 1780 },
  { id: 's_yotsuya', en: 'Yotsuya', ja: '四谷', x: -620, z: -90 }, { id: 's_asakusa', en: 'Asakusa', ja: '浅草', x: 1010, z: -996 }, { id: 's_yanaka', en: 'Yanaka', ja: '谷中', x: 210, z: -1396 }, { id: 's_shiba', en: 'Shiba', ja: '芝', x: -296, z: 940 }, { id: 's_dojo', en: 'Training Ground', ja: '稽古場', x: -1096, z: 664 },
];
const PALACE = { x0: -200, z0: -300, x1: 200, z1: 100 }, MOAT = 26;
const riverX = z => Math.floor((1500 - (z + 2000) * .17 + Math.sin(z * .0016 + 1) * 130 + HALF) / CELL);

/** Which district a point belongs to. */
export function districtAt(x, z) { let b = null, bd = 1e9; for (const d of DISTRICTS) { const q = Math.hypot(x - d.x, z - d.z) / d.r; if (q < bd) { bd = q; b = d; } } return b; }
export function themeAt(i, j) {
  const x = -HALF + (i + .5) * CELL, z = -HALF + (j + .5) * CELL;
  if (i < 0 || j < 0 || i >= N || j >= N) return 'void';
  if (x > PALACE.x0 && x < PALACE.x1 && z > PALACE.z0 && z < PALACE.z1) return 'palace';
  if (x > 600 && z > 900 + (x - 600) * .25) return 'water';
  if (i === riverX(z) && z < 1000) return 'water';
  for (const p of PLACES) if (Math.abs(x - p.x) < 100 && Math.abs(z - p.z) < 100) { if (p.look === 'shrine' || p.look === 'forest' || p.look === 'dojo') return 'park'; if (p.look === 'grave') return 'grave'; if (p.look === 'temple') return 'temple'; if (p.look === 'yard') return 'yard'; if (p.look === 'dock') return 'dock'; if (p.look === 'tower') return 'park'; }
  const d = districtAt(x, z), r = rng(i * 131 + j * 977 + 5)(); if (d.t !== 'park' && d.t !== 'dock' && r > .972) return 'park'; if (d.t === 'low' && r < .06) return 'temple'; return d.t === 'park' && r > .6 && Math.hypot(x - d.x, z - d.z) > 130 ? 'low' : d.t;
}
const themes = new Int8Array(N * N).fill(-1), NAMES = ['neon', 'tower', 'shop', 'low', 'park', 'temple', 'grave', 'dock', 'yard', 'water', 'palace', 'void'];
export const themeOf = (i, j) => { if (i < 0 || j < 0 || i >= N || j >= N) return 'void'; let t = themes[j * N + i]; if (t < 0) t = themes[j * N + i] = NAMES.indexOf(themeAt(i, j)); return NAMES[t]; };
/** Half the width of the road along each side of a cell, pavement included. */
export const ROAD = { neon: 9, tower: 12, shop: 8, low: 5, park: 6, temple: 6, grave: 6, dock: 9, yard: 7, water: 0, palace: 8, void: 0 }, WALK = { neon: 4, tower: 4.5, shop: 3, low: 1.4, park: 2, temple: 2, grave: 2, dock: 1.5, yard: 1.5, water: 0, palace: 3, void: 0 };

const onLoop = []; for (let k = 0; k < LOOP.length; k++) { const a = LOOP[k], b = LOOP[(k + 1) % LOOP.length]; onLoop.push([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), a[0] === b[0]]); }
const kept = new Map();
/**
 * One cell. b: buildings {x,z,w,d,h,k,s,f} (w,d are half sizes, f the side with the door: 0 north 1 east 2 south 3 west).
 * box: what stops you {x0,z0,x1,z1,h}. post: round things {x,z,r,h}. prop: things that do something {id,t,x,z,a}. deco: things only to be looked at.
 */
export function cell(i, j) {
  const key = j * N + i; let c = kept.get(key); if (c) return c; c = make(i, j); kept.set(key, c); if (kept.size > 2600) kept.delete(kept.keys().next().value); return c;
}
function make(i, j) {
  const t = themeOf(i, j), c = { i, j, t, b: [], box: [], post: [], prop: [], deco: [] }, x0 = -HALF + i * CELL, z0 = -HALF + j * CELL, x1 = x0 + CELL, z1 = z0 + CELL; if (t === 'void') { c.box.push({ x0, z0, x1, z1, h: 60 }); return c; }
  const R = rng(i * 7919 + j * 104729 + 11), D = districtAt(x0 + 50, z0 + 50), w = ROAD[t]; c.d = D; const X0 = x0 + w, Z0 = z0 + w, X1 = x1 - w, Z1 = z1 - w;
  const near = PLACES.filter(p => p.x > x0 - p.r - 4 && p.x < x1 + p.r + 4 && p.z > z0 - p.r - 4 && p.z < z1 + p.r + 4);
  const clear = (x, z, r) => { for (const p of near) { if (Math.hypot(x - p.x, z - p.z) < p.r + r) return false; } for (const s of STATIONS) if (Math.abs(x - s.x) < r + 5 && Math.abs(z - s.z) < r + 5) return false; return true; };
  const post = (x, z, r, h, k, o) => { if (x < x0 || x >= x1 || z < z0 || z >= z1) return; c.post.push({ x, z, r, h }); if (k) c.deco.push({ t: k, x, z, h, ...o }); };
  const box = (a, b, d, e, h, k) => { const X0 = Math.max(a, x0), Z0 = Math.max(b, z0), X1 = Math.min(d, x1), Z1 = Math.min(e, z1); if (X1 - X0 > .05 && Z1 - Z0 > .05) { c.box.push({ x0: X0, z0: Z0, x1: X1, z1: Z1, h }); if (k) c.deco.push({ t: k, x: (X0 + X1) / 2, z: (Z0 + Z1) / 2, w: (X1 - X0) / 2, d: (Z1 - Z0) / 2, h }); } };
  const tree = (x, z, s = 1, k = 'tree') => { if (clear(x, z, .8)) post(x, z, .35 * s, 9, k, { s, r: R() }); };
  const house = (x, z, hw, hd, h, k, f) => { // trimmed until it clears every open place, or left out
    for (let n = 0; n < 5; n++) { let bad = null; for (const p of near) { const q = Math.hypot(Math.max(0, Math.abs(x - p.x) - hw), Math.max(0, Math.abs(z - p.z) - hd)); if (q < p.r + 1) bad = p; } for (const s of STATIONS) if (Math.abs(x - s.x) < hw + 5 && Math.abs(z - s.z) < hd + 5) bad = { x: s.x, z: s.z }; if (!bad) break; const dx = x - bad.x, dz = z - bad.z, e = 3; if (n === 4 || Math.min(hw, hd) < 3.2) return null; if (Math.abs(dx) > Math.abs(dz)) { hw -= e; x += Math.sign(dx) * e; } else { hd -= e; z += Math.sign(dz) * e; } }
    const b = { x, z, w: hw, d: hd, h, k, s: R(), f, g: -1 }; { const q = [z - hd - Z0, X1 - x - hw, Z1 - z - hd, x - hw - X0].map((v, i) => [Math.abs(v), i]).filter(a => a[0] < 1.2 && a[1] !== f); if (q.length) b.g = q[0][1]; for (const p of near) { const dx = p.x - x, dz = p.z - z; if (Math.hypot(Math.max(0, Math.abs(dx) - hw), Math.max(0, Math.abs(dz) - hd)) < p.r + 12) { const k = Math.abs(dx) - hw > Math.abs(dz) - hd ? (dx > 0 ? 1 : 3) : (dz > 0 ? 2 : 0); if (k !== f) b.g = k; } } } c.b.push(b); c.box.push({ x0: x - hw, z0: z - hd, x1: x + hw, z1: z + hd, h }); return b;
  };
  // ---- water and its bridges
  if (t === 'water') { const br = q => q % 3 === 0 && q > 0 && q < N, n = br(j) ? 7 : 0, s = br(j + 1) ? 7 : 0; c.box.push({ x0, z0: z0 + n, x1, z1: z1 - s, h: 0, water: true }); if (n) { c.deco.push({ t: 'bridge', x: x0 + 50, z: z0, w: 50, d: 7 }); box(x0, z0 + 6.6, x1, z0 + 7, 1.1); } if (s) box(x0, z1 - 7, x1, z1 - 6.6, 1.1); return c; }
  // ---- the palace: a moat, four gates, a garden and a white keep
  if (t === 'palace') {
    const P = PALACE, A = { x0: P.x0 + 8, z0: P.z0 + 8, x1: P.x1 - 8, z1: P.z1 - 8 }, B = { x0: A.x0 + MOAT, z0: A.z0 + MOAT, x1: A.x1 - MOAT, z1: A.z1 - MOAT }, mx = (P.x0 + P.x1) / 2, mz = (P.z0 + P.z1) / 2, g = 6, wet = (a, b, d, e) => { const X0 = Math.max(a, x0), Z0 = Math.max(b, z0), X1 = Math.min(d, x1), Z1 = Math.min(e, z1); if (X1 > X0 && Z1 > Z0) { c.box.push({ x0: X0, z0: Z0, x1: X1, z1: Z1, h: 0, water: true }); } };
    for (const [a, d] of [[A.x0, mx - g], [mx + g, A.x1]]) { wet(a, A.z0, d, B.z0); wet(a, B.z1, d, A.z1); } for (const [a, d] of [[A.z0, mz - g], [mz + g, A.z1]]) { wet(A.x0, a, B.x0, d); wet(B.x1, a, A.x1, d); }
    for (const [a, d] of [[B.x0, mx - g], [mx + g, B.x1]]) { box(a, B.z0, d, B.z0 + 3, 6, 'rampart'); box(a, B.z1 - 3, d, B.z1, 6, 'rampart'); } for (const [a, d] of [[B.z0, mz - g], [mz + g, B.z1]]) { box(B.x0, a, B.x0 + 3, d, 6, 'rampart'); box(B.x1 - 3, a, B.x1, d, 6, 'rampart'); }
    for (const [x, z] of [[mx - 60, mz - 60], [mx + 60, mz + 60], [mx, mz]]) if (x >= x0 && x < x1 && z >= z0 && z < z1) { const big = x === mx; c.b.push({ x, z, w: big ? 13 : 7, d: big ? 11 : 7, h: big ? 24 : 12, k: 'keep', s: R(), f: 2 }); c.box.push({ x0: x - (big ? 13 : 7), z0: z - (big ? 11 : 7), x1: x + (big ? 13 : 7), z1: z + (big ? 11 : 7), h: big ? 24 : 12 }); }
    for (let n = 0; n < 34; n++) { const x = x0 + R() * 100, z = z0 + R() * 100; if (x > B.x0 + 6 && x < B.x1 - 6 && z > B.z0 + 6 && z < B.z1 - 6 && Math.abs(x - mx) > 9 && Math.abs(z - mz) > 9 && Math.abs(Math.abs(x - mx) - 60) > 10) tree(x, z, .9 + R() * .6, R() < .5 ? 'pine' : 'tree'); } return c;
  }
  const face = (x, z) => { const q = [z - Z0, X1 - x, Z1 - z, x - X0]; return q.indexOf(Math.min(...q)); };
  // ---- lots
  const lots = (nx, nz, gap, hw) => { const cut = (a, b, n) => { const o = [a]; for (let k = 1; k < n; k++) o.push(a + (b - a) * (k + (R() - .5) * .35) / n); o.push(b); return o; }, XS = cut(X0, X1, nx), ZS = cut(Z0, Z1, nz); for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const inx = a > 0 && a < nx - 1, inz = b > 0 && b < nz - 1, g0 = gap * (.35 + R() * .5), l = XS[a] + (a ? g0 : 0), r = XS[a + 1] - (a < nx - 1 ? g0 : 0), t0 = ZS[b] + (b ? g0 : 0), b0 = ZS[b + 1] - (b < nz - 1 ? g0 : 0); hw((l + r) / 2, (t0 + b0) / 2, (r - l) / 2, (b0 - t0) / 2, inx && inz); } };
  const H = (k = 1) => { const q = R(); return D.h[0] + (D.h[1] - D.h[0]) * q * q * k; };
  if (t === 'neon') lots(3 + (R() < .5), 3, 3.4, (x, z, a, b, inside) => { if (!inside || R() < .6) house(x, z, a, b, H(), R() < .5 ? 'mixed' : 'neon', face(x, z)); else c.deco.push({ t: 'yard', x, z, w: a, d: b }); });
  else if (t === 'tower') { const q = R(); if (q < .45) { const h = H() + 20; house(x0 + 50, z0 + 50, 24 + R() * 8, 24 + R() * 8, h, 'tower', 2); for (const [a, b] of [[14, 14], [86, 14], [14, 86], [86, 86]]) tree(x0 + a + 3, z0 + b + 3, .8); } else lots(2, 2, 7, (x, z, a, b) => house(x, z, a - 2, b - 2, H() * (.6 + R() * .5), R() < .75 ? 'tower' : 'office', face(x, z))); }
  else if (t === 'shop') lots(4, 3, 2.8, (x, z, a, b, inside) => { if (!inside || R() < .7) house(x, z, a, b, H(), ['mixed', 'office', 'flat', 'mixed'][R() * 4 | 0], face(x, z)); });
  else if (t === 'low') lots(5, 4, 4.2, (x, z, a, b) => { const q = R(); if (q < .06) { tree(x, z, 1); return; } const s = .72 + R() * .2; house(x, z, a * s, b * s, q > .9 ? H(1.3) + 3 : 4.6 + R() * 2.6, q > .9 ? 'flat' : D.id === 'asakusa' && q > .5 ? 'machiya' : q > .45 ? 'house' : 'oldhouse', face(x, z)); });
  else if (t === 'dock') lots(2, 2, 12, (x, z, a, b) => { if (R() < .6) house(x, z, a - 1, b - 1, D.h[0] + R() * 5, 'shed', face(x, z)); else for (let n = 0; n < 5; n++) { const q = x + (R() - .5) * a * 1.4, p = z + (R() - .5) * b * 1.4; if (clear(q, p, 7)) box(q - 6, p - 1.3, q + 6, p + 1.3, R() < .5 ? 2.6 : 5.2, 'container'); } });
  else if (t === 'yard') { for (let n = 0; n < 7; n++) c.deco.push({ t: 'rail', x: x0 + 50, z: z0 + 12 + n * 12.5, w: 50 }); for (let n = 0; n < 3; n++) { const z = z0 + 12 + (1 + (R() * 5 | 0)) * 12.5, x = x0 + 20 + R() * 55; if (clear(x, z, 12)) box(x - 10, z - 1.45, x + 10, z + 1.45, 3.7, 'wagon'); } }
  else if (t === 'grave') { for (let a = 0; a < 15; a++) for (let b = 0; b < 15; b++) { if (a % 5 === 4 || b % 4 === 3 || R() < .18) continue; const x = X0 + 4 + a * 5.6, z = Z0 + 4 + b * 5.6; if (x > X1 - 2 || z > Z1 - 2) continue; if (clear(x, z, .5)) { c.post.push({ x, z, r: .42, h: 1.4 }); c.deco.push({ t: 'stone', x, z, s: R() }); } } for (let n = 0; n < 8; n++) tree(X0 + R() * 80, Z0 + R() * 80, 1.1, R() < .5 ? 'cherry' : 'tree'); }
  else if (t === 'temple') { const own = near.find(p => p.look === 'temple'); if (!own) { house(x0 + 50, z0 + 44, 11, 9, 8, 'temple', 2); c.deco.push({ t: 'torii', x: x0 + 50, z: Z1 - 4, s: 1 }); post(x0 + 47.4, Z1 - 4, .3, 5); post(x0 + 52.6, Z1 - 4, .3, 5); c.prop.push({ t: 's', x: x0 + 50, z: z0 + 66 }); } for (let n = 0; n < 14; n++) { const x = X0 + R() * 86, z = Z0 + R() * 86; if (Math.abs(x - x0 - 50) > 15 || z < z0 + 30) tree(x, z, 1, R() < .5 ? 'pine' : 'cherry'); } }
  else if (t === 'park') { const q = near.some(p => p.look === 'forest') ? 60 : 24; for (let n = 0; n < q; n++) { const x = X0 + 2 + R() * 84, z = Z0 + 2 + R() * 84; if (Math.abs(x - x0 - 50) > 3 && Math.abs(z - z0 - 50) > 3) tree(x, z, .8 + R() * .8, ['tree', 'tree', 'pine', 'cherry'][R() * 4 | 0]); } for (let n = 0; n < 4; n++) c.deco.push({ t: 'bench', x: x0 + 50 + (n % 2 ? 3 : -3), z: z0 + 20 + n * 18, a: n % 2 ? -Math.PI / 2 : Math.PI / 2 }); }
  // ---- what stands along the streets
  const wk = WALK[t], lampAt = (x, z, a) => { if (clear(x, z, .4)) { c.post.push({ x, z, r: .13, h: 6 }); c.deco.push({ t: 'lamp', x, z, a, k: t === 'low' ? 1 : 0 }); } }, ln = t === 'low' ? 2 : 4; for (let k = 0; k < ln; k++) { const q = (k + .5) * CELL / ln; lampAt(x0 + q, z0 + w - wk + .4, 0); lampAt(x0 + q, z1 - w + wk - .4, 2); if (t !== 'low') { lampAt(x0 + w - wk + .4, z0 + q, 3); lampAt(x1 - w + wk - .4, z0 + q, 1); } }
  const E4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (const b of c.b) { if (!['neon', 'mixed', 'flat', 'office', 'house', 'oldhouse', 'machiya'].includes(b.k)) continue; const [nx, nz] = E4[b.f], L = nx ? b.d : b.w, q = R(), side = (R() - .5) * 1.5 * (L - 1), out = (nx ? b.w : b.d) + .42, x = b.x + nx * out + (nx ? 0 : side), z = b.z + nz * out + (nx ? side : 0), low = b.k === 'house' || b.k === 'oldhouse'; if (x < x0 || x >= x1 || z < z0 || z >= z1 || !clear(x, z, .6)) continue;
    if (q < (low ? .12 : .34)) c.prop.push({ t: 'v', x, z, a: b.f }); else if (q < (low ? .18 : .46)) c.prop.push({ t: 'g', x, z, a: b.f }); }
  if (w >= 8 && t !== 'yard') for (let k = 0; k < 2; k++) if (R() < .42) { const along = 18 + R() * 60, s = R() < .5; const cx = s ? x0 + along : x0 + w - wk - 1.2, cz = s ? z0 + w - wk - 1.2 : z0 + along; if (clear(cx, cz, 4)) { const L = 2.2, W = .9; c.box.push(s ? { x0: cx - L, z0: cz - W, x1: cx + L, z1: cz + W, h: 1.45 } : { x0: cx - W, z0: cz - L, x1: cx + W, z1: cz + L, h: 1.45 }); c.deco.push({ t: 'car', x: cx, z: cz, a: s ? Math.PI / 2 : 0, c: R() }); } }
  // the viaduct stands on pillars in the middle of its avenue
  for (const [a, b, d, e, v] of onLoop) for (let q = Math.ceil((v ? b : a) / 20) * 20; q <= (v ? e : d); q += 20) { if (q % 100 === 0) continue; for (const o of [-3.1, 3.1]) { const x = v ? a + o : q, z = v ? q : b + o; if (x >= x0 && x < x1 && z >= z0 && z < z1) c.box.push({ x0: x - .5, z0: z - .5, x1: x + .5, z1: z + .5, h: 7 }); } }
  // what belongs to an open place: every quarter of it lies in its own cell
  for (const p of near) { const put = (k, dx, dz, o) => { const x = p.x + dx, z = p.z + dz; if (x >= x0 && x < x1 && z >= z0 && z < z1) { c.prop.push({ t: k, x, z, ...o }); return true; } return false; }, dec = (k, dx, dz, o = {}) => { const x = p.x + dx, z = p.z + dz; if (x >= x0 && x < x1 && z >= z0 && z < z1) c.deco.push({ t: k, x, z, ...o }); }, pst = (dx, dz, r, h) => { const x = p.x + dx, z = p.z + dz; if (x >= x0 && x < x1 && z >= z0 && z < z1) c.post.push({ x, z, r, h }); }, r = p.r;
    if (p.look === 'dojo') { put('s', 0, 15); for (const [a, b] of [[-9, -6], [0, -9], [9, -6]]) dec('ring', a, b); put('v', -20, 8, { a: 1 }); put('g', 20, 8, { a: 3 }); dec('torii', 0, 24, { s: 1.2 }); pst(-3.1, 24, .32, 5); pst(3.1, 24, .32, 5); continue; }
    put('s', -r * .55, r * .5); put('s', r * .55, -r * .5); for (const a of [.3, 1.45, 2.6, 3.7, 4.8, 5.75]) { const q = a * 1.0; put(Math.round(a * 10) % 2 ? 'g' : 'v', Math.cos(q) * (r - 5), Math.sin(q) * (r - 5), { a: Math.abs(Math.cos(q)) > .7 ? (Math.cos(q) > 0 ? 3 : 1) : (Math.sin(q) > 0 ? 0 : 2) }); }
    if (p.look === 'yard') for (const q of [-25, -12.5, 12.5, 25]) { for (const s of [-1, 1]) put('r', s * 14, q - .5, { w: 13 }); }
    if (p.look === 'shrine') { dec('torii', 0, r - 6, { s: 1.6 }); pst(-4.2, r - 6, .42, 7); pst(4.2, r - 6, .42, 7); dec('hall', 0, -r + 2, {}); box(p.x - 8, p.z - r - 4, p.x + 8, p.z - r + 7, 8); for (const s of [-1, 1]) for (const q of [-14, 0, 14]) { dec('toro', s * 9, q); pst(s * 9, q, .4, 2); } }
    if (p.look === 'temple') { dec('gate', 0, r - 4); box(p.x - 9, p.z + r - 6, p.x - 4, p.z + r - 2, 9); box(p.x + 4, p.z + r - 6, p.x + 9, p.z + r - 2, 9); dec('hall', 0, -r - 4, { s: 1.5 }); box(p.x - 12, p.z - r - 12, p.x + 12, p.z - r + 4, 12); dec('censer', 0, -4); pst(0, -4, 1.1, 1.6); for (const s of [-1, 1]) for (const q of [-8, 8, 20]) { dec('toro', s * 13, q); pst(s * 13, q, .4, 2); } }
    if (p.look === 'tower') { dec('redtower', 0, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = p.x + a * 24, z = p.z + b * 24; box(x - 3.4, z - 3.4, x + 3.4, z + 3.4, 20); } }
    if (p.look === 'grave') for (let n = 0; n < 9; n++) { const a = n * 2.4, q = 11 + (n * 7) % 19; dec('stone', Math.cos(a) * q, Math.sin(a) * q, { s: .9 }); pst(Math.cos(a) * q, Math.sin(a) * q, .45, 1.4); }
    if (p.look === 'forest') for (let n = 0; n < 7; n++) { const a = n * 2.4 + .4, q = 15 + (n * 5) % 16; dec('pine', Math.cos(a) * q, Math.sin(a) * q, { s: 1.5, h: 14, r: .5 }); pst(Math.cos(a) * q, Math.sin(a) * q, .55, 9); }
    if (p.look === 'dock') for (const [a, b] of [[-16, -12], [17, 13]]) box(p.x + a - 6, p.z + b - 1.3, p.x + a + 6, p.z + b + 1.3, 2.6, 'container');
  }
  for (const s of STATIONS) if (s.x >= x0 && s.x < x1 && s.z >= z0 && s.z < z1) { c.deco.push({ t: 'station', x: s.x, z: s.z, n: s.ja, e: s.en }); c.box.push({ x0: s.x - 2.2, z0: s.z - 2.6, x1: s.x - 1.9, z1: s.z + 2.6, h: 1.1 }, { x0: s.x + 1.9, z0: s.z - 2.6, x1: s.x + 2.2, z1: s.z + 2.6, h: 1.1 }, { x0: s.x - 2.2, z0: s.z - 2.9, x1: s.x + 2.2, z1: s.z - 2.6, h: 2.6 }); }
  c.prop.forEach((p, n) => { p.id = `${key2(i, j)}.${n}`; p.x = Math.round(p.x * 100) / 100; p.z = Math.round(p.z * 100) / 100; if (p.t === 'v') c.post.push({ x: p.x, z: p.z, r: .48, h: 1.85, p: p.id }); });
  return c;
}
const key2 = (i, j) => j * N + i;
export const at = (x, z) => cell(Math.floor((x + HALF) / CELL), Math.floor((z + HALF) / CELL));
export const propById = id => { const [k, n] = String(id).split('.').map(Number); return k >= 0 && k < N * N ? cell(k % N, k / N | 0).prop[n] : undefined; };
/** Call fn for every cell touched by a square of half size r. */
export function around(x, z, r, fn) { const a = Math.floor((x - r + HALF) / CELL), b = Math.floor((x + r + HALF) / CELL), c = Math.floor((z - r + HALF) / CELL), d = Math.floor((z + r + HALF) / CELL); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) fn(cell(i, j)); }

/** Push a circle out of everything solid. o.x and o.z are changed. gone: props that are no longer standing. Returns whether it touched anything. */
export function push(o, r, gone) {
  let hit = false; const X = o.x, Z = o.z, a = Math.floor((X - 2 + HALF) / CELL), b = Math.floor((X + 2 + HALF) / CELL), c0 = Math.floor((Z - 2 + HALF) / CELL), d = Math.floor((Z + 2 + HALF) / CELL);
  for (let pass = 0; pass < 2; pass++) for (let j = c0; j <= d; j++) for (let i = a; i <= b; i++) { const c = cell(i, j);
    for (let k = 0; k < c.box.length; k++) { const q = c.box[k]; if (o.x < q.x0 - r || o.x > q.x1 + r || o.z < q.z0 - r || o.z > q.z1 + r) continue; const nx = clamp(o.x, q.x0, q.x1), nz = clamp(o.z, q.z0, q.z1), dx = o.x - nx, dz = o.z - nz, l = dx * dx + dz * dz; if (l >= r * r) continue; hit = true; if (l > 1e-8) { const s = Math.sqrt(l), e = (r - s) / s; o.x += dx * e; o.z += dz * e; } else { const L = o.x - q.x0, Rr = q.x1 - o.x, T = o.z - q.z0, B = q.z1 - o.z, m = Math.min(L, Rr, T, B); if (m === L) o.x = q.x0 - r; else if (m === Rr) o.x = q.x1 + r; else if (m === T) o.z = q.z0 - r; else o.z = q.z1 + r; } }
    for (let k = 0; k < c.post.length; k++) { const q = c.post[k]; if (q.p && gone?.has(q.p)) continue; const dx = o.x - q.x, dz = o.z - q.z, s = r + q.r, l = dx * dx + dz * dz; if (l >= s * s) continue; hit = true; const e = Math.sqrt(l) || 1e-3; o.x = q.x + dx / e * s; o.z = q.z + dz / e * s; } }
  const lim = HALF - 3; o.x = clamp(o.x, -lim, lim); o.z = clamp(o.z, -lim, lim); return hit;
}
/** How far along a line (0..1) the first wall taller than y stands; 1 if the way is clear. */
export function ray(ax, az, bx, bz, y = 1.2, pad = 0) {
  let best = 1; const dx = bx - ax, dz = bz - az, x = (ax + bx) / 2, z = (az + bz) / 2, r = Math.max(Math.abs(dx), Math.abs(dz)) / 2 + 1;
  around(x, z, r, c => { for (const q of c.box) { if (q.h < y) continue; let t0 = 0, t1 = best; const X0 = q.x0 - pad, X1 = q.x1 + pad, Z0 = q.z0 - pad, Z1 = q.z1 + pad; if (Math.abs(dx) < 1e-9) { if (ax < X0 || ax > X1) continue; } else { let a = (X0 - ax) / dx, b = (X1 - ax) / dx; if (a > b) [a, b] = [b, a]; if (a > t0) t0 = a; if (b < t1) t1 = b; } if (Math.abs(dz) < 1e-9) { if (az < Z0 || az > Z1) continue; } else { let a = (Z0 - az) / dz, b = (Z1 - az) / dz; if (a > b) [a, b] = [b, a]; if (a > t0) t0 = a; if (b < t1) t1 = b; } if (t0 <= t1 && t0 < best) best = t0; } });
  return best;
}
/** A free spot near x,z. */
export function spot(x, z, r0, r1, rnd = Math.random) { const o = { x, z }; for (let n = 0; n < 24; n++) { const a = rnd() * 6.283, q = r0 + rnd() * (r1 - r0); o.x = x + Math.cos(a) * q; o.z = z + Math.sin(a) * q; const px = o.x, pz = o.z; if (!push(o, .8) && Math.hypot(px - o.x, pz - o.z) < .01) return o; } push(o, .8); return o; }
