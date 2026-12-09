const prefix = "emerson-bearbeats-";
const cacheName = prefix + "v29";
const core = ["./", "index.html", "game.js", "manifest.webmanifest",
  "observatory.jpg", "wardrobe.js", "icon-192.png", "icon-512.png",
  "unifraktur.ttf", "cormorant.ttf", "bangers.ttf", "gloock.ttf", "interface-art.png", "button-faces.png", "creator-outfits.png",
  "instrumentserif.ttf", "lexend.ttf", "oxanium.ttf", "spacemono.ttf", "blackhansans.ttf", "blackopsone.ttf", "birthday-recording.mp3", "arcade-levels.js",
  "round-audio/gacha-grunge-girls.mp3", "round-audio/deadsea.mp3", "round-audio/loverkrafted.mp3",
  "round-audio/midnight-hollows.mp3", "round-audio/mud-stomp-blues.mp3"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(core.map(path => new Request(path, {cache:"reload"})))));
});
self.addEventListener("message", event => {
  if (event.data?.type === "apply-update") event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (request.method !== "GET" || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  event.respondWith(caches.open(cacheName).then(async cache => {
    const isShell = request.mode === "navigate" &&
      (url.pathname === scope.pathname || url.pathname === new URL("index.html", scope).pathname);
    if (isShell) return (await cache.match("index.html")) || fetch(request);
    return (await cache.match(request)) || fetch(request);
  }));
});
