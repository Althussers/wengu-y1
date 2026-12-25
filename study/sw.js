'use strict';
const prefix='wengu-1a-'+self.registration.scope+'-', key=prefix+'39a9ac443361',files=["./","./index.html","./site.webmanifest","./assets/seal.svg","./assets/river.webp","./assets/icon.png","./book.js?v=39a9ac443361","./style.css?v=39a9ac443361","./read.js?v=39a9ac443361"];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(key);
 await cache.addAll(files.map(s=>new Request(s,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const id of await caches.keys())if(id.startsWith(prefix)&&id!==key)await caches.delete(id);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return;
 e.respondWith((async()=>{
  const cache=await caches.open(key);
  const local=await cache.match(e.request);
  if(local)return local;
  if(e.request.mode==='navigate'&&[self.registration.scope,self.registration.scope+'index.html'].includes(url.origin+url.pathname))return cache.match('./index.html');
  return fetch(e.request);
 })());
});
