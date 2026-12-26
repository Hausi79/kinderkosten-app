const CACHE = "kinderkosten-shell-v4";
const SHELL = ["./", "./style-v3.css", "./data-v4.js", "./app-v4.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"]
  .map(path => new URL(path, self.registration.scope).pathname);
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL.map(url => new Request(url, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || !SHELL.includes(url.pathname) || url.search) return;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(event.request)).then(response => response || fetch(event.request)));
});
