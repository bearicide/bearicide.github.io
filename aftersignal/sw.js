const prefix="bearwarez-aftersignal-";
const cacheName=prefix+"v2";
const scope=new URL(self.registration.scope);
const assets=new Set(["index.html","builder.html","game.css","common.js","game.js","builder.js",
  "offline.js","manifest.webmanifest","icon-192.png","icon-512.png","fonts.css",
  "fonts/oxanium.ttf","fonts/lexend.ttf","fonts/bangers.ttf","fonts/gloock.ttf","fonts/instrumentserif.ttf","fonts/spacemono.ttf",
  "fonts/Oxanium-OFL.txt","fonts/Lexend-OFL.txt","fonts/Bangers-OFL.txt","fonts/Gloock-OFL.txt","fonts/InstrumentSerif-OFL.txt","fonts/SpaceMono-OFL.txt",
].map(file=>new URL(file,scope).href));
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([...assets].map(url=>new Request(url,{cache:"reload"})))));
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()) if(key.startsWith(prefix)&&key!==cacheName) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET") return;
  const url=new URL(event.request.url);
  if(url.origin!==scope.origin) return;
  const resource=url.pathname===scope.pathname?new URL("index.html",scope).href:(url.origin+url.pathname);
  if(!assets.has(resource)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    return (await cache.match(resource)) || fetch(event.request);
  })());
});
