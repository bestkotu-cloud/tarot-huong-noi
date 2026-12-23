const CACHE = "tarot-huong-noi-final-20261223";
const STATIC = ["./", "./index.html", "./styles.css", "./app.js", "./config.js", "./manifest.json", "./logo.png", "./qr-thanh-toan.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(STATIC)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  const isImage = /\.(png|jpg|jpeg|webp|svg)$/i.test(url.pathname);
  if (isImage) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    })));
    return;
  }
  // HTML/JS/CSS: network-first để không kẹt bản cũ; mạng chậm quá 4 giây
  // hoặc mất mạng thì dùng bản cache gần nhất thay vì treo trang.
  const network = fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  });
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("slow")), 4000));
  e.respondWith(Promise.race([network, timeout]).catch(() =>
    caches.match(e.request).then(hit => hit || network).catch(() => caches.match("./index.html"))));
});
