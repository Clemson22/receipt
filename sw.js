const CACHE_NAME = "receipt-app-v34"; // збільшуйте версію при змінах

const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./config.js",
  "./js/main.js",
  "./js/app.js",
  "./js/store.js",
  "./js/model.js",
  "./js/utils.js",
  "./js/ui.js",
  "./js/catalog-picker.js",
  "./js/views/auth.js",
  "./js/views/calculator.js",
  "./js/views/templates.js",
  "./js/views/template-builder.js",
  "./js/views/history.js",
  "./js/views/catalog.js",
  "./favicon.png",
  "./icon-192.png",
  "./icon-512.png",
  "./manifest.json",
];

const CDN_ASSETS = [
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/dist/umd/supabase.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js",
];

const CACHEABLE_CDN_HOSTS = new Set([
  "cdn.jsdelivr.net",
  "cdnjs.cloudflare.com",
]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // Оболочка приложения обязательна; CDN-библиотеки кэшируем best-effort,
      // чтобы установка SW не падала, если CDN временно недоступен/заблокирован.
      await cache.addAll(APP_SHELL);
      await Promise.allSettled(CDN_ASSETS.map((url) => cache.add(url)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

async function cacheIfPossible(request, response, url) {
  try {
    if (!response || response.status !== 200) return;
    const cacheable =
      response.type === "basic" ||
      (response.type === "cors" && CACHEABLE_CDN_HOSTS.has(url.hostname));
    if (!cacheable) return;
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  } catch (error) {
    /* кэширование не должно ломать загрузку */
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Не перехоплюємо chrome-extension://, moz-extension://, data: и т.п.
  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  // Запити до Supabase (auth, REST, storage) завжди йдуть у мережу
  if (url.hostname.endsWith(".supabase.co")) return;

  event.respondWith(
    (async () => {
      const cachedResponse = await caches.match(request);
      const networkPromise = fetch(request).then(async (response) => {
        await cacheIfPossible(request, response, url);
        return response;
      });

      if (cachedResponse) {
        // Отдаём из кэша сразу, сеть обновляет кэш в фоне
        event.waitUntil(networkPromise.catch(() => {}));
        return cachedResponse;
      }

      try {
        const response = await networkPromise;
        return response || Response.error();
      } catch (error) {
        if (request.mode === "navigate") {
          const fallback = await caches.match("./index.html");
          if (fallback) return fallback;
        }
        return Response.error();
      }
    })(),
  );
});
