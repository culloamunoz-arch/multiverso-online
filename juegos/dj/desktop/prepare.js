// Copia los archivos de la app web (carpeta superior) a ./app para empaquetarlos.
const fs=require('fs'),path=require('path');
const src=path.join(__dirname,'..'),dst=path.join(__dirname,'app');
fs.rmSync(dst,{recursive:true,force:true});fs.mkdirSync(dst,{recursive:true});
for(const f of ['index.html','pulse.js','pulse.css','route.js','keys.js','extras.css']){
  fs.copyFileSync(path.join(src,f),path.join(dst,f));
}
console.log('app/ lista');
