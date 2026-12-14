// Copia los archivos de la app web (carpeta superior) a ./app para empaquetarlos.
const fs=require('fs'),path=require('path');
const src=path.join(__dirname,'..'),dst=path.join(__dirname,'app');
fs.rmSync(dst,{recursive:true,force:true});fs.mkdirSync(dst,{recursive:true});
for(const f of ['index.html','pulse.js','pulse.css','route.js','keys.js','size.js','smart.js','assist.js','session.js','demo.js','onda.js','teoria.js','controladoras.js','monitor.js','biblio.js','mezcla.js','estilos.js','logo.svg','extras.css']){
  fs.copyFileSync(path.join(src,f),path.join(dst,f));
}
fs.cpSync(path.join(src,'fonts'),path.join(dst,'fonts'),{recursive:true});
fs.copyFileSync(path.join(src,'..','..','version.json'),path.join(dst,'version.json'));
console.log('app/ lista');
