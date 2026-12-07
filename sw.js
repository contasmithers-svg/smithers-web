/* Service worker de Smithers Restaurant.
   Objetivo: que la web sea "instalable" como app (requisito de Android/Chrome)
   y dar un uso offline básico. Estrategia: siempre intenta la RED primero
   (nunca sirve contenido viejo), y solo si no hay conexión usa la copia en caché. */
const CACHE = 'smithers-v1';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  // Dejar pasar peticiones a otros dominios (analítica, reservas DISH, Google...)
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req).then(function (fresh) {
      const copy = fresh.clone();
      caches.open(CACHE).then(function (cache) { cache.put(req, copy); }).catch(function () {});
      return fresh;
    }).catch(function () {
      return caches.match(req).then(function (cached) {
        if (cached) return cached;
        if (req.mode === 'navigate') {
          return caches.match('/').then(function (home) {
            return home || Response.error();
          });
        }
        return Response.error();
      });
    })
  );
});
