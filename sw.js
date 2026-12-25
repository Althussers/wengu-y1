'use strict';
const root=self.registration.scope,prefix='wengu-1a-'+root+'-',key=prefix+'f278505f5745';
const warm=["assets/seal.svg","assets/icon.png","assets/river.webp","site.webmanifest","plain.html","plain-gu.html","plain-xuan.html","plain-du.html","plain-han.html","plain-sla.html","plain-ma.html","pics/29797b11517ea8c6.png","pics/b30de37ee07a7f42.jpg","pics/37f88421ea3884b8.jpg","pics/25f8743c6db233c3.jpg","pics/1fb883dcc3b50699.jpg","pics/c7316e0ecb43703d.png","pics/6386a437f3b8218e.png","pics/3ca354907e6adc99.png","pics/697dfc339a630a5b.png","pics/1924841dc043e47c.png","pics/96c507b3c58c74ba.png","pics/7481816a7fbebd87.png","pics/f916955846401997.png","pics/2fad91905af6f92c.png","pics/2f24ca5b892e3bbc.png","pics/204f9db82272ef41.png","pics/ffe30b4f9af0c05e.png","pics/7caab9e184731215.png","pics/bfcc90adf256402e.png","pics/90e34d630da04e94.png","pics/f94103b21315489f.png","pics/d00874a4ac6eb5b6.png","pics/d0742430de5d07be.png","pics/ac747f1d11b9a2fc.png","pics/5db872d64f3bbb8b.png","pics/d9cc794538e2c1e8.png","pics/d2a2ede37252a78b.png","pics/06046ed592f5fc1d.png","pics/b43ab5bc7acfa0c9.png","pics/07f4770251d03b2d.png","pics/3ac30bf51d2619b7.png","pics/408e29cb8632b436.png","pics/38f8e1da4f56ae49.png","pics/eebab1c47c139e82.png","pics/8005d98b15a58e09.png","pics/5135b12698becb61.png","pics/f3bf0ddf8556cae2.png","pics/18a0a6d75267e835.png","pics/cf952c195865a34d.png","pics/95bef994115c197e.png","pics/6a9acf69b2bec457.png","pics/1880af4c76653e52.png","pics/b9182d87384ed8c7.png","pics/d5e3324014f78b3c.png","pics/71a6c793c5ea3dcf.png","pics/427363a17cf57868.png","pics/64fe1d4fe664feb1.png","pics/7efe2ef0f4c367c7.png","pics/e08e4c7dcbd7eef7.png","pics/b40b82a770bb1b0e.png","pics/f46b44062ca25551.png","pics/49ff65157ba4b2db.png","pics/005a1c40e57663b9.png","pics/91fecf62d9a4d780.png","pics/4e64440c54d9d27a.png","pics/026b98b0ae806707.png","pics/4805f19aa762a52e.png","pics/e79e15da1a9ae02f.png","pics/1370b4381aeaef74.png","pics/8eedea469c2a9388.png","pics/8605fd01e239edaa.png","pics/5ada510a328cb13e.png","pics/c18ad82af2f7763e.png","pics/25c14886ba916864.png","pics/f44c06ad0b4583e8.png","pics/4df7a42b8b6f7b44.png","pics/710e6d2c8a55e384.png","pics/33d348d6dbb1ccc3.png","pics/191e69522d0f0f9f.png","pics/70a84f78a24dccb1.png","pics/17ca1f21dfd680e1.png","pics/238e733114160625.png","pics/3798408dde9fb198.png","pics/8d692efaceced7dd.png","pics/01e970e5fbee9957.png","pics/dc94e9deb0bbaf5c.png","pics/29292bcbc923b502.png","pics/7acbb98fc92443d3.png","pics/543af9c004e861b9.png","pics/96af2299628bb579.png","pics/8f729f802d5432d2.png","pics/a3c4f3a7cfd2cbdf.png","pics/7398c8c2c139e8ef.png","pics/ddf8f3d2780dd586.png","pics/6c6e99fe81797d77.jpg","pics/926272924612e080.jpg","pics/947880f8a3d9f7dd.jpg"].map(p=>root+p),pages=['','index.html','mobile.html'].map(p=>root+p);
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const res=await fetch(root+'mobile.html',{cache:'reload'});
 if(!res.ok||!res.headers.get('content-type').includes('text/html'))throw Error('Page unavailable');
 await (await caches.open(key)).put(root+'mobile.html',res);
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim();
 for(const id of await caches.keys())if(id.startsWith(prefix)&&id!==key)await caches.delete(id);
})()));
let loading;
async function fill(){
 const cache=await caches.open(key),existing=new Set((await cache.keys()).map(r=>r.url));
 const jobs=warm.filter(x=>!existing.has(x));
 async function next(){while(jobs.length){const x=jobs.shift();try{await cache.add(x)}catch{}}}
 await Promise.all([next(),next(),next()]);
}
self.addEventListener('message',e=>{if(e.data==='warm'){
 if(!loading)loading=fill().finally(()=>{loading=null});
 e.waitUntil(loading);
}});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url),path=u.origin+u.pathname;
 if(!pages.includes(path)&&!warm.includes(path))return;
 e.respondWith((async()=>{
  const cache=await caches.open(key);
  const k=pages.includes(path)?root+'mobile.html':path;
  const hit=await cache.match(k);
  if(hit)return hit;
  const res=await fetch(e.request);
  if(res.ok&&!pages.includes(path))try{await cache.put(k,res.clone())}catch{}
  return res;
 })());
});
