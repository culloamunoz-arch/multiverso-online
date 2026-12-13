/* ================= ASISTENTE DE REKORDBOX =================
   Ventana angosta que acompaña a rekordbox:
   - mira lo que haces en la FLX4 (solo escucha: no le envía nada),
   - oye por el micrófono del computador para estimar BPM, fase y tonalidad,
   - sugiere el siguiente tema desde tu biblioteca.
   DECKS no reproduce audio mientras está en este modo. El micrófono usa su propio
   contexto de audio y nada se graba ni sale del equipo. */
(function(){
'use strict';

/* ---------- análisis de audio (funciones puras, sin interfaz) ---------- */
const HOP=512;
function makeEar(sr){
 const rate=sr/HOP,LEN=Math.round(rate*12),env=new Float32Array(LEN);
 let w=0,n=0,lp=0,eL=0,eH=0,k=0,pL=0,pH=0,level=0,total=0;
 const a=1-Math.exp(-2*Math.PI*150/sr);
 return{rate,
  push(buf){
   for(let i=0;i<buf.length;i++){const x=buf[i];lp+=a*(x-lp);eL+=lp*lp;const h=x-lp;eH+=h*h;
    if(++k===HOP){
     const L=Math.log(1+1000*Math.sqrt(eL/HOP)),H=Math.log(1+1000*Math.sqrt(eH/HOP));
     env[w]=Math.max(0,L-pL)*1.5+Math.max(0,H-pH);pL=L;pH=H;
     level=Math.sqrt((eL+eH)/HOP);w=(w+1)%LEN;if(n<LEN)n++;total++;eL=eH=0;k=0;
    }}
  },
  get level(){return level;},
  get seconds(){return n/rate;},
  /* {bpm, conf 0-1, since: segundos desde el último golpe} o null si aún no hay ritmo claro */
  tempo(){
   if(n<rate*5)return null;
   const x=new Float32Array(n);let mean=0;
   for(let i=0;i<n;i++){x[i]=env[(w-n+i+LEN)%LEN];mean+=x[i];}
   mean/=n;let e0=0;for(let i=0;i<n;i++){x[i]-=mean;e0+=x[i]*x[i];}
   e0/=n;if(e0<1e-4)return null;
   const maxLag=Math.min(n-1,Math.ceil(rate*60/70*4)+2),ac=new Float32Array(maxLag+1);
   for(let l=Math.floor(rate*60/180)-2;l<=maxLag;l++){let s=0;for(let i=l;i<n;i++)s+=x[i]*x[i-l];ac[l]=s/(n-l)/e0;}
   const at=l=>{const i=Math.floor(l),f=l-i;return i+1>maxLag?0:ac[i]*(1-f)+ac[i+1]*f;};
   let best=0,bpm=0;
   for(let b=70;b<=180;b+=0.25){const P=rate*60/b;
    const s=(at(P)+at(2*P)+at(3*P)+at(4*P))/4*Math.exp(-0.5*Math.pow(Math.log2(b/122)/0.6,2));
    if(s>best){best=s;bpm=b;}}
   if(best<0.08)return null;
   // afinar con el pico del cuarto múltiplo: cuatro veces más resolución
   const P4=rate*60/bpm*4;let pk=Math.round(P4);
   for(let l=Math.floor(P4)-3;l<=Math.ceil(P4)+3;l++)if(l>1&&l<maxLag&&ac[l]>ac[pk])pk=l;
   if(pk>1&&pk<maxLag){const y0=ac[pk-1],y1=ac[pk],y2=ac[pk+1],den=y0-2*y1+y2,d=den?Math.max(-0.5,Math.min(0.5,0.5*(y0-y2)/den)):0;const fine=rate*60*4/(pk+d);if(Math.abs(fine-bpm)<2.5)bpm=fine;}
   // fase: el peine que mejor calza con los últimos golpes
   const P=rate*60/bpm;let ph=0,pv=-1e9;
   for(let o=0;o<P;o++){let s=0;for(let j=0;j<12;j++){const i=Math.round(n-1-o-j*P);if(i<0)break;s+=x[i];}if(s>pv){pv=s;ph=o;}}
   return{bpm,conf:Math.min(1,best/0.5),since:ph/rate};
  },
  get frames(){return total;}
 };
}
/* Tonalidad: perfiles de Krumhansl sobre el cromagrama; devuelve Camelot */
const MAJ=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
const MIN=[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
const camOf=(pc,minor)=>{let n=((minor?8+7*(pc-9):8+7*pc)%12+12)%12;if(n===0)n=12;return n+(minor?'A':'B');};
function addChroma(chroma,db,sr,fftSize){
 for(let i=1;i<db.length;i++){const f=i*sr/fftSize;if(f<55)continue;if(f>2000)break;
  if(db[i]<-80||db[i]<db[i-1]||db[i]<db[i+1])continue; // solo picos
  const pc=((Math.round(12*Math.log2(f/261.6256))%12)+12)%12;chroma[pc]+=Math.pow(10,db[i]/20);}
}
function keyOf(chroma){
 const sum=chroma.reduce((a,b)=>a+b,0);if(!sum)return null;
 const corr=(p,shift)=>{let mx=0,my=0;for(let i=0;i<12;i++){mx+=chroma[i];my+=p[i];}mx/=12;my/=12;let s=0,a=0,b=0;
  for(let i=0;i<12;i++){const x=chroma[(i+shift)%12]-mx,y=p[i]-my;s+=x*y;a+=x*x;b+=y*y;}return s/Math.sqrt(a*b||1);};
 const all=[];for(let pc=0;pc<12;pc++){all.push({s:corr(MAJ,pc),cam:camOf(pc,false)});all.push({s:corr(MIN,pc),cam:camOf(pc,true)});}
 all.sort((a,b)=>b.s-a.s);
 return{cam:all[0].cam,sure:all[0].s>0.6&&all[0].s-all[1].s>0.04};
}
const core={makeEar,addChroma,keyOf,camOf,HOP};
if(typeof module!=='undefined'&&module.exports){module.exports=core;return;}

/* ---------- interfaz ---------- */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSget=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}};
const LSset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const S={on:false,pin:LSget('dj_assist_pin',true),mic:null,bpm:0,conf:0,cam:'',camSure:false,track:null,one:0,q:'',
 shift:[false,false],val:{},feed:[],timers:[]};

const SHIFT_HELP=[
 ['CUE','ir al inicio del tema'],['BEAT SYNC','cambiar rango de tempo'],['◀ / ▶ CALL','borrar / guardar cue o loop'],
 ['4 BEAT/EXIT','activar / soltar el loop guardado'],['LOAD 1','temas relacionados'],['LOAD 2','vista de biblioteca'],
 ['Girar BROWSE','zoom de la onda'],['Pulsar BROWSE','abrir carpeta'],['🎧 CUE canal','Tap BPM'],['SMART CFX','elegir preset'],
 ['BEAT ◀ / ▶','BPM automático / tap'],['FX SELECT','efecto anterior'],['BEAT FX ON','Release FX'],['Pads Hot Cue','borrar hot cue'],['Pads Sampler','detener']];

/* traduce cada mensaje de la FLX4 a algo legible; no envía nada de vuelta */
function onMidi(data){
 const [st,d1,d2=0]=data,type=st&0xF0,ch=st&0x0F,press=type===0x90&&d2>0;
 if(type===0x90||type===0x80){
  if(ch<=1){
   if(d1===0x3F){S.shift[ch]=press;draw.shift();return;}
   if(!press)return;const D=ch?'Deck 2':'Deck 1';
   const m={0x0B:'PLAY / PAUSA',0x0C:'CUE',0x48:'SHIFT+CUE · al inicio',0x58:'BEAT SYNC',0x60:'SHIFT+SYNC · rango de tempo',0x10:'LOOP IN',0x11:'LOOP OUT',0x4D:'4 BEAT / EXIT',0x50:'SHIFT+4 BEAT · loop guardado',0x51:'CALL ◀',0x53:'CALL ▶',0x3E:'SHIFT+CALL ◀ · borrar',0x3D:'SHIFT+CALL ▶ · guardar',0x54:'🎧 CUE',0x68:'SHIFT+🎧 · Tap BPM'}[d1];
   if(m)log(D+': '+m);return;}
  if(!press)return;
  if(ch===6){const m={0x46:'LOAD → Deck 1',0x47:'LOAD → Deck 2',0x68:'SHIFT+LOAD 1 · relacionados',0x7A:'SHIFT+LOAD 2 · biblioteca',0x41:'BROWSE pulsado',0x42:'SHIFT+BROWSE · carpeta'}[d1];if(m){if(d1===0x46||d1===0x47)loaded();log(m);}return;}
  if(ch>=7&&ch<=10){const D=ch<=8?'Deck 1':'Deck 2',sh=ch===8||ch===10,g={0:'HOT CUE',0x10:'PAD FX',0x20:'BEAT JUMP',0x30:'SAMPLER',0x60:'BEAT LOOP'}[d1&0x70];if(g)log(`${D}: ${sh?'SHIFT+':''}${g} ${(d1&7)+1}`);return;}
  if((ch===4||ch===5)&&d1===0x47)log('BEAT FX ON/OFF');
  return;}
 if(type!==0xB0)return;
 const v=d2/127;
 if(ch<=1){const i=ch+1;
  if(d1===0x00)S.val['tempo'+i]=v;else if(d1===0x13)S.val['fader'+i]=v;else if(d1===0x04)S.val['trim'+i]=v;else if(d1===0x0F)S.val['low'+i]=v;else return;
 }else if(ch===6&&d1===0x1F)S.val.xf=v;else return;
 draw.tips();
}
function tips(){
 const v=S.val,out=[];
 const open=i=>v['fader'+i]!=null&&v['fader'+i]>0.6&&!(v.xf!=null&&(i===1?v.xf>0.9:v.xf<0.1));
 if(open(1)&&open(2)&&v.low1!=null&&v.low2!=null&&v.low1>0.4&&v.low2>0.4)out.push(['bad','Dos bajos a la vez: baja el LOW de uno de los canales.']);
 if(v.trim1>0.85||v.trim2>0.85)out.push(['warn','TRIM muy alto: revisa que el medidor no llegue al rojo.']);
 return out;
}
function log(t){S.feed.unshift(t);S.feed.length=Math.min(S.feed.length,5);draw.feed();}
/* al cargar un tema nuevo en rekordbox, lo detectado antes ya no vale para sugerir */
function loaded(){log('Cuando suene el tema nuevo, márcalo abajo para afinar las sugerencias.');}

/* ---------- micrófono ---------- */
async function micList(){
 try{const l=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'),sel=$('#asDev');if(!sel)return;
  const cur=LSget('dj_assist_mic','');
  sel.innerHTML='<option value="">Micrófono por defecto</option>'+l.filter(d=>d.deviceId!=='default').map((d,i)=>`<option value="${esc(d.deviceId)}"${d.deviceId===cur?' selected':''}>${esc(d.label||'Micrófono '+(i+1))}</option>`).join('');}catch(e){}
}
async function micStart(){
 micStop();const status=t=>{const e=$('#asStatus');if(e)e.textContent=t;};
 status('Pidiendo permiso para el micrófono…');
 try{
  if(window.DECKSNATIVE&&DECKSNATIVE.micAccess&&!(await DECKSNATIVE.micAccess()))throw new Error('denegado');
  const id=LSget('dj_assist_mic','');
  const audio={echoCancellation:false,noiseSuppression:false,autoGainControl:false};if(id)audio.deviceId={ideal:id};
  const stream=await navigator.mediaDevices.getUserMedia({audio});
  if(!S.on){stream.getTracks().forEach(t=>t.stop());return;}
  const ac=new AudioContext(),src=ac.createMediaStreamSource(stream);
  const ear=makeEar(ac.sampleRate),sp=ac.createScriptProcessor(1024,1,1),mute=ac.createGain(),an=ac.createAnalyser();
  mute.gain.value=0;an.fftSize=8192;an.smoothingTimeConstant=0;
  sp.onaudioprocess=e=>ear.push(e.inputBuffer.getChannelData(0));
  src.connect(sp);sp.connect(mute);mute.connect(ac.destination);src.connect(an);
  S.mic={stream,ac,ear,an,nodes:[src,sp],chroma:new Float32Array(12),db:new Float32Array(an.frequencyBinCount),hist:[],beatAt:0};
  S.timers=[setInterval(analyse,700),setInterval(chromaTick,200),setInterval(pulseTick,40)];
  status('Escuchando… el BPM aparece en unos segundos.');$('#asMic').textContent='⏹ Dejar de escuchar';micList();
 }catch(e){status('No pude usar el micrófono. Revisa el permiso en Configuración del Sistema → Privacidad y seguridad → Micrófono.');}
}
function micStop(){
 S.timers.forEach(clearInterval);S.timers=[];
 if(S.mic){S.mic.stream.getTracks().forEach(t=>t.stop());S.mic.nodes.forEach(n=>{n.onaudioprocess=null;n.disconnect();});S.mic.ac.close().catch(()=>{});S.mic=null;}
 S.bpm=0;S.conf=0;S.cam='';const b=$('#asMic');if(b)b.textContent='🎤 Escuchar';
}
function chromaTick(){
 const m=S.mic;if(!m)return;if(m.ear.level<0.004)return;
 m.an.getFloatFrequencyData(m.db);for(let i=0;i<12;i++)m.chroma[i]*=0.985;addChroma(m.chroma,m.db,m.ac.sampleRate,m.an.fftSize);
}
function analyse(){
 const m=S.mic;if(!m)return;const st=$('#asStatus');
 const quiet=m.ear.level<0.004,r=quiet?null:m.ear.tempo();
 if(r){m.hist.push(r.bpm);if(m.hist.length>7)m.hist.shift();const s=m.hist.slice().sort((a,b)=>a-b);S.bpm=s[s.length>>1];S.conf=r.conf;m.beatAt=m.ac.currentTime-r.since;}
 else{S.conf=0;if(quiet){m.hist.length=0;S.bpm=0;}}
 const k=keyOf(m.chroma);S.cam=k?k.cam:'';S.camSure=!!(k&&k.sure);
 if(st)st.textContent=quiet?'No oigo música: sube un poco los parlantes o elige otro micrófono.':!S.bpm?'Escuchando…':S.conf<0.4?'Señal débil: el BPM puede fallar.':'Escuchando. Valores estimados por micrófono.';
 draw.now();draw.sug();
}
function pulseTick(){
 const m=S.mic,dot=$('#asDot'),lv=$('#asLevel');if(!m||!dot)return;
 lv.style.width=Math.min(100,m.ear.level*400)+'%';
 let on=false;if(S.bpm){const P=60/S.bpm,ph=(((m.ac.currentTime-m.beatAt)%P)+P)%P;on=ph<0.1;}
 dot.classList.toggle('on',on);
 const ph=$('#asPhrase');if(!ph)return;
 if(!S.one){ph.textContent='Pulsa “Marcar el 1” al empezar una frase.';ph.className='as-phrase';return;}
 if(!S.bpm){ph.textContent='Esperando el BPM…';return;}
 const beats=Math.floor((performance.now()-S.one)/1000*S.bpm/60),left=Math.ceil((32-beats%32)/4);
 ph.textContent=`Compás ${Math.floor(beats%32/4)+1}.${beats%4+1} de 8 · cambio de frase en ${left}`;
 ph.className='as-phrase'+(left<=2?' soon':'');
}

/* ---------- sugerencias ---------- */
const lib=()=>window.PULSE&&PULSE.lib?PULSE.lib():[];
function suggestions(){
 const t=S.track,bpm=S.bpm||(t&&t.bpm)||0,cam=(t&&t.cam)||S.cam;if(!bpm)return null;
 const out=[];
 for(const it of lib()){
  if(!it.bpm||(t&&it.id===t.id))continue;if(it.demo)continue;
  let r=bpm/it.bpm;if(r>1.4)r/=2;else if(r<0.71)r*=2;const dp=Math.abs(r-1)*100;if(dp>6)continue;
  const cs=cam&&it.cam&&window.PULSE?PULSE.camScore(cam,it.cam):null;if(cs&&cs.s<60&&(t||S.camSure))continue;
  out.push({it,dp,sc:(cs?cs.s:55)*0.6+(100-dp*12)*0.4});
 }
 return out.sort((a,b)=>b.sc-a.sc).slice(0,6);
}

/* ---------- pintado ---------- */
const draw={
 now(){const b=$('#asBpm');if(!b)return;b.textContent=S.bpm?S.bpm.toFixed(1):'—';b.classList.toggle('dim',S.conf<0.4);
  $('#asKey').textContent=S.cam?S.cam+(S.camSure?'':' ?'):'—';},
 shift(){const e=$('#asShift');if(!e)return;const on=S.shift[0]||S.shift[1];e.classList.toggle('held',on);if(on)e.open=true;},
 feed(){const e=$('#asFeed');if(e)e.innerHTML=S.feed.length?S.feed.map(t=>`<li>${esc(t)}</li>`).join(''):'<li class="mut">Toca un botón de la FLX4.</li>';},
 tips(){const e=$('#asTips');if(e)e.innerHTML=tips().map(([c,t])=>`<p class="${c}">${esc(t)}</p>`).join('');},
 track(){const e=$('#asTrack');if(!e)return;const q=S.q.trim().toLowerCase();
  const hits=q?lib().filter(i=>!i.demo&&((i.title||'')+' '+(i.artist||'')).toLowerCase().includes(q)).slice(0,5):[];
  e.innerHTML=(S.track?`<p class="as-cur">▶ ${esc(S.track.title)} <small>${S.track.bpm?Math.round(S.track.bpm)+' BPM':''} ${esc(S.track.cam||'')}</small> <button data-clear aria-label="Quitar">✕</button></p>`:'')+
   hits.map(i=>`<button class="as-trk" data-id="${esc(i.id)}"><b>${esc(i.title)}</b><small>${esc(i.artist||'')}</small></button>`).join('');},
 sug(){const e=$('#asSug');if(!e)return;const s=suggestions();
  if(!lib().some(i=>!i.demo)){e.innerHTML='<p class="mut">Vuelve a DECKS y agrega tu carpeta de música para recibir sugerencias.</p>';return;}
  if(!s){e.innerHTML='<p class="mut">Escucha o marca un tema para ver sugerencias.</p>';return;}
  e.innerHTML=s.length?s.map(({it,dp})=>`<div class="as-trk"><b>${esc(it.title)}</b><small>${esc(it.artist||'')} · ${it.bpm.toFixed(0)} BPM ${dp<0.5?'(igual)':'±'+dp.toFixed(1)+'%'} · ${esc(it.cam||'?')}</small></div>`).join(''):'<p class="mut">Nada calza por tempo y tonalidad.</p>';}
};
function build(){
 let p=$('#assist');if(p)return p;
 p=document.createElement('section');p.id='assist';p.setAttribute('aria-label','Asistente de rekordbox');
 p.innerHTML=`<div class="as-top"><b>Asistente · rekordbox</b>${window.DECKSNATIVE&&DECKSNATIVE.assistWindow?'<button id="asPin" title="Mantener siempre encima">📌</button>':''}<button id="asExit" class="as-exit">⏏ Volver a DECKS</button></div>
 <div class="as-now"><div><span id="asBpm">—</span><small>BPM</small></div><div><span id="asKey">—</span><small>TONO</small></div><i id="asDot"></i></div>
 <div class="as-meter"><i id="asLevel"></i></div>
 <div class="as-row"><button id="asMic" class="as-main">🎤 Escuchar</button><select id="asDev" aria-label="Micrófono"></select></div>
 <p id="asStatus" class="mut">Pon la música por los parlantes y pulsa Escuchar.</p>
 <div class="as-row"><button id="asOne">Marcar el 1</button><p id="asPhrase" class="as-phrase"></p></div>
 <div id="asTips"></div>
 <h3>¿Qué tema está sonando?</h3><input id="asQ" placeholder="🔎 Buscar en tu biblioteca"><div id="asTrack"></div>
 <h3>Siguiente tema</h3><div id="asSug"></div>
 <h3>Tu FLX4</h3><ul id="asFeed"></ul>
 <details id="asShift"><summary>Funciones con SHIFT en rekordbox</summary><dl>${SHIFT_HELP.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></details>`;
 document.body.appendChild(p);
 $('#asExit',p).onclick=exit;$('#asMic',p).onclick=()=>S.mic?micStop():micStart();
 $('#asOne',p).onclick=()=>{S.one=performance.now();if(S.mic)pulseTick();};
 $('#asDev',p).onchange=e=>{LSset('dj_assist_mic',e.target.value);if(S.mic)micStart();};
 $('#asQ',p).oninput=e=>{S.q=e.target.value;draw.track();};
 $('#asTrack',p).onclick=e=>{if(e.target.closest('[data-clear]'))S.track=null;else{const b=e.target.closest('[data-id]');if(!b)return;S.track=lib().find(i=>i.id===b.dataset.id)||null;S.q='';$('#asQ',p).value='';}draw.track();draw.sug();};
 const pin=$('#asPin',p);if(pin){pin.classList.toggle('on',S.pin);pin.onclick=()=>{S.pin=!S.pin;LSset('dj_assist_pin',S.pin);pin.classList.toggle('on',S.pin);DECKSNATIVE.assistWindow({on:true,pin:S.pin});};}
 return p;
}

/* ---------- entrar y salir ---------- */
function enter(){
 if(S.on)return;
 const au=window.PULSE&&PULSE._auto;if(au&&au.on){if(typeof toast==='function')toast('Primero detén el AUTO MIX',2200);return;}
 try{[A,B].forEach(d=>{if(d.playing)d.togglePlay();});}catch(e){}
 S.on=true;S.shift=[false,false];S.val={};S.feed=[];S.one=0;
 build();document.body.classList.add('assist');
 draw.now();draw.feed();draw.tips();draw.track();draw.sug();micList();
 try{if(ctx&&ctx.state==='running')ctx.suspend();}catch(e){}
 if(window.DECKSNATIVE&&DECKSNATIVE.assistWindow)DECKSNATIVE.assistWindow({on:true,pin:S.pin});
}
function exit(){
 if(!S.on)return;S.on=false;micStop();document.body.classList.remove('assist');
 if(window.DECKSNATIVE&&DECKSNATIVE.assistWindow)DECKSNATIVE.assistWindow({on:false});
 try{if(ctx)ctx.resume();}catch(e){}
 // las luces de la FLX4 quedaron en manos de rekordbox: volver a enviarlas
 const M=window.PULSE&&PULSE._MIDI;if(M)M.led={};
 if(window.SIZE)setTimeout(SIZE.fit,300);
}
function init(){
 const hb=document.createElement('button');hb.className='hb';hb.id='btnAssist';hb.textContent='🎧 Asistente RB';hb.title='Asistente para usar al lado de rekordbox';hb.onclick=enter;
 const box=$('.hbtns');if(box)box.insertBefore(hb,box.firstChild);
 // en este modo el teclado no debe disparar los decks ocultos
 window.addEventListener('keydown',e=>{if(!S.on)return;e.stopPropagation();if(e.key==='Escape')exit();},true);
}
window.ASSIST={get on(){return S.on;},enter,exit,midi:onMidi};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
