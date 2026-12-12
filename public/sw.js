/**
 * Service Worker for oCMD Platform
 *
 * Strategy:
 * - Network-only pass-through for /_next/, /api/, /ws, and document navigations
 *   so Next.js chunks and live auth/API responses are never stale.
 * - Minimal static icon/manifest cache for PWA installability + Push Notifications.
 */

const CACHE_NAME = "ocmdpt-v2";
const STATIC_CACHE = "ocmdpt-static-v2";

const STATIC_ASSETS = ["/logo-ocmdpt.svg", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((name) => name !== STATIC_CACHE && name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET" || !url.protocol.startsWith("http")) {
    return;
  }

  // Never intercept or cache Next.js chunks, API responses, WebSocket, or page navigations
  if (
    url.pathname.startsWith("/_next/") ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/ws") ||
    request.mode === "navigate"
  ) {
    return;
  }

  if (/\.(png|jpg|jpeg|gif|svg|ico|webp)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
          }
          return res;
        });
      }),
    );
  }
});

// Push notification support
self.addEventListener("push", (event) => {
  let data = {};

  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { body: event.data.text() };
    }
  }

  const options = {
    body: data.body || "คุณมีการแจ้งเตือนใหม่จาก oCMD Platform",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    vibrate: [100, 50, 100],
    data: {
      url: data.url || "/dashboard",
      timestamp: Date.now(),
    },
    actions: [
      { action: "view", title: "ดูรายละเอียด", icon: "/icon-192.png" },
      { action: "dismiss", title: "ปิด" },
    ],
    tag: data.tag || "ocmd-notification",
    requireInteraction: false,
  };

  event.waitUntil(
    self.registration.showNotification(data.title || "oCMD Platform", options),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "view" || !event.action) {
    event.waitUntil(clients.openWindow(event.notification.data?.url || "/dashboard"));
  }
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
