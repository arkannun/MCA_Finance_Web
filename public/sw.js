// Cache only public offline assets; never intercept API calls or store credentials.
const RELEASE='__MCA_VERSION__',CACHE='mca-offline-'+RELEASE;
const BASE='/assets/'+RELEASE+'/';
const OFFLINE_MODULES=['offline.js','offline-core.js','installment-preview.js','card-cycle.js','br-dates.js','offline.css'];
// Legacy paths keep previously opened offline pages compatible. Fresh pages
// and their relative imports always use the exact release path.
const ASSETS=['/offline.html',...OFFLINE_MODULES.map(path=>BASE+path),...OFFLINE_MODULES.map(path=>'/'+path),'/icon-192.png','/icon-512.png','/manifest.webmanifest'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})));await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('mca-offline-')&&name!==CACHE)await caches.delete(name);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
 if(ASSETS.includes(url.pathname)){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   // Online visits must get the fresh offline entry page; fall back only
   // when the server cannot be reached. Its versioned imports are cache-safe.
   if(url.pathname==='/offline.html'){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4500);
    try{const response=await fetch(req,{signal:controller.signal,cache:'no-cache'});if(response.ok)return response;}catch{}finally{clearTimeout(timer);}
   }
   return await cache.match(url.pathname)||fetch(req);
  })());return;
 }
 if(req.mode==='navigate'&&url.pathname==='/'){
  event.respondWith((async()=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4500);
   try{const response=await fetch(req,{signal:controller.signal});if(response.ok)return response;}catch{}finally{clearTimeout(timer);}
   return (await caches.open(CACHE)).match('/offline.html');
  })());
 }
});

self.addEventListener('push',event=>{
 let data={};try{data=event.data?.json()||{};}catch{}
 event.waitUntil(self.registration.showNotification(String(data.title||'MCA Finance Web').slice(0,100),{body:String(data.body||'Você tem um lembrete agendado.').slice(0,500),tag:String(data.tag||'mca-reminder'),icon:'/icon-192.png',badge:'/icon-192.png'}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});const existing=windows.find(c=>new URL(c.url).origin===self.location.origin);if(existing){await existing.focus();return;}await self.clients.openWindow('/');})());
});
