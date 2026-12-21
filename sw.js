const BUILD='v32.30', hashes={
 "airports.js": "b/XGpbCRtTXkHIKoX2gzD3uYt44NxGU5xPtIrfiJCGE=",
 "assessment.js": "q51No3c9AYRuE7rqEKpyV8pCUWdWcanU41mpEemez6g=",
 "briefing.css": "4QFU5oEXufg7wq77+xRUQJNKdAxJ5aBYjIiHB8pg12I=",
 "briefing.js": "enJoheBtCIVljS0CQzvqbXK8S1AwSG3XUMuOIhOHfSc=",
 "coach.js": "SmOcRHRHRnFiPq1ZQzDN9WOFXKt1K3C6xU8t6I9K9xc=",
 "crew.js": "YRHgujAKhDHCisOQ86fHFNx+OKg8L0rjYbzwYDUJkzk=",
 "deck.css": "yvLozP7qUeTGVlxqaNRAZENcbGrDsBL3t7reVYVn9Oo=",
 "deck.js": "UFIlJCCC27YJUdglbXivuYYXNhDU4mSrsISy7Q1Hy2c=",
 "dispatch.js": "OzRgHAu2L2gAYZO9AD2DMWpzWwfwAi3Jcqb0Q1PeVGs=",
 "icon-192.png": "pxtdsazmd99c22N9nNrg3w0uh6fH8zAcq6pIPCMThcI=",
 "icon-512.png": "/VT4kWeiqYgwPez3erdfq1sGeh3MhD/Xb0NZLcWaSC0=",
 "index.html": "S58NlMqLt27ase4fI+5BOHlQsGOGjZZu6sw/AimZflA=",
 "instruments.js": "auClghnk0wAvf1QT5MjgnDaCyRbur43S/LHh46UbjqU=",
 "manifest.webmanifest": "7agegER5w96dcVm1g7Y+dcgB6fdt8I/2znaHih+uuYM=",
 "motion.js": "GubJKMl6QHMiQI3949w0273457XMRHKMB1dekkc+QdI=",
 "operations.js": "x6grMx6p5pvdUBJeaR6o95lgiZ9MvYglwn1ZVVkXamQ=",
 "physics.js": "oobaemB0TQuuhvBjDcPuwb+R4Apo5u4kQAon55EeW0E=",
 "sim.js": "01j90dKTRhpcqWL94BXoQlw+0zbHq3sajj5Lw0EKwHY=",
 "stations.css": "S4utOxH/MkUZf6dSUTCVIB0hUHag/JemqCJ+D9AqgRM=",
 "stations.js": "WIfP3fF7J1RdTrOa0E8UR4zt9LivLvjvDjbdhz6gX84=",
 "systems.js": "UrZJCjOM6hiqR04Mdt1UisI0WD9e6tD0FgAc2KQh00k="
};
// Shell runtime
const CACHE='b737-trainer-'+BUILD;
const files=Object.keys(hashes);
const url=name=>new URL(name,self.registration.scope).href;
async function populate(){
 // Verify the whole release before writing anything or replacing a working worker.
 const entries=await Promise.all(files.map(async name=>{
  const response=await fetch(url(name)+'?build='+BUILD,{cache:'no-store'});
  if(!response.ok)throw Error(name);
  const bytes=await response.clone().arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  if(btoa(String.fromCharCode(...new Uint8Array(digest)))!==hashes[name])throw Error('Mixed release '+name);
  return [url(name),response];
 }));
 const cache=await caches.open(CACHE);
 await Promise.all(entries.map(([key,value])=>cache.put(key,value)));
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 try{await populate()}catch{
  await new Promise(resolve=>setTimeout(resolve,1500));
  await populate();
 }
 await self.skipWaiting();
})()));
self.addEventListener('message',event=>{
 if(!['check-shell','shell-version'].includes(event.data)||!event.ports[0])return;
 event.waitUntil((async()=>{
  const keys=await (await caches.open(CACHE)).keys();
  const urls=new Set(keys.map(k=>k.url));
  const ready=files.every(name=>urls.has(url(name)));
  event.ports[0].postMessage(event.data==='check-shell'?ready:{ready,build:BUILD});
 })());
});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim();
 for(const key of await caches.keys()){
  if(/^b737-trainer-v[0-9.]+$/.test(key)&&key!==CACHE)await caches.delete(key);
 }
})()));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||!u.href.startsWith(self.registration.scope))return;
 const path=u.href.split('?')[0];
 const key=path===self.registration.scope?url('index.html'):path;
 if(!files.some(name=>url(name)===key))return;
 // A newer HTML shell may still be controlled by a previous release.
 if(u.searchParams.has('build')&&u.searchParams.get('build')!==BUILD)return;
 e.respondWith((async()=>{
  const hit=await (await caches.open(CACHE)).match(key);
  return hit||fetch(r);
 })());
});
