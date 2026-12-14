/* DECKS · Perfiles de controladoras.
   Cada perfil es solo datos: qué mensaje MIDI llega y qué función de DECKS dispara (normal y con SHIFT),
   qué luces se encienden, cómo se llama cada control y qué controles no tiene.
   Las claves son "estado:nota" en hexadecimal (ej. "90:0c" = CUE del deck izquierdo).
   Fuentes: FLX4 = diagrama oficial de Pioneer para rekordbox (funciones) y mapa de la comunidad de Mixxx (mensajes).
   DDJ-200 = solo mapa de la comunidad de Mixxx; falta probarlo con el equipo. */
(function(){
'use strict';
const hex=n=>n.toString(16);
const DECKS=[['A',0],['B',1]];
const PADGRP={0x00:'hot',0x10:'padfx',0x20:'jump',0x30:'samp',0x40:'na',0x50:'padfx',0x60:'loop',0x70:'na'};

/* ---------- DDJ-FLX4 ---------- */
function flx4(){
 const notas={},cc={},capaShift={};
 for(const [D,ch] of DECKS){
  const st=hex(0x90+ch);
  const n={0x3f:'shift',0x0b:'play',0x0e:'nada',0x0c:'cue',0x48:'toStart',0x58:'sync',0x60:'range',
   0x10:'loopIn',0x11:'loopOut',0x4c:'nada',0x4e:'nada',0x4d:'loop4',0x50:'activeLoop',
   0x51:'callPrev',0x53:'callNext',0x3e:'callDel',0x3d:'callSave',0x68:'tap',0x54:'pfl',0x36:'touch',0x67:'touch',
   0x1b:'pm.hot',0x1e:'pm.padfx',0x20:'pm.jump',0x6d:'pm.loop',0x22:'pm.samp',0x69:'pmNA',0x6b:'pmNA',0x6f:'pmNA'};
  for(const k in n)notas[st+':'+hex(+k)]=D+'.'+n[k];
  /* pads: 97/99 sin SHIFT, 98/9a con SHIFT; la nota dice el modo (decenas) y el pad (unidades) */
  for(const [sh,base] of [['pad',0x97],['padS',0x98]])for(const g in PADGRP)for(let i=0;i<8;i++)
   notas[hex(base+ch*2)+':'+hex(+g+i)]=D+'.'+sh+'.'+PADGRP[g]+'.'+i;
  const b=hex(0xb0+ch);
  for(const [d1,a] of [[0x00,'tempo'],[0x13,'fader'],[0x04,'gain'],[0x07,'hi'],[0x0b,'mid'],[0x0f,'low'],[0x17,'filter'],[0x22,'jogScratch'],[0x21,'jogBend'],[0x23,'jogBend'],[0x29,'jogSearch']])cc[b+':'+hex(d1)]=D+'.'+a;
 }
 Object.assign(notas,{'96:46':'loadA','96:47':'loadB','96:68':'related','96:7a':'libView','96:41':'browsePress','96:42':'openFolder','96:63':'hpMaster'});
 for(const [st,D] of [['94','A'],['95','B']]){
  Object.assign(notas,{[st+':10']:'fxAsg'+D,[st+':11']:'fxAsg'+D,[st+':63']:'fxSelNext',[st+':64']:'fxSelPrev',[st+':4a']:'fxDivDown',[st+':4b']:'fxDivUp',[st+':47']:'fxToggle',[st+':43']:'fxOff',[st+':66']:'fxAuto',[st+':6b']:'fxTap'});
  /* con SHIFT mantenido, por si el botón manda la misma nota que sin SHIFT */
  for(let i=0;i<128;i++)if(![0x10,0x11,0x63,0x64,0x47,0x43].includes(i))capaShift[st+':'+hex(i)]=(i===0x4a||i===0x66)?'fxAuto':'fxTap';
 }
 Object.assign(capaShift,{'96:46':'related','96:47':'libView','b6:40':'zoom'});
 Object.assign(cc,{'b6:40':'browse','b6:64':'zoom','b6:1f':'xf','b6:17':'filterA','b6:18':'filterB','b6:c':'hpmix','b4:2':'fxLevel'});
 return{
  id:'flx4',nombre:'DDJ-FLX4',detecta:'flx4',notas,cc,capaShift,
  /* luces: la misma nota que manda el botón. La segunda nota de cada par es la capa SHIFT (sin probar) */
  luces:{play:[0x0b,0x47],cue:[0x0c,0x48],loop:[0x4d,0x50],loopIn:[0x10,0x4c],loopOut:[0x11,0x4e],pfl:[0x54,0x68],vu:0x02,pads:'modos',fx:[[0x94,0x47],[0x95,0x47]]},
  sin:[],
  ayuda:{},
  nota:'Mapa precargado según el diagrama oficial de Pioneer para rekordbox.<br><b>Con SHIFT:</b> CUE = inicio del tema · BEAT SYNC = rango de tempo (6 / 10 / 16 / WIDE) · 4 BEAT = Active Loop · ◀ CALL = borrar cue o loop de memoria · ▶ CALL = guardarlo · 🎧 CUE = Tap BPM · fader o crossfader = arranque con fader · LOAD 1 = relacionados · LOAD 2 = biblioteca · girar BROWSE = zoom · pulsar BROWSE = abrir carpeta · FX SELECT = efecto anterior · BEAT ◁ / ▷ = BPM auto / tap.<br><b>No disponibles:</b> KEYBOARD, KEY SHIFT, PAD FX 2 y Release FX.'
 };
}

/* ---------- DDJ-200 ---------- */
function ddj200(){
 const notas={},cc={};
 for(const [D,ch] of DECKS){
  const st=hex(0x90+ch);
  const n={0x3f:'shift',0x0b:'play',0x0c:'cue',0x48:'toStart',0x58:'sync',0x60:'range',0x54:'pfl',0x36:'touch',0x67:'touch'};
  for(const k in n)notas[st+':'+hex(+k)]=D+'.'+n[k];
  notas[st+':68']='load'+D; /* SHIFT + 🎧 CUE: cargar el tema marcado */
  for(let i=0;i<8;i++){notas[hex(0x97+ch*2)+':'+hex(i)]=D+'.padGen.'+i;notas[hex(0x98+ch*2)+':'+hex(i)]=D+'.padS.hot.'+i;}
  const b=hex(0xb0+ch);
  for(const [d1,a] of [[0x00,'tempo'],[0x13,'fader'],[0x07,'hi'],[0x0b,'mid'],[0x0f,'low'],[0x22,'jogScratch'],[0x21,'jogBend'],[0x23,'jogBend'],[0x29,'jogSearch']])cc[b+':'+hex(d1)]=D+'.'+a;
 }
 Object.assign(notas,{'96:63':'hpMaster','96:59':'padCycle'});
 Object.assign(cc,{'b6:1f':'xf','b6:17':'filterA','b6:18':'filterB'});
 const pantalla='La DDJ-200 no tiene este control: hazlo en la pantalla de DECKS.';
 return{
  id:'ddj200',nombre:'DDJ-200',detecta:'ddj[- _]?200',notas,cc,capaShift:{},
  luces:{play:[0x0b],cue:[0x0c],pfl:[0x54],pads:'hot'},
  sin:['load','l4','trim','tap','beatfx','browse','padmodes'],
  ayuda:{
   load:'La DDJ-200 no tiene perilla BROWSE ni botones LOAD: elige el tema en la pantalla. SHIFT + 🎧 CUE de un deck carga en ese deck el tema marcado.',
   l4:pantalla,trim:pantalla,low:'Perilla LOW del canal en la DDJ-200.',tap:'Toca el botón TAP en la pantalla de DECKS (o la tecla T).',
   pads:'Los 8 pads de cada deck. La DDJ-200 no tiene botones de modo: elige el modo en la pantalla, o rótalo con el botón TRANSITION FX.',
   cfx:'Perilla CFX de cada canal.',mode:'Toca la parte de arriba del jog para agarrarlo (scratch) o gira el borde para frenar o empujar.'
  },
  nota:'Mapa precargado, <b>todavía sin probar con el equipo</b>: PLAY, CUE, SHIFT, BEAT SYNC, jog, TEMPO, EQ, CFX, faders, crossfader, CUE de audífonos, botón MASTER, los 8 pads (siguen el modo que ves en pantalla), SHIFT + 🎧 CUE = cargar tema y TRANSITION FX = cambiar modo de pads. Si algo no responde, asígnalo abajo. La DDJ-200 no trae tarjeta de sonido: para pre-escuchar usa en 🔊 Salida “Audífonos divididos” con su cable divisor.'
 };
}

const manual={id:'manual',nombre:'Otra controladora',detecta:null,notas:{},cc:{},capaShift:{},luces:{},sin:[],
 ayuda:{'*':'Usa el control que asignaste para esta función; si no asignaste ninguno, hazlo en la pantalla.'},
 nota:'Sin mapa previo: pulsa <b>Aprender</b> en cada función y luego toca el botón o mueve la perilla. Asigna primero “SHIFT (mantener)”: después, lo que aprendas mientras lo mantienes apretado queda como segunda función.'};

/* ---------- prueba guiada: cada paso dice qué apretar y qué mensaje se espera ---------- */
function pruebaFlx4(){
 const P=[],p=(g,t,...e)=>P.push({g,t,esperado:e});
 const d='Deck izquierdo';
 p(d,'PLAY / PAUSA','90:b');p(d,'SHIFT + PLAY / PAUSA (en rekordbox no hace nada)','90:e','90:47','90:b');
 p(d,'CUE','90:c');p(d,'SHIFT + CUE','90:48');
 p(d,'BEAT SYNC','90:58');p(d,'SHIFT + BEAT SYNC','90:60');
 p(d,'Toca el disco por arriba y gíralo','90:36','b0:22');p(d,'SHIFT + gira el disco','90:67','b0:29');p(d,'Gira el borde del disco','b0:21','b0:23');
 p(d,'Mueve el fader TEMPO','b0:0','b0:20');
 p(d,'IN (loop)','90:10');p(d,'OUT (loop)','90:11');p(d,'4 BEAT / EXIT','90:4d');p(d,'SHIFT + 4 BEAT / EXIT','90:50');
 p(d,'CUE/LOOP CALL ◀','90:51');p(d,'SHIFT + CALL ◀','90:3e');p(d,'CUE/LOOP CALL ▶','90:53');p(d,'SHIFT + CALL ▶','90:3d');
 p(d,'Botón HOT CUE','90:1b');p(d,'Pad 1 (arriba a la izquierda)','97:0');p(d,'SHIFT + pad 1','98:0');
 p(d,'Botón PAD FX1','90:1e');p(d,'Pad 1','97:10');p(d,'SHIFT + pad 1','98:10');
 p(d,'Botón BEAT JUMP','90:20');p(d,'Pad 1','97:20');p(d,'SHIFT + pad 7','98:26');p(d,'SHIFT + pad 8','98:27');
 p(d,'Botón SAMPLER','90:22');p(d,'Pad 1','97:30');p(d,'SHIFT + pad 1','98:30');
 p(d,'SHIFT + botón HOT CUE (KEYBOARD)','90:69');p(d,'SHIFT + botón PAD FX1 (PAD FX 2)','90:6b');p(d,'SHIFT + botón BEAT JUMP (BEAT LOOP)','90:6d');p(d,'Pad 1','97:60');p(d,'SHIFT + botón SAMPLER (KEY SHIFT)','90:6f');
 p(d,'🎧 CUE del canal 1','90:54');p(d,'SHIFT + 🎧 CUE del canal 1','90:68');
 p('Deck derecho','PLAY / PAUSA','91:b');p('Deck derecho','SHIFT + CUE','91:48');
 const m='Navegador';
 p(m,'Gira la perilla BROWSE','b6:40');p(m,'SHIFT + gira BROWSE','b6:64','b6:40');p(m,'Aprieta la perilla BROWSE','96:41');p(m,'SHIFT + aprieta BROWSE','96:42');
 p(m,'LOAD 1','96:46');p(m,'SHIFT + LOAD 1','96:68','96:46');p(m,'LOAD 2','96:47');p(m,'SHIFT + LOAD 2','96:7a','96:47');
 const f='Efectos (BEAT FX)';
 p(f,'FX SELECT','94:63','95:63');p(f,'SHIFT + FX SELECT','94:64','95:64');
 p(f,'BEAT ◀','94:4a','95:4a');p(f,'SHIFT + BEAT ◀','94:66','95:66','94:4a');p(f,'BEAT ▶','94:4b','95:4b');p(f,'SHIFT + BEAT ▶','94:6b','95:6b','94:4b');
 p(f,'Gira LEVEL/DEPTH','b4:2','b5:2');p(f,'BEAT FX ON/OFF','94:47','95:47');p(f,'SHIFT + BEAT FX ON/OFF','94:43','95:43');p(f,'Mueve el selector de canal (1 / 2 / 1&2)','94:10','94:11','95:10','95:11');
 const x='Mezclador';
 p(x,'Fader del canal 1','b0:13','b0:33');p(x,'SHIFT + sube el fader del canal 1','b0:13','b0:33');p(x,'SHIFT + mueve el crossfader','b6:1f','b6:3f');
 p(x,'Perilla CFX del canal 1','b6:17','b6:37','b0:17','b0:37');p(x,'Botón CUE bajo MASTER LEVEL','96:63');
 p(x,'SMART CFX');p(x,'SHIFT + SMART CFX');p(x,'SMART FADER');
 return P;
}
function pruebaDdj200(){
 const P=[],p=(g,t,...e)=>P.push({g,t,esperado:e});
 const d='Deck izquierdo';
 p(d,'PLAY / PAUSA','90:b');p(d,'CUE','90:c');p(d,'SHIFT + CUE','90:48');p(d,'BEAT SYNC','90:58');p(d,'SHIFT + BEAT SYNC','90:60');
 p(d,'Toca el disco y gíralo','90:36','b0:22');p(d,'SHIFT + gira el disco','90:67','b0:29');p(d,'Gira el borde del disco','b0:21','b0:23');p(d,'Fader TEMPO','b0:0','b0:20');
 p(d,'Pad 1','97:0');p(d,'SHIFT + pad 1','98:0');p(d,'🎧 CUE','90:54');p(d,'SHIFT + 🎧 CUE','90:68');
 p('Deck derecho','PLAY / PAUSA','91:b');p('Deck derecho','Pad 1','99:0');
 const x='Mezclador';
 p(x,'HI del canal 1','b0:7','b0:27');p(x,'MID del canal 1','b0:b','b0:2b');p(x,'LOW del canal 1','b0:f','b0:2f');p(x,'CFX del canal 1','b6:17','b6:37');
 p(x,'Fader del canal 1','b0:13','b0:33');p(x,'Crossfader','b6:1f','b6:3f');p(x,'Botón MASTER','96:63');p(x,'TRANSITION FX','96:59');p(x,'SHIFT + TRANSITION FX','96:5a','96:59');
 return P;
}

/* ---------- nombres para el monitor ---------- */
const NOM={shift:'SHIFT',play:'Play / Pausa',cue:'CUE',toStart:'Ir al inicio del tema',sync:'BEAT SYNC',range:'Rango de tempo',loopIn:'Loop IN',loopOut:'Loop OUT',loop4:'Loop de 4 / salir',activeLoop:'Active Loop',
 callPrev:'CALL ◀ (cue anterior / loop ÷2)',callNext:'CALL ▶ (cue siguiente / loop ×2)',callDel:'Borrar cue o loop de memoria',callSave:'Guardar cue o loop en memoria',tap:'Tap BPM',pfl:'CUE de audífonos',touch:'Tocar el disco',pmNA:'Modo no disponible en DECKS',nada:'Sin función (igual que en rekordbox)',
 tempo:'Fader TEMPO',fader:'Fader de canal',gain:'TRIM',hi:'EQ HI',mid:'EQ MID',low:'EQ LOW',filter:'CFX',jogScratch:'Disco: scratch',jogBend:'Disco: empujar / frenar',jogSearch:'Disco: búsqueda rápida',
 loadA:'Cargar en el deck A',loadB:'Cargar en el deck B',related:'Temas relacionados',libView:'Vista de biblioteca',browsePress:'Cambiar entre lista y carpetas',openFolder:'Abrir carpeta',browse:'Recorrer la lista',zoom:'Zoom de la onda',hpMaster:'Audífonos: master / pre-escucha',padCycle:'Cambiar modo de pads',
 fxAsgA:'BEAT FX en canal 1',fxAsgB:'BEAT FX en canal 2',fxSelNext:'Efecto siguiente',fxSelPrev:'Efecto anterior',fxDivDown:'Tiempo del efecto −',fxDivUp:'Tiempo del efecto +',fxToggle:'BEAT FX sí / no',fxOff:'Apagar BEAT FX',fxAuto:'BPM automático',fxTap:'Tap BPM',fxLevel:'LEVEL/DEPTH',
 xf:'Crossfader',filterA:'CFX canal 1',filterB:'CFX canal 2',hpmix:'Mezcla de audífonos'};
const PADNOM={hot:'HOT CUE',padfx:'PAD FX',jump:'BEAT JUMP',samp:'SAMPLER',loop:'BEAT LOOP',na:'modo no disponible'};
function nombre(a){
 if(!a)return'Sin asignar';
 const p=a.split('.');
 if(p[0]!=='A'&&p[0]!=='B')return NOM[a]||a;
 const D='Deck '+p[0];
 if(p[1]==='pad'||p[1]==='padS')return`${D} · ${p[1]==='padS'?'SHIFT + ':''}pad ${+p[3]+1} (${PADNOM[p[2]]})`;
 if(p[1]==='padGen')return`${D} · pad ${+p[2]+1}`;
 if(p[1]==='pm')return`${D} · modo ${PADNOM[p[2]]}`;
 return`${D} · ${NOM[p[1]]||p[1]}`;
}

const F=flx4();F.prueba=pruebaFlx4();
const M=ddj200();M.prueba=pruebaDdj200();
const PERFILES={flx4:F,ddj200:M,manual};
/* qué perfil corresponde al nombre MIDI que informa el equipo */
const detectar=n=>/ddj[- _]?200/i.test(n)?'ddj200':/flx4|ddj/i.test(n)?'flx4':'manual';
window.CONTROLADORAS={PERFILES,detectar,nombre};
})();
