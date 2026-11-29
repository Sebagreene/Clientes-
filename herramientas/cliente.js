/* Contenido aprobado en el tablero (clientesApp/<pid>.contenido) → bloques del inicio de la app.
   Uso desde build.js: aplicarCliente(datos, cliente). cliente = {contenido:{…}, etapa, aprobadoEn}.
   Toca lo que está entre <!--c:inicio--> y <!--/c:inicio-->, el nombre, el lugar, el estado y la fecha;
   y, si vienen escritas, las secciones entre <!--c:municipal|especialidades|render|terreno-->. */
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fecha=iso=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(iso||'');return m?m[3]+'-'+m[2]+'-'+m[1]:''};
const PROHIBIDO=/\bUF\b|\$\s?\d|\bCLP\b|honorario|aval[uú]o|tasaci[oó]n/i;
function conEm(t){const i=t.lastIndexOf('·');return i<0?esc(t):esc(t.slice(0,i+1))+' <em>'+esc(t.slice(i+1).trim())+'</em>'}
/* ===== Alcance contratado (29-11-2026) =====
   El cliente ve solo lo que contrató. contenido.alcance = claves separadas por coma; alcEnTrabajo = la etapa en trabajo;
   alcPasos = un paso por línea («Paso | nota»), si falta se usan los propuestos; alcPaso = número del paso actual;
   alcEsp = especialidades que se muestran (separadas por «;») mientras «especialidades» no esté contratada.
   Sin alcance, la app se arma como antes (7 etapas de la oficina y todas las especialidades). */
const ALC=[['cabida','Estudio de cabida',['Antecedentes del terreno','Estudio de la normativa','Análisis del terreno','Cabida y alternativas','Entrega del estudio']],
 ['anteproyecto','Anteproyecto',['Análisis del terreno y normativa','Propuesta conceptual','Anteproyecto','Ingreso a la Dirección de Obras','Aprobación del anteproyecto']],
 ['arquitectura','Proyecto de arquitectura',['Arquitectura de detalle','Coordinación con especialidades','Planos y especificaciones técnicas','Entrega del proyecto']],
 ['permiso','Permiso de edificación',['Preparación del expediente','Ingreso a la Dirección de Obras','Observaciones y respuestas','Aprobación del permiso']],
 ['especialidades','Especialidades y coordinación',['Contratación de especialistas','Desarrollo de los proyectos','Coordinación con arquitectura','Proyectos de especialidades aprobados']],
 ['obra','Control de obra',['Inicio de obra','Obra gruesa','Terminaciones','Recepción municipal','Entrega']]];
const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
function alcDe(c){const pid=String(c.alcance||'').split(',').map(x=>x.trim()).filter(Boolean),keys=ALC.map(a=>a[0]).filter(k=>pid.includes(k));
  if(!keys.length)return null;
  const et=keys.includes(c.alcEnTrabajo)?c.alcEnTrabajo:keys[0],def=ALC.find(a=>a[0]===et);
  let pasos=String(c.alcPasos||'').split(/\n/).map(x=>x.trim()).filter(Boolean).map(x=>{const p=x.split('|').map(y=>y.trim());return{a:p[0],b:p[1]||''}}).filter(p=>p.a);
  if(!pasos.length)pasos=def[2].map(a=>({a,b:''}));
  const n=Math.max(1,Math.min(pasos.length,parseInt(c.alcPaso,10)||1)),pri=ALC.findIndex(a=>a[0]===et);   // «Etapas siguientes»: las no contratadas que vienen después de la etapa en trabajo
  return{et,nombre:def[1],pasos,n,otras:ALC.filter(a=>keys.includes(a[0])&&a[0]!==et).map(a=>a[1]),
    sig:ALC.filter((a,i)=>i>pri&&!keys.includes(a[0])).map(a=>a[1]),
    esp:keys.includes('especialidades')?null:String(c.alcEsp||'').split(';').map(norm).filter(Boolean)}}
function aplicarCliente(d,cli){
  const c=cli.contenido||{},n=Math.max(0,Math.min(7,parseInt(cli.etapa,10)||0));
  /* «rol de avalúo» es un identificador, no un monto. En la lista del expediente municipal (munDocs) van nombres de documentos
     («Certificado de avalúo fiscal», «Presupuesto de la obra»): ahí solo se bloquean cifras. */
  const todo=Object.keys(c).filter(k=>k!=='munDocs').map(k=>c[k]).join(' \n ').replace(/rol(es)?\s+de\s+aval[uú]os?/gi,'rol');
  if(PROHIBIDO.test(todo)||/\bUF\b|\$\s?\d|\bCLP\b/i.test(String(c.munDocs||'')))throw new Error('El contenido del cliente trae un monto o dato económico: no se publica ('+d.nombre+')');
  if(!c.titulo||!c.enQue)throw new Error('Falta el nombre o «En qué estamos» ('+d.nombre+')');
  const al=alcDe(c),bn=al?al.n:n,bt=al?al.pasos.length:7,av=(al?'Paso ':'Etapa ')+bn+' de '+bt;
  let barra='';for(let i=1;i<=bt;i++)barra+=i<bn?'<i class="h"></i>':i===bn?'<i class="a"></i>':'<i></i>';
  const hoy=fecha(new Date(Date.now()-3*3600e3).toISOString());
  /* Línea «Actualizado el…» arriba del inicio (SG, 29-11-2026): el cliente ve de inmediato de cuándo es lo que mira. */
  let h='<div class="pad"><span class="tim ok">Actualizado el '+hoy+'</span></div>\n\n      <div class="bloque pad">\n        <p class="rot">En qué estamos'+(al?' · '+esc(al.nombre):'')+'</p>\n        <h2>'+conEm(c.enQue)+'</h2>\n        <p class="txt">'+av+(c.enQueTxt?' · '+esc(c.enQueTxt):'')+'</p>\n        <div class="barra" role="img" aria-label="'+av+'">'+barra+'</div>\n      </div>';
  if(c.hito)h+='\n\n      <div class="bloque pad">\n        <p class="rot">Próximo hito</p>\n        <h3>'+esc(c.hito)+'</h3>\n        <p class="chico">'+(c.hitoFecha?'<span class="num">'+fecha(c.hitoFecha)+'</span>':'Fecha por confirmar')+(c.hitoNota?' · '+esc(c.hitoNota):'')+'</p>\n      </div>';
  if(c.reunionTitulo||c.reunionTxt)h+='\n\n      <div class="bloque pad">\n        <p class="rot">Última reunión'+(c.reunionFecha?' · <span class="num">'+fecha(c.reunionFecha)+'</span>':'')+'</p>\n        <h3>'+esc(c.reunionTitulo||'')+'</h3>\n        '+(c.reunionTxt?'<p class="txt">'+esc(c.reunionTxt)+'</p>':'')+'\n      </div>';
  /* Cabecera (solo en proyectos creados desde el tablero, que traen la marca c:cab): portada, lugar, nombre y bajada. */
  {const A0='<!--c:cab-->',B0='<!--/c:cab-->',a0=d.html.indexOf(A0),b0=d.html.indexOf(B0);
   if(a0>=0&&b0>a0){const port=portadaDe(c),GIF='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
    d.html=d.html.slice(0,a0+A0.length)+(port?'<div class="portada"><img data-enc="'+esc(port)+'" src="'+GIF+'" alt="'+esc(sinEm(c.titulo))+'"></div>\n      ':'')+'<div class="tit-vista pad">\n        '+(c.lugar?'<p class="rot">'+esc(c.lugar)+'</p>\n        ':'')+'<h1>'+em(c.titulo)+'</h1>'+(c.bajada?'\n        <p class="baj">'+esc(c.bajada)+'</p>':'')+'\n      </div>'+d.html.slice(b0);
    d.portada=port||''}}
  const A='<!--c:inicio-->',B='<!--/c:inicio-->',a=d.html.indexOf(A),b=d.html.indexOf(B);
  if(a<0||b<a)throw new Error('datos.json sin marcas c:inicio ('+d.nombre+')');
  d.html=d.html.slice(0,a+A.length)+h+d.html.slice(b);
  aplicarSecciones(d,c,n,cli.imagenes);
  if(sinEm(c.titulo)!==d.nombre||/\*/.test(c.titulo)){d.nombre=sinEm(c.titulo);d.nombreHtml=em(c.titulo)}
  if(c.lugar)d.lugar=c.lugar;
  d.estado=av+' · '+c.enQue.replace(/\s*·\s*/g,' ');
  d.actualizado=hoy;
  d.html=d.html.replace(/Publicado por (Trece7|GreeneStudio) · [\d-]*/,(m,e)=>'Publicado por '+(d.nuevo?(cli.empresa==='greenestudio'?'GreeneStudio':'Trece7'):e)+' · '+hoy);
  return d}

/* ===== Secciones Municipal, Especialidades, Render y Terreno (28-11-2026) =====
   Cada una se escribe en el tablero en texto simple, una línea por dato y las partes separadas por «|».
   Una línea que empieza con «#» es un título de grupo. Entre *asteriscos* va el énfasis del título.
   Si la sección no trae título, se deja lo que la app ya tenía. */
const lineas=t=>String(t||'').split(/\n/).map(x=>x.trim()).filter(Boolean).map(x=>{if(x[0]==='#')return{g:x.replace(/^#+\s*/,'')};const p=x.split('|').map(y=>y.trim());return{a:p[0]||'',b:p[1]||'',c:p[2]||'',d:p[3]||''}});
const estado=t=>{t=String(t||'').toLowerCase();return /list|entreg|aprob|termin|hech|vigente/.test(t)?'ok':/trabaj|prepar|curso|contratad|cotiz|revis|ingres/.test(t)?'prep':'pend'};
const em=t=>esc(t).replace(/\*([^*]+)\*/g,'<em>$1</em>');
const sinEm=t=>String(t||'').replace(/\*/g,'');
const numSpan=t=>esc(t).replace(/(\d{2}-\d{2}-\d{4})/g,'<span class="num">$1</span>');
const PASOS=['Preparación del expediente','Ingreso a la Dirección de Obras','Observaciones de la Dirección de Obras','Reingreso','Aprobación'];
const PASOS_C=['En preparación','Ingresado','Con observaciones','Reingresado','Aprobado'];
const ETAPAS_C=['Antecedentes','Cotizaciones','Contrato','Arquitectura conceptual','Arquitectura de detalle','Municipal','Control de obra'];
const SEC={proyecto:'proyecto',municipal:'municipal',especialidades:'especialidades',render:'imagenes',terreno:'terreno'};
/* Imágenes subidas desde el tablero (29-11-2026): clientesAprob/<pid>.imagenes = [{archivo, assetId, w, h}]. */
function dimSubidas(imgs){const o={};(Array.isArray(imgs)?imgs:[]).forEach(x=>{if(x&&x.archivo&&x.w>0&&x.h>0)o[x.archivo]={al:'',w:Math.round(x.w),hh:Math.round(x.h)}});return o}
function portadaDe(c){const p=String(c.portada||'').trim();if(p)return p;const f=c.renTitulo?lineas(c.renFotos).filter(i=>!i.g&&i.a):[];return f.length?f[0].a:''}
function usadas(c){const o={};[c.renTitulo&&c.renFotos,c.proTitulo&&c.proPlanos].forEach(t=>lineas(t).forEach(i=>{if(!i.g&&i.a)o[i.a]=1}));const p=portadaDe(c);if(p)o[p]=1;return Object.keys(o)}
/* Proyecto nuevo, creado desde el tablero (29-11-2026): todo sale del contenido aprobado. Las secciones sin escribir quedan ocultas. */
function plantilla(cli){const c=cli.contenido||{};
  const sec=(id,k,pad)=>'    <section class="vista'+(pad?' pad':'')+'" id="v-'+id+'" hidden><!--c:'+k+'--><!--/c:'+k+'--></section>\n\n';
  return {v:'1',nuevo:true,pid:cli.pid||'',nombre:sinEm(c.titulo),nombreHtml:em(c.titulo),lugar:c.lugar||'',estado:'',portada:'',actualizado:'',tema:'',archivos:{},ver:Date.now().toString(36),
    html:'\n    <section class="vista" id="v-inicio">\n      <!--c:cab--><!--/c:cab-->\n\n      <!--c:inicio--><!--/c:inicio-->\n\n      <!--c:accesos--><!--/c:accesos-->\n\n      <div class="pad"><p class="pie">Publicado por Trece7 · </p></div>\n    </section>\n\n'+
      sec('proyecto','proyecto',1)+sec('municipal','municipal',1)+sec('imagenes','render',1)+sec('terreno','terreno',1)+sec('especialidades','especialidades',1)}}
function tit(rot,h,sub){return '<div class="tit-vista">\n        <p class="rot">'+esc(rot)+'</p>\n        <h2>'+em(h)+'</h2>\n        '+(sub?'<p class="chico">'+numSpan(sub)+'</p>\n      ':'')+'</div>'}
function listaEst(its,def){let h='',ab=false,prim=true;const cierra=()=>{if(ab){h+='\n        </ul>';ab=false}};
  for(const i of its){if(i.g){cierra();h+='\n        <p class="'+(prim?'rot':'grupo')+'">'+esc(i.g)+'</p>';prim=false;continue}
    if(!ab){h+='\n        <ul class="lista">';ab=true}prim=false;
    h+='\n          <li><span>'+esc(i.a)+(i.c?'<br><span class="chico">'+esc(i.c)+'</span>':'')+'</span><span class="tim '+estado(i.b)+'">'+esc(i.b||def)+'</span></li>'}
  cierra();return h}
function secMunicipal(c){const its=lineas(c.munDocs),docs=its.filter(i=>!i.g),n={ok:0,prep:0,pend:0};docs.forEach(i=>n[estado(i.b)]++);
  const p=Math.max(1,Math.min(5,parseInt(c.munPaso,10)||1));
  let h=tit('Estatus municipal',c.munTitulo,c.munDom)+'\n\n      <div class="bloque">\n        <p class="rot">Dónde va el trámite</p>\n        <ol class="pasos">';
  PASOS.forEach((nm,i)=>{if(i===4)nm+=/anteproyecto/i.test(c.munTitulo)?' del anteproyecto':' del permiso';h+='\n          <li'+(i+1===p?' class="act"':'')+'><span class="nm">'+esc(nm)+(i+1===p?'<span class="sub">En curso</span>':i+1<p?'<span class="sub">Hecho</span>':'')+'</span></li>'});
  h+='\n        </ol>\n      </div>';
  const cip=lineas(c.munCip).filter(i=>!i.g);
  if(cip.length){h+='\n\n      <div class="bloque">\n        <p class="rot">Certificado de informaciones previas</p>\n        <ul class="lista">';cip.forEach(i=>{h+='\n          <li><span>'+numSpan(i.a)+'</span>'+(i.b?'<span class="tim '+estado(i.b)+'">'+esc(i.b)+'</span>':'')+'</li>'});h+='\n        </ul>\n      </div>'}
  if(docs.length){const pl=(k,u,v)=>k+' '+(k===1?u:v);
    h+='\n\n      <div class="bloque">\n        <p class="rot">Expediente · '+docs.length+' documentos</p>\n        <div class="avance" role="img" aria-label="'+pl(n.ok,'listo','listos')+', '+n.prep+' en preparación, '+pl(n.pend,'pendiente','pendientes')+'">'+(n.ok?'<i class="ok" style="flex:'+n.ok+'"></i>':'')+(n.prep?'<i class="prep" style="flex:'+n.prep+'"></i>':'')+(n.pend?'<i class="pend" style="flex:'+n.pend+'"></i>':'')+'</div>\n        <div class="leyenda"><span class="tim ok">'+pl(n.ok,'listo','listos')+'</span><span class="tim prep">'+n.prep+' en preparación</span><span class="tim pend">'+pl(n.pend,'pendiente','pendientes')+'</span></div>\n'+listaEst(its,'Pendiente').replace('<p class="rot">','<p class="grupo">')+'\n      </div>'}
  if(c.munNecesita)h+='\n\n      <div class="bloque">\n        <p class="rot">Lo que necesitamos del propietario</p>\n        <p class="nota">'+esc(c.munNecesita)+'</p>\n      </div>';
  if(c.munAl)h+='\n      <p class="pie">Lista del expediente al '+fecha(c.munAl)+'</p>';
  return {h,de:PASOS_C[p-1]+(docs.length?' · '+n.ok+' de '+docs.length+' documentos listos':'')}}
function secEspecialidades(c){let its=lineas(c.espLista);const al=alcDe(c);
  if(al&&al.esp){its=its.filter(i=>i.g||al.esp.includes(norm(i.a)));its=its.filter((i,k)=>!i.g||(its[k+1]&&!its[k+1].g))}   // solo las del alcance; sin grupos vacíos
  const e=its.filter(i=>!i.g),n={ok:0,prep:0,pend:0};e.forEach(i=>n[estado(i.b)]++);
  let h=tit('Estatus de especialidades',c.espTitulo,c.espNota)+'\n      <div class="bloque">'+listaEst(its,'Por contratar')+'\n      </div>';
  if(c.espAl)h+='\n      <p class="pie">Especialidades al '+fecha(c.espAl)+'</p>';
  const pc=e.filter(i=>estado(i.b)==='pend').every(i=>/contrat/i.test(i.b||'Por contratar'));
  return {h,de:(n.ok+n.prep?(n.ok+n.prep)+' en curso':'')+(n.pend||!(n.ok+n.prep)?(n.ok+n.prep?' · ':'')+n.pend+(pc?' por contratar':' por iniciar'):'')}}
function secRender(c,d,viejo,n,imgs){const f=lineas(c.renFotos).filter(i=>!i.g),dim=dimSubidas(imgs);
  viejo.replace(/data-ver="([^"]+)"[^>]*><img[^>]*alt="([^"]*)" width="(\d+)" height="(\d+)"/g,(m,a,al,w,hh)=>{dim[a]={al,w,hh};return m});
  const GIF='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  let h=tit('Render y presentaciones',c.renTitulo,c.renSub);
  if(f.length){h+='\n      <div class="galeria" data-galeria="'+esc(sinEm(c.renGaleria||c.renSub||'Render'))+'">';
    f.forEach((i,k)=>{const q=dim[i.a];if(!q)throw new Error('Render: la imagen «'+i.a+'» no está cargada en la app ni subida en el tablero ('+d.nombre+').');
      h+='\n        <figure><button class="foto-btn" data-ver="'+esc(i.a)+'" data-t="'+esc(sinEm(i.b))+'"><img class="foto" data-enc="'+esc(i.a)+'" src="'+GIF+'" alt="'+esc(i.c||q.al||sinEm(i.b))+'" width="'+q.w+'" height="'+q.hh+'"></button><figcaption><span class="n">'+String(k+1).padStart(2,'0')+'</span><span class="t">'+em(i.b)+'</span></figcaption></figure>'});
    h+='\n      </div>'}
  const pr=lineas(c.renPres).filter(i=>!i.g);
  if(pr.length){h+='\n\n      <div class="bloque">\n        <p class="rot">Presentaciones entregadas</p>\n        <ul class="lista">';pr.forEach(i=>{h+='\n          <li><span>'+esc(i.a)+'</span><span class="chico num">'+esc(i.b)+'</span></li>'});h+='\n        </ul>\n      </div>'}
  return {h,de:f.length?f.length+' render':''}}
function secTerreno(c){let h=tit('Detalle del terreno',c.terTitulo,c.terSub);
  const fi=lineas(c.terFicha).filter(i=>!i.g),m=/^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/.exec(c.terMapa||'');
  if(fi.length||m){h+='\n      <div class="bloque">';
    if(fi.length){h+='\n        <div class="ficha">';fi.forEach(i=>{h+='\n          <div><p class="rot">'+esc(i.a)+'</p><p class="dato'+(/^\d/.test(i.b)?' num':'')+'">'+esc(i.b)+'</p>'+(i.c?'<p class="chico">'+esc(i.c)+'</p>':'')+'</div>'});h+='\n        </div>'}
    if(m)h+='\n        <a class="enl" href="https://www.google.com/maps/search/?api=1&query='+m[1]+'%2C'+m[2]+'" target="_blank" rel="noopener">Abrir en el mapa</a>';
    h+='\n      </div>'}
  const us=lineas(c.terUsos).filter(i=>!i.g);
  if(us.length){h+='\n      <div class="bloque">\n        <p class="rot">Qué se puede hacer</p>\n        <ul class="lista">';us.forEach(i=>{h+='\n          <li><span>'+esc(i.a)+'</span><span class="chico" style="text-align:right">'+esc(i.b)+'</span></li>'});h+='\n        </ul>\n      </div>'}
  const no=lineas(c.terNorma).filter(i=>!i.g);
  if(no.length){h+='\n      <div class="bloque">\n        <p class="rot">Altura y superficie que permite la norma</p>\n        <ul class="lista">';no.forEach(i=>{h+='\n          <li><span>'+esc(i.a)+(i.b?'<br><span class="chico">'+esc(i.b)+'</span>':'')+'</span><span class="num" style="text-align:right">'+esc(i.c).replace(/\s*\/\s*/g,'<br>')+'</span></li>'});h+='\n        </ul>'+(c.terNormaNota?'\n        <p class="chico">'+esc(c.terNormaNota)+'</p>':'')+'\n      </div>'}
  const dc=lineas(c.terDoc).filter(i=>!i.g);
  if(dc.length){h+='\n      <div class="bloque">\n        <p class="rot">Documento base</p>\n        <ul class="lista">';dc.forEach(i=>{h+='\n          <li><span>'+esc(i.a)+'</span><span class="chico num">'+esc(i.b)+'</span></li>'});h+='\n        </ul>\n      </div>'}
  if(c.terAl)h+='\n      <p class="pie">Estudio normativo al '+fecha(c.terAl)+'</p>';
  return {h,de:''}}
/* Sección Proyecto (29-11-2026). Cifras «Rótulo | dato | nota»; tipos «Tipo | cantidad»; planos «archivo.jpg | título | pie»
   (solo ordena, quita y titula los planos que la app ya tiene); reuniones «fecha | título | acuerdos | entregado».
   Las etapas salen solas de la etapa del proyecto. */
function secProyecto(c,d,viejo,n,imgs){
  const GIF='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==',dim=dimSubidas(imgs);
  viejo.replace(/data-ver="([^"]+)"[^>]*><img[^>]*alt="([^"]*)" width="(\d+)" height="(\d+)"/g,(m,a,al,w,hh)=>{dim[a]={al,w,hh};return m});
  let h=tit('Proyecto · etapa en trabajo',c.proTitulo,c.proSub);
  const ci=lineas(c.proCifras).filter(i=>!i.g),ti=lineas(c.proTipos).filter(i=>!i.g);
  if(ci.length||ti.length){h+='\n\n      <div class="bloque">\n        <p class="rot">'+esc(c.proCifrasTit||'El proyecto en cifras')+'</p>';
    if(ci.length){h+='\n        <div class="ficha">';ci.forEach(i=>{h+='\n          <div><p class="rot">'+esc(i.a)+'</p><p class="dato'+(/^\d/.test(i.b)?' num':'')+'">'+esc(i.b)+'</p>'+(i.c?'<p class="chico">'+esc(i.c)+'</p>':'')+'</div>'});h+='\n        </div>'}
    if(ti.length){if(c.proTiposTit)h+='\n        <p class="grupo">'+esc(c.proTiposTit)+'</p>';h+='\n        <ul class="lista">';ti.forEach(i=>{h+='\n          <li><span>'+esc(i.a)+'</span>'+(i.b?'<span class="num">'+esc(i.b)+'</span>':'')+'</li>'});h+='\n        </ul>'}
    h+='\n      </div>'}
  const pl=lineas(c.proPlanos).filter(i=>!i.g);
  if(pl.length){const tp=c.proPlanosTit||'Planos';h+='\n\n      <div class="bloque">\n        <p class="rot">'+esc(tp)+'</p>\n        <div class="plantas" data-galeria="'+esc(tp)+'">';
    pl.forEach(i=>{const q=dim[i.a];if(!q)throw new Error('Proyecto: el plano «'+i.a+'» no está cargado en la app ni subido en el tablero ('+d.nombre+').');
      h+='\n          <figure><button class="foto-btn" data-ver="'+esc(i.a)+'" data-t="'+esc(i.b)+'"><img class="foto" data-enc="'+esc(i.a)+'" src="'+GIF+'" alt="'+esc(q.al||i.b)+'" width="'+q.w+'" height="'+q.hh+'"></button><figcaption>'+esc(i.c||i.b)+'</figcaption></figure>'});
    h+='\n        </div>\n        <p class="chico">Toque un plano para verlo grande.</p>\n      </div>'}
  const al=alcDe(c);
  if(al){h+='\n\n      <div class="bloque">\n        <p class="rot">Pasos · '+esc(al.nombre)+'</p>\n        <ol class="etapas">';
    al.pasos.forEach((p,k)=>{const e=k+1,nota=p.b||(e===al.n?c.proEtapaNota:'');h+='\n          <li'+(e===al.n?' class="act"':e>al.n?' class="fut"':'')+'><span class="n">'+e+'</span><span class="nm">'+esc(p.a)+(nota?'<span class="sub">'+esc(nota)+'</span>':'')+'</span><span class="tim '+(e<al.n?'ok">Hecho':e===al.n?'prep">En trabajo':'pend">Por iniciar')+'</span></li>'});
    h+='\n        </ol>'+(al.otras.length?'\n        <p class="chico">También contratado: '+esc(al.otras.join(' · '))+'</p>':'')+'\n      </div>';
    if(al.sig.length)h+='\n\n      <div class="bloque">\n        <p class="rot">Etapas siguientes</p>\n        <p class="chico">'+esc(al.sig.join(' · '))+'</p>\n      </div>'}
  else if(n>=1){h+='\n\n      <div class="bloque">\n        <p class="rot">Etapas del proyecto</p>\n        <ol class="etapas">';
    ETAPAS_C.forEach((nm,k)=>{const e=k+1;h+='\n          <li'+(e===n?' class="act"':e>n?' class="fut"':'')+'><span class="n">'+e+'</span><span class="nm">'+esc(nm)+(e===n&&c.proEtapaNota?'<span class="sub">'+esc(c.proEtapaNota)+'</span>':'')+'</span><span class="tim '+(e<n?'ok">Hecha':e===n?'prep">En trabajo':'pend">Por iniciar')+'</span></li>'});
    h+='\n        </ol>\n      </div>'}
  const re=lineas(c.proReuniones).filter(i=>!i.g);
  if(re.length){h+='\n\n      <div class="bloque">\n        <p class="rot">Reuniones y entregas</p>\n        <div>';
    re.forEach(i=>{h+='\n          <div class="reu"><p class="rot num">'+esc(i.a)+'</p><h3>'+esc(i.b)+'</h3>'+(i.c?'<p class="txt">'+esc(i.c)+'</p>':'')+(i.d?'<p class="chico">Entregado: '+esc(i.d.replace(/^entregado:\s*/i,''))+'</p>':'')+'</div>'});
    h+='\n        </div>\n      </div>'}
  return {h,de:''}}
function aplicarSecciones(d,c,n,imgs){
  // La sección Proyecto puede no traer marcas en datos publicados antes del 29-11-2026: se le ponen.
  if(c.proTitulo&&d.html.indexOf('<!--c:proyecto-->')<0){const m=/<section class="vista pad" id="v-proyecto"[^>]*>/.exec(d.html);
    if(m){const a=m.index+m[0].length,b=d.html.indexOf('</section>',a);if(b>a)d.html=d.html.slice(0,a)+'<!--c:proyecto-->'+d.html.slice(a,b)+'<!--/c:proyecto-->'+d.html.slice(b)}}
  const des={};
  const hacer={proyecto:c.proTitulo&&secProyecto,municipal:c.munTitulo&&secMunicipal,especialidades:c.espTitulo&&secEspecialidades,render:c.renTitulo&&secRender,terreno:c.terTitulo&&secTerreno};
  for(const k of Object.keys(hacer)){if(!hacer[k])continue;
    const A='<!--c:'+k+'-->',B='<!--/c:'+k+'-->',a=d.html.indexOf(A),b=d.html.indexOf(B);
    if(a<0||b<a)throw new Error('datos.json sin marcas c:'+k+' ('+d.nombre+')');
    const r=hacer[k](c,d,d.html.slice(a,b),n,imgs);
    d.html=d.html.slice(0,a+A.length)+'\n      '+r.h+'\n    '+d.html.slice(b);
    des[k]=r.de||'';
    if(r.de){const re=new RegExp('(<a href="#'+SEC[k]+'">.*?<span class="de">)[^<]*(</span>)');if(re.test(d.html))d.html=d.html.replace(re,(m,x,y)=>x+esc(r.de)+y)}}
  /* Secciones vacías: se ocultan del menú con el estilo propio del proyecto (datos.tema), sin tocar la app. */
  const NOM={proyecto:'Proyecto',municipal:'Municipal',render:'Render',terreno:'Terreno',especialidades:'Especialidades'},vacias=[];
  for(const k of Object.keys(NOM)){const A='<!--c:'+k+'-->',B='<!--/c:'+k+'-->',a=d.html.indexOf(A),b=d.html.indexOf(B);if(a>=0&&b>a&&!d.html.slice(a+A.length,b).trim())vacias.push(k)}
  d.tema=String(d.tema||'').replace(/\/\*ocultas\*\/[\s\S]*?\/\*fin-ocultas\*\//,'')+(vacias.length?'/*ocultas*/'+vacias.map(k=>'#nav a[href="#'+SEC[k]+'"]').join(',')+'{display:none}/*fin-ocultas*/':'');
  /* Accesos del inicio (solo proyectos con la marca c:accesos): una fila por sección escrita. */
  {const A='<!--c:accesos-->',B='<!--/c:accesos-->',a=d.html.indexOf(A),b=d.html.indexOf(B);
   if(a>=0&&b>a){if(c.proTitulo&&!des.proyecto)des.proyecto=lineas(c.proCifras).filter(i=>!i.g&&/^\d/.test(i.b)).slice(0,3).map(i=>i.b+' '+i.a.toLowerCase()).join(' · ');
    if(c.terTitulo&&!des.terreno)des.terreno=sinEm(c.terSub||'');
    const fil=Object.keys(NOM).filter(k=>vacias.indexOf(k)<0).map(k=>'\n          <a href="#'+SEC[k]+'"><span class="nm">'+NOM[k]+'</span><span class="fl" aria-hidden="true">→</span><span class="de">'+esc(des[k]||'')+'</span></a>').join('');
    d.html=d.html.slice(0,a+A.length)+(fil?'<div class="bloque pad">\n        <p class="rot">El proyecto hoy</p>\n        <div class="accesos">'+fil+'\n        </div>\n      </div>':'')+d.html.slice(b)}}
  return d}
module.exports={aplicarCliente,aplicarSecciones,lineas,estado,usadas,alcDe,ALC,plantilla,portadaDe};
