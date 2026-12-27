const version='nowait-portland-2'
const assets=['index.html','register.js','manifest.webmanifest','icon-192.png','icon-512.png','data.js','burger.svg',...[0,1,3,5,6,7,9,10,11,12,13,14,15,16].map(i=>i+'.jpg')]
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(assets))))
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nowait-portland-')&&k!==version).map(k=>caches.delete(k))))))
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return
 event.respondWith(caches.open(version).then(async cache=>(await cache.match(event.request.url===self.registration.scope?'./index.html':event.request))||fetch(event.request)))
})
