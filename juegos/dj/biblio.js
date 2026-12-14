/* DECKS · Tu biblioteca: etiquetas, BPM y grid corregibles, y la Academia con tus temas. */
(()=>{
'use strict';
const q=s=>document.querySelector(s);
const {users:U,LS,esc,parseCam,parseMusicalKey,camScore,DIRS,rawBlob,saveRec,updUser,dbForm,idbPutMany,libLoad,enqueue,addUserFile,renderLoaderLib}=PULSE.bib;
const dec=(b,enc)=>new TextDecoder(enc).decode(b);

/* ---------- etiquetas (ID3 en MP3/AIFF, comentarios en FLAC): solo lee ---------- */
const leer=async(blob,pos,len)=>new Uint8Array(await blob.slice(pos,pos+len).arrayBuffer());
const u32=(b,i)=>((b[i]<<24)>>>0)+(b[i+1]<<16)+(b[i+2]<<8)+b[i+3];
const le32=(b,i)=>((b[i+3]<<24)>>>0)+(b[i+2]<<16)+(b[i+1]<<8)+b[i];
const seguro=(b,i)=>(b[i]<<21)|(b[i+1]<<14)|(b[i+2]<<7)|b[i+3];
function texto(b){
 const enc=b[0],d=b.subarray(1);
 const s=enc===1?dec(d,d[0]===0xFE?'utf-16be':'utf-16le'):enc===2?dec(d,'utf-16be'):dec(d,enc===3?'utf-8':'latin1');
 return s.replace(/^﻿/,'').replace(/\0+$/,'').trim();
}
const ID3={TBPM:'bpm',TKEY:'key',TCON:'genre'};
async function id3(blob,pos){
 const h=await leer(blob,pos,10);if(h.length<10||dec(h.subarray(0,3),'latin1')!=='ID3')return{};
 const tag=await leer(blob,pos,Math.min(8*1024*1024,10+seguro(h,6))),v=tag[3],out={};let i=10;
 while(i+10<=tag.length&&tag[i]){
  const id=dec(tag.subarray(i,i+4),'latin1'),n=v>=4?seguro(tag,i+4):u32(tag,i+4);if(n<=0||i+10+n>tag.length)break;
  if(ID3[id])out[ID3[id]]=texto(tag.subarray(i+10,i+10+n));i+=10+n;
 }
 return out;
}
async function tags(blob){
 try{
  const h=await leer(blob,0,12),m=dec(h.subarray(0,4),'latin1');
  if(m.startsWith('ID3'))return await id3(blob,0);
  if(m==='FORM'){let p=12;for(let n=0;n<64;n++){const c=await leer(blob,p,8);if(c.length<8)break;const len=u32(c,4);if(dec(c.subarray(0,4),'latin1')==='ID3 ')return await id3(blob,p+8);p+=8+len+(len&1);}return{};}
  if(m==='fLaC'){let p=4;for(let n=0;n<64;n++){const b=await leer(blob,p,4);if(b.length<4)break;const len=(b[1]<<16)+(b[2]<<8)+b[3];
    if((b[0]&127)===4){const d=await leer(blob,p+4,len),out={};let i=4+le32(d,0),cuantos=le32(d,i);i+=4;
     while(cuantos--&&i+4<=d.length){const l=le32(d,i);i+=4;const s=dec(d.subarray(i,i+l),'utf-8');i+=l;const eq=s.indexOf('=');
      const k={BPM:'bpm',INITIALKEY:'key',KEY:'key',GENRE:'genre'}[s.slice(0,eq).toUpperCase()];if(k)out[k]=s.slice(eq+1).trim();}
     return out;}
    if(b[0]&128)break;p+=4+len;}}
 }catch(e){}
 return{};
}
/* el género de la etiqueta se guarda completo en rec.gen; rec.genre queda en las categorías de DECKS */
function cajon(g){
 const l=String(g).toLowerCase();
 for(const [re,c] of [[/deep house|organic/,'Deep House'],[/tech ?house|minimal|deep tech/,'Tech House'],[/melodic|progressive/,'Progressive'],[/techno/,'Techno'],[/disco|indie dance/,'Disco'],[/trance/,'Trance'],
  [/hip|rap|r&b|trap/,'Hip-Hop'],[/edm|electro|big room|dubstep/,'EDM'],[/house|afro/,'House']])if(re.test(l))return c;
 return 'Open Format';
}
const tono=k=>parseCam(k)||parseMusicalKey(k);
function aplicar(rec,t){
 if(t.genre&&!rec.genreMan){rec.gen=t.genre;rec.genre=cajon(t.genre);}
 const c=t.key&&tono(t.key);if(c&&!rec.camMan)rec.cam=c;
 const b=parseFloat(t.bpm);
 if(b>=50&&b<=220&&rec.src!=='manual'){
  if(rec.bpm&&Math.abs(rec.bpm-b)>0.05){rec.duda=Math.abs(rec.bpm-b)>1&&Math.abs(rec.bpm*2-b)>2&&Math.abs(rec.bpm/2-b)>1;rec.fbOk=false;}
  else if(!rec.fb)rec.fbOk=false;
  rec.bpm=b;rec.src='etiqueta';
 }
 rec.tagged=1;
}
/* la app de Mac lee las etiquetas sin abrir el audio completo */
let nativas=null;
function mapaNativo(){
 if(!(window.DECKSNATIVE&&DECKSNATIVE.libTags))return Promise.resolve(null);
 return nativas||(nativas=DECKSNATIVE.libTags().then(r=>new Map((r||[]).map(t=>[t.path,t]))).catch(()=>null));
}
async function etiquetar(rec,blob){
 if(!rec||rec.demo||rec.tagged)return rec;
 const m=rec.disk?await mapaNativo():null;let t=m&&m.get(rec.disk);
 if(!t||t.genre===undefined){if(!blob&&(rec.blob||rec.fs))blob=await rawBlob(rec).catch(()=>null);if(blob)t=await tags(blob);}
 if(t){aplicar(rec,t);await saveRec(rec);}
 return rec;
}
let leyendo=null;
function etiquetarTodo(){
 return leyendo||(leyendo=(async()=>{
  const faltan=U().filter(u=>!u.tagged),m=await mapaNativo(),hechos=[];
  for(const u of faltan){
   let t=m&&u.disk&&m.get(u.disk);if(!t&&(u.blob||(u.fs&&DIRS[u.fs]&&DIRS[u.fs].ok))){const b=await rawBlob(u).catch(()=>null);if(b)t=await tags(b);}
   if(t){aplicar(u,t);hechos.push(u);}
  }
  if(hechos.length){await idbPutMany(hechos.map(dbForm));renderLoaderLib();}
  leyendo=null;return hechos.length;
 })());
}

/* ---------- fase del grid para un BPM conocido ---------- */
function fase(pk,sr,bpm){
 if(!pk||!bpm)return 0;
 const fps=sr/pk.hop,n=pk.n,o=new Float32Array(n);
 for(let i=1;i<n;i++)o[i]=Math.max(0,pk.low[i]-pk.low[i-1])+0.3*Math.max(0,pk.full[i]-pk.full[i-1]);
 const P=fps*60/bpm,nb=Math.floor((n-P)/P);let mejor=-1,f=0;
 for(let ph=0;ph<P;ph++){let s=0;for(let k=0;k<nb;k++)s+=o[Math.round(ph+k*P)]||0;if(s>mejor){mejor=s;f=ph;}}
 return f/fps;
}
/* 'ok' si el BPM viene de tus etiquetas o lo corregiste; si no, conviene revisarlo */
const fiable=r=>r.demo||r.src==='manual'||(r.src==='etiqueta'&&!r.duda);
const estado=r=>r.src==='manual'?'corregido por ti':r.src==='etiqueta'?(r.duda?'la etiqueta y el análisis no coinciden':'según la etiqueta'):'estimado por DECKS';

/* ---------- corregir BPM y grid ---------- */
let gDeck=null,taps=[];
function ponerGrid(d,bpm,fb){
 if(!(bpm>=50&&bpm<=220))return;
 const bar=240/bpm;d.bpm=Math.round(bpm*100)/100;d.firstBeat=((fb%bar)+bar)%bar;d.ui();
 const id=d.meta&&d.meta.libId;
 if(d.meta){d.meta.bpm=d.bpm;d.meta.firstBeat=d.firstBeat;}
 if(id)updUser(id,{bpm:d.bpm,fb:d.firstBeat,fbOk:true,src:'manual',duda:false});
 pintarGrid();marcar(d);
}
function pintarGrid(){
 const p=q('#gridPan');if(!p||p.hidden||!gDeck)return;
 const d=gDeck,r=d.meta&&d.meta.libId?U().find(u=>u.id===d.meta.libId):{demo:true};
 q('#gdT').textContent=`Grid del deck ${d.id} · ${d.loaded?d.meta.title:'vacío'}`;
 q('#gdBpm').textContent=d.bpm?d.bpm.toFixed(2):'—';
 q('#gdE').textContent=r?(r.demo?'Tema demo: el cambio vale solo por ahora.':'BPM '+estado(r)+'.'):'';
}
function grid(d){
 if(!d.loaded)return toast('Carga un tema en el deck '+d.id,1800);
 let p=q('#gridPan');
 if(!p){p=document.createElement('div');p.id='gridPan';p.className='flot';document.body.appendChild(p);
  p.innerHTML=`<div class="flotT"><b id="gdT"></b><button data-g="x" aria-label="Cerrar">✕</button></div>
  <div class="gdB"><b id="gdBpm"></b> BPM <small id="gdE"></small></div>
  <div class="flotF"><button data-g="-1">−1</button><button data-g="-.1">−0,1</button><button data-g=".1">+0,1</button><button data-g="1">+1</button><button data-g="/2">÷2</button><button data-g="x2">×2</button><button data-g="tap">TAP</button></div>
  <div class="flotF"><button data-g="izq">◀ grid</button><button data-g="uno">El 1 está aquí</button><button data-g="der">grid ▶</button></div>
  <p class="flotP">Deja las líneas verdes justo sobre los bombos del «1». Se guarda con el tema.</p>`;
  p.addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(!b)return;const g=b.dataset.g,d=gDeck;
   if(g==='x'){p.hidden=true;return;}if(!d.loaded)return;
   if(g==='tap'){const t=performance.now();if(taps.length&&t-taps[taps.length-1]>2000)taps=[];taps.push(t);if(taps.length>=8){const n=taps.length-1,v=60000*n/(taps[n]-taps[0]);ponerGrid(d,Math.round(v*10)/10,d.firstBeat);}else toast(`Sigue el bombo: ${taps.length} de 8`,900);}
   else if(g==='uno')ponerGrid(d,d.bpm,d.posEst()/d.sr);
   else if(g==='izq'||g==='der')ponerGrid(d,d.bpm,d.firstBeat+(g==='izq'?-0.01:0.01));
   else ponerGrid(d,g==='/2'?d.bpm/2:g==='x2'?d.bpm*2:d.bpm+parseFloat(g),d.firstBeat);});
 }
 gDeck=d;taps=[];p.hidden=false;pintarGrid();
}
function marcar(d){
 const b=q(`#deck${d.id} .gridb`);if(!b)return;
 const r=d.meta&&d.meta.libId&&U().find(u=>u.id===d.meta.libId),duda=!!(r&&!fiable(r));
 b.textContent=duda?'GRID ⚠':'GRID';b.classList.toggle('duda',duda);
 b.title=duda?'BPM '+estado(r)+': revísalo':'Corregir BPM y grid';
}

/* ---------- la Academia con tus temas ---------- */
/* cada lección usa temas demo como “papeles”; rel dice cuánto deben parecerse B y A */
const PAPELES={
 'La tornamesa':{A:'d2'},'El mezclador':{A:'d2'},'Contar beats y frases':{A:'d2'},'Hot cues y loops':{A:'d2'},
 'El compás de 4/4':{A:'d2'},'Graves, medios y agudos':{A:'d2'},'La frase de 8 compases':{A:'d2'},'Las partes de un tema':{A:'d2'},
 'El pulso y el tempo':{A:'d2',B:'d4',rel:'media'},'SYNC: tu red de seguridad':{A:'d1',B:'d4',rel:'media'},
 'Igualar el tempo a oído':{A:'d2',B:'d3',rel:'cerca'},'Corregir la fase con el jog':{A:'d2',B:'d3',rel:'cerca'},
 'Tu primera transición':{A:'d2',B:'d3',rel:'armonico'},'Filtro y efectos en la transición':{A:'d2',B:'d3',rel:'armonico'},
 'Mezcla armónica':{A:'d2',B:'d3',C:'d1',rel:'armonico'},'Desafío: mezcla a ciegas':{A:'d1',B:'d4',rel:'lejos'},
};
const REL={cerca:[0.004,0.03],media:[0.02,0.06],lejos:[0.03,0.08],armonico:[0,0.03],
 d2:[0.008,0.022],d5:[0.03,0.05],d10:[0.07,0.11],d20:[0.14,0.3],doble:[0,0.06],igual:[0,0.03],mas2:[0,0.04],choque:[0,0.04]};
const gap=(a,b,rel)=>rel==='doble'?Math.min(Math.abs(b*2-a),Math.abs(b-a*2))/a:Math.abs(b-a)/a;
function calza(a,b,rel){
 if(rel===null)return true;
 const [lo,hi]=REL[rel]||REL.cerca,g=gap(a.bpm,b.bpm,rel);
 if(g<lo||g>hi)return false;
 if(rel!=='armonico'&&rel!=='mas2'&&rel!=='choque')return true;
 if(!a.cam||!b.cam)return false;
 if(rel==='mas2')return (parseInt(a.cam)+1)%12+1===parseInt(b.cam)&&a.cam.slice(-1)===b.cam.slice(-1);
 return rel==='choque'?camScore(a.cam,b.cam).s<50:camScore(a.cam,b.cam).s>=85;
}
const choca=(a,c)=>!!a.cam&&!!c.cam&&gap(a.bpm,c.bpm)<=0.05&&camScore(a.cam,c.cam).s<50;
const reproducible=u=>u.hasAudio!==false&&!u.bad&&u.bpm>0&&!!(u.blob||u.disk||(u.fs&&DIRS[u.fs]&&DIRS[u.fs].ok));
const mios=()=>U().filter(reproducible);
const demos=()=>DEMOS.filter(d=>d.style!=='scratch').map(d=>({id:d.id,demo:true,title:d.title,genre:d.genre,bpm:d.bpm,cam:parseCam(d.key)}));
/* los estilos marcados con ★ en estilos.js van primero */
const favorito=x=>window.ESTILOS&&ESTILOS.favorito(x)?1:0;
function alAzar(l){
 const pref=l.filter(favorito),buenos=(pref.length?pref:l).filter(fiable),f=buenos.length?buenos:pref.length?pref:l;
 return f[Math.floor(Math.random()*f.length)];
}
/* elige A (y B, y C) que cumplan la relación; null si no hay */
function elegir(rel,pA,pB,conC,conB){
 const orden=pA.slice().sort(()=>Math.random()-0.5),fuertes=orden.filter(fiable).concat(orden.filter(x=>!fiable(x)));
 fuertes.sort((x,y)=>favorito(y)-favorito(x));
 for(const a of fuertes.slice(0,400)){
  if(!conB)return{A:a};
  const bs=pB.filter(b=>b.id!==a.id&&calza(a,b,rel));if(!bs.length)continue;
  const b=alAzar(bs);if(!conC)return{A:a,B:b};
  const cs=pB.filter(c=>c.id!==a.id&&c.id!==b.id&&choca(a,c));if(cs.length)return{A:a,B:b,C:alAzar(cs)};
 }
 return null;
}
const EJ={sel:{},lec:null,src:'demo',saltos:0};
const fuente=t=>(LS.get('dj_ej_src',{}))[t]||'demo';
const item=id=>U().find(u=>u.id===id)||demos().find(d=>d.id===id);
function fijar(sel){
 EJ.sel=sel;window.EJSUB={};const P=PAPELES[EJ.lec];
 for(const r of ['A','B','C'])if(P[r]&&sel[r]&&!sel[r].demo)EJSUB[P[r]]=sel[r].id;
}
/* prepara la selección según la fuente; avisa si tu biblioteca no alcanza */
async function armar(src){
 const P=PAPELES[EJ.lec],demo=()=>({A:item(P.A),B:P.B&&item(P.B),C:P.C&&item(P.C)});
 EJ.src=src;EJ.aviso='';
 if(src==='demo'){fijar(demo());return;}
 await etiquetarTodo();
 const lib=mios();let s=null;
 if(src==='mio')s=elegir(P.rel,lib,lib,!!P.C,!!P.B);
 else if(!P.B){const a=alAzar(lib);s=a?{A:a}:null;}
 else s=elegir(P.rel,lib,demos(),!!P.C,true); // mixto: A es tuyo y los demás, demos
 if(!s){EJ.src='demo';EJ.aviso=lib.length?'Tu biblioteca no tiene temas que calcen con este ejercicio: uso las demos.':'Todavía no tienes temas con audio y BPM. Impórtalos en 🧠 Pulse → Biblioteca: por ahora uso las demos.';s=demo();}
 fijar(s);
}
async function cargar(){
 const P=PAPELES[EJ.lec];if(!P||!ctx)return;
 for(const r of ['A','B']){const it=EJ.sel[r];if(!P[r]||!it)continue;const d=r==='A'?A:B;
  if(d.loaded&&d.meta.id===it.id)continue;
  if(d.playing)d.togglePlay();
  if(it.demo)await loadDemoBase(d,it.id);else await libLoad(d,it);}
}
const info=it=>`${esc(it.title)} · ${Math.round(it.bpm*10)/10}${it.cam?' · '+it.cam:''}${fiable(it)?'':' ⚠'}`;
function fila(){
 let f=q('#ejRow');const P=LES!=null&&PAPELES[LESSONS[LES].t];
 if(!P){if(f)f.hidden=true;return;}
 if(!f){f=document.createElement('div');f.id='ejRow';q('#lessonCard .lcBtns').before(f);
  f.addEventListener('change',async e=>{if(e.target.id!=='ejSrc')return;const m=LS.get('dj_ej_src',{});m[EJ.lec]=e.target.value;LS.set('dj_ej_src',m);await armar(e.target.value);await cargar();renderLesson();});
  f.addEventListener('click',async e=>{const b=e.target.closest('[data-r]');if(b)return abrirElegir(b.dataset.r);if(e.target.id==='ejOtros'){await armar(EJ.src);await cargar();renderLesson();}});}
 f.hidden=false;
 const roles=['A','B','C'].filter(r=>P[r]&&EJ.sel[r]);
 f.innerHTML=`<label>Temas <select id="ejSrc"><option value="demo">Demos</option><option value="mio">Mi biblioteca</option><option value="mixto">Mixto</option></select></label>${EJ.src!=='demo'?'<button id="ejOtros">Otros</button>':''}
  ${roles.map(r=>`<button class="ejT" data-r="${r}"><b>${r}</b> ${info(EJ.sel[r])}</button>`).join('')}
  ${EJ.aviso?`<p class="flotP">${EJ.aviso}</p>`:roles.some(r=>!fiable(EJ.sel[r]))?'<p class="flotP">⚠ BPM sin confirmar: revísalo con el botón GRID del deck, o la evaluación puede fallar.</p>':''}`;
 q('#ejSrc').value=EJ.src;
}
function abrirElegir(rol){
 let p=q('#ejPick');
 if(!p){p=document.createElement('div');p.id='ejPick';p.className='flot alto';document.body.appendChild(p);}
 const P=PAPELES[EJ.lec],a=EJ.sel.A;
 const sirve=x=>rol==='A'||!a?true:rol==='C'?choca(a,x):calza(a,x,P.rel);
 const todos=mios().concat(demos()).sort((x,y)=>(sirve(y)?1:0)-(sirve(x)?1:0)||(rol==='A'?String(x.title).localeCompare(y.title):gap(a.bpm,x.bpm)-gap(a.bpm,y.bpm)));
 p.hidden=false;
 p.innerHTML=`<div class="flotT"><b>Tema para el deck ${rol==='C'?'B (el que choca)':rol}</b><button data-x>✕</button></div><input id="ejBusca" placeholder="Buscar"><div class="ejLista"></div>`;
 const lista=()=>{const t=q('#ejBusca').value.toLowerCase();p.querySelector('.ejLista').innerHTML=todos.filter(x=>!t||String(x.title+' '+(x.artist||'')).toLowerCase().includes(t)).slice(0,80)
   .map(x=>`<button data-id="${esc(x.id)}" class="${sirve(x)?'':'no'}">${info(x)}${x.demo?' <small>demo</small>':''}</button>`).join('')||'<p class="flotP">Sin resultados.</p>';};
 lista();q('#ejBusca').oninput=lista;
 p.onclick=async e=>{if(e.target.hasAttribute('data-x')){p.hidden=true;return;}const b=e.target.closest('[data-id]');if(!b)return;p.hidden=true;
  const s=Object.assign({},EJ.sel);s[rol]=item(b.dataset.id);
  if(EJ.src==='demo'&&!s[rol].demo){EJ.src='mio';const m=LS.get('dj_ej_src',{});m[EJ.lec]='mio';LS.set('dj_ej_src',m);}
  fijar(s);EJ.aviso=sirve(s[rol])?'':'Ese tema no cumple lo que pide el ejercicio; puede que no puedas completarlo.';await cargar();renderLesson();};
}
/* los textos de la lección nombran las demos: se cambian por tus temas */
function textos(){
 const P=PAPELES[EJ.lec];if(!P||EJ.src==='demo')return;
 const pares=[];
 for(const r of ['A','B','C']){const it=EJ.sel[r],o=P[r]&&item(P[r]);if(!it||!o||it.id===o.id)continue;
  pares.push([new RegExp('[“«]?'+o.title+'[”»]?( \\([^)]*\\))?','g'),`«${esc(it.title)}» (${Math.round(it.bpm)} BPM${it.cam?', '+it.cam:''})`]);}
 const a=EJ.sel.A,b=EJ.sel.B;
 if(b)pares.push([/B está a \d+ BPM y A a \d+: tienes que (bajarle|subirle) el pitch a B/,`B está a ${b.bpm.toFixed(1)} BPM y A a ${a.bpm.toFixed(1)}: tienes que ${b.bpm>a.bpm?'bajarle':'subirle'} el pitch a B`],
  [/hacia arriba \(−\)/,b.bpm>a.bpm?'hacia arriba (−)':'hacia abajo (+)'],[/Mezcla armónica: .*$/,'Mira las tonalidades arriba: si son vecinas en Camelot, puedes mezclar largo.']);
 pares.push([/Escucha cómo en el compás 9 se abren los hi-hats y en el 17 entra el bajo: cambios de frase\./,'Escucha qué cambia en los compases 9 y 17: son comienzos de frase.'],[/ \(124 BPM\)| \(128 BPM\)/g,'']);
 for(const el of [q('#lcIntro'),q('#lcTip'),q('#lcStep span'),...document.querySelectorAll('#lcSteps li')]){if(!el)continue;let h=el.innerHTML;for(const [re,v] of pares)h=h.replace(re,v);if(h!==el.innerHTML)el.innerHTML=h;}
}
/* registro de lo practicado: lección, temas, estilos y puntaje */
function anotar(extra){
 const h=LS.get('dj_ej',[]),temas=Object.values(EJ.sel).filter(Boolean);
 h.push(Object.assign({l:EJ.lec,t:Date.now(),src:EJ.src,temas:temas.map(x=>x.title),estilos:[...new Set(temas.map(x=>x.gen||x.genre).filter(Boolean))],puntaje:Math.max(0,100-EJ.saltos*20)},extra||{}));
 LS.set('dj_ej',h.slice(-300));
}

let loadDemoBase=null;
function init(){
 loadDemoBase=window.loadDemo;
 /* dentro de “Preparar decks”, cada demo se cambia por el tema elegido */
 window.loadDemo=async(d,id)=>{const sub=EJ.preparando&&window.EJSUB&&EJSUB[id];const it=sub&&item(sub);return it?libLoad(d,it):loadDemoBase(d,id);};
 const start=window.startLesson;
 window.startLesson=function(i){
  const L=LESSONS[i],P=L&&PAPELES[L.t];EJ.lec=L&&L.t;EJ.saltos=0;EJ.sel={};EJ.aviso='';window.EJSUB={};
  if(P&&!L._ej&&L.prep){const base=L.prep;L._ej=1;L.prep=async()=>{if(window.DEMO&&DEMO.state.on){window.EJSUB={};return base();}
    if(EJ.src!=='demo')await cargar();EJ.preparando=true;try{await base();}finally{EJ.preparando=false;}};}
  if(P){EJ.src=fuente(L.t);EJ.sel={A:item(P.A),B:P.B&&item(P.B),C:P.C&&item(P.C)};}
  start(i);
  if(P&&EJ.src!=='demo')armar(EJ.src).then(cargar).then(()=>renderLesson());
 };
 const render=window.renderLesson;
 window.renderLesson=function(){render();fila();textos();};
 const guardar=window.saveProg;
 window.saveProg=function(){guardar();if(LES!=null&&LSTEP>=LESSONS[LES].steps.length){const x=window.MEZCLA&&MEZCLA.ultimo();anotar(x?{puntaje:x.total,detalle:x}:null);}};
 q('#lcSkip').addEventListener('click',()=>EJ.saltos++,true);
 /* etiquetas al cargar y grid por deck */
 const onLoad=PULSE.onLoad;PULSE.onLoad=d=>{onLoad(d);marcar(d);setTimeout(()=>marcar(d),400);pintarGrid();};
 for(const d of [A,B]){const caja=q(`#deck${d.id} .dbpm`);if(!caja)continue;const b=document.createElement('button');b.className='gridb';b.textContent='GRID';b.addEventListener('click',()=>grid(d));caja.appendChild(b);}
}
window.BIBLIO={lib:PULSE.bib,tags,cajon,aplicar,etiquetar,etiquetarTodo,fase,fiable,estado,grid,ponerGrid,elegir,calza,gap,mios,demos,anotar,EJ,PAPELES};
init();
})();
