const CACHE='b737-trainer-v32.20'; const FILES=['./dispatch.js','./crew.js','./operations.js','./systems.js','./briefing.js','./briefing.css','./stations.js','./stations.css','./airports.js','./physics.js','./assessment.js','./motion.js','./instruments.js','./sim.js','./coach.js','./deck.css','./deck.js','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
async function populate(){
 const cache=await caches.open(CACHE);
 // Keep addAll atomic. A transient HTTP error must not leave an incomplete release active.
 const fill=()=>cache.addAll(FILES.map(path=>new Request(path,{cache:'reload'})));
 try{await fill()}catch{
  await new Promise(resolve=>setTimeout(resolve,1200));
  await fill();
 }
}
self.addEventListener('install',event=>event.waitUntil(populate().then(()=>self.skipWaiting())));
self.addEventListener('message',event=>{
 if(event.data!=='check-shell'||!event.ports[0])return;
 event.waitUntil((async()=>{
  const keys=await (await caches.open(CACHE)).keys();
  const urls=new Set(keys.map(k=>k.url));
  event.ports[0].postMessage(FILES.every(path=>urls.has(new URL(path,self.location.href).href)));
 })());
});
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('b737-trainer-')&&k!==CACHE).map(k=>caches.delete(k))))])));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const asset=await cache.match(request);
  if(asset)return asset;
  try{
   const response=await fetch(request);
   if(request.mode==='navigate'&&response.status>=500){
    return (await cache.match('./index.html'))||response;
   }
   return response;
  }
  catch(error){
   if(request.mode==='navigate')return cache.match('./index.html');
   throw error;
  }
 })());
});
