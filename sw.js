/* App de clientes · funcionamiento sin conexión.
   La app (página, estilos, íconos) se guarda al instalar. Lo de cada proyecto (cifrado) se guarda la primera vez que se abre.
   Con conexión siempre se pide lo nuevo primero; sin conexión se muestra lo guardado. */
const VER='mx0tg6pa',C_APP='app-'+VER,C_PROY='proy';
const BASE=['./','index.html','base.css','app.js','manifest.webmanifest','trece7.png','icono-192.png','icono-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C_APP).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C_APP&&k!==C_PROY).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const esProy=u.pathname.includes('/p/'),esDatos=u.pathname.endsWith('datos.enc'),cache=esProy?C_PROY:C_APP;
  /* imágenes cifradas: no cambian de contenido bajo el mismo nombre y versión → primero lo guardado */
  if(esProy&&!esDatos){e.respondWith(caches.open(cache).then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(n=>{if(n.ok)c.put(e.request,n.clone());return n}))));return}
  /* sin pasar por la copia temporal del navegador: así un cambio publicado llega al abrir la app */
  e.respondWith(fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}).then(n=>{if(n.ok){const k=n.clone();caches.open(cache).then(c=>c.put(e.request,k))}return n}).catch(()=>caches.open(cache).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||Response.error())))});
