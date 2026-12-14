/* ================= PULSE AI COACH · módulo ================= */
(function(){
'use strict';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const T=()=>performance.now()/1000;
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const rnd=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=a[i];a[i]=a[j];a[j]=t;}return a;};
const pct=v=>Math.round(v*100);
const ready=()=>!!(ctx&&A.xg&&MX.A&&MX.A.fader!=null);
const bothLoaded=()=>A.loaded&&B.loaded&&A.bpm&&B.bpm;

/* ---------- TEMAS DEMO ADICIONALES ---------- */
const NEWD=[
 {id:'d5',title:'Chiloé',artist:'Demo Escuela DJ · Deep house',bpm:118,root:43,key:'Sol menor · 6A',seed:3,col:'#7bd389',genre:'Deep House'},
 {id:'d6',title:'Elqui',artist:'Demo Escuela DJ · Nu-disco',bpm:112,root:40,key:'Mi menor · 9A',seed:2,col:'#ff8fb1',genre:'Disco'},
 {id:'d7',title:'Rapa Nui',artist:'Demo Escuela DJ · Progressive',bpm:122,root:47,key:'Si menor · 10A',seed:4,col:'#9b8cff',genre:'Progressive'},
 {id:'d8',title:'Antofagasta',artist:'Demo Escuela DJ · EDM',bpm:128,root:44,key:'Sol# menor · 1A',seed:1,col:'#ffd166',genre:'EDM'},
 {id:'d9',title:'Magallanes',artist:'Demo Escuela DJ · Trance',bpm:136,root:42,key:'Fa# menor · 11A',seed:3,col:'#5ec8ff',genre:'Trance'},
];
NEWD.forEach(d=>{if(!DEMOS.find(x=>x.id===d.id))DEMOS.push(d);});
const DEMO_GENRE={d1:'House',d2:'House',d3:'Tech House',d4:'Techno'};
DEMOS.forEach(d=>{if(!d.genre)d.genre=DEMO_GENRE[d.id]||'House';});
const GENRES=['House','Deep House','Tech House','Techno','Progressive','EDM','Trance','Disco','Hip-Hop','Open Format'];
const SUB={'House':'House clásico','Deep House':'Deep / melódico','Tech House':'Tech house groovero','Techno':'Techno de pista','Progressive':'Progressive melódico','EDM':'Big room / electro','Trance':'Uplifting trance','Disco':'Nu-disco / funk','Hip-Hop':'Hip-hop','Open Format':'Formato abierto'};

/* ---------- TONALIDAD / CAMELOT ---------- */
const NOTE=['Do','Do#','Re','Re#','Mi','Fa','Fa#','Sol','Sol#','La','La#','Si'];
function camFromPc(pc,minor){let n=((minor?8+7*(pc-9):8+7*pc)%12+12)%12;if(n===0)n=12;return n+(minor?'A':'B');}
function parseCam(s){const m=/(^|[^\d])(\d{1,2})\s*([AB])(?![a-z])/i.exec(String(s||''));if(!m)return null;const n=+m[2];if(n<1||n>12)return null;return n+m[3].toUpperCase();}
const NN={c:0,'c#':1,db:1,d:2,'d#':3,eb:3,e:4,f:5,'f#':6,gb:6,g:7,'g#':8,ab:8,a:9,'a#':10,bb:10,b:11};
function parseMusicalKey(s){const m=/^\s*([a-g])([#b]?)\s*(m|min|minor|menor)?\s*$/i.exec(String(s||''));if(!m)return null;const pc=NN[(m[1]+m[2]).toLowerCase()];if(pc==null)return null;return camFromPc(pc,!!m[3]);}
function camScore(a,b){
 if(!a||!b)return{s:50,txt:'Tonalidad desconocida en uno de los temas'};
 const na=parseInt(a,10),nb=parseInt(b,10),la=a.slice(-1),lb=b.slice(-1),d=((nb-na)%12+12)%12,dist=Math.min(d,12-d);
 if(dist===0&&la===lb)return{s:100,txt:'Misma tonalidad'};
 if(dist===0)return{s:85,txt:'Relativas mayor/menor (mismo número)'};
 if(dist===1&&la===lb)return{s:92,txt:'Vecinas en la rueda Camelot (±1)'};
 if(dist===1)return{s:62,txt:'Cambio diagonal: funciona si la mezcla es corta'};
 if(dist===2&&la===lb)return{s:60,txt:'Salto de ±2: sube la tensión (energy boost)'};
 if(d===7&&la===lb)return{s:55,txt:'+7 en Camelot: sube un semitono, efecto de “levantada”'};
 return{s:20,txt:'Tonalidades que chocan'};
}
const KMAJ=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],KMIN=[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
function corr(x,y){const mx=avg(x),my=avg(y);let a=0,b=0,c=0;for(let i=0;i<12;i++){const dx=x[i]-mx,dy=y[i]-my;a+=dx*dy;b+=dx*dx;c+=dy*dy;}return a/Math.sqrt(b*c+1e-12);}
function detectKey(buf){
 const sr=buf.sampleRate,L=buf.getChannelData(0),R=buf.numberOfChannels>1?buf.getChannelData(1):L,N=8192,F=36,len=L.length;
 if(len<N*6)return null;
 const win=new Float32Array(N);for(let i=0;i<N;i++)win[i]=0.5-0.5*Math.cos(2*Math.PI*i/(N-1));
 const notes=[];for(let m=48;m<96;m++){const f=440*Math.pow(2,(m-69)/12);notes.push({pc:m%12,c:2*Math.cos(2*Math.PI*f/sr)});}
 const chroma=new Array(12).fill(0),x=new Float32Array(N);
 for(let k=0;k<F;k++){const st=Math.floor(len*(0.1+0.8*k/F));if(st+N>len)break;
  for(let i=0;i<N;i++)x[i]=(L[st+i]+R[st+i])*0.5*win[i];
  const fr=new Array(12).fill(0);
  for(const n of notes){let s1=0,s2=0;const c=n.c;for(let i=0;i<N;i++){const s0=x[i]+c*s1-s2;s2=s1;s1=s0;}fr[n.pc]+=Math.sqrt(Math.max(0,s1*s1+s2*s2-c*s1*s2));}
  let mx=1e-9;for(let i=0;i<12;i++)if(fr[i]>mx)mx=fr[i];for(let i=0;i<12;i++)chroma[i]+=fr[i]/mx;}
 let best=-2,bk=0,bm=true;
 for(let r=0;r<12;r++){const v=[];for(let i=0;i<12;i++)v.push(chroma[(i+r)%12]);const cM=corr(v,KMAJ),cm=corr(v,KMIN);if(cM>best){best=cM;bk=r;bm=false;}if(cm>best){best=cm;bk=r;bm=true;}}
 return{cam:camFromPc(bk,bm),name:NOTE[bk]+(bm?' menor':' mayor'),strength:clamp(best,0,1)};
}

/* ---------- ANÁLISIS MUSICAL ---------- */
function guessGenre(bpm,f){
 if(!bpm)return['Open Format','—'];
 if(bpm<100)return['Hip-Hop',bpm<88?'Boom bap / lo-fi':'Hip-hop moderno'];
 if(bpm<115)return['Disco',f.dens>0.55?'Nu-disco':'Disco / funk'];
 if(bpm<121)return f.bass>0.45?['House','House clásico']:['Deep House','Deep / melódico'];
 if(bpm<127)return f.dens>0.55&&f.bass>0.4?['Tech House','Tech house groovero']:['House','House'];
 if(bpm<131)return f.harm>0.55?['Progressive','Progressive melódico']:['Techno','Techno de pista'];
 if(bpm<142)return['Trance','Uplifting / progressive trance'];
 return['EDM','Hard dance (o doble tiempo)'];
}
function roleOf(e,harm,dens){if(e>=8)return'Peak Time';if(e>=6)return'Build-Up';if(e>=4)return harm>0.55&&dens<0.5?'Recovery':'Warm-Up';return harm>0.5?'Closing':'Warm-Up';}
function analyzeBuf(buf,pk,bpm,fb,meta){
 meta=meta||{};const sr=buf.sampleRate,fps=sr/pk.hop;
 const L=buf.getChannelData(0);let s=0,c=0;for(let i=0;i<L.length;i+=64){s+=L[i]*L[i];c++;}
 const rmsDb=10*Math.log10(s/Math.max(1,c)+1e-12);
 let mf=0,ml=0,n=0;for(let i=0;i<pk.n;i++){if(pk.full[i]>0.04){mf+=pk.full[i];ml+=pk.low[i];n++;}}mf/=n||1;ml/=n||1;
 let on=0;for(let i=2;i<pk.n;i++){if(pk.full[i]-pk.full[i-1]>0.1&&pk.full[i-1]-pk.full[i-2]<=0.1)on++;}
 const dur=buf.length/sr,beats=bpm?dur*bpm/60:dur*2,dens=clamp(on/Math.max(1,beats)/3,0,1);
 let cam=parseCam(meta.key),keyName=meta.key?String(meta.key).split('·')[0].trim():'',ks=0.6,keyEst=false;
 if(!cam){const k=detectKey(buf);if(k){cam=k.cam;keyName=k.name;ks=k.strength;keyEst=true;}}
 const harm=clamp(0.55*ks+0.45*clamp((mf-ml*0.5)*1.8,0,1),0,1);
 let drops=[],changes=[],intro=0,outro=0,nb=0,reg=0.5;
 if(bpm){
  const bl=4*60/bpm*fps,f0=(fb||0)*fps;nb=Math.max(0,Math.floor((pk.n-f0)/bl));const bv=[];
  for(let b=0;b<nb;b++){let a=0,m=0;const s0=Math.floor(f0+b*bl),e0=Math.floor(f0+(b+1)*bl);for(let i=s0;i<e0&&i<pk.n;i++){a+=pk.low[i]+0.5*pk.full[i];m++;}bv.push(a/Math.max(1,m));}
  const dif=[];for(let b=0;b<nb;b++){if(b<2||b>nb-2){dif.push(0);continue;}const w=Math.min(4,b,nb-b);let x=0,y=0;for(let k=1;k<=w;k++){x+=bv[b-k];y+=bv[b+k-1];}dif.push((y-x)/w);}
  for(let b=1;b<nb-1;b++){const v=dif[b];if(Math.abs(v)>0.08&&Math.abs(v)>=Math.abs(dif[b-1])&&Math.abs(v)>=Math.abs(dif[b+1])){const last=changes[changes.length-1];if(last&&b-last.b<4){if(Math.abs(v)>Math.abs(last.v))changes[changes.length-1]={b,v};}else changes.push({b,v});}}
  drops=changes.filter(x=>x.v>0.12&&x.b>8).map(x=>x.b);
  const rises=changes.filter(x=>x.v>0),falls=changes.filter(x=>x.v<0);
  intro=rises.length?Math.min(rises[0].b,32):0;outro=falls.length?Math.max(0,nb-falls[falls.length-1].b):0;
  reg=changes.length?changes.filter(x=>{const m=x.b%8;return m<=1||m>=7;}).length/changes.length:0.5;
 }
 const bpmN=bpm?clamp((bpm-95)/40,0,1):0.5,loudN=clamp((rmsDb+28)/20,0,1);
 const e=0.5*bpmN+0.2*clamp(ml*1.3,0,1)+0.2*dens+0.1*loudN,energy=clamp(Math.round(1+e*9),1,10);
 const g=meta.genre?[meta.genre,SUB[meta.genre]||meta.genre]:guessGenre(bpm,{dens,bass:ml,harm});
 const complexity=clamp(Math.round(1+9*(0.35*dens+0.25*(1-reg)+0.2*harm+0.2*clamp(changes.length/10,0,1))),1,10);
 const diff=clamp(Math.round(1+complexity/10*3+((bpm&&(bpm<110||bpm>132))?1:0)),1,5);
 return{bpm,cam,keyName,keyEst,energy,bass:clamp(ml*1.2,0,1),harm,dens,complexity,genre:g[0],sub:g[1],role:roleOf(energy,harm,dens),reg,drops,intro,outro,nb,diff};
}

/* ---------- COMPATIBILIDAD ---------- */
function compat(a,b,da,db){
 if(!a||!b||!a.bpm||!b.bpm)return null;
 let r=b.bpm/a.bpm,half='';if(r>1.4){r/=2;half=' (doble tiempo)';}else if(r<0.71){r*=2;half=' (medio tiempo)';}
 const dp=Math.abs(r-1)*100,sB=clamp(100-Math.max(0,dp-2)*12.5,0,100),need=(1/r-1)*100;
 const H=camScore(a.cam,b.cam),dE=b.energy-a.energy;
 const sE=dE>=0&&dE<=2?100:dE===-1?85:dE===3?60:dE===-2?65:30;
 let sP,live=false;
 if(da&&db&&da.playing&&db.playing&&da.bpm&&db.bpm){live=true;const pa=da.beatsF()/4,pb=db.beatsF()/4;let d=((pb-pa)%8+8)%8;d=Math.min(d,8-d);sP=clamp(100-d*22,0,100);}
 else sP=Math.round(50+50*Math.min(a.reg,b.reg));
 const dropsAl=a.drops.length&&b.drops.length&&((b.drops[0]-a.drops[0])%8+8)%8===0;
 const sS=clamp(40+(b.intro>=8?25:0)+(a.outro>=8?20:0)+(dropsAl?15:0),0,100);
 const score=Math.round(0.25*sB+0.25*H.s+0.2*sE+0.15*sP+0.15*sS);
 const cat=score>=85?['Excelente','c-ex']:score>=70?['Muy buena','c-mb']:score>=55?['Buena','c-bu']:['Riesgosa','c-ri'];
 const L=[];
 L.push(dp<=2?['✅',`BPM cercano (${dp.toFixed(1)}%)${half}: un toque de pitch basta.`]:dp<=6?['⚠️',`Diferencia de ${dp.toFixed(1)}%${half}: el tema que entra necesita ${need>0?'+':'−'}${Math.abs(need).toFixed(1)}% de pitch.`]:['❌',`Diferencia de ${dp.toFixed(1)}%${half}: demasiado para un blend; mejor corte en frase o loop.`]);
 L.push([H.s>=85?'✅':H.s>=55?'⚠️':'❌',`${H.txt} (${a.cam||'?'} → ${b.cam||'?'}).`]);
 L.push(dE>=0&&dE<=2?['✅',`Energía progresiva (E${a.energy} → E${b.energy}).`]:dE<0?['⚠️',`Baja la energía (E${a.energy} → E${b.energy}): sirve como respiro o Recovery.`]:['⚠️',`Salto de energía fuerte (E${a.energy} → E${b.energy}): prepáralo con un break.`]);
 L.push([sP>=80?'✅':'⚠️',live?(sP>=80?'Frases alineadas ahora mismo.':'Las frases no están alineadas: el “1” de cada tema no coincide.'):(sP>=80?'Fraseo regular en ambos temas (cada 8 compases).':'Fraseo poco regular: cuenta los compases antes de entrar.')]);
 L.push([sS>=75?'✅':'⚠️',dropsAl?'Drops compatibles: caen en la misma posición de frase.':(b.intro>=8?`El tema que entra tiene intro mezclable (${b.intro} compases).`:'Intro corta: tendrás poco tiempo para mezclar.')]);
 let rec;
 if(sB<40)rec='Corte en el “1” de una frase, o un loop/echo-out del tema que sale. No intentes un blend largo.';
 else if(H.s>=85&&sB>=80)rec='Mezcla larga de 16 a 32 compases con intercambio de graves en un cambio de frase.';
 else if(H.s<55)rec='Mezcla corta (8 compases) usando filtro o EQ para esconder el choque tonal.';
 else if(dE>=3)rec='Usa el break del tema que sale para resetear la energía antes de soltar el nuevo.';
 else rec='Blend de 8 a 16 compases: entra en frase y cambia los graves en el siguiente “1”.';
 return{score,cat:cat[0],cls:cat[1],lines:L,rec,h:H.s,sB,sE,sP,sS,dE};
}

/* ---------- ESTADO ---------- */
const C={tPlay:0,tBoth:0,tPhase:0,bpmErr:0,jog:0,pitch:0,eq:0,loop:0,hot:0,xf:0,sync:0,swaps:0,loopWraps:0,loopExit:0,fx:0,filt:0,scr:0,xp:0,err:{beatmatch:0,fase:0,sync:0,eq:0,brusca:0,fraseo:0,energia:0},trans:[]};
const S={mute:false,streak:0,grace:0,mile:0,streaks:[],flamT:0,bmT:0,accT:0,lastNudgeT:-99,nudgePre:0,nudgeEval:false,
 lastPitch:{A:0,B:0},pDir:{A:0,B:0},pTravel:{A:0,B:0},pitchRev:[],epT:{},prevMX:{},lowSt:{A:'o',B:'o'},lowT:{A:{k:-99,o:-99},B:{k:-99,o:-99}},
 trans:null,dom:null,lastSyncT:-99,obsQ:[],cur:null,lastShown:-99,said:{},hist:[],lastPos:{A:0,B:0},lastRec:{},detOpen:false,detT:0,hubT:0};
let SETLOG=[];
const ERR_TXT={beatmatch:'Beatmatching (tempo)',fase:'Fase (bombos desfasados)',sync:'Uso excesivo de SYNC',eq:'Uso de EQ (graves acumulados)',brusca:'Transiciones bruscas',fraseo:'Fraseo',energia:'Saltos de energía'};
let STATS=LS.get('dj_pulse_stats',{err:{}});
let XPd=LS.get('dj_pulse_xp',{xp:0,log:[]});
let BEST=LS.get('dj_pulse_best',{});
let QZ=LS.get('dj_pulse_quiz',{ok:0,n:0});
const RANKS=[['Principiante',0],['Selector',250],['Mezclador',800],['DJ de Club',2000],['DJ Profesional',4500],['Maestro de la Cabina',9000]];
function rankIdx(x){let i=0;for(let k=0;k<RANKS.length;k++)if(x>=RANKS[k][1])i=k;return i;}
let xpFlash=null;
function xp(n,why){const b=rankIdx(XPd.xp);XPd.xp+=n;C.xp+=n;XPd.log.unshift([Date.now(),n,why]);if(XPd.log.length>40)XPd.log.length=40;LS.set('dj_pulse_xp',XPd);xpFlash={t:T(),txt:`+${n} XP · ${why}`};
 const a=rankIdx(XPd.xp);if(a>b)toast(`🏆 Nuevo rango: <b>${RANKS[a][0]}</b>`,3500);}
function epi(k){const t=T();if(t-(S.epT[k]||-9)>0.7)C[k]++;S.epT[k]=t;}

/* ---------- OBSERVACIONES DEL COACH ---------- */
function obs(txt,prio=1,action){
 if(!SET.coach&&!action)return;const t=T();if(S.said[txt]&&t-S.said[txt]<60)return;
 if(S.obsQ.find(o=>o.txt===txt))return;S.obsQ.push({txt,prio,action});S.obsQ.sort((a,b)=>b.prio-a.prio);if(S.obsQ.length>4)S.obsQ.length=4;
}
function obsTick(){
 const t=T(),el=$('#pbObs');if(!el)return;
 if(S.cur&&t>S.cur.until){S.cur=null;el.innerHTML='';el.className='';}
 if(!S.cur&&S.obsQ.length&&t-S.lastShown>(S.obsQ[0].prio>=2?4:8)){
  const o=S.obsQ.shift();S.cur={...o,until:t+(o.action?16:7)};S.lastShown=t;S.said[o.txt]=t;S.hist.unshift([new Date().toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'}),o.txt]);if(S.hist.length>20)S.hist.length=20;
  el.className=o.action?'rec':'';
  el.innerHTML=`<span class="ob">🧠 ${esc(o.txt)}</span>`+(o.action?`<button id="obGo">${esc(o.action.label)}</button><button class="gh" id="obNo">Ahora no</button>`:'');
  if(o.action){$('#obGo').onclick=()=>{S.cur.until=0;o.action.fn();};$('#obNo').onclick=()=>{S.cur.until=0;};}
 }
}
const RECS={
 beatmatch:['Hemos detectado dificultades igualando el tempo. ¿Deseas hacer una práctica específica de beatmatching?','sinSync'],
 fase:['Hemos detectado dificultades manteniendo la sincronía. ¿Deseas hacer una práctica de fase de 16 beats?','fase16'],
 sync:['Estás usando SYNC en casi todas las mezclas. ¿Probamos una práctica sin SYNC para entrenar el oído?','sinSync'],
 eq:['Los graves se acumulan seguido en tus mezclas. ¿Hacemos una práctica de intercambio de graves?','graves'],
 brusca:['Varias transiciones fueron bruscas. ¿Practicamos una mezcla larga con intercambio de graves?','graves'],
 fraseo:['Tus entradas suelen caer fuera de frase. ¿Hacemos una práctica de fraseo?','fraseo'],
 energia:['Hay saltos de energía bruscos entre temas. ¿Entrenamos criterio con la pista virtual?','__criterio']
};
function err(type){
 C.err[type]++;STATS.err[type]=(STATS.err[type]||0)+1;LS.set('dj_pulse_stats',STATS);
 const n=C.err[type]-(SES.base?SES.base.err[type]:0),t=T();
 if(n>0&&n%3===0&&t-(S.lastRec[type]||-999)>240){S.lastRec[type]=t;const r=RECS[type];
  obs(r[0],3,{label:'Practicar',fn:()=>{if(r[1]==='__criterio')openHub('criterio');else startDrill(DRILLS.find(d=>d.id===r[1]));}});}
}

/* ---------- SENSOR: qué te falta + curso a medida ----------
   Lee tus fallos de siempre (STATS.err) y las funciones que nunca has usado (STATS.use),
   y arma una lista corta de lecciones y prácticas. Mientras mezclas, avisa de lo que no estás usando. */
const SKILLS=[
 {t:'Igualar el tempo a oído',err:['beatmatch'],les:3,dr:'sinSync'},
 {t:'Mantener la fase',err:['fase'],les:4,dr:'fase16'},
 {t:'Mezclar sin depender de SYNC',err:['sync'],les:8,dr:'sinSync'},
 {t:'Graves y transiciones suaves',err:['eq','brusca'],les:5,dr:'graves'},
 {t:'Entrar en frase',err:['fraseo'],les:2,dr:'fraseo'},
 {t:'Criterio de energía entre temas',err:['energia'],les:null,hub:'criterio'},
];
const GAPS=[
 {k:['hot','loop'],les:6,why:'Todavía no usas hot cues ni loops.',live:'Llevas un buen rato mezclando sin hot cues ni loops. ¿Vemos cómo guardar puntos para saltar al instante?'},
 {k:['fx'],les:19,why:'Todavía no usas Beat FX.',live:'No has usado Beat FX en esta sesión. Un efecto bien puesto esconde el cambio entre temas. ¿Lo practicamos?'},
 {k:['filt'],les:19,why:'Todavía no tocas el filtro (CFX).',live:'No has tocado el filtro (CFX) en esta sesión. Cerrarlo en el tema que entra suaviza la transición. ¿Lo practicamos?'},
];
let gapSaid={},gapT=0;
function useBump(k){const u=STATS.use||(STATS.use={});const n=u[k]=(u[k]||0)+1;if(n===1||n%25===0)LS.set('dj_pulse_stats',STATS);}
const usedEver=g=>g.k.reduce((a,k)=>a+((STATS.use||{})[k]||0),0);
function gapCheck(){
 const t=T();if(t-gapT<10)return;gapT=t;
 if(!SES.active||!SES.base)return;
 if(C.tBoth-(SES.base.tBoth||0)<300)return; // 5 minutos con los dos decks sonando
 for(let i=0;i<GAPS.length;i++){const g=GAPS[i];if(gapSaid[i])continue;
  if(g.k.reduce((a,k)=>a+((C[k]||0)-(SES.base[k]||0)),0)>0)continue;
  gapSaid[i]=1;obs(g.live,2,{label:'Ver lección',fn:()=>startLesson(g.les)});break;}
}
function course(){
 const E=STATS.err||{},items=[];
 SKILLS.map(s=>({s,n:s.err.reduce((a,k)=>a+(E[k]||0),0)})).filter(x=>x.n>=2).sort((a,b)=>b.n-a.n).slice(0,3)
  .forEach(({s,n})=>items.push({why:`${s.t}: ${n} fallos detectados en tus sesiones`,les:s.les,dr:s.dr,hub:s.hub}));
 const seen=new Set();GAPS.filter(g=>usedEver(g)===0&&!seen.has(g.les)&&seen.add(g.les)).slice(0,2).forEach(g=>{const same=GAPS.filter(h=>h.les===g.les&&usedEver(h)===0);items.push({why:same.length>1?'Todavía no usas efectos ni el filtro en tus transiciones.':g.why,les:g.les});});
 return items;
}
function courseHTML(){
 const known=Object.keys(STATS.err||{}).some(k=>STATS.err[k]>0)||Object.keys(STATS.use||{}).length>0,it=known?course():[];
 if(!it.length){const nx=LESSON_ORDER.find(i=>!PROG[i]);
  return `<div class="crs"><b>🎯 Tu curso a medida</b><p>${known?'Por ahora no detecto nada que reforzar. Sigue con los capítulos.':'Todavía no tengo datos tuyos. Mezcla una sesión con los dos decks sonando y aquí verás qué practicar primero.'}</p>${nx!=null?`<button class="btn s" data-crs="l" data-id="${nx}">Seguir con: ${esc(LESSONS[nx].t)}</button>`:''}</div>`;}
 return `<div class="crs"><b>🎯 Tu curso a medida</b><small>Según lo que detecté en tus sesiones</small>`+it.map(x=>`<div class="crsR"><span>${esc(x.why)}</span><span class="crsB">${x.les!=null?`<button class="btn s" data-crs="l" data-id="${x.les}">${PROG[x.les]?'✓ ':''}Lección: ${esc(LESSONS[x.les].t)}</button>`:''}${x.dr?`<button class="btn s" data-crs="d" data-id="${x.dr}">Práctica</button>`:''}${x.hub?`<button class="btn s" data-crs="h" data-id="${x.hub}">Entrenar</button>`:''}</span></div>`).join('')+'</div>';
}
function courseGo(k,id){$('#mAcad').classList.remove('open');if(k==='l')startLesson(+id);else if(k==='d')startDrill(DRILLS.find(x=>x.id===id));else openHub(id);}

/* ---------- SESIÓN / INFORME ---------- */
const SES={active:false,base:null,last:null};
/* historial de informes: se guarda en este equipo (los 100 más recientes) */
const reports=()=>LS.get('dj_pulse_reports',[]).map(r=>({...r,date:new Date(r.date)}));
function saveReport(r){const L=LS.get('dj_pulse_reports',[]);L.unshift(r);LS.set('dj_pulse_reports',L.slice(0,100));}
SES.last=reports()[0]||null;
// si se cierra la app sin tocar "Terminar", la sesión (de 2 minutos o más) igual queda en el historial
addEventListener('pagehide',()=>{if(SES.active&&T()-SES.base.t>=120){try{saveReport(buildReport(SES.base,'Informe de la sesión'));}catch(e){console.warn(e);}SES.active=false;}});
function histCard(){const L=reports(),v=(r,k)=>{const x=r.tech.find(t=>t[0].startsWith(k));return x?x[1]:'—';};
 return `<div class="card"><h4>🗂 Historial de informes <small class="mut">(${L.length})</small></h4>${L.length?L.map((r,i)=>`<div class="kbRow"><span>${r.date.toLocaleString('es-CL',{dateStyle:'medium',timeStyle:'short'})}<br><small class="mut">${fmt(r.dur)} · en fase ${esc(v(r,'Tiempo en fase'))} · tempo ${esc(v(r,'Precisión BPM'))} · cambios de graves ${esc(v(r,'Intercambios'))}</small></span><button class="btn" data-rep="${i}">Ver</button><button class="kbx" data-repdel="${i}" title="Borrar este informe">✕</button></div>`).join(''):'<p class="mut">Aquí quedarán tus informes al terminar cada sesión.</p>'}</div>`;}
function snap(){const o={};for(const k in C){if(k==='trans')continue;o[k]=typeof C[k]==='object'?{...C[k]}:C[k];}o.transN=C.trans.length;o.setN=SETLOG.length;o.t=T();return o;}
function startSession(quiet){SES.active=true;SES.base=snap();gapSaid={};if(!quiet)toast('Sesión de práctica iniciada',1400);}
function endSession(){if(!SES.active)return;const r=buildReport(SES.base,'Informe de la sesión');SES.last=r;SES.active=false;SES.base=null;saveReport(r);openReport(r);}
function buildReport(base,title){
 const d=k=>C[k]-(base[k]||0),de=k=>C.err[k]-(base.err[k]||0),tr=C.trans.slice(base.transN),sl=SETLOG.slice(base.setN);
 const dur=T()-base.t,tB=d('tBoth'),tP=d('tPhase'),phasePct=tB>3?tP/tB*100:null,bpmAcc=tB>3?d('bpmErr')/tB:null;
 const streak=Math.round(Math.max(S.streak,0,...S.streaks.filter(s=>s[0]>=base.t).map(s=>s[1])));
 const harmL=tr.map(x=>x.harm).filter(x=>x!=null),harm=harmL.length?avg(harmL):null;
 const enC=tr.length?clamp(100-avg(tr.map(x=>Math.max(0,Math.abs(x.dE||0)-1)*25)),0,100):null;
 const flow=tr.length?clamp(avg(tr.map(x=>(x.score!=null?x.score:60)*0.5+x.phRatio*30+(x.phraseOk?20:0)-(x.abrupt?25:0))),0,100):null;
 const titles=new Set(sl.map(x=>x.title).concat(tr.map(x=>x.toT))),cams=new Set(sl.map(x=>x.cam).filter(Boolean)),gens=new Set(sl.map(x=>x.genre).filter(Boolean));
 const variety=titles.size?clamp(titles.size*15+cams.size*10+gens.size*10,0,100):null;
 const riskV=tr.length?avg(tr.map(x=>100-(x.score!=null?x.score:60))):null;
 const risk=riskV==null?'—':riskV<25?'Bajo':riskV<45?'Medio':'Alto';
 const phraseR=tr.length?tr.filter(x=>x.phraseOk).length/tr.length:null;
 const tech=[['Precisión BPM (desvío medio)',bpmAcc==null?'—':'±'+bpmAcc.toFixed(2)+' BPM'],['Tiempo en fase',phasePct==null?'—':Math.round(phasePct)+'%'],['Mejor racha en fase',streak+' beats'],['Uso de jog / nudge',d('jog')+' veces'],['Uso de pitch',d('pitch')+' ajustes'],['Uso de EQ y filtro',d('eq')+' ajustes'],['Intercambios de graves',d('swaps')],['Loops',d('loop')],['Hot cues',d('hot')],['Movimientos de crossfader',d('xf')],['SYNC',d('sync')+' veces'],['Transiciones completas',tr.length]];
 const mus=[['Coherencia armónica',harm==null?'—':Math.round(harm)+'/100'],['Coherencia energética',enC==null?'—':Math.round(enC)+'/100'],['Calidad del flujo',flow==null?'—':Math.round(flow)+'/100'],['Variedad',variety==null?'—':Math.round(variety)+'/100'],['Riesgo asumido',risk]];
 const good=[],bad=[];
 if(phasePct!=null){if(phasePct>=70)good.push('Sostienes bien la fase cuando ambos temas suenan.');else if(phasePct<50)bad.push(['Pasaste mucho tiempo con los bombos desfasados.','fase16']);}
 if(bpmAcc!=null){if(bpmAcc<=0.15)good.push('Tu ajuste de tempo es preciso.');else if(bpmAcc>0.4)bad.push(['El tempo quedó desigualado varios segundos: afina el pitch antes de subir el fader.','sinSync']);}
 if(tr.length){if(d('sync')===0)good.push('Mezclaste sin SYNC: estás entrenando el oído.');else if(d('sync')>=Math.max(2,tr.length))bad.push(['Dependes del SYNC: intenta igualar a oído.','sinSync']);}
 if(d('swaps')>0)good.push('Usas el intercambio de graves como un profesional.');if(de('eq')>=2)bad.push(['Los graves se acumularon en varias mezclas.','graves']);
 if(phraseR!=null){if(phraseR>=0.7)good.push('Entras en frase: tus mezclas respetan la estructura.');else if(phraseR<0.4)bad.push(['Varias entradas cayeron fuera de frase.','fraseo']);}
 if(harm!=null){if(harm>=80)good.push('Eliges temas armónicamente compatibles.');else if(harm<60)bad.push(['Hubo choques tonales: revisa la rueda Camelot antes de elegir.','armonica']);}
 if(enC!=null){if(enC>=80)good.push('Manejas la energía de forma progresiva.');else if(enC<60)bad.push(['La energía dio saltos bruscos entre temas.','__criterio']);}
 if(de('brusca')>=2)bad.push(['Transiciones demasiado rápidas: alarga la mezcla a 8 o 16 compases.','graves']);
 if(!good.length)good.push('Completaste la práctica: la constancia es la base de todo.');
 if(!bad.length)bad.push(['Sin errores importantes: sube la dificultad (BPM ocultos, sin SYNC).','sinSync']);
 return{title,date:new Date(),dur,tech,mus,good:good.slice(0,3),bad:bad.slice(0,3),next:bad[0][1],xp:d('xp'),errs:Object.keys(ERR_TXT).map(k=>[ERR_TXT[k],de(k)]).filter(x=>x[1]>0),trans:tr};
}
function reportText(r){
 const L=[`DECKS · ${r.title} (${r.date.toLocaleString('es-CL')})`,`Duración: ${fmt(r.dur)} · XP ganada: ${r.xp}`,'','INFORME TÉCNICO'];
 r.tech.forEach(x=>L.push(`- ${x[0]}: ${x[1]}`));L.push('','INFORME MUSICAL');r.mus.forEach(x=>L.push(`- ${x[0]}: ${x[1]}`));
 L.push('','FORTALEZAS');r.good.forEach(x=>L.push('- '+x));L.push('','ÁREAS A MEJORAR');r.bad.forEach(x=>L.push('- '+x[0]));
 const nd=DRILLS.find(d=>d.id===r.next);L.push('','PRÓXIMO OBJETIVO: '+(nd?nd.t:'Entrenar criterio en la pista virtual'));return L.join('\n');
}
function openReport(r){
 const nd=DRILLS.find(d=>d.id===r.next);
 $('#repBody').innerHTML=`<p class="mut" style="margin-top:0">${r.date.toLocaleString('es-CL')} · duración ${fmt(r.dur)} · <span class="xpf">+${r.xp} XP</span></p>
 <h3>Informe técnico</h3><table>${r.tech.map(x=>`<tr><td>${x[0]}</td><td>${esc(x[1])}</td></tr>`).join('')}</table>
 <h3>Informe musical</h3><table>${r.mus.map(x=>`<tr><td>${x[0]}</td><td>${esc(x[1])}</td></tr>`).join('')}</table>
 ${r.trans.length?`<h3>Transiciones</h3><table>${r.trans.map(x=>`<tr><td>${esc(x.fromT)} → ${esc(x.toT)}<br><small class="mut">${x.phraseOk?'en frase':'fuera de frase'} · ${Math.round(x.phRatio*100)}% en fase${x.swap?' · cambio de graves':''}${x.sync?' · SYNC':''}${x.abrupt?' · brusca':''}</small></td><td>${x.score!=null?x.score+'%':'—'}</td></tr>`).join('')}</table>`:''}
 ${r.errs.length?`<h3>Errores detectados</h3><table>${r.errs.map(x=>`<tr><td>${x[0]}</td><td>${x[1]}</td></tr>`).join('')}</table>`:''}
 <h3>Fortalezas</h3><ul>${r.good.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
 <h3>Áreas a mejorar</h3><ul>${r.bad.map(x=>`<li>${esc(x[0])}</li>`).join('')}</ul>
 <h3>Próximo objetivo</h3><p>${nd?esc(nd.t)+': '+esc(nd.d):'Entrenar criterio de energía en la pista virtual.'}</p>
 <div class="brow"><button class="btn acc" id="repGo">🎯 Practicar el objetivo</button><button class="btn ai" id="repAI">🧠 Análisis del coach IA</button><button class="btn" id="repCopy">Copiar informe</button></div>
 <div class="aiout" id="repOut"></div>`;
 $('#mRep').classList.add('open');
 $('#repGo').onclick=()=>{$('#mRep').classList.remove('open');if(nd)startDrill(nd);else openHub('criterio');};
 $('#repCopy').onclick=()=>copyText(reportText(r),$('#repCopy'));
 $('#repAI').onclick=()=>askAI(aiPrompt('Analiza este informe de práctica y dame: 1) lo que hice bien, 2) el error más importante y por qué pasa, 3) un ejercicio concreto para la próxima sesión.',{informe:reportText(r)}),$('#repOut'),$('#repAI'));
}
function copyText(t,btn){const done=()=>{if(btn){const o=btn.textContent;btn.textContent='✔ Copiado';setTimeout(()=>btn.textContent=o,1500);}};
 try{navigator.clipboard.writeText(t).then(done,()=>fallback());}catch(e){fallback();}
 function fallback(){const ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');done();}catch(e){toast('Selecciona y copia el texto manualmente',2000);}ta.remove();}}

/* ---------- IA (Claude) ---------- */
let SAMPLE=null;
let aiTry=0;function initAI(){if(SAMPLE||aiTry>3)return;aiTry++;try{if(window.claude&&typeof window.claude.use==='function'){window.claude.use('sample').then(s=>{if(s){SAMPLE=s;document.body.classList.add('has-ai');}}).catch(()=>{});return;}}catch(e){}setTimeout(initAI,1500*aiTry);}
initAI();
function aiPrompt(task,ctxData){
 return `Eres "Pulse AI Coach", el instructor de la app DECKS · Escuela DJ. Responde en español de Chile, tuteando, sin voseo argentino. Tu rol es enseñar: explica el porqué y propone ejercicios concretos dentro de la app (lecciones, prácticas guiadas, pista virtual). Nunca decides por el estudiante ni ofreces mezclar por él. Sé claro y breve (máximo 170 palabras), en texto simple sin tablas.\n\nCONTEXTO (JSON):\n${JSON.stringify(ctxData)}\n\nTAREA: ${task}`;
}
async function askAI(prompt,out,btn){
 if(!SAMPLE){out.textContent='La IA no está disponible en esta vista.';return;}
 if(btn)btn.disabled=true;out.textContent='Pensando…';
 try{const r=await SAMPLE(prompt,{cache:false,onText:({text})=>{out.textContent=text;}});out.textContent=r.text;}
 catch(e){out.textContent=e&&e.code==='rate_limited'?'Demasiadas consultas seguidas: espera un momento.':e&&e.code==='not_granted'?'No diste permiso para usar la IA en esta página.':'No pude obtener respuesta.';}
 if(btn)btn.disabled=false;
}
function coachContext(){
 const dk=d=>d.loaded&&d.pa?{tema:d.meta.title,bpm:+d.effBpm().toFixed(1),camelot:d.pa.cam,energia:d.pa.energy,genero:d.pa.genre,rol:d.pa.role,sonando:d.playing}:null;
 const cp=A.pa&&B.pa?compat(A.pa,B.pa,A,B):null;
 return{rango:RANKS[rankIdx(XPd.xp)][0],xp:XPd.xp,deckA:dk(A),deckB:dk(B),compatibilidad:cp?{puntaje:cp.score,categoria:cp.cat}:null,errores_historicos:STATS.err,lecciones_completadas:Object.keys(PROG).length,pista_virtual:CROWD.on?{escenario:SCN[CROWD.sc].n,participacion:Math.round(CROWD.P),energia:+CROWD.E.toFixed(1)}:null,playlist:PLP?{bpm_prom:PLP.bpm,energia_prom:PLP.energy,dificultad:PLP.diff}:null,ultimas_observaciones:S.hist.slice(0,5).map(x=>x[1])};
}

/* ---------- EVENTOS DESDE LA APP ---------- */
function onEv(k){
 if(S.mute)return;
 if(k==='hotSet'||k==='hotJump')useBump('hot');else if(/^loop[1248]$/.test(k))useBump('loop');else if(k==='fxOn'){C.fx++;useBump('fx');}else if(/^filt[LR]/.test(k)){C.filt++;useBump('filt');}else if(k==='rev'){C.scr++;useBump('scr');}
 if(k==='pitchA'||k==='pitchB')epi('pitch');
 else if(/^nudge/.test(k)){epi('jog');if(!S.nudgeEval&&bothLoaded()&&A.playing&&B.playing){S.nudgePre=phaseErr();}S.nudgeEval=true;S.lastNudgeT=T();if(S.trans)S.trans.jog=true;}
 else if(k==='syncA'||k==='syncB'){C.sync++;S.lastSyncT=T();}
 else if(/^loop[1248]$/.test(k)){C.loop++;if(S.trans)S.trans.loop=true;}
 else if(k==='loopExit')C.loopExit++;
 else if(k==='hotSet'||k==='hotJump')C.hot++;
}
function onLoad(d){
 d.pa=null;const meta=d.meta||{};
 setTimeout(()=>{
  try{d.pa=d.preAn||analyzeBuf(d.buf,d.peaks,d.bpm,d.firstBeat,meta);d.preAn=null;}catch(e){d.pa=null;}
  if(d.pa){
   if(DEMOS.find(x=>x.id===meta.id)){DEMO_AN[meta.id]={energy:d.pa.energy,diff:d.pa.diff};LS.set('dj_demo_an',DEMO_AN);}
   if(meta.file)addUserFile(meta.file,{bpm:d.bpm,fb:d.firstBeat,an:d.pa});
   else if(meta.libId)updUser(meta.libId,{bpm:d.bpm,fb:d.firstBeat,cam:d.pa.cam,energy:d.pa.energy,diff:d.pa.diff,dur:Math.round(d.len/d.sr),fbOk:true});
  }
  renderBar(true);if(HUB.open&&HUB.tab==='coach')renderTab();
 },60);
}

/* ---------- TICK PRINCIPAL ---------- */
let barT=0,lastProgN=null,lastLES=null;
function tick(){
 if(!ready())return;
 if(AUTO.on||AUTO.busy){autoTick();crowdTick(FDT);obsTick();const t0=T();if(t0-barT>0.3){barT=t0;renderBar(false);if(HUB.open)liveHub();}if(HUB.open&&HUB.tab==='pista')drawCrowd();rbTick();midiTick();return;}
 const dt=FDT,t=T();
 const aA=A.playing&&A.loaded?audible(A):0,aB=B.playing&&B.loaded?audible(B):0;
 const both=bothLoaded()&&A.playing&&B.playing&&aA>0.12&&aB>0.12;
 if(!SES.active&&(A.playing||B.playing))startSession(true);
 if(A.playing||B.playing)C.tPlay+=dt;
 pollControls(t);
 // loops
 for(const d of [A,B]){const p=d.posEst();if(d.loop&&d.playing&&p<S.lastPos[d.id]-d.beatLen()*0.5)C.loopWraps++;S.lastPos[d.id]=p;}
 if(both){
  C.tBoth+=dt;const diff=Math.abs(A.effBpm()-B.effBpm()),pe=phaseErr(),ok=diff<0.12&&pe<0.05;
  C.bpmErr+=Math.min(diff,5)*dt;
  if(ok){C.tPhase+=dt;S.grace=0;const ref=aA>=aB?A:B;S.streak+=dt*ref.effBpm()/60;
   const m=Math.floor(S.streak/16);if(m>S.mile){S.mile=m;xp(4,'Fase sostenida');
    if(m===1)obs('Excelente. Llevas 16 beats perfectamente en fase.',2);else if(m===2)obs('32 beats en fase: así se sostiene una mezcla larga.',2);else if(m===4)obs('64 beats en fase. Mezcla sólida.',2);}}
  else{S.grace+=dt;if(S.grace>0.4)endStreak();}
  S.flamT=diff<0.3&&pe>0.1?S.flamT+dt:0;if(S.flamT>2.5){S.flamT=0;err('fase');obs('Los bombos están desfasados (“flam”): corrige con el jog o con ◀ ▶.',1);}
  S.bmT=diff>=0.3?S.bmT+dt:0;if(S.bmT>4){S.bmT=-6;err('beatmatch');obs(`Los tempos no coinciden (${diff.toFixed(1)} BPM de diferencia): ajusta el pitch del que entra.`,1);}
  const acc=MX.A.low>-0.3&&MX.B.low>-0.3&&aA>0.3&&aB>0.3;S.accT=acc?S.accT+dt:0;
  if(S.accT>4){S.accT=-10;err('eq');obs('Los graves se están acumulando: baja el LOW de uno de los dos temas.',2);}
 }else{endStreak();S.flamT=0;S.bmT=Math.min(S.bmT,0);S.accT=Math.min(S.accT,0);}
 if(S.nudgeEval&&t-S.lastNudgeT>1.2){S.nudgeEval=false;if(both&&S.nudgePre>0.06&&phaseErr()<0.035){obs('Buena corrección con el jog.',2);xp(5,'Corrección con jog');}}
 // graves
 for(const id of ['A','B']){const v=MX[id].low,st=v<-0.7?'k':v>-0.25?'o':S.lowSt[id];if(st!==S.lowSt[id]){S.lowSt[id]=st;S.lowT[id][st]=t;}}
 if(S.trans&&!S.trans.swap&&both){const f=S.trans.from,to=S.trans.to,t0=S.trans.t0;
  if(S.lowT[f].k>t0&&S.lowT[to].o>t0&&Math.abs(S.lowT[f].k-S.lowT[to].o)<6){S.trans.swap=true;C.swaps++;obs('Buen intercambio de frecuencias bajas.',2);xp(30,'EQ: intercambio de graves');}}
 transTick(dt,aA,aB,both,t);
 crowdTick(dt);
 drillTick();
 // lecciones completadas / cambio de lección
 const pn=Object.keys(PROG).length;if(lastProgN==null)lastProgN=pn;if(pn>lastProgN){xp(60*(pn-lastProgN),'Lección completada');lastProgN=pn;}
 if(LES!==lastLES){lastLES=LES;LB=snap();LB.qz=QZ.ok;}
 obsTick();gapCheck();
 if(t-barT>0.3){barT=t;renderBar(false);if(HUB.open&&(HUB.tab!=='coach'||t-S.hubT>1)){S.hubT=t;liveHub();}}
 if(HUB.open&&HUB.tab==='pista')drawCrowd();
 rbTick();midiTick();
}
function endStreak(){if(S.streak>=8)S.streaks.push([T(),S.streak]);if(S.streaks.length>60)S.streaks.shift();S.streak=0;S.mile=0;S.grace=0;}
function pollControls(t){
 for(const d of [A,B]){const id=d.id,v=d.pitchVal,dv=v-S.lastPitch[id];
  if(Math.abs(dv)>1e-5){const dir=Math.sign(dv);if(dir===S.pDir[id])S.pTravel[id]+=Math.abs(dv);else{if(S.pDir[id]!==0&&S.pTravel[id]>0.01)S.pitchRev.push(t);S.pDir[id]=dir;S.pTravel[id]=Math.abs(dv);}S.lastPitch[id]=v;}}
 S.pitchRev=S.pitchRev.filter(x=>t-x<12);
 if(S.pitchRev.length>=6){S.pitchRev=[];obs('Estás corrigiendo demasiado con el pitch: haz pasos pequeños, escucha 4 beats y corrige la fase con el jog.',2);err('beatmatch');}
 for(const id of ['A','B'])for(const k of ['hi','mid','low','filter']){const key=id+k,v=MX[id][k];if(S.prevMX[key]!=null&&Math.abs(v-S.prevMX[key])>0.01)epi('eq');S.prevMX[key]=v;}
 if(S.prevMX.xf!=null&&Math.abs(MX.xf-S.prevMX.xf)>0.01)epi('xf');S.prevMX.xf=MX.xf;
}
function setEntry(d){if(!d.loaded)return;const last=SETLOG[SETLOG.length-1];if(last&&last.title===d.meta.title&&T()-last.t<20)return;
 SETLOG.push({title:d.meta.title,bpm:d.effBpm(),energy:d.pa?d.pa.energy:null,cam:d.pa?d.pa.cam:null,genre:d.pa?d.pa.genre:null,role:d.pa?d.pa.role:null,t:T()});if(SETLOG.length>80)SETLOG.shift();}
function transTick(dt,aA,aB,both,t){
 if(!S.trans){
  if(both){const from=S.dom||(aA>=aB?A:B),to=from===A?B:A;
   S.trans={from:from.id,to:to.id,t0:t,beatPos:from.beatsF(),phaseOk:0,tot:0,syncs:C.sync,swap:false,cs:from.pa&&to.pa?compat(from.pa,to.pa,from,to):null};
   if(!SETLOG.length)setEntry(from);}
  else{const lead=aA>0.12&&aA>=aB?A:aB>0.12?B:null;if(lead&&lead!==S.dom){S.dom=lead;setEntry(lead);}}
  return;}
 const tr=S.trans,fD=decks[tr.from],tD=decks[tr.to];tr.tot+=dt;
 if(both&&Math.abs(A.effBpm()-B.effBpm())<0.15&&phaseErr()<0.06)tr.phaseOk+=dt;
 const af=fD.playing?audible(fD):0,at=tD.playing?audible(tD):0;
 if(af<0.05&&at>0.12){finishTrans(tr,fD,tD);S.dom=tD;S.trans=null;}
 else if(at<0.05&&af>0.12){if(tr.tot>2)obs('Volviste al tema anterior: si no estabas listo, usa un loop para ganar tiempo.',1);S.trans=null;}
 else if(af<0.05&&at<0.05)S.trans=null;
}
function finishTrans(tr,fD,tD){
 const beats=tr.tot*(tD.bpm?tD.effBpm():120)/60,m=((tr.beatPos%32)+32)%32,off=Math.min(m,32-m),phraseOk=off<=1.5;
 const phR=clamp(tr.phaseOk/Math.max(0.01,tr.tot),0,1),abrupt=beats<8&&(phR<0.6||!phraseOk);
 const usedSync=C.sync>tr.syncs||S.lastSyncT>tr.t0-30,cs=tr.cs,dE=fD.pa&&tD.pa?tD.pa.energy-fD.pa.energy:0;
 const rec={fromT:fD.meta.title,toT:tD.meta.title,t:T(),dur:tr.tot,beats,phRatio:phR,phraseOk,abrupt,swap:tr.swap,sync:usedSync,loop:!!tr.loop,score:cs?cs.score:null,harm:cs?cs.h:null,dE};
 C.trans.push(rec);setEntry(tD);
 if(abrupt){err('brusca');obs('Transición brusca: alarga la mezcla a 8 o 16 compases, o corta justo en el “1” de una frase.',2);}
 else if(!phraseOk){err('fraseo');obs('La mezcla es técnicamente correcta. Podrías mejorar el fraseo: entra en el “1” de una frase (compás 9, 17, 25…).',2);}
 else if(phR>0.8)obs('Excelente transición: en frase y en fase.',2);
 else obs('La mezcla es técnicamente correcta.',1);
 xp(15,'Transición completa');
 if(cs&&cs.h>=85&&phR>=0.5)xp(40,'Mezcla armónica');
 if(!usedSync&&phR>=0.5)xp(25,'Mezcla sin SYNC');
 if(phraseOk)xp(10,'Entrada en frase');
 const last3=C.trans.slice(-3);if(last3.length===3&&last3.every(x=>x.sync)&&usedSync)err('sync');
 if(Math.abs(dE)>=3){err('energia');obs(`Salto de energía de ${dE>0?'+':''}${dE} puntos: ${dE>0?'la pista puede sentirlo forzado':'puede bajar la pista'}. Prefiere pasos de 1 o 2.`,1);}
 readingAdvice();
}
function readingAdvice(){
 const L=SETLOG.slice(-4).filter(x=>x.bpm);if(L.length<3)return;
 const dB=Math.round(L[L.length-1].bpm-L[0].bpm),n=L.length,hi=CROWD.on?curveAt(CROWD.hour)>=7:null;
 if(dB>=8)obs(`Has aumentado ${dB} BPM en ${n} canciones. `+(hi==null?'Podría ser adecuado para un Peak Time; sería arriesgado durante un Warm-Up.':hi?'Calza con el momento alto de esta pista.':'Para esta hora de la noche podría ser demasiado rápido.'),1);
 else if(dB<=-8)obs(`Bajaste ${-dB} BPM en ${n} canciones: buen recurso para Recovery o Closing; en Peak Time puede vaciar la pista.`,1);
 const E=SETLOG.slice(-5).map(x=>x.energy).filter(x=>x!=null);
 if(E.length===5&&Math.max(...E)===Math.min(...E))obs('Llevas 5 temas en la misma energía: la pista puede aburrirse. Prueba un cambio de 1 o 2 puntos.',1);
}

/* ---------- PISTA VIRTUAL ---------- */
const SCN={
 matrimonio:{n:'Matrimonio',age:42,size:120,h0:21,bpm:[100,124],g:['Disco','Open Format','House','Hip-Hop'],curve:[[21,4],[23,7],[25,8],[27,5],[28,3]]},
 club:{n:'Club',age:27,size:350,h0:23,bpm:[120,130],g:['House','Tech House','Deep House','Techno','Progressive'],curve:[[23,4],[25,7],[27,9],[29,6],[30,4]]},
 bar:{n:'Bar',age:32,size:60,h0:21,bpm:[98,122],g:['Disco','Deep House','Open Format','House'],curve:[[21,3],[23,5],[25,6],[26,4]]},
 festival:{n:'Festival',age:25,size:3000,h0:20,bpm:[124,140],g:['EDM','Tech House','Trance','Techno','Progressive'],curve:[[18,5],[20,7],[22,9],[24,9],[25,7]]},
 cumple:{n:'Cumpleaños',age:35,size:40,h0:22,bpm:[95,126],g:['Open Format','Disco','House','Hip-Hop'],curve:[[22,4],[24,7],[26,6],[27,4]]},
 u:{n:'Fiesta universitaria',age:21,size:200,h0:23,bpm:[118,132],g:['EDM','Tech House','Hip-Hop','House','Techno'],curve:[[22,5],[24,8],[26,9],[28,6]]},
};
const CROWD={on:false,sc:'club',age:27,size:350,e0:4,hour:23,E:4,P:30,flow:50,conf:50,ppl:[],msgT:0,desire:4};
function curveAt(h){const sc=SCN[CROWD.sc],c=sc.curve;let x=h<12?h+24:h;if(x<=c[0][0])return c[0][1];for(let i=1;i<c.length;i++){if(x<=c[i][0]){const a=c[i-1],b=c[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);}}return c[c.length-1][1];}
function hourStr(h){h=((h%24)+24)%24;const H=Math.floor(h),M=Math.floor((h-H)*60);return String(H).padStart(2,'0')+':'+String(M).padStart(2,'0');}
function setScenario(k){const s=SCN[k];CROWD.sc=k;CROWD.age=s.age;CROWD.size=s.size;CROWD.hour=s.h0;CROWD.e0=Math.round(curveAt(s.h0));CROWD.E=CROWD.e0;CROWD.P=30;CROWD.flow=50;CROWD.conf=50;buildPeople();}
function buildPeople(){const N=clamp(Math.round(Math.sqrt(CROWD.size)*4),12,140);CROWD.ppl=[];for(let i=0;i<N;i++){CROWD.ppl.push({x:Math.random(),y:0.25+Math.random()*0.7,aff:Math.random(),ph:Math.random()*6.28,h:Math.floor(Math.random()*360),tx:-1,ty:-1});}}
function currentMix(){
 if(!ready())return{silent:true};
 const aA=A.playing&&A.loaded?audible(A):0,aB=B.playing&&B.loaded?audible(B):0,s=aA+aB;if(s<0.08)return{silent:true};
 const eA=A.pa?A.pa.energy:5,eB=B.pa?B.pa.energy:5,lead=aA>=aB?A:B;
 const flam=aA>0.12&&aB>0.12&&bothLoaded()&&(Math.abs(A.effBpm()-B.effBpm())>0.3||phaseErr()>0.1);
 const cut=(MX[lead.id].low<-0.7?1.5:0)+(Math.abs(MX[lead.id].filter)>0.5?1:0);
 return{silent:false,E:clamp((eA*aA+eB*aB)/s-cut,1,10),bpm:lead.bpm?lead.effBpm():120,genre:lead.pa?lead.pa.genre:'House',flam,lead};
}
function genreFit(g){const sc=SCN[CROWD.sc];let f=sc.g.includes(g)?1:0.55;const a=CROWD.age;
 if(a<27&&['EDM','Hip-Hop','Tech House','Techno','Trance'].includes(g))f+=0.15;if(a>40&&['Disco','Open Format','House','Deep House'].includes(g))f+=0.15;if(a>45&&['Techno','Trance','EDM'].includes(g))f-=0.2;return clamp(f,0.2,1);}
function crowdTick(dt){
 if(!CROWD.on)return;const sc=SCN[CROWD.sc],m=currentMix();
 CROWD.hour+=dt*6/3600;if(CROWD.hour>=48)CROWD.hour-=24;
 const target=clamp(curveAt(CROWD.hour)+(CROWD.e0-curveAt(sc.h0))*0.3,1,10);
 CROWD.desire=clamp(Math.min(target,CROWD.E+2),1,10);
 let q=0;
 if(m.silent){CROWD.P+=(5-CROWD.P)*dt*0.12;CROWD.flow+=(0-CROWD.flow)*dt*0.1;CROWD.E+=(1-CROWD.E)*dt*0.05;}
 else{
  const eFit=1-Math.min(1,Math.abs(m.E-CROWD.desire)/4),r=sc.bpm,bd=m.bpm<r[0]?r[0]-m.bpm:m.bpm>r[1]?m.bpm-r[1]:0,bFit=Math.max(0,1-bd/12),gFit=genreFit(m.genre);
  q=0.5*eFit+0.25*bFit+0.25*gFit;if(m.flam)q*=0.4;
  CROWD.P+=(15+85*q-CROWD.P)*dt*0.08;
  CROWD.E+=(m.E*(0.4+0.6*CROWD.P/100)-CROWD.E)*dt*0.05;
  const lt=C.trans[C.trans.length-1],tq=lt&&T()-lt.t<120?((lt.score!=null?lt.score:60)/100*0.6+lt.phRatio*0.4):0.7;
  CROWD.flow+=((m.flam?20:55+45*tq)-CROWD.flow)*dt*0.05;
  const t=T();
  if(t-CROWD.msgT>25){
   let msg=null;
   if(m.flam)msg='La pista nota el desfase: la gente pierde el paso.';
   else if(m.E<CROWD.desire-2)msg='La pista pide más energía.';
   else if(m.E>CROWD.desire+2)msg='Vas demasiado arriba para esta hora: la gente se cansa y va a la barra.';
   else if(gFit<0.6)msg=`Este público (${CROWD.age} años promedio) no conecta mucho con ${m.genre}.`;
   else if(bFit<0.6)msg=`${Math.round(m.bpm)} BPM está fuera del rango cómodo de este evento (${r[0]}–${r[1]}).`;
   else if(CROWD.P>80)msg='¡La pista está llena! Mantén el flow y evita cambios bruscos.';
   if(msg){CROWD.msgT=t;obs(msg,1);}
  }
 }
 CROWD.P=clamp(CROWD.P,0,100);CROWD.E=clamp(CROWD.E,0,10);CROWD.flow=clamp(CROWD.flow,0,100);
 const ph=C.tBoth>0?C.tPhase/C.tBoth:0.5;CROWD.conf+=((0.4*CROWD.P+0.3*CROWD.flow+0.3*ph*100)-CROWD.conf)*dt*0.03;CROWD.conf=clamp(CROWD.conf,0,100);
}
function drawCrowd(){
 const c=$('#crowdC');if(!c||!c.offsetParent)return;sizeCanvas(c);const g=c.getContext('2d'),W=c.width,H=c.height,dpr=DPR();
 g.fillStyle='#0b0c0f';g.fillRect(0,0,W,H);
 const m=currentMix(),lead=m.lead,ph=lead&&lead.bpm?lead.phase():0,E=CROWD.on?CROWD.E:0,col=lead===B?'41,182,255':'255,122,26';
 for(let i=0;i<3;i++){const x=W*(0.15+0.3*i),gr=g.createRadialGradient(x,0,0,x,0,H*1.1);gr.addColorStop(0,`rgba(${col},${m.silent?0.03:0.06+0.22*(1-ph)*E/10})`);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);}
 g.fillStyle='#1d1e23';g.fillRect(W*0.3,0,W*0.4,H*0.09);g.fillStyle='#9a9ca6';g.font=`600 ${11*dpr}px Chakra Petch`;g.textAlign='center';g.textBaseline='middle';g.fillText('CABINA DJ',W*0.5,H*0.045);
 g.fillStyle='#15161a';g.fillRect(W*0.86,H*0.12,W*0.14,H*0.88);g.fillStyle='#6d6f78';g.fillText('BARRA',W*0.93,H*0.18);
 if(!CROWD.on){g.fillStyle='#aeb0b9';g.font=`${13*dpr}px Chakra Petch`;g.fillText('Elige un escenario y abre la pista',W*0.43,H*0.6);return;}
 const k=Math.round(CROWD.ppl.length*CROWD.P/100),sorted=CROWD.ppl.slice().sort((a,b)=>b.aff-a.aff),beat=lead&&lead.bpm&&lead.playing?lead.beatsF():T()*2;
 sorted.forEach((p,i)=>{const dance=i<k;const tx=dance?0.04+p.x*0.78:0.87+(p.x*0.11),ty=dance?0.22+(p.y-0.25)*0.95:0.25+p.y*0.7;
  if(p.tx<0){p.tx=tx;p.ty=ty;}p.tx+=(tx-p.tx)*0.04;p.ty+=(ty-p.ty)*0.04;
  const bob=dance&&!m.silent?Math.abs(Math.sin(Math.PI*(beat+p.ph/6.28)))*(2+E*0.9)*dpr:0,x=p.tx*W,y=p.ty*H-bob,r=3.2*dpr;
  g.fillStyle=`hsl(${p.h},${dance?55:15}%,${dance?62:40}%)`;g.beginPath();g.arc(x,y-r*2.2,r,0,7);g.fill();g.fillRect(x-r*0.9,y-r*1.1,r*1.8,r*2.6);
  if(dance&&E>6&&!m.silent&&i%3===0){g.fillRect(x-r*2,y-r*2.6-bob*0.3,r*0.7,r*1.6);g.fillRect(x+r*1.3,y-r*2.6-bob*0.3,r*0.7,r*1.6);}
 });
}

/* ---------- BIBLIOTECA (IndexedDB) ---------- */
let DEMO_AN=LS.get('dj_demo_an',{});let USER=[];let DBH=null;
function idb(){return new Promise(res=>{if(DBH)return res(DBH);try{const r=indexedDB.open('decks_lib',2);r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains('tracks'))db.createObjectStore('tracks',{keyPath:'id'});if(!db.objectStoreNames.contains('dirs'))db.createObjectStore('dirs',{keyPath:'id'});};r.onsuccess=()=>{DBH=r.result;res(DBH);};r.onerror=()=>res(null);}catch(e){res(null);}});}
async function idbAll(){const db=await idb();if(!db)return[];return new Promise(res=>{try{const q=db.transaction('tracks').objectStore('tracks').getAll();q.onsuccess=()=>res(q.result||[]);q.onerror=()=>res([]);}catch(e){res([]);}});}
async function idbPut(o){const db=await idb();if(!db)return;return new Promise(res=>{try{const tx=db.transaction('tracks','readwrite');tx.objectStore('tracks').put(o);tx.oncomplete=()=>res();tx.onerror=()=>res();}catch(e){res();}});}
async function idbPutMany(list){const db=await idb();if(!db)return;return new Promise(res=>{try{const tx=db.transaction('tracks','readwrite'),st=tx.objectStore('tracks');list.forEach(o=>st.put(o));tx.oncomplete=()=>res();tx.onerror=()=>res();tx.onabort=()=>res();}catch(e){res();}});}
async function idbDel(id){const db=await idb();if(!db)return;return new Promise(res=>{try{const tx=db.transaction('tracks','readwrite');tx.objectStore('tracks').delete(id);tx.oncomplete=()=>res();tx.onerror=()=>res();}catch(e){res();}});}
async function dirsAll(){const db=await idb();if(!db)return[];return new Promise(res=>{try{const q=db.transaction('dirs').objectStore('dirs').getAll();q.onsuccess=()=>res(q.result||[]);q.onerror=()=>res([]);}catch(e){res([]);}});}
async function dirPut(o){const db=await idb();if(!db)return;return new Promise(res=>{try{const tx=db.transaction('dirs','readwrite');tx.objectStore('dirs').put(o);tx.oncomplete=()=>res();tx.onerror=()=>res();}catch(e){res();}});}
const DIRS={};
const FSOK=typeof window.showDirectoryPicker==='function'&&window.self===window.top;
async function dirCheck(D){try{D.ok=(await D.handle.queryPermission({mode:'read'}))==='granted';}catch(e){D.ok=false;}return D.ok;}
function dirsPending(){return Object.values(DIRS).filter(D=>!D.ok);}
function dirChip(){const c=$('#pbDir');if(!c)return;const p=dirsPending();c.hidden=!p.length;if(p.length)c.textContent=`🔌 Reconectar música (${p.length})`;}
async function dirReconnect(){const p=dirsPending();if(!p.length)return;const D=p[0];
 try{D.ok=(await D.handle.requestPermission({mode:'read'}))==='granted';}catch(e){D.ok=false;}
 dirChip();if(D.ok){toast(`🔌 “${esc(D.name)}” reconectada${dirsPending().length?' · toca otra vez para la siguiente carpeta':''}`,2500);const pend=USER.filter(u=>u.fs===D.id&&!u.bad&&(!u.bpm||!u.energy));if(pend.length)enqueue(pend);renderLoaderLib();}
 else toast('Sin permiso no puedo leer esa carpeta.',2000);}
Promise.all([idbAll(),dirsAll()]).then(async([r,ds])=>{USER=r;for(const d of ds){DIRS[d.id]=d;await dirCheck(d);}dirChip();if(HUB.open)renderTab();renderLoaderLib();
 const pend=USER.filter(u=>(u.disk||(u.fs&&DIRS[u.fs]&&DIRS[u.fs].ok))&&!u.bad&&(!u.bpm||!u.energy));if(pend.length)enqueue(pend);});
/* AIFF / AIFC (PCM): el navegador no lo decodifica; se re-empaqueta como WAV sin perder calidad */
async function toPlayable(blob){
 if(!blob)return blob;const head=new Uint8Array(await blob.slice(0,12).arrayBuffer()),tag=(a,i)=>String.fromCharCode(a[i],a[i+1],a[i+2],a[i+3]);
 if(head.length<12||tag(head,0)!=='FORM'||!/^AIF[FC]$/.test(tag(head,8)))return blob;
 const ab=await blob.arrayBuffer(),u=new Uint8Array(ab),v=new DataView(ab);let ch=0,frames=0,bits=0,rate=0,comp='NONE',at=0,len=0;
 for(let i=12;i+8<=u.length;){const id=tag(u,i),n=v.getUint32(i+4),d=i+8;
  if(id==='COMM'){ch=v.getUint16(d);frames=v.getUint32(d+2);bits=v.getUint16(d+6);rate=Math.round(v.getUint32(d+10)*Math.pow(2,(v.getUint16(d+8)&0x7FFF)-16383-31));if(n>=22)comp=tag(u,d+18);}
  else if(id==='SSND'){at=d+8+v.getUint32(d);len=n-8-v.getUint32(d);}
  i=d+n+(n&1);}
 const bps=Math.ceil(bits/8),le=comp==='sowt';
 if(!ch||!rate||!at||bps<2||bps>4||!/^(NONE|sowt|twos)$/.test(comp))return blob;
 len=Math.min(len,frames*ch*bps,u.length-at);len-=len%(ch*bps);
 const out=new Uint8Array(44+len),o=new DataView(out.buffer),str=(i,t)=>{for(let k=0;k<4;k++)out[i+k]=t.charCodeAt(k);};
 str(0,'RIFF');o.setUint32(4,36+len,true);str(8,'WAVE');str(12,'fmt ');o.setUint32(16,16,true);o.setUint16(20,1,true);o.setUint16(22,ch,true);o.setUint32(24,rate,true);o.setUint32(28,rate*ch*bps,true);o.setUint16(32,ch*bps,true);o.setUint16(34,bps*8,true);str(36,'data');o.setUint32(40,len,true);
 out.set(u.subarray(at,at+len),44);
 if(!le)for(let i=44;i<out.length;i+=bps)for(let a=i,b=i+bps-1;a<b;a++,b--){const t=out[a];out[a]=out[b];out[b]=t;}
 return new Blob([out],{type:'audio/wav'});}
async function getBlob(rec){return toPlayable(await rawBlob(rec));}
async function rawBlob(rec){
 if(rec.blob)return rec.blob;
 if(rec.disk){if(!(window.DECKSNATIVE&&DECKSNATIVE.readFile))return null;const b=await DECKSNATIVE.readFile(rec.disk);return b?new Blob([b]):null;}
 if(!rec.fs||!rec.path)return null;const D=DIRS[rec.fs];if(!D)return null;
 if(!D.ok){await dirCheck(D);if(!D.ok&&navigator.userActivation&&navigator.userActivation.isActive){try{D.ok=(await D.handle.requestPermission({mode:'read'}))==='granted';}catch(e){}dirChip();}if(!D.ok)return null;}
 try{let h=D.handle;const parts=rec.path.split('/').slice(1);for(let i=0;i<parts.length-1;i++)h=await h.getDirectoryHandle(parts[i]);return await (await h.getFileHandle(parts[parts.length-1])).getFile();}catch(e){return null;}}
async function walkDir(h,prefix,out){for await(const [name,c] of h.entries()){if(c.kind==='file'){if(AUDIO_RE.test(name)){try{out.push({file:await c.getFile(),path:prefix+'/'+name});}catch(e){}if(out.length%250===0)toast(`<span class="spinner"></span> Leyendo carpeta… ${out.length} temas`,4000);}}else if(c.kind==='directory')await walkDir(c,prefix+'/'+name,out);}}
async function pickDirFS(){let h;try{h=await window.showDirectoryPicker({id:'decks-musica',mode:'read'});}catch(e){return;}return useDir(h);}
async function useDir(h){
 let id=null;for(const D of Object.values(DIRS)){try{if(await D.handle.isSameEntry(h)){id=D.id;break;}}catch(e){}}
 if(!id)id='d'+Date.now().toString(36);DIRS[id]={id,name:h.name,handle:h,ok:true};await dirPut({id,name:h.name,handle:h});dirChip();
 try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();}catch(e){}
 toast(`<span class="spinner"></span> Leyendo “${esc(h.name)}”…`,6000);const items=[];await walkDir(h,h.name,items);importFiles(items,{fs:id});}
/* app de escritorio: selector de carpetas del sistema; los temas se leen desde el disco, sin copiarlos */
const NATDIR=!!(window.DECKSNATIVE&&DECKSNATIVE.pickDir);let dirBusy=false;
async function pickDirNative(){if(dirBusy)return;dirBusy=true;
 try{const r=await DECKSNATIVE.pickDir();if(r)await importFiles(r.files.map(f=>({file:{name:f.name,size:f.size},path:f.path,disk:f.disk})));}
 catch(e){console.warn(e);toast('No pude leer esa carpeta.',2500);}finally{dirBusy=false;}}
function attachDirPicker(el){if(NATDIR){el.addEventListener('click',e=>{e.preventDefault();pickDirNative();});}else if(FSOK){el.addEventListener('click',e=>{e.preventDefault();pickDirFS();});}else el.appendChild(dirInput());}
function estEnergy(b){return clamp(Math.round(1+(0.5*clamp((b-95)/40,0,1)+0.25)*9),1,10);}
function demoItem(d){const an=DEMO_AN[d.id]||{};return{id:d.id,demo:true,title:d.title,artist:d.artist,genre:d.genre,bpm:d.bpm,cam:parseCam(d.key),energy:an.energy||estEnergy(d.bpm),diff:an.diff||(d.bpm<115||d.bpm>132?3:2),license:'Demo DECKS · sintetizado en tu navegador',hasAudio:true,col:d.col,dur:Math.round(64*4*60/d.bpm)};}
function LIB(){return (SET.hideDemos?[]:DEMOS.map(demoItem)).concat(USER);}
function slugT(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\.[a-z0-9]{2,4}$/,'').replace(/[^a-z0-9]+/g,' ').trim();}
const dbForm=rec=>rec.fs||rec.disk?{...rec,blob:undefined}:rec.mem?{...rec,blob:undefined,hasAudio:false}:rec;
function saveRec(rec){return idbPut(dbForm(rec));}
async function addUserFile(file,info,opt){
 opt=opt||{};const name=file.name.replace(/\.[^.]+$/,''),sl=slugT(name);
 let rec=(opt.path?(USER.find(u=>u.path===opt.path&&u.size===file.size)||USER.find(u=>!u.path&&u.fname===file.name&&u.size===file.size&&u.crate===opt.crate)):USER.find(u=>!u.path&&u.fname===file.name&&u.size===file.size))||USER.find(u=>!u.hasAudio&&(slugT(u.file)===sl||slugT(u.artist+' - '+u.title)===sl||slugT(u.title)===sl));
 if(!rec){const pts=name.split(/\s[-–]\s/);rec={id:'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),title:pts.length>1?pts.slice(1).join(' - '):name,artist:pts.length>1?pts[0]:'Archivo propio',genre:null,license:'Archivo propio (uso personal)',source:'Tu dispositivo',col:'hsl('+Math.floor(Math.random()*360)+',70%,65%)'};USER.push(rec);}
 if(opt.disk){rec.disk=opt.disk;rec.blob=undefined;delete rec.fs;}else{rec.blob=file;delete rec.disk;}rec.bad=false;rec.hasAudio=true;rec.fname=file.name;rec.size=file.size;if(opt.crate)rec.crate=opt.crate;if(opt.path)rec.path=opt.path;rec.mem=opt.persist===false;if(opt.fs)rec.fs=opt.fs;
 if(info){rec.bpm=info.bpm;rec.fb=info.fb;if(info.an){rec.cam=rec.cam||info.an.cam;rec.energy=info.an.energy;rec.diff=info.an.diff;if(!rec.genre)rec.genre=info.an.genre;}}
 if(!opt.nosave)await saveRec(rec);if(!opt.quiet){if(HUB.open&&HUB.tab==='biblio')renderTab();renderLoaderLib();}return rec;
}
async function updUser(id,o){const r=USER.find(u=>u.id===id);if(!r)return;Object.assign(r,o);if(!r.genre&&o.genre)r.genre=o.genre;await saveRec(r);}
const AWS=[];let AWn=0;const AWcb={};
const LANES=Math.max(2,Math.min(4,(navigator.hardwareConcurrency||4)-1)); // análisis en paralelo
function anWorker(k){
 k=k||0;if(AWS[k]!==undefined)return AWS[k];let AW=null;
 try{const src=['const clamp='+clamp.toString()+';','const avg='+avg.toString()+';','const NOTE='+JSON.stringify(NOTE)+',KMAJ='+JSON.stringify(KMAJ)+',KMIN='+JSON.stringify(KMIN)+',SUB='+JSON.stringify(SUB)+';',
  camFromPc.toString(),parseCam.toString(),corr.toString(),detectKey.toString(),guessGenre.toString(),roleOf.toString(),analyzeBuf.toString(),computePeaks.toString(),detectBPM.toString(),
  "onmessage=e=>{const d=e.data;try{const ch=d.ch,buf={sampleRate:d.sr,length:ch[0].length,numberOfChannels:ch.length,getChannelData:i=>ch[i]||ch[0]};const pk=computePeaks(buf),b=d.meta&&d.meta.bpm?{bpm:d.meta.bpm,firstBeat:d.meta.fb||0}:detectBPM(pk,d.sr),an=analyzeBuf(buf,pk,b.bpm,b.firstBeat,d.meta);if(d.wantPk)postMessage({id:d.id,b,an,pk},[pk.full.buffer,pk.low.buffer]);else postMessage({id:d.id,b,an});}catch(err){postMessage({id:d.id,err:String(err)});}};"].join('\n');
  AW=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));
  AW.onmessage=e=>{const cb=AWcb[e.data.id];if(cb){delete AWcb[e.data.id];cb(e.data);}};
  AW.onerror=()=>{for(const j in AWcb){if(AWcb[j].w===k){AWcb[j]({err:'worker'});delete AWcb[j];}}AWS[k]=false;};
 }catch(e){AW=false;}
 return AWS[k]=AW;}
const JOBS=new WeakMap();
function anJob(buf,meta){let j=JOBS.get(buf);if(!j){j=anRun(buf,meta);JOBS.set(buf,j);}return j;}
function anRun(buf,meta){const w=anWorker(0);if(!w)return Promise.resolve(null);meta=meta||{};
 let ch;try{ch=[buf.getChannelData(0).slice()];if(buf.numberOfChannels>1)ch.push(buf.getChannelData(1).slice());}catch(e){return Promise.resolve(null);}
 const id=++AWn;return new Promise(r=>{const to=setTimeout(()=>{delete AWcb[id];r(null);},25000);AWcb[id]=d=>{clearTimeout(to);r(d&&!d.err?d:null);};AWcb[id].w=0;
  try{w.postMessage({id,sr:buf.sampleRate,ch,meta:{key:meta.key||'',genre:meta.genre||null,bpm:meta.bpm||0,fb:meta.firstBeat||0},wantPk:true},ch.map(c=>c.buffer));}catch(e){clearTimeout(to);delete AWcb[id];r(null);}});}
function decodeLite(ab){const c=decodeLite.oc||(decodeLite.oc=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,22050,22050));return new Promise((res,rej)=>{const p=c.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej);});}
async function analyzeItem(rec,lane){
 const blob=await getBlob(rec);if(!blob)return false;
 try{
  if(window.BIBLIO)await BIBLIO.etiquetar(rec,blob);
  let buf;try{buf=await decodeLite(await blob.arrayBuffer());}catch(e){buf=await decode(await blob.arrayBuffer());}
  const meta={key:rec.cam,genre:rec.genre};let res=null;const k=1+(lane||0),w=anWorker(k);
  if(w){const ch=[buf.getChannelData(0).slice()];if(buf.numberOfChannels>1)ch.push(buf.getChannelData(1).slice());const id=++AWn;
   res=await new Promise(r=>{AWcb[id]=r;r.w=k;w.postMessage({id,sr:buf.sampleRate,ch,meta},ch.map(c=>c.buffer));});if(res.err)res=null;}
  if(!res){const pk=computePeaks(buf),b=detectBPM(pk,buf.sampleRate);res={b,an:analyzeBuf(buf,pk,b.bpm,b.firstBeat,meta)};}
  const b=res.b,an=res.an;
  // el BPM de tus etiquetas o corregido a mano manda sobre el análisis; la fase solo se toma si coinciden
  const fijo=rec.src==='etiqueta'||rec.src==='manual',igual=fijo&&Math.abs(b.bpm-rec.bpm)<0.6;
  if(rec.src==='etiqueta')rec.duda=!igual&&Math.abs(b.bpm*2-rec.bpm)>2&&Math.abs(b.bpm/2-rec.bpm)>1;
  const grid=!fijo?{bpm:b.bpm,fb:b.firstBeat,fbOk:true,src:'auto'}:igual&&rec.src!=='manual'?{fb:b.firstBeat,fbOk:true}:{};
  Object.assign(rec,grid,{cam:rec.cam||an.cam,energy:an.energy,diff:an.diff,genre:rec.genre||an.genre,dur:Math.round(buf.length/buf.sampleRate)});await saveRec(rec);return true;
 }catch(e){rec.bad=true;return false;}
}
function decode(ab){const c=ctx||decode.oc||(decode.oc=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(2,44100,44100));return new Promise((res,rej)=>{const p=c.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej);});}
/* ---- carpetas ---- */
const AUDIO_RE=/\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|aif|aiff|webm)$/i;
const AQ={run:false,list:[],done:0,total:0,paused:false};
function aqText(){return AQ.total?(AQ.paused?`Análisis en pausa (${AQ.done}/${AQ.total}).`:`Analizando en segundo plano ${AQ.done}/${AQ.total}… Puedes seguir usando DECKS y cargar cualquier tema.`):'';}
function aqStatus(){const t=aqText();for(const id of ['lbMsg','ldMsg']){const m=$('#'+id);if(!m)continue;if(!t&&id==='lbMsg')continue;m.innerHTML=esc(t)+(AQ.total?` <button class="btn sm" data-aq="1">${AQ.paused?'▶ Reanudar':'⏸ Pausar'}</button>`:'');const bt=m.querySelector('[data-aq]');if(bt)bt.onclick=()=>{AQ.paused=!AQ.paused;aqStatus();if(!AQ.paused)runQueue();};}}
async function runQueue(){if(AQ.run)return;AQ.run=true;let last=0;
 const lane=async k=>{while(AQ.list.length&&!AQ.paused){
  if(k>0&&[A,B].some(d=>d.playing)){await new Promise(z=>setTimeout(z,500));continue;} // mezclando: no competir con el audio
  const r=AQ.list.shift();if(!r.bpm||!r.energy)await analyzeItem(r,k);AQ.done++;aqStatus();
  if(AQ.done-last>=25){last=AQ.done;const ae=document.activeElement&&document.activeElement.id;if(!$('#mLoad').classList.contains('open')&&ae!=='ldQ')renderLoaderLib();if(HUB.open&&HUB.tab==='biblio'&&ae!=='lbQ')renderTab();}
  await new Promise(z=>setTimeout(z,0));}};
 aqStatus();await Promise.all(Array.from({length:LANES},(_,k)=>lane(k)));
 if(AQ.list.length&&!AQ.paused){AQ.run=false;return runQueue();} // llegaron temas mientras terminaba
 if(AQ.paused){AQ.run=false;aqStatus();return;}
 const n=AQ.total;AQ.run=false;AQ.done=0;AQ.total=0;GEN=[];aqStatus();renderLoaderLib();if(HUB.open&&HUB.tab==='biblio')renderTab();if(n)toast(`✔ Biblioteca lista: ${n} tema(s) analizados`,2600);}
function enqueue(recs){const f=recs.filter(r=>r&&(r.blob||r.fs||r.disk)&&!r.bad&&(!r.bpm||!r.energy)&&!AQ.list.includes(r));AQ.list.push(...f);AQ.total+=f.length;runQueue();}
async function importFiles(items,o){o=o||{};
 const list=items.filter(x=>AUDIO_RE.test(x.file.name));
 if(!list.length){toast('No encontré archivos de audio (MP3, WAV, M4A, FLAC…) ahí.',3000);return;}
 const persist=true;if(!o.fs){try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();}catch(e){}}
 toast(`<span class="spinner"></span> Agregando ${list.length} tema(s)…`,5000);
 const recs=[];for(const x of list){const i=x.path.lastIndexOf('/');recs.push(await addUserFile(x.file,null,{crate:i>0?x.path.slice(0,i):null,path:i>0?x.path:null,persist,fs:o.fs||null,disk:x.disk||null,quiet:true,nosave:true}));}
 await idbPutMany(recs.map(dbForm));
 toast(`📂 ${list.length} tema(s) agregados. Analizando BPM, tonalidad y energía…`,3000);
 renderLoaderLib();if(HUB.open&&HUB.tab==='biblio')renderTab();enqueue(recs);}
async function filesFromDrop(dt){
 const ents=[...(dt.items||[])].map(i=>i.webkitGetAsEntry?i.webkitGetAsEntry():null).filter(Boolean);
 if(!ents.length)return [...(dt.files||[])].map(f=>({file:f,path:f.name}));
 const out=[];const walk=async(e,path)=>{if(out.length>5000)return;
  if(e.isFile){const f=await new Promise((r,j)=>e.file(r,j)).catch(()=>null);if(f)out.push({file:f,path:path+f.name});}
  else if(e.isDirectory){const rd=e.createReader();let es;do{es=await new Promise((r,j)=>rd.readEntries(r,j)).catch(()=>[]);for(const x of es)await walk(x,path+e.name+'/');}while(es.length);}};
 for(const e of ents)await walk(e,'');return out;}
function crateList(){const m={};for(const u of USER)if(u.crate)m[u.crate]=(m[u.crate]||0)+1;const ks=Object.keys(m).sort((a,b)=>a.localeCompare(b,'es'));
 let pre='';if(ks.length>1){const sp=ks.map(k=>k.split('/'));let n=0;while(sp.every(x=>x.length>n+1&&x[n]===sp[0][n]))n++;pre=sp[0].slice(0,n).join('/');}
 return ks.map(k=>({k,n:m[k],lbl:pre&&k.startsWith(pre+'/')?k.slice(pre.length+1):k}));}
function crateSel(id,cur){const cl=crateList();if(!cl.length)return'';return`<select id="${id}" style="margin-bottom:8px"><option value="">📂 Todas las carpetas (${cl.reduce((s,c)=>s+c.n,0)} temas)</option>${cl.map(c=>`<option value="${esc(c.k)}" ${c.k===cur?'selected':''}>${esc(c.lbl)} (${c.n})</option>`).join('')}</select>`;}
function dirInput(){const i=document.createElement('input');i.type='file';i.multiple=true;i.hidden=true;i.setAttribute('webkitdirectory','');i.setAttribute('directory','');i.onchange=e=>{const fs=[...e.target.files];e.target.value='';importFiles(fs.map(f=>({file:f,path:f.webkitRelativePath||f.name})));};return i;}
/* se decodifica (y analiza) el tema marcado antes de pedirlo: así entra al deck casi al instante */
const PRE=new Map();let preT=0;
function decoded(it){
 let p=PRE.get(it.id);if(p){PRE.delete(it.id);PRE.set(it.id,p);return p;}
 p=(async()=>{const blob=await getBlob(it);return blob?decode(await blob.arrayBuffer()):null;})();
 PRE.set(it.id,p);p.then(b=>{if(!b)PRE.delete(it.id);},()=>PRE.delete(it.id));
 while(PRE.size>3)PRE.delete(PRE.keys().next().value);
 return p;}
function preload(it){clearTimeout(preT);if(!ctx||!it||it.demo)return;
 preT=setTimeout(()=>{decoded(it).then(b=>{if(b)anJob(b,{key:it.cam||'',genre:it.genre||null,bpm:it.bpm||0,firstBeat:it.fb||0});}).catch(()=>{});},180);}
async function libLoad(d,it){
 if(!ctx){toast('Primero toca ENCENDER');return;}
 if(it.demo)return loadDemo(d,it.id);
 clearTimeout(preT);
 let buf=null,fail=false;
 if(!PRE.has(it.id))toast(`<span class="spinner"></span> Cargando “${esc(it.title)}”…`,15000);
 try{buf=await decoded(it);}catch(e){fail=true;}
 if(!buf&&!fail){toast(it.fs?'Esta carpeta necesita permiso: toca 🔌 Reconectar música.':'Este tema no tiene audio: vuelve a elegir su carpeta en 🧠 Pulse → Biblioteca.',3200);return;}
 if(fail){toast('No pude abrir esa pista.',2500);return;}
 try{
  if(window.BIBLIO)await BIBLIO.etiquetar(it);
  await d.loadBuffer(buf,{id:it.id,libId:it.id,findBeat:it.fbOk===false,title:it.title,artist:it.artist||'Biblioteca',bpm:it.bpm||0,firstBeat:it.fb||0,key:it.cam||'',genre:it.genre||null,col:it.col||(d.id==='A'?'#ffb26b':'#7fd3ff')});
  toast(`“${esc(it.title)}” cargado en ${d.id}`,1400);}catch(e){toast('No pude abrir esa pista.',2500);}
}
const LICOK=/(cc0|public\s*domain|dominio\s*p[uú]blico|creativecommons\.org\/(licenses|publicdomain)|^\s*cc[\s-]*by|creative\s*commons)/i;
async function importCatalog(arr){
 let ok=0,bad=0;for(const x of arr){if(!x||!x.title){bad++;continue;}const lic=String(x.license||x.licencia||'')+' '+String(x.licenseUrl||x.license_url||'');
  if(!LICOK.test(lic)){bad++;continue;}
  const id='c'+slugT((x.artist||'')+' '+x.title).replace(/ /g,'-').slice(0,60);let rec=USER.find(u=>u.id===id);
  if(!rec){rec={id,hasAudio:false,col:'hsl('+Math.floor(Math.random()*360)+',60%,62%)'};USER.push(rec);}
  const cam=parseCam(x.camelot||x.key||'')||parseMusicalKey(x.key||'');
  Object.assign(rec,{title:String(x.title),artist:String(x.artist||'—'),genre:GENRES.includes(x.genre)?x.genre:(x.genre?String(x.genre):null),bpm:+x.bpm||rec.bpm||0,fb:rec.fb||0,cam:cam||rec.cam||null,energy:+x.energy||rec.energy||null,diff:+x.difficulty||+x.dificultad||rec.diff||null,license:String(x.license||x.licencia||'CC'),licenseUrl:/^https:\/\//.test(x.licenseUrl||'')?x.licenseUrl:'',source:String(x.source||x.fuente||''),url:/^https:\/\//.test(x.url||'')?x.url:'',file:String(x.file||x.archivo||'')});
  await idbPut(rec);ok++;}
 return[ok,bad];
}

/* ---------- PLAYLISTS ---------- */
let PL=LS.get('dj_pulse_pl',[]),PLP=null;
function csvSplit(line,sep){const out=[];let cur='',q=false;for(let i=0;i<line.length;i++){const ch=line[i];if(q){if(ch==='"'){if(line[i+1]==='"'){cur+='"';i++;}else q=false;}else cur+=ch;}else if(ch==='"')q=true;else if(ch===sep){out.push(cur);cur='';}else cur+=ch;}out.push(cur);return out.map(s=>s.trim());}
function parsePlaylist(txt){
 const lines=String(txt||'').split(/\r?\n/).filter(l=>l.trim());if(!lines.length)return[];
 const sep=(lines[0].match(/;/g)||[]).length>(lines[0].match(/,/g)||[]).length?';':',';
 const hd=csvSplit(lines[0],sep).map(h=>h.toLowerCase());
 const fi=re=>hd.findIndex(h=>re.test(h));
 const iT=/\s[-–—]\s/.test(lines[0])?-1:fi(/track name|^name$|title|^tema|canci/);let iA=fi(/artist name|artista/);if(iA<0)iA=fi(/artist/);
 const rows=[];
 if(iT>=0&&hd.length>1){
  const iB=fi(/tempo|bpm/),iK=fi(/^key$|tonalidad|camelot|^clave/),iM=fi(/^mode$|modo/),iE=fi(/energy|energ/),iG=fi(/genre|g[eé]nero/);
  for(const l of lines.slice(1)){const c=csvSplit(l,sep);if(!c[iT])continue;let cam=null;
   if(iK>=0){const kv=c[iK];cam=parseCam(kv)||parseMusicalKey(kv);if(!cam&&/^\d{1,2}$/.test(kv)&&iM>=0)cam=camFromPc(+kv,c[iM]==='0');}
   let e=iE>=0?parseFloat(c[iE]):NaN;if(!isNaN(e))e=e<=1?Math.round(1+e*9):Math.round(e);
   rows.push({title:c[iT],artist:iA>=0?c[iA]:'',bpm:iB>=0?Math.round(parseFloat(c[iB])*10)/10||null:null,cam,energy:isNaN(e)?null:clamp(e,1,10),genre:iG>=0&&c[iG]?c[iG].split(/[,;|]/)[0].trim():null,est:false});}
 }else{
  for(const l of lines){const t=l.replace(/^\s*\d+[.)]\s*/,'').trim();if(!t||/^https?:\/\//.test(t))continue;
   const pts=t.split(/\s[-–—]\s/);const tail=t;
   const bm=/(\d{2,3}(?:\.\d+)?)\s*bpm/i.exec(tail)||/[,|]\s*(\d{2,3}(?:\.\d+)?)\s*(?=[,|]|$)/.exec(tail);
   const cam=parseCam(tail),em=/\bE\s*(\d{1,2})\b|energ[ií]a\s*(\d{1,2})/i.exec(tail);
   const clean=s=>s.split(/[,|(]/)[0].trim();
   rows.push({artist:pts.length>1?clean(pts[0]):'',title:pts.length>1?clean(pts.slice(1).join(' - ')):clean(t),bpm:bm?parseFloat(bm[1]):null,cam,energy:em?clamp(+(em[1]||em[2]),1,10):null,genre:null,est:false});}
 }
 return rows.slice(0,300);
}
function analyzePlaylist(rows){
 if(!rows.length)return null;
 const bp=rows.map(r=>r.bpm).filter(Boolean),en=rows.map(r=>r.energy).filter(Boolean);
 const dist={};rows.forEach(r=>{if(r.cam)dist[r.cam]=(dist[r.cam]||0)+1;});
 const gc={};rows.forEach(r=>{if(r.genre)gc[r.genre]=(gc[r.genre]||0)+1;});
 const gens=Object.entries(gc).sort((a,b)=>b[1]-a[1]).slice(0,4);
 const sd=bp.length>1?Math.sqrt(avg(bp.map(x=>(x-avg(bp))**2))):0;
 let clash=0,pairs=0;for(let i=1;i<rows.length;i++){if(rows[i].cam&&rows[i-1].cam){pairs++;if(camScore(rows[i-1].cam,rows[i].cam).s<60)clash++;}}
 const out=bp.length?bp.filter(b=>b<115||b>132).length/bp.length:0;
 const dv=clamp(Math.round(1+Math.min(3,sd/4)+(pairs?clash/pairs*3:1.5)+Math.min(2,Object.keys(gc).length/3)+out*2),1,10);
 const known=rows.filter(r=>r.bpm&&r.cam&&r.energy);
 let order=[];if(known.length>=3){const rest=known.slice();let cur=rest.sort((a,b)=>a.energy-b.energy).shift();order.push(cur);
  while(rest.length&&order.length<12){let bi=0,bs=-1;rest.forEach((r,i)=>{const sc=camScore(cur.cam,r.cam).s*0.5+(100-Math.min(100,Math.abs(r.bpm-cur.bpm)*10))*0.3+(r.energy>=cur.energy?100:60)*0.2;if(sc>bs){bs=sc;bi=i;}});cur=rest.splice(bi,1)[0];order.push(cur);}}
 const recs=[];const ab=bp.length?Math.round(avg(bp)):null;
 if(ab)recs.push(`Tu playlist promedia ${ab} BPM: practica beatmatching con temas de ${ab-3} a ${ab+3} BPM.`);
 const topCam=Object.entries(dist).sort((a,b)=>b[1]-a[1])[0];if(topCam)recs.push(`La tonalidad más frecuente es ${topCam[0]}: entrena mezclas hacia sus vecinas en la rueda Camelot.`);
 if(sd>8)recs.push(`Rango de tempo amplio (${Math.round(Math.min(...bp))}–${Math.round(Math.max(...bp))} BPM): practica cortes en frase y loops para cambiar de tempo.`);
 if(pairs&&clash/pairs>0.4)recs.push('En el orden actual hay muchos choques tonales: prueba el orden sugerido como ejercicio.');
 if(dv>=7)recs.push('Playlist exigente: empieza con pares de compatibilidad Excelente antes de los cambios grandes.');
 return{n:rows.length,bpm:ab,energy:en.length?Math.round(avg(en)*10)/10:null,dist,gens,diff:dv,diffL:dv<=3?'Fácil':dv<=6?'Moderada':'Exigente',order,recs,missing:rows.filter(r=>!r.bpm||!r.cam||!r.energy).length,est:rows.some(r=>r.est)};
}
PLP=analyzePlaylist(PL);
async function aiComplete(btn,out){
 if(!SAMPLE){out.textContent='La IA no está disponible en esta vista.';return;}
 const miss=PL.map((r,i)=>({i,r})).filter(x=>!x.r.bpm||!x.r.cam||!x.r.energy).slice(0,60);
 if(!miss.length){out.textContent='No hay datos faltantes.';return;}
 btn.disabled=true;out.textContent='Consultando a la IA…';
 const list=miss.map(x=>`${x.i}. ${x.r.artist?x.r.artist+' - ':''}${x.r.title}`).join('\n');
 const prompt=`Para cada canción, estima BPM, tonalidad en notación Camelot (ej. 8A), energía 1-10 y género principal (uno de: ${GENRES.join(', ')}). Si no conoces la canción con razonable seguridad, usa null. Responde SOLO con un arreglo JSON: [{"i":número,"bpm":número|null,"cam":"8A"|null,"energy":número|null,"genre":texto|null}].\n\n${list}`;
 try{const r=await SAMPLE(prompt,{cache:false});const m=/\[[\s\S]*\]/.exec(r.text||'');const arr=m?JSON.parse(m[0]):[];let n=0;
  arr.forEach(o=>{const row=PL[o.i];if(!row)return;let ch=false;if(!row.bpm&&+o.bpm>50&&+o.bpm<220){row.bpm=+o.bpm;ch=true;}const c=parseCam(o.cam);if(!row.cam&&c){row.cam=c;ch=true;}if(!row.energy&&+o.energy>=1){row.energy=clamp(Math.round(+o.energy),1,10);ch=true;}if(!row.genre&&o.genre){row.genre=String(o.genre);ch=true;}if(ch){row.est=true;n++;}});
  LS.set('dj_pulse_pl',PL);PLP=analyzePlaylist(PL);out.textContent=`La IA completó ${n} temas. Son estimaciones: verifícalas con tu software o tu oído.`;renderTab();}
 catch(e){out.textContent=e&&e.code==='not_granted'?'No diste permiso para usar la IA.':'No pude completar los datos con IA.';}
 btn.disabled=false;
}

/* ---------- SPOTIFY (conector de claude.ai) ---------- */
const SPN='Spotify';let SPOTHER=[];let MCP=null,SPST={state:'cargando',msg:'Buscando el conector…'},SPRES=[],SPRAW='';
let mcpTry=0;async function initMCP(){try{if(!(window.claude&&typeof window.claude.use==='function')){if(++mcpTry<4){setTimeout(initMCP,2000);return;}SPST={state:'off',msg:'Spotify y la IA funcionan cuando abres DECKS desde claude.ai (artifact “DECKS · Escuela DJ”). En esta versión web usa la lista pegada o un CSV.'};if(HUB.open&&HUB.tab==='playlist')renderTab();return;}MCP=await window.claude.use('mcp');}catch(e){MCP=null;}
 if(!MCP){SPST={state:'off',msg:'Los conectores no están disponibles en esta vista. Abre la app desde claude.ai.'};}else await spCheck();if(HUB.open&&HUB.tab==='playlist')renderTab();}
setTimeout(initMCP,300);
async function spCheck(){
 try{const r=await MCP.listTools(SPN),s=r.servers.find(x=>x.server===SPN);
  if(!s||!s.tools.length)SPST={state:'nocon',msg:'Spotify no está conectado. Agrégalo en claude.ai → Configuración → Conectores y vuelve a abrir la app.'};
  else if(s.authStatus==='needs_reauth')SPST={state:'reauth',msg:'Tu sesión de Spotify venció. Reconéctalo en claude.ai → Configuración → Conectores.'};
  else SPST={state:'ok',msg:s.authStatus==='connected'?'Spotify conectado.':'Spotify disponible: la primera consulta te pedirá permiso.'};}
 catch(e){SPST=spErr(e);}
}
function spErr(e){const c=e&&e.code;
 const M={server_not_connected:['nocon','Spotify no está conectado. Agrégalo en claude.ai → Configuración → Conectores.'],needs_reauth:['reauth','Tu sesión de Spotify venció. Reconéctalo en claude.ai → Configuración → Conectores.'],
  not_in_manifest:['denied','No permitiste Spotify en esta página. Puedes activarlo de nuevo desde la app en claude.ai.'],approval_required:['ok','La consulta necesita tu aprobación: vuelve a tocar el botón y acepta.'],
  selection_required:['nocon','Tienes más de un conector de Spotify: elige uno cuando claude.ai te lo pregunte.'],blocked_by_policy:['denied','Tu organización bloquea esta herramienta de Spotify.'],
  server_unavailable:['ok','Spotify no responde en este momento. Intenta de nuevo en unos segundos.'],tool_error:['ok','Spotify respondió con un error: '+(e&&e.message||'sin detalle')],
  not_granted:['off','Los conectores no están habilitados en esta vista.'],capability_disabled:['off','Los conectores no están disponibles en esta vista.']};
 const m=M[c]||['ok','No se pudo completar la consulta a Spotify.'];return{state:m[0],msg:m[1]};}
function spExtract(payload){
 const out=[],seen=new Set();SPOTHER=[];
 if(payload&&typeof payload==='object'&&Array.isArray(payload.entities)){
  for(const e of payload.entities){const isT=e.entity_type==='MUSIC'||/^spotify:track:/.test(e.uri||'');const url=/^https:\/\//.test(e.url||'')?e.url:'';
   const artist=Array.isArray(e.creators)?e.creators.map(c=>c&&c.name).filter(Boolean).join(', '):'';
   if(isT&&e.name){const key=(artist+'|'+e.name).toLowerCase();if(seen.has(key))continue;seen.add(key);
    out.push({title:String(e.name),artist,bpm:null,cam:null,energy:null,genre:null,est:false,src:'spotify',url,album:e.parent&&e.parent.name?String(e.parent.name):'',dur:e.playback&&+e.playback.duration_ms?Math.round(+e.playback.duration_ms/1000):null});}
   else if(e.name)SPOTHER.push({name:String(e.name),type:e.display&&e.display.type_label?String(e.display.type_label):'',by:artist,url});}
  if(out.length||SPOTHER.length)return out;}
 const num=v=>typeof v==='number'?v:typeof v==='string'&&v.trim()&&!isNaN(+v)?+v:null;
 const walk=(o,d)=>{if(!o||d>8||out.length>=300)return;if(Array.isArray(o)){o.forEach(x=>walk(x,d+1));return;}if(typeof o!=='object')return;
  const title=typeof o.name==='string'?o.name:typeof o.title==='string'?o.title:null;
  let artist=null;if(Array.isArray(o.artists))artist=o.artists.map(a=>typeof a==='string'?a:a&&a.name).filter(Boolean).join(', ');else if(typeof o.artist==='string')artist=o.artist;else if(o.artist&&typeof o.artist.name==='string')artist=o.artist.name;
  const isTrack=title&&artist&&(!o.type||/track|song/i.test(String(o.type)));
  if(isTrack){const key=(artist+'|'+title).toLowerCase();if(!seen.has(key)){seen.add(key);
   const bpm=num(o.tempo!=null?o.tempo:o.bpm),k=num(o.key),md=num(o.mode);let en=num(o.energy);if(en!=null)en=en<=1?Math.round(1+en*9):Math.round(en);
   const cam=parseCam(o.camelot||'')||(k!=null&&k>=0&&k<12&&md!=null?camFromPc(k,md===0):null)||parseMusicalKey(typeof o.key==='string'?o.key:'');
   const g=Array.isArray(o.genres)&&o.genres.length?String(o.genres[0]):null;
   out.push({title,artist,bpm:bpm?Math.round(bpm*10)/10:null,cam,energy:en!=null?clamp(en,1,10):null,genre:g,est:false,src:'spotify'});}}
  for(const k in o){if(k==='album'&&isTrack)continue;const v=o[k];if(v&&typeof v==='object')walk(v,d+1);}};
 if(typeof payload==='string'){
  payload.split(/\r?\n/).forEach(l=>{const t=l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/,'').replace(/\*\*/g,'').trim();const m=/^["“]?(.+?)["”]?\s+(?:by|de|—|–|-)\s+(.+?)(?:\s*[([].*)?$/i.exec(t);
   if(m&&m[1].length<120&&m[2].length<120&&!/^https?:/.test(t)){const key=(m[2]+'|'+m[1]).toLowerCase();if(!seen.has(key)){seen.add(key);out.push({title:m[1].trim(),artist:m[2].trim(),bpm:null,cam:null,energy:null,genre:null,est:false,src:'spotify'});}}});
 }else walk(payload,0);
 return out;
}
async function spCall(tool,kind,val,btn,status){
 if(!MCP){status.textContent=SPST.msg;return;}btn.disabled=true;status.textContent='Consultando Spotify…';SPRAW='';
 try{const input=kind==='q'?{prompt:String(val).slice(0,1000),language:'es-419',limit:20}:{};
  const r=await MCP.callTool(SPN,tool,input,{cache:{staleTime:60000,gcTime:300000}});
  const pl=r.payload!==undefined?r.payload:(r.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('\n');
  SPRES=spExtract(pl);if(!SPRES.length)SPRAW=typeof pl==='string'?pl:JSON.stringify(pl,null,1);
  SPST={state:'ok',msg:'Spotify conectado.'};status.textContent=SPRES.length?`${SPRES.length} tema(s) encontrados.`:'Spotify respondió, pero no reconocí temas en la respuesta. Revisa el texto abajo.';}
 catch(e){SPST=spErr(e);status.textContent=SPST.msg;}
 btn.disabled=false;renderTab();
}
/* ---------- APPLE MUSIC (app Música del Mac, solo en la app de escritorio) ---------- */
let AMLISTS=null,AMSEL='',AMMSG='';
const amNat=()=>window.DECKSNATIVE&&window.DECKSNATIVE.amLists?window.DECKSNATIVE:null;
function amCardHTML(){
 if(!amNat())return`<div class="card"><h4>🍎 Apple Music</h4><p class="mut" style="font-size:12.5px">Disponible en la app de DECKS para Mac.</p></div>`;
 return`<div class="card"><h4>🍎 Apple Music</h4><p class="mut" style="font-size:12.5px;line-height:1.5">Lee tus listas desde la app Música de este Mac (solo datos del tema, no el audio). La primera vez macOS pide permiso.</p>
 <div class="brow">${AMLISTS&&AMLISTS.length?`<select class="in" id="amSel" style="flex:1;min-width:180px">${AMLISTS.map(l=>`<option value="${esc(l.id)}" ${l.id===AMSEL?'selected':''}>${esc(l.name)} (${l.n})</option>`).join('')}</select><button class="btn acc" id="amLoad">Cargar lista</button>`:''}<button class="btn" id="amList">${AMLISTS?'Actualizar listas':'Ver mis listas'}</button></div>
 <p class="mut" style="font-size:12px" id="amMsg">${esc(AMMSG)}</p></div>`;
}
function bindAppleMusic(){
 const n=amNat();if(!n)return;
 const busy=(b,t)=>{b.disabled=true;$('#amMsg').textContent=t;};
 $('#amList').onclick=async()=>{busy($('#amList'),'Leyendo listas…');const r=await n.amLists();if(r.ok){AMLISTS=r.data;AMMSG=r.data.length?'':'No encontré listas con temas.';}else AMMSG=r.msg;renderTab();};
 if($('#amSel'))$('#amSel').onchange=e=>{AMSEL=e.target.value;};
 if($('#amLoad'))$('#amLoad').onclick=async()=>{AMSEL=$('#amSel').value;busy($('#amLoad'),'Cargando temas…');const r=await n.amTracks(AMSEL);
  if(!r.ok)AMMSG=r.msg;else if(!r.data.length)AMMSG='Esa lista no tiene temas.';
  else{PL=r.data.map(t=>({title:t.title,artist:t.artist,bpm:t.bpm||null,cam:null,energy:null,genre:t.genre||null,est:false,src:'applemusic'}));LS.set('dj_pulse_pl',PL);PLP=analyzePlaylist(PL);GEN=[];AMMSG=PL.length+' tema(s) cargados.';}
  renderTab();};
}
function spotifyCardHTML(){
 const ok=SPST.state==='ok'||SPST.state==='cargando';
 return`<div class="card"><h4>🟢 Spotify (conector)</h4><p style="font-size:13px" class="${SPST.state==='ok'?'':'mut'}" id="spMsg">${esc(SPST.msg)}</p>
 <p class="mut" style="font-size:12.5px;line-height:1.5">Trae temas desde tu cuenta para analizarlos aquí. DECKS no reproduce audio de Spotify: solo lee los datos del tema.</p>
 ${ok?`<div class="brow" style="margin-top:4px"><input class="in" id="spQ" placeholder="Busca un tema, artista o playlist" style="flex:1;min-width:180px"><button class="btn acc" id="spSearch">Buscar</button></div>
 <div class="chips" style="margin-top:8px"><button data-spq="mis canciones que me gustan">❤️ Mis favoritas</button><button data-spq="lo que escuché recientemente">🕘 Escuchado hace poco</button><button data-spq="mis canciones más escuchadas">🔥 Mis más escuchadas</button>${A.loaded&&A.meta&&!/^Demo/.test(A.meta.artist||'')?`<button data-spq="canciones similares a ${esc(A.meta.title)}">≈ Parecidas al deck A</button>`:''}<button id="spNow">▶ Lo que suena ahora</button></div>
 <p class="mut" style="font-size:12px">Busca temas por nombre, artista, género o ánimo (ej: “tech house 125 bpm”, “disco para matrimonio”). El conector entrega temas sueltos, no el contenido de una playlist.</p>`:`<div class="brow"><button class="btn" id="spRetry">Volver a revisar</button></div>`}
 ${SPRES.length?`<div class="slog" style="margin-top:8px">${SPRES.slice(0,50).map((r,i)=>`<div><span>${esc(r.artist)} - ${r.url?`<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)}</a>`:esc(r.title)}</span><span class="mono">${r.dur?fmt(r.dur)+' ':''}${r.bpm?Math.round(r.bpm)+' BPM ':''}${r.cam?esc(r.cam)+' ':''}<button class="btn sm" data-sp="${i}">＋</button></span></div>`).join('')}</div><div class="brow"><button class="btn acc" id="spAll">Agregar todos a la playlist</button></div><p class="mut" style="font-size:12px">Spotify no entrega BPM ni tonalidad: después de agregarlos usa “🧠 Completar datos con IA”.</p>`:''}
 ${SPOTHER.length?`<div class="slog" style="margin-top:8px">${SPOTHER.slice(0,10).map(o=>`<div><span>${esc(o.type)}: ${o.url?`<a href="${esc(o.url)}" target="_blank" rel="noopener">${esc(o.name)}</a>`:esc(o.name)}</span><span class="mono">${esc(o.by)}</span></div>`).join('')}</div>`:''}
 ${SPRAW?`<pre class="aiout" style="font-size:12px;max-height:200px;overflow:auto" id="spRaw"></pre>`:''}</div>`;
}
function bindSpotify(){
 const st=$('#spMsg');if(!st)return;
 if($('#spRetry'))$('#spRetry').onclick=async()=>{SPST={state:'cargando',msg:'Revisando…'};renderTab();if(MCP)await spCheck();else await initMCP();renderTab();};
 if($('#spSearch')){const go=()=>{const q=$('#spQ').value.trim();if(q)spCall('search','q',q,$('#spSearch'),st);};$('#spSearch').onclick=go;$('#spQ').onkeydown=e=>{if(e.key==='Enter')go();};}
 if($('#spNow'))$('#spNow').onclick=()=>spCall('get_currently_playing',null,null,$('#spNow'),st);
 $$('[data-spq]').forEach(b=>b.onclick=()=>spCall('search','q',b.dataset.spq,b,st));
 if($('#spRaw'))$('#spRaw').textContent=SPRAW.slice(0,4000);
 const add=rows=>{const have=new Set(PL.map(r=>(r.artist+'|'+r.title).toLowerCase()));let n=0;rows.forEach(r=>{const k=(r.artist+'|'+r.title).toLowerCase();if(!have.has(k)){PL.push({...r});have.add(k);n++;}});
  LS.set('dj_pulse_pl',PL);PLP=analyzePlaylist(PL);GEN=[];toast(`${n} tema(s) agregados a la playlist`,1600);renderTab();};
 $$('[data-sp]').forEach(b=>b.onclick=()=>add([SPRES[+b.dataset.sp]]));
 if($('#spAll'))$('#spAll').onclick=()=>add(SPRES);
}

/* ---------- PRÁCTICAS GUIADAS ---------- */
let RUN=null;
const dC=k=>C[k]-(RUN?RUN.base[k]:0);
const transSince=()=>RUN?C.trans.slice(RUN.base.transN):[];
const synced=()=>bothLoaded()&&A.playing&&B.playing&&Math.abs(A.effBpm()-B.effBpm())<0.12;
async function prep(fn){S.mute=true;try{await fn();}catch(e){}setTimeout(()=>{S.mute=false;},300);}
async function prepPair(ia,ib,o={}){
 if(!ctx)return toast('Primero toca ENCENDER');
 const la=typeof ia==='string'?demoItem(DEMOS.find(d=>d.id===ia)):ia,lb=typeof ib==='string'?demoItem(DEMOS.find(d=>d.id===ib)):ib;
 if(A.playing)A.togglePlay();if(B.playing)B.togglePlay();
 await libLoad(A,la);await libLoad(B,lb);A.setPct(0);B.setPct(0);XF.set(o.xf!=null?o.xf:0);
 if(!A.playing)A.togglePlay();
 if(o.both){if(!B.playing)B.togglePlay();B.sync();if(o.offset)B.seek(B.posEst()+B.beatLen()*o.offset);}
 if(o.jog){B.mode='jog';B.ui();}
}
const DRILLS=[
 {id:'fase16',t:'Fase durante 16 beats',d:'Iguala B con A a oído y sostén la fase 16 beats seguidos.',par:90,nosync:true,prep:()=>prepPair('d2','d3',{xf:0}),
  goals:[{t:'Lanza B justo en un bombo de A e iguala su tempo con el pitch.',ok:()=>synced()},{t:'Mantén 16 beats seguidos en fase.',ok:()=>S.streak>=16}]},
 {id:'fase32',t:'Fase durante 32 beats',d:'Lo mismo, pero el doble de largo: la base de una mezcla larga.',par:120,nosync:true,prep:()=>prepPair('d7','d2',{xf:0}),
  goals:[{t:'Iguala el tempo de B con A.',ok:()=>synced()},{t:'Mantén 32 beats seguidos en fase.',ok:()=>S.streak>=32}]},
 {id:'jog',t:'Corregir con jog',d:'Ambos decks van a igual tempo pero desfasados. Corrige solo con el disco.',par:45,prep:()=>prepPair('d2','d3',{both:true,offset:0.22,xf:0,jog:true}),
  goals:[{t:'Gira el disco de B (modo JOG) o usa ◀ ▶ hasta que los bombos suenen como uno.',ok:()=>dC('jog')>0&&synced()&&phaseErr()<0.035},{t:'Sostén 8 beats en fase.',ok:()=>S.streak>=8}]},
 {id:'sinSync',t:'Mezclar sin SYNC',d:'Cordillera (A) y Patagonia (B) tienen 8 BPM de diferencia. Iguala a oído y haz la transición completa.',par:180,nosync:true,prep:()=>prepPair('d1','d4',{xf:-1}),
  goals:[{t:'Iguala B con A sin SYNC (pitch + jog).',ok:()=>synced()&&phaseErr()<0.06},{t:'Sostén 16 beats en fase.',ok:()=>S.streak>=16},{t:'Completa la transición hasta que solo suene B.',ok:()=>transSince().some(x=>x.toT===B.meta.title)}]},
 {id:'loop',t:'Crear un loop',d:'Alarga una parte del tema con un loop y sal limpio.',par:60,prep:()=>prepPair('d2','d3',{xf:-1}),
  goals:[{t:'Con un tema sonando, activa un LOOP de 4 u 8 beats.',ok:()=>!!(A.loop||B.loop)},{t:'Déjalo repetir al menos 2 veces.',ok:()=>dC('loopWraps')>=2},{t:'Sal del loop tocando el mismo botón.',ok:()=>dC('loopExit')>0}]},
 {id:'graves',t:'Intercambiar graves',d:'Los dos temas suenan en fase. Haz el cambio de graves en un “1”.',par:60,prep:()=>prepPair('d2','d3',{both:true,xf:0}),
  goals:[{t:'Baja el LOW de B a cero (kill).',ok:()=>MX.B.low<-0.7},{t:'En el “1” de un compás, baja el LOW de A y sube el de B a la vez.',ok:()=>dC('swaps')>0}]},
 {id:'armonica',t:'Transición armónica',d:'Valparaíso (5A) → Atacama (4A): vecinas en la rueda Camelot. Mezcla larga y limpia.',par:180,prep:()=>prepPair('d2','d3',{xf:-1}),
  goals:[{t:'Iguala B con A y lánzalo en frase.',ok:()=>synced()&&phaseErr()<0.06},{t:'Completa la transición con al menos 60% del tiempo en fase.',ok:()=>transSince().some(x=>x.phRatio>=0.6&&(x.harm||0)>=85)}]},
 {id:'fraseo',t:'Entrar en frase',d:'Sube B exactamente en el compás 9, 17, 25 o 33 de A.',par:120,prep:()=>prepPair('d2','d7',{xf:-1}),
  goals:[{t:'Prepara B con CUE en su primer bombo y súbelo en el “1” de una frase de A.',ok:()=>transSince().some(x=>x.phraseOk)}]},
];
function startDrill(dr){
 if(!dr)return;HUB.open&&closeHub();$('#lessonCard').hidden=true;LES=null;
 RUN={d:dr,step:0,t0:T(),base:snap(),done:false,syncUsed:false};renderRun();$('#pracCard').hidden=false;$('#pracCard').classList.remove('min');
}
function renderRun(){
 if(!RUN)return;const d=RUN.d,g=d.goals,done=RUN.step>=g.length;
 $('#pcTitle').textContent='🎯 '+d.t.toUpperCase();$('#pcDesc').textContent=d.d+(d.nosync?' (Sin SYNC.)':'');
 $('#pcGoals').innerHTML=g.map((x,i)=>`<li class="${i<RUN.step?'done':i===RUN.step?'cur':''}">${esc(x.t)}</li>`).join('');
 if(!done)$('#pcStep').innerHTML=`<span>${RUN.step+1}. ${esc(g[RUN.step].t+notaControl(g[RUN.step].t))}</span>`;
 $('#pcPrep').style.display=d.prep&&!done?'':'none';
}
function drillTick(){
 if(!RUN||RUN.done)return;
 if(RUN.d.nosync&&dC('sync')>0&&!RUN.syncUsed){RUN.syncUsed=true;obs('Esta práctica es sin SYNC: cuenta, pero con menos estrellas.',3);}
 let ok=false;try{ok=RUN.d.goals[RUN.step].ok();}catch(e){}
 if(ok){RUN.step++;const c=$('#pracCard');c.classList.remove('win');void c.offsetWidth;c.classList.add('win');if(RUN.step>=RUN.d.goals.length)finishDrill();else renderRun();}
 $('#pcTime').textContent=fmt(T()-RUN.t0);
}
function finishDrill(){
 const time=T()-RUN.t0,errs=Object.keys(C.err).reduce((s,k)=>s+C.err[k]-RUN.base.err[k],0);
 const stars=clamp(3-(time>RUN.d.par?1:0)-(errs>2?1:0)-(RUN.syncUsed?1:0),1,3),gain=40+20*stars;
 RUN.done=true;const id=RUN.d.id,prev=BEST[id];if(!prev||stars>prev.s||(stars===prev.s&&time<prev.t))BEST[id]={s:stars,t:Math.round(time)};LS.set('dj_pulse_best',BEST);
 xp(gain,'Práctica completada');const rep=buildReport(RUN.base,'Práctica: '+RUN.d.t);
 renderRun();$('#pcStep').innerHTML=`<b style="color:var(--acc)">🏆 Completada en ${fmt(time)}</b> <span class="stars">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</span> <span class="xpf">+${gain} XP</span> <button class="btn sm" id="pcRep">Ver informe</button>`;
 $('#pcRep').onclick=()=>openReport(rep);toast('🎯 ¡Práctica completada!',1800);
}

/* ---------- GENERADOR DE EJERCICIOS ---------- */
let GEN=[];
function loadable(){return LIB().filter(i=>i.hasAudio&&i.bpm&&i.cam&&i.energy);}
function generateExercises(){
 const L=loadable(),out=[],near=PLP&&PLP.bpm?PLP.bpm:null;
 const pairs=[];for(const a of L)for(const b of L)if(a.id!==b.id)pairs.push({a,b,h:camScore(a.cam,b.cam).s,db:Math.abs(a.bpm-b.bpm),dE:b.energy-a.energy});
 const byNear=arr=>near?arr.sort((x,y)=>Math.abs((x.a.bpm+x.b.bpm)/2-near)-Math.abs((y.a.bpm+y.b.bpm)/2-near)):shuffle(arr);
 const pick=f=>{const c=byNear(pairs.filter(f));return c.length?(near?c[0]:rnd(c)):null;};
 const tag=near?` (basado en tu playlist: ~${near} BPM)`:'';
 const tr=p=>`${p.a.title} (${p.a.cam} · ${Math.round(p.a.bpm)}) → ${p.b.title} (${p.b.cam} · ${Math.round(p.b.bpm)})`;
 const mk=(t,d,p,goals,o={})=>({id:'g'+out.length,t,d,par:o.par||150,nosync:!!o.nosync,prep:()=>prepPair(p.a,p.b,{xf:-1}),goals});
 let p;
 if((p=pick(x=>x.h>=85&&x.db<=6)))out.push(mk('Mezcla armónica',`${tr(p)}. Tonalidades compatibles: haz una mezcla larga${tag}.`,p,[{t:'Iguala B con A.',ok:()=>synced()},{t:'Completa la transición con 60% del tiempo en fase.',ok:()=>transSince().some(x=>x.phRatio>=0.6)}]));
 if((p=pick(x=>x.dE>=2&&x.dE<=3&&x.db<=8)))out.push(mk('Subir la energía',`${tr(p)}: sube de E${p.a.energy} a E${p.b.energy} en un cambio de frase.`,p,[{t:'Iguala B con A.',ok:()=>synced()},{t:'Entra en frase y completa la transición.',ok:()=>transSince().some(x=>x.phraseOk)}]));
 if((p=pick(x=>x.dE<=-1&&x.dE>=-3&&x.h>=85)))out.push(mk('Recovery',`${tr(p)}: baja la energía sin perder la pista, con un tema armónico.`,p,[{t:'Iguala B con A.',ok:()=>synced()},{t:'Completa una transición que baje la energía 1 a 3 puntos.',ok:()=>transSince().some(x=>x.dE<=-1&&x.dE>=-3)}]));
 if((p=pick(x=>x.db>=4&&x.db<=10)))out.push(mk('Beatmatching exigente',`${tr(p)}: ${Math.round(p.db)} BPM de diferencia, sin SYNC.`,p,[{t:'Iguala el tempo sin SYNC.',ok:()=>synced()&&phaseErr()<0.06},{t:'Sostén 16 beats en fase.',ok:()=>S.streak>=16}],{nosync:true}));
 if((p=pick(x=>x.db<=6)))out.push(mk('Fraseo: compás 17',`${tr(p)}: entra exactamente en el compás 17 de A.`,p,[{t:'Lanza y sube B en el “1” del compás 17 (o 25, 33…).',ok:()=>transSince().some(x=>x.phraseOk)}]));
 if((p=pick(x=>x.db<=6)))out.push(mk('Loop de salida',`${tr(p)}: activa un loop de 8 en A mientras entra B, para ganar tiempo.`,p,[{t:'Durante la mezcla, activa un LOOP de 8 en A.',ok:()=>!!A.loop&&A.loop.n===8},{t:'Completa la transición a B.',ok:()=>transSince().some(x=>x.loop)}]));
 const wu=L.filter(i=>i.energy<=7).sort((a,b)=>a.bpm-b.bpm);
 if(wu.length>=3){const s=[wu[0],wu[Math.floor(wu.length/2)],wu[wu.length-1]];out.push({id:'gwu',t:'Warm-Up de 3 temas',d:`${s.map(x=>x.title+' ('+Math.round(x.bpm)+')').join(' → ')}. Sube de a poco: sin saltos de más de 2 puntos de energía. Carga el tercero cuando termines la primera mezcla.`,par:420,prep:()=>prepPair(s[0],s[1],{xf:-1}),goals:[{t:'Primera transición, sin saltos fuertes de energía.',ok:()=>transSince().filter(x=>Math.abs(x.dE)<=2).length>=1},{t:'Segunda transición con el tercer tema.',ok:()=>transSince().filter(x=>Math.abs(x.dE)<=2).length>=2}]});}
 const pk=L.filter(i=>i.energy>=7);
 if(pk.length>=2){const a=pk[0],b=pk[1];out.push({id:'gpk',t:'Peak Time',d:`${a.title} → ${b.title}: mantén la energía arriba (E7 o más) y la fase limpia.`,par:200,prep:()=>prepPair(a,b,{xf:-1}),goals:[{t:'Completa la transición con 60% en fase.',ok:()=>transSince().some(x=>x.phRatio>=0.6)},{t:'Mantén el flujo 16 beats más en fase o con un solo tema sonando.',ok:()=>S.streak>=16||(transSince().length>0&&!(A.playing&&B.playing))}]});}
 const cl=L.slice().sort((a,b)=>a.energy-b.energy);
 if(cl.length>=2){const a=cl[1],b=cl[0];out.push({id:'gcl',t:'Closing',d:`${a.title} → ${b.title}: cierra con el tema más tranquilo y termina con un “echo-out” de filtro.`,par:240,prep:()=>prepPair(a,b,{xf:-1}),goals:[{t:'Completa la transición al tema de cierre.',ok:()=>transSince().length>0},{t:'Gira el CFX de B a la izquierda y baja su fader hasta cero.',ok:()=>MX.B.filter<-0.6&&(MX.B.fader<0.05||!B.playing)}]});}
 GEN=shuffle(out).slice(0,6);
}

/* ---------- CRITERIO (QUIZ) ---------- */
let Q=null;
function newQuestion(){
 const L=LIB().filter(i=>i.bpm&&i.cam&&i.energy);if(L.length<4){Q=null;return;}
 const sk=CROWD.on?CROWD.sc:rnd(Object.keys(SCN)),sc=SCN[sk],h=CROWD.on?CROWD.hour:sc.curve[Math.floor(Math.random()*sc.curve.length)][0]+Math.random();
 const saved={sc:CROWD.sc};CROWD.sc=sk;const desire=Math.round(curveAt(h));CROWD.sc=saved.sc;
 const cur=rnd(L),opts=shuffle(L.filter(i=>i.id!==cur.id)).slice(0,3);
 const score=o=>{const eF=1-Math.min(1,Math.abs(o.energy-desire)/4),h2=camScore(cur.cam,o.cam).s/100,r=sc.bpm,bd=o.bpm<r[0]?r[0]-o.bpm:o.bpm>r[1]?o.bpm-r[1]:0,bF=Math.max(0,1-bd/12)*Math.max(0,1-Math.abs(o.bpm-cur.bpm)/16);return 0.4*eF+0.35*h2+0.25*bF;};
 const why=o=>{const R=[],hs=camScore(cur.cam,o.cam);R.push(hs.s>=85?'armónico ('+o.cam+')':hs.s>=55?'armonía aceptable ('+o.cam+')':'choca tonalmente ('+o.cam+')');
  const de=o.energy-desire;R.push(Math.abs(de)<=1?'energía adecuada para la hora':de>1?'demasiada energía para el momento':'le falta energía');
  const r=sc.bpm;R.push(o.bpm<r[0]||o.bpm>r[1]?`${Math.round(o.bpm)} BPM fuera del rango del evento`:`${Math.round(o.bpm)} BPM dentro del rango`);return R.join(' · ');};
 const best=opts.map(o=>[o,score(o)]).sort((a,b)=>b[1]-a[1])[0][0];
 Q={sc:sc.n,h,desire,cur,opts,best:best.id,why,answered:null};
}

/* ---------- LECCIONES NUEVAS ---------- */
let LB=snap();LB.qz=QZ.ok;
const trSinceL=()=>C.trans.slice(LB.transN);
LESSONS.push(
 {t:'Leer la pista',d:'Pista virtual y criterio musical',intro:'Un DJ toca para personas. En la pista virtual el público reacciona a la energía, al tempo, al género y a la calidad técnica de tus mezclas, según el evento, la edad y la hora.',
  prep:async()=>{setScenario('club');CROWD.on=true;openHub('pista');},
  steps:[{t:'Abre 🧠 Pulse → Pista virtual y activa el escenario “Club”.',ok:()=>CROWD.on&&CROWD.sc==='club'},
   {t:'Pon música y lleva la participación sobre 60%.',ok:()=>CROWD.on&&CROWD.P>=60},
   {t:'Responde bien 2 preguntas en la pestaña Criterio.',ok:()=>QZ.ok-(LB.qz||0)>=2}],
  tip:'Mira la hora simulada: a las 23:00 la gente recién llega; a las 03:00 espera el peak. La misma canción funciona distinto según el momento.'},
 {t:'Gestión de energía',d:'Subir y bajar sin perder la pista',intro:'La energía se administra como una curva: se sube de a poco, se sostiene y se da respiro. Los saltos de más de 2 puntos se sienten forzados.',
  prep:async()=>{if(!CROWD.on){setScenario('club');CROWD.on=true;}openHub('biblio');},
  steps:[{t:'Haz 3 transiciones seguidas sin saltos de energía mayores a 2 puntos.',ok:()=>trSinceL().length>=3&&trSinceL().slice(-3).every(x=>Math.abs(x.dE)<=2)},
   {t:'Con la pista virtual activa, mantén la participación sobre 60% durante 30 segundos.',ok:()=>H('pl12',CROWD.on&&CROWD.P>=60,30)}],
  tip:'Mira la E de cada tema en la barra de análisis (E1 a E10). Ordena tus temas antes de empezar.'},
 {t:'Construir un set',d:'Warm-up → peak → recovery',intro:'Un set cuenta una historia: preparas, llevas al punto alto y das un respiro. Vas a armar un mini set de 4 temas con esa forma.',
  prep:async()=>{openHub('practica');},
  steps:[{t:'Toca 4 temas seguidos (3 transiciones).',ok:()=>trSinceL().length>=3},
   {t:'La energía debe subir y luego bajar: el punto más alto no puede ser el primero ni el último tema.',ok:()=>{const s=SETLOG.slice(LB.setN).map(x=>x.energy).filter(x=>x!=null);if(s.length<4)return false;const mx=Math.max(...s),i=s.indexOf(mx);return i>0&&i<s.length-1&&s[s.length-1]<mx;}},
   {t:'Compatibilidad promedio de tus transiciones de 70% o más.',ok:()=>{const t=trSinceL().filter(x=>x.score!=null);return t.length>=3&&avg(t.map(x=>x.score))>=70;}}],
  tip:'Usa la pestaña Biblioteca para ver energía y Camelot de cada tema, y la tarjeta de compatibilidad antes de cada mezcla.'}
);
buildAcad();

/* ---------- UI: BARRA, HUB, TARJETAS ---------- */
const kv=(k,v)=>`<div class="kv"><small>${k}</small><b>${esc(v)}</b></div>`;
const mt=(k,v,lbl)=>`<div class="mt"><span>${k}</span><i><b style="width:${clamp(v,0,1)*100}%"></b></i><em>${lbl!=null?lbl:pct(v)}</em></div>`;
function anHTML(d){
 if(!d.loaded)return`<div class="anc" style="--c:${d.color}"><div class="anh"><b>Deck ${d.id}</b></div><small class="mut">Sin tema cargado.</small></div>`;
 const a=d.pa;if(!a)return`<div class="anc" style="--c:${d.color}"><div class="anh"><b>${esc(d.meta.title)}</b></div><small class="mut"><span class="spinner"></span> Analizando…</small></div>`;
 const hb=SET.hideBpm;
 return`<div class="anc" style="--c:${d.color}"><div class="anh"><b>${d.id} · ${esc(d.meta.title)}</b><span class="role">${a.role}</span></div>
 <div class="ang">${kv('BPM',hb?'•••':a.bpm.toFixed(1))}${kv('BPM efectivo',hb?'•••':d.effBpm().toFixed(1))}${kv('Camelot',(a.cam||'?')+(a.keyEst?'*':''))}${kv('Energía',a.energy+'/10')}${kv('Género',a.genre)}${kv('Subgénero',a.sub)}</div>
 ${mt('Energía',a.energy/10,a.energy)}${mt('Graves',a.bass)}${mt('Armonía',a.harm)}${mt('Densidad rítmica',a.dens)}${mt('Complejidad',a.complexity/10,a.complexity)}
 <small class="mut">Intro ${a.intro} compases · ${a.drops.length} entrada(s) fuerte(s) · fraseo ${a.reg>=0.7?'regular':'irregular'}${a.keyEst?' · *tonalidad estimada':''}</small></div>`;
}
function cmpHTML(){
 if(!(A.pa&&B.pa))return`<div class="anc cmp"><div class="anh"><b>Compatibilidad</b></div><small class="mut">Carga y analiza un tema en cada deck.</small></div>`;
 const out=S.dom===B?B:A,inn=out===A?B:A,c=compat(out.pa,inn.pa,out,inn);if(!c)return'';
 return`<div class="anc cmp"><div class="anh"><b>${out.id} → ${inn.id} · ${c.cat}</b><span class="big ${c.cls}" style="border:none">${c.score}%</span></div>
 <ul>${c.lines.map(l=>`<li>${l[0]} ${esc(l[1])}</li>`).join('')}</ul><div class="rec2">💡 Transición recomendada: ${esc(c.rec)}</div></div>`;
}
function renderDet(){const el=$('#pbDet');if(el)el.innerHTML=anHTML(A)+cmpHTML()+anHTML(B);}
function chipDeck(d){if(!d.loaded)return`${d.id} · vacío`;const a=d.pa;if(!a)return`${d.id} · analizando…`;return`${d.id} · ${SET.hideBpm?'•••':d.effBpm().toFixed(1)} · ${a.cam||'?'} · E${a.energy} · ${a.role}`;}
function renderBar(force){
 if(!$('#pulseBar'))return;
 $('#pbA').textContent=chipDeck(A);$('#pbB').textContent=chipDeck(B);
 const cc=$('#pbC');if(A.pa&&B.pa){const out=S.dom===B?B:A,inn=out===A?B:A,c=compat(out.pa,inn.pa,out,inn);cc.className='pbChip '+c.cls;cc.textContent=`⚡ ${c.score}% ${c.cat}`;}else{cc.className='pbChip';cc.textContent='⚡ Compatibilidad —';}
 const ri=rankIdx(XPd.xp),nx=RANKS[ri+1],pr=nx?(XPd.xp-RANKS[ri][1])/(nx[1]-RANKS[ri][1]):1;
 const fl=xpFlash&&T()-xpFlash.t<3?`<span class="xpf">${esc(xpFlash.txt)}</span>`:'';
 $('#pbX').innerHTML=`🎧 ${RANKS[ri][0]} <i><b style="width:${pr*100}%"></b></i> ${XPd.xp} XP ${fl}`;
 const s=$('#pbS');s.classList.toggle('on',SES.active);s.textContent=SES.active?`● Sesión ${fmt(T()-SES.base.t)} · Terminar`:'▶ Iniciar sesión';
 const pv=$('#pbP');pv.hidden=!CROWD.on;if(CROWD.on)pv.textContent=`🕺 ${Math.round(CROWD.P)}% · E${CROWD.E.toFixed(1)} · ${hourStr(CROWD.hour)}`;
 if(S.detOpen&&(force||T()-S.detT>1)){S.detT=T();renderDet();}
}
const HUB={open:false,tab:'coach',sub:'Todas'};
const TABS=[['coach','🧠 Coach'],['practica','🎯 Práctica'],['pista','🕺 Pista virtual'],['criterio','🧭 Criterio'],['biblio','🎵 Biblioteca'],['playlist','📋 Playlists'],['progreso','🏆 Progreso']];
function openHub(tab){if(tab)HUB.tab=tab;HUB.open=true;$('#mPulse').classList.add('open');renderTabs();renderTab();}
function closeHub(){HUB.open=false;$('#mPulse').classList.remove('open');}
function renderTabs(){$('#hubTabs').innerHTML=TABS.map(t=>`<button data-t="${t[0]}" class="${t[0]===HUB.tab?'on':''}">${t[1]}</button>`).join('');$$('#hubTabs button').forEach(b=>b.onclick=()=>{HUB.tab=b.dataset.t;renderTabs();renderTab();});}
function liveHub(){
 if(HUB.tab==='coach'){const el=$('#hcAn');if(el)el.innerHTML=`<div class="grid2">${anHTML(A)}${anHTML(B)}</div>${cmpHTML()}`;const h=$('#hcHist');if(h)h.innerHTML=histHTML();}
 if(HUB.tab==='pista')pistaMeters();
}
const histHTML=()=>S.hist.length?S.hist.slice(0,10).map(x=>`<div><span>${esc(x[1])}</span><span class="mono">${x[0]}</span></div>`).join(''):'<p class="mut">Aún no hay observaciones. Mezcla y el coach te irá comentando.</p>';
function errBars(src,title){const ks=Object.keys(ERR_TXT),mx=Math.max(1,...ks.map(k=>src[k]||0));return`<h4>${title}</h4>`+ks.map(k=>`<div class="ebar"><span>${ERR_TXT[k]}</span><i><b style="width:${(src[k]||0)/mx*100}%"></b></i><em>${src[k]||0}</em></div>`).join('');}
function renderTab(){
 const b=$('#hubBody');if(!b)return;const t=HUB.tab;
 if(t==='coach'){
  const se=SES.base?Object.fromEntries(Object.keys(ERR_TXT).map(k=>[k,C.err[k]-SES.base.err[k]])):{};
  b.innerHTML=`<div id="hcAn"></div>
  <div class="card"><h4>Observaciones recientes</h4><div class="slog" id="hcHist"></div></div>
  <div class="grid2"><div class="card">${errBars(se,'Errores en esta sesión')}</div><div class="card">${errBars(STATS.err,'Historial de errores')}<p class="mut" style="font-size:12px">Si un error se repite, el coach te propone una práctica específica.</p></div></div>
  <div class="card ai"><h4>🧠 Pregúntale al coach (IA)</h4><p class="mut" style="font-size:13px">Usa Claude con el contexto de tus decks, errores y progreso. Te explica y te propone ejercicios; nunca mezcla por ti.</p>
  <textarea id="aiQ" placeholder="Ej: ¿Por qué se me desfasan los bombos después de 8 compases?"></textarea><div class="brow"><button class="btn acc" id="aiGo">Preguntar</button><button class="btn" id="aiSet">¿Cómo voy?</button></div><div class="aiout" id="aiOut"></div></div>`;
  liveHub();
  const go=q=>askAI(aiPrompt(q,coachContext()),$('#aiOut'),$('#aiGo'));
  $('#aiGo').onclick=()=>{const q=$('#aiQ').value.trim();if(q)go(q);};
  $('#aiSet').onclick=()=>go('Evalúa cómo voy según mi contexto y dime qué practicar ahora y por qué.');
 }
 else if(t==='practica'){
  if(!GEN.length)generateExercises();
  b.innerHTML=`<div class="card"><h4>🎯 Práctica guiada</h4><p class="mut" style="font-size:13px">Objetivos con evaluación automática. Cada práctica prepara los decks, mide tu tiempo y tus errores, y entrega estrellas y XP.</p>
  ${DRILLS.map(d=>{const bs=BEST[d.id];return`<div class="lrow"><span class="ti"><b>${esc(d.t)}</b><small>${esc(d.d)}</small></span><span class="mut" style="font-size:12px;white-space:nowrap">${bs?`<span class="stars">${'★'.repeat(bs.s)}</span> ${fmt(bs.t)}`:''}</span><button class="btn sm acc" data-dr="${d.id}">Empezar</button></div>`;}).join('')}</div>
  <div class="card"><h4>🎲 Ejercicios generados</h4><p class="mut" style="font-size:13px">Creados a partir de tu biblioteca (demos, pistas propias y música libre importada)${PLP&&PLP.bpm?` y del perfil de tu playlist (~${PLP.bpm} BPM)`:''}.</p>
  ${GEN.length?GEN.map((g,i)=>`<div class="lrow"><span class="ti"><b>${esc(g.t)}</b><small>${esc(g.d)}</small></span><button class="btn sm acc" data-gen="${i}">Empezar</button></div>`).join(''):'<p class="mut">Agrega más pistas analizadas a la biblioteca para generar ejercicios.</p>'}
  <div class="brow"><button class="btn" id="genNew">🎲 Generar otros</button></div></div>`;
  $$('[data-dr]',b).forEach(x=>x.onclick=()=>startDrill(DRILLS.find(d=>d.id===x.dataset.dr)));
  $$('[data-gen]',b).forEach(x=>x.onclick=()=>startDrill(GEN[+x.dataset.gen]));
  $('#genNew').onclick=()=>{generateExercises();renderTab();};
 }
 else if(t==='pista'){
  b.innerHTML=`<div class="chips" id="scnC">${Object.keys(SCN).map(k=>`<button data-s="${k}" class="${k===CROWD.sc?'on':''}">${SCN[k].n}</button>`).join('')}</div>
  <div class="card"><div class="sl"><span>Edad promedio</span><input type="range" id="crAge" min="18" max="70" value="${CROWD.age}"><b id="crAgeV">${CROWD.age}</b></div>
  <div class="sl"><span>Tamaño</span><input type="range" id="crSize" min="10" max="5000" step="10" value="${CROWD.size}"><b id="crSizeV">${CROWD.size}</b></div>
  <div class="sl"><span>Energía inicial</span><input type="range" id="crE" min="1" max="10" value="${CROWD.e0}"><b id="crEV">${CROWD.e0}</b></div>
  <div class="sl"><span>Hora de inicio</span><input type="range" id="crH" min="18" max="29" value="${Math.round(CROWD.hour<12?CROWD.hour+24:CROWD.hour)}"><b id="crHV">${hourStr(CROWD.hour)}</b></div>
  <div class="brow"><button class="btn acc" id="crOn">${CROWD.on?'■ Cerrar la pista':'▶ Abrir la pista'}</button></div></div>
  <canvas id="crowdC"></canvas><div class="m4" id="crM"></div>
  <div class="card" style="margin-top:10px"><h4>Lectura de tu set</h4><div class="slog" id="crLog"></div></div>
  <p class="mut" style="font-size:12px">Simulación heurística: el público reacciona a la energía según la hora, al rango de BPM del evento, al género según la edad y a la limpieza técnica (fase, silencios). El reloj avanza 6 veces más rápido.</p>`;
  $$('#scnC button').forEach(x=>x.onclick=()=>{setScenario(x.dataset.s);renderTab();});
  const bind=(id,fn)=>{$('#'+id).oninput=e=>{fn(+e.target.value);$('#'+id+'V').textContent=id==='crH'?hourStr(CROWD.hour):e.target.value;};};
  bind('crAge',v=>CROWD.age=v);bind('crSize',v=>{CROWD.size=v;buildPeople();});bind('crE',v=>{CROWD.e0=v;if(!CROWD.on)CROWD.E=v;});bind('crH',v=>{CROWD.hour=v;});
  $('#crOn').onclick=()=>{CROWD.on=!CROWD.on;if(CROWD.on){if(!CROWD.ppl.length)buildPeople();CROWD.E=CROWD.e0;CROWD.P=30;}renderTab();};
  pistaMeters();
 }
 else if(t==='criterio'){
  if(!Q)newQuestion();
  const TH=[['Lectura de público','Observa a quién tienes enfrente antes de decidir: edad, ánimo, cuánta gente baila y qué pasa cuando cambias algo. Si al bajar los graves la gente levanta las manos, está enganchada; si se va a la barra, algo no calza.'],
   ['Gestión de energía','Piensa en la noche como una curva. Sube de a uno o dos puntos, sostén cuando la pista responde y da respiros cortos para que el siguiente punto alto se sienta más fuerte.'],
   ['Construcción de sets','Agrupa temas por función: abrir, construir, peak, respiro y cierre. Dentro de cada bloque busca vecinos en Camelot y tempos cercanos; entre bloques, usa breaks y cambios de frase.'],
   ['Recuperación de pista','Si la pista se vacía, no subas la energía a la fuerza: vuelve a algo reconocible, con buen groove y tempo cómodo, y reconstruye desde ahí.'],
   ['Warm-Up','El trabajo del warm-up es preparar, no ganar la noche. Energía 3 a 5, tempos moderados y temas que dejen espacio al DJ que viene.'],
   ['Peak Time','Energía 7 a 10, mezclas más cortas y precisas, y drops que coincidan. Aquí un error técnico se nota más: la fase tiene que estar limpia.'],
   ['Closing','Baja de a poco, con temas emotivos o reconocibles. El último tema debe sentirse como un final: un echo-out o un filtro largo ayudan.']];
  b.innerHTML=`<div class="card" id="qzC"></div><div class="st" style="margin-bottom:10px"><div><small>Respuestas correctas</small><b>${QZ.ok}/${QZ.n}</b></div><div><small>Precisión</small><b>${QZ.n?Math.round(QZ.ok/QZ.n*100):0}%</b></div></div>
  <h4 style="margin:12px 0 6px">Fundamentos para pensar como DJ</h4>${TH.map(x=>`<details class="th"><summary>${x[0]}</summary><p>${x[1]}</p></details>`).join('')}`;
  renderQuiz();
 }
 else if(t==='biblio'){
  const L=LIB(),cats=['Todas',...GENRES],f=HUB.sub,cr=HUB.crate||'',q=(HUB.q||'').toLowerCase(),crates=[...new Set(USER.map(u=>u.crate).filter(Boolean))].sort();
  let list=f==='Todas'?L:L.filter(i=>i.genre===f);if(cr)list=list.filter(i=>i.crate===cr);if(q)list=list.filter(i=>((i.title||'')+' '+(i.artist||'')+' '+(i.crate||'')).toLowerCase().includes(q));
  const shown=list.slice(0,200);
  b.innerHTML=`<input class="in" id="lbQ" placeholder="🔎 Buscar tema, artista o carpeta" value="${esc(HUB.q||'')}" style="margin-bottom:8px">
  ${crates.length?`<div style="display:flex;gap:6px;align-items:flex-start">${crateSel('lbCrS',cr)}${cr?`<button class="btn sm" id="lbCrDel" style="flex:none">✕ Quitar</button>`:''}</div>`:''}
  <div class="chips" id="lbC">${cats.map(c=>`<button data-c="${c}" class="${c===f?'on':''}">${c} <small>${c==='Todas'?L.length:L.filter(i=>i.genre===c).length}</small></button>`).join('')}</div>
  <div class="card">${list.length?shown.map(i=>`<div class="lrow"><span class="dot" style="--sw:${esc(i.col||'#888')}"></span><span class="ti"><b>${esc(i.title)}</b><small>${esc(i.artist||'')} · ${i.bpm?Math.round(i.bpm)+' BPM':'BPM ?'} · ${esc(i.cam||'?')} · E${i.energy||'?'} · <span class="diff">${'●'.repeat(i.diff||1)}${'○'.repeat(5-(i.diff||1))}</span>${i.crate?' · 📂 '+esc(i.crate):''}${i.hasAudio?'':' · <b style="color:var(--warn);display:inline">sin audio</b>'}</small><small>${esc(i.license||'')}${i.source?' · '+esc(i.source):''}</small></span>
   ${i.demo?'':`<select data-g="${esc(i.id)}"><option value="">Género…</option>${GENRES.map(g=>`<option ${g===i.genre?'selected':''}>${g}</option>`).join('')}</select>`}
   <span class="ld"><button class="a" data-la="${esc(i.id)}">A</button><button class="b" data-lb="${esc(i.id)}">B</button>${i.demo?'':`<button data-del="${esc(i.id)}" aria-label="Quitar">✕</button>`}</span></div>`).join('')+(list.length>shown.length?`<p class="mut" style="font-size:12px">Mostrando 200 de ${list.length}. Usa el buscador o elige una carpeta.</p>`:''):`<p class="mut">No hay pistas en “${esc(f)}” todavía. Importa música libre o agrega tus archivos.</p>`}</div>
  <div class="card"><h4>➕ Agregar tus archivos</h4><p class="mut" style="font-size:13px">Se guardan solo en este navegador (no salen de tu dispositivo). Se analizan BPM, Camelot, energía y dificultad.</p>
  <div class="brow"><label class="btn acc" id="lbDirL">📂 Elegir carpeta</label><label class="btn">Elegir archivos<input type="file" id="lbFiles" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.aif,.aiff,.opus" multiple hidden></label><button class="btn" id="lbAn">Analizar pendientes</button></div>
  <div class="drop" id="lbDrop">o arrastra aquí una carpeta completa (con subcarpetas) o varios archivos</div>
  <p class="mut" style="font-size:12px">Cada carpeta queda como una “caja” para filtrar. DECKS recuerda tus carpetas: la próxima vez, si aparece 🔌 Reconectar música, tócalo y acepta. Elegir carpetas funciona en computador (Chrome o Edge); en el celular elige archivos.</p><p class="mut" id="lbMsg" style="font-size:12px"></p></div>
  <div class="card"><h4>🌐 Música libre y educativa</h4>
  <p style="font-size:13.5px;line-height:1.5">Usa solo música con licencia abierta (Creative Commons o dominio público). Fuentes recomendadas: <a href="https://www.jamendo.com" target="_blank" rel="noopener">Jamendo</a>, <a href="https://freemusicarchive.org" target="_blank" rel="noopener">Free Music Archive</a>, <a href="https://ccmixter.org" target="_blank" rel="noopener">ccMixter</a>, <a href="https://archive.org/details/audio" target="_blank" rel="noopener">Internet Archive</a> y <a href="https://musopen.org" target="_blank" rel="noopener">Musopen</a>.</p>
  <p class="mut" style="font-size:12.5px;line-height:1.5">Por seguridad del navegador, esta página no puede descargar desde esos sitios. El flujo es: 1) descargas los temas con licencia abierta, 2) importas un catálogo JSON con sus datos y licencias, 3) agregas los archivos: se emparejan por nombre, se analizan y quedan disponibles para la Academia y el generador de ejercicios. Las licencias que no sean CC o dominio público se rechazan.</p>
  <div class="brow"><label class="btn">Importar catálogo (JSON)<input type="file" id="lbCat" accept=".json,application/json" hidden></label><button class="btn" id="lbExp">Copiar catálogo</button></div>
  <details class="th" style="margin-top:8px"><summary>Formato del catálogo</summary><pre class="aiout" id="lbSchema" style="font-size:12px"></pre><button class="btn sm" id="lbCopyS">Copiar ejemplo</button></details></div>`;
  const schema=JSON.stringify([{title:'Nombre del tema',artist:'Artista',genre:'Deep House',bpm:120,key:'8A',energy:5,difficulty:2,license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',source:'Jamendo',url:'https://www.jamendo.com/track/...',file:'Artista - Nombre del tema.mp3'}],null,2);
  $('#lbSchema').textContent=schema;$('#lbCopyS').onclick=()=>copyText(schema,$('#lbCopyS'));
  $$('#lbC button').forEach(x=>x.onclick=()=>{HUB.sub=x.dataset.c;renderTab();});
  const find=id=>LIB().find(i=>i.id===id);
  $$('[data-la]',b).forEach(x=>x.onclick=()=>{closeHub();libLoad(A,find(x.dataset.la));});
  $$('[data-lb]',b).forEach(x=>x.onclick=()=>{closeHub();libLoad(B,find(x.dataset.lb));});
  $$('[data-del]',b).forEach(x=>x.onclick=async()=>{if(x.dataset.c!=='1'){x.dataset.c='1';x.textContent='¿?';setTimeout(()=>{x.dataset.c='';x.textContent='✕';},2500);return;}USER=USER.filter(u=>u.id!==x.dataset.del);await idbDel(x.dataset.del);renderTab();renderLoaderLib();});
  $$('[data-g]',b).forEach(x=>x.onchange=()=>updUser(x.dataset.g,{genre:x.value||null,genreMan:true}).then(()=>{renderTab();renderLoaderLib();}));
  $('#lbFiles').onchange=e=>{const fs=[...e.target.files];e.target.value='';importFiles(fs.map(f=>({file:f,path:f.name})));};
  attachDirPicker($('#lbDirL'));
  {const dz=$('#lbDrop');dz.ondragover=e=>{e.preventDefault();dz.classList.add('on');};dz.ondragleave=()=>dz.classList.remove('on');dz.ondrop=async e=>{e.preventDefault();dz.classList.remove('on');importFiles(await filesFromDrop(e.dataTransfer));};}
  {const qi=$('#lbQ');qi.oninput=()=>{HUB.q=qi.value;const pos=qi.selectionStart;renderTab();const n=$('#lbQ');n.focus();try{n.setSelectionRange(pos,pos);}catch(e2){}};}
  aqStatus();
  if($('#lbCrS'))$('#lbCrS').onchange=e=>{HUB.crate=e.target.value;renderTab();};
  if($('#lbCrDel'))$('#lbCrDel').onclick=async e=>{const x=e.target;if(x.dataset.c!=='1'){x.dataset.c='1';x.textContent='Toca de nuevo para confirmar';setTimeout(()=>{x.dataset.c='';x.textContent='✕ Quitar';},3000);return;}
   const del=USER.filter(u=>u.crate===cr);USER=USER.filter(u=>u.crate!==cr);for(const u of del)await idbDel(u.id);HUB.crate='';renderTab();renderLoaderLib();toast(`Carpeta quitada (${del.length} temas). Tus archivos originales no se tocan.`,2500);};
  $('#lbAn').onclick=()=>{const p=USER.filter(u=>(u.blob||u.disk||(u.fs&&DIRS[u.fs]&&DIRS[u.fs].ok))&&(!u.bpm||!u.energy));const nb=USER.filter(u=>!u.blob&&!u.fs&&!u.disk&&u.fname).length;if(p.length)enqueue(p);else $('#lbMsg').textContent=nb?`No hay pendientes. ${nb} tema(s) necesitan que vuelvas a elegir su carpeta.`:'No hay pistas pendientes.';};
  $('#lbCat').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const j=JSON.parse(await f.text());const arr=Array.isArray(j)?j:(j.tracks||[]);const r=await importCatalog(arr);toast(`Catálogo: ${r[0]} importadas, ${r[1]} rechazadas (sin licencia abierta o sin título)`,3500);renderTab();renderLoaderLib();}catch(err2){toast('El archivo no es un JSON válido.',2500);}};
  $('#lbExp').onclick=()=>copyText(JSON.stringify(USER.map(u=>({title:u.title,artist:u.artist,genre:u.genre,bpm:u.bpm,key:u.cam,energy:u.energy,difficulty:u.diff,license:u.license,licenseUrl:u.licenseUrl,source:u.source,url:u.url,file:u.file||u.fname})),null,2),$('#lbExp'));
 }
 else if(t==='playlist'){
  const P=PLP;
  b.innerHTML=`<div class="card"><h4>🎵 Analizar playlist (Spotify u otra)</h4>
  <p style="font-size:13px;line-height:1.5" class="mut">Pega la lista (una por línea: <b>Artista - Tema</b>, opcionalmente con BPM, Camelot o E1–E10), importa un CSV o trae temas desde Spotify (abajo). DECKS nunca reproduce audio de Spotify: solo analiza los datos.</p>
  <textarea id="plT" placeholder="Fred again.. - Delilah, 140 BPM, 5A\nPeggy Gou - (It Goes Like) Nanana\n…"></textarea>
  <div class="brow"><button class="btn acc" id="plGo">Analizar</button><label class="btn">Importar CSV<input type="file" id="plF" accept=".csv,.txt,text/csv,text/plain" hidden></label><button class="btn ai" id="plAI">🧠 Completar datos con IA</button>${PL.length?'<button class="btn" id="plClr">Borrar</button>':''}</div><div class="aiout" id="plOut"></div></div>
  ${amCardHTML()}
  ${spotifyCardHTML()}
  ${P?`<div class="card"><h4>Resultado · ${P.n} temas</h4><div class="st"><div><small>BPM promedio</small><b>${P.bpm||'—'}</b></div><div><small>Energía promedio</small><b>${P.energy||'—'}</b></div><div><small>Dificultad para mezclar</small><b>${P.diff}/10</b><small>${P.diffL}</small></div><div><small>Géneros predominantes</small><b style="font-size:13px">${P.gens.length?P.gens.map(g=>esc(g[0])).join(', '):'—'}</b></div></div>
  <h4 style="margin-top:12px">Distribución Camelot</h4>${camHTML(P.dist)}
  ${P.missing?`<p class="mut" style="font-size:12px">${P.missing} tema(s) sin BPM, tonalidad o energía.${P.est?' Hay datos estimados por IA: verifícalos.':''}</p>`:''}</div>
  <div class="card"><h4>🧠 Recomendaciones del coach</h4><ul style="margin:0;padding-left:18px">${P.recs.map(r=>`<li style="font-size:13.5px;line-height:1.5">${esc(r)}</li>`).join('')}</ul><div class="brow"><button class="btn acc" id="plEx">Crear ejercicios con este perfil</button></div></div>
  ${P.order.length?`<div class="card"><h4>Orden sugerido para practicar</h4><p class="mut" style="font-size:12.5px">Una propuesta para entrenar transiciones armónicas y de energía. Tú decides si la sigues.</p><div class="slog">${P.order.map((r,i)=>`<div><span>${i+1}. ${esc(r.artist?r.artist+' - ':'')}${esc(r.title)}</span><span class="mono">${Math.round(r.bpm)} · ${esc(r.cam)} · E${r.energy}${r.est?'*':''}</span></div>`).join('')}</div></div>`:''}`:''}
  <details class="th"><summary>¿Por qué Spotify no trae BPM ni tonalidad?</summary><p>Spotify se conecta a través del conector de claude.ai, que entrega los datos del tema (título, artista, álbum). Desde noviembre de 2024 Spotify ya no entrega BPM, tonalidad ni energía (Audio Features) a aplicaciones nuevas. Si el conector los trae, DECKS los usa; si no, puedes completarlos con IA (quedan marcados con *) o importar un CSV que ya los tenga.</p></details>`;
  $('#plT').value=PL.map(r=>`${r.artist?r.artist+' - ':''}${r.title}${r.bpm?', '+r.bpm+' BPM':''}${r.cam?', '+r.cam:''}${r.energy?', E'+r.energy:''}`).join('\n');
  const run=txt=>{PL=parsePlaylist(txt);LS.set('dj_pulse_pl',PL);PLP=analyzePlaylist(PL);GEN=[];renderTab();if(!PL.length)toast('No encontré temas en el texto.',2000);};
  $('#plGo').onclick=()=>run($('#plT').value);
  $('#plF').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)run(await f.text());};
  $('#plAI').onclick=()=>{if(!PL.length)PL=parsePlaylist($('#plT').value);aiComplete($('#plAI'),$('#plOut'));};
  if($('#plClr'))$('#plClr').onclick=()=>{PL=[];PLP=null;LS.set('dj_pulse_pl',PL);renderTab();};
  bindSpotify();bindAppleMusic();
  if($('#plEx'))$('#plEx').onclick=()=>{generateExercises();HUB.tab='practica';renderTabs();renderTab();};
 }
 else if(t==='progreso'){
  const ri=rankIdx(XPd.xp),nx=RANKS[ri+1],pr=nx?(XPd.xp-RANKS[ri][1])/(nx[1]-RANKS[ri][1]):1,nl=LESSONS.length,dl=Object.keys(PROG).length,db=Object.keys(BEST).length;
  b.innerHTML=`<div class="card"><h4>🎧 ${RANKS[ri][0]}</h4><div class="big">${XPd.xp} XP</div><div class="mt" style="margin-top:8px"><span>${nx?'Hacia '+nx[0]:'Rango máximo'}</span><i><b style="width:${pr*100}%"></b></i><em>${nx?nx[1]-XPd.xp:''}</em></div>
  <div class="chips" style="margin-top:10px">${RANKS.map((r,i)=>`<button class="${i<=ri?'on':''}" disabled>${r[0]} · ${r[1]}</button>`).join('')}</div>
  <p class="mut" style="font-size:12.5px">Ganas XP por mezclas armónicas, fase sostenida, intercambio de graves, entradas en frase, mezclas sin SYNC, lecciones y prácticas completadas.</p></div>
  <div class="st" style="margin-bottom:10px"><div><small>Lecciones</small><b>${dl}/${nl}</b></div><div><small>Prácticas dominadas</small><b>${db}/${DRILLS.length}</b></div><div><small>Transiciones (sesión actual)</small><b>${SES.base?C.trans.length-SES.base.transN:0}</b></div><div><small>Criterio</small><b>${QZ.ok}/${QZ.n}</b></div></div>
  <div class="card"><h4>📋 Sesión de práctica</h4><p class="mut" style="font-size:13px">La sesión empieza sola al dar PLAY. Al terminarla recibes el informe técnico y musical.</p><div class="brow">${SES.active?'<button class="btn acc" id="prEnd">■ Terminar y ver informe</button>':'<button class="btn acc" id="prStart">▶ Iniciar sesión</button>'}${SES.last?'<button class="btn" id="prLast">Ver último informe</button>':''}</div></div>
  ${histCard()}
  <div class="card"><h4>Últimas recompensas</h4><div class="slog">${XPd.log.length?XPd.log.slice(0,12).map(x=>`<div><span>${esc(x[2])}</span><span class="mono">+${x[1]}</span></div>`).join(''):'<p class="mut">Todavía no ganas XP.</p>'}</div></div>
  <div class="brow"><button class="btn" id="prReset">Reiniciar progreso Pulse</button></div>`;
  if($('#prEnd'))$('#prEnd').onclick=()=>{closeHub();endSession();};
  if($('#prStart'))$('#prStart').onclick=()=>{startSession();renderTab();};
  if($('#prLast'))$('#prLast').onclick=()=>{closeHub();openReport(SES.last);};
  b.querySelectorAll('[data-rep]').forEach(x=>x.onclick=()=>{const r=reports()[+x.dataset.rep];if(r){closeHub();openReport(r);}});
  b.querySelectorAll('[data-repdel]').forEach(x=>x.onclick=()=>{if(x.dataset.c!=='1'){x.dataset.c='1';x.textContent='¿Borrar?';setTimeout(()=>{x.dataset.c='';x.textContent='✕';},3000);return;}const L=LS.get('dj_pulse_reports',[]);L.splice(+x.dataset.repdel,1);LS.set('dj_pulse_reports',L);SES.last=reports()[0]||null;renderTab();});
  $('#prReset').onclick=e=>{const x=e.target;if(x.dataset.c!=='1'){x.dataset.c='1';x.textContent='Toca de nuevo para confirmar';setTimeout(()=>{x.dataset.c='';x.textContent='Reiniciar progreso Pulse';},3000);return;}
   XPd={xp:0,log:[]};STATS={err:{}};BEST={};QZ={ok:0,n:0};['dj_pulse_xp','dj_pulse_stats','dj_pulse_best','dj_pulse_quiz'].forEach(k=>LS.set(k,k==='dj_pulse_xp'?XPd:k==='dj_pulse_stats'?STATS:k==='dj_pulse_quiz'?QZ:{}));renderTab();};
 }
}
function camHTML(dist){const mx=Math.max(1,...Object.values(dist));let h='<div class="camw">';for(let n=1;n<=12;n++){const a=dist[n+'A']||0,b2=dist[n+'B']||0;h+=`<div title="${n}A: ${a} · ${n}B: ${b2}"><span class="b" style="height:${b2/mx*48}%"></span><span class="a" style="height:${a/mx*48}%"></span></div>`;}
 h+='</div><div class="caml">'+Array.from({length:12},(_,i)=>`<span>${i+1}</span>`).join('')+'</div><p class="mut" style="font-size:11.5px">Azul = menores (A) · naranja = mayores (B)</p>';return h;}
function pistaMeters(){
 const m=$('#crM');if(!m)return;const f=(k,v,mx,txt)=>`<div><small>${k}</small><b>${txt}</b><i><b style="width:${clamp(v/mx,0,1)*100}%"></b></i></div>`;
 m.innerHTML=f('Energía de la pista',CROWD.E,10,CROWD.E.toFixed(1))+f('Participación',CROWD.P,100,Math.round(CROWD.P)+'%')+f('Flow',CROWD.flow,100,Math.round(CROWD.flow))+f('Confianza del DJ',CROWD.conf,100,Math.round(CROWD.conf))+
  `<div><small>Hora simulada</small><b>${hourStr(CROWD.hour)}</b></div><div><small>La pista pide</small><b>E${CROWD.desire.toFixed(1)}</b></div><div><small>Público</small><b>${CROWD.size}</b></div><div><small>Edad promedio</small><b>${CROWD.age}</b></div>`;
 const lg=$('#crLog');if(lg)lg.innerHTML=SETLOG.length?SETLOG.slice(-8).reverse().map(x=>`<div><span>${esc(x.title)}</span><span class="mono">${Math.round(x.bpm)} BPM · ${esc(x.cam||'?')} · E${x.energy||'?'} · ${esc(x.role||'')}</span></div>`).join(''):'<p class="mut">Aún no hay temas en tu set.</p>';
}
function renderQuiz(){
 const c=$('#qzC');if(!c)return;
 if(!Q){c.innerHTML='<p class="mut">Se necesitan al menos 4 pistas con datos en la biblioteca.</p>';return;}
 c.innerHTML=`<h4>🧭 ¿Qué tema pones ahora?</h4><p style="font-size:14px;line-height:1.5">${esc(Q.sc)}, ${hourStr(Q.h)}. La pista pide energía ${Q.desire}/10 y suena <b>“${esc(Q.cur.title)}”</b> (${Math.round(Q.cur.bpm)} BPM · ${esc(Q.cur.cam)} · E${Q.cur.energy}).</p>
 ${Q.opts.map(o=>`<button class="qopt ${Q.answered?(o.id===Q.best?'ok':o.id===Q.answered?'no':''):''}" data-q="${esc(o.id)}" ${Q.answered?'disabled':''}>${esc(o.title)} <span class="mut">· ${Math.round(o.bpm)} BPM · ${esc(o.cam)} · E${o.energy} · ${esc(o.genre||'')}</span>${Q.answered?`<small>${esc(Q.why(o))}</small>`:''}</button>`).join('')}
 ${Q.answered?`<p style="font-size:14px">${Q.answered===Q.best?'✅ Bien leído. <span class="xpf">+15 XP</span>':'❌ No era la mejor opción. Revisa las razones de cada tema.'}</p><button class="btn acc" id="qzN">Siguiente pregunta</button>`:''}`;
 $$('[data-q]',c).forEach(x=>x.onclick=()=>{Q.answered=x.dataset.q;QZ.n++;if(Q.answered===Q.best){QZ.ok++;xp(15,'Criterio musical');}LS.set('dj_pulse_quiz',QZ);renderTab();});
 if($('#qzN'))$('#qzN').onclick=()=>{newQuestion();renderTab();};
}
/* Sugeridos para el deck que se va a cargar: parten del OTRO deck (BPM, Camelot y energía).
   Misma fórmula que AUTO MIX (autoNext); solo lectura, no toca el audio. */
function suggestFor(target){
 const ref=target===A?B:A;
 if(!ref||!ref.loaded||!ref.pa||!ref.bpm)return null;
 const eb=ref.effBpm(),e0=ref.pa.energy||5,used=new Set([A,B].map(d=>d.meta&&(d.meta.libId||d.meta.id)).filter(Boolean));
 const out=[];
 for(const it of LIB()){
  if(!(it.demo||it.hasAudio)||!it.bpm||!it.cam||used.has(it.id))continue;
  let r=eb/it.bpm;if(r>1.4)r/=2;else if(r<0.71)r*=2;
  const dp=Math.abs(r-1)*100,cs=camScore(ref.pa.cam,it.cam);
  if(cs.s<60||dp>8)continue;
  const sc=cs.s*0.45+Math.max(0,100-dp*12)*0.4+(it.energy!=null?(it.energy>=e0-1&&it.energy<=e0+2?100:50):60)*0.15;
  out.push({it,sc,cs,dp});
 }
 out.sort((a,b)=>b.sc-a.sc);
 return{ref,list:out.slice(0,3)};
}
function suggestHTML(target){
 const s=suggestFor(target);if(!s)return'';
 const t=s.ref.meta&&s.ref.meta.title?s.ref.meta.title:'Deck '+s.ref.id;
 const head=`<div class="sugH"><b>✨ Sugeridos tras “${esc(t)}”</b><small>${s.ref.effBpm().toFixed(0)} BPM · ${esc(s.ref.pa.cam||'?')}</small></div>`;
 if(!s.list.length)return head+'<p class="mut" style="font-size:12px;margin:0 0 10px">Ningún tema de tu biblioteca encaja por tempo y tonalidad. Analiza más temas o busca abajo.</p>';
 return head+s.list.map(({it,cs,dp})=>`<button class="trk sug" data-li="${esc(it.id)}" style="--sw:${esc(it.col||'#888')}"><span class="sw"></span><span><b>${esc(it.title)}</b><small>${Math.round(it.bpm)} BPM${dp<0.5?' · mismo tempo':' · ±'+dp.toFixed(1)+'%'} · ${esc(it.cam)} · ${esc(cs.txt)}</small></span></button>`).join('')+'<div class="sugF"></div>';
}
(function(){const o=window.openLoader;if(typeof o==='function')window.openLoader=function(d){o(d);try{renderLoaderLib();}catch(e){}};})();
function renderLoaderLib(){
 if(typeof RB!=='undefined'&&RB.on){rbCompute();const c=$('#rbCount');if(c)c.textContent=RB.rows.length+' temas';const tr=$('#rbTree');if(tr&&!AQ.run&&!(document.activeElement&&document.activeElement.id==='rbQ')){rbRender();}else rbDrawRows();}
 const el=$('#demoList');if(!el)return;const L=LIB(),f=HUB.ldf||'Todas',cr=HUB.ldc||'',q=(HUB.ldq||'').toLowerCase(),cats=['Todas',...GENRES.filter(g=>L.some(i=>i.genre===g))];
 let list=f==='Todas'?L:L.filter(i=>i.genre===f);if(cr)list=list.filter(i=>i.crate===cr);if(q)list=list.filter(i=>((i.title||'')+' '+(i.artist||'')+' '+(i.crate||'')).toLowerCase().includes(q));
 const total=list.length;list=list.slice(0,120);
 el.innerHTML=suggestHTML(loadTarget)+`<input class="in" id="ldQ" placeholder="🔎 Buscar tema o artista" value="${esc(HUB.ldq||'')}" style="margin-bottom:8px">${crateSel('ldCr',cr)}<div class="chips">${cats.map(c=>`<button data-lc="${c}" class="${c===f?'on':''}">${c}</button>`).join('')}</div>`+
  (total>120?`<p class="mut" style="font-size:12px">Mostrando 120 de ${total}. Busca o elige una carpeta.</p>`:'')+
  (list.length?list.map(i=>`<button class="trk" data-li="${esc(i.id)}" style="--sw:${esc(i.col||'#888')}"><span class="sw"></span><span><b>${esc(i.title)}</b><small>${esc(i.artist&&!i.demo?i.artist+' · ':'')}${i.bpm?Math.round(i.bpm)+' BPM':'sin analizar'} · ${esc(i.cam||'?')} · E${i.energy||'?'}${i.hasAudio?'':' · sin audio'}</small></span></button>`).join(''):'<p class="mut">'+(!L.length?'Tu biblioteca está vacía. Abre un archivo de audio o carga una carpeta completa con los botones de abajo.'+(SET.hideDemos?' (Los temas demo están ocultos: puedes mostrarlos en ⚙ Ajustes).':''):'No hay temas con ese filtro.')+'</p>');
 $$('[data-lc]',el).forEach(b=>b.onclick=()=>{HUB.ldf=b.dataset.lc;renderLoaderLib();});
 if($('#ldCr'))$('#ldCr').onchange=e=>{HUB.ldc=e.target.value;renderLoaderLib();};
 {const qi=$('#ldQ');qi.oninput=()=>{HUB.ldq=qi.value;const pos=qi.selectionStart;renderLoaderLib();const n=$('#ldQ');n.focus();try{n.setSelectionRange(pos,pos);}catch(e2){}};}
 $$('[data-li]',el).forEach(b=>b.onclick=()=>{$('#mLoad').classList.remove('open');libLoad(loadTarget,LIB().find(i=>i.id===b.dataset.li));});
}

/* ---------- VISTA REKORDBOX: NAVEGADOR DE MÚSICA ---------- */
const RB={on:false,node:'all',sel:0,rows:[],sort:{k:null,dir:1},focus:'list',open:LS.get('dj_rb_open',{}),mx:LS.get('dj_rb_mx2','full'),q:''};
const RB_ROWH=28;
const CAMCOL={1:'#56e2b5',2:'#6de38a',3:'#a6e05c',4:'#e3d84f',5:'#f5b14c',6:'#f58a4f',7:'#f2646a',8:'#ec5fa0',9:'#c865d8',10:'#9a6ee8',11:'#6f8cf0',12:'#4fc0ec'};
const fmtDur=s=>s?Math.floor(s/60)+':'+String(Math.round(s%60)).padStart(2,'0'):'';
function rbApply(){
 RB.on=true;document.body.classList.add('rb');
 document.body.classList.toggle('mx-compact',RB.on&&RB.mx==='compact');document.body.classList.toggle('mx-hidden',RB.on&&RB.mx==='hidden');
 rbRender();setTimeout(rbSize,50);
 [A,B].forEach(d=>{try{d.resize();}catch(e){}});
}
function rbSize(){const el=$('#rbBrowser');if(!el||!RB.on)return;const top=el.getBoundingClientRect().top+scrollY;const mh=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--rbh'))||320;el.style.height=Math.max(mh,innerHeight-top-6)+'px';rbDrawRows();}
function rbFolders(){const cl=crateList();const root={c:{},n:0};
 for(const c of cl){const parts=c.lbl.split('/');let nd=root;let acc=c.k.slice(0,c.k.length-c.lbl.length);
  parts.forEach((p,i)=>{acc+=(i?'/':'')+p;nd.c[p]=nd.c[p]||{c:{},n:0,k:acc};nd=nd.c[p];nd.n+=c.n;});}
 return root;}
function rbNodeFilter(node){
 if(node==='all')return()=>true;if(node==='demos')return i=>i.demo;if(node==='mine')return i=>!i.demo;
 if(node.startsWith('g:')){const g=node.slice(2);return i=>i.genre===g;}
 if(node.startsWith('c:')){const k=node.slice(2);return i=>i.crate===k||(i.crate&&i.crate.startsWith(k+'/'));}
 if(node==='hist'){const t=new Set(SETLOG.map(x=>x.title));return i=>t.has(i.title);}
 if(node==='compat'){const ref=[A,B].find(d=>d.playing&&d.pa)||[A,B].find(d=>d.pa);if(!ref)return()=>false;return i=>i.cam&&camScore(ref.pa.cam,i.cam).s>=85&&i.bpm&&Math.abs(i.bpm-ref.effBpm())/ref.effBpm()<0.06;}
 return()=>true;}
function rbCompute(){
 if(SET.hideDemos&&RB.node==='demos')RB.node='all';
 let L=LIB().filter(rbNodeFilter(RB.node));const q=RB.q.toLowerCase();
 if(q)L=L.filter(i=>((i.title||'')+' '+(i.artist||'')+' '+(i.genre||'')+' '+(i.crate||'')).toLowerCase().includes(q));
 const k=RB.sort.k,dir=RB.sort.dir;
 if(k)L.sort((a,b)=>{let x=a[k],y=b[k];if(k==='cam'){x=x?parseInt(x)*2+(x.slice(-1)==='B'?1:0):99;y=y?parseInt(y)*2+(y.slice(-1)==='B'?1:0):99;}
  if(x==null||x==='')return 1;if(y==null||y==='')return -1;return (typeof x==='string'?x.localeCompare(y,'es'):x-y)*dir;});
 RB.rows=L;if(RB.sel>=L.length)RB.sel=Math.max(0,L.length-1);
}
function rbTreeHTML(){
 const L=LIB(),cnt=f=>L.filter(f).length,root=rbFolders(),gens=GENRES.filter(g=>L.some(i=>i.genre===g));
 const item=(node,label,n,depth=0,hasKids=false)=>`<div class="rbN ${RB.node===node?'on':''}${RB.focus==='tree'&&RB.node===node?' foc':''}" data-n="${esc(node)}" style="padding-left:${8+depth*14}px">${hasKids?`<span class="tw" data-t="${esc(node)}">${RB.open[node]?'▾':'▸'}</span>`:'<span class="tw"></span>'}${label}<small>${n}</small></div>`;
 let h=item('all','🎵 Colección',L.length)+(SET.hideDemos?'':item('demos','🎛 Demos DECKS',cnt(i=>i.demo)))+(USER.length?item('mine','💾 Mis temas',USER.length):'');
 const walk=(nd,depth)=>{for(const name of Object.keys(nd.c).sort((a,b)=>a.localeCompare(b,'es'))){const ch=nd.c[name],node='c:'+ch.k,kids=Object.keys(ch.c).length>0;h+=item(node,'📂 '+esc(name),ch.n,depth,kids);if(kids&&RB.open[node])walk(ch,depth+1);}};
 if(Object.keys(root.c).length){h+='<div class="rbS">CARPETAS</div>';walk(root,0);}
 h+='<div class="rbS">INTELIGENTE</div>'+item('compat','✨ Compatibles con lo que suena',cnt(rbNodeFilter('compat')))+item('hist','🕘 Historial de esta sesión',cnt(rbNodeFilter('hist')));
 if(gens.length){h+='<div class="rbS">GÉNEROS</div>';gens.forEach(g=>h+=item('g:'+g,'🏷 '+esc(g),cnt(i=>i.genre===g)));}
 return h;}
function rbRender(){
 const el=$('#rbBrowser');if(!el)return;rbCompute();
 el.innerHTML=`<aside class="rbTree" id="rbTree">${rbTreeHTML()}</aside>
 <div class="rbMain"><div class="rbBar"><input class="in" id="rbQ" placeholder="🔎 Buscar" value="${esc(RB.q)}"><span class="mut" id="rbCount">${RB.rows.length} temas</span>
  <label class="btn sm" id="rbDirL">📂 Agregar carpeta</label><button class="btn sm" id="rbAutoM">Auto</button><button class="btn sm" id="rbMx">Mixer: ${RB.mx==='full'?'completo':RB.mx==='compact'?'compacto':'oculto'}</button></div>
  <div class="rbHead"><span></span>${[['title','Título'],['artist','Artista'],['bpm','BPM'],['cam','Tono'],['energy','Energía'],['dur','Tiempo'],['genre','Género'],['crate','Carpeta']].map(c=>`<span data-s="${c[0]}" class="${RB.sort.k===c[0]?'on':''}">${c[1]}${RB.sort.k===c[0]?(RB.sort.dir>0?' ▲':' ▼'):''}</span>`).join('')}<span></span></div>
  <div class="rbList" id="rbList"><div class="rbSp" id="rbSp"></div></div></div>`;
 attachDirPicker($('#rbDirL'));
 $('#rbAutoM').onclick=()=>{AUTO.mode=AUTO.mode==='list'?'compat':'list';LS.set('dj_auto_mode',AUTO.mode);autoUI();};autoUI();
 $('#rbMx').onclick=()=>{RB.mx=RB.mx==='full'?'compact':RB.mx==='compact'?'hidden':'full';LS.set('dj_rb_mx2',RB.mx);rbApply();};
 {const qi=$('#rbQ');qi.oninput=()=>{RB.q=qi.value;RB.sel=0;rbCompute();$('#rbCount').textContent=RB.rows.length+' temas';$('#rbList').scrollTop=0;rbDrawRows();};}
 $$('.rbHead [data-s]').forEach(h=>h.onclick=()=>{const k=h.dataset.s;if(RB.sort.k===k)RB.sort.dir=-RB.sort.dir;else{RB.sort.k=k;RB.sort.dir=1;}rbRender();});
 $$('#rbTree .rbN').forEach(n=>n.onclick=e=>{if(e.target.classList.contains('tw')&&e.target.dataset.t){const t=e.target.dataset.t;RB.open[t]=!RB.open[t];LS.set('dj_rb_open',RB.open);rbRender();return;}RB.node=n.dataset.n;RB.sel=0;RB.focus='list';rbRender();});
 const list=$('#rbList');list.onscroll=rbDrawRows;
 list.addEventListener('dragover',e=>e.preventDefault());list.addEventListener('drop',async e=>{e.preventDefault();if(e.dataTransfer.files&&e.dataTransfer.files.length)importFiles(await filesFromDrop(e.dataTransfer));});
 rbSize();
}
function rbDrawRows(){
 const list=$('#rbList'),sp=$('#rbSp');if(!list||!sp)return;const n=RB.rows.length;sp.style.height=(n*RB_ROWH)+'px';
 const top=list.scrollTop,h=list.clientHeight,i0=Math.max(0,Math.floor(top/RB_ROWH)-5),i1=Math.min(n,Math.ceil((top+h)/RB_ROWH)+5);
 const ref=[A,B].find(d=>d.playing&&d.pa)||[A,B].find(d=>d.pa);let html='';
 for(let i=i0;i<i1;i++){const it=RB.rows[i],onA=A.meta&&(A.meta.libId===it.id||A.meta.id===it.id),onB=B.meta&&(B.meta.libId===it.id||B.meta.id===it.id);
  const cs=ref&&it.cam?camScore(ref.pa.cam,it.cam).s:0,cn=it.cam?parseInt(it.cam):0;
  html+=`<div class="rbR${i===RB.sel?' sel':''}${RB.focus==='list'&&i===RB.sel?' foc':''}" data-i="${i}" draggable="true" style="top:${i*RB_ROWH}px"><span class="ld2">${onA?'<b class="la">A</b>':''}${onB?'<b class="lb">B</b>':''}</span><span class="t">${esc(it.title)}</span><span>${esc(it.demo?'DECKS':(it.artist||''))}</span><span class="num">${it.bpm?it.bpm.toFixed(1):'—'}</span><span class="num"><b style="color:${cn?CAMCOL[cn]:'#777'}">${esc(it.cam||'—')}</b>${cs>=85?' ✓':''}</span><span class="en">${it.energy?`<i style="width:${it.energy*5}px"></i>`:''}<em>${it.energy||''}</em></span><span class="num">${fmtDur(it.dur)}</span><span>${esc(it.genre||'')}</span><span class="cr">${esc(it.crate?it.crate.split('/').slice(-1)[0]:'')}</span><span class="ab"><button data-l="A">A</button><button data-l="B">B</button></span></div>`;}
 [...list.querySelectorAll('.rbR')].forEach(r=>r.remove());list.insertAdjacentHTML('beforeend',html);
 list.querySelectorAll('.rbR').forEach(r=>{const i=+r.dataset.i;
  r.onclick=e=>{if(e.target.dataset.l){rbLoad(e.target.dataset.l==='A'?A:B,i);return;}RB.sel=i;RB.focus='list';preload(RB.rows[i]);rbDrawRows();};
  r.ondblclick=()=>rbLoad(!A.playing?A:!B.playing?B:A,i);
  r.ondragstart=e=>{e.dataTransfer.setData('text/decks-id',RB.rows[i].id);e.dataTransfer.effectAllowed='copy';};});
}
function rbLoad(d,i){if(!RB.rows.length)rbCompute();const it=RB.rows[i!=null?i:RB.sel];if(!it)return;if(d.playing&&audible(d)>0.1){toast(`Deck ${d.id} está sonando al aire: detenlo antes de cargar otro tema`,2200);return;}const p=libLoad(d,it);setTimeout(rbDrawRows,1500);return p;}
function rbBrowse(delta){
 if(!RB.on)return;
 if(RB.focus==='tree'){const ns=[...document.querySelectorAll('#rbTree .rbN')].map(n=>n.dataset.n);let k=ns.indexOf(RB.node);k=clamp(k+delta,0,ns.length-1);RB.node=ns[k];RB.sel=0;rbRender();return;}
 RB.sel=clamp(RB.sel+delta,0,Math.max(0,RB.rows.length-1));const list=$('#rbList');if(list){const y=RB.sel*RB_ROWH;if(y<list.scrollTop)list.scrollTop=y;else if(y+RB_ROWH>list.scrollTop+list.clientHeight)list.scrollTop=y+RB_ROWH-list.clientHeight;}preload(RB.rows[RB.sel]);rbDrawRows();}
function rbToggleFocus(){if(!RB.on)return;RB.focus=RB.focus==='list'?'tree':'list';rbRender();}
function rbMount(){
 const sec=document.createElement('section');sec.id='rbBrowser';$('#stage').after(sec);
 [A,B].forEach(d=>{d.el.addEventListener('dragover',e=>e.preventDefault());d.el.addEventListener('drop',e=>{const id=e.dataTransfer.getData('text/decks-id');if(id){e.preventDefault();const it=LIB().find(x=>x.id===id);if(it)libLoad(d,it);}});});
 addEventListener('resize',rbSize);
 document.addEventListener('keydown',e=>{if(!RB.on||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||$('.modal.open'))return;
  if(e.key==='ArrowDown'){e.preventDefault();rbBrowse(1);}else if(e.key==='ArrowUp'){e.preventDefault();rbBrowse(-1);}
  else if(e.key==='ArrowLeft'&&e.shiftKey){rbLoad(A);}else if(e.key==='ArrowRight'&&e.shiftKey){rbLoad(B);}});
 rbApply();
}
let rbT=0;function rbTick(){if(!RB.on)return;const t=T();if(t-rbT>2){rbT=t;if(RB.node==='compat'||RB.node==='hist'){rbCompute();const c=$('#rbCount');if(c)c.textContent=RB.rows.length+' temas';}rbDrawRows();}}

/* ---------- CONTROLADORAS (Web MIDI) · los mapas están en controladoras.js ---------- */
const MIDI={acc:null,ins:[],outs:[],status:'Sin conectar',log:[],msb:{},inv:LS.get('dj_midi_inv',false),led:{},map:LS.get('dj_midi_map',{}),smap:LS.get('dj_midi_smap',{}),learn:null,prof:'flx4',seen:{},name:'',force:LS.get('dj_midi_prof','auto'),pick:LS.get('dj_midi_pick',''),puertos:[]};
const PERFIL=()=>CONTROLADORAS.PERFILES[MIDI.prof]||CONTROLADORAS.PERFILES.flx4;
const MLEARN={sfader:'SMART FADER',smart:'SMART CFX (general, puedes asignar los dos botones)',type:'Cambiar preset / tipo de CFX',cfxA:'Perilla CFX · canal 1',cfxB:'Perilla CFX · canal 2'};
{let ch=false;Object.keys(MIDI.map).forEach(q=>{const a=MIDI.map[q];const n=/^smart[AB]$/.test(a)?'smart':/^type[AB]$/.test(a)?'type':a;if(n!==a){MIDI.map[q]=n;ch=true;}});if(ch)LS.set('dj_midi_map',MIDI.map);} // SMART CFX ahora es general
{let ch=false;Object.keys(MIDI.map).forEach(q=>{if(/^(smart|type|sfader)$/.test(MIDI.map[q])&&(/^b/.test(q)||/^9[01]:3f$/.test(q))){delete MIDI.map[q];ch=true;}});if(ch)LS.set('dj_midi_map',MIDI.map);} // SHIFT y el jog quedaban aprendidos como botón
const mKey=(st,d1)=>{const ty=st&0xF0,ch=st&0x0F;return (ty===0x80?(0x90|ch):st).toString(16)+':'+((ty===0xB0&&d1<0x40&&MIDI.prof!=='manual')?(d1&0x1F):d1).toString(16);};
/* cada perfil guarda sus propias asignaciones (y las aprendidas con SHIFT apretado) */
const MPROF=Object.fromEntries(Object.entries(CONTROLADORAS.PERFILES).map(([k,p])=>[k,k==='manual'?'Otra controladora (solo lo aprendido)':p.nombre]));
const mMapKey=p=>p==='flx4'?'dj_midi_map':'dj_midi_map_'+p;
const mSmapKey=p=>p==='flx4'?'dj_midi_smap':'dj_midi_smap_'+p;
function midiSetProf(p){if(p===MIDI.prof)return;MIDI.prof=p;MIDI.map=LS.get(mMapKey(p),{});MIDI.smap=LS.get(mSmapKey(p),{});MIDI.learn=null;MIDI.msb={};MIDI.seen={};}
const midiSave=()=>{LS.set(mMapKey(MIDI.prof),MIDI.map);LS.set(mSmapKey(MIDI.prof),MIDI.smap);};
const midiDetect=CONTROLADORAS.detectar;
if(MIDI.force!=='auto')midiSetProf(MIDI.force);
/* controles continuos (perillas, faders, jog) */
const M_CONT=(()=>{const L=[],add=(id,grp,t,type,set)=>L.push({id:'a:'+id,grp,t:'🎚 '+t,cont:true,type,set});const dk=id=>id==='A'?A:B;
 ['A','B'].forEach(id=>{const g='Deck '+id;
  add(id+'.jog',g,'Jog: parte de arriba (scratch)','rel',n=>jogTicks(dk(id),n,'scratch'));
  add(id+'.bend',g,'Jog: borde (frenar / empujar)','rel',n=>jogTicks(dk(id),n,'bend'));
  add(id+'.search',g,'Jog: búsqueda rápida','rel',n=>jogTicks(dk(id),n,'search'));
  add(id+'.pitch',g,'Fader TEMPO','bi',v=>dk(id).pitchF.set(MIDI.inv?-v:v));
  add(id+'.fader','Mezclador',`Canal ${id}: fader de volumen`,'uni',v=>CTL[id].fader&&CTL[id].fader.set(v));
  [['gain','TRIM'],['hi','HI'],['mid','MID'],['low','LOW'],['filter','CFX (filtro)']].forEach(([k,n])=>add(id+'.'+k,'Mezclador',`Canal ${id}: perilla ${n}`,'bi',v=>CTL[id][k]&&CTL[id][k].set(v)));});
 add('xf','Mezclador','Crossfader','bi',v=>XF&&XF.set(v));
 [['master','Volumen master'],['hpvol','Volumen de audífonos'],['hpmix','Mezcla de audífonos (CUE ↔ master)'],['fxlvl','Nivel del BEAT FX']].forEach(([k,n])=>add(k,'Efectos y volumen',n,'uni',v=>CTL[k]&&CTL[k].set(v)));
 add('browse','Navegador','Perilla para recorrer la lista','rel',n=>rbBrowse(n));
 return L;})();
const midiTouch=(d,on)=>{if(!d.loaded)return;if(on){d.touching=true;if(d.mode==='vinyl'){d.scratching=true;d.scrTarget=d.posEst();d.send({t:'scr',on:true,r:0});}ev('touch'+d.id);}else{d.touching=false;if(d.scratching){d.scratching=false;d.send({t:'scr',on:false});}}};
const M_PADMODES=['hot','loop','jump','padfx','samp'];
function midiCyclePads(){const m=M_PADMODES[(M_PADMODES.indexOf(A.padMode)+1)%M_PADMODES.length];[A,B].forEach(d=>midiPadMode(d,m));toast('Pads: '+({hot:'HOT CUE',loop:'BEAT LOOP',jump:'BEAT JUMP',padfx:'PAD FX',samp:'SAMPLER'})[m],1400);}
/* pad físico genérico: hace lo que diga el modo de pads que se ve en pantalla */
function midiPad(d,i,press){
 if(d.padMode==='padfx'){if(press)d.pfxDown(i);else d.pfxUp(i);return;}
 if(!press)return;
 if(d.padMode==='samp'){if(typeof playSample==='function')playSample(i,d);return;}
 if(d.padMode==='hot')d.hotPress(i);else d.padPress(i);d.ui();}
const M_EXTRA=[
 ...['A','B'].flatMap(id=>[
  {id:'x:'+id+'.touch',grp:'Deck '+id,t:'Tocar el jog (agarrar el disco)',down:()=>midiTouch(id==='A'?A:B,true),up:()=>midiTouch(id==='A'?A:B,false)},
  {id:'x:'+id+'.load',grp:'Navegador',t:'Cargar el tema marcado en el deck '+id,down:()=>rbLoad(id==='A'?A:B)},
  ...[0,1,2,3,4,5,6,7].map(i=>({id:'x:'+id+'.pad'+i,grp:'Deck '+id,t:`Pad ${i+1} (según el modo de pads)`,down:()=>midiPad(id==='A'?A:B,i,true),up:()=>midiPad(id==='A'?A:B,i,false)}))]),
 {id:'x:focus',grp:'Navegador',t:'Cambiar de lista / panel',down:()=>rbToggleFocus()},
 {id:'x:padmode',grp:'Mezclador',t:'Cambiar modo de pads (rota entre los cinco)',down:()=>midiCyclePads()},
 {id:'x:shift',grp:'Deck A',t:'SHIFT (mantener) — para las segundas funciones',down:()=>{setShift(A,true);setShift(B,true);},up:()=>{setShift(A,false);setShift(B,false);}},
 {id:'x:hpMaster',grp:'Efectos y volumen',t:'Audífonos: escuchar master ↔ pre-escucha',down:()=>{if(CTL.hpmix)CTL.hpmix.set(HP.mix>0.5?0:1);toast(HP.mix>0.5?'🎧 Audífonos: master':'🎧 Audífonos: pre-escucha',1300);}},
 ...Object.keys(MLEARN).filter(k=>!/^cfx/.test(k)).map(k=>({id:k,grp:'Efectos y volumen',t:MLEARN[k]}))
];
function midiActions(){const K=(window.KEYS?KEYS.ACTS:[]).map(a=>({id:'k:'+a.id,grp:a.grp,t:a.t}));return [...M_CONT,...M_EXTRA,...K,{id:'cfxA',grp:'Mezclador',t:MLEARN.cfxA,cont:true},{id:'cfxB',grp:'Mezclador',t:MLEARN.cfxB,cont:true}];}
const midiName=id=>{const a=midiActions().find(x=>x.id===id);return a?a.t:id;};
/* relativo: Pioneer manda 64±n; otras controladoras mandan 1…/127… */
const midiRel=v=>(v>32&&v<96)?v-64:(v<64?v:v-128);
/* ejecuta una asignación aprendida o de perfil */
function midiRun(act,type,d1,val){
 const press=type!==0x80&&val>0;
 if(act.startsWith('a:')){const c=M_CONT.find(x=>x.id===act);if(!c||type!==0xB0)return;
  if(c.type==='rel'){c.set(midiRel(val));return;}
  let v=val/127;
  if(MIDI.prof!=='manual'&&d1<0x40){const base=d1&0x1F,key=act+':'+base;if(d1<0x20)MIDI.msb[key]=val;else v=hiRes(key,MIDI.msb[key]!=null?MIDI.msb[key]:0,val);}
  if(c.type==='bi'){v=clamp(v*2-1,-1,1);if(Math.abs(v)<0.025)v=0;}c.set(v);return;}
 if(act==='sfader'){if(press&&window.SMART)SMART.fader.toggle();return;}
 if(act==='smart'){if(press&&window.SMART){if(SHIFT.A||SHIFT.B)midiNextType();else SMART.toggleCfx();}return;}
 if(act==='type'){if(press&&window.SMART)midiNextType();return;}
 if(/^cfx[AB]$/.test(act)){if(type===0xB0&&d1<0x20){const cv=clamp(val/127*2-1,-1,1),cen=Math.abs(cv)<0.025?0:cv;const c=CTL[act.slice(-1)];c&&c.filter&&c.filter.set(cen);}return;}
 const a=act.startsWith('k:')?(window.KEYS&&KEYS.ACT[act.slice(2)]):M_EXTRA.find(x=>x.id===act);
 if(!a||!a.down)return;if(press)a.down();else if(a.up)a.up();}
const mUnmap=(a,m=MIDI.map)=>{Object.keys(m).forEach(q=>{if(m[q]===a)delete m[q];});};
async function midiInit(manual){
 if(!navigator.requestMIDIAccess){MIDI.status='Safari (y los navegadores de iPhone/iPad) no permiten conectar controladoras MIDI. Abre esta misma página en Chrome o Edge en el computador. Mientras tanto puedes tocar con el teclado: botón ⌨.';midiUI();if(manual)toast(MIDI.status,5000);return;}
 try{MIDI.acc=await navigator.requestMIDIAccess({sysex:false});}
 catch(e){MIDI.status=window.self!==window.top?'Aquí no se puede usar la controladora (la página está dentro de claude.ai). Usa el instalador para Windows, el sitio o el archivo HTML.':'No diste permiso para usar dispositivos MIDI.';midiUI();if(manual)toast(MIDI.status,3500);return;}
 MIDI.acc.onstatechange=midiBind;midiBind();
}
function midiBind(){
 if(!MIDI.acc)return;const real=p=>!/midi through/i.test(p.name||'');const all=[...MIDI.acc.inputs.values()].filter(real),outs=[...MIDI.acc.outputs.values()].filter(real);
 /* con varias controladoras conectadas se usa una sola: la que elegiste o, si no, FLX4 antes que DDJ-200 */
 const orden=['flx4','ddj200','manual'];
 MIDI.puertos=[...new Set(all.map(p=>p.name||'Controladora MIDI'))].sort((a,b)=>orden.indexOf(midiDetect(a))-orden.indexOf(midiDetect(b)));
 const name=MIDI.puertos.includes(MIDI.pick)?MIDI.pick:(MIDI.puertos[0]||''),tipo=midiDetect(name);
 const same=p=>(p.name||'Controladora MIDI')===name||(tipo!=='manual'&&midiDetect(p.name||'')===tipo);
 MIDI.ins.forEach(i=>{i.onmidimessage=null;});MIDI.ins=all.filter(same);MIDI.outs=outs.filter(same);
 MIDI.ins.forEach(i=>{i.onmidimessage=onMidi;});
 const first=MIDI.ins[0];
 if(first)midiSetProf(MIDI.force!=='auto'?MIDI.force:tipo);
 MIDI.name=!first?'':tipo!=='manual'?CONTROLADORAS.PERFILES[tipo].nombre:(LS.get('dj_midi_nombre','')||name);
 MIDI.status=first?MIDI.name+' conectada':'No encuentro la controladora: conéctala por USB.';
 if(first&&MIDI.hello!==MIDI.name){MIDI.hello=MIDI.name;toast('🎛 '+MIDI.name+' conectada'+(MIDI.prof==='manual'?': asigna sus botones en el panel de la controladora':': el mezclador físico controla DECKS'),3200);}
 if(!first)MIDI.hello='';
 MIDI.led={};midiUI();
 try{if(LES!=null)renderLesson();}catch(e){}
}
/* App de escritorio: conectar la FLX4 sola al abrir y reintentar (p. ej. si se enchufa después) */
let midiBusy=false;
async function midiAuto(){
 if(midiBusy||!navigator.requestMIDIAccess)return;
 if(MIDI.acc){if(!/conectada/.test(MIDI.status)||MIDI.ins.some(i=>i.state==='disconnected'))midiBind();return;}
 midiBusy=true;try{await midiInit(false);}finally{midiBusy=false;}
}
if(window.DECKSNATIVE){setTimeout(midiAuto,300);setInterval(midiAuto,3000);}
function midiUI(){const c=$('#pbM');if(c){c.textContent='🎛 '+(/conectada/.test(MIDI.status)?(MIDI.prof==='flx4'?'FLX4':MIDI.prof==='ddj200'?'DDJ-200':'MIDI')+' ✓':MIDI.acc?'MIDI —':'Conectar controladora');c.classList.toggle('c-ex',/conectada/.test(MIDI.status));}const st=$('#mdSt');if(st)st.textContent=MIDI.status;}
/* aviso en las instrucciones cuando la controladora conectada no tiene ese control */
const SIN_RE={l4:/4 BEAT|\bloop\b/i,trim:/TRIM/,tap:/\bTAP\b/,load:/\bLOAD\b|\bCarga\b/,beatfx:/BEAT FX/,browse:/BROWSE/,padmodes:/SHIFT \+ BEAT JUMP|modo (HOT CUE|BEAT|SAMPLER|PAD)/};
function notaControl(txt){const p=PERFIL();if(!MIDI.name||!p.sin.length)return'';return p.sin.some(k=>SIN_RE[k]&&SIN_RE[k].test(txt))?` (Tu ${p.nombre} no tiene ese control: usa la pantalla.)`:'';}
window.notaControl=notaControl; // la usa la tarjeta de lección de index.html
function midiSend(a,b,c){if(MIDI.prof==='manual'||(window.ASSIST&&ASSIST.on))return;for(const o of MIDI.outs){try{o.send([a,b,c]);}catch(e){}}}
function midiLed(key,a,b,on){const v=on?0x7F:0;if(MIDI.led[key]===v)return;MIDI.led[key]=v;midiSend(a,b,v);}
let mdT=0;function midiTick(){if(!MIDI.outs.length)return;const t=T();if(t-mdT<0.12)return;mdT=t;
 const L=PERFIL().luces;
 [A,B].forEach((d,ch)=>{const st=0x90+ch,luz=(k,notas,on)=>(notas||[]).forEach(n=>midiLed(k+ch+':'+n,st,n,on));
  luz('p',L.play,d.playing&&!d.cuePrev);luz('c',L.cue,d.loaded&&(!d.playing||d.cuePrev));
  luz('l',L.loop,!!d.loop);luz('i',L.loopIn,!!d.loop);luz('o',L.loopOut,!!d.loop);luz('k',L.pfl,!!d.pfl);
  if(L.vu){const vv=Math.round(clamp(d.vu||0,0,1)*127);if(MIDI.led['v'+ch]!==vv){MIDI.led['v'+ch]=vv;midiSend(0xB0+ch,L.vu,vv);}} // nivel del canal en la FLX4
  if(!L.pads)return;
  const n=0x97+ch*2,hot=i=>!!(d.hot&&d.hot[i]!=null);
  for(let i=0;i<8;i++){midiLed('h'+ch+i,n,i,hot(i));
   if(L.pads!=='modos')continue;
   /* cada modo tiene sus propias notas: se mandan todos, y la controladora muestra el suyo. n+1 = capa SHIFT */
   const loop=!!(d.loop&&!d.loop.roll&&d.loop.n===LOOPSZ[i]),pad=(k,nn,nota,on)=>midiLed(k+ch+i,nn,nota+i,on);
   pad('H',n+1,0x00,hot(i));
   pad('f',n,0x10,d.loaded);pad('F',n+1,0x10,d.loaded);
   pad('j',n,0x20,d.loaded);pad('J',n+1,0x20,d.loaded&&i>=6);
   pad('s',n,0x30,true);pad('S',n+1,0x30,true);
   pad('b',n,0x60,loop);pad('B',n+1,0x60,loop);
  }
 });}
const v7=v=>v/127,c7=v=>clamp((v-64)/63,-1,1);
function hiRes(key,msb,lsb){return lsb==null?msb/127:((msb<<7)|lsb)/16383;}
function midiTap(){const t=$('#tap');if(t)t.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));}
function midiTapAuto(){if(typeof TAPBPM!=='undefined')TAPBPM=0;const v=$('#tapv');if(v)v.textContent='AUTO';toast('BPM AUTO: los efectos siguen el BPM del tema.',1600);}
function setShift(d,v){SHIFT[d.id]=v;const sh=$('.shift',d.el);if(sh)sh.classList.toggle('on',v);d.el.classList.toggle('shifted',v);}
function jogTicks(d,t,mode){
 if(!d.loaded)return;const sr=d.sr,dS=t/720*SEC_PER_REV*sr;
 if(d.adj&&d.loop&&!d.loop.roll){const L=d.loop,m=dS*0.25,min=sr*0.02;if(d.adj==='s')L.s=clamp(L.s+m,0,L.e-min);else L.e=clamp(L.e+m,L.s+min,d.len-2);L.n=0;d.send({t:'loop',s:L.s,e:L.e});return;}
 if(mode==='scratch'&&d.scratching&&!d._scrubOwn){d.scrTarget+=dS;return;}
 if(mode==='search'){d.scrub(dS*16);return;}   // SHIFT + jog: búsqueda rápida, se oye con el cambio de tono
 if(!d.playing){d.scrub(dS);return;}            // en pausa: girar el plato se oye (scrub)
 d.bend=clamp(t*0.03,-0.5,0.5);d.send({t:'bend',v:d.bend});ev((t>0?'nudgeP':'nudgeM')+d.id);
 clearTimeout(d._mb);d._mb=setTimeout(()=>{d.bend=0;d.send({t:'bend',v:0});},120);}
/* ---------- funciones SHIFT de la FLX4 (diagrama oficial de rekordbox) ---------- */
function toStart(d){if(!d.loaded)return;d.playing=false;d.send({t:'play',v:false,hard:true});d.seek(0);ev('toStart');toast('Inicio del tema',900);d.ui();}
window.toStart=toStart; // la usa el botón CUE de la pantalla
/* SHIFT + 4 BEAT: marca el loop como “activo”: al llegar la reproducción a él, se repite solo */
function activeLoop(d){if(!d.loaded)return;const l=MEMCUE.list(d);let m;
 if(d.loop&&!d.loop.roll){m=l.find(x=>x.e&&Math.abs(x.p-d.loop.s)<d.sr*0.1);if(!m){m={p:d.loop.s,e:d.loop.e,n:d.loop.n};l.push(m);l.sort((a,b)=>a.p-b.p);}}
 else{const p=d.posEst(),ls=l.filter(x=>x.e);m=ls.find(x=>p<x.e)||ls[ls.length-1];if(!m)return reloop(d);}
 m.act=!m.act;MEMCUE.save(d,l);toast(`Deck ${d.id}: Active Loop ${m.act?'activado':'desactivado'}`,1400);}
/* SHIFT + fader o crossfader: al abrir el canal parte el tema; al cerrarlo vuelve al cue */
function faderStart(d,antes,ahora){if(!(SHIFT.A||SHIFT.B)||!d.loaded||antes===ahora)return;
 if(ahora&&!d.playing)d.togglePlay();
 else if(!ahora&&d.playing){d.playing=false;d.send({t:'play',v:false,hard:true});d.seek(d.cue);d.ui();}}
const trackKey=d=>d.meta&&(d.meta.libId||d.meta.id||d.meta.title);
const MEMCUE=window.MEMCUE={list:d=>(LS.get('dj_memcues',{})[trackKey(d)]||[]),
 save:(d,l)=>{const all=LS.get('dj_memcues',{});if(l.length)all[trackKey(d)]=l;else delete all[trackKey(d)];LS.set('dj_memcues',all);}};
function memSave(d){if(!d.loaded)return;const L=d.loop&&!d.loop.roll?d.loop:null,p=L?L.s:d.quantize(d.posEst());
 const l=MEMCUE.list(d).filter(m=>Math.abs(m.p-p)>d.sr*0.1);l.push(L?{p,e:L.e,n:L.n}:{p});l.sort((a,b)=>a.p-b.p);MEMCUE.save(d,l);toast(`Deck ${d.id}: ${L?'loop':'cue'} guardado en memoria (${l.length})`,1300);}
function memDelete(d){if(!d.loaded)return;const l=MEMCUE.list(d),p=d.posEst(),tol=Math.max(d.sr,d.bpm?d.beatLen()*2:0);
 let k=-1;l.forEach((m,i)=>{if(Math.abs(m.p-p)<tol&&(k<0||Math.abs(m.p-p)<Math.abs(l[k].p-p)))k=i;});
 if(k<0)return toast('No hay cue de memoria aquí: llega con ◀ ▶ CALL y luego SHIFT + ◀',1800);l.splice(k,1);MEMCUE.save(d,l);toast(`Deck ${d.id}: cue de memoria borrado`,1100);}
function loopAdjust(d,side){d.adj=d.adj===side?null:side;toast(d.adj?`Ajusta el ${side==='s'?'IN':'OUT'} del loop con el jog (pulsa otra vez para terminar)`:'Loop ajustado',1600);}
function reloop(d){if(!d.loaded)return;
 if(d.loop){if(!d.loop.roll)d.lastLoop={s:d.loop.s,e:d.loop.e,n:d.loop.n,key:trackKey(d)};d.loop4();return;}
 const L=d.lastLoop;if(!L||L.key!==trackKey(d))return toast('Todavía no hay un loop para repetir',1100);
 d.loop={n:L.n,s:L.s,e:L.e};d.send({t:'loop',s:L.s,e:L.e});d.seek(L.s);ev('loopManual');d.ui();toast(`Deck ${d.id}: reloop`,900);}
setInterval(()=>{try{[A,B].forEach(d=>{
 const prev=d._pp,pos=d.loaded?d.posEst():null,key=d.loaded?trackKey(d):null;
 if(d.playing&&!d.loop&&prev!=null&&key===d._pk&&pos-prev<d.sr*0.8){const m=MEMCUE.list(d).find(x=>x.act&&x.e&&prev<x.p&&pos>=x.p&&pos<x.e);
  if(m){d.loop={n:m.n,s:m.p,e:m.e};d.send({t:'loop',s:m.p,e:m.e});d.ui();}}
 d._pp=pos;d._pk=key;
 if(d.loop&&!d.loop.roll)d.lastLoop={s:d.loop.s,e:d.loop.e,n:d.loop.n,key:trackKey(d)};else if(!d.loop)d.adj=null;});}catch(e){}},200);
/* LOAD: una pulsación carga; dos seguidas duplican el otro deck (instant doubles) */
const LOADT={};
function midiLoad(d){const now=T(),l=LOADT[d.id];
 if(l&&now-l.t<0.5){LOADT[d.id]=null;l.p.then(()=>instantDouble(d));return;}
 LOADT[d.id]={t:now,p:Promise.resolve(rbLoad(d)).catch(()=>{})};}
async function instantDouble(d){const o=d.other;if(!o.loaded)return toast('Para duplicar, el otro deck necesita un tema',1500);
 if(d.playing&&audible(d)>0.1)return toast(`Deck ${d.id} está sonando al aire: no lo duplico encima`,1800);
 if(d.playing)d.togglePlay();
 await d.loadBuffer(o.buf,{...o.meta,bpm:o.bpm,firstBeat:o.firstBeat});
 d.cue=o.cue;d.hot=o.hot.slice();d.range=o.range;d.setPct((o.tempo()-1)*100);
 d.seek(o.posEst());if(o.playing){d.togglePlay();d.seek(o.posEst());}d.ui();toast(`Instant double en ${d.id}`,1300);}
function waveZoom(n){setWin(WIN*Math.pow(1.12,n));}
function rbRelated(){if(RB.node==='compat'){RB.node=RB.prev||'all';}else{RB.prev=RB.node;RB.node='compat';}RB.sel=0;RB.focus='list';rbRender();toast(RB.node==='compat'?'Temas relacionados con lo que suena':'Volviste a tu lista',1200);}
function rbFull(){document.body.classList.toggle('rb-full');rbSize();if(window.SIZE)SIZE.fit();setTimeout(rbSize,120);}
function rbFolder(){if(!RB.on)return;if(RB.focus!=='tree')return rbToggleFocus();RB.open[RB.node]=!RB.open[RB.node];LS.set('dj_rb_open',RB.open);rbRender();}
function midiNextType(){if(SMART.cfxOn)SMART.nextPreset();else{A.cfxCycle();B.cfxCycle();}}
function midiPadMode(d,m){d.padMode=m;ev('padMode'+m);d.ui();}
/* ---------- qué hace cada función que nombra un perfil ---------- */
const knob=v=>{const c=clamp(v*2-1,-1,1);return Math.abs(c)<0.025?0:c;};
const rel64=v=>v<64?v:v-128;
const alPulsar=f=>(d,m)=>{if(m.press)f(d,m);};
const DECK_ACT={
 shift:(d,m)=>setShift(d,m.press),
 play:alPulsar(d=>{if(!SHIFT[d.id])d.togglePlay();}),
 cue:(d,m)=>{if(m.press)d.cueDown();else d.cueUp();},
 toStart:alPulsar(d=>toStart(d)),
 sync:alPulsar(d=>d.sync()),
 range:alPulsar(d=>{const r=$('.rng',d.el);if(r)r.click();}),
 loopIn:alPulsar(d=>{if(d.loop&&!d.loop.roll)loopAdjust(d,'s');else d.loopIn();}),
 loopOut:alPulsar(d=>{if(d.loop&&!d.loop.roll)loopAdjust(d,'e');else d.loopOut();}),
 loop4:alPulsar(d=>d.loop4()),
 activeLoop:alPulsar(d=>activeLoop(d)),
 callPrev:alPulsar(d=>d.cueLoopCall(-1)),
 callNext:alPulsar(d=>d.cueLoopCall(1)),
 callDel:alPulsar(d=>memDelete(d)),
 callSave:alPulsar(d=>memSave(d)),
 tap:alPulsar(()=>{midiTap();toast('TAP BPM',600);}),
 pfl:alPulsar(d=>{const p=$(`.ch[data-id=${d.id}] .pfl`);if(p)p.click();}),
 touch:(d,m)=>midiTouch(d,m.press),
 nada:()=>{},
 pmNA:alPulsar(()=>toast('KEYBOARD, PAD FX 2 y KEY SHIFT no están disponibles en DECKS',1500)),
 jogScratch:(d,m)=>jogTicks(d,m.val-64,'scratch'),
 jogBend:(d,m)=>jogTicks(d,m.val-64,'bend'),
 jogSearch:(d,m)=>jogTicks(d,m.val-64,'search'),
 tempo:(d,m)=>{let pv=m.v*2-1;if(MIDI.inv)pv=-pv;d.pitchF.set(clamp(pv,-1,1));},
 fader:(d,m)=>{const C=CTL[d.id],antes=MX[d.id].fader>0.02;if(C.fader){C.fader.set(m.v);faderStart(d,antes,m.v>0.02);}},
 gain:(d,m)=>{const c=CTL[d.id].gain;c&&c.set(knob(m.v));},
 hi:(d,m)=>{const c=CTL[d.id].hi;c&&c.set(knob(m.v));},
 mid:(d,m)=>{const c=CTL[d.id].mid;c&&c.set(knob(m.v));},
 low:(d,m)=>{const c=CTL[d.id].low;c&&c.set(knob(m.v));},
 filter:(d,m)=>{const c=CTL[d.id].filter;c&&c.set(knob(m.v));},
};
const GLOBAL_ACT={
 loadA:alPulsar(()=>midiLoad(A)),loadB:alPulsar(()=>midiLoad(B)),
 related:alPulsar(()=>rbRelated()),libView:alPulsar(()=>rbFull()),
 browsePress:alPulsar(()=>rbToggleFocus()),openFolder:alPulsar(()=>rbFolder()),
 browse:(d,m)=>rbBrowse(rel64(m.val)),zoom:(d,m)=>waveZoom(rel64(m.val)),
 xf:(d,m)=>{if(!XF)return;const x=clamp(m.v*2-1,-1,1),a=MX.xf<0.98,b=MX.xf>-0.98;XF.set(x);faderStart(A,a,x<0.98);faderStart(B,b,x>-0.98);},
 filterA:(d,m)=>{CTL.A.filter&&CTL.A.filter.set(knob(m.v));},filterB:(d,m)=>{CTL.B.filter&&CTL.B.filter.set(knob(m.v));},
 hpmix:(d,m)=>{CTL.hpmix&&CTL.hpmix.set(m.v);},fxLevel:(d,m)=>{CTL.fxlvl&&CTL.fxlvl.set(m.v);},
 hpMaster:alPulsar(()=>M_EXTRA.find(x=>x.id==='x:hpMaster').down()),padCycle:alPulsar(()=>midiCyclePads()),
 fxAsgA:(d,m)=>{FX.asg.A=m.press;applyFx();},fxAsgB:(d,m)=>{FX.asg.B=m.press;applyFx();},
 fxSelNext:alPulsar(()=>{FX.sel=(FX.sel+1)%FXN.length;applyFx();}),
 fxSelPrev:alPulsar(()=>{FX.sel=(FX.sel+FXN.length-1)%FXN.length;applyFx();}),
 fxDivDown:alPulsar(()=>{FX.div=Math.max(0,FX.div-1);applyFx();}),
 fxDivUp:alPulsar(()=>{FX.div=Math.min(FXDIV.length-1,FX.div+1);applyFx();}),
 fxToggle:alPulsar(()=>{FX.on=!FX.on;applyFx();if(FX.on)ev('fxOn');}),
 fxOff:alPulsar(()=>{FX.on=false;applyFx();}),
 fxAuto:alPulsar(()=>midiTapAuto()),fxTap:alPulsar(()=>midiTap()),
};
/* pads: la nota de la FLX4 dice el modo; con SHIFT llega por otro canal */
function deckPad(d,conShift,modo,i,press){
 const el=$$('.pad',d.el)[i],flash=hold=>{if(!el)return;el.classList.add('hit');if(!hold)setTimeout(()=>el.classList.toggle('hit',false),160);};
 if(modo==='padfx'){if(press){d.padMode='padfx';d.ui();flash(true);d.pfxDown(i);}else{if(el)el.classList.toggle('hit',false);d.pfxUp(i);}return;}
 if(!press)return;flash(false);
 if(modo==='hot'){d.padMode='hot';if(conShift){if(d.hot[i]!=null){d.hot[i]=null;ev('hotDel');d.ui();}}else d.hotPress(i);d.ui();return;}
 if(modo==='jump'){d.padMode='jump';if(conShift){if(i===6||i===7){d.jumpMul=clamp((d.jumpMul||1)*(i===7?2:0.5),0.125,8);toast(`Deck ${d.id} · BEAT JUMP ×${d.jumpMul}`,900);}}else d.padPress(i);d.ui();return;}
 if(modo==='loop'){d.padMode='loop';d.padPress(i);d.ui();return;}
 if(modo==='samp'){d.padMode='samp';d.ui();if(conShift)stopSample(i);else if(typeof playSample==='function')playSample(i,d);return;}
 toast('KEYBOARD y KEY SHIFT no están disponibles en DECKS',1500);
}
function perfilRun(a,m){
 const p=a.split('.');
 if(p[0]!=='A'&&p[0]!=='B'){const f=GLOBAL_ACT[a];if(f)f(null,m);return;}
 const d=p[0]==='B'?B:A;
 if(p[1]==='pad'||p[1]==='padS')deckPad(d,p[1]==='padS',p[2],+p[3],m.press);
 else if(p[1]==='padGen')midiPad(d,+p[2],m.press);
 else if(p[1]==='pm'){if(m.press)midiPadMode(d,p[2]);}
 else if(DECK_ACT[p[1]])DECK_ACT[p[1]](d,m);
}
/* busca qué hace un mensaje: primero lo que aprendiste, después el perfil. Devuelve {propia|perfil} */
function midiBuscar(st,d1){
 const sh=SHIFT.A||SHIFT.B,type=st&0xF0,raw=(type===0x80?(0x90|(st&0x0F)):st).toString(16)+':'+d1.toString(16),k=mKey(st,d1);
 const propia=(sh&&MIDI.smap[k])||MIDI.map[k];if(propia)return{propia};
 const P=PERFIL();
 let perfil=(sh&&P.capaShift[raw])||(type===0xB0?P.cc[raw]:P.notas[raw]);
 if(!perfil&&type===0xB0&&d1>=0x20&&d1<0x40)perfil=P.cc[st.toString(16)+':'+(d1-0x20).toString(16)]; // parte fina de una perilla o fader
 return{perfil};
}
const midiTexto=r=>r.propia?midiName(r.propia).replace('🎚 ','')+' (aprendida)':r.perfil?CONTROLADORAS.nombre(r.perfil):'Sin función asignada';
function onMidi(e){
 if(window.ASSIST&&ASSIST.on){ASSIST.midi(e.data);return;}
 const [st,d1,d2=0]=e.data;const type=st&0xF0,ch=st&0x0F;let val=d2;if(type===0x80)val=0;
 MIDI.log.unshift([st.toString(16),d1.toString(16),d2]);if(MIDI.log.length>12)MIDI.log.length=12;const lg=$('#mdLog');if(lg)lg.textContent=MIDI.log.map(x=>x.join(' ')).join('\n');
 /* el monitor anota el mensaje; en “solo escuchar” no se ejecuta nada */
 if(window.MONITOR&&MONITOR.msg(st,d1,d2,()=>midiTexto(midiBuscar(st,d1))))return;
 if(!ready())return;resumeCtx();
 const press=val>0;
 const cc=type===0xB0;if(cc)MIDI.seen[ch+':'+d1]=1;
 // aprender: el siguiente botón / perilla que se mueva queda asignado
 if(MIDI.learn){
  const id=MIDI.learn,info=midiActions().find(x=>x.id===id)||{},pio=MIDI.prof!=='manual';
  const isShift=id!=='x:shift'&&!/shift$/.test(id)&&(pio?(type===0x90&&ch<=1&&d1===0x3F):MIDI.map[mKey(st,d1)]==='x:shift');
  const lsb=cc&&d1>=0x20&&d1<0x40&&MIDI.seen[ch+':'+(d1-0x20)];
  const ok=info.cont?(cc&&!lsb):((type===0x90&&press&&!isShift)||(!pio&&cc&&val===127));
  if(isShift){if(pio)setShift(ch?B:A,press);else{setShift(A,press);setShift(B,press);}return;}
  if(ok){const k=mKey(st,d1),conShift=!pio&&id!=='x:shift'&&(SHIFT.A||SHIFT.B),m=conShift?MIDI.smap:MIDI.map;
   if(!/^(smart|type)$/.test(id))mUnmap(id,m);m[k]=id;midiSave();MIDI.learn=null;toast('✔ '+midiName(id).replace('🎚 ','')+' asignado '+(conShift?'con SHIFT ':'')+'('+k.replace(':',' ').toUpperCase()+')',2200);if($('#mMidi.open'))midiModal();}
  return;}
 const r=midiBuscar(st,d1);
 if(r.propia){midiRun(r.propia,type,d1,val);return;}
 if(!r.perfil)return;
 let v=0;
 if(cc){const lsb=d1>=0x20&&d1<0x40,key=ch+':'+(lsb?d1-0x20:d1);if(!lsb&&d1<0x20)MIDI.msb[key]=val;const msb=MIDI.msb[key]!=null?MIDI.msb[key]:val;v=lsb?hiRes(key,msb,val):val/127;}
 perfilRun(r.perfil,{press,val,v,type,d1});
}
const M_GROUPS=['Deck A','Deck B','Mezclador','Efectos y volumen','Navegador'];
let midiOpenGrp={};
function midiModal(){
 let m=$('#mMidi');if(!m){m=document.createElement('div');m.className='modal';m.id='mMidi';document.body.appendChild(m);m.addEventListener('click',e=>{if(e.target===m||e.target.hasAttribute('data-close')){m.classList.remove('open');MIDI.learn=null;}});}
 const old=$('.mbox',m),top=old&&m.classList.contains('open')?old.scrollTop:0;
 const codes={};const anota=(q,a,p)=>(codes[a]=codes[a]||[]).push(p+q);Object.keys(MIDI.map).forEach(q=>anota(q,MIDI.map[q],''));Object.keys(MIDI.smap).forEach(q=>anota(q,MIDI.smap[q],'SHIFT '));
 const acts=midiActions();
 const row=a=>{const qs=codes[a.id]||[];return `<div class="kbRow"><span>${esc(a.t)} <small class="mut">${MIDI.learn===a.id?'— esperando… toca el control':qs.length?'('+qs.map(x=>x.replace(':',' ').toUpperCase()).join(', ')+')':''}</small></span><button class="btn" data-learn="${esc(a.id)}">${MIDI.learn===a.id?'Cancelar':'Aprender'}</button><button class="kbx" data-unlearn="${esc(a.id)}" title="Quitar" ${qs.length?'':'disabled'}>✕</button></div>`;};
 const groups=M_GROUPS.map(g=>{const L=acts.filter(a=>a.grp===g),n=L.filter(a=>codes[a.id]).length;return `<details class="th" data-g="${g}" ${midiOpenGrp[g]?'open':''}><summary>${g} <small class="mut">(${n} asignadas por ti · ${L.length} funciones)</small></summary><div>${L.map(row).join('')}</div></details>`;}).join('');
 m.innerHTML=`<div class="mbox"><h2>🎛 Controladora<button class="x" data-close>✕</button></h2>
 <p id="mdSt" style="font-weight:700">${esc(MIDI.status)}</p>
 <p style="font-size:13.5px;line-height:1.5">Conecta la controladora por USB y toca <b>Conectar</b>. Funciona en la app de Mac, en Chrome o Edge y en el instalador de Windows. Dentro de claude.ai no está disponible.</p>
 ${MIDI.puertos.length>1?`<label class="tg" style="border:none"><span>Usar esta controladora</span><select id="mdPick" class="in" style="width:auto">${MIDI.puertos.map(n=>`<option ${MIDI.ins[0]&&MIDI.ins[0].name===n?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`:''}
 <div class="brow"><button class="btn acc" id="mdMon">🔎 Monitor MIDI</button><button class="btn" id="mdPrueba">🧭 Prueba guiada</button></div>
 <label class="tg" style="border:none"><span>Modelo</span><select id="mdProf" class="in" style="width:auto"><option value="auto" ${MIDI.force==='auto'?'selected':''}>Automático (${MPROF[MIDI.prof]})</option>${Object.keys(MPROF).map(k=>`<option value="${k}" ${MIDI.force===k?'selected':''}>${MPROF[k]}</option>`).join('')}</select></label>
 <p class="mut" style="font-size:13px;line-height:1.5">${PERFIL().nota}</p>
 ${MIDI.prof==='manual'?`<label class="tg" style="border:none"><span>Nombre de este perfil</span><input id="mdNom" class="in" style="width:200px" value="${esc(LS.get('dj_midi_nombre',''))}" placeholder="Mi controladora"></label>`:''}
 <div class="brow"><button class="btn acc" id="mdGo">Conectar</button><label class="btn"><input type="checkbox" id="mdInv" ${MIDI.inv?'checked':''}> Invertir TEMPO</label><button class="btn" id="mdRoute">🔊 Salida de audio</button></div>
 <h3>Últimas señales</h3><pre class="aiout" id="mdLog" style="font-size:12px;min-height:40px">${esc(MIDI.log.map(x=>x.join(' ')).join('\n'))||'Mueve un control de la controladora…'}</pre>
 <h3>Aprender botones y perillas</h3>
 <p class="mut" style="font-size:12.5px;line-height:1.5">Pulsa <b>Aprender</b> y luego pulsa el botón (o mueve la perilla / el jog) en la controladora. Lo que asignes manda por encima del mapa precargado; ✕ lo quita. 🎚 marca las funciones de perilla, fader o jog.</p>
 <div id="mdLearn">${groups}</div>
 <div class="brow"><button class="btn" id="mdExp">Copiar mi perfil</button><button class="btn" id="mdImp">Pegar perfil</button><button class="btn" id="mdFile">Guardar en archivo</button><label class="btn">Abrir archivo<input type="file" id="mdOpen" accept=".json,application/json" hidden></label><button class="btn" id="mdClr">Borrar mis asignaciones</button></div></div>`;
 m.classList.add('open');$('.mbox',m).scrollTop=top;
 $('#mdRoute').onclick=()=>{m.classList.remove('open');MIDI.learn=null;if(window.ROUTE)ROUTE.open();};$('#mdGo').onclick=()=>midiInit(true);
 $('#mdProf').onchange=e=>{MIDI.force=e.target.value;LS.set('dj_midi_prof',MIDI.force);if(MIDI.force!=='auto')midiSetProf(MIDI.force);if(MIDI.acc)midiBind();else if(MIDI.force==='auto')midiSetProf('flx4');midiModal();};
 $$('details[data-g]',m).forEach(d=>d.ontoggle=()=>{midiOpenGrp[d.dataset.g]=d.open;});
 $$('[data-learn]',m).forEach(b=>b.onclick=()=>{MIDI.learn=MIDI.learn===b.dataset.learn?null:b.dataset.learn;midiModal();});
 $$('[data-unlearn]',m).forEach(b=>b.onclick=()=>{mUnmap(b.dataset.unlearn);mUnmap(b.dataset.unlearn,MIDI.smap);midiSave();midiModal();});
 $('#mdMon').onclick=()=>{m.classList.remove('open');MIDI.learn=null;MONITOR.open();};
 $('#mdPrueba').onclick=()=>{m.classList.remove('open');MIDI.learn=null;MONITOR.prueba(PERFIL());};
 if($('#mdPick'))$('#mdPick').onchange=e=>{MIDI.pick=e.target.value;LS.set('dj_midi_pick',MIDI.pick);midiBind();midiModal();};
 if($('#mdNom'))$('#mdNom').onchange=e=>{LS.set('dj_midi_nombre',e.target.value.trim().slice(0,40));midiBind();midiModal();};
 $('#mdInv').onchange=e=>{MIDI.inv=e.target.checked;LS.set('dj_midi_inv',MIDI.inv);};
 const perfilTxt=()=>JSON.stringify({decksPerfil:1,perfil:MIDI.prof,nombre:MIDI.name||MPROF[MIDI.prof],map:MIDI.map,smap:MIDI.smap});
 const usarPerfil=t=>{try{const o=JSON.parse(t),ids=new Set(midiActions().map(a=>a.id));
   const limpia=x=>{const n={};Object.keys(x||{}).forEach(k=>{if(/^[0-9a-f]{2}:[0-9a-f]{1,2}$/.test(k)&&ids.has(x[k]))n[k]=x[k];});return n;};
   const map=limpia(o.decksPerfil?o.map:o),smap=limpia(o.decksPerfil?o.smap:{});if(!Object.keys(map).length&&!Object.keys(smap).length)throw 0;
   MIDI.map=map;MIDI.smap=smap;midiSave();if(o.nombre&&MIDI.prof==='manual')LS.set('dj_midi_nombre',String(o.nombre).slice(0,40));midiModal();toast('Perfil cargado: '+(Object.keys(map).length+Object.keys(smap).length)+' controles',2000);return true;}catch(e){return false;}};
 $('#mdExp').onclick=async()=>{const t=perfilTxt();try{await navigator.clipboard.writeText(t);toast('Perfil copiado',1600);}catch(e){prompt('Copia este texto:',t);}};
 $('#mdImp').onclick=async()=>{let t='';try{t=await navigator.clipboard.readText();}catch(e){}if(!usarPerfil(t))toast('Copia primero un perfil válido y vuelve a tocar “Pegar perfil”',2600);};
 $('#mdFile').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([perfilTxt()],{type:'application/json'}));a.download='decks-controladora-'+MIDI.prof+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);};
 $('#mdOpen').onchange=async e=>{const f=e.target.files[0];if(f&&!usarPerfil(await f.text()))toast('Ese archivo no es un perfil de DECKS',2400);};
 $('#mdClr').onclick=()=>{if(!confirm('¿Borrar todas tus asignaciones de '+MPROF[MIDI.prof]+'?'))return;MIDI.map={};MIDI.smap={};midiSave();midiModal();};
}

/* ---------- AUTO MIX ---------- */
const AUTO={on:false,mode:LS.get('dj_auto_mode','list'),cur:null,curItem:null,nextItem:null,ready:false,preparing:false,mixing:false,startBar:0,L:16,blend:true,swapped:false,played:new Set(),lastSync:0,busy:false};
function autoList(){let L;if(RB.on){if(!RB.rows.length)rbCompute();L=RB.rows;}else L=LIB();return L.filter(i=>i.demo||i.hasAudio);}
function autoNext(){
 const L=autoList().filter(i=>!AUTO.played.has(i.id));if(!L.length)return null;
 if(AUTO.mode==='compat'&&AUTO.cur&&AUTO.cur.pa){const c=AUTO.cur,eb=c.effBpm(),e0=c.pa.energy||5;
  let best=null,bs=-1;for(const it of L){if(!it.bpm||!it.cam)continue;let r=eb/it.bpm;if(r>1.4)r/=2;else if(r<0.71)r*=2;const dp=Math.abs(r-1)*100;
   const sc=camScore(c.pa.cam,it.cam).s*0.45+Math.max(0,100-dp*12)*0.4+(it.energy!=null?(it.energy>=e0-1&&it.energy<=e0+2?100:50):60)*0.15;if(sc>bs){bs=sc;best=it;}}
  if(best)return best;}
 const all=autoList();const i=AUTO.curItem?all.findIndex(x=>x.id===AUTO.curItem.id):-1;
 for(let k=1;k<=all.length;k++){const it=all[(i+k+all.length)%all.length];if(!AUTO.played.has(it.id))return it;}return null;}
function resetCh(id,o){o=o||{};const C=CTL[id];if(!C)return;['hi','mid'].forEach(k=>C[k]&&C[k].set(0));C.low&&C.low.set(o.low!=null?o.low:0);C.filter&&C.filter.set(0);C.fader&&C.fader.set(0.85);}
function autoUI(){
 const b=$('#btnAuto');if(b){b.classList.toggle('acc',AUTO.on);b.textContent=AUTO.on?'🤖 AUTO ■':'🤖 AUTO MIX';}
 const c=$('#pbAuto');if(c){c.hidden=!AUTO.on;if(AUTO.on){const n=AUTO.nextItem,cur=AUTO.cur;let txt='🤖 AUTO';
  if(AUTO.mixing)txt+=` · mezclando → ${n?n.title:''}`;else if(AUTO.ready&&cur&&cur.bpm){const s=Math.max(0,(AUTO.startBar*4-cur.beatsF())*60/cur.effBpm());txt+=` · siguiente: ${n?n.title:''} en ${fmt(s)}`;}else if(AUTO.preparing)txt+=' · preparando el siguiente…';else txt+=' · sonando';c.textContent=txt;}}
 const m=$('#rbAutoM');if(m)m.textContent='Auto: '+(AUTO.mode==='compat'?'compatibles':'orden de la lista');}
async function autoStart(){
 if(!ctx){toast('Primero toca ENCENDER');return;}if(AUTO.busy)return;AUTO.busy=true;
 Object.assign(AUTO,{on:true,ready:false,preparing:false,mixing:false,played:new Set(),nextItem:null});S.mute=true;
 let c=[A,B].find(d=>d.playing&&d.loaded&&audible(d)>0.1);
 if(!c){const sel=RB.on&&RB.rows[RB.sel]&&(RB.rows[RB.sel].demo||RB.rows[RB.sel].hasAudio)?RB.rows[RB.sel]:autoList()[0];
  if(!sel){toast('No hay temas en la lista para mezclar',2500);AUTO.busy=false;return autoStop();}
  if(A.playing)A.togglePlay();if(B.playing)B.togglePlay();await libLoad(A,sel);
  if(!A.loaded){AUTO.busy=false;return autoStop();}
  resetCh('A');resetCh('B');XF.set(-1);A.loop=null;A.send({t:'loop',s:-1,e:-1});A.seek(A.firstBeat*A.sr);A.setPct(0);A.togglePlay();c=A;AUTO.curItem=sel;}
 else{const id=c.meta.libId||c.meta.id;AUTO.curItem=LIB().find(i=>i.id===id)||null;XF.set(c===A?-1:1);resetCh(c.id);}
 if(AUTO.curItem)AUTO.played.add(AUTO.curItem.id);AUTO.cur=c;AUTO.busy=false;
 toast('🤖 AUTO MIX activado: sigue la lista y mezcla solo. Tócalo otra vez para detenerlo.',3500);autoUI();}
function autoStop(){AUTO.on=false;AUTO.mixing=false;AUTO.ready=false;S.mute=false;autoUI();}
async function autoPrepare(){
 AUTO.preparing=true;const c=AUTO.cur,n=c===A?B:A,it=autoNext();
 if(!it){AUTO.preparing=false;AUTO.last=true;toast('🤖 Último tema de la lista',2500);return;}
 if(n.playing)n.togglePlay();await libLoad(n,it);
 if(!AUTO.on){AUTO.preparing=false;return;}
 if(!n.loaded||(n.meta.libId||n.meta.id)!==it.id){AUTO.played.add(it.id);AUTO.preparing=false;return;}
 AUTO.played.add(it.id);AUTO.nextItem=it;resetCh(n.id,{low:-1});n.loop=null;n.send({t:'loop',s:-1,e:-1});
 let pct=0;AUTO.blend=false;
 if(c.bpm&&n.bpm){let r=c.effBpm()/n.bpm;if(r>1.4)r/=2;else if(r<0.71)r*=2;pct=(r-1)*100;AUTO.blend=Math.abs(pct)<=16;if(AUTO.blend&&Math.abs(pct)>n.range)n.range=16;}
 n.setPct(AUTO.blend?pct:0);n.seek(n.firstBeat*n.sr);
 const tb=c.bpm?(c.len/c.sr-c.firstBeat)*c.bpm/60/4:0,cb=c.bpm?c.beatsF()/4:0;
 let L=AUTO.blend?16:2;if(tb-cb<L+2)L=Math.max(2,Math.floor(tb-cb-2));
 let sb=Math.floor((tb-L-1)/8)*8;if(sb<cb+1)sb=Math.ceil(cb+1);
 Object.assign(AUTO,{L,startBar:sb,ready:true,preparing:false,swapped:false});autoUI();}
function autoTick(){
 const c=AUTO.cur;if(!c||!AUTO.on)return;const n=c===A?B:A;
 if(AUTO.mixing){
  const p=c.bpm?(c.beatsF()/4-AUTO.startBar)/AUTO.L:1;
  if(AUTO.blend){const x=clamp(p,0,1);XF.set(c===A?-1+2*x:1-2*x);
   if(!AUTO.swapped&&p>=0.5){AUTO.swapped=true;CTL[c.id].low&&CTL[c.id].low.set(-1);CTL[n.id].low&&CTL[n.id].low.set(0);}
   if(p>0.7)CTL[c.id].filter&&CTL[c.id].filter.set(clamp((p-0.7)/0.3,0,1)*0.55);
   const t=T();if(t-AUTO.lastSync>1.5&&n.bpm&&c.bpm&&n.playing&&c.playing){AUTO.lastSync=t;if(phaseErr()>0.035||Math.abs(n.effBpm()-c.effBpm())>0.05)n.sync();}}
  if(p>=1||!c.playing){if(c.playing)c.togglePlay();resetCh(c.id);resetCh(n.id);XF.set(n===A?-1:1);
   Object.assign(AUTO,{cur:n,curItem:AUTO.nextItem,nextItem:null,mixing:false,ready:false});
   obs('🤖 AUTO MIX: ahora suena “'+(n.meta?n.meta.title:'')+'”.',1);if(RB.on)rbDrawRows();}
  autoUI();return;}
 if(!c.playing&&!AUTO.ready&&!AUTO.preparing){if(AUTO.last){autoStop();toast('🤖 AUTO MIX terminó la lista',2500);return;}autoPrepare();return;}
 const rem=c.loaded?(c.len-c.posEst())/c.sr/c.tempo():0,mixDur=16*4*60/(c.effBpm()||120);
 if(!AUTO.ready&&!AUTO.preparing&&rem<mixDur+25&&!AUTO.last)autoPrepare();
 if(AUTO.ready&&(!c.playing||(c.bpm&&c.beatsF()/4>=AUTO.startBar)||rem<0.6)){
  if(!n.playing)n.togglePlay();if(AUTO.blend&&c.playing)n.sync();else{XF.set(n===A?-1:1);}
  AUTO.mixing=true;AUTO.lastSync=T();if(!c.playing||!AUTO.blend)AUTO.L=0.001;}
 autoUI();}

/* ---------- AYUDA VISUAL DE LECCIONES ---------- */
const HELP={
 tap:{t:'TAP (medir el BPM a mano)',sel:()=>['#tap'],how:['Dale PLAY al deck A y escucha el bombo: el golpe grave “pum” que se repite.','Toca el botón TAP justo cuando suena cada bombo: pum-TAP, pum-TAP…','Hazlo al menos 8 veces seguidas, sin parar. Debajo del botón aparece el BPM que vas marcando.','Si te equivocas, espera 2 segundos sin tocar y vuelve a empezar: se reinicia solo.','Truco: también puedes usar una tecla del teclado (la ` por defecto; puedes cambiarla en ⌨ Teclado).'],flx:'Mantén SHIFT y toca BEAT ▷ (el que dice TAP abajo, en la sección BEAT FX) siguiendo cada bombo. SHIFT + BEAT ◁ (AUTO) vuelve al BPM automático. También sirve la tecla T.'},
 load:{t:'Cargar un tema',sel:d=>[`#deck${d} .load`,'#lcPrep'],how:['Lo más fácil: toca “Preparar decks” en esta tarjeta y DECKS carga los temas de la lección.','O toca ⏏ LOAD del deck y elige el tema de la lista.','En la vista rekordbox también puedes hacer doble clic en un tema del navegador de abajo.'],flx:'Gira la perilla BROWSE para elegir el tema y presiona LOAD 1 (deck A) o LOAD 2 (deck B).'},
 xf:{t:'Crossfader',sel:()=>['#xfader'],how:['Es la barra horizontal abajo del mezclador.','Izquierda = solo suena A · centro = suenan los dos · derecha = solo suena B.','Arrástrala con el dedo o el mouse.'],flx:'Es el fader horizontal en la parte de abajo, al centro de la FLX4.'},
 curve:{t:'Curva del crossfader',sel:()=>['#curve'],how:['Toca el botón SUAVE del mezclador para cambiarlo a CORTE.','En CORTE el crossfader abre el sonido de golpe: sirve para scratch.'],flx:'La curva se cambia en la pantalla de DECKS.'},
 play:{t:'PLAY / PAUSA',sel:d=>[`#deck${d} .play`],how:['Toca ▶ ❚❚ del deck para que suene o se detenga.'],flx:'Botón PLAY/PAUSE (▶❚❚), abajo a la derecha de cada deck.'},
 cue:{t:'CUE',sel:d=>[`#deck${d} .cue`],how:['Con el tema en pausa, CUE marca el punto donde estás.','Con el tema sonando, CUE vuelve a ese punto y se detiene.','Mantén CUE apretado para escuchar desde ese punto; al soltarlo, vuelve.'],flx:'Botón CUE, justo arriba de PLAY.'},
 platter:{t:'El disco (jog)',sel:d=>[`#deck${d} canvas.plat`],how:['Pon el dedo o el mouse sobre el disco y mantenlo presionado.','Muévelo en círculo hacia adelante o atrás.','En modo VINYL eso “agarra” el disco; en modo JOG solo lo acelera o frena un poco.'],flx:'Toca la parte de arriba del jog para agarrarlo (scratch) o gira el borde para frenar o empujar.'},
 mode:{t:'Modo VINYL / JOG',sel:d=>[`#deck${d} .mode`],how:['Toca el botón VINYL del deck para cambiarlo a JOG (y al revés).','VINYL: tocar el disco lo detiene, como un vinilo. JOG: el disco solo corrige la velocidad.'],flx:'En la FLX4: la parte de arriba del jog es VINYL y el borde es JOG, sin cambiar nada.'},
 low:{t:'Perilla LOW (graves)',sel:d=>d==='AB'?['.ch[data-id=A] [data-k=low]','.ch[data-id=B] [data-k=low]']:[`.ch[data-id=${d}] [data-k=low]`],how:['Busca en el mezclador la perilla LOW del canal (la de la raya roja).','Arrástrala hacia abajo para girarla a la izquierda: los graves desaparecen (“kill”).','Arrástrala hacia arriba para volver, o haz doble toque para dejarla al centro.'],flx:'Perilla LOW del canal: la cuarta de arriba hacia abajo (TRIM, HI, MID, LOW).'},
 cfx:{t:'CFX (filtro)',sel:d=>[`.ch[data-id=${d}] [data-k=filter]`],how:['Es la última perilla del canal (raya verde).','A la izquierda: suena “bajo el agua” (pasa-bajos). A la derecha: suena “por radio” (pasa-altos).','Doble toque la deja al centro.'],flx:'Perilla CFX de cada canal, bajo las perillas de EQ.'},
 trim:{t:'TRIM (volumen de entrada)',sel:d=>[`.ch[data-id=${d}] [data-k=gain]`],how:['Es la primera perilla del canal.','Súbela o bájala mirando el vúmetro del canal: que llegue al amarillo sin quedarse en rojo.'],flx:'Perilla TRIM, arriba de cada canal.'},
 counter:{t:'Contador de compases',sel:d=>[`#deck${d} .cnt`],how:['Bajo el título del deck aparece COMPÁS.BEAT: 3.2 = compás 3, beat 2.','Cada compás tiene 4 beats (4 bombos).'],flx:'Se mira en la pantalla de DECKS.'},
 pitch:{t:'Pitch / TEMPO',sel:d=>[`#deck${d} .fader.pitch`],how:['Es el fader vertical al costado del disco.','Hacia arriba = más lento (−). Hacia abajo = más rápido (+).','Muévelo de a poco y escucha 4 beats antes de volver a moverlo.'],flx:'Fader TEMPO al costado de cada deck de la FLX4.'},
 nudge:{t:'Empujar o frenar (◀ ▶)',sel:d=>[`#deck${d} .nud`],how:['Mantén ▶ para adelantar un poco el tema, o ◀ para atrasarlo, mientras escuchas los bombos.','Suelta cuando los bombos de A y B suenen como uno solo.'],flx:'Gira el borde del jog: hacia adelante empuja, hacia atrás frena.'},
 sync:{t:'BEAT SYNC',sel:d=>[`#deck${d} .sync`],how:['Toca BEAT SYNC en el deck que quieres igualar al otro.','Iguala el tempo y la fase una vez; si mueves el pitch del otro deck, no lo sigue.'],flx:'Botón BEAT SYNC, arriba del fader TEMPO.'},
 pads:{t:'Pads y hot cues',sel:d=>[`#deck${d} .pads`],how:['Asegúrate de estar en modo HOT CUE (botón sobre los pads).','Toca un pad vacío para guardar un punto; tócalo de nuevo para saltar ahí.','Mantén el pad 1 segundo (o SHIFT + pad) para borrarlo.'],flx:'Los 8 pads de cada deck en modo HOT CUE.'},
 l4:{t:'Loop de 4 beats',sel:d=>[`#deck${d} .l4`],how:['Toca 4 BEAT/EXIT, arriba del disco, para repetir 4 beats.','Tócalo otra vez para salir del loop.'],flx:'Botón 4 BEAT/EXIT de la sección LOOP de la FLX4.'},
 fader:{t:'Fader de canal',sel:d=>[`.ch[data-id=${d}] .chfader`],how:['Es el fader vertical de cada canal en el mezclador.','Bájalo hasta abajo para que ese deck deje de sonar.'],flx:'Fader de canal (CH 1 / CH 2) de la FLX4.'},
 settings:{t:'Ajustes',sel:()=>['#btnSet'],how:['Toca ⚙ arriba a la derecha y activa la opción.','O usa “Preparar decks”, que lo deja listo.'],flx:'Se cambia en la pantalla de DECKS.'},
 phase:{t:'Fase y frases',sel:()=>['#phaseC','#coachTxt'],how:['Mira la barra de fase arriba a la izquierda: verde = bombos juntos; rojo = separados.','El coach, al lado, te dice si el deck que entra va rápido, lento, adelantado o atrasado.'],flx:'Se mira en la pantalla de DECKS.'}
};
function ayudaControl(k,h){const p=PERFIL();return p.id==='flx4'?h.flx:(p.ayuda[k]||p.ayuda['*']||h.flx.replace(/FLX4/g,p.nombre));}
const HRULES=[[/TAP/,'tap'],[/curva|SUAVE/,'curve'],[/crossfader/i,'xf'],[/Preparar decks|Carga|CARGAR/,'load'],[/LOW/,'low'],[/CFX|filtro/i,'cfx'],[/TRIM/,'trim'],[/contador de compases/,'counter'],[/pitch/i,'pitch'],[/◀/,'nudge'],[/modo JOG|modo VINYL/,'mode'],[/disco|jog/i,'platter'],[/SYNC/,'sync'],[/4 BEAT|loop/i,'l4'],[/pad|HOT CUE/i,'pads'],[/fader de A|fader/,'fader'],[/Ocultar BPM|Ajustes/,'settings'],[/\bCUE\b/,'cue'],[/PLAY|play|Reproduce|Lanza|Pausa/,'play'],[/fase|compás|frase|graves/i,'phase']];
function helpKeys(txt){const ks=[];for(const [re,k] of HRULES)if(re.test(txt)&&!ks.includes(k))ks.push(k);return ks.slice(0,2);}
function helpDeck(txt){const a=/\bA\b/.test(txt),b=/\bB\b/.test(txt);return a&&b?'AB':b?'B':'A';}
let HL={els:[],until:0},HELPSTEP={key:'',t0:0,nag:false};
function hlShow(sels){
 hlHide();const box=$('#hlLayer');const els=sels.map(s=>{try{return document.querySelector(s);}catch(e){return null;}}).filter(e=>e&&e.offsetParent!==null);
 if(!els.length){toast('No veo ese control en pantalla: prueba con el mixer completo o cierra los paneles.',2500);return;}
 els[0].scrollIntoView({behavior:'smooth',block:'center'});
 HL={els,until:T()+9};box.innerHTML=els.map(()=>'<div class="hlRing"></div>').join('');box.hidden=false;}
function hlHide(){HL.els=[];const b=$('#hlLayer');if(b){b.hidden=true;b.innerHTML='';}}
function hlTick(){if(!HL.els.length)return;if(T()>HL.until)return hlHide();const rings=$$('#hlLayer .hlRing');HL.els.forEach((e,i)=>{const r=e.getBoundingClientRect(),g=rings[i];if(!g)return;g.style.left=(r.left-8)+'px';g.style.top=(r.top-8)+'px';g.style.width=(r.width+16)+'px';g.style.height=(r.height+16)+'px';});}
function curStepText(){if(RUN&&!RUN.done&&!$('#pracCard').hidden){const g=RUN.d.goals[RUN.step];return g?g.t:'';}if(LES!=null){const L=LESSONS[LES];return L&&L.steps[LSTEP]?L.steps[LSTEP].t:'';}return'';}
function showHelp(){
 const txt=curStepText();if(!txt){toast('Abre una lección o práctica para ver la ayuda del paso.',2000);return;}
 const ks=helpKeys(txt),d=helpDeck(txt);fullMixerForLesson();
 const parts=ks.map(k=>HELP[k]);const box=$('#helpBox');
 box.innerHTML=`<div class="hbH"><b>❓ Cómo hacer este paso</b><button class="x" id="hbX" aria-label="Cerrar">✕</button></div><p class="hbStep">${esc(txt)}</p>
 ${parts.length?parts.map((h,n)=>`<h4>${esc(h.t)}</h4><ol>${h.how.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><p class="hbF">🎛 <b>En tu ${esc(PERFIL().id==='manual'?'controladora':PERFIL().nombre)}:</b> ${esc(ayudaControl(ks[n],h))}</p>`).join(''):'<p>Sigue el texto del paso y mira el coach en la parte de arriba: te dice qué ajustar.</p>'}
 <div class="brow">${parts.length?'<button class="btn acc" id="hbShow">👉 Muéstrame dónde</button>':''}<button class="btn" id="hbSkip">Saltar este paso</button><button class="btn ai" id="hbAI">🧠 Pregúntale al coach</button></div><div class="aiout" id="hbOut"></div>`;
 box.hidden=false;HELPSTEP.nag=false;$('#helpFab')&&$('#helpFab').classList.remove('nag');
 $('#hbX').onclick=()=>{box.hidden=true;hlHide();};
 if($('#hbShow'))$('#hbShow').onclick=()=>hlShow(ks.flatMap(k=>HELP[k].sel(d)));
 $('#hbSkip').onclick=()=>{box.hidden=true;hlHide();if(RUN&&!RUN.done&&!$('#pracCard').hidden){RUN.step++;if(RUN.step>=RUN.d.goals.length)finishDrill();else renderRun();}else{const b=$('#lcSkip');if(b)b.click();}};
 $('#hbAI').onclick=()=>askAI(aiPrompt('Estoy atascado en este paso de una lección de DECKS: "'+txt+'". Explícame en pasos muy simples qué hacer, qué debería escuchar y cómo hacerlo con la controladora '+PERFIL().nombre+' si aplica.',coachContext()),$('#hbOut'),$('#hbAI'));
 if(parts.length)hlShow(ks.flatMap(k=>HELP[k].sel(d)));
}
let lessonMx=false;
function fullMixerForLesson(){if(!RB.on)return;document.body.classList.remove('mx-compact','mx-hidden');document.body.classList.add('lesMx');lessonMx=true;}
function helpTick(){
 hlTick();
 const active=(LES!=null&&!$('#lessonCard').hidden)||(RUN&&!RUN.done&&!$('#pracCard').hidden);
 const fab=$('#helpFab');if(fab)fab.hidden=!active;
 if(active&&RB.on&&!lessonMx)fullMixerForLesson();
 if(!active&&lessonMx){lessonMx=false;document.body.classList.remove('lesMx');rbApply();const hb=$('#helpBox');if(hb)hb.hidden=true;hlHide();}
 if(!active)return;
 const key=(RUN&&!$('#pracCard').hidden?'r'+RUN.d.id+':'+RUN.step:'l'+LES+':'+LSTEP);
 if(key!==HELPSTEP.key){HELPSTEP={key,t0:T(),nag:false};const hb=$('#helpBox');if(hb&&!hb.hidden)hb.hidden=true;hlHide();if(fab)fab.classList.remove('nag');return;}
 if(!HELPSTEP.nag&&T()-HELPSTEP.t0>40){HELPSTEP.nag=true;if(fab)fab.classList.add('nag');toast('¿Te ayudo con este paso? Toca ❓ AYUDA.',3500);}
}
function helpMount(){
 const fab=document.createElement('button');fab.id='helpFab';fab.hidden=true;fab.textContent='❓ AYUDA';fab.onclick=showHelp;document.body.appendChild(fab);
 const hb=document.createElement('div');hb.id='helpBox';hb.hidden=true;document.body.appendChild(hb);
 const hl=document.createElement('div');hl.id='hlLayer';hl.hidden=true;document.body.appendChild(hl);
 const lb=$('#lessonCard .lcBtns');if(lb){const b=document.createElement('button');b.textContent='❓ Ayuda';b.onclick=showHelp;lb.prepend(b);}
 const pb=$('#pracCard .lcBtns');if(pb){const b=document.createElement('button');b.textContent='❓ Ayuda';b.onclick=showHelp;pb.prepend(b);}
 setInterval(()=>{try{helpTick();}catch(e){}},200);
 /* TAP por teclado: ahora es una función más de ⌨ Teclado (keys.js) */
}

/* ---------- MONTAJE DEL DOM ---------- */
function mount(){
 const bar=document.createElement('section');bar.id='pulseBar';
 bar.innerHTML=`<div class="pbRow"><button class="pbChip" id="pbA" data-d="A"></button><button class="pbChip" id="pbC"></button><button class="pbChip" id="pbB" data-d="B"></button><button class="pbChip" id="pbP" hidden></button><button class="pbChip c-mb" id="pbAuto" hidden>🤖 AUTO</button><button class="pbChip c-bu" id="pbDir" hidden>🔌 Reconectar música</button><button class="pbChip" id="pbM">🎛 Conectar controladora</button><button class="pbChip" id="pbSp">🟢 Spotify</button><button class="pbChip" id="pbX"></button><button class="pbChip pbS" id="pbS"></button></div><div id="pbDet" hidden></div><div id="pbObs"></div>`;
 $('#coach').after(bar);
 const tg=()=>{S.detOpen=!S.detOpen;$('#pbDet').hidden=!S.detOpen;renderDet();};
 $('#pbA').onclick=tg;$('#pbB').onclick=tg;$('#pbC').onclick=tg;$('#pbX').onclick=()=>openHub('progreso');$('#pbSp').onclick=()=>openHub('playlist');$('#pbM').onclick=()=>midiModal();$('#pbDir').onclick=()=>dirReconnect();$('#pbAuto').onclick=()=>autoStop();
 {const ab=document.createElement('button');ab.className='hb';ab.id='btnAuto';ab.title='Mezcla automática';ab.onclick=()=>{AUTO.on?autoStop():autoStart();};$('.hbtns').prepend(ab);autoUI();}dirChip();
 {const sb=$('#startBtn');if(sb)sb.addEventListener('click',()=>{if(window.self===window.top&&navigator.requestMIDIAccess)setTimeout(()=>midiInit(false),400);});}$('#pbP').onclick=()=>openHub('pista');
 $('#pbS').onclick=()=>{if(SES.active)endSession();else startSession();};
 const hb=document.createElement('button');hb.className='hb';hb.id='btnPulse';hb.textContent='🧠 Pulse';hb.onclick=()=>openHub();$('.hbtns').prepend(hb);
 const ap=document.createElement('button');ap.className='acadPulse';ap.innerHTML='🧠 Pulse AI Coach<small>Análisis de temas, prácticas guiadas, pista virtual, criterio musical y tu progreso.</small>';ap.onclick=()=>{$('#mAcad').classList.remove('open');openHub();};
 $('#lesList').before(ap);
 const m=document.createElement('div');m.className='modal';m.id='mPulse';
 m.innerHTML=`<div class="mbox hub"><div class="hubH"><h2>🧠 Pulse AI Coach<button class="x" id="hubX" aria-label="Cerrar">✕</button></h2><div class="tabs" id="hubTabs"></div></div><div class="hubB" id="hubBody"></div></div>`;
 document.body.appendChild(m);
 m.addEventListener('click',e=>{if(e.target===m)closeHub();});$('#hubX').onclick=closeHub;
 const r=document.createElement('div');r.className='modal';r.id='mRep';
 r.innerHTML=`<div class="mbox rep"><h2>📋 Informe post-set<button class="x" data-close aria-label="Cerrar">✕</button></h2><div id="repBody"></div></div>`;
 document.body.appendChild(r);r.addEventListener('click',e=>{if(e.target===r||e.target.hasAttribute('data-close'))r.classList.remove('open');});
 const pc=document.createElement('div');pc.id='pracCard';pc.hidden=true;
 pc.innerHTML=`<div class="lch"><span id="pcTitle"></span><span id="pcTime">0:00</span><button id="pcToggle" aria-label="Expandir">▾</button><button id="pcClose" aria-label="Cerrar">✕</button></div><div id="pcStep"></div><div id="pcBody"><p id="pcDesc"></p><ol id="pcGoals"></ol><div class="lcBtns"><button id="pcPrep">Preparar decks</button><button id="pcRestart">Reiniciar</button><button id="pcList">Prácticas</button></div></div>`;
 document.body.appendChild(pc);
 $('#pcToggle').onclick=()=>pc.classList.toggle('min');$('#pcStep').addEventListener('click',e=>{if(e.target.tagName!=='BUTTON')pc.classList.toggle('min');});
 $('#pcClose').onclick=()=>{pc.hidden=true;RUN=null;};
 $('#pcPrep').onclick=async()=>{const b=$('#pcPrep');b.disabled=true;await prep(RUN.d.prep);b.disabled=false;if(RUN){RUN.t0=T();RUN.base=snap();}pc.classList.add('min');};
 $('#pcRestart').onclick=()=>{if(RUN)startDrill(RUN.d);};
 $('#pcList').onclick=()=>openHub('practica');
 // ocultar práctica si se abre una lección
 const lc=$('#lessonCard');new MutationObserver(()=>{if(!lc.hidden&&RUN){pc.hidden=true;RUN=null;}}).observe(lc,{attributes:true,attributeFilter:['hidden']});
 {const fb=$('#mLoad .filebtn');if(fb){const l=document.createElement('label');l.className='filebtn';l.style.marginTop='8px';l.textContent='📂 Cargar carpeta completa a la biblioteca';attachDirPicker(l);fb.after(l);const pm=document.createElement('p');pm.id='ldMsg';pm.className='mut';pm.style.fontSize='12px';l.after(pm);}
  const mb=$('#mLoad .mbox');if(mb){mb.addEventListener('dragover',e=>e.preventDefault());mb.addEventListener('drop',async e=>{e.preventDefault();importFiles(await filesFromDrop(e.dataTransfer));});}}
 renderLoaderLib();renderBar(true);rbMount();helpMount();
}
mount();
['keydown','keyup'].forEach(t=>document.addEventListener(t,e=>{if(/^(TEXTAREA|SELECT|INPUT)$/.test(e.target.tagName))e.stopImmediatePropagation();},true));
/* puente para biblio.js, mezcla.js y estilos.js: la biblioteca vive dentro de este módulo */
const bib={users:()=>USER,LS,esc,parseCam,parseMusicalKey,camScore,DIRS,rawBlob,saveRec,updUser,dbForm,idbPutMany,libLoad,enqueue,addUserFile,renderLoaderLib};
window.PULSE={bib,anJob,rbSize,courseHTML,courseGo,course,_MIDI:MIDI,lib:()=>LIB(),refreshLib:()=>{try{renderLoaderLib();if(HUB.open)renderTab();}catch(e){console.warn(e);}},_auto:AUTO,_autoStart:()=>autoStart(),_useDir:h=>useDir(h),_user:()=>USER,_libLoad:(d,id)=>libLoad(d,USER.find(u=>u.id===id)),_midi:d=>onMidi({data:d}),_rb:RB,ev:onEv,onLoad,tick,openHub,analyzeBuf,compat,camScore,parsePlaylist,analyzePlaylist,_C:C,_S:S};
})();
