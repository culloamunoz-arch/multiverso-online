/* DECKS · Monitor MIDI y prueba guiada de la controladora.
   Muestra qué mensaje llega y qué función se ejecuta. La prueba guiada pide apretar cada control
   (normal y con SHIFT), sin ejecutar nada, y arma un informe para copiar. */
(function(){
'use strict';
const h=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const hx=n=>n.toString(16).toUpperCase().padStart(2,'0');
const bonito=k=>k.split(':').map(x=>x.toUpperCase().padStart(2,'0')).join(' ');
const JOG=/^b[01]:(21|22|23|29)$/;
const M={box:null,modo:null,solo:false,filas:[],T:null};

function caja(){
 if(M.box)return M.box;
 const b=M.box=document.createElement('div');b.id='midiMon';b.hidden=true;b.setAttribute('role','dialog');b.setAttribute('aria-label','Monitor MIDI');
 document.body.appendChild(b);
 b.addEventListener('click',e=>{const x=e.target.closest('[data-mm]');if(x)accion(x.dataset.mm);});
 b.addEventListener('change',e=>{if(e.target.id==='mmSolo')M.solo=e.target.checked;});
 return b;
}
function cerrar(){if(M.box)M.box.hidden=true;M.modo=null;if(M.T)clearTimeout(M.T.espera);}

/* ---------- monitor ---------- */
function abrir(){
 M.modo='monitor';M.solo=false;M.filas=[];
 caja().innerHTML=`<div class="mmH"><b>🔎 Monitor MIDI</b><button class="x" data-mm="cerrar" aria-label="Cerrar">✕</button></div>
 <label class="mmSolo"><input type="checkbox" id="mmSolo"> Solo escuchar (no ejecutar nada)</label>
 <ul id="mmLista"><li class="mut">Mueve o aprieta algo en la controladora…</li></ul>
 <div class="brow"><button class="btn sm" data-mm="copiar">Copiar registro</button><button class="btn sm" data-mm="limpiar">Limpiar</button></div>`;
 M.box.hidden=false;
}
const lista=()=>M.filas.map(f=>`<li><code>${f.msg}</code><span>${h(f.txt)}</span></li>`).join('');
function anota(st,d1,d2,txt){
 const k=st+':'+d1,u=M.filas[0];
 const fila={k,msg:`${hx(st)} ${hx(d1)} ${hx(d2)}`,txt};
 if(u&&u.k===k&&(st&0xF0)===0xB0)M.filas[0]=fila;else M.filas.unshift(fila); // una perilla en movimiento ocupa una sola línea
 if(M.filas.length>60)M.filas.length=60;
 const el=document.getElementById('mmLista');if(el)el.innerHTML=lista();
}

/* ---------- prueba guiada ---------- */
function prueba(perfil){
 if(!perfil.prueba){abrir();toast('Para esta controladora usa el monitor y “Aprender”.',3000);return;}
 M.modo='prueba';M.solo=true;
 M.T={perfil,i:0,res:perfil.prueba.map(()=>null),llego:[],desde:0,espera:0};
 caja().hidden=false;paso(0);
}
function paso(i){
 const T=M.T;clearTimeout(T.espera);T.i=i;T.llego=[];T.desde=performance.now();
 if(i>=T.perfil.prueba.length)return fin();
 pinta();
}
function pinta(){
 const T=M.T,p=T.perfil.prueba[T.i],ok=T.llego.some(k=>p.esperado.includes(k));
 const estado=!T.llego.length?'Esperando…':ok?'✔ Recibido':p.esperado.length?'Llegó otro mensaje':'Recibido';
 M.box.innerHTML=`<div class="mmH"><b>🧭 Prueba guiada · ${h(T.perfil.nombre)}</b><button class="x" data-mm="cerrar" aria-label="Cerrar">✕</button></div>
 <p class="mmN">${T.i+1} de ${T.perfil.prueba.length} · ${h(p.g)}</p><p class="mmQ">${h(p.t)}</p>
 <p class="mmE ${ok?'ok':T.llego.length?'mal':''}">${estado}${T.llego.length?': <code>'+T.llego.slice(0,5).map(bonito).join('</code> <code>')+'</code>':''}</p>
 <p class="mut mmAv">Durante la prueba nada se ejecuta: aprieta tranquilo.</p>
 <div class="brow"><button class="btn sm acc" data-mm="seguir">Siguiente</button><button class="btn sm" data-mm="nada">No pasa nada</button><button class="btn sm" data-mm="repetir">Repetir</button><button class="btn sm" data-mm="atras" ${T.i?'':'disabled'}>Atrás</button><button class="btn sm" data-mm="fin">Terminar</button></div>`;
}
function guarda(forzado){
 const T=M.T,p=T.perfil.prueba[T.i];
 const estado=forzado||(!T.llego.length?'saltado':T.llego.some(k=>p.esperado.includes(k))?'ok':p.esperado.length?'distinto':'nuevo');
 T.res[T.i]={estado,llego:T.llego.slice(0,8)};
}
function informe(){
 const T=M.T,MARCA={ok:'✔ igual',distinto:'✘ distinto',nuevo:'＋ nuevo',nada:'∅ sin señal',saltado:'– saltado'};
 const filas=T.perfil.prueba.map((p,i)=>{const r=T.res[i];return r?`${MARCA[r.estado]} | ${p.g} · ${p.t} | esperado: ${p.esperado.map(bonito).join(' / ')||'—'} | llegó: ${r.llego.map(bonito).join(' / ')||'—'}`:null;}).filter(Boolean);
 const n=k=>T.res.filter(r=>r&&r.estado===k).length;
 return`Prueba DECKS · ${T.perfil.nombre} · ${filas.length} pasos: ${n('ok')} iguales, ${n('distinto')} distintos, ${n('nuevo')} nuevos, ${n('nada')} sin señal, ${n('saltado')} saltados\n`+filas.join('\n');
}
function fin(){
 const t=informe();clearTimeout(M.T.espera);M.modo='informe';M.solo=false;
 try{localStorage.setItem('dj_midi_prueba',t);}catch(e){}
 M.box.innerHTML=`<div class="mmH"><b>🧭 Informe de la prueba</b><button class="x" data-mm="cerrar" aria-label="Cerrar">✕</button></div>
 <textarea id="mmInf" readonly>${h(t)}</textarea>
 <p class="mut mmAv">Cópialo y pégalo en el chat para ajustar el mapa.</p>
 <div class="brow"><button class="btn sm acc" data-mm="copiarInf">Copiar informe</button></div>`;
}

async function copiar(t){try{await navigator.clipboard.writeText(t);toast('Copiado',1400);}catch(e){prompt('Copia este texto:',t);}}
function accion(a){
 if(a==='cerrar')return cerrar();
 if(a==='limpiar'){M.filas=[];const el=document.getElementById('mmLista');if(el)el.innerHTML='';return;}
 if(a==='copiar')return copiar(M.filas.slice().reverse().map(f=>f.msg+' · '+f.txt).join('\n'));
 if(a==='copiarInf')return copiar(document.getElementById('mmInf').value);
 const T=M.T;if(!T||M.modo!=='prueba')return;
 if(a==='seguir'){guarda();paso(T.i+1);}
 else if(a==='nada'){guarda('nada');paso(T.i+1);}
 else if(a==='repetir')paso(T.i);
 else if(a==='atras')paso(Math.max(0,T.i-1));
 else if(a==='fin'){if(T.llego.length)guarda();fin();}
}

/* Lo llama el motor MIDI con cada mensaje. Devuelve true si no se debe ejecutar. */
function msg(st,d1,d2,texto){
 if(!M.modo||!M.box||M.box.hidden)return false;
 const type=st&0xF0,esShift=(st===0x90||st===0x91||st===0x80||st===0x81)&&d1===0x3F;
 if(M.modo==='monitor'){
  if(!((type===0x80||type===0x90)&&(type===0x80||!d2)))anota(st,d1,d2,texto()); // al soltar un botón no se anota
  return M.solo&&!esShift; // SHIFT siempre pasa, para que se muestre la segunda función
 }
 if(M.modo!=='prueba')return false;
 const T=M.T,p=T.perfil.prueba[T.i];
 if(esShift)return true;
 if(type===0x80||(type===0x90&&!d2))return true;
 const k=st.toString(16)+':'+d1.toString(16);
 if(performance.now()-T.desde<500||(JOG.test(k)&&!p.esperado.includes(k)))return true; // restos del paso anterior
 if(!T.llego.includes(k)){T.llego.push(k);pinta();
  if(p.esperado.includes(k)){clearTimeout(T.espera);T.espera=setTimeout(()=>{if(M.modo==='prueba'&&!M.box.hidden){guarda();paso(T.i+1);}},800);}}
 return true;
}
window.MONITOR={msg,open:abrir,prueba,close:cerrar};
})();
