// Web Push only: do not cache pages, credentials or financial data.
self.addEventListener('push',event=>{
 let data={};try{data=event.data?.json()||{};}catch{}
 event.waitUntil(self.registration.showNotification(String(data.title||'MCA Finance Web').slice(0,100),{body:String(data.body||'Você tem um lembrete agendado.').slice(0,500),tag:String(data.tag||'mca-reminder'),icon:'/icon-192.png',badge:'/icon-192.png'}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});const existing=windows.find(c=>new URL(c.url).origin===self.location.origin);if(existing){await existing.focus();return;}await self.clients.openWindow('/');})());
});
