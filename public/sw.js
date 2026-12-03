// Offline support for Home Project Planner.
// This app shares the jacobmgoodnight.github.io origin with other apps, so it only ever
// touches its own caches and only handles requests inside its own registration scope.
const OWN_PREFIX = 'hpp-home-project-planner-';
const CACHE = OWN_PREFIX + 'v12';
// Cache names used by early versions of this app (never another app's).
const LEGACY_OWNED = new Set(Array.from({ length: 10 }, (_, i) => 'home-project-planner-v' + (i + 1)));
const SCOPE = new URL(self.registration.scope);

const inScope = (url) => url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname);
const appUrl = (path) => new URL(path, SCOPE).toString();

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const shellUrl = appUrl('./');
      const response = await fetch(shellUrl, { cache: 'reload' });
      if (!response.ok) throw new Error('App shell unavailable');
      const html = await response.text();
      await cache.put(shellUrl, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
      const assets = new Set(['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'].map(appUrl));
      for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
        const url = new URL(match[1], shellUrl);
        if (inScope(url)) assets.add(url.toString());
      }
      await Promise.allSettled([...assets].map((asset) => cache.add(asset)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name !== CACHE && (name.startsWith(OWN_PREFIX) || LEGACY_OWNED.has(name)))
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!inScope(url)) return;

  if (request.mode === 'navigate') {
    // Network first so updates arrive promptly; the cached shell keeps the app working offline.
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const response = await fetch(request);
          const isHtml = (response.headers.get('content-type') || '').includes('text/html');
          if (response.ok && isHtml) await cache.put(appUrl('./'), response.clone());
          return response;
        } catch {
          return (await cache.match(appUrl('./'))) || Response.error();
        }
      })(),
    );
    return;
  }

  const relative = url.pathname.slice(SCOPE.pathname.length);
  const isAppFile =
    relative.startsWith('assets/') || /^(manifest\.webmanifest|icon\.svg|icon-[\w-]+\.png|apple-touch-icon\.png)$/.test(relative);
  if (!isAppFile) return;

  // Build files have content hashes in their names, so a cached copy is always correct.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })(),
  );
});
