const cachePrefix = "emerson-birthday-pwa-";
const cacheName = cachePrefix + "v1";
const scope = new URL(self.registration.scope);
const shell = new URL("index.html", scope).href;
const assets = new Set([
  "index.html", "game.js", "install.js", "manifest.webmanifest",
  "../wardrobe.js", "../observatory.jpg", "../interface-art.png", "../button-faces.png",
  "../creator-outfits.png", "../birthday-recording.mp3", "../icon-192.png", "../icon-512.png",
  "../unifraktur.ttf", "../cormorant.ttf", "../instrumentserif.ttf", "../gloock.ttf",
  "../bangers.ttf", "../blackhansans.ttf", "../blackopsone.ttf", "../oxanium.ttf",
  "../spacemono.ttf", "../lexend.ttf",
].map(asset => new URL(asset, scope).href));

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => {
    return cache.addAll([...assets].map(url => new Request(url, {cache:"reload"})));
  }));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const isShell = request.mode === "navigate" && url.origin === scope.origin &&
    (url.pathname === scope.pathname || url.pathname === new URL(shell).pathname);
  if (!isShell && !assets.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(isShell ? shell : request)) || fetch(request);
  })());
});
