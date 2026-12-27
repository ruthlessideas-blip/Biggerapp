// Offline support for the static edition. build.py fills in the next two lines.
const version='nowait-portland-6988176e0195'
const assets=["index.html", "styles.css", "core.js", "app.js", "data.js", "register.js", "manifest.webmanifest", "burger.svg", "icon-192.png", "icon-512.png", "0.jpg", "1.jpg", "3.jpg", "5.jpg", "6.jpg", "7.jpg", "9.jpg", "10.jpg", "11.jpg", "12.jpg", "13.jpg", "14.jpg", "15.jpg", "16.jpg"]
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets.map(a=>new Request(a,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nowait-portland-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 // Live answers always come from the network, never from this cache.
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope)||url.pathname.includes('/api/'))return
 e.respondWith(caches.open(version).then(async c=>(await c.match(e.request.mode==='navigate'?'index.html':e.request,{ignoreSearch:true}))||fetch(e.request)))
})
