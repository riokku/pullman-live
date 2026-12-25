// Pullman Live's offline helper. It keeps a copy of the app and its map data,
// so the map opens without a connection (buses then follow the timetable).
// Live bus data (/api/) is never stored: it always comes fresh from the network.
const CACHE = 'pullman-live-v1';

// For a few seconds after an update, a file can be missing on some servers, and the site answers with its
// web page instead. Storing that in the file's place would break the site on every later visit.
const isWebPage = (response) => (response.headers.get('content-type') || '').includes('text/html');

// Models carry their version after a question mark (see src/modelVersions.ts), so that's part of what they're stored under.
const keyOf = (url) => (url.pathname.startsWith('/models/') ? url.pathname + url.search : url.pathname);
const isVersioned = (url) => url.pathname.startsWith('/assets/') || (url.pathname.startsWith('/models/') && url.searchParams.has('v'));

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

// On a first visit the page loads before this helper is running, so it sends
// the list of files it used, and copies are stored for next time.
self.addEventListener('message', (event) => {
  const urls = event.data && event.data.store;
  if (!Array.isArray(urls)) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const href of urls) {
      const url = new URL(href, self.location.origin);
      if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) continue;
      const key = url.pathname === '/' || url.pathname === '/index.html' ? '/' : keyOf(url);
      const stored = await cache.match(key, { ignoreVary: true });
      if (stored && (key === '/' || !isWebPage(stored))) continue;
      try {
        const response = await fetch(key);
        if (response.ok && (key === '/' || !isWebPage(response))) await cache.put(key, response);
      } catch {
        // Offline already, or the file moved: it will be stored on a later visit.
      }
    }
    if (event.data.finished) await clearOldVersions(cache, urls);
  })());
});

// Forgets code and models from older versions of the site. Only once the town has finished loading, and only when the site
// itself says which files its newest version has: without a connection there's no answer, and everything stays.
async function clearOldVersions(cache, urls) {
  let newest;
  try {
    const response = await fetch('/build-files.json', { cache: 'no-store' });
    if (!response.ok || isWebPage(response)) return;
    newest = new Set(await response.json());
  } catch {
    return;
  }
  // This visit must be running the newest version, with all its code stored. If the site was updated
  // since the page opened, the older files are still the ones in use.
  for (const href of urls) {
    const path = new URL(href, self.location.origin).pathname;
    if (!path.startsWith('/assets/')) continue;
    const stored = await cache.match(path, { ignoreVary: true });
    if (!newest.has(path) || !stored || isWebPage(stored)) return;
  }
  const listsModels = [...newest].some((path) => path.startsWith('/models/'));
  for (const request of await cache.keys()) {
    const url = new URL(request.url);
    // (A list from before models had versions says nothing about them.)
    const known = url.pathname.startsWith('/assets/') || (url.pathname.startsWith('/models/') && listsModels);
    if (known && !newest.has(keyOf(url))) await cache.delete(request);
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  // Built code and models have their version in the address, so a stored copy is always right.
  if (isVersioned(url)) {
    event.respondWith(storedFirst(request));
  } else {
    // The page itself, the map data and the app icons: fresh when online, the stored copy when not.
    event.respondWith(networkFirst(request));
  }
});

async function storedFirst(request) {
  const cache = await caches.open(CACHE);
  const stored = await cache.match(request, { ignoreVary: true });
  if (stored && !isWebPage(stored)) return stored;
  const response = await fetch(request);
  if (response.ok && !isWebPage(response)) cache.put(request, response.clone());
  return response;
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && (request.mode === 'navigate' || !isWebPage(response))) cache.put(request.mode === 'navigate' ? '/' : request, response.clone());
    return response;
  } catch (error) {
    const stored = await cache.match(request.mode === 'navigate' ? '/' : request, { ignoreSearch: request.mode === 'navigate', ignoreVary: true });
    if (stored) return stored;
    throw error;
  }
}

// Tapping a bus alert notification brings the map back to the front.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) =>
    windows.length ? windows[0].focus() : self.clients.openWindow('/')));
});
