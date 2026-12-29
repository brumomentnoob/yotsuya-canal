// The built page: already compressed, and kept by browsers for as long as its name stays the same.
import path from 'node:path';
import { existsSync, readdirSync, statSync } from 'node:fs';
import express from 'express';

export function pages(dist) {
  const r = express.Router(), ready = new Set(existsSync(dist) ? readdirSync(dist, { recursive: true }).map(f => '/' + String(f).replaceAll('\\', '/')).filter(f => statSync(path.join(dist, f)).isFile()) : []);
  r.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const f = req.path === '/' ? '/index.html' : req.path; if (!ready.has(f) || /\.(br|gz)$/.test(f)) return next();
    res.set('Cache-Control', f.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'); if (f === '/index.html') res.set('X-Game', '1'); // so the offline copy can tell this page from a host's "please wait" page
    const enc = ['br', 'gz'].find(e => ready.has(`${f}.${e}`) && new RegExp(e === 'gz' ? 'gzip' : '\\bbr\\b').test(req.headers['accept-encoding'] || '')); if (!enc) return res.sendFile(path.join(dist, f), { cacheControl: false });
    res.type(path.extname(f)); res.set({ 'Content-Encoding': enc === 'gz' ? 'gzip' : 'br', Vary: 'Accept-Encoding' }); res.sendFile(path.join(dist, `${f}.${enc}`), { cacheControl: false });
  });
  return r;
}
