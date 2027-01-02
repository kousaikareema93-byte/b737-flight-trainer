const BUILD='v32.40', hashes={
 "airports.js": "b/XGpbCRtTXkHIKoX2gzD3uYt44NxGU5xPtIrfiJCGE=",
 "assessment.js": "hnaClPihdgaMruTYXH/VRx3Em5pSAB40rkjFbVnsWNE=",
 "briefing.css": "4QFU5oEXufg7wq77+xRUQJNKdAxJ5aBYjIiHB8pg12I=",
 "briefing.js": "Na2YITuzTeCKkrrKf72kxt0kNZt5JUI8QQ0F52Kc1RY=",
 "coach.js": "HFl+G6oFxNUiNjFNzOQ8pCre1i2F/KGwYr2cCv7Xpzg=",
 "crew.js": "d/l10NQHuglSkAVQVSasbo42LHad465LytQz0lJCWIY=",
 "deck.css": "ZADlqm8yjhcIvcCvIC+F50oKvdkHoV9wxmPoJTM4tlk=",
 "deck.js": "mpAbUzMm5KYZR4+ggbIJQyBtm4/xfewMpPcJH9UpSYs=",
 "dispatch.js": "ba8n1MJY33IU+1aQR7HZPU8RmtEIWnz8qHfDThCJCL4=",
 "fdr.js": "wmVUMSmPmgrQ3rVlEHzO7+CeVsFvYZn7gLikNWS1F5g=",
 "icon-192.png": "pxtdsazmd99c22N9nNrg3w0uh6fH8zAcq6pIPCMThcI=",
 "icon-512.png": "/VT4kWeiqYgwPez3erdfq1sGeh3MhD/Xb0NZLcWaSC0=",
 "index.html": "arHpHhyGJlcI1WdGimMhir6gkgo4QdzSCkyyCLhrj28=",
 "instruments.js": "lbfqFMflqePprPMlbD5Gg5qgKKDD+bWX2ZLUDpTdisE=",
 "manifest.webmanifest": "7agegER5w96dcVm1g7Y+dcgB6fdt8I/2znaHih+uuYM=",
 "motion.js": "9KC+sGbKseOeWrquGwWh7wiL2UbRMOcM182J5IHOcn4=",
 "operations.js": "bKBWANpaHSnE0WwXOM7vNuhcS0Jevdt1IUEq1XFsZ4U=",
 "physics.js": "HMFJ4KR/Y+xssBOsuaexnMiBYRlTGXxmIxC1edJj/RY=",
 "practice.js": "+hxzQYl29HsG7MPfFr1IBrALJSepKiYCWCnLeqzqFSY=",
 "sim.js": "dRFGNa8ejdYlU56hh9Q0yi2ARQ0PVuCQWvJEZBiIyJo=",
 "stations.css": "S4utOxH/MkUZf6dSUTCVIB0hUHag/JemqCJ+D9AqgRM=",
 "stations.js": "WIfP3fF7J1RdTrOa0E8UR4zt9LivLvjvDjbdhz6gX84=",
 "systems.js": "tGtFV8iMu15nTqS741uwkjMWg8E7cs5r9PVp8bjRB5A=",
 "taxi-in.js": "sOjW4kJYRMj6MnJaYOQYCtOPhQa4I0pn8uBTIPEbAZU="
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
