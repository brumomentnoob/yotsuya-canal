// An offline copy of the game, used only when there is no network at all. It once also stood in for a sleeping server, and people were left playing old versions.
const STORE = 'game';
let upgraded = false;
const ours = r => r && r.ok && r.headers.get('X-Game') === '1';
/** Fetch what the newest page needs, and drop what no page needs any more. */
async function refresh() {
  const c = await caches.open(STORE), r = await fetch('/files.json', { cache: 'no-cache' }); if (!r.ok) return; const want = await r.json(), have = (await c.keys()).map(k => new URL(k.url).pathname);
  for (const u of want) if (!have.includes(u)) { const a = await fetch(u); if (a.ok) await c.put(u, a); }
  for (const u of have) if (u.startsWith('/assets/') && !want.includes(u)) await c.delete(u);
}
const keep = async r => { const c = await caches.open(STORE); await c.put('/', r); await refresh(); };
addEventListener('install', e => { upgraded = !!registration.active; skipWaiting(); e.waitUntil(fetch('/', { cache: 'no-cache' }).then(r => ours(r) && keep(r)).catch(() => {})); });
addEventListener('activate', e => e.waitUntil((async () => {
  await clients.claim(); if (upgraded) for (const c of await clients.matchAll({ type: 'window' })) if (new URL(c.url).pathname === '/') c.navigate(c.url).catch(() => {}); // whoever the last worker handed an old page gets the new one. Not awaited: the page waits for this to finish
})()));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/assets/')) return e.respondWith(caches.match(u.pathname).then(r => r || fetch(e.request)));
  if (e.request.mode !== 'navigate' || u.pathname !== '/') return;
  // a sleeping server answers with its host's "loading" page, which reloads itself until the game is there
  e.respondWith(fetch(e.request).then(r => { if (ours(r)) { const copy = r.clone(); e.waitUntil(keep(copy).catch(() => {})); } return r; }).catch(async err => { const old = await caches.match('/'); if (old) return old; throw err; }));
});
