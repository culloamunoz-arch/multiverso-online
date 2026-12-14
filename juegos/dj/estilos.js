/* DECKS · Tus estilos: cuánto tienes de cada género, su teoría y ejercicios con tus temas. */
(()=>{
'use strict';
const q=s=>document.querySelector(s);
const {LS,esc,updUser}=PULSE.bib;

/* el orden fija la posición de cada lección en el progreso guardado: agregar solo al final.
   patrón: 16 semicorcheas de un compás; B bombo, C caja o clap, H platillo */
const FICHAS=[
 {id:'tech',n:'Tech House / Minimal',re:/tech ?house|minimal|deep tech/i,bpm:[123,130],demo:'d3',B:'x...x...x...x...',C:'....x.......x...',H:'..x...x...x...x.',
  forma:'Frases de 16 y 32 compases. Pocos elementos; los cambios son sutiles: entra o sale una percusión.',entrar:'Sobre la intro o cualquier tramo de solo ritmo.',salir:'Durante la salida o un break corto.',
  tono:'El bajo es el protagonista y las notas pesan menos: la tonalidad perdona más.',eq:'Cambia graves en un solo golpe, en el «1» de la frase. Mezclas largas de 16 a 64 compases.'},
 {id:'prog',n:'Progressive House',re:/progressive/i,not:/melodic/i,bpm:[120,126],demo:'d7',B:'x...x...x...x...',C:'....x.......x...',H:'..x...x...x...x.',
  forma:'Construcción lenta en frases de 32 compases, con un break largo y melódico.',entrar:'Sobre la intro, apenas termina el drop del que suena.',salir:'En la salida larga; evita cortar el break.',
  tono:'Muy melódico: mezcla en claves vecinas (Camelot ±1 o relativa).',eq:'Transiciones largas. Sube los medios del que entra de a poco y cambia graves tarde.'},
 {id:'melodic',n:'Melodic House & Techno',re:/melodic/i,bpm:[120,126],demo:'d7',B:'x...x...x...x...',C:'....x.......x...',H:'..x...x...x...x.',
  forma:'Intro rítmica, break emotivo, subida y drop. Frases de 16 y 32 compases.',entrar:'Intro del nuevo sobre la salida del que suena.',salir:'Antes del break del siguiente: dos melodías encima suelen chocar.',
  tono:'La armonía manda: respeta Camelot; si chocan, mezcla solo en tramos de percusión.',eq:'Deja los medios de un solo tema arriba cuando los dos tengan melodía.'},
 {id:'techno',n:'Techno (Peak Time)',re:/techno/i,bpm:[128,136],demo:'d4',B:'x...x...x...x...',C:'....x.......x...',H:'..x...x...x...x.',
  forma:'Bloques de 16 compases, repetitivos e intensos, con breaks de tensión.',entrar:'En cualquier comienzo de frase: casi siempre hay ritmo parejo.',salir:'Saca el que se va tras el drop del que entra.',
  tono:'Poca armonía: lo que choca son los bombos y los graves.',eq:'Graves de uno solo, siempre. Usa filtro y Beat FX para crear tensión.'},
 {id:'indie',n:'Indie Dance',re:/indie dance/i,bpm:[116,126],demo:'d6',B:'x...x...x...x...',C:'....x.......x...',H:'..x...x...x.x.x.',
  forma:'Estructura más de canción: intro corta, estrofas o ganchos y breaks frecuentes. Frases de 8 y 16.',entrar:'En la intro, con el que suena en un tramo sin voz.',salir:'Antes de que vuelva la voz o el gancho.',
  tono:'Sintetizadores y voces marcados: cuida la clave y no superpongas dos ganchos.',eq:'Mezclas más cortas, de 8 a 16 compases.'},
 {id:'disco',n:'Nu Disco / Disco',re:/disco|funk/i,not:/indie dance/i,bpm:[112,124],demo:'d6',B:'x...x...x...x...',C:'....x.......x...',H:'..x...x...x...x.',
  forma:'Canciones con voz, estrofa y coro. Frases de 8 compases.',entrar:'Sobre un tramo instrumental, idealmente la intro.',salir:'Al terminar el coro.',
  tono:'Mucha armonía y bajo tocado: la tonalidad se nota mucho.',eq:'Baja los medios del que sale para que las voces no peleen. A veces conviene cortar.'},
 {id:'afro',n:'Afro House',re:/afro/i,bpm:[118,124],demo:'d5',B:'x...x...x...x...',C:'....x..x....x...',H:'x.xx..x.x.xx..x.',
  forma:'Capas de percusión que se van sumando, voces y cantos. Frases de 16 y 32.',entrar:'Superpón percusiones en la intro del nuevo.',salir:'Cuando baja la voz principal.',
  tono:'Las voces y los bajos largos piden claves compatibles.',eq:'Cuida los medios: la percusión de dos temas se amontona rápido.'},
 {id:'deep',n:'Deep / Organic House',re:/deep house|organic/i,bpm:[115,124],demo:'d5',B:'x...x...x...x...',C:'....x.......x...',H:'..x...x...x...x.',
  forma:'Ambiente suave, acordes largos y frases de 16.',entrar:'Muy de a poco, sobre la intro.',salir:'En la salida larga.',tono:'Acordes prolongados: la armonía es clave.',eq:'Mezclas largas y suaves, sin golpes bruscos.'},
 {id:'house',n:'House',re:/house/i,bpm:[120,128],demo:'d2',B:'x...x...x...x...',C:'....x.......x...',H:'..x...x...x...x.',
  forma:'Intro y salida de 16 o 32 compases pensadas para mezclar.',entrar:'Intro sobre salida.',salir:'En el comienzo de una frase.',tono:'Voces y pianos: respeta la clave.',eq:'El clásico intercambio de graves.'},
 {id:'trance',n:'Trance',re:/trance/i,bpm:[134,142],demo:'d9',B:'x...x...x...x...',C:'....x.......x...',H:'..x...x...x...x.',
  forma:'Frases de 32 compases, breaks largos y subidas enormes.',entrar:'Intro del nuevo sobre la salida del que suena.',salir:'Antes del break grande del siguiente.',tono:'Totalmente armónico: Camelot o corte.',eq:'Mezcla larga fuera de los breaks.'},
 {id:'urbano',n:'Hip hop / Reggaetón',re:/hip|hop|rap|trap|reggaet|urbano|techengue/i,bpm:[88,104],demo:'d11',B:'x...x...x...x...',C:'...x..x....x..x.',H:'x.x.x.x.x.x.x.x.',
  forma:'Intro corta, verso y coro en bloques de 8 compases.',entrar:'En el «1», muchas veces con corte o eco.',salir:'Al final de un coro.',tono:'Manda la voz: nunca dos voces a la vez.',eq:'Cortes y echo out más que mezclas largas.'},
 {id:'dnb',n:'Drum & bass',re:/drum ?(&|and|n) ?bass|dnb|jungle/i,bpm:[170,176],demo:'d12',B:'x.........x.....',C:'....x.......x...',H:'x.x.x.x.x.x.x.x.',
  forma:'Frases de 16 y 32 compases, ritmo quebrado y bajos fuertes.',entrar:'En el drop doble o sobre la intro.',salir:'Tras el primer drop.',tono:'El bajo es melódico: cuida la clave.',eq:'Nunca dos sub graves.'},
];
const nombre=x=>x.gen||x.genre||'';
const fichaDe=x=>{const s=nombre(x);return s?FICHAS.find(f=>f.re.test(s)&&!(f.not&&f.not.test(s))):null;};
const favs=()=>LS.get('dj_fav',[]);
const favorito=x=>{const f=fichaDe(x);return!!f&&favs().includes(f.id);};
const deEstilo=f=>BIBLIO.mios().filter(u=>fichaDe(u)===f);
const mediana=l=>{const s=l.filter(Boolean).sort((a,b)=>a-b);return s.length?s[s.length>>1]:0;};
function resumen(){
 const todos=PULSE.bib.users(),porFicha=new Map(FICHAS.map(f=>[f,[]])),otros={};let sin=0;
 for(const u of todos){const f=fichaDe(u);if(f)porFicha.get(f).push(u);else if(u.gen)otros[u.gen]=(otros[u.gen]||0)+1;else sin++;}
 return{total:todos.length,fichas:FICHAS.map(f=>({f,temas:porFicha.get(f)})).sort((a,b)=>(favs().includes(b.f.id)-favs().includes(a.f.id))||b.temas.length-a.temas.length),otros,sin};
}
/* cómo pasar de un estilo a otro según la distancia de tempo */
function consejo(a,b){
 const g=Math.min(Math.abs(a-b),Math.abs(a-2*b),Math.abs(2*a-b));
 if(g<=2)return'mezcla larga cambiando graves';
 if(g<=6)return'iguala el que entra y vuelve su tempo de a poco';
 if(g<=12)return'cambia en un break, con el rango en ±10';
 return'corta en el «1» con echo out';
}

/* ---------- ventana ---------- */
let modal=null;
function abrir(){
 if(!modal){modal=document.createElement('div');modal.className='modal';modal.id='mEst';modal.innerHTML='<div class="mbox"><div id="estC"></div></div>';document.body.appendChild(modal);
  modal.addEventListener('click',clic);modal.addEventListener('change',cambio);}
 modal.classList.add('open');lista();
 BIBLIO.etiquetarTodo().then(n=>{if(n&&modal.classList.contains('open'))lista();});
}
const cab=(t,volver)=>`<h2>${t}<button class="x" data-e="cerrar">✕</button></h2>${volver?'<button class="btn s" data-e="lista">← Tus estilos</button>':''}`;
function lista(){
 const r=resumen(),max=Math.max(1,...r.fichas.map(x=>x.temas.length));
 const top=r.fichas.filter(x=>x.temas.length).slice(0,4),combos=[];
 for(let i=0;i<top.length;i++)for(let j=i+1;j<top.length;j++){const a=Math.round(mediana(top[i].temas.map(u=>u.bpm))),b=Math.round(mediana(top[j].temas.map(u=>u.bpm)));if(a&&b)combos.push(`<li><b>${top[i].f.n}</b> (${a}) ↔ <b>${top[j].f.n}</b> (${b}): ${consejo(a,b)}.</li>`);}
 q('#estC').innerHTML=cab('🎼 Tus estilos')+
  `<p>${r.total?`${r.total} temas en tu biblioteca. Marca con ★ lo que quieres aprender más: irá primero.`:'Todavía no tienes temas importados. Puedes leer las guías y practicar con las demos.'}</p>`+
  r.fichas.map(({f,temas})=>`<div class="estF"><button class="estS ${favs().includes(f.id)?'on':''}" data-e="fav" data-id="${f.id}" aria-label="Quiero aprender más">★</button><button class="estN" data-e="ver" data-id="${f.id}"><span>${f.n}</span><small>${temas.length} ${temas.length===1?'tema':'temas'}</small><i style="width:${Math.round(temas.length/max*100)}%"></i></button></div>`).join('')+
  (Object.keys(r.otros).length?`<p class="flotP">Otros géneros sin guía: ${Object.entries(r.otros).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([g,n])=>`${esc(g)} (${n})`).join(', ')}.</p>`:'')+
  (r.sin?`<button class="btn s" data-e="sin">${r.sin} temas sin género: asignarlo</button>`:'')+
  (combos.length?`<h3>Combinaciones con tus estilos</h3><ul>${combos.join('')}</ul>`:'');
}
const rejilla=f=>`<div class="estR">${[['Bombo',f.B],['Caja / clap',f.C],['Platillo',f.H]].map(([n,p])=>`<span>${n}</span>${[...p].map((c,i)=>`<i class="${c==='x'?'x':''} ${i%4?'':'uno'}"></i>`).join('')}`).join('')}</div>`;
function ver(id){
 const f=FICHAS.find(x=>x.id===id),t=deEstilo(f),b=t.map(u=>u.bpm).filter(Boolean);
 const ej=t.slice().sort(()=>Math.random()-0.5).sort((x,y)=>BIBLIO.fiable(y)-BIBLIO.fiable(x)).slice(0,4);
 q('#estC').innerHTML=cab(f.n,true)+
  `<p><b>Tempo típico:</b> ${f.bpm[0]} a ${f.bpm[1]} BPM${b.length?` · los tuyos: ${Math.round(Math.min(...b))} a ${Math.round(Math.max(...b))}, la mayoría cerca de ${Math.round(mediana(b))}`:''}.</p>
  <p><b>Forma:</b> ${f.forma}</p><p><b>Dónde entrar:</b> ${f.entrar}<br><b>Dónde salir:</b> ${f.salir}</p><p><b>Tonalidad:</b> ${f.tono}<br><b>EQ y mezcla:</b> ${f.eq}</p>
  ${rejilla(f)}<button class="btn s" data-e="patron" data-id="${f.id}">▶ Escuchar el patrón</button>
  <h3>Con tus temas</h3>${ej.map(u=>`<div class="estT"><span>${esc(u.title)} <small>${Math.round(u.bpm)} BPM${u.cam?' · '+u.cam:''}</small></span><button class="btn s" data-e="cargar" data-id="${esc(u.id)}" data-f="${f.id}">Ver en el deck A</button></div>`).join('')||'<p class="flotP">No tienes temas de este estilo con audio. La práctica usa una demo.</p>'}
  <div id="estSec"></div><button class="btn" data-e="practicar" data-id="${f.id}">Practicar este estilo</button>`;
}
function partes(){
 const l=window.ONDA&&ONDA.ofDeck(A);if(!q('#estSec')||!l||!l.length)return;
 q('#estSec').innerHTML='<p class="flotP">Partes detectadas (la franja de color sobre la onda). Toca una para saltar:</p>'+l.map(s=>`<button class="estP" data-e="ir" data-t="${s.t0}" style="border-color:${ONDA.TYPES[s.type].c}">${ONDA.TYPES[s.type].n} ${fmt(s.t0)}</button>`).join('');
}
function sinGenero(){
 const l=PULSE.bib.users().filter(u=>!fichaDe(u)&&!u.gen);
 q('#estC').innerHTML=cab('Temas sin género',true)+`<p class="flotP">${l.length>60?`Se muestran 60 de ${l.length}.`:''}</p>`+
  l.slice(0,60).map(u=>`<div class="estT"><span>${esc(u.title)}</span><select data-g="${esc(u.id)}"><option value="">Género…</option>${FICHAS.map(f=>`<option>${f.n}</option>`).join('')}</select></div>`).join('');
}
async function cambio(e){
 const id=e.target.dataset.g,g=e.target.value;if(!id||!g)return;
 await updUser(id,{gen:g,genre:BIBLIO.cajon(g),genreMan:true});e.target.closest('.estT').remove();
}
let patronT=[];
function patron(f){
 patronT.forEach(clearTimeout);patronT=[];resumeCtx();
 const paso=60/Math.round((f.bpm[0]+f.bpm[1])/2)/4*1000;
 for(let i=0;i<64;i++)for(const [p,pad] of [[f.B,0],[f.C,2],[f.H,3]])if(p[i%16]==='x')patronT.push(setTimeout(()=>playSample(pad,A),i*paso));
}
async function clic(e){
 if(e.target===modal){cerrar();return;}
 const b=e.target.closest('[data-e]');if(!b)return;const a=b.dataset.e,id=b.dataset.id;
 if(a==='cerrar')cerrar();
 else if(a==='lista'){patronT.forEach(clearTimeout);lista();}
 else if(a==='ver')ver(id);
 else if(a==='sin')sinGenero();
 else if(a==='fav'){const l=favs();LS.set('dj_fav',l.includes(id)?l.filter(x=>x!==id):l.concat(id));ordenar();lista();buildAcad();}
 else if(a==='patron')patron(FICHAS.find(x=>x.id===id));
 else if(a==='cargar'){if(!ctx)return toast('Primero toca ENCENDER');if(A.playing)A.togglePlay();await PULSE.bib.libLoad(A,PULSE.bib.users().find(u=>u.id===id));partes();setTimeout(partes,900);}
 else if(a==='ir'){A.seek((+b.dataset.t+0.05)*A.sr);if(!A.playing)A.togglePlay();}
 else if(a==='practicar'){cerrar();startLesson(primera+FICHAS.findIndex(x=>x.id===id));}
}
function cerrar(){patronT.forEach(clearTimeout);modal.classList.remove('open');}

/* ---------- una lección por estilo ---------- */
const partesDe=d=>window.ONDA?ONDA.ofDeck(d):[];
const en=(d,tipos)=>{const l=partesDe(d);if(!l.some(s=>tipos.includes(s.type)))return d.loaded&&!d.analyzing;const s=ONDA.sectionAt(l,d.posEst()/d.sr);return!!s&&tipos.includes(s.type);};
let sel={f:null,a:null,b:null};
async function preparar(f){
 const t=deEstilo(f),demo=BIBLIO.demos().find(d=>d.id===f.demo)||BIBLIO.demos()[1];
 const par=BIBLIO.elegir('armonico',t,t,false,true)||BIBLIO.elegir('igual',t,t,false,true);
 sel={f,a:(par&&par.A)||t[0]||demo,b:(par&&par.B)||BIBLIO.demos().find(d=>BIBLIO.gap((t[0]||demo).bpm,d.bpm)<=0.05&&d.id!==demo.id)||demo};
 for(const [d,it] of [[A,sel.a],[B,sel.b]]){if(d.playing)d.togglePlay();if(it.demo)await loadDemo(d,it.id);else await PULSE.bib.libLoad(d,it);d.setPct(0);}
 XF.set(-1);
 Object.assign(BIBLIO.EJ,{lec:f.n,src:sel.a.demo?'demo':'mio',sel:{A:sel.a,B:sel.b}});
 toast(`${f.n}: «${esc(sel.a.title)}» en A y «${esc(sel.b.title)}» en B${t.length?'':' (demos: no tienes temas de este estilo)'}`,3500);
}
const cargado=(f,d)=>sel.f===f&&d.loaded&&sel.a&&d.meta.id===sel.a.id;
const leccion=f=>({t:'Estilo: '+f.n,d:`${f.bpm[0]}–${f.bpm[1]} BPM · con tus temas`,
 intro:`${f.forma} Entrar: ${f.entrar} Salir: ${f.salir}`,
 prep:()=>preparar(f),
 steps:[
  {t:'Toca «Preparar decks» y reproduce A.',ok:()=>cargado(f,A)&&A.playing},
  {t:'Marca el pulso con TAP al menos 8 veces, a ±2 BPM del tema.',ok:()=>E('tap')>=8&&Math.abs(TAPBPM-A.effBpm())<2},
  {t:'Salta a un drop o a un tramo de ritmo (toca la onda chica).',ok:()=>en(A,['drop','ritmo'])},
  {t:'Salta a donde saldrías: un break o la salida.',ok:()=>en(A,['break','subida','outro'])},
  {t:'Deja sonando solo A y mézclalo con B como pide el estilo.',ok:()=>MEZCLA.medir(A,B)},
 ],tip:`${f.tono} ${f.eq}`});

let primera=0,nivel=null;
function ordenar(){
 const fav=favs(),idx=FICHAS.map((_,i)=>primera+i);
 nivel.idx=idx.slice().sort((a,b)=>fav.includes(FICHAS[b-primera].id)-fav.includes(FICHAS[a-primera].id));
}
function init(){
 primera=LESSONS.length;FICHAS.forEach(f=>LESSONS.push(leccion(f)));
 nivel={id:'g',t:'Teoría por estilo',d:'La teoría de cada género de tu biblioteca. Tus favoritos (★) van primero.',idx:[]};ordenar();LEVELS.push(nivel);LESSON_ORDER.push(...FICHAS.map((_,i)=>primera+i));
 const b=document.createElement('button');b.id='btnEst';b.className='btn';b.textContent='🎼 Tus estilos y teoría por género';b.addEventListener('click',()=>{q('#mAcad').classList.remove('open');abrir();});q('#lesList').before(b);
 buildAcad();
}
window.ESTILOS={FICHAS,fichaDe,favorito,resumen,abrir,consejo};
if(document.readyState==='complete')init();else window.addEventListener('load',init);
})();
