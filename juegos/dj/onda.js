/* DECKS · colores de la música: cada banda de frecuencia y cada parte del tema tienen su color.
   Solo dibuja y analiza; no toca el audio. Las funciones puras se prueban en Node. */
(()=>{
'use strict';
/* mismo código que el modo 3Band de rekordbox: graves azul, medios ámbar, agudos blanco */
const BANDS=[
 {k:'low',n:'Graves',d:'bombo y bajo',c:'#2f6bff'},
 {k:'mid',n:'Medios',d:'voces y melodía',c:'#ffab2e'},
 {k:'high',n:'Agudos',d:'platillos',c:'#f2f4ff'}];
const TYPES={
 intro:{n:'Intro',c:'#8c8cff',d:'Entra el ritmo, pocos elementos.',mix:'Buen lugar para que este tema entre sobre otro.'},
 ritmo:{n:'Ritmo',c:'#35d392',d:'Bombo y bajo estables.',mix:'Puedes empezar la mezcla en el próximo 1 de frase.'},
 subida:{n:'Subida',c:'#ffd23f',d:'Crece la tensión antes del golpe.',mix:'No cambies graves ahora: espera el drop.'},
 drop:{n:'Drop',c:'#ff4d8d',d:'El momento de máxima energía.',mix:'Déjalo respirar; mezcla después, o cambia graves justo al empezar.'},
 break:{n:'Break',c:'#3fd0ef',d:'Sale el bombo, queda la melodía.',mix:'Momento para filtrar y preparar el tema que entra.'},
 outro:{n:'Salida',c:'#b7a6d9',d:'El tema se va despejando.',mix:'Haz la transición aquí, antes de que se acabe.'}};
/* color de cada tiempo del compás: el 1 marca, 2 y 4 son los de la caja */
const BEATS=['#b8ff3c','#ff6ea8','#e9ecf5','#ff6ea8'];

/* partes del tema a partir de la energía de cada bloque de 4 compases */
function sections(pk,sr,bpm,firstBeat){
 if(!pk||!bpm||!pk.low)return [];
 const fps=sr/pk.hop,blk=16*60/bpm,dur=pk.n/fps,n=Math.floor((dur-firstBeat)/blk+0.25);if(n<2)return [];
 const feat=[];
 for(let b=0;b<n;b++){const i0=Math.max(0,Math.floor((firstBeat+b*blk)*fps)),i1=Math.min(pk.n,Math.floor((firstBeat+(b+1)*blk)*fps));
  let lo=0,full=0;for(let i=i0;i<i1;i++){lo+=pk.low[i];full+=pk.full[i];}const m=Math.max(1,i1-i0);feat.push({lo:lo/m,full:full/m});}
 const pct=(k,p)=>{const s=feat.map(f=>f[k]).sort((a,b)=>a-b);return s[Math.floor((s.length-1)*p)]||1e-9;};
 const lr=pct('lo',0.8),fr=pct('full',0.8);
 const t=feat.map(f=>{const lo=f.lo/lr,e=0.6*lo+0.4*f.full/fr;return lo<0.45?'break':e>=0.9?'drop':'ritmo';});
 const first=t.indexOf('drop'),last=t.lastIndexOf('drop');
 // antes del primer drop y sin llegar al primer break: intro · después del último drop: salida
 if(first>0)for(let i=0;i<first;i++){if(t[i]==='break'&&i>0&&t[i-1]!=='break'&&t[i-1]!=='intro')break;t[i]='intro';}
 else if(first<0){t[0]='intro';}
 if(last>=0)for(let i=t.length-1;i>last;i--){t[i]='outro';}
 // el final de un break, justo antes de un drop, es la subida
 for(let i=1;i<t.length;i++)if(t[i]==='drop'&&t[i-1]==='break'&&t[i-2]==='break')t[i-1]='subida';
 const out=[];
 t.forEach((type,i)=>{const s=out[out.length-1];if(s&&s.type===type){s.to=i*4+4;s.t1=firstBeat+(i+1)*blk;}else out.push({type,from:i*4,to:i*4+4,t0:firstBeat+i*blk,t1:firstBeat+(i+1)*blk});});
 return out;
}
/* sección que suena en el segundo `t` */
const sectionAt=(list,t)=>list.find(s=>t>=s.t0&&t<s.t1)||null;
/* partes del tema de un deck, calculadas una sola vez */
function ofDeck(d){
 if(!d.loaded||!d.peaks||!d.bpm)return [];
 const k=d.bpm+':'+d.firstBeat;if(d._sec&&d._secPk===d.peaks&&d._secK===k)return d._sec;
 d._secPk=d.peaks;d._secK=k;return d._sec=sections(d.peaks,d.sr,d.bpm,d.firstBeat);
}
const core={BANDS,TYPES,BEATS,sections,sectionAt,ofDeck};
if(typeof module!=='undefined'&&module.exports){module.exports=core;return;}
window.ONDA=core;
/* leyenda sobre las ondas */
function legend(){
 const w=document.getElementById('waveWrap');if(!w||document.getElementById('waveKey'))return;
 const e=document.createElement('div');e.id='waveKey';
 e.innerHTML=BANDS.map(b=>`<span title="${b.d}"><i style="background:${b.c}"></i>${b.n}</span>`).join('')+'<b></b>'+Object.values(TYPES).map(t=>`<span title="${t.d} ${t.mix}"><i style="background:${t.c}"></i>${t.n}</span>`).join('');
 w.after(e);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',legend);else legend();
})();
