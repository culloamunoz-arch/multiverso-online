/* ================= REGISTRO DE SESIÓN DEL ASISTENTE =================
   Anota lo que pasa mientras el asistente está abierto (controles de la FLX4 y
   BPM/tono estimados) y arma un informe al salir. No guarda audio. Todo queda en
   este computador (localStorage "dj_assist_log", las últimas 20 sesiones). */
(function(){
'use strict';
const PHRASE=32; // pulsos: 8 compases
const mmss=ms=>{const s=Math.max(0,Math.round(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};

function makeLog(t0){
 const v={},d={t0,end:t0,bpm:[],keys:{},tracks:[],micMs:0,counts:{},bass:[],trim:[],entries:[],moves:{}};
 let one=0,bpm=0,quiet=false,bassFrom=0,trimFrom=0,lastTick=0;const last={};
 const count=k=>{d.counts[k]=(d.counts[k]||0)+1;d.end=Math.max(d.end,cur);};let cur=t0;
 const open=i=>v['fader'+i]!=null&&v['fader'+i]>0.6&&!(v.xf!=null&&(i===1?v.xf>0.9:v.xf<0.1));
 function episode(on,from,list){ // devuelve el nuevo inicio; solo cuenta si duró 3 s o más
  if(on)return from||cur;if(from&&cur-from>=3000)list.push({at:from-t0,ms:cur-from});return 0;}
 function check(){
  const loud=!quiet; // con el micrófono en silencio no hay música: no es un error de mezcla
  bassFrom=episode(loud&&open(1)&&open(2)&&v.low1!=null&&v.low2!=null&&v.low1>0.4&&v.low2>0.4,bassFrom,d.bass);
  trimFrom=episode(v.trim1>0.85||v.trim2>0.85,trimFrom,d.trim);
 }
 function move(name,key,val){ // un "movimiento" = gesto: cambios seguidos del mismo control cuentan una vez
  if(last[key]!=null&&Math.abs(val-last[key].v)<0.02)return;
  if(!last[key]||cur-last[key].t>700)d.moves[name]=(d.moves[name]||0)+1;
  last[key]={v:val,t:cur};d.end=Math.max(d.end,cur);
 }
 return{data:d,
  midi(msg,t){
   cur=t;const [st,d1,d2=0]=msg,type=st&0xF0,ch=st&0x0F,press=type===0x90&&d2>0;
   if(press){
    if(ch<=1){const k={0x0B:'play',0x0C:'cue',0x58:'sync',0x10:'loop',0x4D:'loop',0x54:'audifono'}[d1];if(k)count(k);}
    else if(ch===6){if(d1===0x46||d1===0x47)count('load');}
    else if(ch>=7&&ch<=10){const k={0:'hotcue',0x10:'padfx',0x20:'beatjump',0x30:'sampler',0x60:'loop'}[d1&0x70];if(k)count(k);}
    else if((ch===4||ch===5)&&d1===0x47)count('beatfx');
    return;}
   if(type!==0xB0)return;
   const val=d2/127;
   if(ch<=1){const i=ch+1,k={0x00:'tempo',0x13:'fader',0x04:'trim',0x07:'hi',0x0B:'mid',0x0F:'low'}[d1];if(!k)return;
    const before=v['fader'+i];v[k+i]=val;
    move(k==='hi'||k==='mid'||k==='low'?'eq':k,k+i,val);
    // un canal entra cuando su fader sube desde abajo: ¿fue al empezar una frase?
    if(k==='fader'&&before!=null&&before<0.15&&val>=0.15){
     let off=null;if(one&&bpm){const b=((t-one)/1000*bpm/60)%PHRASE;off=b>PHRASE/2?b-PHRASE:b;}
     d.entries.push({at:t-t0,deck:i,off});}
   }else if(ch===6){
    if(d1===0x1F){v.xf=val;move('crossfader','xf',val);}
    else if(d1===0x17||d1===0x18)move('filtro','cfx'+d1,val);else return;
   }else return;
   check();
  },
  tick(t,m){ // una vez por segundo aprox: {mic,quiet,bpm,cam,conf}
   cur=t;const dt=lastTick?Math.min(3000,t-lastTick):0;lastTick=t;
   quiet=!!(m.mic&&m.quiet);bpm=m.mic&&!m.quiet?m.bpm:0;
   if(m.mic){d.micMs+=dt;d.end=Math.max(d.end,t);}
   if(m.mic&&!m.quiet&&m.bpm&&m.conf>=0.4){const l=d.bpm[d.bpm.length-1];if(!l||t-t0-l.at>=5000)d.bpm.push({at:t-t0,v:Math.round(m.bpm*10)/10});if(m.cam)d.keys[m.cam]=(d.keys[m.cam]||0)+1;}
   check();
  },
  one(t){one=t;cur=t;},
  track(tr,t){cur=t;d.tracks.push({at:t-t0,title:tr.title,bpm:tr.bpm||0,cam:tr.cam||''});d.end=Math.max(d.end,t);},
  finish(t){cur=Math.max(t,cur);d.end=cur;bassFrom=episode(false,bassFrom,d.bass);trimFrom=episode(false,trimFrom,d.trim);return d;},
  snapshot(t){const c=JSON.parse(JSON.stringify(d));c.end=t;if(bassFrom&&t-bassFrom>=3000)c.bass.push({at:bassFrom-t0,ms:t-bassFrom});return c;}
 };
}
/* ¿vale la pena guardarla? */
const worth=d=>d.micMs>=60000||Object.keys(d.counts).length>0||Object.keys(d.moves).length>0;

function report(d){
 const out=[],c=d.counts,mv=d.moves,sum=l=>l.reduce((a,e)=>a+e.ms,0),at=l=>l.slice(0,6).map(e=>mmss(e.at)).join(', ')+(l.length>6?'…':'');
 const touched=Object.keys(c).length+Object.keys(mv).length>0;
 out.push(`Sesión del ${new Date(d.t0).toLocaleString('es-CL',{dateStyle:'medium',timeStyle:'short'})}`);
 out.push(`Duración: ${mmss(d.end-d.t0)} · micrófono escuchando: ${mmss(d.micMs)}`);
 out.push('','MÚSICA (estimada por micrófono)');
 if(d.bpm.length){const vals=d.bpm.map(x=>x.v).sort((a,b)=>a-b),keys=Object.entries(d.keys).sort((a,b)=>b[1]-a[1]).slice(0,3).map(k=>k[0]);
  out.push(`BPM: empezó en ${d.bpm[0].v}, terminó en ${d.bpm[d.bpm.length-1].v} (entre ${vals[0]} y ${vals[vals.length-1]})`);
  if(keys.length)out.push(`Tonos más presentes: ${keys.join(', ')}`);
 }else out.push('Sin lecturas de BPM.');
 if(d.tracks.length){out.push('Temas que marcaste:');d.tracks.forEach(t=>out.push(`  ${mmss(t.at)}  ${t.title}${t.bpm?' · '+Math.round(t.bpm)+' BPM':''}${t.cam?' · '+t.cam:''}`));}
 out.push('','TUS MANOS (FLX4)');
 if(!touched)out.push('No llegó ningún mensaje de la controladora. Si la usaste, revisa que DECKS la muestre conectada.');
 else{
  const n=(k,t)=>c[k]?`${t} ${c[k]}`:'';
  out.push([n('load','cargas'),n('play','play'),n('cue','cue'),n('hotcue','hot cues'),n('loop','loops'),n('sync','sync'),n('beatjump','beat jump'),n('padfx','pad FX'),n('beatfx','beat FX'),n('sampler','sampler'),n('audifono','CUE de audífonos')].filter(Boolean).join(' · ')||'Sin botones.');
  out.push('Movimientos: '+(['fader','crossfader','eq','filtro','tempo','trim'].filter(k=>mv[k]).map(k=>`${k} ${mv[k]}`).join(' · ')||'ninguno'));
  out.push(d.bass.length?`Dos bajos a la vez: ${d.bass.length} vez/veces, ${mmss(sum(d.bass))} en total (en ${at(d.bass)})`:'Dos bajos a la vez: no se detectó.');
  if(d.trim.length)out.push(`TRIM muy alto: ${d.trim.length} vez/veces (en ${at(d.trim)})`);
  const timed=d.entries.filter(e=>e.off!=null),good=timed.filter(e=>Math.abs(e.off)<=2);
  out.push(`Entradas de canal (fader desde abajo): ${d.entries.length}`+(timed.length?` · ${good.length} de ${timed.length} al empezar una frase`:''));
 }
 const tip=[];
 if(touched){
  if(d.bass.length)tip.push('Antes de subir el segundo canal, baja su LOW; cambia los bajos de golpe al empezar una frase.');
  if(d.trim.length)tip.push('Baja un poco el TRIM y sube el MASTER si te falta volumen.');
  const timed=d.entries.filter(e=>e.off!=null);
  if(timed.length&&timed.filter(e=>Math.abs(e.off)<=2).length<timed.length/2)tip.push('Espera el “cambio de frase en 0” para subir el canal nuevo.');
  if(d.entries.length&&!timed.length)tip.push('Usa “Marcar el 1” para que el informe diga si entras a tiempo de frase.');
  if(d.entries.length&&!c.audifono)tip.push('No usaste el CUE de audífonos: pre-escucha el tema antes de subirlo.');
 }
 if(!d.micMs)tip.push('Pulsa “Escuchar” para registrar BPM y tono.');
 if(tip.length){out.push('','PARA LA PRÓXIMA');tip.slice(0,3).forEach(t=>out.push('• '+t));}
 out.push('','Este informe no puede juzgar cómo sonó la mezcla: graba en rekordbox y escúchala.');
 return out.join('\n');
}
const core={makeLog,report,worth};
if(typeof module!=='undefined'&&module.exports){module.exports=core;return;}

/* ---------- guardado y pantalla ---------- */
const KEY='dj_assist_log';
const all=()=>{try{const v=JSON.parse(localStorage.getItem(KEY));return Array.isArray(v)?v:[];}catch(e){return [];}};
function save(d){const l=all().filter(x=>x.t0!==d.t0);l.unshift(d);try{localStorage.setItem(KEY,JSON.stringify(l.slice(0,20)));}catch(e){}}
let log=null,auto=0;
function show(i){
 const list=all();let m=document.getElementById('mLog');
 if(!m){m=document.createElement('div');m.className='modal';m.id='mLog';document.body.appendChild(m);m.addEventListener('click',e=>{if(e.target===m||e.target.hasAttribute('data-close'))m.classList.remove('open');});}
 m.innerHTML=`<div class="mbox"><h2>📋 Informe de sesión<button class="x" data-close>✕</button></h2>
 ${list.length>1?`<select class="in" id="logSel" aria-label="Sesión">${list.map((d,k)=>`<option value="${k}">${new Date(d.t0).toLocaleString('es-CL',{dateStyle:'medium',timeStyle:'short'})} · ${mmss(d.end-d.t0)}</option>`).join('')}</select>`:''}
 <pre class="logtxt" id="logTxt"></pre>
 <div class="brow"><button class="btn" id="logCopy">Copiar</button><button class="btn" id="logFile">Guardar como archivo</button><button class="btn acc" data-close>Listo</button></div></div>`;
 const q=s=>m.querySelector(s);let text='';
 const paint=k=>{text=list[k]?report(list[k]):'Todavía no hay sesiones registradas. Entra al Asistente RB y mezcla un rato.';q('#logTxt').textContent=text;};
 paint(i||0);
 if(q('#logSel'))q('#logSel').onchange=e=>paint(+e.target.value);
 q('#logCopy').onclick=()=>{const done=()=>{q('#logCopy').textContent='✓ Copiado';};navigator.clipboard.writeText(text).then(done,()=>{const r=document.createRange();r.selectNodeContents(q('#logTxt'));getSelection().removeAllRanges();getSelection().addRange(r);});};
 q('#logFile').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download='decks-sesion.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);};
 m.classList.add('open');
}
window.SESSION={
 start(){log=makeLog(Date.now());clearInterval(auto);auto=setInterval(()=>{if(log){const s=log.snapshot(Date.now());if(worth(s))save(s);}},30000);},
 midi(msg){if(log)log.midi(msg,Date.now());},
 tick(m){if(log)log.tick(Date.now(),m);},
 one(){if(log)log.one(Date.now());},
 track(t){if(log&&t)log.track(t,Date.now());},
 end(quietly){if(!log)return;clearInterval(auto);const d=log.finish(Date.now());log=null;if(!worth(d))return;save(d);if(!quietly)show(0);},
 show
};
addEventListener('beforeunload',()=>window.SESSION.end(true));
function init(){
 const b=document.createElement('button');b.className='hb';b.id='btnLog';b.textContent='📋';b.title='Informes de sesión del asistente';b.setAttribute('aria-label','Informes de sesión');b.onclick=()=>show(0);
 const box=document.querySelector('.hbtns'),ref=document.getElementById('btnAssist');if(box)box.insertBefore(b,ref?ref.nextSibling:box.firstChild);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
