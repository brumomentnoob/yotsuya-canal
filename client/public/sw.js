// An offline copy of the game, so somebody who has played before gets the menu at once even while the server is still waking up.
const STORE = 'game', PATIENCE = 2500;
const ours = r => r && r.ok && r.headers.get('X-Game') === '1';
/** Fetch what the newest page needs, and drop what no page needs any more. */
async function refresh() {
  const c = await caches.open(STORE), r = await fetch('/files.json', { cache: 'no-cache' }); if (!r.ok) return; const want = await r.json(), have = (await c.keys()).map(k => new URL(k.url).pathname);
  for (const u of want) if (!have.includes(u)) { const a = await fetch(u); if (a.ok) await c.put(u, a); }
  for (const u of have) if (u.startsWith('/assets/') && !want.includes(u)) await c.delete(u);
}
const keep = async r => { const c = await caches.open(STORE); await c.put('/', r); await refresh(); };
addEventListener('install', e => { skipWaiting(); e.waitUntil(fetch('/', { cache: 'no-cache' }).then(r => ours(r) && keep(r)).catch(() => {})); });
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/assets/')) return e.respondWith(caches.match(u.pathname).then(r => r || fetch(e.request)));
  if (e.request.mode !== 'navigate' || u.pathname !== '/') return;
  const live = fetch(e.request).then(r => { if (ours(r)) { const copy = r.clone(); e.waitUntil(keep(copy).catch(() => {})); } return r; });
  e.waitUntil(live.catch(() => {}));
  e.respondWith((async () => { const old = await caches.match('/'); if (!old) return live; return Promise.race([live.then(r => ours(r) ? r : old).catch(() => old), new Promise(r => setTimeout(r, PATIENCE, old))]); })());
});
