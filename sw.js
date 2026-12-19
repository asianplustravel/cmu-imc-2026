// Change the revision with each release. Each install is an atomic snapshot.
const prefix = 'cmu-imc-2026-guide:';
const version = prefix + 'offline-8';
const root = self.registration.scope;
const page = new URL('index.html', root).href;
const files = [
  'index.html',
  'guide.css?v=offline-8',
  'assets/apt-logo-offwhite.svg',
  'assets/coach-example.png',
  'assets/coach-sign-1.jpg',
  'assets/coach-sign-2.jpg',
  'assets/coach-sign-3.jpg',
  'assets/coach-sign-4.jpg',
  'assets/coach-sign-5.jpg',
  'assets/cover-hugchang.jpg',
  'assets/cover-on-tai.jpg',
  'assets/facebook.svg',
  'assets/forest-hero-mo-hom.jpg',
  'assets/hugchang-elephant-mo-hom.webp',
  'assets/imc-icon.png',
  'assets/imc-logo.png',
  'assets/maps/activity-map-01-hd.webp',
  'assets/maps/activity-map-02-hd.webp',
  'assets/maps/travel-map-01.svg',
  'assets/maps/travel-map-02.svg',
  'assets/maps/travel-map-overview.svg',
  'assets/on-tai-color-tie-dye-and-rice.jpg',
  'assets/route-02-reel-preview.jpg',
  'assets/station-01-1.jpg',
  'assets/station-01-2.jpg',
  'assets/station-01-3.jpg',
  'assets/station-01-4.jpg',
  'assets/station-01-5.jpg',
  'assets/station-01-6.jpg',
  'assets/station-02-1.jpg',
  'assets/station-02-2.jpg',
  'assets/team-01.png',
  'assets/team-02.png',
  'assets/whatsapp.svg',
  'assets/youtube.svg',
].map(path => new URL(path, root).href);

async function saveGuide() {
  const cache = await caches.open(version);
  const saved = new Set((await cache.keys()).map(request => request.url));
  const missing = files.filter(url => !saved.has(url));
  if (missing.length) {
    await cache.addAll(missing.map(url => new Request(url, {cache: 'no-cache'})));
  }
}

self.addEventListener('install', event => {
  event.waitUntil(saveGuide().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== version)
      .map(key => caches.delete(key)));
  })());
});

self.addEventListener('message', event => {
  if (event.data !== 'check-guide' || !event.ports[0]) return;
  event.waitUntil(saveGuide().then(
    () => event.ports[0].postMessage(true),
    () => event.ports[0].postMessage(false)
  ));
});

async function openGuide(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch(request, {cache: 'no-cache', signal: controller.signal});
    if (response.ok && !response.redirected && response.headers.get('content-type')?.includes('text/html')) {
      return response;
    }
  } catch {
    // The network may be unavailable even if the device reports a connection.
  } finally {
    clearTimeout(timer);
  }
  const saved = await caches.match(page, {cacheName: version});
  if (!saved) return new Response('Reconnect to download the tour guide.', {status: 503});
  const html = (await saved.text()).replace('<html lang="en">', '<html lang="en" data-saved>');
  return new Response(html, {headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}});
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(root)) return;
  const url = new URL(request.url);
  url.hash = '';
  if (request.mode === 'navigate') {
    url.search = '';
    if (url.href === root || url.href === page) event.respondWith(openGuide(request));
  } else if (files.includes(url.href)) {
    event.respondWith(caches.match(url.href, {cacheName: version})
      .then(saved => saved || fetch(request)));
  }
});
