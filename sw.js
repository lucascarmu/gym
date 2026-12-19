// Guarda la app en el teléfono para que abra sin internet.
// Al publicar cambios, subí el número de versión para que se actualice.
const VERSION = 'gym-v11';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/logic.js', 'js/seed.js', 'js/store.js', 'js/ui.js', 'js/picker.js', 'js/chart.js', 'js/figures.js', 'js/dibujos.js',
  'js/nutrition.js', 'js/foods.js', 'js/alimentos.js', 'js/watch.js',
  'js/views/home.js', 'js/views/workout.js', 'js/views/progress.js', 'js/views/settings.js',
  'js/views/food.js', 'js/views/food-add.js',
  'js/views/meal.js', 'js/views/study.js', 'js/views/panel.js', 'js/views/watch.js',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Responde desde la copia guardada y, si hay internet, la actualiza para la próxima vez.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(event.request, { ignoreSearch: true });
      const fresh = fetch(event.request)
        .then((response) => { if (response.ok) cache.put(event.request, response.clone()); return response; })
        .catch(() => cached);
      return cached ?? fresh;
    }),
  );
});
