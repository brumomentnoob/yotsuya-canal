// The fastest-times board and the account that goes with it, in English and Japanese. The same file runs on the ranking site and inside every game (client/src/fastest.js); change it here and copy it over.
export const WORDS = {
  en: {
    title: 'Fastest escapes', other: '日本語', solo: 'Alone', team: 'Together', ch: n => `Chapter ${n}`, rank: 'Rank', name: 'Name', time: 'Time', date: 'Date', of: n => `${n} players`, you: 'you',
    empty: 'Nobody has got out yet. Be the first.', loading: 'Looking through the records', asleep: 'The record keeper is waking up. This can take a minute.', dead: 'The records cannot be reached right now.', retry: 'Try again',
    signin: 'Sign in with Google', why: 'Sign in to put your times on the board. You do not need an account to play.', soon: 'Signing in is not open yet.', inapp: 'Google does not allow signing in inside this app. Open the page in Safari or Chrome.',
    hello: 'Signed in as', change: 'Change name', save: 'Save', cancel: 'Cancel', out: 'Sign out', del: 'Delete my account', sure: 'Delete your account and all your times? This cannot be undone.', yes: 'Delete everything', gone: 'Your account and times are deleted.',
    pick: 'Choose the name people will see', pickWhy: 'Up to 14 letters. Do not use your real name.', taken: 'Somebody already has that name.', rude: 'Please choose another name.', bad: 'That name will not work.', slow: 'Too many tries. Wait a few minutes.', oops: 'Something went wrong. Try again.', failed: 'Signing in did not work. Try again.',
    yours: 'Your time', wouldBe: n => `Good enough for number ${n}.`, saved: n => `On the board at number ${n}.`, record: 'Your best yet.', still: t => `Your best is still ${t}.`, keep: 'Sign in with Google to put it on the board, or just play on.', putting: 'Writing it down', notKept: 'This time could not be recorded.', see: 'See the fastest times', back: 'Back', all: 'All games', privacy: 'Privacy', best: 'Your best',
  },
  ja: {
    title: '最速ランキング', other: 'English', solo: 'ひとり', team: 'みんなで', ch: n => `第${'一二三四五'[n - 1]}章`, rank: '順位', name: '名前', time: 'タイム', date: '日付', of: n => `${n}人`, you: 'あなた',
    empty: 'まだ誰も脱出していません。最初のひとりになりましょう。', loading: '記録を調べています', asleep: '記録係を起こしています。1分ほどかかることがあります。', dead: '今は記録を読み込めません。', retry: 'もう一度',
    signin: 'Googleでログイン', why: 'ログインすると、タイムがランキングに載ります。登録しなくても遊べます。', soon: 'ログインはまだ準備中です。', inapp: 'このアプリの中ではGoogleにログインできません。SafariかChromeで開いてください。',
    hello: 'ログイン中：', change: '名前を変える', save: '保存', cancel: 'やめる', out: 'ログアウト', del: 'アカウントを削除', sure: 'アカウントとすべてのタイムを削除しますか？元には戻せません。', yes: 'すべて削除する', gone: 'アカウントとタイムを削除しました。',
    pick: 'みんなに見える名前を決めてください', pickWhy: '14文字まで。本名は使わないでください。', taken: 'その名前はもう使われています。', rude: '別の名前にしてください。', bad: 'その名前は使えません。', slow: '回数が多すぎます。数分待ってください。', oops: 'うまくいきませんでした。もう一度お試しください。', failed: 'ログインできませんでした。もう一度お試しください。',
    yours: '今回のタイム', wouldBe: n => `第${n}位に入るタイムです。`, saved: n => `第${n}位に載りました。`, record: '自己ベストです。', still: t => `自己ベストは${t}のままです。`, keep: 'Googleでログインするとランキングに載ります。このまま遊び続けても大丈夫です。', putting: '記録しています', notKept: 'このタイムは記録できませんでした。', see: '最速ランキングを見る', back: '戻る', all: 'すべてのゲーム', privacy: 'プライバシー', best: '自己ベスト',
  },
};
const store = { get(k) { try { return localStorage.getItem('hj.' + k); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('hj.' + k) : localStorage.setItem('hj.' + k, v); } catch { /* private mode */ } } };
export const clock = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), p = n => String(n).padStart(2, '0'); return `${h ? h + ':' + p(Math.floor(s / 60) % 60) : Math.floor(s / 60)}:${p(s % 60)}.${p(Math.floor(ms % 1000 / 10))}`; };
const el = (tag, cls, text, on) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (on) e.onclick = on; if (tag === 'button') e.type = 'button'; return e; };
const INAPP = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|Twitter|TikTok|musical_ly|Snapchat/i;
const CSS = `
.hj{display:grid;gap:14px;text-align:left}.hj [hidden]{display:none!important}.hj p{margin:0}.hj .hj-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.hj .hj-top{justify-content:space-between}.hj h2{margin:0}
.hj button{width:auto;margin:0;min-height:44px;padding:8px 16px;font:inherit;font-size:16px;line-height:1.3;color:inherit;background:#0c1319b3;border:1px solid #d9cfb840;border-radius:3px;cursor:pointer;text-align:center}.hj button:hover{border-color:#d9cfb899}.hj button:focus-visible{outline:2px solid #ff6a3c;outline-offset:2px}.hj button[aria-pressed=true]{background:#e6dcc6;color:#17130d;border-color:#e6dcc6}.hj button.hj-go{background:#b32c1a;border-color:#d8664f;color:#fff6e6}.hj button.hj-q{background:none;border-color:transparent;text-decoration:underline;text-underline-offset:4px;padding:8px 6px;opacity:.85}
.hj table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:16px}.hj th{font-weight:400;font-size:14px;opacity:.7;text-align:left}.hj th,.hj td{padding:9px 8px;border-bottom:1px solid #d9cfb82b;background:none}.hj td:first-child,.hj th:first-child{width:3.4em}.hj .hj-n{word-break:break-word}.hj .hj-t{text-align:right;white-space:nowrap}.hj .hj-d{text-align:right;white-space:nowrap;opacity:.65;font-size:14px}.hj tr.hj-me td{background:#b32c1a40}.hj tr.hj-1 td{color:#ffcf8a;font-size:18px}.hj .hj-size{opacity:.65;font-size:14px;margin-left:8px}
.hj .hj-list{max-height:46vh;overflow-y:auto;overscroll-behavior:contain}.hj .hj-box{display:grid;gap:10px;padding:14px;border:1px solid #d9cfb833;border-radius:3px;background:#0c131980}.hj input{font:inherit;font-size:16px;min-height:44px;min-width:0;flex:1 1 10em;width:auto;margin:0;padding:8px 12px;color:inherit;background:#05080c;border:1px solid #d9cfb866;border-radius:3px}.hj .hj-err{color:#ff9d84}.hj .hj-dim{opacity:.75;font-size:15px}.hj .hj-big{font-size:32px;line-height:1.1;font-variant-numeric:tabular-nums}
@media(max-width:430px){.hj .hj-d,.hj th.hj-d{display:none}}`;

/** api: where the ranking service lives. game: which game this is, or null on the ranking site itself. games: [{ id, ja, en, ch }]. */
export class Fastest {
  constructor({ api, game = null, games }) {
    Object.assign(this, { api, game, games }); this.lang = store.get('lang') || ((navigator.language || '').toLowerCase().startsWith('ja') ? 'ja' : 'en'); this.token = store.get('token'); this.user = null; this.google = null; this.sel = { game: game || games[0].id, ch: 1, mode: 'solo' }; this.views = new Set(); this.run = null; this.result = null; this.note = '';
    if (!document.getElementById('hj-css')) { const s = el('style'); s.id = 'hj-css'; s.textContent = CSS; document.head.append(s); }
  }
  get w() { return WORDS[this.lang]; }
  setLang(l) { this.lang = l; store.set('lang', l); this.draw(); }
  draw() { for (const v of this.views) v(); }
  async call(path, body, { method, wait = 90000 } = {}) { const r = await fetch(this.api + path, { method: method || (body ? 'POST' : 'GET'), headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(this.token ? { authorization: 'Bearer ' + this.token } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout?.(wait) }); const j = await r.json().catch(() => ({})); if (r.ok) return j; if (r.status === 401 && j.error === 'signin') this.forget(); const e = Error(j.error || 'oops'); e.code = j.error; throw e; }
  forget() { this.token = null; this.user = null; store.set('token', null); }
  why(e) { return this.w[{ taken: 'taken', rude: 'rude', name: 'bad', slow: 'slow' }[e.code] || 'oops']; }
  /** Once, when the page opens: finish a sign-in that has just come back from Google, and find out who this is. */
  async open() {
    const h = new URLSearchParams(location.hash.slice(1)), code = h.get('acct'); let came = false; if (code) { history.replaceState(null, '', location.pathname + location.search); let st = null; try { st = sessionStorage.getItem('hj.state'); sessionStorage.removeItem('hj.state'); } catch { /* private mode */ } came = !!st && st === h.get('state'); if (!came) this.note = 'failed'; }
    try { const c = await this.call('/api/config'); this.google = c.google; if (came) { try { const r = await this.call('/api/session', { code }); this.token = r.token; store.set('token', r.token); this.user = r.user; } catch { this.note = 'failed'; came = false; } } else if (this.token) this.user = (await this.call('/api/me')).user; } catch { /* offline, or nobody home: the game does not mind */ }
    if (this.user) await this.settle(); this.draw(); return came;
  }
  get inApp() { return INAPP.test(navigator.userAgent); }
  signIn() { const s = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); try { sessionStorage.setItem('hj.state', s); } catch { /* the check on the way back will say no */ } location.href = `${this.api}/login?game=${this.game || 'board'}&state=${s}&lang=${this.lang}`; }

  // ---- a night, timed ----
  /** A night alone has begun. now(): how far into it we are, in milliseconds. */
  start(ch, now) { const r = this.run = { ch, now, id: null }; this.result = null; const go = async n => { if (this.run !== r) return; const at = Math.round(now()); if (at > 115000) return; try { const a = await this.call('/api/run/start', { game: this.game, ch, at }); r.id = a.run; r.claim = a.claim; } catch (e) { if (n < 4 && e.code !== 'bad') setTimeout(() => go(n + 1), 4000); } }; r.asked = go(0); }
  begin() { this.run = null; this.result = null; }
  async done(ms, r = this.run) { const o = this.result = { ms, ch: r?.ch || 1, mode: 'solo', state: 'putting' }; this.draw(); if (r) await Promise.race([r.asked, new Promise(k => setTimeout(k, 9000))]); if (!r?.id) { o.state = 'notKept'; return this.draw(); } await this.keep(o, () => this.call('/api/run/finish', { run: r.id, claim: r.claim, ms: Math.round(ms) }), r.id, r.claim); }
  /** The game's server kept the time for everybody. */
  async together({ run, claim, ms, ch = 1, size = 2 }) { const o = this.result = { ms, ch, mode: size > 1 ? 'team' : 'solo', state: 'putting' }; this.draw(); await this.keep(o, () => this.call('/api/run/team', { game: this.game, run, claim }), null, claim); }
  async keep(o, ask, id, claim) { try { const a = await ask(); o.place = a.place; o.state = 'open'; store.set('run', JSON.stringify({ run: a.run || id, claim, game: this.game, ch: o.ch, mode: o.mode, ms: o.ms })); if (this.user) await this.settle(o); } catch { o.state = 'notKept'; } this.draw(); }
  /** Put the last night under the name that is signed in now. */
  async settle(o) { let r; try { r = JSON.parse(store.get('run')); } catch { /* nothing */ } if (!r || r.game !== this.game) return; try { const a = await this.call('/api/claim', { run: r.run, claim: r.claim }); o ||= this.result = { ms: r.ms, ch: r.ch, mode: r.mode }; Object.assign(o, { state: 'saved', place: a.place, best: a.best, record: a.record }); Object.assign(this.sel, { game: r.game, ch: r.ch, mode: r.mode }); store.set('run', null); } catch (e) { if (e.code === 'bad') store.set('run', null); } }

  // ---- what is on the page ----
  /** What stands under an ending: this night's time, and what can be done with it. */
  ending(root, see) {
    const v = () => { const w = this.w, o = this.result; root.textContent = ''; root.className = 'hj hj-box'; root.lang = this.lang; root.hidden = !o; if (!o) return; const top = el('div', 'hj-row hj-top'); top.append(el('span', 'hj-dim', w.yours), el('button', 'hj-q', w.other, () => this.setLang(this.lang === 'ja' ? 'en' : 'ja'))); top.lastChild.lang = this.lang === 'ja' ? 'en' : 'ja'; root.append(top, el('p', 'hj-big', clock(o.ms)));
      if (o.state === 'putting') root.append(el('p', 'hj-dim', w.putting)); else if (o.state === 'notKept') root.append(el('p', 'hj-dim', w.notKept)); else if (o.state === 'saved') root.append(el('p', '', o.record ? `${w.record} ${w.saved(o.place)}` : w.still(clock(o.best)))); else { root.append(el('p', '', w.wouldBe(o.place))); if (this.google && !this.user) root.append(el('p', 'hj-dim', this.inApp ? w.inapp : w.keep)); }
      const b = el('div', 'hj-row'); if (o.state === 'open' && this.google && !this.user && !this.inApp) b.append(el('button', 'hj-go', w.signin, () => this.signIn())); b.append(el('button', '', w.see, () => { Object.assign(this.sel, { ch: o.ch, mode: o.mode }); see(); })); root.append(b); };
    this.views.add(v); v();
  }
  /** The board itself. back: what the last button does, or null. Returns a function that shows it fresh. */
  board(root, back = null) {
    let data = null, state = 'loading', job = 0, mode = 'view', err = '', slow; root.classList.add('hj');
    const load = async () => { const n = ++job; data = null; state = 'loading'; clearTimeout(slow); slow = setTimeout(() => { if (n === job && state === 'loading') { state = 'asleep'; v(); } }, 3500); v(); try { const d = await this.call(`/api/board?game=${this.sel.game}&ch=${this.sel.ch}&mode=${this.sel.mode}`); if (n !== job) return; data = d; state = 'ok'; } catch { if (n !== job) return; state = 'dead'; } clearTimeout(slow); v(); };
    const set = o => { Object.assign(this.sel, o); load(); }, pill = (text, on, act) => { const b = el('button', '', text, act); b.setAttribute('aria-pressed', on); return b; };
    const v = () => {
      const w = this.w, s = this.sel, g = this.games.find(q => q.id === s.game), keepName = root.querySelector('input')?.value, focus = root.contains(document.activeElement) && document.activeElement.tagName === 'INPUT'; root.textContent = ''; root.lang = this.lang; const top = el('div', 'hj-row hj-top'), lang = el('button', 'hj-q', w.other, () => this.setLang(this.lang === 'ja' ? 'en' : 'ja')); lang.lang = this.lang === 'ja' ? 'en' : 'ja'; top.append(el('h2', '', w.title), lang); root.append(top);
      if (this.note) { const n = el('p', 'hj-err', w[this.note] || this.note); n.setAttribute('role', 'status'); root.append(n); }
      if (!this.game) { const r = el('div', 'hj-row'); for (const q of this.games) r.append(pill(q[this.lang], q.id === s.game, () => set({ game: q.id, ch: 1 }))); root.append(r); }
      const r = el('div', 'hj-row'); if (g.ch > 1) for (let c = 1; c <= g.ch; c++) r.append(pill(w.ch(c), s.ch === c, () => set({ ch: c }))); for (const m of ['solo', 'team']) r.append(pill(w[m], s.mode === m, () => set({ mode: m }))); root.append(r);
      if (state !== 'ok') { const p = el('div', 'hj-box'); p.append(el('p', '', w[state])); if (state === 'dead') p.append(el('button', '', w.retry, load)); root.append(p); }
      else if (!data.rows.length) { const p = el('div', 'hj-box'); p.append(el('p', '', w.empty)); root.append(p); }
      else { const box = el('div', 'hj-list'), t = el('table'), hd = el('tr'); for (const [k, c] of [['rank', ''], ['name', ''], ['time', 'hj-t'], ['date', 'hj-d']]) { const h = el('th', c, w[k]); h.scope = 'col'; hd.append(h); } t.append(hd);
        const row = q => { const tr = el('tr', (q.me ? 'hj-me ' : '') + (q.place === 1 ? 'hj-1' : '')), n = el('td', 'hj-n', q.name); if (q.me) n.append(el('span', 'hj-size', w.you)); if (s.mode === 'team') n.append(el('span', 'hj-size', w.of(q.size))); tr.append(el('td', '', q.place), n, el('td', 'hj-t', clock(q.ms)), el('td', 'hj-d', new Date(q.at).toLocaleDateString(this.lang === 'ja' ? 'ja-JP' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' }))); return tr; };
        for (const q of data.rows) t.append(row(q)); if (data.mine && !data.rows.some(q => q.me)) t.append(row({ ...data.mine, name: this.user?.name || '', me: true })); box.append(t); root.append(box); }
      const a = el('div', 'hj-box'); if (this.user) {
        if (mode === 'name' || !this.user.named) { const f = el('form', 'hj-row'), i = el('input'); i.maxLength = 20; i.value = keepName ?? (this.user.named ? this.user.name : ''); i.placeholder = this.user.name; i.autocomplete = 'off'; i.setAttribute('aria-label', w.pick); const ok = el('button', 'hj-go', w.save); ok.type = 'submit'; f.append(i, ok); if (this.user.named) f.append(el('button', 'hj-q', w.cancel, () => { mode = 'view'; err = ''; v(); })); f.onsubmit = async e => { e.preventDefault(); ok.disabled = true; try { this.user = (await this.call('/api/name', { name: i.value.trim() || this.user.name })).user; mode = 'view'; err = ''; load(); this.draw(); } catch (x) { err = this.why(x); v(); } }; a.append(el('p', '', w.pick), el('p', 'hj-dim', w.pickWhy), f); if (focus) setTimeout(() => i.focus()); }
        else if (mode === 'sure') { const q = el('div', 'hj-row'); q.append(el('button', 'hj-go', w.yes, async () => { try { await this.call('/api/me', null, { method: 'DELETE' }); this.forget(); this.note = 'gone'; mode = 'view'; load(); this.draw(); } catch (x) { err = this.why(x); v(); } }), el('button', '', w.cancel, () => { mode = 'view'; v(); })); a.append(el('p', '', w.sure), q); }
        else { const p = el('p', '', w.hello + ' '); p.append(el('b', '', this.user.name)); const q = el('div', 'hj-row'); q.append(el('button', '', w.change, () => { mode = 'name'; v(); root.querySelector('input').focus(); }), el('button', '', w.out, async () => { const bye = this.call('/api/logout', {}).catch(() => {}); this.forget(); await bye; load(); this.draw(); }), el('button', 'hj-q', w.del, () => { mode = 'sure'; v(); })); a.append(p, q); }
        if (err) { const p = el('p', 'hj-err', err); p.setAttribute('role', 'alert'); a.append(p); }
      } else { a.append(el('p', '', this.inApp && this.google ? w.inapp : w.why)); if (this.google && !this.inApp) a.append(el('button', 'hj-go', w.signin, () => this.signIn())); else if (this.google === false) a.append(el('p', 'hj-dim', w.soon)); } root.append(a);
      const f = el('div', 'hj-row'); if (back) f.append(el('button', '', w.back, () => { this.note = ''; back(); })); if (this.game) { const l = el('button', 'hj-q', w.all, () => open(this.api, '_blank', 'noopener')); f.append(l); } f.append(el('button', 'hj-q', w.privacy, () => open(this.api + '/privacy', '_blank', 'noopener'))); root.append(f);
    };
    this.views.add(v); return load;
  }
}
