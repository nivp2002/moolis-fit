'use strict';
const VERSION='1.21-RC1';
const BASE=self.registration.scope;
const PREFIX='mooli-workout-static:'+BASE+':';
const CACHE=PREFIX+VERSION;
const FILES=['./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png'].map(p=>new URL(p,BASE).href);
const INDEX=FILES[0];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    try{
      // Explicit, immutable release cache. No user state and no dynamic requests.
      await cache.addAll(FILES.map(url=>new Request(url,{cache:'reload',credentials:'omit'})));
      const html=await cache.match(INDEX);
      if(!html || !(await html.text()).includes('data-version="'+VERSION+'"'))throw Error('Release mismatch');
    }catch(e){await caches.delete(CACHE);throw e;}
    // No skipWaiting: existing clients keep their current version until closed.
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const r=event.request;if(r.method!=='GET')return;
  const u=new URL(r.url);if(u.origin!==self.location.origin)return;
  let target;
  if(r.mode==='navigate'&&(u.pathname===new URL(BASE).pathname||u.pathname===new URL(INDEX).pathname))target=INDEX;
  else if(FILES.includes(u.href))target=u.href;
  else return;
  event.respondWith((async()=>{
    try{const cache=await caches.open(CACHE), hit=await cache.match(target);if(hit)return hit;}catch(e){/* Cache unavailable: keep online use possible. */}
    // Recovery if the OS evicts a cached file; never cache an unverified newer release.
    try{return await fetch(r)}catch(e){return new Response('Offline cache unavailable. Reconnect and reopen the app.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}
  })());
});
self.addEventListener('message',event=>{
  if(!event.data||event.data.type!=='CACHE_STATUS'||!event.ports[0])return;
  event.waitUntil((async()=>{let ready=false;try{const cache=await caches.open(CACHE);ready=(await Promise.all(FILES.map(u=>cache.match(u)))).every(Boolean)}catch(e){}event.ports[0].postMessage({ready,version:VERSION});})());
});
