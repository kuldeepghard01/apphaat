/* AppHaat service worker: shows push alerts, and keeps the site files on the phone so the next visit opens fast */
const CACHE = "apphaat-files-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
  await self.clients.claim();
})()));

const put = async (req, res) => { if (res && res.ok) { const c = await caches.open(CACHE); await c.put(req, res.clone()); } return res; };
/* a file with a version number in its name never changes, so use the saved copy first */
async function cacheFirst(req, prune){
  const c = await caches.open(CACHE), hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    await c.put(req, res.clone());
    if (prune) { const u = new URL(req.url); for (const k of await c.keys()) { const ku = new URL(k.url); if (ku.pathname === u.pathname && ku.search !== u.search) await c.delete(k); } }
  }
  return res;
}
/* show the saved copy at once, and refresh it in the background */
async function staleWhileRevalidate(req){
  const c = await caches.open(CACHE), hit = await c.match(req);
  const net = fetch(req).then((r) => put(req, r)).catch(() => hit);
  return hit || net;
}
/* the page itself: always try for the newest, but after 3 seconds show the saved copy */
async function pageFirst(req){
  const c = await caches.open(CACHE), key = new Request(new URL("./", self.location).href);
  const net = fetch(req).then(async (r) => { if (r.ok) await c.put(key, r.clone()); return r; });
  const saved = new Promise((res) => setTimeout(async () => res(await c.match(key)), 3000));
  try { return await Promise.race([net, saved.then((s) => s || net)]); }
  catch (err) { return (await c.match(key)) || Response.error(); }
}
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url), same = url.origin === self.location.origin;
  if (url.hostname.endsWith("supabase.co")) return;   /* never keep database answers */
  if (req.mode === "navigate" && same && /\/(index\.html)?$/.test(url.pathname)) { e.respondWith(pageFirst(req)); return; }
  if (same && /\.(js|css)$/.test(url.pathname) && url.search.includes("v=")) { e.respondWith(cacheFirst(req, true)); return; }
  if (same && /\.(png|jpg|jpeg|svg|webp|ico)$/.test(url.pathname)) { e.respondWith(staleWhileRevalidate(req)); return; }
  if (url.hostname === "fonts.gstatic.com" || url.hostname === "cdn.jsdelivr.net") { e.respondWith(cacheFirst(req, false)); return; }
  if (url.hostname === "fonts.googleapis.com") { e.respondWith(staleWhileRevalidate(req)); return; }
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) {}
  e.waitUntil(self.registration.showNotification(d.title || "AppHaat", { body: d.body || "", icon: "icon-192.png", badge: "icon-192.png" }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ("focus" in c) return c.focus(); }
    return self.clients.openWindow("./");
  }));
});
