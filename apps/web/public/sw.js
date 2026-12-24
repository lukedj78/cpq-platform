// Board Z6: keeps the offline page, in every language, for a page asked for without a connection. Nothing else is
// kept: the app's data and pages always come from the network.
const CACHE = "offline-1";
const LOCALES = ["it", "en"];

async function keep() {
  const cache = await caches.open(CACHE);
  for (const locale of LOCALES) {
    const answer = await fetch(`/${locale}/offline`, { cache: "reload" });
    if (!answer.ok) throw new Error(`offline page: ${answer.status}`);
    // Without its scripts: shown at another page's address, they would try to load that page.
    const html = (await answer.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
    const styles = [...html.matchAll(/href="(\/_next\/[^"]+\.css[^"]*)"/g)].map((m) => m[1].replaceAll("&amp;", "&"));
    await cache.addAll([...new Set(styles)]);
    await cache.put(
      `/${locale}/offline`,
      new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }),
    );
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(keep().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    const locale = LOCALES.find((l) => url.pathname.startsWith(`/${l}/`)) ?? LOCALES[0];
    event.respondWith(fetch(request).catch(async () => (await caches.match(`/${locale}/offline`)) ?? Response.error()));
  } else if (request.destination === "style") {
    // Only the offline page's own styles are in the cache, and only a failed request looks there.
    event.respondWith(fetch(request).catch(async () => (await caches.match(request)) ?? Response.error()));
  }
});
