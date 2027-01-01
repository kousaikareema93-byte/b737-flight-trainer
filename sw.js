const BUILD='v32.36', hashes={
 "airports.js": "b/XGpbCRtTXkHIKoX2gzD3uYt44NxGU5xPtIrfiJCGE=",
 "assessment.js": "bGc70zgk9b9LQmLIasQdDbqS8LQK0VS3qSbw9uiZ0n4=",
 "briefing.css": "4QFU5oEXufg7wq77+xRUQJNKdAxJ5aBYjIiHB8pg12I=",
 "briefing.js": "u49uPfX+YkJIgf+8T2mo4Xa5Ss/U3+/pmtdUkpwFazo=",
 "coach.js": "slXpRKlj20qfEvcE9WLX4X+yvglHHVRvgfW8k1ESxlg=",
 "crew.js": "JL2fst6QocNmQ+yu/gze7vQ2Hxbw3UKLT157G435rk4=",
 "deck.css": "ZADlqm8yjhcIvcCvIC+F50oKvdkHoV9wxmPoJTM4tlk=",
 "deck.js": "mpAbUzMm5KYZR4+ggbIJQyBtm4/xfewMpPcJH9UpSYs=",
 "dispatch.js": "ba8n1MJY33IU+1aQR7HZPU8RmtEIWnz8qHfDThCJCL4=",
 "fdr.js": "LiIcZMhPy9Iwd8wLh24u7BYaxCqrJIQ7l1UuvGac8UA=",
 "icon-192.png": "pxtdsazmd99c22N9nNrg3w0uh6fH8zAcq6pIPCMThcI=",
 "icon-512.png": "/VT4kWeiqYgwPez3erdfq1sGeh3MhD/Xb0NZLcWaSC0=",
 "index.html": "HNWZSufR3q8UzguN9tNenbtP5tydfdyJYnuZHsR+CU0=",
 "instruments.js": "lbfqFMflqePprPMlbD5Gg5qgKKDD+bWX2ZLUDpTdisE=",
 "manifest.webmanifest": "7agegER5w96dcVm1g7Y+dcgB6fdt8I/2znaHih+uuYM=",
 "motion.js": "u2muQoP1oLbM6hCyrAoHy/C3T2Zj6RJCnsrJqvNQEqU=",
 "operations.js": "aHBRp6FUAU3hExoYOIxQp/vNc4cOsn9yN39NL47iIFc=",
 "physics.js": "3YyvqkA88agE5mab6QVXRPVRptC0RfbMQogs3ADbJ0o=",
 "practice.js": "+hxzQYl29HsG7MPfFr1IBrALJSepKiYCWCnLeqzqFSY=",
 "sim.js": "Z6pE/j7lNR9GP1IvoXBl2GD7pRbkvUd1uh06Vv0FsXs=",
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
