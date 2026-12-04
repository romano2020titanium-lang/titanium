const V="titanium-v40";
const FILES=["./","index.html","style.css","lib.js","app.js","feat1.js","feat2.js","feat3.js","feat4.js","feat5.js","feat7.js","feat6.js","feat8.js","feat8gs.js","a3lib.js","a3pub.js","privacy.html","manifest.webmanifest","icon.svg","Mizan.Assets.Cairo-Regular.ttf","Mizan.Assets.Cairo-SemiBold.ttf","Mizan.Assets.Cairo-Bold.ttf"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
/* network first: always the newest build when online, cached copy only when offline */
self.addEventListener("fetch",e=>{
  const r=e.request; if(r.method!=="GET"||new URL(r.url).origin!==location.origin) return;
  e.respondWith(fetch(r,{cache:"no-cache"}).then(res=>{ if(res.ok){ const cp=res.clone(); caches.open(V).then(c=>c.put(r,cp)); } return res; }).catch(()=>caches.open(V).then(c=>c.match(r,{ignoreSearch:true}))));
});
