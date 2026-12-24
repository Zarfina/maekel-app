'use strict';
/* Macht die App ohne Internet nutzbar. Bei jeder Änderung an der App die STAND-Nummer erhöhen, sonst bleibt die alte Fassung aktiv. */
const STAND='maekel-5',SCHRIFT='maekel-schrift',LESEN='maekel-lesen-7';
/* Die Texterkennung ist gross und ändert sich selten. Sie kommt erst beim ersten Foto dazu und übersteht neue App-Fassungen. */
const GROSS=/\/(tesseract[^\/]*\.js|deu\.traineddata\.gz)$/;
const DATEIEN=['./','app.css','zxing-reader.js','zxing_reader.wasm','bilder.js','daten.js','scan.js','text.js','woerter.js','app.js','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(STAND).then(c=>c.addAll(DATEIEN.map(d=>new Request(d,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(n=>n.startsWith('maekel-')&&n!=STAND&&n!=SCHRIFT&&n!=LESEN).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!='GET')return;
  if(u.origin==location.origin&&GROSS.test(u.pathname))e.respondWith(caches.open(LESEN).then(async c=>{const a=await c.match(r.url);if(a)return a;const n=await fetch(r.url);if(n.ok)c.put(r.url,n.clone()).catch(()=>{});return n}));
  else if(u.origin==location.origin)e.respondWith(caches.open(STAND).then(c=>c.match(r.mode=='navigate'?'./':r,{ignoreSearch:true})).then(a=>a||fetch(r)));
  else if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))e.respondWith(caches.open(SCHRIFT).then(async c=>{const a=await c.match(r);if(a)return a;const n=await fetch(r);if(n.ok||n.type=='opaque')c.put(r,n.clone());return n}));
});
