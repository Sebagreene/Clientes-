/* App de clientes · publicar el contenido aprobado sin rearmar el sitio (28-11-2026).
   Uso:  node herramientas/republicar.js <clave.json> <cliente.json>
     clave.json   = documento clientesClave/<pid> del tablero: {carpeta, llave} (llave AES-256 en hexadecimal). NUNCA se guarda en el repositorio.
     cliente.json = documento clientesAprob/<pid> del tablero: {contenido, etapa, aprobadoEn, …}.
   Abre p/<carpeta>/datos.enc, reemplaza las secciones con el contenido aprobado (cliente.js) y lo vuelve a cifrar.
   No toca las imágenes ni el resto del sitio. Se niega si hay montos, si falta el nombre o si no es una aprobación. */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const [,,fClave,fCli]=process.argv;
if(!fClave||!fCli){console.error('Uso: node herramientas/republicar.js clave.json cliente.json');process.exit(2)}
const R=path.join(__dirname,'..'),rc=path.resolve(fClave);
if(rc.startsWith(path.resolve(R)+path.sep)){console.error('La clave no puede estar dentro del repositorio.');process.exit(2)}
const clave=JSON.parse(fs.readFileSync(fClave,'utf8')),cli=JSON.parse(fs.readFileSync(fCli,'utf8'));
if(!/^[0-9a-f]{24}$/.test(clave.carpeta||'')||!/^[0-9a-f]{64}$/.test(clave.llave||''))throw new Error('clave.json no tiene carpeta y llave válidas');
if(!cli.aprobadoEn||!cli.contenido)throw new Error('cliente.json no es una aprobación (debe ser clientesAprob/<pid>)');
const llave=Buffer.from(clave.llave,'hex'),f=path.join(R,'p',clave.carpeta,'datos.enc');
if(!fs.existsSync(f))throw new Error('No existe la carpeta del proyecto en el sitio');
const b=fs.readFileSync(f),dc=crypto.createDecipheriv('aes-256-gcm',llave,b.subarray(0,12));dc.setAuthTag(b.subarray(b.length-16));
const d=JSON.parse(Buffer.concat([dc.update(b.subarray(12,b.length-16)),dc.final()]).toString('utf8'));
if(cli.pid&&d.pid&&cli.pid!==d.pid)throw new Error('La aprobación es de otro proyecto ('+cli.pid+' ≠ '+d.pid+')');
const antes=d.html;
require('./cliente.js').aplicarCliente(d,cli);
const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',llave,iv);
fs.writeFileSync(f,Buffer.concat([iv,c.update(Buffer.from(JSON.stringify(d),'utf8')),c.final(),c.getAuthTag()]));
console.log('OK · '+d.nombre+' · '+(antes===d.html?'sin cambios de contenido':'contenido actualizado')+' · publicado '+d.actualizado);
