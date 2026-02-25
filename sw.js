const CACHE_NAME = "receipt-app-v1";

const urlsToCache = [
  "./",
  "./index.html",
  "./style.css",
  "./receipt-service.js",
  "./receipt-app.js",
  "./index.js",
  "./favicon.png",
  "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/uuid/8.3.2/uuid.min.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(urlsToCache)),
  );
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches
      .match(event.request)
      .then((response) => response || fetch(event.request)),
  );
});
