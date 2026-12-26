const BUILD='v32.36', hashes={
 "airports.js": "b/XGpbCRtTXkHIKoX2gzD3uYt44NxGU5xPtIrfiJCGE=",
 "assessment.js": "FwexyIvC+n3cWghUtDT/K/ZOSIZq/Rfm8AC3ewuQYJU=",
 "briefing.css": "4QFU5oEXufg7wq77+xRUQJNKdAxJ5aBYjIiHB8pg12I=",
 "briefing.js": "Fzog/Xhrfe+BRBJNDj+9xszRxyBAYzNvAJS/BZMazzY=",
 "coach.js": "seLm9WTdsyUSu3VGNajt8z4kPkcoLmldR1O8iQ9E9z0=",
 "crew.js": "KlC1p3N+Zj9YfgOsEukpPX0OdTbN16yaKBxjlcjqFDM=",
 "deck.css": "yvLozP7qUeTGVlxqaNRAZENcbGrDsBL3t7reVYVn9Oo=",
 "deck.js": "UFIlJCCC27YJUdglbXivuYYXNhDU4mSrsISy7Q1Hy2c=",
 "dispatch.js": "pvjSujPfLDcFe64H1qm271dKlTKHmD8M8t5yL13giwU=",
 "fdr.js": "iY6nLDI9qdd49isUtV678yf+TXu7y6WGGXY1iO445w4=",
 "icon-192.png": "pxtdsazmd99c22N9nNrg3w0uh6fH8zAcq6pIPCMThcI=",
 "icon-512.png": "/VT4kWeiqYgwPez3erdfq1sGeh3MhD/Xb0NZLcWaSC0=",
 "index.html": "OnRHkyB3sZ8ukKU5YJyRJnWVrXLKHS+iR3jPutGlcJY=",
 "instruments.js": "26TmE+1Uo0/KDHjZuFQNU7/Sk+rtQkQKcv+OoMJokIY=",
 "manifest.webmanifest": "7agegER5w96dcVm1g7Y+dcgB6fdt8I/2znaHih+uuYM=",
 "motion.js": "hyIM8q7Q7zc3/Fh08dw/RWkOnt9MpW6HR2i+kMz8gA4=",
 "operations.js": "WRzrEbAguQrpjf+qJ8twKlVm86JKURtJJLc0seckbuA=",
 "physics.js": "+uQ4lghJKVtfRdzT/dwjL15Bc9jY6inwoAHql2NAFxQ=",
 "practice.js": "+hxzQYl29HsG7MPfFr1IBrALJSepKiYCWCnLeqzqFSY=",
 "sim.js": "Z3n6mt20RuInvhPhShj/wgHBgfUjDAhdrZoXiYH/VTY=",
 "stations.css": "S4utOxH/MkUZf6dSUTCVIB0hUHag/JemqCJ+D9AqgRM=",
 "stations.js": "WIfP3fF7J1RdTrOa0E8UR4zt9LivLvjvDjbdhz6gX84=",
 "systems.js": "Ldak1zO4tpgaxrpMHs1bNsn2oVfTNcKeapPj0AtAAYU=",
 "taxi-in.js": "+Fekk/MC1kf3Z6cIAfgEvwV5f/E4zwN0xFz5B/MuVjM="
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
