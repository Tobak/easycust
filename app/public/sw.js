// Opens the app without a connection. The records themselves are Firestore's to keep.
const VERSION = '__VERSION__';
const FILES = ['__FILES__'];
const CACHE = `easycust-${VERSION}`;
const pageOf = path => (path === '/' ? '/index.html' : `${path.replace(/\/$/, '')}.html`);

self.addEventListener('install', e => {
  // Pages are asked for by their clean address, the one the host answers without a redirect.
  const clean = f => (f === '/index.html' ? '/' : f.replace(/\.html$/, ''));
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(async f => {
    const r = await fetch(clean(f), { cache: f.startsWith('/_next/static/') ? 'default' : 'no-cache' });
    if (r.ok) await c.put(f, r);
  }))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // The version before stays: a tab still open on it may yet ask for its files.
  e.waitUntil(caches.keys().then(async keys => {
    const old = keys.filter(k => k.startsWith('easycust-') && k !== CACHE);
    await Promise.all(old.slice(0, -1).map(k => caches.delete(k)));
    await self.clients.claim();
  }));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/__/')) return;
  if (url.pathname.startsWith('/_next/static/')) { // named by content: never changes
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit ?? fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    })));
    return;
  }
  const key = e.request.mode === 'navigate' ? pageOf(url.pathname) : url.pathname;
  e.respondWith(fetch(e.request).catch(async () => (await caches.match(key, { ignoreSearch: true })) ?? Response.error()));
});
