// Cache only the public app shell. Never persist API responses or session data here.
const assets = __ASSETS__;
const version = 'purnakas-shell-' + assets.join(',');
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(version).then((cache) => cache.addAll(['/index.html', '/favicon.png', ...assets]))
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('purnakas-shell-') && key !== version) await caches.delete(key);
      }
      await self.clients.claim();
    })()
  );
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== 'GET') return;
  if (request.mode === 'navigate' && /^\/pos(?:\/|$)/.test(url.pathname)) {
    event.respondWith(
      fetch(request).catch(async () => (await caches.open(version)).match('/index.html'))
    );
  } else if (url.pathname === '/favicon.png' || assets.includes(url.pathname)) {
    event.respondWith(
      caches
        .open(version)
        .then((cache) => cache.match(url.pathname, { ignoreVary: true }))
        .then((hit) => hit || fetch(request))
    );
  }
});
