// The small map in the top left corner: north is up, you are in the middle. It shows the place, you and your friends.
// It never shows the dead, and never where anything is hidden. M, a click or a tap opens the whole map.
const C = 14, CELL = 2, PX = C / CELL; // pixels per tile and per metre on the drawn sheet
const FLOOR = { '.': '#a3977c', p: '#7f8766', X: '#8b7f68', r: '#cdbf9d', d: '#dccfac', D: '#dccfac', e: '#b39f78', b: '#9b8156', '=': '#b0925f', s: '#8f8873', u: '#6f6d68', h: '#b9b5a4', 1: '#b9b5a4', 2: '#b9b5a4', 3: '#b9b5a4', c: '#89866f', o: '#8f7c5f', R: '#4a4640', W: '#a3977c', A: '#7c5a34', B: '#7c5a34', k: '#c39a5c', n: '#5c564c', '~': '#2b4a63', ',': '#7b7f5e' };
const OPEN = t => t !== '#' && t !== 'H' && t !== '%' && t !== '~' && t !== undefined, INK = '#17130e';

function sheet(P, ch, wet, marks) { // the whole level, drawn once
  const c = document.createElement('canvas'), w = P.W, h = P.H; c.width = w * C; c.height = h * C; const g = c.getContext('2d'), at = (x, z) => x < 0 || z < 0 || x >= w || z >= h ? '#' : P.MAP[z][x];
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const t = at(x, z), X = x * C, Z = z * C; if (t === '#') continue; if (t === '%') { g.fillStyle = '#3c3226'; g.fillRect(X, Z, C, C); continue; } if (t === 'H') { g.fillStyle = '#3c3226'; g.fillRect(X, Z, C, C); continue; }
    g.fillStyle = wet && t === ',' ? '#54788c' : FLOOR[t] || '#a3977c'; g.fillRect(X, Z, C, C); g.fillStyle = g.strokeStyle = INK + '66'; g.lineWidth = 1;
    if (t === 's' || (t === 'b')) for (let i = 2; i < C; i += 4) g.fillRect(X, Z + i, C, 1);
    else if (t === 'e') for (let i = 3; i < C; i += 5) g.fillRect(X + i, Z, 1, C);
    else if (t === '=') { const rail = at(x - 1, z) === 'R' || at(x + 1, z) === 'R'; for (let i = 2; i < C; i += 4) rail ? g.fillRect(X, Z + i, C, 1) : g.fillRect(X + i, Z, 1, C); }
    else if (t === 'R') { g.fillStyle = '#8f8a80'; g.fillRect(X, Z + 4, C, 1.5); g.fillRect(X, Z + 9, C, 1.5); g.fillRect(X + 3, Z + 2, 1.5, 11); g.fillRect(X + 10, Z + 2, 1.5, 11); }
    else if (t === 'c') { g.fillRect(X + 3, Z + 3, 3, 5); g.fillRect(X + 9, Z + 7, 3, 5); }
    else if (t === ',' && !wet) { g.beginPath(); for (const [a, b] of [[3, 11], [7, 7], [11, 12]]) { g.moveTo(X + a, Z + b); g.lineTo(X + a - 1.5, Z + b - 5); g.moveTo(X + a, Z + b); g.lineTo(X + a + 2, Z + b - 4); } g.stroke(); }
    else if (t === '~' || t === ',') { g.strokeStyle = '#a9c4d42e'; g.beginPath(); g.moveTo(X + 2, Z + 5); g.quadraticCurveTo(X + 5, Z + 2, X + 8, Z + 5); g.moveTo(X + 6, Z + 11); g.quadraticCurveTo(X + 9, Z + 8, X + 12, Z + 11); g.stroke(); }
    if ('123'.includes(t)) { g.fillStyle = '#a5412f'; const along = OPEN(at(x + 1, z)); along ? g.fillRect(X + C / 2 - 2, Z, 4, C) : g.fillRect(X, Z + C / 2 - 2, C, 4); }
  }
  g.strokeStyle = INK; g.lineWidth = 2.5; g.lineCap = 'square'; g.beginPath(); // walls: an ink line round everything you can stand on, and round every room but its door
  const room = t => t === 'r' || t === 'd' || (wet && t === ',') ? 1 : 0;
  for (let z = 0; z <= h; z++) for (let x = 0; x <= w; x++) { const t = at(x, z); for (const [a, b, X, Z, X2, Z2] of [[x - 1, z, x, z, x, z + 1], [x, z - 1, x, z, x + 1, z]]) { const u = at(a, b); if (OPEN(t) !== OPEN(u) || (OPEN(t) && room(t) !== room(u) && t !== 'd' && u !== 'd')) { g.moveTo(X * C, Z * C); g.lineTo(X2 * C, Z2 * C); } } } g.stroke();
  for (const m of marks) { const x = m.x * PX, z = m.z * PX; g.save(); g.translate(x, z); g.lineJoin = 'round';
    const line = (col, wd) => { g.strokeStyle = col; g.lineWidth = wd; g.stroke(); }; g.beginPath();
    if (m.k === 'torii') { g.moveTo(-10, -7); g.quadraticCurveTo(0, -4.500, 10, -7); g.moveTo(-7.500, -1); g.lineTo(7.500, -1); g.moveTo(-5.500, -5); g.lineTo(-5.500, 9); g.moveTo(5.500, -5); g.lineTo(5.500, 9); line(INK, 6.500); line('#e2492f', 3); }
    else if (m.k === 'well') { g.arc(0, 0, 5, 0, 7); g.fillStyle = '#16222b'; g.fill(); line('#e9dfc8', 2); }
    else { g.rect(-9, -9, 18, 18); g.fillStyle = m.k === 'exit' ? '#2f7d52' : m.k === 'phone' ? '#b8442f' : '#a5682c'; g.fill(); line(INK, 2); g.fillStyle = '#fff6e2'; g.font = '700 13px "Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText({ exit: '出', phone: '電', fire: '火', grave: '墓', bell: '鐘', sluice: '水' }[m.k], 0, 1); } g.restore(); }
  return c;
}

export class MiniMap {
  /** plan: the shared map module; wet: ',' is flooded floor, not brush; marks: () => [{x, z, k}] for the chapter in use */
  constructor(plan, { wet = false, marks, moving }) {
    this.P = plan; this.wet = wet; this.marks = marks; this.moving = moving; this.sheets = {}; this.t = 1; this.big = false; this.on = true;
    const b = this.el = document.createElement('button'); b.id = 'mini'; b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', 'Map. Open the whole map'); this.c = document.createElement('canvas'); b.append(this.c); const n = document.createElement('i'); n.textContent = '北'; n.lang = 'ja'; b.append(n); const k = document.createElement('kbd'); k.textContent = 'M'; b.append(k); document.getElementById('hud').prepend(b);
    b.addEventListener('click', () => this.toggle()); this.g = this.c.getContext('2d');
    addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && document.body.classList.contains('play')) this.toggle(); });
  }
  show(v) { this.on = v; document.body.classList.toggle('nomap', !v); if (!v) this.toggle(false); }
  toggle(v = !this.big) { this.big = v && this.on; this.el.classList.toggle('big', this.big); this.t = 1; }
  /** me: {x, z, yaw}; mates: [{x, z, color, st}] */
  draw(dt, chapter, me, mates) {
    this.t += dt; if (!this.on || this.t < (this.big ? .06 : .08)) return; this.t = 0;
    const s = this.sheets[chapter] ||= sheet(this.P, chapter, this.wet, this.marks(chapter)), D = Math.min(2, devicePixelRatio || 1), c = this.c, g = this.g;
    if (this.big) { const r = Math.min(innerHeight * .74 / s.height, innerWidth * .8 / s.width); c.style.width = s.width * r + 'px'; c.style.height = s.height * r + 'px'; } else if (c.style.width) c.style.width = c.style.height = '';
    const W = Math.round(c.clientWidth * D), H = Math.round(c.clientHeight * D); if (!W) { this.t = 1; return; } if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const k = this.big ? W / s.width : W / (this.P.W * C) * (this.P.W * CELL / 27), ox = this.big ? 0 : W / 2 - me.x * PX * k, oy = this.big ? 0 : H / 2 - me.z * PX * k; // the small one is 27 m across
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#100e0c'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(s, ox, oy, s.width * k, s.height * k);
    const u = D * (this.big ? 1.25 : 1), put = o => [ox + o.x * PX * k, oy + o.z * PX * k];
    if (this.moving) for (const [cx, cz] of this.moving()) { const [x, y] = put({ x: cx * CELL, z: cz * CELL }), w = C * k; g.fillStyle = '#17130e'; g.fillRect(x, y, w + .5, w + .5); g.fillStyle = '#4a3420'; g.fillRect(x + w * .08, y + w * .14, w * .84, w * .72); } // scenery standing in the way
    if (this.lead) { let [x, y] = put(this.lead); const e = 9 * D, far = x < e || y < e || x > W - e || y > H - e, p = .5 + .5 * Math.sin(performance.now() / 260); x = Math.max(e, Math.min(W - e, x)); y = Math.max(e, Math.min(H - e, y)); g.beginPath(); g.arc(x, y, (far ? 5 : 11 + p * 3) * u, 0, 7); g.fillStyle = far ? '#ffd24a' : '#ffd24a55'; g.fill(); g.lineWidth = 4 * u; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.2 * u; g.strokeStyle = '#ffe27a'; g.stroke(); } // where to look
    for (const m of mates) { let [x, y] = put(m); const e = 6 * D, far = x < e || y < e || x > W - e || y > H - e; x = Math.max(e, Math.min(W - e, x)); y = Math.max(e, Math.min(H - e, y)); g.beginPath(); g.arc(x, y, (far ? 3 : 4.2) * u, 0, 7); g.fillStyle = m.color; g.fill(); g.lineWidth = 1.6 * u; g.strokeStyle = m.st === 'down' ? '#ff5a3c' : INK; g.stroke(); if (m.st === 'down') { g.beginPath(); g.arc(x, y, 8 * u, 0, 7); g.stroke(); } }
    const [x, y] = put(me), a = -me.yaw; g.translate(x, y); g.rotate(a); g.fillStyle = '#ffb45e38'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 24 * u, -Math.PI / 2 - .5, -Math.PI / 2 + .5); g.fill(); // the way you look
    g.beginPath(); g.moveTo(0, -8 * u); g.lineTo(5.6 * u, 6 * u); g.lineTo(0, 3 * u); g.lineTo(-5.6 * u, 6 * u); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 3 * u; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#ff7a3a'; g.fill();
  }
}
