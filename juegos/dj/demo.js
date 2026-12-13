/* DECKS · Demo explicada: cada lección de la Academia se ejecuta sola, paso a paso,
   señalando el control que se mueve y explicando qué hace, por qué y qué escuchar.
   Usa los mismos controles que tú (no toca el motor de audio). No suma progreso ni XP. */
(()=>{
'use strict';
const q=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const STOP={}; // se lanza para cortar la demo en curso
const S={on:false,token:0,i:null,step:-1,paused:false,fast:false,manual:false,slow:false,next:false,viz:'mix',target:null,label:'',ok:false,log:[],paints:0};
const lerp=(a,b,t)=>a+(b-a)*t,ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const DECK=id=>id==='A'?A:B;

/* ---------- reloj de la demo ---------- */
const alive=tk=>{if(tk!==S.token)throw STOP;};
const tickWait=()=>new Promise(r=>setTimeout(r,16));
function helpers(tk){
 const h={
  /* espera t segundos de lectura (se detiene con la pausa, se salta con Siguiente) */
  async sleep(t){const need=window.DEMO.quick?Math.min(t,.15):t*(S.slow?1.7:1);let done=0,last=performance.now();
   while(done<need){alive(tk);if(S.fast)return;await tickWait();const n=performance.now();if(!S.paused)done+=(n-last)/1000;last=n;}},
  /* espera a que se cumpla algo en la música (máx. `max` segundos) */
  async until(cond,max=30){let t=0,last=performance.now();while(!cond()){alive(tk);await tickWait();const n=performance.now();if(!S.paused)t+=(n-last)/1000;last=n;if(t>max)return false;}alive(tk);return true;},
  async beats(n,d){d=d||[A,B].find(x=>x.playing)||null;if(!d||!d.bpm){await h.sleep(n*.5);return;}
   if(S.fast||window.DEMO.quick)n=Math.min(n,2);const t0=d.beatsF();await h.until(()=>!d.playing||d.beatsF()-t0>=n||d.beatsF()<t0-1,n*60/d.effBpm()+4);},
  /* justo el próximo golpe de bombo */
  async onBeat(d){if(!d.playing)return;const b=Math.floor(d.beatsF());await h.until(()=>Math.floor(d.beatsF())!==b,3);},
  /* próximo comienzo de frase (cada `bars` compases) */
  async phrase(d,bars=8){const len=bars*4;if(S.fast||window.DEMO.quick){await h.onBeat(d);return;}
   const k=Math.floor(d.beatsF()/len);say(`Espero el comienzo de la próxima frase de ${bars} compases del deck ${d.id}…`);await h.until(()=>Math.floor(d.beatsF()/len)!==k,len*60/d.effBpm()+4);},
  say(t){alive(tk);say(t);},
  spot(sel,label){alive(tk);S.target=sel;S.label=label||'';},
  label(t){S.label=t;},
  viz(v){S.viz=v;},
  wheel(a){camelot(a);S.viz='camelot';},
  async press(sel,fn,label){alive(tk);h.spot(sel,label);await h.sleep(.7);const e=q(sel);if(e)e.classList.add('dm-press');if(fn)fn();else if(e)e.click();await h.sleep(.35);if(e)e.classList.remove('dm-press');},
  /* mueve un control de a poco, mostrando su valor */
  async move(sel,get,set,to,secs,fmt){alive(tk);h.spot(sel,fmt?fmt(get()):'');await h.sleep(.5);
   const from=get(),dur=(window.DEMO.quick||S.fast)?.15:secs*(S.slow?1.5:1);let t=0,last=performance.now();
   while(t<dur){alive(tk);await tickWait();const n=performance.now();if(!S.paused)t+=(n-last)/1000;last=n;const v=lerp(from,to,ease(Math.min(1,t/dur)));set(v);if(fmt)S.label=fmt(v);if(S.fast)break;}
   set(to);if(fmt)S.label=fmt(to);await h.sleep(.4);},
  knob(id,k,to,secs=1.6){const N={gain:'TRIM',hi:'HI',mid:'MID',low:'LOW',filter:'CFX'}[k];
   return h.move(`.ch[data-id=${id}] [data-k=${k}]`,()=>MX[id][k],v=>CTL[id][k].set(v),to,secs,v=>`${N} ${id} ${v>0.02?'+':v<-0.02?'−':''}${Math.round(Math.abs(v)*100)}%`);},
  fader(id,to,secs=1.2){return h.move(`.ch[data-id=${id}] .chfader`,()=>MX[id].fader,v=>CTL[id].fader.set(v),to,secs,v=>`Volumen ${id} ${Math.round(v*100)}%`);},
  xf(to,secs=2){return h.move('#xfader',()=>MX.xf,v=>XF.set(v),to,secs,v=>v<-0.9?'Solo A':v>0.9?'Solo B':Math.abs(v)<0.1?'A y B':v<0?'Más A':'Más B');},
  pitch(id,pct,secs=2){const d=DECK(id);return h.move(`#deck${id} .fader.pitch`,()=>d.pct(),v=>d.pitchF.set(v/d.range),pct,secs,v=>`Tempo ${id} ${v>=0?'+':'−'}${Math.abs(v).toFixed(2)}% · ${(d.bpm*(1+v/100)).toFixed(1)} BPM`);},
  async load(d,id){alive(tk);h.spot(`#deck${d.id} .load`,`Cargar en ${d.id}`);await h.sleep(.5);if(!(d.loaded&&d.meta&&d.meta.id===id)){await loadDemo(d,id);alive(tk);}else if(d.playing)d.togglePlay();
   d.hot=d.hot.map(()=>null);d.loop=null;d.send({t:'loop',s:-1,e:-1});d.setPct(0);d.seek(d.cue=d.firstBeat*d.sr);d.ui();},
  async play(d){if(d.playing)return;await h.press(`#deck${d.id} .play`,()=>d.togglePlay(),`PLAY ${d.id}`);},
  async pause(d){if(!d.playing)return;await h.press(`#deck${d.id} .play`,()=>d.togglePlay(),`PAUSA ${d.id}`);},
  async mode(d,m){if(d.mode===m)return;await h.press(`#deck${d.id} .mode`,null,m==='jog'?'Modo JOG':'Modo VINYL');},
  async pads(d,m){if(d.padMode===m)return;await h.press(`#deck${d.id} .pm[data-m=${m}]`,()=>{d.padMode=m;ev('padMode'+m);d.ui();},m==='hot'?'Modo HOT CUE':m.toUpperCase());},
  async pad(d,i,label){await h.press(`#deck${d.id} .pad[data-i="${i}"]`,()=>d.padPress(i),label);},
  async hot(d,i,label){await h.press(`#deck${d.id} .pad[data-i="${i}"]`,()=>d.hotPress(i),label);},
  async curve(c){if(MX.curve!==c)await h.press('#curve',null,c==='cut'?'Curva CORTE':'Curva SUAVE');},
  /* empuja o frena el disco `dir` (+1/−1) hasta que `cond` se cumpla */
  async nudge(d,dir,secs,cond){h.spot(`#deck${d.id} .nud[data-n="${dir}"]`,dir>0?`Empujar ${d.id} ▶`:`◀ Frenar ${d.id}`);await h.sleep(.6);
   d.bend=.04*dir;d.send({t:'bend',v:d.bend});ev((dir>0?'nudgeP':'nudgeM')+d.id);
   try{if(cond)await h.until(cond,secs);else{let t=0,last=performance.now();while(t<secs){alive(tk);await tickWait();const n=performance.now();if(!S.paused)t+=(n-last)/1000;last=n;}}}
   finally{d.bend=0;d.send({t:'bend',v:0});}},
  /* alinea los bombos de `d` con el otro deck */
  async align(d){const o=d.other;h.spot(`#deck${d.id} canvas.plat`,`Ajustando fase de ${d.id}`);let t=0;
   while(t<12){alive(tk);const pe=wrapPh(o.phase()-d.phase());if(Math.abs(pe)<.015)break;d.bend=clamp(pe*.5,-.06,.06);d.send({t:'bend',v:d.bend});await tickWait();if(!S.paused)t+=.016;}
   d.bend=0;d.send({t:'bend',v:0});},
  /* mueve el disco adelante y atrás en tiempo; `cuts` abre y cierra además el crossfader */
  async scratch(d,moves,opt={}){const half=60/d.effBpm()/2,amp=(opt.amp||.22)*d.sr,open=d===A?-0.2:0.2,shut=d===A?1:-1;
   h.viz('scratch');h.spot(`#deck${d.id} canvas.plat`,'Disco');const a=d.posEst();
   d.touching=true;ev('touch'+d.id);d.lastMT=performance.now();d.scratching=true;d.scrTarget=a;d.send({t:'scr',on:true,r:0});
   try{for(let i=0;i<moves;i++){const fwd=i%2===0,from=d.scrTarget,to=a+(fwd?amp:0),dur=(window.DEMO.quick||S.fast)?.12:half;let t=0,last=performance.now();
      if(opt.cuts)XF.set(fwd?open:shut);
      S.label=fwd?'Adelante ▶':'◀ Atrás';
      while(t<dur){alive(tk);await tickWait();const n=performance.now();if(!S.paused)t+=(n-last)/1000;last=n;d.scrTarget=lerp(from,to,Math.min(1,t/dur));}
      ev('rev');}
    }finally{d.touching=false;d.scratching=false;d.send({t:'scr',on:false});if(opt.cuts)XF.set(0);}},
  /* golpes de crossfader */
  async cuts(n,d){h.spot('#xfader','Corte');const open=d===A?-1:1;for(let i=0;i<n;i++){alive(tk);XF.set(i%2===0?open:-open);S.label=i%2===0?'Abierto':'Cerrado';
    const dur=(window.DEMO.quick||S.fast)?.07:60/d.effBpm()/(i<16?1:2);let t=0,last=performance.now();while(t<dur){alive(tk);await tickWait();const x=performance.now();if(!S.paused)t+=(x-last)/1000;last=x;}}XF.set(0);},
  /* transición corta de un deck a otro (para las lecciones de energía) */
  async quickMix(from,to){h.say(`Entra ${to.meta.title}: igualo, bajo sus graves y cambio de tema.`);
   await h.knob(to.id,'low',-1,.5);to.sync();await h.play(to);to.sync();await h.xf(0,1.2);await h.beats(8,from);
   await h.knob(from.id,'low',-1,.6);await h.knob(to.id,'low',0,.6);await h.xf(to===B?1:-1,1.6);await h.pause(from);CTL[from.id].low.set(0);},
 };
 return h;
}

/* ---------- guiones: un bloque por cada paso de la lección ---------- */
/* s(por qué, qué escuchar, acción) */
const s=(why,hear,run)=>({why,hear,run});
const prepAB=async h=>{await h.load(A,'d2');await h.load(B,'d3');};
const goXF=async(h,v)=>{if(Math.abs(MX.xf-v)>0.05)await h.xf(v,1.2);};
const matchB=async h=>{const pct=(A.effBpm()/B.bpm-1)*100;await h.pitch('B',pct,2);await h.align(B);};
const holdSay=(secs,what)=>async h=>{h.spot('#phaseC','Barra de fase');h.say(what);await h.until(()=>S.ok,secs+6);};

const SCRIPTS={
'La tornamesa':[
 s('Sin un tema cargado no hay nada que mezclar. A es tu primer disco.','Todavía nada: el tema queda detenido en su primer golpe.',h=>h.load(A,'d2')),
 s('El crossfader decide qué deck llega a los parlantes. Si está hacia B, A no se oye aunque suene.','Nada todavía.',async h=>{await h.xf(-0.6,1.2);await h.xf(0,1);}),
 s('PLAY hace girar el disco. Mira cómo se mueven la onda y el contador de compás.','El bombo marca cada tiempo: cuéntalo en grupos de cuatro.',async h=>{await h.play(A);await h.beats(8);}),
 s('Con el dedo sobre el plato tienes control del sonido, como con un vinilo real.','El sonido va hacia atrás y adelante siguiendo tu mano.',async h=>{await h.scratch(A,8,{amp:.4});h.viz('mix');}),
 s('El punto de CUE es tu punto de partida: se marca con el deck detenido, justo antes de un bombo.','Un golpe corto al marcarlo.',async h=>{await h.pause(A);
   h.spot('#deckA canvas.plat','Busco un bombo');for(let i=0;i<10;i++){A.scrub(A.beatLen()*4/10);await h.sleep(.12);}await h.sleep(.4);
   await h.press('#deckA .cue',()=>{const p=A.quantize(A.posEst());A.cue=p;A.seek(p);ev('cueSetA');A.ui();},'CUE: marcar');}),
 s('Volver al cue permite soltar el tema exactamente donde quieres, una y otra vez.','El tema avanza y al apretar CUE regresa al punto y calla.',async h=>{await h.play(A);await h.beats(8);await h.press('#deckA .cue',()=>{A.cueDown();A.cueUp();},'CUE: volver');}),
],
'El mezclador':[
 s('Los graves (bombo y bajo) son lo que más pesa. Sacarlos se llama “kill” y es la base de las mezclas.','El bombo desaparece; quedan voces y platillos.',async h=>{await h.load(A,'d2');await h.play(A);await h.beats(4);await h.knob('A','low',-1);await h.beats(8);}),
 s('Al centro el EQ no cambia nada: es el punto de reposo.','El bombo vuelve completo.',async h=>{await h.knob('A','low',0,1);await h.beats(4);}),
 s('El filtro a la izquierda deja pasar solo los graves. Sirve para esconder un tema que entra o sale.','Sonido apagado, “bajo el agua”.',async h=>{await h.knob('A','filter',-0.8,2);await h.beats(4);}),
 s('A la derecha deja pasar solo los agudos. Volver al centro devuelve el sonido limpio.','Sonido delgado, “de radio”, y luego normal.',async h=>{await h.knob('A','filter',0.8,2.5);await h.beats(4);await h.knob('A','filter',0,1.5);}),
 s('TRIM iguala el volumen de cada tema antes de mezclar. El vúmetro manda: amarillo sí, rojo no.','Un poco más fuerte y luego normal.',async h=>{await h.knob('A','gain',0.35,1.2);await h.beats(4);await h.knob('A','gain',0,1);}),
 s('El crossfader pasa de un deck al otro: a la izquierda A, a la derecha B.','A desaparece al ir a la derecha y vuelve a la izquierda.',async h=>{await h.xf(1,1.6);await h.beats(2);await h.xf(-1,1.6);await h.beats(2);await h.xf(0,1);}),
],
'Contar beats y frases':[
 s('El contador COMPÁS.BEAT es tu mapa: compás 3.2 significa tercer compás, segundo golpe.','Cuenta “1-2-3-4” con el bombo.',async h=>{await h.load(A,'d2');await h.play(A);h.spot('#deckA .cnt','Compás.beat');await h.beats(8);}),
 s('TAP calcula el tempo a partir de tus golpes: así entrenas el oído para el pulso.','Cada toque cae justo sobre un bombo.',async h=>{h.spot('#tap','TAP al pulso');await h.sleep(.6);
   for(let i=0;i<10;i++){await h.onBeat(A);q('#tap').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));h.label(`TAP ${i+1} · ${TAPBPM?TAPBPM.toFixed(1):'…'} BPM`);}}),
 s('Con más toques el promedio se afina. A ±2 BPM ya estás oyendo bien.','Compara tu número con el BPM del deck.',async h=>{h.spot('#tapv','Tu BPM');
   for(let i=0;i<10&&Math.abs(TAPBPM-A.effBpm())>=1;i++){await h.onBeat(A);q('#tap').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));}await h.sleep(1.2);}),
 s('La música cambia cada 8 compases: eso es una frase. Las mezclas se empiezan al inicio de una.','En el compás 9 se abren los platillos y en el 17 entra el bajo.',async h=>{h.spot('#deckA .cnt','Compás 17');h.say('Adelanto la pista para llegar al cambio de frase.');A.seek((A.firstBeat+56*60/A.bpm)*A.sr);await h.until(()=>A.beatsF()>=65,20);}),
],
'Igualar el tempo a oído':[
 s('Dos temas solo se pueden mezclar si van a la misma velocidad. A va a 124 BPM y B a 126.','Aún no suena nada.',prepAB),
 s('A será el tema que manda; B se ajusta a él.','Fíjate bien en el pulso de A: es tu referencia.',async h=>{await h.play(A);await goXF(h,0);await h.beats(8);}),
 s('Lanzar B justo sobre un bombo de A lo deja casi alineado desde el inicio.','Los dos bombos parten juntos y luego se van separando: “galope”.',async h=>{await h.onBeat(A);await h.play(B);await h.beats(8);}),
 s('B va más rápido, así que hay que bajarle el tempo. Se corrige de a poco y se escucha.','El galope se hace cada vez más lento hasta desaparecer.',async h=>{await h.pitch('B',-0.8,1.2);await h.beats(4);await h.pitch('B',(A.effBpm()/B.bpm-1)*100,1.6);}),
 s('Con el tempo igual, solo falta que los golpes caigan al mismo tiempo (la fase).','Un solo bombo, limpio.',async h=>{await h.align(B);h.say('Mantengo A y B alineados 8 segundos.');await holdSay(8,'Mantengo A y B alineados 8 segundos.')(h);}),
],
'Corregir la fase con el jog':[
 s('En modo JOG, girar el disco solo lo empuja o frena un instante, sin detenerlo.','Los dos temas van a igual tempo pero con un doble golpe (“flam”).',async h=>{await prepAB(h);await h.play(A);await goXF(h,0);await h.play(B);B.sync();B.seek(B.posEst()+B.beatLen()*0.18);await h.beats(4);await h.mode(B,'jog');}),
 s('Empujar hacia adelante adelanta a B respecto de A. Sirve cuando B viene atrasado.','El flam se hace más ancho: aquí B ya venía adelantado.',async h=>{await h.nudge(B,1,.7);await h.beats(4);}),
 s('Frenar atrasa a B hasta que sus golpes calcen con los de A.','Los dos bombos se funden en uno.',async h=>{await h.nudge(B,-1,8,()=>Math.abs(wrapPh(B.phase()-A.phase()))<0.03);await h.align(B);}),
 s('La fase se vigila todo el tiempo: se corrige con toques cortos y suaves.','Un solo golpe, firme, durante 8 segundos.',holdSay(8,'Mantengo la fase limpia 8 segundos.')),
],
'Tu primera transición':[
 s('Primero se prepara el tema que entra: mismo tempo y en fase, para que la mezcla no “galope”.','Los dos bombos suenan como uno (B aún está cerrado por el crossfader).',async h=>{await prepAB(h);await h.play(A);await h.xf(-1,1);await h.onBeat(A);await h.press('#deckB .sync',()=>B.sync(),'SYNC B');await h.play(B);await h.press('#deckB .sync',()=>B.sync(),'SYNC B');}),
 s('Dos líneas de bajo juntas ensucian la mezcla. B entra sin graves.','Todavía solo se oye A.',h=>h.knob('B','low',-1)),
 s('Un cambio de frase es el momento natural para que algo nuevo aparezca.','Se suman los platillos y melodías de B sobre A.',async h=>{await h.phrase(A);await h.xf(0,3);}),
 s('Intercambiar graves es el corazón de la mezcla: en un solo momento cambia quién lleva el bajo.','El bajo de A sale y entra el de B: la mezcla “cambia de dueño”.',async h=>{await h.phrase(A);await h.knob('A','low',-1,.8);await h.knob('B','low',0,.8);}),
 s('Ahora B ya sostiene la pista: se retira lo que queda de A.','Desaparecen los platillos de A.',async h=>{await h.beats(8);await h.xf(1,3);}),
 s('Con A fuera, se detiene y se dejan sus controles en reposo para el próximo tema.','Solo suena B, limpio.',async h=>{await h.pause(A);await h.knob('A','low',0,.6);}),
],
'Hot cues y loops':[
 s('Un hot cue guarda un punto del tema para volver al instante.','Nada cambia al guardarlo; solo se marca.',async h=>{await h.load(A,'d2');await h.play(A);await h.pads(A,'hot');await h.beats(4);await h.hot(A,0,'Guardar hot cue 1');}),
 s('Tocar el pad otra vez salta a ese punto sin cortar el ritmo.','El tema vuelve atrás y sigue en tiempo.',async h=>{await h.beats(8);await h.onBeat(A);await h.hot(A,0,'Saltar al cue 1');await h.beats(4);}),
 s('Un loop repite unos tiempos: te da margen si el otro tema aún no está listo.','Las mismas 4 pulsaciones una y otra vez.',async h=>{await h.press('#deckA .l4',()=>A.loop4(),'Loop de 4');await h.beats(12);}),
 s('Al salir del loop, el tema continúa desde donde está.','La música vuelve a avanzar.',async h=>{await h.press('#deckA .l4',()=>A.loop4(),'Salir del loop');await h.beats(8);}),
 s('Borrar los cues que ya no sirven mantiene los pads ordenados.','Sin cambios en el sonido.',async h=>{h.spot('#deckA .pad[data-i="0"]','Mantener 1 s: borrar');await h.sleep(1.4);A.hot[0]=null;ev('hotDel');A.ui();}),
],
'Scratch básico':[
 s('En el scratch el crossfader abre o corta de golpe; la curva CORTE lo permite.','Nada todavía.',async h=>{await h.load(B,'d13');await h.mode(B,'vinyl');await h.curve('cut');await goXF(h,0);}),
 s('Con el deck detenido, la mano es el motor: el sonido solo existe cuando mueves el disco.','Un “ahh” al pasar por el inicio.',async h=>{await h.pause(B);await h.scratch(B,4,{amp:.35});}),
 s('Adelante y atrás sin soltar: eso es el “baby scratch”. Mira la curva: es el recorrido del disco.','“Ahh-hha” parejo, al pulso.',async h=>{await h.scratch(B,16);}),
 s('Con batería de fondo se entrena el tiempo: adelante en el golpe, atrás en el contratiempo.','El scratch calza con el ritmo del otro deck.',async h=>{await h.load(A,'d2');await h.play(A);await h.onBeat(A);await h.scratch(B,16);h.viz('mix');}),
],
'SYNC: tu red de seguridad':[
 s('SYNC iguala tempo y fase de un golpe. Aquí lo aplicas sobre B.','El galope desaparece al instante.',async h=>{await h.load(A,'d1');await h.load(B,'d4');await h.play(A);await goXF(h,0);await h.play(B);await h.beats(6);await h.press('#deckB .sync',()=>B.sync(),'SYNC B');await h.beats(8);}),
 s('SYNC actúa una sola vez: si después mueves A, B no lo sigue.','Los bombos vuelven a separarse.',async h=>{await h.pitch('A',3,2);await h.beats(8);}),
 s('Basta pulsarlo de nuevo para volver a igualar.','Otra vez un solo bombo.',async h=>{await h.press('#deckB .sync',()=>B.sync(),'SYNC B');await h.beats(8);}),
],
'Desafío: mezcla a ciegas':[
 s('Sin ver los BPM, tu oído es el único medidor.','Aparecen puntos en lugar de números.',async h=>{await h.press('#btnSet',()=>{SET.hideBpm=true;saveSet();syncSettingsUI();},'Ajustes: ocultar BPM');}),
 s('Cordillera y Patagonia tienen tempos muy distintos: 8 BPM.','El pulso de A es la referencia.',async h=>{await h.load(A,'d1');await h.load(B,'d4');await goXF(h,-1);await h.play(A);await h.beats(8);}),
 s('Primero el pitch hasta frenar el galope; después, pequeños toques de jog para la fase.','La separación entre bombos se hace fija y luego desaparece.',async h=>{await h.onBeat(A);await h.play(B);await h.xf(0,1.5);await h.pitch('B',-4,1.5);await h.beats(4);await h.pitch('B',(A.effBpm()/B.bpm-1)*100,2);await h.align(B);await holdSay(10,'Mantengo la fase 10 segundos, sin mirar números.')(h);}),
 s('La transición es la misma de siempre: graves, frase y crossfader.','B queda sonando solo.',async h=>{await h.knob('B','low',-1,.8);await h.phrase(A);await h.knob('A','low',-1,.8);await h.knob('B','low',0,.8);await h.xf(1,3);await h.pause(A);}),
],
'Leer la pista':[
 s('La pista virtual simula al público: reacciona a energía, tempo, género y calidad de tus mezclas.','Mira el panel: es tu “gente”.',async h=>{h.viz('none');hub('pista');await h.sleep(1.5);
   await h.press('#scnC [data-s=club]',null,'Escenario Club');const on=q('#crOn');if(on&&/Abrir/.test(on.textContent)){await h.press('#crOn',null,'Abrir la pista');S.openedCrowd=true;}await h.sleep(3);}),
 s('La participación sube cuando la energía calza con la hora y no hay choques.','En tu sesión real, apunta a mantenerla sobre 60%. Durante la demo el público está en pausa.',async h=>{hub('pista');h.spot('#crM','Participación y energía');await h.sleep(6);}),
 s('En la pestaña Criterio entrenas decisiones de DJ: qué poner, cuándo y por qué.','Las respuestas explican el razonamiento. Esta parte la respondes tú.',async h=>{hub('criterio');h.spot('#hubTabs [data-t=criterio]','Pestaña Criterio');await h.sleep(6);closeCrowd();unhub();}),
],
'Gestión de energía':[
 s('La energía (E1 a E10) se sube de a poco. Saltos de más de 2 puntos se sienten forzados.','Mira la curva: cada tema es un escalón.',async h=>{h.viz('energy');energy([]);await h.load(A,'d5');await h.play(A);await goXF(h,-1);energy([4]);await h.beats(8);
   await h.load(B,'d2');await h.quickMix(A,B);energy([4,6]);await h.load(A,'d3');await h.quickMix(B,A);energy([4,6,7]);await h.load(B,'d4');await h.quickMix(A,B);energy([4,6,7,9]);}),
 s('Sostener significa no subir siempre: un respiro hace que el siguiente golpe de energía funcione.','La pista se mantiene arriba sin saturarse.',async h=>{h.viz('energy');await h.load(A,'d3');await h.quickMix(B,A);energy([4,6,7,9,7]);await h.sleep(3);}),
],
'Construir un set':[
 s('Un set cuenta una historia: preparar, llegar al punto alto y bajar.','Primero un tema tranquilo, luego cada vez más intenso.',async h=>{h.viz('energy');energy([]);await h.load(A,'d5');await h.play(A);await goXF(h,-1);energy([4]);await h.beats(8);await h.load(B,'d2');await h.quickMix(A,B);energy([4,6]);await h.load(A,'d4');await h.quickMix(B,A);energy([4,6,9]);await h.load(B,'d6');await h.quickMix(A,B);energy([4,6,9,6]);}),
 s('El punto más alto va en el medio: ni al abrir ni al cerrar.','La curva sube y luego baja.',async h=>{h.viz('energy');energy([4,6,9,6]);await h.sleep(5);}),
 s('La compatibilidad de tono y tempo entre temas seguidos es lo que hace que no se note el cambio.','Temas vecinos en la rueda Camelot suenan naturales.',async h=>{h.viz('camelot');camelot(['5A','4A']);await h.sleep(6);}),
],
'Sin mezcladora: solo teclado':[
 s('Todo lo que haces con el mouse tiene tecla. La guía rápida las muestra.','Nada todavía.',async h=>{h.viz('none');await h.press('#btnKeys',()=>{window.KEYS&&KEYS.open('guia');ev('kbOpen');},'Teclado');await h.sleep(5);}),
 s('Con los dos decks cargados se puede mezclar sin tocar el mouse.','Todavía nada.',async h=>{const m=q('#mKeys');if(m)m.classList.remove('open');h.viz('mix');await prepAB(h);await goXF(h,-1);}),
 s('Cada botón de la demo muestra la tecla que lo haría.','Entra A.',async h=>{await key(h,'A.play','#deckA .play');await h.beats(4);}),
 s('La pre-escucha deja oír B en los audífonos antes de soltarlo.','B entra en un bombo de A.',async h=>{await key(h,'B.pfl','.ch[data-id=B] .pfl');await h.onBeat(A);await key(h,'B.play','#deckB .play');}),
 s('El SYNC por teclado iguala igual que el botón.','Un solo bombo.',async h=>{await key(h,'B.sync','#deckB .sync');await holdSay(6,'Los mantengo juntos 6 segundos.')(h);}),
 s('Anular los graves de B antes de mostrarlo evita el doble bajo.','Entra B sin su bombo.',async h=>{await key(h,'B.lowKill','.ch[data-id=B] [data-k=low]');await h.xf(0,1.5);await h.beats(4);}),
 s('El intercambio de graves y el paso a B completan la transición.','B se queda con la pista.',async h=>{await h.phrase(A,4);await key(h,'A.lowKill','.ch[data-id=A] [data-k=low]');await key(h,'B.lowKill','.ch[data-id=B] [data-k=low]');await h.xf(1,2.5);}),
],
'Chirps':[
 s('El chirp usa las dos manos sobre un sonido que sube (“wah”).','Nada todavía.',async h=>{await h.load(B,'d14');await h.mode(B,'vinyl');await h.curve('cut');await goXF(h,0);}),
 s('Se parte siempre desde el comienzo del sonido.','Un “wah” corto al probar.',async h=>{await h.pause(B);await h.scratch(B,2,{amp:.3});}),
 s('El crossfader se cierra justo al devolver el disco: solo se oye la ida.','“Wah, wah, wah” sin el sonido de vuelta.',h=>h.scratch(B,8,{cuts:true,amp:.3})),
 s('Sobre el tema sonando hay que respetar el pulso.','Los chirps calzan con el ritmo.',async h=>{await h.load(A,'d2');await h.play(A);await h.onBeat(A);await h.scratch(B,16,{cuts:true,amp:.3});h.viz('mix');}),
],
'Cortes con el crossfader':[
 s('Con un sonido continuo, el crossfader decide cuándo se oye.','Un sonido sin pausas.',async h=>{await h.load(B,'d15');await h.curve('cut');await h.play(B);await goXF(h,0);await h.beats(4);}),
 s('Abrir y cerrar al golpe convierte un sonido plano en ritmo.','El sonido aparece y desaparece en cada tiempo.',h=>h.cuts(16,B)),
 s('Dos cortes por tiempo duplican la densidad del patrón.','Un tartamudeo rítmico, más rápido.',h=>h.cuts(32,B)),
],
'Baby scratch sobre un tema':[
 s('Este tema parte con el “ahh” solo, para escuchar cada movimiento.','Nada todavía.',async h=>{await h.load(B,'d13');await h.mode(B,'vinyl');await h.curve('cut');await goXF(h,0);}),
 s('El primer “ahh” es la materia prima del scratch.','El sonido aparece bajo la mano.',async h=>{await h.pause(B);B.seek(B.firstBeat*B.sr);await h.scratch(B,2,{amp:.35});}),
 s('Movimientos cortos, desde la muñeca y parejos.','“Ahh-hha” a tiempo.',h=>h.scratch(B,16)),
 s('Al entrar la batería, el scratch pasa a ser parte de la música.','El “ahh” conversa con el ritmo.',async h=>{await h.play(B);await h.beats(8);const a=B.playing;if(a)B.togglePlay();await h.load(A,'d2');await h.play(A);await h.onBeat(A);await h.scratch(B,32);h.viz('mix');}),
],
'Juggle de campanas':[
 s('Cada compás de este tema tiene una campana distinta: son tus “notas”.','Una campana diferente en cada compás.',async h=>{await h.load(B,'d16');await h.pads(B,'hot');await goXF(h,0);await h.play(B);await h.beats(4);}),
 s('Un hot cue por campana deja cada sonido en un pad.','Se marcan al sonar, sin cortar la música.',async h=>{for(let i=0;i<4;i++){await h.until(()=>{const b=B.beatsF()%4;return b<0.15;},5);await h.hot(B,i,`Cue ${i+1}`);await h.beats(3,B);}}),
 s('Saltar entre pads al ritmo reordena la melodía.','Las campanas suenan en un orden nuevo.',async h=>{for(const i of [0,2,1,3,0,0,2,1,3,3,1,2,0,2,3,1]){await h.onBeat(B);h.spot(`#deckB .pad[data-i="${i}"]`,`Salto ${i+1}`);B.hotPress(i);}}),
 s('La gracia es no perder el pulso: cada salto cae en un tiempo.','Un patrón que se repite, como una frase nueva.',async h=>{for(const i of [0,1,0,2,0,1,0,3,0,1,0,2,3,2,1,0]){await h.onBeat(B);h.spot(`#deckB .pad[data-i="${i}"]`,`Salto ${i+1}`);B.hotPress(i);}}),
],
'Mezcla armónica':[
 s('La rueda Camelot dice qué tonos combinan: el mismo número o el vecino.','Nada todavía; mira la rueda.',async h=>{h.viz('camelot');camelot(['5A','4A']);await prepAB(h);await h.sleep(4);}),
 s('Vecinos (5A y 4A) permiten mezclas largas sin que las notas peleen.','Las dos melodías conviven.',async h=>{await h.play(A);await h.xf(-1,.8);await h.onBeat(A);await h.press('#deckB .sync',()=>B.sync(),'SYNC B');await h.play(B);await h.press('#deckB .sync',()=>B.sync(),'SYNC B');await h.xf(0,3);await holdSay(16,'Los mantengo 16 segundos en fase.')(h);}),
 s('Con tonos compatibles la transición puede ser lenta y suave.','Un cambio casi imperceptible.',async h=>{await h.knob('B','low',-1,.5);await h.phrase(A);await h.knob('A','low',-1,1);await h.knob('B','low',0,1);await h.xf(1,4);await h.pause(A);await h.knob('A','low',0,.4);}),
 s('8A está lejos de 4A y 5A: así suena un choque, para que lo reconozcas.','Notas que “pelean”, sensación de desafinado.',async h=>{camelot(['4A','8A']);h.viz('camelot');A.seek(A.firstBeat*A.sr);await h.load(B,'d1');await h.xf(0,.8);await h.play(A);await h.onBeat(A);await h.press('#deckB .sync',()=>B.sync(),'SYNC B');await h.play(B);await h.press('#deckB .sync',()=>B.sync(),'SYNC B');await h.beats(16);}),
],
'Filtro y efectos en la transición':[
 s('Un filtro y un efecto hacen que el cambio parezca parte de la música.','Los dos temas, el segundo aún cerrado.',async h=>{await prepAB(h);await h.play(A);await h.xf(-1,.8);await h.onBeat(A);await h.play(B);B.sync();}),
 s('Cerrar el filtro del que entra esconde sus agudos y su melodía.','B, cuando aparezca, sonará “bajo el agua”.',h=>h.knob('B','filter',-0.75)),
 s('El Beat FX marca el momento del cambio con una cola al ritmo.','Un eco que repite al tempo.',async h=>{await h.phrase(A);await h.press('#fxOn',null,'Beat FX ON');await h.xf(0,2.5);await h.knob('B','filter',0,3);}),
 s('Al terminar se apaga el efecto y todo vuelve al centro.','Queda B, limpio.',async h=>{await h.knob('A','low',-1,.8);await h.xf(1,3);await h.pause(A);if(FX.on)await h.press('#fxOn',null,'Beat FX OFF');await h.knob('A','low',0,.4);}),
],
};
/* el panel Pulse vive dentro de pulse.js: se maneja por sus botones */
function hub(tab){if(window.PULSE&&PULSE.openHub)PULSE.openHub(tab);}
function unhub(){const x=q('#hubX');if(x&&q('#mPulse.open'))x.click();}
/* si la demo abrió la pista virtual, la vuelve a cerrar */
function closeCrowd(){if(!S.openedCrowd)return;S.openedCrowd=false;hub('pista');const b=q('#crOn');if(b&&/Cerrar/.test(b.textContent))b.click();unhub();}
async function key(h,id,sel){
 const K=window.KEYS,combo=K&&K.KB.assign[id];h.spot(sel,combo?`Tecla ${K.label(combo)}`:'(sin tecla asignada)');h.say(combo?`Pulso la tecla ${K.label(combo)}.`:'Esta acción no tiene tecla asignada.');await h.sleep(1.2);
 const open=q('.modal.open');if(open)open.classList.remove('open');
 if(combo){const p=combo.split('+'),code=p.pop(),o={code,shiftKey:p.includes('Shift'),altKey:p.includes('Alt'),bubbles:true,cancelable:true};
  document.dispatchEvent(new KeyboardEvent('keydown',o));await h.sleep(.2);document.dispatchEvent(new KeyboardEvent('keyup',o));}
}

/* ---------- visualización ---------- */
let CV,G,energies=[],keysHi=[],trace=[];
const energy=a=>{energies=a;},camelot=a=>{keysHi=a;};
const COL={A:'#ff7a1a',B:'#29b6ff'},ACC='#b8ff3c',MUT='#8b8f9b',LINE='#2a2c34';
function paint(){
 if(!CV||!CV.offsetParent)return;const r=CV.getBoundingClientRect(),dpr=window.devicePixelRatio||1,W=Math.round(r.width),H=Math.round(r.height);if(!W||!H)return;
 if(CV.width!==W*dpr||CV.height!==H*dpr){CV.width=W*dpr;CV.height=H*dpr;}
 G.setTransform(dpr,0,0,dpr,0,0);G.clearRect(0,0,W,H);G.font='600 11px "Chakra Petch",sans-serif';G.textBaseline='middle';G.textAlign='left';
 S.paints++;({mix:paintMix,scratch:paintScratch,energy:paintEnergy,camelot:paintWheel,none:()=>{}}[S.viz]||paintMix)(W,H);
}
const bar=(x,y,w,h,v,col,label,center)=>{G.fillStyle='#1b1c22';G.fillRect(x,y,w,h);G.fillStyle=col;
 if(center){const m=y+h/2;G.fillRect(x,v>=0?m-v*h/2:m,w,Math.abs(v)*h/2);G.fillStyle=MUT;G.fillRect(x-2,m,w+4,1);}else G.fillRect(x,y+h-v*h,w,v*h);
 G.fillStyle=MUT;G.textAlign='center';G.fillText(label,x+w/2,y+h+9);G.textAlign='left';};
function paintMix(W,H){
 const rowH=(H-22)/2;
 [A,B].forEach((d,i)=>{const y=i*rowH,c=COL[d.id];
  G.fillStyle=c;G.fillText(`${d.id}  ${d.meta?d.meta.title:'vacío'}`,0,y+8);
  G.fillStyle=MUT;G.fillText(d.bpm?`${SET.hideBpm?'•••':d.effBpm().toFixed(1)} BPM ${d.playing?'▶':'❚❚'}`:'',0,y+22);
  // cuatro tiempos del compás
  const bw=Math.max(14,Math.min(34,(W*0.46)/4-4)),beat=d.loaded&&d.bpm?((Math.floor(d.beatsF())%4)+4)%4:-1,ph=d.loaded?d.phase():1;
  for(let k=0;k<4;k++){const x=k*(bw+4),on=k===beat&&d.playing;G.fillStyle=on?c:'#1b1c22';G.globalAlpha=on?1-ph*0.6:1;G.fillRect(x,y+32,bw,rowH-44);G.globalAlpha=1;G.fillStyle=on?'#0b0c0e':MUT;G.textAlign='center';G.fillText(k+1,x+bw/2,y+32+(rowH-44)/2);G.textAlign='left';}
  // controles del canal
  const x0=W*0.54,m=MX[d.id],h=rowH-22,step=Math.max(24,(W-x0-10)/5);
  [['HI',m.hi,true],['MID',m.mid,true],['LOW',m.low,true],['CFX',m.filter,true],['VOL',m.fader,false]].forEach(([l,v,ct],j)=>bar(x0+j*step,y+2,9,h,v||0,c,l,ct));
 });
 // fase y crossfader
 const y=H-12,half=W*0.46;
 G.fillStyle=MUT;G.fillText('Bombos',0,y);const px=62,pw=half-px;G.fillStyle='#1b1c22';G.fillRect(px,y-4,pw,8);G.fillStyle=MUT;G.fillRect(px+pw/2,y-7,1,14);
 if(A.playing&&B.playing){const pe=wrapPh(B.phase()-A.phase());G.fillStyle=Math.abs(pe)<0.05?ACC:'#ff5a5a';G.beginPath();G.arc(px+pw/2+clamp(pe*2,-1,1)*pw/2,y,6,0,7);G.fill();}
 const x=W*0.56,w=W*0.4;G.fillStyle=COL.A;G.fillText('A',x-14,y);G.fillStyle=COL.B;G.fillText('B',x+w+6,y);G.fillStyle='#1b1c22';G.fillRect(x,y-3,w,6);G.fillStyle='#fff';G.fillRect(x+(MX.xf+1)/2*w-4,y-9,8,18);
}
function paintScratch(W,H){
 const d=B.scratching||B.touching?B:A.scratching||A.touching?A:B,now=performance.now();
 if(d.loaded)trace.push({t:now,p:d.posEst()/d.sr,o:(d===A?MX.xf<0.9:MX.xf>-0.9)||MX.curve!=='cut'});
 while(trace.length&&now-trace[0].t>4000)trace.shift();if(trace.length<2)return;
 const ps=trace.map(x=>x.p),lo=Math.min(...ps),span=Math.max(0.3,Math.max(...ps)-lo),px=x=>W-(now-x.t)/4000*W,py=x=>H-16-(x.p-lo)/span*(H-36);
 for(let i=1;i<trace.length;i++){const a=trace[i-1],b=trace[i];G.strokeStyle=b.o?ACC:'#565a66';G.lineWidth=b.o?4:2;G.beginPath();G.moveTo(px(a),py(a));G.lineTo(px(b),py(b));G.stroke();}
 G.fillStyle=MUT;G.fillText('Recorrido del disco: sube = adelante, baja = atrás',0,8);G.fillStyle=ACC;G.fillText('━ se oye',0,H-4);G.fillStyle='#8b8f9b';G.fillText('━ cortado',70,H-4);
}
function paintEnergy(W,H){
 G.fillStyle=MUT;G.fillText('Energía de cada tema del set (1 a 10)',0,8);
 const n=Math.max(5,energies.length),px=i=>20+i*(W-40)/(n-1),py=e=>H-14-(e-1)/9*(H-40);
 G.strokeStyle=LINE;G.lineWidth=1;for(const e of [2,4,6,8,10]){G.beginPath();G.moveTo(16,py(e));G.lineTo(W,py(e));G.stroke();G.fillStyle=MUT;G.fillText(e,0,py(e));}
 G.strokeStyle=ACC;G.lineWidth=3;G.beginPath();energies.forEach((e,i)=>i?G.lineTo(px(i),py(e)):G.moveTo(px(i),py(e)));G.stroke();
 energies.forEach((e,i)=>{G.fillStyle=ACC;G.beginPath();G.arc(px(i),py(e),6,0,7);G.fill();G.fillStyle='#fff';G.textAlign='center';G.fillText('E'+e,px(i),py(e)-14);G.textAlign='left';});
}
function paintWheel(W,H){
 const cx=H/2+4,cy=H/2,R=H/2-4;
 for(let n=1;n<=12;n++)for(const [L,r0,r1] of [['B',R*0.68,R],['A',R*0.36,R*0.66]]){const k=n+L,a0=(n-3.5)*Math.PI/6,a1=a0+Math.PI/6-0.03,hi=keysHi.indexOf(k);
  G.fillStyle=hi===0?COL.A:hi===1?COL.B:'#1b1c22';G.beginPath();G.arc(cx,cy,r1,a0,a1);G.arc(cx,cy,r0,a1,a0,true);G.fill();
  const am=(a0+a1)/2,rm=(r0+r1)/2;G.fillStyle=hi>=0?'#0b0c0e':MUT;G.textAlign='center';G.font=`600 ${R<80?8:10}px "Chakra Petch",sans-serif`;G.fillText(k,cx+Math.cos(am)*rm,cy+Math.sin(am)*rm);}
 G.textAlign='left';G.font='600 12px "Chakra Petch",sans-serif';
 const [a,b]=keysHi;if(!a||!b)return;const d=(parseInt(b)-parseInt(a)+12)%12,ok=d===0||((d===1||d===11)&&a.slice(-1)===b.slice(-1)),x=H+24;
 G.fillStyle=COL.A;G.fillText(a,x,cy-18);G.fillStyle=COL.B;G.fillText(b,x+40,cy-18);G.fillStyle=ok?ACC:'#ff5a5a';G.fillText(ok?'Vecinos: combinan':'Lejanos: chocan',x,cy+4);
}

/* ---------- panel, foco y control ---------- */
function ui(){
 let p=q('#demo');if(p)return p;
 p=document.createElement('section');p.id='demo';p.hidden=true;p.setAttribute('aria-label','Demo explicada');
 p.innerHTML=`<header><b id="dmTitle"></b><span id="dmCount"></span><i></i>
  <button id="dmPause">⏸ Pausa</button><button id="dmNext">⏭ Siguiente</button><button id="dmManual" title="Espera tu clic después de cada paso">Paso a paso</button><button id="dmSlow" title="Más tiempo para leer">Más lento</button><button id="dmExit" aria-label="Salir de la demo">✕ Salir</button></header>
  <div class="dm-body"><div class="dm-text" aria-live="polite"><h4 id="dmStep"></h4><p id="dmNow"></p><dl><dt>Por qué</dt><dd id="dmWhy"></dd><dt>Escucha</dt><dd id="dmHear"></dd></dl>
   <div class="dm-end" hidden><button id="dmTry">Ahora te toca a ti</button><button id="dmAgain">Repetir demo</button><button id="dmNextLes">Siguiente demo</button></div></div>
  <canvas id="dmViz"></canvas></div><ol id="dmDots"></ol>`;
 document.body.appendChild(p);
 const ring=document.createElement('div');ring.id='dmRing';ring.hidden=true;ring.innerHTML='<span></span>';document.body.appendChild(ring);
 CV=q('#dmViz');G=CV.getContext('2d');
 q('#dmPause').onclick=togglePause;q('#dmExit').onclick=()=>stop();
 q('#dmNext').onclick=()=>{if(S.paused)togglePause();if(S.waiting)S.next=true;else S.fast=true;};
 q('#dmManual').onclick=()=>{S.manual=!S.manual;q('#dmManual').classList.toggle('on',S.manual);};
 q('#dmSlow').onclick=()=>{S.slow=!S.slow;q('#dmSlow').classList.toggle('on',S.slow);};
 q('#dmAgain').onclick=()=>start(S.i);
 q('#dmTry').onclick=async()=>{const i=S.i;await stop();startLesson(i);};
 q('#dmNextLes').onclick=()=>{const n=nextLesson(S.i);if(n!=null)start(n);else stop();};
 return p;
}
function say(t){const e=q('#dmNow');if(e)e.textContent=t;}
let held=[];
function togglePause(){
 if(!S.on)return;S.paused=!S.paused;q('#dmPause').textContent=S.paused?'▶ Seguir':'⏸ Pausa';
 if(S.paused){held=[A,B].filter(d=>d.playing);held.forEach(d=>d.togglePlay());}else{held.forEach(d=>{if(!d.playing)d.togglePlay();});held=[];}
}
/* sigue al control señalado y comprueba la meta del paso, igual que la lección */
function frameLoop(tk){
 if(tk!==S.token)return;
 const ring=q('#dmRing'),el=S.target&&q(S.target);
 if(el&&el.offsetParent!==null){const r=el.getBoundingClientRect();ring.hidden=false;const pad=6;
  Object.assign(ring.style,{left:r.left-pad+'px',top:r.top-pad+'px',width:r.width+pad*2+'px',height:r.height+pad*2+'px'});
  const l=ring.firstChild;l.textContent=S.label;l.hidden=!S.label;ring.classList.toggle('low',r.top<60);ring.classList.toggle('right',r.left>innerWidth-160);}
 else ring.hidden=true;
 const L=LESSONS[S.i];
 if(!S.ok&&!S.paused&&S.step>=0&&S.step<L.steps.length){HOLD.__last=null;let ok=false;try{ok=L.steps[S.step].ok();}catch(e){}
  if(ok){S.ok=true;S.log[S.step]=true;const d=q('#dmDots').children[S.step];if(d)d.classList.add('ok');q('#dmStep').classList.add('ok');}}
 paint();requestAnimationFrame(()=>frameLoop(tk));
}
function reveal(){const el=S.target&&q(S.target),p=q('#demo');if(!el)return;const r=el.getBoundingClientRect(),free=innerHeight-p.offsetHeight;if(r.bottom>free||r.top<0)el.scrollIntoView({block:'center',behavior:'smooth'});}

/* ---------- estado limpio antes y después ---------- */
let saved=null;
function neutral(){
 [A,B].forEach(d=>{if(d.playing)d.togglePlay();d.loop=null;d.lin=null;d.send({t:'loop',s:-1,e:-1});if(d.loaded)d.setPct(0);d.bend=0;d.send({t:'bend',v:0});d.mode='vinyl';d.padMode='hot';d.pfl=false;smooth(d.cueG.gain,0);const b=q(`.ch[data-id=${d.id}] .pfl`);if(b)b.classList.remove('on');d.ui();});
 ['A','B'].forEach(id=>{['gain','hi','mid','low','filter'].forEach(k=>CTL[id][k].set(0));CTL[id].fader.set(.85);});
 XF.set(0);if(FX.on)q('#fxOn').click();if(MX.curve!=='smooth')q('#curve').click();
}
function save(){
 const P=window.PULSE;let hot=null;try{hot=localStorage.getItem('dj_hotcues');}catch(e){}
 saved={hot,hide:SET.hideBpm,curve:MX.curve,tick:P&&P.tick,mute:P&&P._S.mute};
 if(P){P._S.mute=true;P.tick=()=>{};} // la demo no cuenta para tu progreso
}
function restore(){
 if(!saved)return;neutral();[A,B].forEach(d=>{d.hot=d.hot.map(()=>null);d.ui();});
 try{if(saved.hot==null)localStorage.removeItem('dj_hotcues');else localStorage.setItem('dj_hotcues',saved.hot);}catch(e){}
 SET.hideBpm=saved.hide;saveSet();syncSettingsUI();if(saved.curve!==MX.curve)q('#curve').click();
 closeCrowd();
 const P=window.PULSE;if(P){P.tick=saved.tick;P._S.mute=saved.mute;}
 saved=null;
}
async function start(i){
 const L=LESSONS[i],script=L&&SCRIPTS[L.t];if(!script){toast('Esta lección todavía no tiene demo',2000);return;}
 if(!ctx){toast('Primero se necesita el audio encendido',2000);return;}
 if(window.PULSE&&PULSE._auto&&PULSE._auto.on){toast('Primero detén el AUTO MIX',2200);return;}
 ui();const tk=++S.token;resumeCtx();
 if(!S.on)save();
 Object.assign(S,{on:true,i,step:-1,paused:false,fast:false,next:false,waiting:false,viz:'mix',target:null,label:'',ok:false,log:[]});
 energies=[];keysHi=[];trace=[];held=[];
 document.querySelectorAll('.modal.open').forEach(m=>m.classList.remove('open'));q('#lessonCard').hidden=true;LES=null;
 neutral();CUTS.n=0;for(const k in EV)delete EV[k];for(const k in HOLD)delete HOLD[k];TAPBPM=0;
 document.body.classList.add('demo-on');q('#demo').hidden=false;q('.dm-end').hidden=true;q('#dmPause').textContent='⏸ Pausa';
 q('#dmTitle').textContent='Demo · '+L.t;
 q('#dmDots').innerHTML=L.steps.map((_,k)=>`<li>${k+1}</li>`).join('');
 const h=helpers(tk);frameLoop(tk);
 try{
  const intro=(n,why,hear)=>{q('#dmStep').textContent=n;q('#dmWhy').textContent=why;q('#dmHear').textContent=hear;say('');};
  q('#dmCount').textContent='Introducción';intro(L.d,L.intro,'Mira los controles marcados en verde: son los que se van a mover.');await h.sleep(7);
  for(let k=0;k<script.length;k++){
   const st=script[k];S.step=k;S.ok=false;S.fast=false;S.target=null;S.label='';HOLD.__last=null;
   q('#dmStep').classList.remove('ok');q('#dmCount').textContent=`Paso ${k+1} de ${script.length}`;
   [...q('#dmDots').children].forEach((d,n)=>d.classList.toggle('cur',n===k));
   intro(L.steps[k].t,st.why,st.hear);say('Lee la explicación; en un momento lo hago.');await h.sleep(4);say('Haciéndolo…');
   const watch=setInterval(reveal,600);
   try{await st.run(h);}finally{clearInterval(watch);}
   await h.sleep(.3);say(S.ok?'Paso conseguido.':'Paso mostrado.');await h.sleep(2.2);
   if(S.manual){S.waiting=true;say('Pulsa ⏭ Siguiente cuando quieras seguir.');await h.until(()=>S.next||!S.manual,3600);S.next=false;S.waiting=false;}
  }
  S.step=script.length;S.target=null;S.viz=S.viz==='none'?'mix':S.viz;[A,B].forEach(d=>{if(d.playing)d.togglePlay();});
  q('#dmCount').textContent='Terminada';intro('Demo terminada',L.tip||'',"Ahora repítelo con tus manos: la lección te va marcando cada paso.");
  q('.dm-end').hidden=false;q('#dmNextLes').hidden=nextLesson(i)==null;S.done=true;
 }catch(e){if(e!==STOP){console.error(e);say('La demo se detuvo por un error. Cierra y vuelve a intentarlo.');}}
}
async function stop(){
 if(!S.on)return;S.token++;S.on=false;S.paused=false;
 await new Promise(r=>setTimeout(r,60)); // que la acción en curso alcance a soltar el disco o el jog
 document.body.classList.remove('demo-on');q('#demo').hidden=true;q('#dmRing').hidden=true;
 document.querySelectorAll('.modal.open').forEach(m=>m.classList.remove('open'));
 restore();buildAcad();
}

/* ---------- botones de entrada ---------- */
function init(){
 const base=window.buildAcad;
 window.buildAcad=function(){base();document.querySelectorAll('#lesList .les').forEach(b=>{const L=LESSONS[+b.dataset.i];if(!L||!SCRIPTS[L.t])return;
  const row=document.createElement('div');row.className='lesRow';b.replaceWith(row);const d=document.createElement('button');d.className='lesDemo';d.innerHTML='▶ Demo<small>explicada</small>';d.setAttribute('aria-label','Demo explicada de '+L.t);d.onclick=()=>start(+b.dataset.i);row.append(b,d);});};
 const box=q('#lessonCard .lcBtns');if(box){const b=document.createElement('button');b.id='lcDemo';b.textContent='▶ Demo';b.onclick=()=>{if(LES!=null)start(LES);};box.prepend(b);}
 window.addEventListener('keydown',e=>{if(!S.on)return;if(e.code==='Escape'){e.preventDefault();e.stopPropagation();stop();}else if(e.code==='Space'){e.preventDefault();e.stopPropagation();togglePause();}},true);
 q('#btnAssist')&&q('#btnAssist').addEventListener('click',()=>stop(),true);
 buildAcad();
}
window.DEMO={quick:false,start,stop,state:S,scripts:SCRIPTS};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
