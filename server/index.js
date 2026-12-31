import pg from 'pg';
import { OAuth2Client } from 'google-auth-library';
import { createApp, SCHEMA } from './app.js';
const { DATABASE_URL, PORT = 3000 } = process.env, clientId = process.env.GOOGLE_CLIENT_ID?.trim() || null; if (!DATABASE_URL) { console.error('DATABASE_URL is missing.'); process.exit(1); }
pg.types.setTypeParser(20, Number); const db = new pg.Pool({ connectionString: DATABASE_URL, max: 5, idleTimeoutMillis: 30000, connectionTimeoutMillis: 10000 }); db.on('error', e => console.warn('database', e.message));
for (let i = 0; ; i++) try { await db.query(SCHEMA); break; } catch (e) { if (i > 8) throw e; console.warn('waiting for the database:', e.message); await new Promise(r => setTimeout(r, 2000)); }
const google = new OAuth2Client(), verify = async t => (await google.verifyIdToken({ idToken: t, audience: clientId })).getPayload();
const ask = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(9000), redirect: 'error' }); if (!r.ok) throw Error('status ' + r.status); return r.json(); };
const s = createApp({ db, verify, clientId, ask }).listen(PORT, '0.0.0.0', () => console.log('The board is up on', PORT, clientId ? '' : '(no Google client ID yet, so nobody can sign in)'));
for (const k of ['SIGTERM', 'SIGINT']) process.on(k, () => { s.close(() => db.end().finally(() => process.exit(0))); setTimeout(() => process.exit(0), 3000).unref(); });
