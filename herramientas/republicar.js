/* App de clientes · publicar el contenido aprobado sin rearmar el sitio (28-11-2026).
   Uso:  node herramientas/republicar.js <clave.json> <cliente.json>
     clave.json   = documento clientesClave/<pid> del tablero: {carpeta, llave} (llave AES-256 en hexadecimal). NUNCA se guarda en el repositorio.
     cliente.json = documento clientesAprob/<pid> del tablero: {contenido, etapa, aprobadoEn, …}.
   Abre p/<carpeta>/datos.enc, reemplaza las secciones con el contenido aprobado (cliente.js) y lo vuelve a cifrar.
   Proyecto nuevo (29-11-2026): agregar la palabra «nuevo» al final crea la carpeta del proyecto con el contenido aprobado
   (solo si no existe). Sin ella, un proyecto que no existe es un error: así una llave equivocada no crea carpetas sueltas.
   Imágenes nuevas (29-11-2026): tercer argumento opcional, una carpeta con los archivos bajados del tablero, cada uno
   con nombre <assetId>.<ext>. Por cada imagen de cliente.json «imagenes» que el contenido aprobado usa y la app no tiene,
   la cifra con la llave del proyecto y la agrega. No borra imágenes ni toca el resto del sitio. Se niega si hay montos, si falta el nombre o si no es una aprobación. */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const [,,fClave,fCli,dImg0,modo0]=process.argv;
// «nuevo» (como tercer o cuarto argumento) permite CREAR el proyecto en el sitio si su carpeta no existe todavía.
const esNuevo=dImg0==='nuevo'||modo0==='nuevo',dImg=dImg0==='nuevo'?(modo0||''):dImg0;
if(!fClave||!fCli){console.error('Uso: node herramientas/republicar.js clave.json cliente.json');process.exit(2)}
const R=path.join(__dirname,'..'),rc=path.resolve(fClave);
if(rc.startsWith(path.resolve(R)+path.sep)){console.error('La clave no puede estar dentro del repositorio.');process.exit(2)}
const clave=JSON.parse(fs.readFileSync(fClave,'utf8')),cli=JSON.parse(fs.readFileSync(fCli,'utf8'));
if(!/^[0-9a-f]{24}$/.test(clave.carpeta||'')||!/^[0-9a-f]{64}$/.test(clave.llave||''))throw new Error('clave.json no tiene carpeta y llave válidas');
if(!cli.aprobadoEn||!cli.contenido)throw new Error('cliente.json no es una aprobación (debe ser clientesAprob/<pid>)');
const llave=Buffer.from(clave.llave,'hex'),f=path.join(R,'p',clave.carpeta,'datos.enc');
const existe=fs.existsSync(f);
if(!existe&&!esNuevo)throw new Error('No existe la carpeta del proyecto en el sitio. Si es un proyecto que nunca se ha publicado, corre la herramienta con «nuevo».');
if(existe&&esNuevo)throw new Error('El proyecto ya existe en el sitio: corre la herramienta sin «nuevo».');
let d;
if(existe){const b=fs.readFileSync(f),dc=crypto.createDecipheriv('aes-256-gcm',llave,b.subarray(0,12));dc.setAuthTag(b.subarray(b.length-16));
  d=JSON.parse(Buffer.concat([dc.update(b.subarray(12,b.length-16)),dc.final()]).toString('utf8'))}
else{if(!cli.pid)throw new Error('La aprobación no trae el pid del proyecto');d=require('./cliente.js').plantilla(cli);fs.mkdirSync(path.dirname(f),{recursive:true})}
if(cli.pid&&d.pid&&cli.pid!==d.pid)throw new Error('La aprobación es de otro proyecto ('+cli.pid+' ≠ '+d.pid+')');
const antes=d.html;
// Imágenes nuevas: solo las que el contenido aprobado usa y la app todavía no tiene.
const cl=require('./cliente.js'),nuevas=[];
if(!d.archivos)d.archivos={};
{const subidas={};(Array.isArray(cli.imagenes)?cli.imagenes:[]).forEach(x=>{if(x&&x.archivo)subidas[x.archivo]=x});
 const dest=path.dirname(f);let n=0;Object.values(d.archivos).forEach(id=>{const m=/^f(\d+)$/.exec(id);if(m)n=Math.max(n,+m[1])});
 for(const a of cl.usadas(cli.contenido)){if(d.archivos[a])continue;const x=subidas[a];
  if(!x)continue;   // cliente.js avisa si falta
  if(!/^[\w.-]+\.(jpe?g|png)$/i.test(a))throw new Error('Nombre de imagen no válido: '+a);
  if(!/^[0-9a-f]{32}$/.test(x.assetId||''))throw new Error('La imagen «'+a+'» no tiene un archivo válido en el tablero');
  if(!dImg)throw new Error('Falta la carpeta con las imágenes bajadas del tablero (tercer argumento): se necesita «'+a+'»');
  const arch=fs.readdirSync(dImg).find(z=>z===x.assetId||z.startsWith(x.assetId+'.'));
  if(!arch)throw new Error('No está en la carpeta de imágenes el archivo '+x.assetId+' («'+a+'»)');
  const buf=fs.readFileSync(path.join(dImg,arch)),jpg=buf[0]===0xFF&&buf[1]===0xD8,png=buf[0]===0x89&&buf[1]===0x50;
  if(!(jpg||png))throw new Error('«'+a+'» no es una imagen JPG ni PNG');
  if(/\.png$/i.test(a)!==png)throw new Error('«'+a+'»: la extensión no corresponde al tipo de imagen');
  if(buf.length>8e6)throw new Error('«'+a+'» pesa más de 8 MB');
  const id='f'+String(++n).padStart(2,'0'),iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',llave,iv);
  fs.writeFileSync(path.join(dest,id+'.enc'),Buffer.concat([iv,c.update(buf),c.final(),c.getAuthTag()]));d.archivos[a]=id;nuevas.push(a)}}
// Look propio del proyecto (29-11-2026): herramientas/temas/<pid>.css, si existe. Solo estilos, con imágenes incrustadas (data:).
{const ft=path.join(__dirname,'temas',String(d.pid||'')+'.css');
 if(/^[\w-]+$/.test(String(d.pid||''))&&fs.existsSync(ft)){const t=fs.readFileSync(ft,'utf8');
  if(/@import|<|url\((?!"data:image\/svg\+xml,)/i.test(t))throw new Error('El tema del proyecto trae algo que no es estilo propio (enlace externo o marcas)');
  d.tema=t}}
cl.aplicarCliente(d,cli);
const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',llave,iv);
fs.writeFileSync(f,Buffer.concat([iv,c.update(Buffer.from(JSON.stringify(d),'utf8')),c.final(),c.getAuthTag()]));
console.log('OK · '+d.nombre+' · '+(existe?'':'proyecto creado en la app · ')+(antes===d.html?'sin cambios de contenido':'contenido actualizado')+' · '+(nuevas.length?nuevas.length+' imagen(es) nueva(s): '+nuevas.join(', ')+' · ':'')+'publicado '+d.actualizado);
