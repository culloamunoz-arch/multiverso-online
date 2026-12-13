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
 let w=0,n=0,lp=0,eL=0,eH=0,k=0,pL=0,pH=0,level=0,total=0,peak=0,clip=0;
 const decay=Math.exp(-HOP/sr/2); // el nivel cae en unos 2 s: el silencio entre bombos no cuenta como silencio
 const a=1-Math.exp(-2*Math.PI*150/sr);
 return{rate,
  push(buf){
   clip=Math.max(0,clip-1);for(let i=0;i<buf.length;i++)if(Math.abs(buf[i])>0.98){clip=40;break;}
   for(let i=0;i<buf.length;i++){const x=buf[i];lp+=a*(x-lp);eL+=lp*lp;const h=x-lp;eH+=h*h;
    if(++k===HOP){
     level=Math.sqrt((eL+eH)/HOP);peak=Math.max(level,peak*decay);
     const g=peak>0?Math.min(2000,0.25/peak):0; // iguala el volumen antes de buscar golpes
     const L=Math.log(1+40*g*Math.sqrt(eL/HOP)),H=Math.log(1+40*g*Math.sqrt(eH/HOP));
     env[w]=Math.max(0,L-pL)*1.5+Math.max(0,H-pH);pL=L;pH=H;
     w=(w+1)%LEN;if(n<LEN)n++;total++;eL=eH=0;k=0;
    }}
  },
  get level(){return peak;},
  get clipping(){return clip>0;},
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
/* Tonalidad: se toman los picos del espectro, se llevan a las 12 notas y se comparan
   con un perfil de tríada. Probado con temas reales: 40 de 60 exactos (antes 29). */
const MAJ=[1,0,.3,0,.8,.3,0,.9,0,.3,0,.3];
const MIN=[1,0,.3,.8,0,.3,0,.9,.3,0,.5,.1];
const camOf=(pc,minor)=>{let n=((minor?8+7*(pc-9):8+7*pc)%12+12)%12;if(n===0)n=12;return n+(minor?'A':'B');};
function addChroma(chroma,db,sr,fftSize){
 const hi=Math.ceil(2000*fftSize/sr),m=new Float32Array(hi+21);
 for(let i=0;i<m.length&&i<db.length;i++)m[i]=db[i]>-120?Math.pow(10,db[i]/20):0;
 const frame=new Float32Array(12);
 for(let i=Math.max(1,Math.floor(55*fftSize/sr));i<hi;i++){
  if(m[i]<=m[i-1]||m[i]<m[i+1])continue;
  let md=0,c=0;for(let j=Math.max(1,i-20);j<i+20;j++){md+=m[j];c++;}if(m[i]<md/c*1.8)continue; // solo picos que sobresalen
  const x=Math.log(m[i-1]+1e-12),y=Math.log(m[i]+1e-12),z=Math.log(m[i+1]+1e-12),d=0.5*(x-z)/(x-2*y+z||1),f=(i+d)*sr/fftSize;
  if(f<55||f>2000)continue;
  const st=12*Math.log2(f/261.6256),r=Math.round(st);frame[((r%12)+12)%12]+=m[i]*Math.pow(Math.cos(Math.PI*(st-r)),2);
 }
 const mx=Math.max(...frame);if(mx>0)for(let i=0;i<12;i++)chroma[i]+=frame[i]/mx;
}
function keyOf(chroma){
 const sum=chroma.reduce((a,b)=>a+b,0);if(!sum)return null;
 const corr=(p,shift)=>{let mx=0,my=0;for(let i=0;i<12;i++){mx+=chroma[i];my+=p[i];}mx/=12;my/=12;let s=0,a=0,b=0;
  for(let i=0;i<12;i++){const x=chroma[(i+shift)%12]-mx,y=p[i]-my;s+=x*y;a+=x*x;b+=y*y;}return s/Math.sqrt(a*b||1);};
 const all=[];for(let pc=0;pc<12;pc++){all.push({s:corr(MAJ,pc),cam:camOf(pc,false)});all.push({s:corr(MIN,pc),cam:camOf(pc,true)});}
 all.sort((a,b)=>b.s-a.s);
 return{cam:all[0].cam,sure:all[0].s>0.5&&all[0].s-all[1].s>0.05};
}
/* "Am", "Ebm", "Dmaj", "8A" → código Camelot */
const NOTES={C:0,'C#':1,DB:1,D:2,'D#':3,EB:3,E:4,F:5,'F#':6,GB:6,G:7,'G#':8,AB:8,A:9,'A#':10,BB:10,B:11};
function toCam(k){
 k=String(k||'').trim();if(/^(1[0-2]|[1-9])[ABab]$/.test(k))return k.toUpperCase();
 const m=/^([A-Ga-g](?:#|b|♯|♭)?)\s*(m|min|minor|maj|major)?$/.exec(k);if(!m)return'';
 const pc=NOTES[m[1].replace('♯','#').replace('♭','b').toUpperCase()];return pc==null?'':camOf(pc,m[2]==='m'||m[2]==='min'||m[2]==='minor');
}
/* ---------- siguiente tema ---------- */
/* relación armónica en la rueda Camelot, vista desde el tema que suena */
function keyMove(a,b){
 if(!a||!b)return null;const n=parseInt(a),m=parseInt(b),d=(m-n+12)%12,same=a.slice(-1)===b.slice(-1);
 if(d===0)return same?'igual':'relativo';
 if(same){if(d===1)return'sube1';if(d===11)return'baja1';if(d===2||d===7)return'impulso';}
 return'choca';
}
const KEYSCORE={ // qué tan bien sirve cada relación según lo que se busca
 keep:{igual:100,relativo:90,sube1:80,baja1:80},
 up:{sube1:100,impulso:90,igual:80,relativo:65},
 down:{baja1:100,relativo:90,igual:80}};
/* cur={bpm,cam,energy,folder,id}; mode 'down' | 'keep' | 'up' */
function rankNext(list,cur,mode,limit=6){
 if(!cur||!cur.bpm)return[];const out=[];
 for(const it of list){
  if(!it.bpm||it.id===cur.id)continue;
  let b=it.bpm;const r=cur.bpm/b;if(r>1.4)b*=2;else if(r<0.71)b/=2;
  const d=(b-cur.bpm)/cur.bpm*100; // + el candidato es más rápido
  if(Math.abs(d)>6)continue;
  if(mode==='up'&&d<-1)continue;if(mode==='down'&&d>1)continue;if(mode==='keep'&&Math.abs(d)>3)continue;
  const mv=keyMove(cur.cam,it.cam),ks=mv==null?40:KEYSCORE[mode][mv];
  if(ks==null)continue;
  const ideal=mode==='up'?2:mode==='down'?-2:0;let sc=ks*0.55+Math.max(0,100-Math.abs(d-ideal)*18)*0.3;
  if(cur.energy&&it.energy){const e=it.energy-cur.energy;
   if(mode==='up'&&e<0)continue;if(mode==='down'&&e>0)continue;if(mode==='keep'&&Math.abs(e)>1)continue;
   sc+=(100-Math.abs(e-(mode==='up'?1:mode==='down'?-1:0))*30)*0.15;}else sc+=7;
  if(cur.folder&&it.folder===cur.folder)sc+=4;
  out.push({it,d,mv,sc});
 }
 // sin repetidos (mismo tema en carpetas duplicadas) y como mucho dos por carpeta, para variar
 const seen=new Set(),per={},pick=[],key=t=>((t.artist||'')+'|'+(t.title||t.id)).toLowerCase();
 if(cur.title)seen.add(key(cur));
 for(const c of out.sort((a,b)=>b.sc-a.sc||String(a.it.folder).localeCompare(String(b.it.folder),'es',{numeric:true}))){
  const k=key(c.it),f=c.it.folder;if(seen.has(k)||per[f]>=2)continue;seen.add(k);per[f]=(per[f]||0)+1;pick.push(c);if(pick.length>=limit)break;}
 return pick;
}
/* ---------- parte del tema que suena ---------- */
/* bars: [{low,full,top}] por compás, del más antiguo al actual. Es una estimación por energía. */
function liveSection(bars){
 if(!bars.length)return null;
 const ref=k=>{const s=bars.map(b=>b[k]).sort((a,b)=>a-b);return s[Math.floor((s.length-1)*0.9)]||1e-9;};
 const lr=ref('low'),fr=ref('full'),tr=ref('top');
 const kind=b=>b.low/lr<0.4?'break':b.full/fr>=0.9&&b.low/lr>=0.8?'fuerte':'ritmo';
 const k=bars.map(kind),n=bars.length-1;
 if(k[n]==='break'){ // sin bombo: si ya lleva rato y los agudos crecen, viene el golpe
  if(k[n-1]==='break'&&k[n-2]==='break'&&bars[n].top/tr>bars[n-2].top/tr*1.15)return'subida';return'break';}
 // drop: energía plena que llega después de un break
 let i=n;while(i>0&&k[i]!=='break')i--;
 if(k[i]==='break'&&n-i<=16&&k[n]==='fuerte')return'drop';
 return'ritmo';
}
const core={makeEar,addChroma,keyOf,camOf,toCam,keyMove,rankNext,liveSection,HOP};
if(typeof module!=='undefined'&&module.exports){module.exports=core;return;}

/* ---------- interfaz: widget ---------- */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSget=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}};
const LSset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}};
const S={on:false,pin:LSget('dj_assist_pin',true),size:LSget('dj_assist_size','normal'),mode:LSget('dj_assist_mode','keep'),
 mic:null,bpm:0,conf:0,cam:'',camSure:false,track:null,one:0,q:'',shift:[false,false],val:{},feed:[],timers:[],lib:[],src:'',micMsg:'Micrófono apagado',beat:-1,bar:0,sec:'',map:null};
const MODES=[['down','▼ Bajar','Bajar energía'],['keep','● Mantener','Mantener energía'],['up','▲ Subir','Subir energía']];
const MOVE={igual:'mismo tono',relativo:'relativo',sube1:'sube 1',baja1:'baja 1',impulso:'impulso'};
const SIZES=[['mini','S','Mínimo'],['normal','M','Normal'],['full','L','Completo']];

const SHIFT_HELP=[
 ['CUE','ir al inicio del tema'],['BEAT SYNC','cambiar rango de tempo'],['◀ / ▶ CALL','borrar / guardar cue o loop'],
 ['4 BEAT/EXIT','activar / soltar el loop guardado'],['LOAD 1','temas relacionados'],['LOAD 2','vista de biblioteca'],
 ['Girar BROWSE','zoom de la onda'],['Pulsar BROWSE','abrir carpeta'],['🎧 CUE canal','Tap BPM'],['SMART CFX','elegir preset'],
 ['BEAT ◀ / ▶','BPM automático / tap'],['FX SELECT','efecto anterior'],['BEAT FX ON','Release FX'],['Pads Hot Cue','borrar hot cue'],['Pads Sampler','detener']];

/* traduce cada mensaje de la FLX4 a algo legible; no envía nada de vuelta */
function onMidi(data){
 if(window.SESSION)SESSION.midi(data);
 const [st,d1,d2=0]=data,type=st&0xF0,ch=st&0x0F,press=type===0x90&&d2>0;
 if(type===0x90||type===0x80){
  if(ch<=1){
   if(d1===0x3F){S.shift[ch]=press;draw.shift();return;}
   if(!press)return;const D=ch?'Deck 2':'Deck 1';
   const m={0x0B:'PLAY / PAUSA',0x0C:'CUE',0x48:'SHIFT+CUE · al inicio',0x58:'BEAT SYNC',0x60:'SHIFT+SYNC · rango de tempo',0x10:'LOOP IN',0x11:'LOOP OUT',0x4D:'4 BEAT / EXIT',0x50:'SHIFT+4 BEAT · loop guardado',0x51:'CALL ◀',0x53:'CALL ▶',0x3E:'SHIFT+CALL ◀ · borrar',0x3D:'SHIFT+CALL ▶ · guardar',0x54:'🎧 CUE',0x68:'SHIFT+🎧 · Tap BPM'}[d1];
   if(m)log(D+': '+m);return;}
  if(!press)return;
  if(ch===6){const m={0x46:'LOAD → Deck 1',0x47:'LOAD → Deck 2',0x68:'SHIFT+LOAD 1 · relacionados',0x7A:'SHIFT+LOAD 2 · biblioteca',0x41:'BROWSE pulsado',0x42:'SHIFT+BROWSE · carpeta'}[d1];if(m)log(m);return;}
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
 if(open(1)&&open(2)&&v.low1!=null&&v.low2!=null&&v.low1>0.4&&v.low2>0.4)out.push(['bad','Dos bajos: baja un LOW']);
 if(v.trim1>0.85||v.trim2>0.85)out.push(['warn','TRIM muy alto']);
 return out;
}
function log(t){S.feed.unshift(t);S.feed.length=Math.min(S.feed.length,4);draw.feed();}

/* ---------- biblioteca: carpeta y número de cada tema ---------- */
const stem=s=>String(s||'').split(/[\\/]/).pop().replace(/\.[^.]+$/,'').toLowerCase().trim();
const deckLib=()=>window.PULSE&&PULSE.lib?PULSE.lib().filter(i=>!i.demo):[];
/* número dentro de la carpeta: el que traiga el nombre del archivo, o su posición en orden alfabético */
function numbered(list){
 const by={};list.forEach(t=>(by[t.folder]=by[t.folder]||[]).push(t));
 Object.values(by).forEach(l=>{l.sort((a,b)=>a.file.localeCompare(b.file,'es',{numeric:true}));l.forEach((t,i)=>{const m=/^(\d{1,3})\s*[.)\-_ ]\s*\D/.exec(t.file);t.n=m?+m[1]:i+1;});});
 return list;
}
async function loadLib(){
 const energy={};deckLib().forEach(i=>{if(i.energy)energy[stem(i.title)]=i.energy;});
 let list=LSget('dj_rbxml',null),src='rekordbox (XML)';
 if(!list){
  src='';
  if(window.DECKSNATIVE&&DECKSNATIVE.libTags){
   try{const r=await DECKSNATIVE.libTags();if(r&&r.length){list=numbered(r.map(t=>({id:t.path,file:t.file,folder:t.folder,title:t.title,artist:t.artist,bpm:t.bpm,cam:toCam(t.key)})));src='etiquetas de tu carpeta';}}catch(e){}
  }
  if(!list){list=numbered(deckLib().map(i=>({id:i.id,file:i.title,folder:(i.crate||'Sin carpeta').split('/').pop(),title:i.title,artist:i.artist,bpm:i.bpm,cam:i.cam})));src=list.length?'análisis de DECKS':'';}
 }
 // completar lo que falte con el análisis de DECKS
 const an={};deckLib().forEach(i=>{an[stem(i.title)]=i;});
 list.forEach(t=>{const k=stem(t.file||t.title),a=an[k];if(a){if(!t.bpm)t.bpm=a.bpm;if(!t.cam)t.cam=a.cam;}if(energy[k])t.energy=energy[k];});
 S.lib=list;S.src=src;draw.all();
}
/* rekordbox → Archivo → Exportar colección en formato xml: trae BPM, tono y el orden real de cada lista */
function parseRekordbox(text){
 const x=new DOMParser().parseFromString(text,'text/xml');
 if(x.querySelector('parsererror')||!x.querySelector('DJ_PLAYLISTS'))throw new Error('No es un XML de rekordbox');
 const tr={};x.querySelectorAll('COLLECTION > TRACK').forEach(t=>{
  let file='';try{file=decodeURIComponent(t.getAttribute('Location')||'').split('/').pop();}catch(e){}
  tr[t.getAttribute('TrackID')]={id:'rb'+t.getAttribute('TrackID'),file:file||t.getAttribute('Name')||'',title:t.getAttribute('Name')||file,artist:t.getAttribute('Artist')||'',bpm:parseFloat(t.getAttribute('AverageBpm'))||0,cam:toCam(t.getAttribute('Tonality'))};});
 const used=new Set();
 x.querySelectorAll('PLAYLISTS NODE[Type="1"]').forEach(n=>{const name=n.getAttribute('Name');
  [...n.querySelectorAll(':scope > TRACK')].forEach((k,i)=>{const t=tr[k.getAttribute('Key')];if(t&&!used.has(t.id)){used.add(t.id);t.folder=name;t.n=i+1;}});});
 const rest=Object.values(tr).filter(t=>!used.has(t.id));rest.forEach((t,i)=>{t.folder='Colección';t.n=i+1;});
 return Object.values(tr);
}
function importXml(f){
 const msg=t=>{const e=$('#asSrc');if(e)e.textContent=t;};
 f.text().then(t=>{const l=parseRekordbox(t);if(!l.length)return msg('El XML no trae temas.');
  if(!LSset('dj_rbxml',l))return msg('El XML es demasiado grande para guardarlo.');loadLib();}).catch(e=>msg(e.message||'No pude leer el XML.'));
}

/* ---------- micrófono ---------- */
/* el micrófono del computador es el que oye los parlantes: la FLX4 y los agregados de rekordbox no sirven */
const badMic=l=>/flx4|ddj|aggregate|iphone/i.test(l);
async function pickMic(){
 const saved=LSget('dj_assist_mic','');let list=[];
 try{list=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId!=='default');}catch(e){}
 if(saved&&list.some(d=>d.deviceId===saved))return saved;
 const good=list.find(d=>/macbook|built-in|integrad|interno/i.test(d.label)&&!badMic(d.label))||list.find(d=>d.label&&!badMic(d.label));
 return good?good.deviceId:'';
}
async function micList(){
 try{const l=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId!=='default'),sel=$('#asDev');if(!sel)return;
  const cur=S.mic?S.mic.stream.getAudioTracks()[0].getSettings().deviceId:'';
  sel.innerHTML=l.map((d,i)=>`<option value="${esc(d.deviceId)}"${d.deviceId===cur?' selected':''}>${esc(d.label||'Micrófono '+(i+1))}</option>`).join('');}catch(e){}
}
let micTry=0;
async function micStart(){
 micStop();const me=++micTry;S.micMsg='Pidiendo permiso…';draw.mic();
 try{
  if(window.DECKSNATIVE&&DECKSNATIVE.micAccess&&!(await DECKSNATIVE.micAccess()))throw new Error('denegado');
  const audio={echoCancellation:false,noiseSuppression:false,autoGainControl:false};
  let stream=await navigator.mediaDevices.getUserMedia({audio});
  const id=await pickMic(); // los nombres solo aparecen después del permiso
  if(id&&stream.getAudioTracks()[0].getSettings().deviceId!==id){stream.getTracks().forEach(t=>t.stop());stream=await navigator.mediaDevices.getUserMedia({audio:{...audio,deviceId:{ideal:id}}});}
  if(!S.on||me!==micTry){stream.getTracks().forEach(t=>t.stop());return;}
  const ac=new AudioContext(),src=ac.createMediaStreamSource(stream);
  const ear=makeEar(ac.sampleRate),sp=ac.createScriptProcessor(1024,1,1),mute=ac.createGain(),an=ac.createAnalyser();
  mute.gain.value=0;an.fftSize=16384;an.smoothingTimeConstant=0;
  sp.onaudioprocess=e=>ear.push(e.inputBuffer.getChannelData(0));
  src.connect(sp);sp.connect(mute);mute.connect(ac.destination);src.connect(an);
  S.mic={stream,ac,ear,an,nodes:[src,sp],chroma:new Float32Array(12),db:new Float32Array(an.frequencyBinCount),hist:[],lost:0,beatAt:0,oneAt:null,manual:false,acc:{low:0,full:0,top:0,k:0},bars:[],hist2:[],name:stream.getAudioTracks()[0].label||'Micrófono'};
  S.beat=-1;S.bar=0;S.sec='';S.timers=[setInterval(analyse,700),setInterval(chromaTick,200),setInterval(pulseTick,60)];
  S.micMsg='Escuchando…';draw.mic();micList();
 }catch(e){S.micMsg='Sin permiso de micrófono: actívalo en Configuración → Privacidad → Micrófono';draw.mic();}
}
function micStop(){
 micTry++;S.timers.forEach(clearInterval);S.timers=[];
 if(S.mic){S.mic.stream.getTracks().forEach(t=>t.stop());S.mic.nodes.forEach(n=>{n.onaudioprocess=null;n.disconnect();});S.mic.ac.close().catch(()=>{});S.mic=null;}
 S.bpm=0;S.conf=0;S.cam='';S.micMsg='Micrófono apagado';
}
const QUIET=0.0008;
function chromaTick(){
 const m=S.mic;if(!m||m.ear.level<QUIET)return;
 m.an.getFloatFrequencyData(m.db);addBands(m);for(let i=0;i<12;i++)m.chroma[i]*=0.985;addChroma(m.chroma,m.db,m.ac.sampleRate,m.an.fftSize);
}
function analyse(){
 const m=S.mic;if(!m)return;
 const quiet=m.ear.level<QUIET,r=quiet?null:m.ear.tempo();
 if(r){m.hist.push(r.bpm);if(m.hist.length>9)m.hist.shift();const s=m.hist.slice().sort((a,b)=>a-b),med=s[s.length>>1];
  // un salto brusco y sostenido es un tema nuevo: empezar de cero
  if(m.hist.slice(-4).every(x=>Math.abs(x-med)>3)){m.hist=m.hist.slice(-4);m.chroma.fill(0);}
  S.bpm=m.hist.slice().sort((a,b)=>a-b)[m.hist.length>>1];S.conf=r.conf;m.beatAt=m.ac.currentTime-r.since;}
 else{S.conf=0;if(quiet){m.hist.length=0;S.bpm=0;m.chroma.fill(0);}else if(++m.lost>8){m.hist.length=0;S.bpm=0;}}
 if(r)m.lost=0;
 const k=S.bpm?keyOf(m.chroma):null;S.cam=k?k.cam:''; // sin pulso no hay música: no inventar un tonoS.camSure=!!(k&&k.sure);
 S.micMsg=m.ear.clipping?'Demasiado fuerte: el micrófono satura':quiet?'No llega sonido: sube los parlantes (con solo audífonos no oye)':!S.bpm?(m.ac.currentTime<9?'Escuchando… (unos 6 s)':'No oigo ritmo: sube la música'):S.conf<0.4?'Señal débil':'Oyendo bien';
 if(window.SESSION)SESSION.tick({mic:true,quiet,bpm:S.bpm,cam:S.camSure?S.cam:'',conf:S.conf});
 draw.now();draw.mic();if(!S.track){draw.sug();draw.maybe();}
}
function pulseTick(){
 const m=S.mic,dot=$('#asDot'),lv=$('#asLevel');if(!m||!dot)return;
 lv.style.width=Math.max(0,Math.min(100,(20*Math.log10(m.ear.level+1e-6)+66)*1.7))+'%';
 const bpm=(S.track&&S.track.bpm&&Math.abs(S.track.bpm-S.bpm)<2)?S.track.bpm:S.bpm;
 let on=false;if(bpm){const P=60/bpm,ph=(((m.ac.currentTime-m.beatAt)%P)+P)%P;on=ph<0.1;}
 dot.classList.toggle('on',on);phrase();
}
/* compás, frase y parte del tema según lo que oye el micrófono */
function phrase(){
 const e=$('#asPhrase');if(!e)return;const m=S.mic,dots=$('#asBeats').children,O=window.ONDA;
 if(!m||!S.bpm){for(const d of dots){d.style.background='';d.classList.remove('on');}e.textContent='';$('#asSec').textContent='—';$('#asSec').style.background='';$('#asAdvice').textContent=m?'Espero escuchar el pulso…':'';return;}
 const P=60/S.bpm,now=m.ac.currentTime;
 if(m.oneAt==null)m.oneAt=m.beatAt; // mientras no lo marques, el primer pulso oído cuenta como 1
 // la rejilla sigue al pulso que se oye, sin acumular error
 let off=((m.beatAt-m.oneAt)%P+P)%P;if(off>P/2)off-=P;m.oneAt+=off*0.05;
 const beats=Math.floor((now-m.oneAt)/P+0.05),beat=((beats%4)+4)%4,bar=Math.floor(beats/4);
 if(beat!==S.beat){S.beat=beat;for(let i=0;i<4;i++){const on=i===beat;dots[i].classList.toggle('on',on);dots[i].style.background=on&&O?O.BEATS[i]:'';}}
 let shown=bar;if(bar!==S.bar){shown=bar-closeBar(S.bar);S.bar=shown;}
 const inPhrase=((shown%8)+8)%8,left=8-inPhrase,secs=Math.max(0,Math.round((left*4-beat)*P));
 e.textContent=`compás ${inPhrase+1} de 8 · frase en ${left} (${secs} s)`;e.classList.toggle('soon',left<=2);
 const T=O&&S.sec&&O.TYPES[S.sec],sc=$('#asSec');sc.textContent=T?T.n:'Escuchando';sc.style.background=T?T.c:'';
 $('#asAdvice').textContent=(T?T.mix:'Cuento compases para reconocer las partes.')+(m.manual?'':' Marca el 1 para afinar la cuenta.');
}
/* al cerrar un compás: resume su energía y decide qué parte fue */
function closeBar(n){
 const m=S.mic,c=m.acc;m.acc={low:0,full:0,top:0,k:0};if(!c.k)return 0;let moved=0;
 m.bars.push({low:c.low/c.k,full:c.full/c.k,top:c.top/c.k});if(m.bars.length>64)m.bars.shift();
 const prev=S.sec;S.sec=liveSection(m.bars);
 // si el bombo vuelve tras un break, ahí parte una frase: sirve de 1 si no lo marcaste
 if(!m.manual&&(prev==='break'||prev==='subida')&&(S.sec==='drop'||S.sec==='ritmo')){m.oneAt+=n*4*60/S.bpm;moved=n;}
 m.hist2.push(S.sec);if(m.hist2.length>32)m.hist2.shift();
 const O=window.ONDA,h=$('#asHist');if(h&&O)h.innerHTML=m.hist2.map(t=>`<i style="background:${O.TYPES[t].c}" title="${O.TYPES[t].n}"></i>`).join('');
 return moved;
}
/* energía por banda del espectro que ya se usa para el tono */
function addBands(m){
 const hz=m.ac.sampleRate/m.an.fftSize;let low=0,full=0,top=0;
 for(let i=Math.ceil(30/hz);i<m.db.length;i++){const f=i*hz;if(f>12000)break;const v=Math.pow(10,m.db[i]/10);full+=v;if(f<160)low+=v;else if(f>2500)top+=v;}
 m.acc.low+=Math.sqrt(low);m.acc.full+=Math.sqrt(full);m.acc.top+=Math.sqrt(top);m.acc.k++;
}
/* mapa del tema marcado: se analiza el archivo para ver sus partes y por dónde conviene entrar */
async function trackMap(t){
 const box=$('#asMap'),O=window.ONDA;S.map=null;if(box)box.innerHTML='';
 if(!box||!t||!O||!t.bpm||!window.DECKSNATIVE||!DECKSNATIVE.readFile||!/^\//.test(String(t.id)))return;
 box.innerHTML='<p class="mut">Analizando el tema…</p>';
 try{
  const u=await DECKSNATIVE.readFile(t.id);const buf=await ctx.decodeAudioData(u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength));
  if(S.track!==t)return;const pk=computePeaks(buf),fb=detectBPM(pk,buf.sampleRate).firstBeat,list=O.sections(pk,buf.sampleRate,t.bpm,fb);
  if(!list.length){box.innerHTML='';return;}
  S.map=list;const total=list[list.length-1].to,first=list[0],last=list[list.length-1];
  const out=[...list].reverse().find(x=>x.type==='outro')||[...list].reverse().find(x=>x.type==='break');
  box.innerHTML=`<p class="mut">Mapa del tema (${total} compases)</p><div class="as-map">${list.map(x=>`<i style="flex:${x.to-x.from};background:${O.TYPES[x.type].c}" title="${O.TYPES[x.type].n} · compases ${x.from+1}–${x.to}"></i>`).join('')}</div>`
   +`<p>${first.type==='intro'?`Entra con su intro: ${first.to} compases.`:'Parte directo, sin intro: entra con un corte o con filtro.'} ${out?`Para salir: ${O.TYPES[out.type].n.toLowerCase()} desde el compás ${out.from+1}.`:`Sin salida clara: mezcla antes del compás ${last.to-15}.`}</p>`;
 }catch(e){box.innerHTML='<p class="mut">No pude analizar ese archivo.</p>';}
}

/* ---------- pintado ---------- */
/* lo que suena: el tema que marcaste (datos exactos) o lo que estima el micrófono */
const current=()=>S.track?S.track:S.bpm?{bpm:S.bpm,cam:S.camSure?S.cam:'',id:null}:null;
const where=t=>`<b class="as-where">📁 ${esc(t.folder)} · #${t.n}</b>`;
const draw={
 all(){this.now();this.mic();this.tips();this.track();this.maybe();this.sug();this.feed();this.shift();this.src();},
 now(){const b=$('#asBpm');if(!b)return;const t=S.track;
  b.textContent=t&&t.bpm?t.bpm.toFixed(1):S.bpm?S.bpm.toFixed(1):'—';b.classList.toggle('dim',!(t&&t.bpm)&&S.conf<0.4);
  $('#asKey').textContent=t&&t.cam?t.cam:S.cam?S.cam+(S.camSure?'':'?'):'—';
  $('#asFrom').textContent=t?'del tema marcado':S.bpm?'estimado':'';},
 mic(){const e=$('#asStatus');if(!e)return;e.textContent=(S.mic?S.mic.name.replace(/\s*\((predeterminado|default)[^)]*\)/i,'')+' · ':'')+S.micMsg;
  e.classList.toggle('bad',/No llega|satura|permiso/.test(S.micMsg));$('#asMic').classList.toggle('on',!!S.mic);},
 shift(){const e=$('#asShift');if(!e)return;const on=S.shift[0]||S.shift[1];e.classList.toggle('held',on);if(on)e.open=true;},
 feed(){const e=$('#asFeed');if(e)e.innerHTML=S.feed.length?S.feed.map(t=>`<li>${esc(t)}</li>`).join(''):'<li class="mut">Toca un botón de la FLX4.</li>';},
 tips(){const e=$('#asTips');if(e)e.innerHTML=tips().map(([c,t])=>`<p class="${c}">${esc(t)}</p>`).join('');},
 track(){const e=$('#asTrack'),h=$('#asHits');if(!e)return;const t=S.track,q=S.q.trim().toLowerCase();
  e.innerHTML=t?`<div class="as-cur">${where(t)}<span>▶ ${esc(t.title)}</span><button data-clear aria-label="Quitar tema">✕</button></div>`:'';
  const words=q.split(/\s+/).filter(Boolean);
  h.innerHTML=words.length?S.lib.filter(i=>{const s=(i.title+' '+(i.artist||'')+' '+i.file).toLowerCase();return words.every(w=>s.includes(w));}).slice(0,5).map(i=>row(i)).join('')||'<p class="mut">No está en tu biblioteca.</p>':'';},
 /* con lo que oye el micrófono, proponer cuál de tus temas puede ser */
 maybe(){const e=$('#asMaybe');if(!e)return;
  if(S.track||!S.bpm||S.conf<0.4||!S.camSure){e.innerHTML='';return;}
  const l=S.lib.filter(i=>i.bpm&&Math.abs(i.bpm-S.bpm)<=0.8&&i.cam===S.cam).slice(0,3);
  e.innerHTML=l.length?'<p class="mut">¿Es alguno? Tócalo para usar sus datos exactos:</p>'+l.map(i=>row(i)).join(''):'';},
 sug(){const e=$('#asSug');if(!e)return;
  if(!S.lib.length){e.innerHTML='<p class="mut">Sin biblioteca: agrega tu carpeta en DECKS o importa el XML.</p>';return;}
  const c=current();if(!c){e.innerHTML='<p class="mut">Pon música o busca el tema que suena.</p>';return;}
  const l=rankNext(S.lib,c,S.mode,S.size==='mini'?1:S.size==='normal'?3:7);
  e.innerHTML=l.length?l.map(({it,d,mv})=>row(it,`${it.bpm.toFixed(0)} BPM ${Math.abs(d)<0.5?'=':(d>0?'+':'')+d.toFixed(1)+'%'} · ${it.cam||'?'}${MOVE[mv]?' · '+MOVE[mv]:''}${it.energy?' · E'+it.energy:''}`)).join(''):'<p class="mut">Nada calza en este modo. Prueba otro.</p>';},
 src(){const e=$('#asSrc');if(e)e.textContent=S.lib.length?`${S.lib.length} temas desde ${S.src}`:'Sin temas';
  const x=$('#asNoXml');if(x)x.hidden=!LSget('dj_rbxml',null);}
};
function row(t,info){return`<button class="as-trk" data-id="${esc(t.id)}">${where(t)}<span>${esc(t.title)}</span><small>${info||`${t.bpm?Math.round(t.bpm)+' BPM':''} ${esc(t.cam||'')}`}</small></button>`;}
function choose(id){
 S.track=S.lib.find(i=>String(i.id)===id)||null;S.q='';const q=$('#asQ');if(q)q.value='';phrase();trackMap(S.track);
 if(window.SESSION&&S.track)SESSION.track({title:`${S.track.title} (${S.track.folder} #${S.track.n})`,bpm:S.track.bpm,cam:S.track.cam});
 draw.all();
}
function setSize(k){
 S.size=k;LSset('dj_assist_size',k);const p=$('#assist');if(p)p.dataset.size=k;
 p.querySelectorAll('[data-size-b]').forEach(b=>b.classList.toggle('on',b.dataset.sizeB===k));
 if(window.DECKSNATIVE&&DECKSNATIVE.assistWindow)DECKSNATIVE.assistWindow({on:true,pin:S.pin,size:k});
 draw.sug();
}
function setMode(k){S.mode=k;LSset('dj_assist_mode',k);$('#assist').querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===k));draw.sug();}
function build(){
 let p=$('#assist');if(p)return p;const native=!!(window.DECKSNATIVE&&DECKSNATIVE.assistWindow);
 p=document.createElement('section');p.id='assist';p.setAttribute('aria-label','Asistente de rekordbox');
 p.innerHTML=`<div class="as-top">${SIZES.map(([k,l,n])=>`<button data-size-b="${k}" title="Tamaño ${n}">${l}</button>`).join('')}<span></span>${native?'<button id="asCorner" title="Mover a la siguiente esquina">◳</button><button id="asPin" title="Siempre visible">📌</button>':''}<button id="asMic" title="Micrófono">🎤</button><button id="asExit" class="as-exit" title="Volver a DECKS">⏏</button></div>
 <div class="as-now"><div><span id="asBpm">—</span><small>BPM <i id="asFrom"></i></small></div><div><span id="asKey">—</span><small>TONO</small></div><i id="asDot"></i></div>
 <div class="as-meter"><i id="asLevel"></i></div><p id="asStatus"></p>
 <div class="as-bar"><div id="asBeats">${[1,2,3,4].map(n=>`<i>${n}</i>`).join('')}</div><button id="asOne" title="Pulsa en el primer tiempo de una frase">Marcar 1</button></div>
 <div class="as-sec"><b id="asSec">—</b><span id="asPhrase" class="as-phrase"></span></div><p id="asAdvice"></p><div id="asHist"></div><div id="asMap"></div>
 <div id="asTips"></div><div id="asTrack"></div>
 <div class="as-modes" role="group" aria-label="Qué buscar">${MODES.map(([k,l,n])=>`<button data-mode="${k}" title="${n}">${l}</button>`).join('')}</div>
 <div id="asSug"></div>
 <div class="as-find"><input id="asQ" placeholder="🔎 ¿Qué tema suena?"><div id="asHits"></div><div id="asMaybe"></div></div>
 <div class="as-more"><h3>Tu FLX4</h3><ul id="asFeed"></ul>
  <h3>Entrada de audio</h3><select id="asDev" aria-label="Micrófono"></select>
  <h3>Biblioteca</h3><p id="asSrc" class="mut"></p>
  <label class="as-btn">Importar XML de rekordbox<input type="file" id="asXml" accept=".xml" hidden></label> <button id="asNoXml">Quitar XML</button>
  <p class="mut">En rekordbox: Archivo → Exportar colección en formato xml. Así las carpetas y números son los de tus listas.</p>
  <details id="asShift"><summary>Funciones con SHIFT</summary><dl>${SHIFT_HELP.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></details></div>`;
 document.body.appendChild(p);
 p.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.sizeB)setSize(b.dataset.sizeB);else if(b.dataset.mode)setMode(b.dataset.mode);else if(b.dataset.id)choose(b.dataset.id);
  else if('clear'in b.dataset){S.track=null;trackMap(null);draw.all();}});
 $('#asExit',p).onclick=exit;$('#asMic',p).onclick=()=>{if(S.mic){micStop();draw.all();}else micStart();};
 $('#asOne',p).onclick=()=>{S.one=performance.now();const m=S.mic;if(m){m.oneAt=m.ac.currentTime;m.manual=true;m.acc={low:0,full:0,top:0,k:0};S.bar=0;S.beat=-1;}if(window.SESSION)SESSION.one();phrase();};
 $('#asDev',p).onchange=e=>{LSset('dj_assist_mic',e.target.value);micStart();};
 $('#asQ',p).oninput=e=>{S.q=e.target.value;draw.track();};
 $('#asXml',p).onchange=e=>{const f=e.target.files[0];if(f)importXml(f);e.target.value='';};
 $('#asNoXml',p).onclick=()=>{try{localStorage.removeItem('dj_rbxml');}catch(e){}loadLib();};
 const pin=$('#asPin',p);if(pin){pin.classList.toggle('on',S.pin);pin.onclick=()=>{S.pin=!S.pin;LSset('dj_assist_pin',S.pin);pin.classList.toggle('on',S.pin);DECKSNATIVE.assistWindow({on:true,pin:S.pin});};}
 const cor=$('#asCorner',p);if(cor)cor.onclick=()=>DECKSNATIVE.assistWindow({on:true,pin:S.pin,corner:true});
 return p;
}

/* ---------- entrar y salir ---------- */
function enter(){
 if(S.on)return;
 const au=window.PULSE&&PULSE._auto;if(au&&au.on){if(typeof toast==='function')toast('Primero detén el AUTO MIX',2200);return;}
 try{[A,B].forEach(d=>{if(d.playing)d.togglePlay();});}catch(e){}
 S.on=true;S.shift=[false,false];S.val={};S.feed=[];S.one=0;S.track=null;S.beat=-1;S.bar=0;S.sec='';S.map=null;
 build();document.body.classList.add('assist');
 if(window.SESSION)SESSION.start();
 setMode(S.mode);setSize(S.size);draw.all();
 try{if(ctx&&ctx.state==='running')ctx.suspend();}catch(e){}
 loadLib();micStart(); // escucha apenas se abre: no hay que buscar el botón
}
function exit(){
 if(!S.on)return;S.on=false;micStop();document.body.classList.remove('assist');
 if(window.DECKSNATIVE&&DECKSNATIVE.assistWindow)DECKSNATIVE.assistWindow({on:false});
 try{if(ctx)ctx.resume();}catch(e){}
 // las luces de la FLX4 quedaron en manos de rekordbox: volver a enviarlas
 const M=window.PULSE&&PULSE._MIDI;if(M)M.led={};
 if(window.SIZE)setTimeout(SIZE.fit,300);
 if(window.SESSION)SESSION.end();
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
