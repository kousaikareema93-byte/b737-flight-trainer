const CACHE='b737-trainer-v32.3'; const FILES=['./crew.js','./operations.js','./systems.js','./briefing.js','./briefing.css','./stations.js','./stations.css','./airports.js','./physics.js','./assessment.js','./motion.js','./instruments.js','./sim.js','./coach.js','./deck.css','./deck.js','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('b737-trainer-')&&k!==CACHE).map(k=>caches.delete(k))))])));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const asset=await cache.match(request);
  if(asset)return asset;
  try{return await fetch(request)}
  catch(error){
   if(request.mode==='navigate')return cache.match('./index.html');
   throw error;
  }
 })());
});
