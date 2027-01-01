// Lets the installed app open without internet. It keeps only the app's own pages and files,
// never anything from /api or the database, so no one's records are held here.
const CACHE = "salment-v1";
const PAGES = ["/", "/search", "/today", "/tasks", "/deals", "/customers", "/contacts", "/products", "/invoices", "/invoice", "/expenses", "/reports", "/account", "/quote", "/agent", "/draft"];

const inPage = (html) => [...html.matchAll(/\/_next\/static\/[^"'\\\s)<>]+/g)].map((match) => match[0]);

// Saves files, and every script that a saved script can load later, such as the Excel code,
// so that it works offline even if it was never used.
async function save(cache, files) {
  const seen = new Set(files);
  let next = [...seen];
  while (next.length) {
    const found = await Promise.all(
      next.map(async (file) => {
        try {
          let response = await cache.match(file);
          if (!response) {
            response = await fetch(file);
            if (!response.ok) return [];
            await cache.put(file, response.clone());
          }
          if (!file.endsWith(".js")) return [];
          return [...(await response.text()).matchAll(/static\/[\w~./-]+\.(?:js|css)/g)].map((match) => `/_next/${match[0]}`);
        } catch {
          return []; // one missing file must not stop the rest
        }
      }),
    );
    next = found.flat().filter((file) => !seen.has(file) && seen.add(file));
  }
}

async function fill() {
  const cache = await caches.open(CACHE);
  const files = ["/logo.svg", "/icon-192.png", "/manifest.webmanifest"];
  for (const page of PAGES) {
    const response = await fetch(page, { cache: "reload" });
    if (!response.ok) continue;
    await cache.put(page, response.clone());
    files.push(...inPage(await response.text()));
  }
  await save(cache, files);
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
        .then(async (response) => {
          // A page that has changed means the app was updated: save the whole new version.
          const before = response.ok && (await caches.match(url.pathname));
          if (before) {
            const copy = response.clone();
            event.waitUntil(Promise.all([before.text(), copy.text()]).then(([old, now]) => old !== now && fill()));
          }
          return keep(url.pathname, response);
        })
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
