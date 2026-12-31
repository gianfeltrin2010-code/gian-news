/* Hülle vorab speichern, Daten zuerst frisch holen, sonst letzter Stand */
const V='gn-__VERSION__',DATA='gn-data',IMG='gn-img';
const SHELL=['./','app.css','manifest.webmanifest','lessons.json','termine.json','hub.gs.txt','fonts/mona.woff2','icons/icon-192.png','icons/icon-512.png',...['theme','app','core','news','reels','depot','pf','charts','voice','push','more','plan','planner','assist','field'].map(f=>`js/${f}.js`)];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>![V,DATA,IMG].includes(x)&&x.startsWith('gn-')).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const late=(p,ms)=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r(Error('langsam')),ms))]);
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
 if(u.origin===location.origin){if(u.pathname.includes('/data/')){if(!u.pathname.endsWith('.json'))return;const net=fetch(r).then(x=>{if(x.ok){const c=x.clone();caches.open(DATA).then(k=>k.put(u.pathname,c))}else if(x.status===404)caches.open(DATA).then(k=>k.delete(u.pathname));return x});e.waitUntil(net.catch(()=>{}));
   e.respondWith(caches.open(DATA).then(async k=>{const c=await k.match(u.pathname);if(!c)return net;try{const n=await late(net,4000);return n.ok||n.status===404?n:c}catch{return c}}));return}
  e.respondWith(caches.open(V).then(async c=>(await c.match(r.mode==='navigate'?'./':r,{ignoreSearch:true}))||fetch(r)));return}
 if(r.destination==='image')e.respondWith(caches.open(IMG).then(async c=>{const h=await c.match(r);if(h)return h;const n=await fetch(r);if(n.ok||n.type==='opaque'){c.put(r,n.clone()).then(async()=>{const k=await c.keys();if(k.length>120)k.slice(0,30).forEach(x=>c.delete(x))}).catch(()=>{})}return n}))});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}e.waitUntil(self.registration.showNotification(d.title||'Gian News',{body:d.body||'',tag:d.tag,icon:'icons/icon-192.png',badge:'icons/badge.png',data:{url:d.url||'#heute'},lang:'de-CH'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const h=String(e.notification.data?.url||'#heute').replace(/^#/,'');e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async l=>{const c=l.find(x=>x.url.startsWith(self.registration.scope));if(c){await c.focus();c.postMessage({go:h})}else await self.clients.openWindow(self.registration.scope+'#'+h)}))});
