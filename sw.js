// Bassline Lab offline shell v2. Editions stay cached for offline use.
const CORE='bassline-core-v2', ISSUES='bassline-editions-v1';
const PRELOAD=['./','./index.html','./manifest.webmanifest','./editions.json','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CORE).then(cache=>cache.addAll(PRELOAD)));
  self.skipWaiting();
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith('bassline-core-') && key!==CORE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
async function editionResponse(request){
  const cache=await caches.open(ISSUES);
  const cached=await cache.match(request);
  try{
    const response=await fetch(request,{cache:'no-store'});
    if(response.ok){
      await cache.put(request,response.clone());
      const keys=await cache.keys();
      while(keys.length>4) await cache.delete(keys.shift());
    }
    return response;
  }catch(err){return cached||Response.error()}
}
async function networkFirst(request,cacheKey){
  const cache=await caches.open(CORE);
  try{
    const response=await fetch(request,{cache:'no-store'});
    if(response.ok) await cache.put(cacheKey,response.clone());
    return response;
  }catch(err){return (await cache.match(cacheKey))||Response.error()}
}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  if(url.pathname.includes('/editions/')&&url.pathname.endsWith('.html')){
    event.respondWith(editionResponse(request));return;
  }
  if(url.pathname.endsWith('/editions.json')){
    event.respondWith(networkFirst(request,'./editions.json'));return;
  }
  // Always revalidate the launcher; otherwise an installed APK can show an
  // obsolete shell indefinitely even when GitHub Pages has a newer version.
  if(request.mode==='navigate'||url.pathname.endsWith('/index.html')){
    event.respondWith(networkFirst(request,'./index.html'));return;
  }
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request)));
});
