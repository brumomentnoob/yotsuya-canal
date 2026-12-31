// Accounts and fastest times for all six games. What is kept about a person: Google's number for them, the nickname they chose, their best times. Never a name, an email address or a picture.
import { createHash, randomBytes, randomInt } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GAMES as LIVE, HUB } from './games.js';

const here = path.dirname(fileURLToPath(import.meta.url)), sha = s => createHash('sha256').update(String(s)).digest('hex'), key = (n = 24) => randomBytes(n).toString('base64url');
export const SCHEMA = `
create table if not exists users (id text primary key, sub text unique not null, name text not null, named boolean not null default false, created timestamptz not null default now());
create unique index if not exists users_name on users (lower(name));
create table if not exists sessions (hash text primary key, user_id text not null references users(id) on delete cascade, expires timestamptz not null);
create table if not exists codes (hash text primary key, user_id text not null references users(id) on delete cascade, expires timestamptz not null);
create table if not exists runs (id text primary key, game text not null, ch int not null, mode text not null, size int not null default 1, ms int, late int not null default 0, started timestamptz not null default now(), done timestamptz, claim text not null, user_id text references users(id) on delete cascade);
create table if not exists scores (user_id text not null references users(id) on delete cascade, game text not null, ch int not null, mode text not null, ms int not null, size int not null, at timestamptz not null default now(), primary key (user_id, game, ch, mode));
create index if not exists scores_board on scores (game, ch, mode, ms, at);`;

const RUDE = /fuck|shit|cunt|nigg|fag|\brape\b|hitler|nazi|porn|penis|dick|pussy|bitch|admin|official|ちんこ|まんこ|死ね|殺す|公式|運営/i;
/** Nicknames: 1 to 14 letters, nothing invisible, nothing that could be markup. */
export const cleanName = s => { const n = String(s ?? '').normalize('NFKC').replace(/[\p{C}<>&"'`\\]/gu, '').replace(/\s+/g, ' ').trim(); return [...n].slice(0, 14).join('').trim(); };

/** db: { query(sql, params) → { rows } }. verify(idToken): Google's answer, or it throws. ask(url): JSON from one of our own games. */
export function createApp({ db, verify, clientId = null, games = LIVE, ask, log = console }) {
  const app = express(), q = async (s, p = []) => (await db.query(s, p)).rows, one = async (s, p) => (await q(s, p))[0], origins = new Set([...Object.values(games).map(g => new URL(g.url).origin), HUB]);
  app.disable('x-powered-by'); app.set('trust proxy', 1); app.use(express.json({ limit: '8kb' }));
  app.use((req, res, next) => { const o = req.headers.origin; res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin'); res.setHeader('X-Frame-Options', 'DENY'); if (req.path.startsWith('/api/')) { res.setHeader('Cache-Control', 'no-store'); if (origins.has(o)) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE'); res.setHeader('Access-Control-Max-Age', '7200'); } if (req.method === 'OPTIONS') return res.sendStatus(204); } next(); });
  const seen = new Map(); setInterval(() => seen.clear(), 600000).unref();
  const calm = n => (req, res, next) => { const k = req.ip + req.route.path, c = (seen.get(k) || 0) + 1; seen.set(k, c); c > n ? res.status(429).json({ error: 'slow' }) : next(); }; // n calls in ten minutes
  const who = async req => { const t = /^Bearer (\S{20,80})$/.exec(req.headers.authorization || '')?.[1]; return t ? await one('select u.id, u.name, u.named from sessions s join users u on u.id = s.user_id where s.hash = $1 and s.expires > now()', [sha(t)]) || null : null; };
  const must = async (req, res, next) => { req.user = await who(req); req.user ? next() : res.status(401).json({ error: 'signin' }); };
  const pick = (game, ch) => { const g = Object.hasOwn(games, game) ? games[game] : null, c = Number(ch) || 1; return g && Number.isInteger(c) && c >= 1 && c <= g.ch ? { g, ch: c } : null; };
  const safe = u => ({ name: u.name, named: u.named });

  app.get('/healthz', (_, res) => res.send('ok'));
  app.get('/api/config', (_, res) => res.json({ google: !!clientId, games: Object.fromEntries(Object.entries(games).map(([k, g]) => [k, { ja: g.ja, en: g.en, ch: g.ch, url: g.url }])) }));

  // ---- signing in: game → /login here → Google's button → back to the game with a code that works once ----
  app.get('/login', (req, res) => { const nonce = key(18); res.cookie('n', nonce, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: 1200000, path: '/' }); res.setHeader('Cache-Control', 'no-store'); res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups'); res.type('html').send(login(clientId, nonce)); });
  app.post('/api/google', calm(30), async (req, res) => {
    const nonce = /(?:^|;\s*)n=([\w-]+)/.exec(req.headers.cookie || '')?.[1], { credential, game, state } = req.body || {}, back = game === 'board' ? '/' : Object.hasOwn(games, game) ? games[game].url + '/' : null; if (!nonce || !back || !clientId || req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return res.status(400).json({ error: 'bad' });
    let g; try { g = await verify(String(credential)); } catch (e) { log.warn('google said no:', e.message); return res.status(401).json({ error: 'google' }); } if (g.nonce !== nonce || !g.sub) return res.status(401).json({ error: 'google' });
    let u = await one('select id from users where sub = $1', [g.sub]); for (let i = 0; !u && i < 8; i++) { u = await one('insert into users (id, sub, name) values ($1, $2, $3) on conflict do nothing returning id', [key(12), g.sub, (req.body.lang === 'ja' ? '旅人' : 'Traveller') + randomInt(1000, 99999)]) || await one('select id from users where sub = $1', [g.sub]); } if (!u) return res.status(500).json({ error: 'busy' });
    const code = key(); await q("insert into codes values ($1, $2, now() + interval '2 minutes')", [sha(code), u.id]); res.clearCookie('n', { path: '/' }); res.json({ to: `${back}#acct=${code}&state=${encodeURIComponent(String(state ?? '').slice(0, 60))}` });
  });
  app.post('/api/session', calm(60), async (req, res) => { const c = await one('delete from codes where hash = $1 and expires > now() returning user_id', [sha(req.body?.code)]); if (!c) return res.status(401).json({ error: 'code' }); const t = key(32); await q("insert into sessions values ($1, $2, now() + interval '180 days')", [sha(t), c.user_id]); res.json({ token: t, user: safe(await one('select name, named from users where id = $1', [c.user_id])) }); });
  app.get('/api/me', must, async (req, res) => res.json({ user: safe(req.user), best: await q('select game, ch, mode, ms, size, at from scores where user_id = $1 order by game, ch, mode', [req.user.id]) }));
  app.post('/api/name', calm(30), must, async (req, res) => { const n = cleanName(req.body?.name); if (!n) return res.status(400).json({ error: 'name' }); if (RUDE.test(n)) return res.status(400).json({ error: 'rude' }); if (await one('select 1 from users where lower(name) = lower($1) and id <> $2', [n, req.user.id])) return res.status(409).json({ error: 'taken' }); try { await q('update users set name = $1, named = true where id = $2', [n, req.user.id]); } catch (e) { if (e.code === '23505') return res.status(409).json({ error: 'taken' }); throw e; } res.json({ user: { name: n, named: true } }); });
  app.post('/api/logout', must, async (req, res) => { await q('delete from sessions where hash = $1', [sha(req.headers.authorization.slice(7))]); res.json({ ok: true }); });
  app.delete('/api/me', calm(10), must, async (req, res) => { await q('delete from users where id = $1', [req.user.id]); res.json({ ok: true }); }); // times, sessions and all

  // ---- times ----
  /** Walking alone, the rules run in the player's own browser. The clock here has to agree that the night really lasted that long. */
  app.post('/api/run/start', calm(60), async (req, res) => { const p = pick(req.body?.game, req.body?.ch), at = Math.round(Number(req.body?.at) || 0); if (!p || at < 0 || at > 120000) return res.status(400).json({ error: 'bad' }); const id = key(12), claim = key(); await q('insert into runs (id, game, ch, mode, late, claim) values ($1, $2, $3, $4, $5, $6)', [id, req.body.game, p.ch, 'solo', at, sha(claim)]); res.json({ run: id, claim }); });
  app.post('/api/run/finish', calm(60), async (req, res) => {
    const ms = Math.round(Number(req.body?.ms)), r = await one('select *, extract(epoch from now() - started) * 1000 as gone from runs where id = $1 and claim = $2 and mode = $3', [String(req.body?.run), sha(req.body?.claim), 'solo']); if (!r || r.done) return res.status(400).json({ error: 'bad' });
    if (!(ms >= games[r.game].least * 1000 && ms < 6 * 3600000) || Number(r.gone) + r.late + 3000 < ms) return res.status(400).json({ error: 'time' }); await q('update runs set ms = $1, done = now() where id = $2', [ms, r.id]); res.json({ ms, place: await place(r.game, r.ch, r.mode, ms) });
  });
  /** Together, the game's own server kept the time, so it is asked directly. */
  app.post('/api/run/team', calm(60), async (req, res) => {
    const { game, run, claim } = req.body || {}, p = pick(game, 1); if (!p || !/^[\w-]{8,40}$/.test(run) || !/^[\w-]{16,60}$/.test(claim)) return res.status(400).json({ error: 'bad' }); let a; try { a = await ask(`${p.g.url}/api/run/${run}`); } catch (e) { log.warn('no answer from', game, e.message); return res.status(502).json({ error: 'game' }); }
    const h = sha(claim), c = pick(game, a?.ch), ms = Math.round(Number(a?.ms)); if (!c || !Array.isArray(a.claims) || !a.claims.includes(h) || !(ms >= p.g.least * 1000)) return res.status(400).json({ error: ms < p.g.least * 1000 ? 'time' : 'bad' });
    const size = Math.min(4, Math.max(1, Number(a.size) || 1)), mode = size > 1 ? 'team' : 'solo', id = h.slice(0, 32); await q('insert into runs (id, game, ch, mode, size, ms, done, claim) values ($1, $2, $3, $4, $5, $6, now(), $7) on conflict do nothing', [id, game, c.ch, mode, size, ms, h]); res.json({ run: id, ms, mode, place: await place(game, c.ch, mode, ms) });
  });
  const place = async (game, ch, mode, ms) => Number((await one('select count(*) as n from scores where game = $1 and ch = $2 and mode = $3 and ms < $4', [game, ch, mode, ms])).n) + 1;
  /** Put a finished night under a name. Only the best one stays on the board. */
  app.post('/api/claim', calm(60), must, async (req, res) => {
    const r = await one('update runs set user_id = $1 where id = $2 and claim = $3 and done is not null and (user_id is null or user_id = $1) returning game, ch, mode, size, ms, done', [req.user.id, String(req.body?.run), sha(req.body?.claim)]); if (!r) return res.status(400).json({ error: 'bad' });
    const old = await one('select ms from scores where user_id = $1 and game = $2 and ch = $3 and mode = $4', [req.user.id, r.game, r.ch, r.mode]); await q('insert into scores (user_id, game, ch, mode, ms, size, at) values ($1, $2, $3, $4, $5, $6, $7) on conflict (user_id, game, ch, mode) do update set ms = excluded.ms, size = excluded.size, at = excluded.at where excluded.ms < scores.ms', [req.user.id, r.game, r.ch, r.mode, r.ms, r.size, r.done]);
    const best = Math.min(r.ms, old?.ms ?? Infinity); res.json({ game: r.game, ch: r.ch, mode: r.mode, ms: r.ms, best, record: !old || r.ms < old.ms, place: await place(r.game, r.ch, r.mode, best) });
  });
  app.get('/api/board', async (req, res) => {
    const p = pick(req.query.game, req.query.ch), mode = req.query.mode === 'team' ? 'team' : 'solo'; if (!p) return res.status(400).json({ error: 'bad' }); const a = [req.query.game, p.ch, mode], u = await who(req), rows = await q('select u.id, u.name, s.ms, s.size, s.at, rank() over (order by s.ms) as place from scores s join users u on u.id = s.user_id where s.game = $1 and s.ch = $2 and s.mode = $3 order by s.ms, s.at limit 50', a), n = await one('select count(*) as n from scores where game = $1 and ch = $2 and mode = $3', a), mine = u && await one('select ms, size, at from scores where game = $1 and ch = $2 and mode = $3 and user_id = $4', [...a, u.id]);
    res.json({ rows: rows.map(r => ({ place: Number(r.place), name: r.name, ms: r.ms, size: r.size, at: r.at, me: !!u && r.id === u.id })), total: Number(n.n), mine: mine ? { ...mine, place: await place(...a, mine.ms) } : null });
  });
  const tidy = () => Promise.all([q("delete from runs where user_id is null and started < now() - interval '7 days'"), q('delete from sessions where expires < now()'), q('delete from codes where expires < now()')]).catch(e => log.warn('tidy', e.message)); setInterval(tidy, 3600000).unref();

  app.use(express.static(path.join(here, '../public'), { extensions: ['html'], maxAge: '5m' }));
  app.use((_, res) => res.status(404).type('text').send('Nothing here. ここには何もありません。'));
  app.use((e, req, res, next) => { if (res.headersSent) return next(e); if (e.status === 400 || e.status === 413) return res.status(e.status).json({ error: 'bad' }); log.error(req.method, req.path, e); res.status(500).json({ error: 'server' }); });
  return app;
}

const login = (id, nonce) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><title>Sign in · ログイン</title><link rel="stylesheet" href="/style.css"></head>
<body class="in" data-id="${id || ''}" data-nonce="${nonce}"><main class="card"><h1 data-t="title"></h1><p data-t="why"></p><div id="g"></div><p id="msg" role="status"></p><p class="small"><span data-t="keep"></span> <a href="/privacy" data-t="privacy"></a></p><p><a id="back" data-t="back" href="/"></a></p><button id="lang" class="quiet"></button></main><script type="module" src="/login.js"></script></body></html>`;
