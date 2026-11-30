/* App de clientes Trece7 · GreeneStudio (27-11-2026)
   Cada proyecto se publica cifrado. El código del cliente da la llave (PBKDF2 → AES-GCM) y el nombre de su carpeta.
   El teléfono guarda los códigos ingresados (localStorage) para no pedirlos de nuevo. */
(function(){
"use strict";
var SAL="trece7-clientes-v1",ITER=250000,CLAVE="t7c.codigos";
var VISTAS=["inicio","proyecto","municipal","imagenes","terreno","especialidades"];
var $=function(id){return document.getElementById(id)};
var enc=new TextEncoder(),dec=new TextDecoder();
var abiertos={};   /* codigo → {llave, carpeta, datos, urls:{nombre:objectURL}} */
var actual=null;   /* código del proyecto que se está viendo */

/* ---------- códigos guardados ---------- */
function leer(){try{var a=JSON.parse(localStorage.getItem(CLAVE)||"[]");return Array.isArray(a)?a:[]}catch(e){return []}}
function guardar(a){try{localStorage.setItem(CLAVE,JSON.stringify(a))}catch(e){}}
function norm(c){return String(c||"").toUpperCase().replace(/[^A-Z0-9]/g,"")}

/* ---------- cifrado ---------- */
function hex(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return ("0"+x.toString(16)).slice(-2)}).join("")}
function derivar(codigo){return crypto.subtle.importKey("raw",enc.encode(norm(codigo)),"PBKDF2",false,["deriveBits"])
  .then(function(k){return crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:enc.encode(SAL),iterations:ITER},k,352)})
  .then(function(bits){return crypto.subtle.importKey("raw",bits.slice(0,32),"AES-GCM",false,["decrypt"]).then(function(llave){return {llave:llave,carpeta:hex(bits.slice(32,44))}})})}
function bajar(P,archivo,fresco){return fetch("p/"+P.carpeta+"/"+archivo+(fresco?"?t="+Date.now():""),{cache:fresco?"no-store":"default"}).then(function(r){if(!r.ok)throw new Error(r.status===404?"no-existe":"red");return r.arrayBuffer()})
  .then(function(buf){return crypto.subtle.decrypt({name:"AES-GCM",iv:buf.slice(0,12)},P.llave,buf.slice(12))})}
function abrirProyecto(codigo){var c=norm(codigo);if(abiertos[c])return Promise.resolve(abiertos[c]);
  return derivar(c).then(function(P){return bajar(P,"datos.enc",true).then(function(b){P.datos=JSON.parse(dec.decode(b));P.urls={};abiertos[c]=P;return P})})}
function imagen(P,nombre){if(P.urls[nombre])return Promise.resolve(P.urls[nombre]);var id=(P.datos.archivos||{})[nombre];if(!id)return Promise.reject(new Error("sin-archivo"));
  return bajar(P,id+".enc?v="+(P.datos.ver||"")).then(function(b){var t=/\.png$/i.test(nombre)?"image/png":"image/jpeg";var u=URL.createObjectURL(new Blob([b],{type:t}));P.urls[nombre]=u;return u})}
function cargarImgs(raiz,P){var ims=raiz.querySelectorAll("img[data-enc]");
  var poner=function(im){var n=im.getAttribute("data-enc");if(im.dataset.ok)return;im.dataset.ok="1";imagen(P,n).then(function(u){im.src=u}).catch(function(){im.dataset.ok=""})};
  if(!("IntersectionObserver" in window)){ims.forEach(poner);return}
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){io.unobserve(e.target);poner(e.target)}})},{rootMargin:"600px 0px"});
  ims.forEach(function(im){io.observe(im)})}

/* ---------- lista de proyectos ---------- */
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function pintarLista(){var cs=leer(),box=$("tarjs");box.innerHTML="";
  $("pvRot").textContent=cs.length?"Mis proyectos":"Acceso de clientes";
  $("pvBaj").textContent=cs.length?"Toque un proyecto para ver su estado.":"Ingrese el código que le entregamos para ver su proyecto.";
  $("codLbl").textContent=cs.length?"Agregar otro proyecto · código":"Código del proyecto";$("codBtn").textContent=cs.length?"Agregar":"Entrar";
  $("lnkProy").hidden=!cs.length;
  cs.forEach(function(c){var w=document.createElement("div");w.innerHTML='<a class="tarj" href="#inicio"><img data-enc="" alt="" width="1600" height="900" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="><span class="in"><span class="rot">…</span><span class="nm" style="font-family:var(--serif);font-size:28px;line-height:1.05">Abriendo…</span><span class="chico"></span></span></a><div class="tarj-pie"><button type="button" class="quitar">Quitar de este teléfono</button></div>';
    box.appendChild(w);var a=w.querySelector("a");a.addEventListener("click",function(){actual=c;try{sessionStorage.setItem("t7c.actual",c)}catch(e){}});
    w.querySelector(".quitar").addEventListener("click",function(){var b=this;if(b.dataset.seguro!=="1"){b.dataset.seguro="1";b.textContent="Tocar otra vez para quitar";return}guardar(leer().filter(function(x){return x!==c}));if(actual===c)actual=null;pintarLista()});
    abrirProyecto(c).then(function(P){var d=P.datos;w.querySelector(".rot").textContent=d.lugar||"";w.querySelector(".nm").innerHTML=d.nombreHtml||esc(d.nombre);w.querySelector(".chico").textContent=d.estado||"";
      if(d.portada){var im=w.querySelector("img");im.setAttribute("data-enc",d.portada);cargarImgs(w,P)}})
    .catch(function(e){w.querySelector(".nm").textContent=e.message==="no-existe"?"Proyecto no disponible":"Sin conexión";w.querySelector(".chico").textContent=e.message==="no-existe"?"El código ya no está vigente. Pida uno nuevo a Trece7.":"Conéctese a internet para abrirlo por primera vez."})})}

$("fCod").addEventListener("submit",function(ev){ev.preventDefault();var c=norm($("cod").value),err=$("codErr"),btn=$("codBtn");err.hidden=true;
  if(c.length<8){err.textContent="El código tiene letras y números, como ABC-12345-67890.";err.hidden=false;return}
  btn.disabled=true;var t0=btn.textContent;btn.textContent="Revisando…";
  abrirProyecto(c).then(function(){var cs=leer();if(cs.indexOf(c)<0){cs.push(c);guardar(cs)}$("cod").value="";actual=c;try{sessionStorage.setItem("t7c.actual",c)}catch(e){}
    if(location.hash==="#inicio")ver();else location.hash="#inicio"})
  .catch(function(e){err.textContent=e.message==="no-existe"?"No encontramos un proyecto con ese código. Revise que esté bien escrito.":e.name==="OperationError"?"No se pudo abrir el proyecto con ese código.":"No hay conexión. Inténtelo de nuevo en un momento.";err.hidden=false})
  .then(function(){btn.disabled=false;btn.textContent=t0;pintarLista()})});

/* ---------- registro de uso (SG 30-11-2026) ----------
   Avisa a la oficina cuándo se abre un proyecto y qué secciones se miran. Solo viaja: la carpeta del proyecto, la sección,
   la versión publicada y si es teléfono o computador. Sin nombre, ubicación ni datos del equipo. Si falla, no pasa nada.
   Un equipo de la oficina se excluye abriendo una vez  …/#no-registrar  (se revierte con  …/#registrar). */
var REG="https://registro-proyectos.sebastian-d66.workers.dev/e",regVisto={},regT=0,MOVIL=/iphone|ipad|ipod|android/i.test(navigator.userAgent||"");
function sinReg(){try{return localStorage.getItem("t7c.sinReg")==="1"}catch(e){return false}}
function anotar(s){try{var P=abiertos[actual];if(!P||sinReg()||navigator.onLine===false)return;if(s==="imagenes")s="render";
  var t=Date.now(),nueva=!regT||t-regT>30*60*1000;if(nueva)regVisto={};if(regVisto[actual+"|"+s])return;regVisto[actual+"|"+s]=1;regT=t;
  fetch(REG,{method:"POST",keepalive:true,body:JSON.stringify({c:P.carpeta,a:nueva?"abrir":"ver",s:s,v:String(P.datos.ver||""),d:MOVIL?"m":"d"})}).catch(function(){})}catch(e){}}
document.addEventListener("visibilitychange",function(){if(document.visibilityState!=="visible"||$("proy").hidden)return;var h=(location.hash||"").replace("#","");if(VISTAS.indexOf(h)>=0)anotar(h)});

/* ---------- vistas ---------- */
/* toque propio de cada proyecto (datos.tema): estilos que solo valen mientras se ve ese proyecto */
function tema(css){var e=$("temaProy");if(!e){e=document.createElement("style");e.id="temaProy";document.head.appendChild(e)}if(e.textContent!==(css||""))e.textContent=css||""}
function faltaInst(){var ins=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true,sal=false;try{sal=sessionStorage.getItem("t7c.sinInst")==="1"}catch(e){}return !ins&&!sal}
function ver(){var h=(location.hash||"").replace("#",""),cs=leer();
  if(h==="no-registrar"||h==="registrar"){try{if(h==="registrar")localStorage.removeItem("t7c.sinReg");else localStorage.setItem("t7c.sinReg","1")}catch(e){}$("regOf").hidden=!sinReg();location.replace("#proyectos");return}
  /* en el navegador, primero la pantalla «Instale la aplicación» (aunque haya un proyecto guardado) */
  if(faltaInst()){tema("");$("v-proyectos").hidden=false;$("proy").hidden=true;$("nav").hidden=true;$("cargando").hidden=true;return}
  if(!actual){try{actual=sessionStorage.getItem("t7c.actual")}catch(e){}if(cs.indexOf(actual)<0)actual=cs.length===1?cs[0]:null}
  var enProy=VISTAS.indexOf(h)>=0&&!!actual;
  if(!enProy){if(!h&&cs.length===1&&actual){location.replace("#inicio");return}
    tema("");$("v-proyectos").hidden=false;$("proy").hidden=true;$("nav").hidden=true;$("cargando").hidden=true;window.scrollTo(0,0);return}
  $("v-proyectos").hidden=true;$("nav").hidden=false;
  var box=$("proy");
  var mostrar=function(){box.hidden=false;$("cargando").hidden=true;VISTAS.forEach(function(v){var s=$("v-"+v);if(s)s.hidden=v!==h});
    $("nav").querySelectorAll("a").forEach(function(a){var on=a.getAttribute("href")==="#"+h;if(on){a.setAttribute("aria-current","page");try{a.scrollIntoView({inline:"center",block:"nearest"})}catch(e){}}else a.removeAttribute("aria-current")});window.scrollTo(0,0);anotar(h)};
  if(box.dataset.cod===actual){tema((abiertos[actual]||{datos:{}}).datos.tema);mostrar();return}
  box.hidden=true;$("cargando").hidden=false;var c=actual;
  abrirProyecto(c).then(function(P){if(actual!==c)return;box.innerHTML=P.datos.html;box.dataset.cod=c;document.title=(P.datos.nombre||"Proyecto")+" · Trece7";tema(P.datos.tema);cargarImgs(box,P);mostrar()})
  .catch(function(){actual=null;location.hash="#proyectos"})}
window.addEventListener("hashchange",ver);

/* ---------- visor de imágenes ---------- */
var V=$("visor"),I=$("visorI"),T=$("visorT"),C=$("visorC"),Z=$("visorZ"),A=$("visorA"),S=$("visorS"),lista=[],pos=0,origen=null;
function zoom(on){C.classList.toggle("zoom",on);Z.textContent=on?"Alejar":"Acercar";if(!on){C.scrollTop=0;C.scrollLeft=0}}
function pinta(){var b=lista[pos],P=abiertos[actual];T.textContent=(pos+1)+" / "+lista.length+" · "+b.dataset.t;I.alt=b.dataset.t;A.disabled=pos===0;S.disabled=pos===lista.length-1;zoom(false);
  if(P)imagen(P,b.dataset.ver).then(function(u){if(lista[pos]===b)I.src=u}).catch(function(){})}
function abrirV(b){var g=b.closest("[data-galeria]");lista=g?[].slice.call(g.querySelectorAll("[data-ver]")):[b];pos=lista.indexOf(b);origen=b;V.hidden=false;document.documentElement.style.overflow="hidden";pinta();$("visorX").focus()}
function cerrarV(){V.hidden=true;document.documentElement.style.overflow="";I.removeAttribute("src");if(origen)origen.focus()}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-ver]");if(b)abrirV(b)});
$("visorX").onclick=cerrarV;A.onclick=function(){if(pos>0){pos--;pinta()}};S.onclick=function(){if(pos<lista.length-1){pos++;pinta()}};
Z.onclick=I.onclick=function(){zoom(!C.classList.contains("zoom"))};
document.addEventListener("keydown",function(e){if(V.hidden)return;if(e.key==="Escape")cerrarV();if(e.key==="ArrowLeft")A.click();if(e.key==="ArrowRight")S.click()});

/* ---------- instalación y conexión ---------- */
var instalada=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true,ua=navigator.userAgent||"",ios=/iphone|ipad|ipod/i.test(ua),pedir=null;
if(instalada)$("instalar").hidden=true;else if(ios)$("instIos").hidden=false;else $("instAnd").hidden=false;
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();pedir=e;$("btnInst").hidden=false;$("instAnd").hidden=true});
$("btnInst").onclick=function(){if(!pedir)return;pedir.prompt();pedir.userChoice.then(function(){pedir=null;$("btnInst").hidden=true})};
/* v8 (SG 28-11-2026): al abrir el enlace sin la app instalada, lo primero es «Instale la aplicación».
   No se muestra dentro de la app instalada ni, por esa visita, si eligió seguir sin instalar. */
(function(){var salto=false;try{salto=sessionStorage.getItem("t7c.sinInst")==="1"}catch(e){}
  /* SG 28-11-2026: siempre que se abra el enlace en el navegador (sin instalar), aunque ya tenga un proyecto guardado */
  if(instalada||salto)return;var v=$("v-proyectos"),movil=ios||/android/i.test(ua);
  v.classList.add("paso-inst");$("inst1").hidden=false;
  if(ios)$("inst1Ios").hidden=false;else if(movil)$("inst1And").hidden=false;else $("inst1Pc").hidden=false;
  function fin(){v.classList.remove("paso-inst");$("inst1").hidden=true}
  $("instSeguir").onclick=function(){try{sessionStorage.setItem("t7c.sinInst","1")}catch(e){}fin();window.scrollTo(0,0);ver()};
  window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();pedir=e;$("btnInst1").hidden=false;$("inst1And").hidden=true;$("inst1Pc").hidden=true});
  $("btnInst1").onclick=function(){if(!pedir)return;pedir.prompt();pedir.userChoice.then(function(r){pedir=null;if(r&&r.outcome==="accepted"){$("btnInst1").hidden=true}})};
  window.addEventListener("appinstalled",function(){$("btnInst1").hidden=true;$("inst1And").hidden=true;$("inst1Ok").hidden=false;$("instSeguir").textContent="Seguir aquí, en el navegador"});
})();
window.addEventListener("appinstalled",function(){$("instalar").hidden=true});
function red(){$("sinred").hidden=navigator.onLine!==false}
window.addEventListener("online",red);window.addEventListener("offline",red);red();
/* actualización: al volver a la app se busca una versión nueva; cuando llega, la página se recarga sola una vez */
if("serviceWorker" in navigator){var teniaSW=!!navigator.serviceWorker.controller,recargo=false;
  navigator.serviceWorker.addEventListener("controllerchange",function(){if(!teniaSW||recargo)return;recargo=true;location.reload()});
  window.addEventListener("load",function(){navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(function(r){
    document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")r.update().catch(function(){})})}).catch(function(){})})}

$("regOf").hidden=!sinReg();pintarLista();ver();
})();
