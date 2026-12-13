/* ================= TAMAÑO · ajustar la interfaz a la pantalla =================
   - Ajuste automático: la app se escala sola para que quepa sin hacer scroll.
   - Manual: tamaño general, alto de la onda superior y escala del mezclador central.
   - Ocultar la barra de consejos y la de estado para ganar espacio. */
(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s);
const LSget=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}};
const LSset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const DEF={fit:true,scale:1,wave:156,mixer:1,hideCoach:false,hideBar:false};
const _st=LSget('dj_size',{});if(_st.wave===70||_st.wave===104)delete _st.wave; // 70 y 104 eran valores por defecto anteriores: pasan al nuevo
const S=Object.assign({},DEF,_st);
let cur=1,raf=0;

function css(){
 const r=document.documentElement.style;
 r.setProperty('--wh',S.wave+'px');
 r.setProperty('--mxz',String(S.mixer));
 document.body.classList.toggle('hide-coach',!!S.hideCoach);
 document.body.classList.toggle('hide-bar',!!S.hideBar);
}
function setStageZoom(z){cur=z;const r=document.documentElement.style;r.setProperty('--sz',String(z));}
function fit(){
 raf=0;css();
 const st=$('#stage');if(!st)return;
 const r=document.documentElement.style;
 if(!S.fit){r.setProperty('--rbh','280px');r.setProperty('--mxz',String(S.mixer));setStageZoom(clamp(S.scale,0.5,1.4));if(window.PULSE&&PULSE.rbSize)PULSE.rbSize();upd();return;}
 // medir todo a escala 1 con el mezclador a su tamaño natural
 r.setProperty('--sz','1');r.setProperty('--mxz',String(S.mixer));r.setProperty('--rbh','160px');
 const da=$('#deckA'),mx=$('#mixer');
 const dh=da?da.getBoundingClientRect().height:0,mh=mx?mx.getBoundingClientRect().height:0;
 // el mezclador no debe ser más alto que los decks: si lo es, se encoge solo
 const auto=(dh>50&&mh>dh)?clamp(dh/mh,0.6,1):1;
 r.setProperty('--mxz',String(Math.round(S.mixer*auto*100)/100));
 const vh=window.innerHeight,docH=document.documentElement.scrollHeight;
 const rbEl=$('#rbBrowser');if(rbEl&&document.body.classList.contains('rb'))rbEl.style.height='160px'; // altura mínima fija mientras se mide
 const nat=st.getBoundingClientRect().height;if(nat<50)return;
 const other=document.documentElement.scrollHeight-nat;
 const z=clamp((vh-other-2)/nat,0.5,1.25);
 setStageZoom(Math.round(z*100)/100);
 if(window.PULSE&&PULSE.rbSize)PULSE.rbSize();
 upd();
}
function sched(){if(!raf)raf=requestAnimationFrame(fit);}
function save(){LSset('dj_size',S);sched();}

/* ---------- panel ---------- */
function build(){
 let m=$('#mSize');if(!m){m=document.createElement('div');m.className='modal';m.id='mSize';document.body.appendChild(m);
  m.addEventListener('click',e=>{if(e.target===m||e.target.hasAttribute('data-close'))m.classList.remove('open');});}
 m.innerHTML=`<div class="mbox"><h2>⤢ Tamaño de la pantalla<button class="x" data-close>✕</button></h2>
 <p class="mut" style="font-size:13px;line-height:1.5">Ajusta qué tan grande se ve cada parte para ver todo sin hacer scroll. Se guarda en este equipo.</p>
 <div class="tg"><div>Ajuste automático<small>Reduce o amplía todo para que quepa en la ventana.</small></div><button class="sw2 ${S.fit?'on':''}" id="szFit"></button></div>
 <div class="szr"><label>Tamaño general <b id="szScV">${Math.round((S.fit?cur:S.scale)*100)}%</b></label><input type="range" id="szSc" min="50" max="140" step="1" value="${Math.round((S.fit?cur:S.scale)*100)}" ${S.fit?'disabled':''}></div>
 <div class="szr"><label>Onda superior (alto) <b id="szWV">${S.wave}px</b></label><input type="range" id="szW" min="80" max="260" step="2" value="${S.wave}"></div>
 <div class="szr"><label>Mezclador central (extra sobre el ajuste automático) <b id="szMV">${Math.round(S.mixer*100)}%</b></label><input type="range" id="szM" min="60" max="130" step="1" value="${Math.round(S.mixer*100)}"></div>
 <div class="tg"><div>Ocultar barra de consejos<small>La franja con el medidor de fase y el texto del coach.</small></div><button class="sw2 ${S.hideCoach?'on':''}" id="szHc"></button></div>
 <div class="tg"><div>Ocultar barra de estado<small>La fila con tonalidad, Salida, Spotify y nivel.</small></div><button class="sw2 ${S.hideBar?'on':''}" id="szHb"></button></div>
 <div class="brow"><button class="btn" id="szReset">Restablecer</button><button class="btn acc" data-close>Listo</button></div></div>`;
 const bind=(id,fn)=>{$(id,m).addEventListener('input',e=>{fn(+e.target.value);});};
 $('#szFit',m).onclick=()=>{S.fit=!S.fit;if(!S.fit)S.scale=cur;save();build();m.classList.add('open');};
 bind('#szSc',v=>{S.scale=v/100;$('#szScV',m).textContent=v+'%';save();});
 bind('#szW',v=>{S.wave=v;$('#szWV',m).textContent=v+'px';save();});
 bind('#szM',v=>{S.mixer=v/100;$('#szMV',m).textContent=v+'%';save();});
 $('#szHc',m).onclick=()=>{S.hideCoach=!S.hideCoach;save();build();m.classList.add('open');};
 $('#szHb',m).onclick=()=>{S.hideBar=!S.hideBar;save();build();m.classList.add('open');};
 $('#szReset',m).onclick=()=>{Object.assign(S,DEF);save();build();m.classList.add('open');};
}
function upd(){const m=$('#mSize.open');if(!m)return;const sc=$('#szSc',m);if(sc&&S.fit){sc.value=Math.round(cur*100);$('#szScV',m).textContent=Math.round(cur*100)+'%';}}
function open(){build();$('#mSize').classList.add('open');}

function init(){
 css();
 const hb=document.createElement('button');hb.className='hb';hb.id='btnSize';hb.title='Tamaño de la pantalla';hb.textContent='⤢';hb.setAttribute('aria-label','Tamaño');hb.onclick=open;
 const box=$('.hbtns');if(box)box.insertBefore(hb,box.firstChild);
 addEventListener('resize',sched);
 if(window.ResizeObserver){const ro=new ResizeObserver(sched);['#waveWrap','#coach','#pulseBar','header'].forEach(s=>{const e=$(s);if(e)ro.observe(e);});}
 new MutationObserver(sched).observe(document.body,{attributes:true,attributeFilter:['class']});
 // las tarjetas de lección/práctica reservan espacio abajo mientras están abiertas (ver extras.css): reajustar al mostrarlas u ocultarlas
 ['#lessonCard','#pracCard'].forEach(q=>{const e=$(q);if(e)new MutationObserver(sched).observe(e,{attributes:true,attributeFilter:['hidden']});});
 setTimeout(sched,200);setTimeout(sched,1200);
}
window.SIZE={open,fit:sched,state:S};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
