/* DECKS · Teoría musical para DJ: el capítulo con que parte la Academia.
   De lo esencial (pulso) a dónde entrar en una mezcla, con ejemplos que suenan y demo explicada. */
(()=>{
'use strict';
const q=s=>document.querySelector(s);
/* ---------- ejemplos que suenan (un sintetizador simple hacia el master) ---------- */
function tone(midi,when,dur,vol=0.16){
 const o=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();o.type='triangle';o.frequency.value=440*Math.pow(2,(midi-69)/12);f.type='lowpass';f.frequency.value=3200;
 g.gain.setValueAtTime(0,when);g.gain.linearRampToValueAtTime(vol,when+0.015);g.gain.exponentialRampToValueAtTime(0.001,when+dur);
 o.connect(f);f.connect(g);g.connect(masterG);o.start(when);o.stop(when+dur+0.05);
}
const MAJ=[0,2,4,5,7,9,11,12],MIN=[0,2,3,5,7,8,10,12];
const scale=(root,minor)=>{const t=ctx.currentTime+0.05;(minor?MIN:MAJ).forEach((n,i)=>tone(root+n,t+i*0.3,0.45,0.2));};
const chord=(root,minor,delay=0)=>{const t=ctx.currentTime+0.05+delay;[0,minor?3:4,7].forEach(n=>tone(root+n,t,1.6,0.13));};
/* acorde que corresponde a un código Camelot */
const camChord=(cam,delay)=>{const n=parseInt(cam),minor=cam.endsWith('A'),pc=(((minor?9:0)+(n-8)*7)%12+12)%12;chord(57+((pc-9+12)%12),minor,delay);};
let quiz=null;
function play(k){
 if(!ctx)return;resumeCtx();
 if(k==='may'){scale(60,false);ev('nota_may');}
 else if(k==='men'){scale(60,true);ev('nota_men');}
 else if(k==='acMay'){chord(60,false);ev('nota_acMay');}
 else if(k==='acMen'){chord(60,true);ev('nota_acMen');}
 else if(k==='quiz'){quiz=Math.random()<0.5?'may':'men';chord(58+Math.floor(Math.random()*6),quiz==='men');}
 else if(k==='esMay'||k==='esMen'){if(!quiz){toast('Primero escucha un acorde',1500);return;}
  if((k==='esMen')===(quiz==='men')){ev('oido');toast(`Correcto: era ${quiz==='men'?'menor':'mayor'} (${Math.min(3,E('oido'))} de 3)`,1600);}else toast(`Era ${quiz==='men'?'menor':'mayor'}. Escucha otro.`,1800);quiz=null;}
 else if(k.startsWith('cam')){const c=k.slice(3);camChord(c);ev('cam'+c);}
}
const btn=(k,l)=>`<button class="tono" data-tono="${k}">${l}</button>`;

/* ---------- las lecciones ---------- */
const secNow=d=>window.ONDA?ONDA.sectionAt(ONDA.ofDeck(d),d.posEst()/d.sr):null;
const inSec=(d,...t)=>{const s=secNow(d);return!!s&&t.includes(s.type);};
const beatAt=(d,p)=>(p/d.sr-d.firstBeat)*d.bpm/60;
const near=(x,m)=>{const r=((x%m)+m)%m;return r<0.3||r>m-0.3;};
let entry={was:false,good:false};
const LES_T=[
 {t:'El pulso y el tempo',d:'Qué es un beat y qué significa BPM',
  intro:'Todo parte del pulso: el golpe parejo que te hace mover la cabeza. Se mide en BPM, golpes por minuto. A 124 BPM hay dos golpes por segundo.',
  prep:async()=>{await loadDemo(A,'d2');await loadDemo(B,'d4');},
  steps:[
   {t:'Reproduce “Valparaíso” en A (124 BPM) y sigue el bombo con el cuerpo.',ok:()=>isDemo(A,'d2')&&A.playing},
   {t:'Toca TAP (en el mezclador) junto con cada bombo, 8 veces o más.',ok:()=>E('tap')>=8},
   {t:'Pausa A y reproduce “Patagonia” en B (128 BPM): siente que el pulso va más rápido.',ok:()=>isDemo(B,'d4')&&B.playing&&!A.playing},
  ],tip:'House suele ir entre 118 y 128 BPM, techno entre 125 y 140, hip hop entre 80 y 100.'},
 {t:'El compás de 4/4',d:'Contar 1, 2, 3, 4',
  intro:'Los golpes se agrupan de a cuatro: eso es un compás. El 1 es el más importante: ahí empiezan las cosas. En la onda, el 1 es verde, el 2 y el 4 rosados y el 3 blanco.',
  prep:async()=>{await loadDemo(A,'d2');},
  steps:[
   {t:'Reproduce A y cuenta en voz alta “1-2-3-4” mirando los colores de la regla.',ok:()=>A.playing&&A.beatsF()>=8},
   {t:'En HOT CUE, toca un pad justo en un “1” (línea verde): quedará guardado el comienzo de un compás.',ok:()=>[A,B].some(d=>d.loaded&&d.hot.some(h=>h!=null&&near(beatAt(d,h),4)))},
   {t:'Toca ese pad otra vez, contando: debe sentirse como un nuevo “1”.',ok:()=>E('hotJump')>0},
  ],tip:'Si te pierdes, espera el próximo cambio fuerte de la música: casi siempre cae en un 1.'},
 {t:'Bombo, caja y platillos',d:'Los tres sonidos del ritmo',
  intro:'El ritmo se arma con tres sonidos: el bombo marca cada tiempo, la caja o el aplauso responde en el 2 y el 4, y el platillo suena entre golpe y golpe.',
  prep:async()=>{A.padMode='samp';A.ui();},
  steps:[
   {t:'En el deck A elige el modo SAMPLER y toca BOMBO (pad 1) cuatro veces, parejo.',ok:()=>E('samp')>=4},
   {t:'Ahora CLAP (pad 3), solo cuando cuentes 2 y 4.',ok:()=>E('samp')>=8},
   {t:'Toca HAT (pad 4) entre golpe y golpe: “bom-ts-bom-ts”.',ok:()=>E('samp')>=16},
  ],tip:'Cuando el platillo se abre o aparece la caja, el tema está subiendo de energía.'},
 {t:'Graves, medios y agudos',d:'Las tres bandas y sus colores',
  intro:'Cada sonido vive en una zona. Graves (azul en la onda): bombo y bajo. Medios (ámbar): voces y melodía. Agudos (blanco): platillos. El ecualizador controla cada zona por separado.',
  prep:async()=>{await loadDemo(A,'d2');},
  steps:[
   {t:'Reproduce A y gira LOW del todo a la izquierda: desaparece lo azul.',ok:()=>A.playing&&MX.A.low<-0.85},
   {t:'Devuelve LOW al centro y quita MID: se van las melodías.',ok:()=>Math.abs(MX.A.low)<0.1&&MX.A.mid<-0.85},
   {t:'Devuelve MID y quita HI: se apagan los platillos.',ok:()=>Math.abs(MX.A.mid)<0.1&&MX.A.hi<-0.85},
   {t:'Deja las tres perillas al centro.',ok:()=>['low','mid','hi'].every(k=>Math.abs(MX.A[k])<0.1)},
  ],tip:'Dos graves a la vez se “ensucian”. Por eso al mezclar solo un tema lleva el bajo.'},
 {t:'La frase de 8 compases',d:'Cuándo cambia la música',
  intro:'Ocho compases (32 tiempos) forman una frase, como una oración. La música cambia al comenzar una frase: entra un instrumento, sale el bajo, llega el drop. En la onda, cada frase se marca con una línea gruesa.',
  prep:async()=>{await loadDemo(A,'d2');},
  steps:[
   {t:'Reproduce A y cuenta compases hasta el 9: escucha qué cambia.',ok:()=>A.playing&&A.beatsF()>=32},
   {t:'Guarda un hot cue en el comienzo de una frase (compás 9, 17, 25…).',ok:()=>[A,B].some(d=>d.loaded&&d.hot.some(h=>h!=null&&beatAt(d,h)>1&&near(beatAt(d,h),32)))},
   {t:'Salta a ese cue: la frase parte de nuevo.',ok:()=>E('hotJump')>0},
  ],tip:'Las mezclas que suenan “naturales” empiezan y terminan en un comienzo de frase.'},
 {t:'Las partes de un tema',d:'Intro, ritmo, break, subida, drop y salida',
  intro:'Un tema cuenta algo por partes. La franja de color sobre la onda te dice cuál suena: Intro, Ritmo, Break, Subida, Drop y Salida. Es una estimación por la energía de cada bloque.',
  prep:async()=>{await loadDemo(A,'d2');A.seek(0);},
  steps:[
   {t:'Reproduce A desde el principio: estás en la intro.',ok:()=>A.playing&&inSec(A,'intro')},
   {t:'Toca la onda chica del deck para saltar a un Drop (franja rosada).',ok:()=>inSec(A,'drop')},
   {t:'Ahora salta a un Break o a la Salida y escucha qué falta.',ok:()=>inSec(A,'break','subida','outro')},
  ],tip:'Regla práctica: entra con la intro de un tema sobre la salida o el break del otro.'},
 {t:'Notas: mayor y menor',d:'El color emocional de la música',
  intro:'Una escala es una escalera de notas. La mayor suena luminosa; la menor, más oscura o seria. Casi toda la música electrónica de club está en menor.',
  steps:[
   {t:`Escucha la escala ${btn('may','▶ Mayor')} y compárala con la ${btn('men','▶ Menor')}`,ok:()=>E('nota_may')>0&&E('nota_men')>0},
   {t:`Un acorde son tres notas a la vez. Escucha ${btn('acMay','▶ Acorde mayor')} y ${btn('acMen','▶ Acorde menor')}`,ok:()=>E('nota_acMay')>0&&E('nota_acMen')>0},
   {t:`Entrena el oído: ${btn('quiz','▶ Acorde al azar')} y responde ${btn('esMay','Es mayor')} ${btn('esMen','Es menor')} (3 aciertos)`,ok:()=>E('oido')>=3},
  ],tip:'La diferencia está en la nota del medio: en el acorde menor está medio tono más abajo.'},
 {t:'Tonalidad y rueda Camelot',d:'Qué temas suenan bien juntos',
  intro:'La tonalidad es la nota “hogar” de un tema. La rueda Camelot la escribe como número y letra: A es menor, B es mayor. Combinan el mismo número y los vecinos.',
  prep:async()=>{await loadDemo(A,'d2');await loadDemo(B,'d3');},
  steps:[
   {t:`Escucha dos vecinos: ${btn('cam5A','▶ 5A')} y ${btn('cam4A','▶ 4A')}`,ok:()=>E('cam5A')>0&&E('cam4A')>0},
   {t:`Ahora uno lejano: ${btn('cam11A','▶ 11A')} justo después de 5A.`,ok:()=>E('cam11A')>0},
   {t:'En los decks: “Valparaíso” (5A) en A y “Atacama” (4A) en B, sonando juntos.',ok:()=>isDemo(A,'d2')&&isDemo(B,'d3')&&A.playing&&B.playing},
  ],tip:'El tono está junto al nombre de cada tema en tu biblioteca. Úsalo para elegir qué viene.'},
 {t:'Dónde conviene entrar',d:'Juntar compases, frases y partes',
  intro:'Aquí se une todo: el tema nuevo entra en un 1 de frase, idealmente con su intro sobre una parte tranquila del que suena.',
  prep:async()=>{entry={was:false,good:false};await loadDemo(A,'d2');await loadDemo(B,'d3');B.setPct(0);XF.set(-1);},
  steps:[
   {t:'Reproduce A con el crossfader en A.',ok:()=>A.playing&&MX.xf<-0.5},
   {t:'Lanza B justo cuando A comience una frase (línea gruesa). Si fallas, pausa B y prueba otra vez.',ok:()=>{if(B.playing&&!entry.was)entry.good=near(A.beatsF()/1,32)||Math.abs(((A.beatsF()+16)%32)-16)<1.5;entry.was=B.playing;return A.playing&&B.playing&&entry.good;}},
   {t:'Con ambos al mismo tempo, lleva el crossfader al centro.',ok:()=>matched(0.15)&&Math.abs(MX.xf)<0.35},
  ],tip:'En el Asistente RB verás la parte que suena y cuántos compases faltan para la próxima frase.'},
];

/* ---------- demos explicadas del capítulo ---------- */
const s=(why,hear,run)=>({why,hear,run});
const tono=async(h,k,label,secs)=>{h.spot('#dmNow',label);play(k);await h.sleep(secs||3);};
const tap=()=>q('#tap').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));
/* toca el sampler siguiendo el pulso del deck B: `en` dice en qué tiempos, `off` entre golpes */
async function groove(h,i,label,times,en=[0,1,2,3],off=false){
 h.spot(`#deckA .pad[data-i="${i}"]`,label);let n=0;
 while(n<times){const t0=ctx.currentTime;await h.sleep(off&&n===0?.24:.02);
  const beat=(n)%4;if(en.includes(beat)){playSample(i,A);const p=q(`#deckA .pad[data-i="${i}"]`);p.classList.add('dm-press');setTimeout(()=>p.classList.remove('dm-press'),120);}
  n++;await h.sleep(Math.max(.05,.484-(ctx.currentTime-t0)));}
}
const SCRIPTS_T={
'El pulso y el tempo':[
 s('El pulso es lo primero que hay que oír: todo lo demás se apoya en él.','Un golpe parejo, dos veces por segundo.',async h=>{await h.load(A,'d2');await h.play(A);await h.beats(8);}),
 s('Al tocar TAP con el bombo, la app calcula tu BPM y lo compara con el real.','Cada toque cae sobre un bombo.',async h=>{h.spot('#tap','TAP al pulso');for(let i=0;i<10;i++){await h.onBeat(A);tap();h.label(`TAP ${i+1} · ${TAPBPM?TAPBPM.toFixed(0):'…'} BPM`);}}),
 s('Comparar dos tempos entrena el oído: 4 BPM de diferencia ya se notan.','El mismo tipo de ritmo, un poco más rápido.',async h=>{await h.pause(A);await h.load(B,'d4');await h.play(B);await h.beats(12,B);}),
],
'El compás de 4/4':[
 s('Contar de a cuatro ordena la música. Sigue los colores de la regla.','Cuenta con el bombo: 1-2-3-4.',async h=>{await h.load(A,'d2');await h.play(A);h.spot('#deckA .cnt','Compás.tiempo');await h.until(()=>A.beatsF()>=8.2,8);}),
 s('Un hot cue en el 1 guarda el comienzo exacto de un compás.','El punto queda marcado en verde.',async h=>{await h.pads(A,'hot');await h.until(()=>(A.beatsF()%4)<0.2,4);await h.press('#deckA .pad[data-i="0"]',()=>{A.hot[0]=A.quantize((A.firstBeat+Math.round(A.beatsF()/4)*240/A.bpm)*A.sr);ev('hotSet');A.ui();},'Cue en el 1');}),
 s('Volver a ese punto reinicia la cuenta: así se “sienten” los compases.','El tema salta y el 1 llega de inmediato.',async h=>{await h.beats(6,A);await h.press('#deckA .pad[data-i="0"]',()=>A.hotPress(0),'Saltar al 1');await h.beats(6,A);}),
],
'Bombo, caja y platillos':[
 s('El bombo es el suelo del ritmo: suena en los cuatro tiempos.','“Bom, bom, bom, bom”.',async h=>{h.viz('none');await h.pads(A,'samp');await groove(h,0,'BOMBO',8);}),
 s('La caja o el aplauso responde en el 2 y el 4: es el “contragolpe”.','Silencio en 1 y 3, palma en 2 y 4.',h=>groove(h,2,'CLAP en 2 y 4',8,[1,3])),
 s('El platillo suena entre los golpes y da sensación de avance.','“Ts” entre bombo y bombo.',h=>groove(h,3,'HAT entre golpes',8,[0,1,2,3],true)),
],
'Graves, medios y agudos':[
 s('Quitar los graves muestra cuánto pesa el bombo y el bajo (azul).','El tema se vuelve liviano.',async h=>{await h.load(A,'d2');A.seek((A.firstBeat+64*60/A.bpm)*A.sr);await h.play(A);await h.beats(4);await h.knob('A','low',-1);await h.beats(8);}),
 s('Los medios (ámbar) llevan voces y melodía.','Queda el ritmo, hueco al centro.',async h=>{await h.knob('A','low',0,.8);await h.knob('A','mid',-1);await h.beats(8);}),
 s('Los agudos (blanco) son el brillo: platillos y aire.','Todo suena opaco.',async h=>{await h.knob('A','mid',0,.8);await h.knob('A','hi',-1);await h.beats(8);}),
 s('Al centro, las tres bandas suenan como grabó el productor.','El tema completo.',async h=>{await h.knob('A','hi',0,.8);await h.beats(4);}),
],
'La frase de 8 compases':[
 s('La frase es la unidad que manda en la mezcla.','Algo nuevo aparece en el compás 9.',async h=>{await h.load(A,'d2');await h.play(A);h.spot('#deckA .cnt','Compás');h.say('Adelanto hasta cerca del final de la primera frase.');A.seek((A.firstBeat+24*60/A.bpm)*A.sr);await h.until(()=>A.beatsF()>=34,12);}),
 s('Marcar el inicio de una frase deja un punto de entrada perfecto.','El cue cae en el 1 del compás 17.',async h=>{await h.pads(A,'hot');A.seek((A.firstBeat+60*60/A.bpm)*A.sr);await h.until(()=>A.beatsF()>=64,6);await h.press('#deckA .pad[data-i="1"]',()=>{A.hot[1]=A.quantize((A.firstBeat+64*60/A.bpm)*A.sr);ev('hotSet');A.ui();},'Cue de frase');}),
 s('Desde ese cue, la frase vuelve a contarse entera.','La misma oración, desde el principio.',async h=>{await h.beats(6,A);await h.press('#deckA .pad[data-i="1"]',()=>A.hotPress(1),'Saltar');await h.beats(8,A);}),
],
'Las partes de un tema':[
 s('La intro presenta el tema con pocos elementos: es la puerta de entrada.','Ritmo sencillo, espacio libre.',async h=>{await h.load(A,'d2');await h.play(A);h.spot('#deckA canvas.ov','Partes del tema');await h.beats(8);}),
 s('El drop es la parte con más energía: todo suena a la vez.','Bombo, bajo y platillos juntos.',h=>saltar(h,['drop'],'Drop')),
 s('En el break o la salida baja la energía: es el espacio para mezclar.','Menos cosas sonando.',h=>saltar(h,['break','subida','outro'],'Break o salida')),
],
'Notas: mayor y menor':[
 s('La misma partida y el mismo final, pero notas intermedias distintas.','La mayor suena alegre; la menor, melancólica.',async h=>{h.viz('none');await tono(h,'may','Escala mayor');await tono(h,'men','Escala menor');}),
 s('El acorde concentra ese color en un instante.','Primero luminoso, después oscuro.',async h=>{await tono(h,'acMay','Acorde mayor',2.4);await tono(h,'acMen','Acorde menor',2.4);}),
 s('Reconocer el color de oído te ayuda a anticipar qué temas combinan.','Tres acordes al azar: adivina antes de que responda.',async h=>{while(E('oido')<3){play('quiz');h.say('¿Mayor o menor?');await h.sleep(3);const a=quiz;play(a==='men'?'esMen':'esMay');h.say(`Era ${a==='men'?'menor':'mayor'}.`);await h.sleep(2);}}),
],
'Tonalidad y rueda Camelot':[
 s('Vecinos en la rueda comparten casi todas sus notas.','Do menor y Fa menor: encajan.',async h=>{h.wheel(['5A','4A']);await tono(h,'cam5A','5A',2.2);await tono(h,'cam4A','4A',2.2);}),
 s('Los lejanos comparten pocas: juntos suenan desafinados.','El salto se siente brusco.',async h=>{h.wheel(['5A','11A']);await tono(h,'cam5A','5A',2);await tono(h,'cam11A','11A',2.4);}),
 s('Con temas vecinos puedes dejar que las melodías convivan.','Dos temas, una sola armonía.',async h=>{h.wheel(['5A','4A']);await h.load(A,'d2');await h.load(B,'d3');await h.xf(0,1);await h.play(A);await h.onBeat(A);await h.press('#deckB .sync',()=>B.sync(),'SYNC B');await h.play(B);await h.press('#deckB .sync',()=>B.sync(),'SYNC B');await h.beats(16);}),
],
'Dónde conviene entrar':[
 s('El tema que suena es tu reloj.','Cuenta sus frases.',async h=>{await h.load(A,'d2');await h.load(B,'d3');await h.xf(-1,1);await h.play(A);await h.beats(8);}),
 s('Lanzar en el 1 de una frase hace que ambos temas cambien juntos desde ahí en adelante.','La entrada de B coincide con un cambio de A.',async h=>{B.setPct((A.effBpm()/B.bpm-1)*100);h.spot('#deckB .cnt','B entra en el 1');await h.phrase(A);B.togglePlay();B.sync();await h.sleep(1);}),
 s('Con tempo y frase alineados, abrir el crossfader suena natural.','Parece un solo tema.',async h=>{await h.knob('B','low',-1,.8);await h.xf(0,3);await h.beats(16);await h.knob('B','low',0,.6);}),
],
};
/* salta por la onda chica hasta la primera parte del tipo pedido */
async function saltar(h,types,label){
 const sc=ONDA.ofDeck(A).find(x=>types.includes(x.type));
 if(!sc){h.say('Este tema no tiene esa parte claramente marcada.');await h.sleep(2);return;}
 await h.press('#deckA canvas.ov',()=>{A.seek((sc.t0+0.05)*A.sr);ev('seekA');},label);await h.beats(10,A);
}

/* ---------- registro en la Academia ---------- */
function init(){
 const first=LESSONS.length;LES_T.forEach(l=>LESSONS.push(l));
 const idx=LES_T.map((_,i)=>first+i);
 LEVELS.unshift({id:'t',t:'Teoría musical para DJ',d:'Desde lo esencial: pulso, compás, frase, partes del tema y tonalidad.',idx});
 LESSON_ORDER.unshift(...idx);
 if(window.DEMO)Object.assign(DEMO.scripts,SCRIPTS_T);
 buildAcad();
}
/* botones de ejemplo dentro de la lección (antes de que el clic pliegue la tarjeta) */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-tono]');if(!b)return;e.stopPropagation();e.preventDefault();play(b.dataset.tono);},true);
window.TEORIA={play,lessons:LES_T};
/* al final de todo: las lecciones nuevas van después de las 20 que ya existían (el progreso se guarda por posición) */
if(document.readyState==='complete')init();else window.addEventListener('load',init);
})();
