// Service Worker for Weather Dashboard
// Provides offline functionality and caching

const CACHE_NAME = "weather-dashboard-v1";
const urlsToCache = [
  "./",
  "./index.html",
  "./index.css",
  "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css",
  "https://fonts.googleapis.com/css2?family=Comfortaa:wght@300..700&display=swap",
  "https://cdn.jsdelivr.net/npm/@popperjs/core@2.11.8/dist/umd/popper.min.js",
  "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.min.js",
  "https://code.jquery.com/jquery-3.7.1.js",
];

// Install Service Worker
self.addEventListener("install", function (event) {
  console.log("Service Worker installing...");
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      console.log("Opened cache");
      return cache.addAll(urlsToCache);
    })
  );
});

// Activate Service Worker
self.addEventListener("activate", function (event) {
  console.log("Service Worker activating...");
  event.waitUntil(
    caches.keys().then(function (cacheNames) {
      return Promise.all(
        cacheNames.map(function (cacheName) {
          if (cacheName !== CACHE_NAME) {
            console.log("Deleting old cache:", cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

// Fetch events - Cache Strategy: Network First, fallback to Cache
self.addEventListener("fetch", function (event) {
  const requestUrl = new URL(event.request.url);

  // Handle API requests with cache fallback
  if (requestUrl.hostname === "api.openweathermap.org") {
    event.respondWith(
      fetch(event.request)
        .then(function (response) {
          // If we got a response, cache it
          if (response.status === 200) {
            const responseClone = response.clone();
            caches.open("weather-api-cache").then(function (cache) {
              cache.put(event.request, responseClone);
            });
          }
          return response;
        })
        .catch(function () {
          // Network failed, try cache
          return caches.match(event.request).then(function (response) {
            if (response) {
              // Add offline indicator to cached response
              console.log("Serving cached weather data (offline)");
              return response;
            }
            // No cache available, return offline message
            return new Response(
              JSON.stringify({
                error: "Offline",
                message: "No internet connection and no cached data available",
              }),
              {
                status: 503,
                headers: { "Content-Type": "application/json" },
              }
            );
          });
        })
    );
    return;
  }

  // Handle other requests with Cache First strategy
  event.respondWith(
    caches.match(event.request).then(function (response) {
      // Cache hit - return response
      if (response) {
        return response;
      }

      // Clone the request because it's a stream
      const fetchRequest = event.request.clone();

      return fetch(fetchRequest).then(function (response) {
        // Check if we received a valid response
        if (!response || response.status !== 200 || response.type !== "basic") {
          return response;
        }

        // Clone the response because it's a stream
        const responseToCache = response.clone();

        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(event.request, responseToCache);
        });

        return response;
      });
    })
  );
});

// Handle offline notifications
self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "CHECK_CONNECTIVITY") {
    event.ports[0].postMessage({
      online: navigator.onLine,
    });
  }
});
