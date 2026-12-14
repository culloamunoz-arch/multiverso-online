/* DECKS · Capítulo «Mezcla entre estilos»: tempo, tonalidad y técnicas, con evaluación. */
(()=>{
'use strict';
const q=s=>document.querySelector(s);

/* ---------- relación entre los dos tempos (tiempo, doble tiempo o medio tiempo) ---------- */
const razon=(a,b)=>{const r=b.effBpm()/a.effBpm();return r>1.5?2:r<0.67?0.5:1;};
const difBpm=(a,b)=>Math.abs(b.effBpm()/razon(a,b)-a.effBpm());
function fase(a,b){
 const k=razon(a,b);
 return Math.abs(k===2?wrapPh(b.beatsF()-2*a.beatsF()):k===0.5?wrapPh(2*b.beatsF()-a.beatsF()):wrapPh(b.phase()-a.phase()));
}
const parejos=(tol=0.3)=>A.loaded&&B.loaded&&A.playing&&B.playing&&A.bpm&&B.bpm&&difBpm(A,B)<tol;

/* ---------- evaluación de una transición ---------- */
const lim=v=>Math.max(0,Math.min(100,Math.round(v)));
const al=(x,m)=>{const r=((x%m)+m)%m;return Math.min(r,m-r);};
const seccion=d=>{const s=window.ONDA&&ONDA.sectionAt(ONDA.ofDeck(d),d.posEst()/d.sr);return s?s.type:'';};
const suena=d=>d.playing?audible(d):0;
let M=null,ultimo=null;
const nueva=()=>({listo:false,en:false,t:0,fase:0,tempo:0,choque:0,saltos:0,hist:[],beat:0,sec:'',fx:false,loop:false});
function medir(de,a,o={}){
 if(!M)M=nueva();
 if(!de.loaded||!a.loaded||!de.bpm||!a.bpm)return false;
 const vd=suena(de),va=suena(a),dt=FDT;
 if(!M.listo){M.listo=vd>0.3&&va<0.05;return false;}
 M.hist.push([M.t,vd+va]);
 if(!M.en){
  if(va<=0.1){if(vd<0.05&&!de.playing)M=nueva();return false;}
  M.en=true;M.beat=de.beatsF();M.sec=seccion(de);
 }
 M.t+=dt;M.fx=M.fx||FX.on;M.loop=M.loop||!!de.loop;
 if(vd>0.1&&va>0.1){
  M.tempo+=difBpm(de,a)<0.4?dt:0;M.fase+=fase(de,a)*dt;M.solape=(M.solape||0)+dt;
  if(MX[de.id].low>-0.5&&MX[a.id].low>-0.5)M.choque+=dt;
 }
 while(M.hist.length>1&&M.t-M.hist[0][0]>0.15)M.hist.shift();
 if(Math.abs(vd+va-M.hist[0][1])>0.6){M.saltos++;M.hist=[[M.t,vd+va]];}
 if(va<0.02&&M.en){M=nueva();return false;} // se arrepintió: empezar de nuevo
 if(!(va>0.35&&vd<0.05))return false;
 ultimo=puntuar(de,a,o);M=null;mostrar(ultimo,o);
 if(ultimo.total<60){ultimo=null;return false;}
 return true;
}
function puntuar(de,a,o){
 const partes=[],s=M.solape||0,beat=60/de.effBpm();
 const frase=al(M.beat,32)<=2?100:al(M.beat,16)<=2?80:al(M.beat,4)<=1?50:15;
 if(o.corte){
  partes.push(['Corte en el comienzo de frase',frase,'El cambio debe caer en el «1» de una frase de 8 compases.']);
  partes.push(['Limpieza del corte',lim(100-Math.max(0,s-2*beat)*30),'En un corte, el tema que sale se va de inmediato.']);
  if(o.eco)partes.push(['Echo al salir',M.fx?100:0,'Activa el Beat FX (ECHO) justo antes del corte.']);
 }else{
  const medio=s?M.fase/s:1,tempo=s?M.tempo/s:0;
  partes.push(['Sincronía',lim((0.25-medio)/0.21*100*tempo),'Iguala tempo y fase antes de abrir el canal.']);
  partes.push(['Graves sin chocar',lim(100-(s?M.choque/s:0)*150),'Solo un tema con LOW arriba a la vez.']);
  if(o.enBreak)partes.push(['Entrada en un break o salida',['break','subida','outro'].includes(M.sec)?100:30,'Con tempos distantes, entra cuando el tema que sale no lleve bombo.']);
  else partes.push(['Entrada por frase',frase,'Abre el canal en el «1» de una frase de 8 compases.']);
  partes.push(['Suavidad',lim((100-M.saltos*25)*(s<8*beat?0.6:1)),'Mezcla al menos 8 tiempos y mueve los controles sin saltos.']);
  if(o.loop)partes.push(['Loop en el que sale',M.loop?100:0,'Deja un loop puesto en el tema que se va.']);
 }
 return{total:lim(partes.reduce((x,p)=>x+p[1],0)/partes.length),partes:partes.map(p=>({n:p[0],v:p[1],c:p[2]}))};
}
function mostrar(r){
 let p=q('#evPan');
 if(!p){p=document.createElement('div');p.id='evPan';p.className='flot';document.body.appendChild(p);p.addEventListener('click',e=>{if(e.target.closest('button'))p.hidden=true;});}
 p.hidden=false;
 p.innerHTML=`<div class="flotT"><b>${r.total>=60?'Transición aprobada':'Repítela'} · ${r.total}/100</b><button aria-label="Cerrar">✕</button></div>`+
  r.partes.map(x=>`<div class="evF"><span>${x.n}</span><b class="${x.v>=70?'si':x.v>=45?'med':'no'}">${x.v}</b>${x.v<70?`<small>${x.c}</small>`:''}</div>`).join('')+
  (r.total>=60?'':'<p class="flotP">Vuelve a dejar sonando solo el tema que sale y prueba otra vez.</p>');
}

/* ---------- ¿se llevan bien? ---------- */
let par=null,aciertos=0,turno=0;
async function nuevaPareja(){
 const quiere=turno++%2?'no':'si',lib=BIBLIO.mios().filter(x=>x.cam),demos=BIBLIO.demos();
 const armar=pool=>{for(const a of pool.slice().sort(()=>Math.random()-0.5)){
   const bs=pool.filter(b=>b.id!==a.id&&BIBLIO.gap(a.bpm,b.bpm)<=0.06&&(quiere==='si'?compat(a,b):!compat(a,b)));
   if(bs.length)return[a,bs[Math.floor(Math.random()*bs.length)]];}return null;};
 const s=armar(lib)||armar(demos);if(!s)return toast('No encontré parejas para este ejercicio',1800);
 par={a:s[0],b:s[1],si:compat(s[0],s[1])};document.body.classList.add('mz-ciego'); // sin claves a la vista hasta responder
 for(const [d,it] of [[A,s[0]],[B,s[1]]]){if(d.playing)d.togglePlay();if(it.demo)await loadDemo(d,it.id);else await BIBLIO.lib.libLoad(d,it);}
 toast('Escucha los dos y decide: ¿se llevan bien?',2200);
}
function compat(a,b){return BIBLIO.lib.camScore(a.cam,b.cam).s>=75;}
function responder(r){
 if(!par)return toast('Primero toca «Nueva pareja»',1500);
 const bien=(r==='si')===par.si,por=`${par.a.cam} y ${par.b.cam}: ${BIBLIO.lib.camScore(par.a.cam,par.b.cam).txt.toLowerCase()}`;
 document.body.classList.remove('mz-ciego');
 if(bien){aciertos++;ev('comp');}toast(`${bien?'Correcto':'No'}. ${por}. (${Math.min(aciertos,4)} de 4)`,3200);par=null;
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-mz]');if(!b)return;e.stopPropagation();e.preventDefault();b.dataset.mz==='par'?nuevaPareja():responder(b.dataset.mz);},true);
const bt=(k,l)=>`<button class="tono" data-mz="${k}">${l}</button>`;

/* ---------- las lecciones ---------- */
const prepPar=(a,b)=>async()=>{M=null;await loadDemo(A,a);await loadDemo(B,b);B.setPct(0);A.setPct(0);for(const d of [A,B]){d.range=6;d.setPct(0);}XF.set(-1);if(!A.playing)A.togglePlay();if(B.playing)B.togglePlay();};
const cargados=()=>A.loaded&&B.loaded&&A.playing&&MX.xf<-0.5;
let pitchPrev=null,pitchSalto=0,pitchDesde=0;
function volverSuave(){ // devolver el pitch de B a 0 de a poco, ya solo en el aire
 const p=B.pct();if(pitchPrev==null){pitchPrev=p;pitchDesde=Math.abs(p);pitchSalto=0;return false;}
 pitchSalto=Math.max(pitchSalto,Math.abs(p-pitchPrev));pitchPrev=p;
 if(Math.abs(p)>0.3)return false;
 const bien=pitchSalto<=1.2&&pitchDesde>0.5;pitchPrev=null;
 if(!bien)toast('Muévelo de a poco, sin saltos: súbelo otra vez y vuelve despacio',2500);
 return bien;
}
const LEC=[
 {t:'Pitch y rango de tempo',d:'±6, ±10, ±16 y WIDE: cuándo usar cada uno',papeles:{A:'d2'},
  intro:'El fader de tempo cambia la velocidad dentro de un rango. Con ±6 % cada milímetro cambia poco: es el más preciso y el que usarás casi siempre. ±10 y ±16 sirven para juntar temas separados; WIDE, para efectos o saltos enormes, sin precisión. DECKS no tiene Master Tempo: al cambiar el pitch cambia también el tono (cerca de un semitono cada 6 %).',
  prep:async()=>{await loadDemo(A,'d2');A.range=6;A.setPct(0);if(!A.playing)A.togglePlay();},
  steps:[
   {t:'Con A sonando, cambia su rango a ±10 (toca el «±6%» del deck o SHIFT + BEAT SYNC).',ok:()=>A.playing&&A.range===10},
   {t:'Sube el tempo al menos un 8 % y escucha cómo se agudiza el tema.',ok:()=>A.pct()>=8},
   {t:'Cambia el rango hasta WIDE.',ok:()=>A.range===100},
   {t:'Vuelve a ±6 y deja el tempo en 0 %.',ok:()=>A.range===6&&Math.abs(A.pct())<0.3},
  ],tip:'Elige el rango más chico que te alcance: ganas precisión.'},
 {t:'Tempos a 2 BPM',d:'La mezcla larga básica',papeles:{A:'d2',B:'d3',rel:'d2'},
  intro:'Con hasta 2 BPM de diferencia basta un toque de pitch. Es la mezcla larga de house y techno: igualas, entras por frase y cambias los graves.',
  prep:prepPar('d2','d3'),
  steps:[
   {t:'Carga los dos temas y deja sonando solo A (crossfader a la izquierda).',ok:cargados},
   {t:'Lanza B, iguala el tempo con su fader y alinea los bombos.',ok:()=>parejos()&&fase(A,B)<0.08},
   {t:'Mezcla de A a B: baja el LOW de B, ábrelo en una frase, cambia los graves y termina solo en B.',ok:()=>medir(A,B)},
  ],tip:'Para repetir, deja otra vez solo A y vuelve a empezar.'},
 {t:'Tempos a 5 BPM',d:'Igualar y volver de a poco',papeles:{A:'d1',B:'d2',rel:'d5'},
  intro:'Con unos 5 BPM, igualas el que entra para mezclar y, cuando quede solo, lo devuelves a su velocidad muy despacio: el público no lo nota si repartes el cambio en varias frases.',
  prep:prepPar('d1','d2'),
  steps:[
   {t:'Deja sonando solo A, lanza B e iguálalo con el fader de tempo.',ok:()=>parejos()&&fase(A,B)<0.08},
   {t:'Haz la transición completa a B.',ok:()=>medir(A,B)},
   {t:'Ya solo B: devuelve su tempo a 0 % de a poco, sin saltos.',ok:volverSuave},
  ],tip:'Un 1 % cada 8 compases casi no se oye.'},
 {t:'Tempos a 10 BPM',d:'Cambiar en el break',papeles:{A:'d6',B:'d1',rel:'d10'},
  intro:'Con unos 10 BPM el cambio de velocidad se nota. Escóndelo en un break o en la salida del tema, donde no hay bombo marcando el pulso: pon el rango en ±10 o ±16, iguala y entra ahí.',
  prep:prepPar('d6','d1'),
  steps:[
   {t:'Sube el rango de B a ±10 o más.',ok:()=>B.range>=10},
   {t:'Lanza B con CUE de audífonos o con el canal cerrado, e iguálalo con A.',ok:()=>parejos(0.5)},
   {t:'Espera un break o la salida de A y mezcla ahí hasta quedar solo en B.',ok:()=>medir(A,B,{enBreak:true})},
  ],tip:'La franja de color sobre la onda dice cuándo viene el break.'},
 {t:'Tempos a 20 BPM o más',d:'Echo out y corte',papeles:{A:'d6',B:'d9',rel:'d20'},
  intro:'Con 20 BPM o más no se igualan: se corta. Activas un ECHO en el tema que sale, y en el «1» de una frase lo sacas mientras el otro entra a su propia velocidad. El eco tapa el cambio.',
  prep:prepPar('d6','d9'),
  steps:[
   {t:'Deja B en su punto de cue, parado, y A sonando solo.',ok:()=>cargados()&&!B.playing},
   {t:'Activa el Beat FX ECHO y, en el «1» de una frase de A, lanza B y lleva el crossfader a B de un golpe.',ok:()=>medir(A,B,{corte:true,eco:true})},
  ],tip:'Un filtro cerrándose en los 4 tiempos anteriores ayuda a anunciar el corte.'},
 {t:'Doble y medio tiempo',d:'Mezclar 170 con 85',papeles:{A:'d12',B:'d10',rel:'doble'},
  intro:'Un tema de 172 BPM y uno de 86 comparten pulso: dos tiempos del rápido caben en uno del lento. Así se pasa de drum & bass a hip hop, o de house a dub. DECKS y SYNC entienden esa relación.',
  prep:prepPar('d12','d10'),
  steps:[
   {t:'Con A sonando, lanza B e iguálalo a la mitad o al doble de A.',ok:()=>parejos(0.5)&&fase(A,B)<0.1},
   {t:'Haz la transición completa a B.',ok:()=>medir(A,B)},
  ],tip:'Cambia en un comienzo de frase: el oído acepta el salto de energía.'},
 {t:'Cortar en el uno',d:'El cambio de estilo más directo',papeles:{A:'d2',B:'d10',rel:null},
  intro:'Sirve entre cualquier estilo y cualquier tempo: el tema nuevo entra justo en el «1» y el anterior desaparece. La clave es el momento, no la velocidad.',
  prep:prepPar('d2','d10'),
  steps:[
   {t:'Deja B parado en su cue (su primer golpe) y A sonando.',ok:()=>cargados()&&!B.playing},
   {t:'En el «1» de una frase de A, lanza B y lleva el crossfader a B a la vez.',ok:()=>medir(A,B,{corte:true})},
  ],tip:'Con la curva CORTE del crossfader el golpe queda más limpio.'},
 {t:'Puente con loop y filtro',d:'Alargar la percusión para dar tiempo',papeles:{A:'d2',B:'d1',rel:'d5'},
  intro:'Un loop de percusión en el tema que sale crea un puente: no hay voz ni melodía que choquen, y puedes cambiar de estilo con calma. Con el filtro lo vas adelgazando hasta que desaparece. Si tienes acapellas en tu biblioteca, sirven igual: van encima del ritmo del otro tema.',
  prep:prepPar('d2','d1'),
  steps:[
   {t:'En una parte de solo ritmo de A, pon un loop de 4 tiempos.',ok:()=>!!A.loop},
   {t:'Lanza B e iguálalo.',ok:()=>parejos(0.5)},
   {t:'Mete B, filtra A y sácalo, sin soltar el loop antes de entrar.',ok:()=>medir(A,B,{loop:true})},
  ],tip:'Los loops de 4 u 8 tiempos suenan naturales; los de 1 sirven solo para tensar.'},
 {t:'Tema puente',d:'Llegar lejos en dos pasos',papeles:{A:'d1',B:'d2',rel:'d5'},
  intro:'Para pasar de un estilo lento a uno rápido, usa un tema intermedio: primero mezclas al puente y después, desde él, al destino. Cada salto es chico y ninguno se nota.',
  prep:prepPar('d1','d2'),
  steps:[
   {t:'Primer salto: iguala B (el puente) y haz la transición completa a B.',ok:()=>medir(A,B)},
   {t:'Carga en A un tercer tema unos BPM más rápido que B.',ok:()=>A.loaded&&!A.playing&&A.bpm>B.effBpm()+1},
   {t:'Segundo salto: iguálalo y mezcla de B a A.',ok:()=>medir(B,A)},
  ],tip:'Arma de antemano tu cadena de puentes: es la base de un set que sube.'},
 {t:'¿Se llevan bien?',d:'Reconocer tonalidades compatibles',
  intro:'En la rueda Camelot combinan: la misma clave, un número arriba o abajo con la misma letra, y la relativa (mismo número, A por B). Sumar 2 al número sube la energía y se puede usar en cambios cortos. Lo demás suele chocar.',
  prep:async()=>{par=null;aciertos=0;turno=0;delete EV.comp;await nuevaPareja();},
  steps:[
   {t:`Toca ${bt('par','Nueva pareja')} , escucha y responde: ${bt('si','Se llevan bien')} ${bt('no','Chocan')} (4 aciertos).`,ok:()=>E('comp')>=4},
  ],tip:'Mira las claves solo después de escuchar: la idea es entrenar el oído.'},
 {t:'Subir energía: +2',d:'Cambio armónico que empuja',papeles:{A:'d2',B:'d4',rel:'mas2'},
  intro:'Pasar de 5A a 7A (dos números más) suena a subida. Como no es una mezcla larga, hazlo corto: deja el tema nuevo un par de compases encima y sal.',
  prep:prepPar('d2','d4'),
  steps:[
   {t:'Con A sonando, lanza B e iguálalo.',ok:()=>parejos(0.5)&&fase(A,B)<0.1},
   {t:'Entra por frase y completa el cambio a B.',ok:()=>medir(A,B)},
  ],tip:'Guárdalo para cuando quieras levantar la pista, no en cada cambio.'},
 {t:'Claves que chocan',d:'Cómo mezclar igual',papeles:{A:'d2',B:'d1',rel:'choque'},
  intro:'Si las claves pelean, que nunca suenen juntas las melodías: corta en el «1», usa echo al salir, filtra, o mezcla solo cuando uno de los dos esté en una parte de pura percusión.',
  prep:prepPar('d2','d1'),
  steps:[
   {t:'Deja B parado en su cue y A sonando.',ok:()=>cargados()&&!B.playing},
   {t:'Con ECHO puesto, corta a B en el «1» de una frase.',ok:()=>medir(A,B,{corte:true,eco:true})},
  ],tip:'Un choque de dos segundos se oye; un corte limpio, no.'},
];
function init(){
 const first=LESSONS.length,idx=[];
 LEC.forEach((l,i)=>{LESSONS.push(l);idx.push(first+i);if(l.papeles)BIBLIO.PAPELES[l.t]=l.papeles;});
 LEVELS.push({id:'x',t:'Mezcla entre estilos',d:'Tempos distintos, tonalidades y técnicas para cambiar de estilo. Las transiciones se puntúan.',idx});
 LESSON_ORDER.push(...idx);
 q('#lcClose').addEventListener('click',()=>document.body.classList.remove('mz-ciego'));
 const start=window.startLesson;window.startLesson=function(i){document.body.classList.remove('mz-ciego');par=null;M=null;ultimo=null;pitchPrev=null;const p=q('#evPan');if(p)p.hidden=true;start(i);};
 buildAcad();
}
window.MEZCLA={medir,puntuar,fase,difBpm,razon,lessons:LEC,ultimo:()=>{const u=ultimo;ultimo=null;return u;}};
if(document.readyState==='complete')init();else window.addEventListener('load',init);
})();
