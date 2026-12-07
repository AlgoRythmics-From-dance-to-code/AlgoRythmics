const CACHE_NAME = 'algorythmics-static-v1';

const PRECACHE_URLS = [
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/og-image.png',
];

const STATIC_PATH_PREFIXES = ['/_next/static/', '/icons/', '/assets/', '/flags/'];

function isStaticAsset(pathname) {
  if (pathname === '/manifest.json' || pathname === '/og-image.png') {
    return true;
  }
  return STATIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function buildOfflineResponse() {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Offline | AlgoRythmics</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #0a0a0a;
      color: #f8fafc;
      padding: 24px;
      text-align: center;
    }
    main {
      max-width: 420px;
      background: #111827;
      border: 1px solid #1f2937;
      border-radius: 16px;
      padding: 28px 24px;
    }
    h1 {
      margin: 0 0 10px;
      font-size: 1.25rem;
      color: #2dd4bf;
    }
    p {
      margin: 0 0 20px;
      font-size: 0.95rem;
      line-height: 1.5;
      color: #cbd5e1;
    }
    button {
      background: #269984;
      color: #ffffff;
      border: none;
      border-radius: 10px;
      padding: 10px 18px;
      font-size: 0.95rem;
      font-weight: 600;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <main>
    <h1>AlgoRythmics</h1>
    <p>You appear to be offline. / Nincs internetkapcsolat. / Ești offline.</p>
    <button type="button" onclick="window.location.reload()">Retry / Újra / Reîncearcă</button>
  </main>
</body>
</html>`;

  return new Response(html, {
    status: 503,
    statusText: 'Service Unavailable',
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          const response = await fetch(url, { cache: 'reload' });
          if (response.ok && response.type === 'basic') {
            await cache.put(url, response);
          }
        }),
      );
    }),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept or cache API routes, Payload admin, or webpack HMR
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/_next/webpack-hmr')
  ) {
    return;
  }

  // Static assets: stale-while-revalidate without caching opaque or error responses
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }

        const networkResponse = await networkPromise;
        if (networkResponse) {
          return networkResponse;
        }

        return new Response('', { status: 504, statusText: 'Gateway Timeout' });
      }),
    );
    return;
  }

  // Document navigations: network-only (avoids stale/PII HTML caching) with offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => buildOfflineResponse()));
  }
});
