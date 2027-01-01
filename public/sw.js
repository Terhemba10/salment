// Lets the installed app open without internet. It keeps only the app's own pages and files,
// never anything from /api or the database, so no one's records are held here.
const CACHE = "salment-v1";
const PAGES = ["/", "/search", "/today", "/tasks", "/deals", "/customers", "/contacts", "/products", "/invoices", "/invoice", "/expenses", "/reports", "/account", "/quote", "/agent", "/draft"];

async function fill() {
  const cache = await caches.open(CACHE);
  const files = new Set(["/logo.svg", "/icon-192.png", "/manifest.webmanifest"]);
  for (const page of PAGES) {
    const response = await fetch(page, { cache: "reload" });
    if (!response.ok) continue;
    await cache.put(page, response.clone());
    for (const match of (await response.text()).matchAll(/\/_next\/static\/[^"'\\\s)<>]+/g)) files.add(match[0]);
  }
  await Promise.all([...files].map((file) => cache.add(file).catch(() => {})));
}

self.addEventListener("install", (event) => event.waitUntil(fill().then(() => self.skipWaiting())));

self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  ),
);

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  const keep = async (key, response) => {
    if (response.ok) await (await caches.open(CACHE)).put(key, response.clone());
    return response;
  };
  if (request.mode === "navigate") {
    // The newest page when online; the kept one when not.
    event.respondWith(
      fetch(request)
        .then((response) => keep(url.pathname, response))
        .catch(async () => (await caches.match(url.pathname)) || (await caches.match("/")) || Response.error()),
    );
  } else if (url.pathname.startsWith("/_next/static/")) {
    // These file names change whenever their contents do.
    event.respondWith(caches.match(request).then((kept) => kept || fetch(request).then((response) => keep(request, response))));
  } else if (/\.(png|svg|ico|webmanifest)$/.test(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then((response) => keep(request, response))
        .catch(async () => (await caches.match(url.pathname)) || Response.error()),
    );
  }
});
