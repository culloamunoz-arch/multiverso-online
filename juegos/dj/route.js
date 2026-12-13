/* ================= SALIDA DE AUDIO · monitores + audífonos (DDJ-FLX4 y otras interfaces) =================
   Modos:
     stereo : todo por la salida elegida (monitores / parlantes). Sin audífonos separados.
     split  : izquierda = mezcla, derecha = pre-escucha (sirve con cualquier tarjeta estéreo).
     flx4   : interfaz de 4 canales → canales 1-2 = monitores (master), canales 3-4 = audífonos (pre-escucha).
*/
(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSget=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}};
const LSset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const FLX_RE=/flx4|ddj/i;

const R={
 mode:LSget('dj_route_mode',null),      // 'stereo' | 'split' | 'flx4'
 phMix:LSget('dj_route_phmix','soft'),   // 'soft' = mezcla por software · 'cue' = solo pre-escucha (la perilla MIX de la FLX4 mezcla)
 sink:LSget('dj_route_sink',''),
 sinkLabel:LSget('dj_route_sinklabel',''),
 nat:null,natNode:null,natOn:false,
 hpSink:LSget('dj_route_hpsink',''),hpLabel:LSget('dj_route_hplabel',''),hpDest:null,hpEl:null,
 devs:[],labelsOK:false,g:null,err:'',lastEffective:'stereo'
};

/* ---------- grafo de 4 canales (función pura: se puede probar con un OfflineAudioContext) ---------- */
function build4(c,mstSrc,cueSrc,mkLim){
 const g={};
 g.mst=c.createGain();
 g.spM=c.createChannelSplitter(2);
 g.cueMix=c.createGain();g.mstMix=c.createGain();
 g.hp=c.createGain();g.hp.channelCount=2;g.hp.channelCountMode='explicit';g.hp.channelInterpretation='speakers';
 g.spC=c.createChannelSplitter(2);
 g.m4=c.createChannelMerger(4);
 g.out=c.createGain();
 mstSrc.connect(g.mst);g.mst.connect(g.spM);g.spM.connect(g.m4,0,0);g.spM.connect(g.m4,1,1);      // 1-2 monitores
 cueSrc.connect(g.cueMix);mstSrc.connect(g.mstMix);g.cueMix.connect(g.hp);g.mstMix.connect(g.hp);   // mezcla de audífonos
 g.hpL=mkLim?mkLim(c):c.createGain();g.hp.connect(g.hpL);g.hpL.connect(g.spC);g.spC.connect(g.m4,0,2);g.spC.connect(g.m4,1,3);                              // 3-4 audífonos
 g.m4.connect(g.out);
 return g;
}

/* ---------- inicialización (la llama initAudio de index.html) ---------- */
function init(){
 const c=ctx;
 R.g=build4(c,limiter,cueOut,makeLimiter);
 try{R.hpDest=c.createMediaStreamDestination();}catch(e){R.hpDest=null;}
 // medidores L/R de monitores y audífonos (la mezcla de audífonos existe siempre, aunque no salga por 3-4)
 const mk=(src)=>{const sp=c.createChannelSplitter(2),a=c.createAnalyser(),b=c.createAnalyser();a.fftSize=b.fftSize=512;src.connect(sp);sp.connect(a,0);sp.connect(b,1);return[a,b,new Float32Array(512)];};
 R.mM=mk(limiter);R.mP=mk(R.g.hpL);
 if(R.mode==null)R.mode=(typeof SET!=='undefined'&&SET.split)?'split':'stereo';
 if(c.addEventListener){try{c.addEventListener('sinkchange',()=>{apply();if($('#mRoute.open'))render();});}catch(e){}}
 if(navigator.mediaDevices&&navigator.mediaDevices.addEventListener){
  navigator.mediaDevices.addEventListener('devicechange',async()=>{await listDevices();
   if($('#mRoute.open'))render();
   else if(R.devs.some(d=>FLX_RE.test(d.label||''))&&!R.sink&&!R.hello){R.hello=1;toast('🔊 Veo la DDJ-FLX4 como salida de audio. Abre “Salida” para usarla.',3200);}
  });}
 listDevices().then(async()=>{
  // restaurar la salida elegida la vez anterior
  if(R.sink&&R.devs.some(d=>d.deviceId===R.sink)){try{await c.setSinkId(R.sink);}catch(e){R.sink='';}}
  else if(R.sink){R.sink='';R.sinkLabel='';}
  apply();
  if(R.mode==='native'&&NAT()){await natStart();apply();}
  postReload();
 });
 apply();
}
function canFlx4(){try{return ctx.destination.maxChannelCount>=4;}catch(e){return false;}}
function NAT(){return window.DECKSNATIVE||null;}
function hpOut(){return !!(R.hpDest&&typeof HTMLMediaElement!=='undefined'&&typeof HTMLMediaElement.prototype.setSinkId==='function');}
function effective(){
 if(R.mode==='native')return(NAT()&&R.nat&&R.nat.ok)?'native':'stereo';
 if(R.mode==='dual')return(hpOut()&&R.hpSink)?'dual':'stereo';
 // Si la salida tiene 4 canales y no elegiste otro modo a mano, usar 4 canales solo (monitores 1-2, audífonos 3-4)
 const m=(R.mode==='flx4'||(R.mode==null&&canFlx4()))?'flx4':((typeof SET!=='undefined'&&SET.split)?'split':'stereo');
 return(m==='flx4'&&!canFlx4())?'stereo':m;
}
function setDest(n){
 const d=ctx.destination;
 try{
  if(n>2){d.channelCount=Math.min(n,d.maxChannelCount);d.channelInterpretation='discrete';}
  else{d.channelCount=2;d.channelInterpretation='speakers';}
 }catch(e){R.err='No pude cambiar los canales de salida: '+e.message;}
}
function apply(){
 if(!ctx||!R.g||typeof outNormal==='undefined'||!outNormal)return;
 // si la salida ya da 4 canales, el puente sobra: pasar a 4 canales (sin retraso). Va aquí para no depender de setSinkId
 if(R.mode==='native'&&canFlx4()){R.mode='flx4';LSset('dj_route_mode',R.mode);if(R.nat)natStop();}
 const m=effective();R.lastEffective=m;
 const vol=Math.min(1,HP.vol*1.4),mixCue=Math.min(1,2*(1-HP.mix)),mixMst=Math.min(1,2*HP.mix); // izquierda = CUE, derecha = MASTER (igual que la perilla MIX de la FLX4)
 // modo estéreo / dividido (cadena original)
 outNormal.gain.value=(m==='stereo'||m==='dual'||m==='native')?1:0;
 splitG.gain.value=m==='split'?1:0;
 smooth(monoM.gain,mixMst*vol);smooth(cueMono.gain,mixCue*vol);
 // modo 4 canales
 const g=R.g;
 g.mst.gain.value=1;
 const soloCue=R.phMix==='cue'||m==='native'; // en el puente nativo el master llegaría con retraso (eco): audífonos solo CUE
 smooth(g.cueMix.gain,soloCue?1:mixCue);
 smooth(g.mstMix.gain,soloCue?0:mixMst);
 smooth(g.hp.gain,vol);
 // audífonos por otra salida: la mezcla de audífonos va a un segundo dispositivo
 if(R.hpDest){
  if(m==='dual'){
   try{g.hpL.connect(R.hpDest);}catch(e){}
   if(!R.hpEl){R.hpEl=new Audio();R.hpEl.autoplay=true;R.hpEl.srcObject=R.hpDest.stream;}
   R.hpEl.setSinkId(R.hpSink).then(()=>R.hpEl.play()).catch(e=>{R.err='No pude usar esa salida para los audífonos: '+(e&&e.message||e);if($('#mRoute.open'))render();});
  }else{try{g.hpL.disconnect(R.hpDest);}catch(e){}if(R.hpEl)R.hpEl.pause();}
 }
 if(R.natNode){if(m==='native'){try{g.hpL.connect(R.natNode);}catch(e){}}else{try{g.hpL.disconnect(R.natNode);}catch(e){}}}
 R.natOn=(m==='native');
 try{g.out.disconnect();}catch(e){}
 if(m==='flx4'){setDest(4);g.out.connect(ctx.destination);g.out.gain.value=1;}
 else{g.out.gain.value=0;setDest(2);}
 if($('#mRoute.open'))renderLive();
}

/* ---------- dispositivos ---------- */
async function listDevices(){
 try{
  const all=await navigator.mediaDevices.enumerateDevices();
  R.devs=all.filter(d=>d.kind==='audiooutput');
  R.labelsOK=R.devs.some(d=>d.label);
 }catch(e){R.devs=[];R.labelsOK=false;}
 return R.devs;
}
function sinkSupported(){return !!(ctx&&typeof ctx.setSinkId==='function');}
function currentLabel(){
 if(!sinkSupported())return'Salida predeterminada del sistema (este navegador no permite elegir otra)';
 const id=ctx.sinkId&&typeof ctx.sinkId==='object'?'':(ctx.sinkId||'');
 if(!id){const d=R.devs.find(x=>x.deviceId==='default');return d&&d.label?d.label.replace(/^Default - |^Predeterminad[oa] - /i,'')+' (predeterminada)':'Salida predeterminada del sistema';}
 const d=R.devs.find(x=>x.deviceId===id);return d&&d.label?d.label:(R.sinkLabel||'Dispositivo elegido');
}
async function setSink(id,label){
 R.err='';
 if(!sinkSupported()){R.err='Este navegador no permite elegir la salida de audio desde la página. Usa Chrome o Edge, o elige la salida en la configuración de sonido del sistema.';return false;}
 try{await ctx.setSinkId(id||'');}
 catch(e){R.err=(e&&e.name==='NotAllowedError')?'El navegador bloqueó el cambio de salida (suele pasar dentro de claude.ai). Abre el sitio, el archivo HTML o el instalador.':'No pude usar esa salida: '+(e&&e.message||e);return false;}
 R.sink=id||'';R.sinkLabel=label||'';LSset('dj_route_sink',R.sink);LSset('dj_route_sinklabel',R.sinkLabel);
 await listDevices();
 // si es la FLX4 con 4 canales, usar el modo 4 canales solito (solo la primera vez que se elige)
 const lab=label||(R.devs.find(d=>d.deviceId===id)||{}).label||'';
 if(FLX_RE.test(lab)&&canFlx4()&&R.mode!=='flx4'){R.mode='flx4';LSset('dj_route_mode',R.mode);toast('🎛 FLX4 con 4 canales: monitores 1-2 y audífonos 3-4',3000);}
 if(FLX_RE.test(lab)&&!canFlx4()){R.needReload=true;toast('🔁 Reinicia DECKS para abrir la FLX4 con 4 canales',4200);}
 else R.needReload=false;
 apply();return true;
}
async function pickOutput(){
 R.err='';
 try{
  if(navigator.mediaDevices&&navigator.mediaDevices.selectAudioOutput){
   const d=await navigator.mediaDevices.selectAudioOutput();
   await listDevices();
   await setSink(d.deviceId,d.label);
  }else{
   // Safari / iPad: no permite elegir salida ni ver nombres; pedir micrófono solo da error
   if(!sinkSupported()){R.err='Safari no permite elegir la salida desde la página y solo da 2 canales. La salida es la que tengas en el sistema. Para usar la FLX4 con monitores y audífonos separados abre el sitio en Chrome o Edge en un computador. Mientras tanto usa “Audífonos divididos” con cable en Y.';render();return;}
   // sin selector nativo: pedir permiso de micrófono solo para que el navegador muestre los nombres
   const s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(t=>t.stop());await listDevices();
  }
 }catch(e){if(e&&e.name!=='NotAllowedError'&&e.name!=='AbortError')R.err='No pude listar las salidas: '+(e.message||e);else if(e&&e.name==='NotAllowedError')R.err='El navegador no dio permiso para elegir la salida (dentro de claude.ai suele estar bloqueado).';}
 render();
}

/* ---------- pruebas de sonido ---------- */
function tone(target,pan){
 if(!ctx)return;if(ctx.state!=='running')ctx.resume();
 const m=effective();
 if(target==='p'&&m==='stereo'){toast('En “Estéreo normal” no hay salida de audífonos separada. Elige “Audífonos divididos” o “4 canales”.',3600);return;}
 if(target==='p'&&HP.vol<0.05)toast('El volumen de audífonos (HP VOL) está al mínimo.',2600);
 const o=ctx.createOscillator(),gn=ctx.createGain(),pn=ctx.createStereoPanner(),t=ctx.currentTime;
 o.type='sine';o.frequency.value=target==='m'?440:660;pn.pan.value=pan;
 gn.gain.setValueAtTime(0,t);gn.gain.linearRampToValueAtTime(0.22,t+0.03);gn.gain.setValueAtTime(0.22,t+0.75);gn.gain.linearRampToValueAtTime(0,t+0.9);
 o.connect(gn);gn.connect(pn);pn.connect(target==='m'?masterG:cueBus);o.start(t);o.stop(t+0.95);
 o.onended=()=>{try{pn.disconnect();}catch(e){}};
}

/* ---------- diagnóstico ---------- */
function diag(){
 const L=[],ok=(t,d)=>L.push({s:'ok',t,d}),warn=(t,d)=>L.push({s:'warn',t,d}),bad=(t,d)=>L.push({s:'bad',t,d});
 if(!ctx)return[{s:'bad',t:'Audio apagado',d:'Toca ENCENDER para iniciar el audio.'}];
 const lat=((ctx.baseLatency||0)+(ctx.outputLatency||0))*1000;
 ctx.state==='running'?ok('Audio activo',`${ctx.sampleRate/1000} kHz${lat?` · latencia ≈ ${Math.round(lat)} ms`:''}`):warn('Audio en pausa','Toca cualquier botón para reactivarlo.');
 ok('Salida elegida',currentLabel());
 if(window.self!==window.top)warn('Estás dentro de claude.ai','Aquí el navegador bloquea MIDI y el cambio de salida. Para usar la FLX4 abre el sitio, el archivo HTML o el instalador.');
 const n=(()=>{try{return ctx.destination.maxChannelCount;}catch(e){return 2;}})();
 n>=4?ok('Canales de la salida',`${n} canales: sirve para monitores (1-2) + audífonos (3-4).`):warn('Canales de la salida',`${n} canales. La FLX4 expone 4 (master 1-2 y audífonos 3-4); si ves 2, el sistema la está abriendo en estéreo. Elige la FLX4 como salida. En Mac: Configuración de Audio MIDI → DDJ-FLX4 → Salida → Configurar altavoces → Multicanal (cuatro canales) y reinicia DECKS. En Windows: instala el driver de Pioneer DJ (Configuración → Sonido → DDJ-FLX4 → Propiedades → Avanzado).`);
 if(n<4&&R.lastEffective!=='native'&&R.sink&&FLX_RE.test(R.sinkLabel||''))bad('Hace falta reiniciar','macOS ya ve la FLX4 con 4 canales, pero el navegador fija los canales al abrir el audio. Pulsa “Reiniciar audio” abajo: DECKS se recarga y la abre en 4 canales (tus pistas cargadas se vacían).');
 const flx=R.devs.find(d=>FLX_RE.test(d.label||''));
 if(flx)ok('FLX4 como salida de audio','Detectada: '+flx.label);
 else if(!R.labelsOK)warn('FLX4 como salida de audio','No puedo ver los nombres de las salidas. Toca “Elegir salida…” para darle permiso al navegador.');
 else warn('FLX4 como salida de audio','No aparece ninguna salida llamada FLX4/DDJ. Revisa el cable USB y que esté encendida.');
 const md=window.PULSE&&PULSE._MIDI;
 if(md){/conectada/.test(md.status)?ok('Controladora por MIDI (controles)','Conectada: perillas, faders y pads responden.'):warn('Controladora por MIDI (controles)',md.status||'Sin conectar');}
 const m=R.lastEffective;
 if(NAT())(R.nat&&R.nat.ok)?ok('Puente nativo de audífonos','Activo: '+R.nat.msg):warn('Puente nativo de audífonos',R.nat?R.nat.msg:'Disponible en esta app (no activado todavía). Pulsa “Arreglar automáticamente”.');
 if(m==='flx4'||m==='dual'||m==='split'||m==='native')ok('CUE por canal','Listo: el botón 🎧 CUE de cada canal se escucha en los audífonos ('+({flx4:'canales 3-4 de la FLX4',dual:'salida de audífonos elegida',split:'canal derecho',native:'canales 3-4 de la FLX4 por el puente nativo'}[m])+').');
 else warn('CUE por canal','Ahora DECKS solo manda 2 canales a la salida. Si en los audífonos oyes el master, lo hace la propia FLX4 (botón MASTER CUE), no DECKS: el CUE de cada canal no tiene por dónde salir. Pulsa “Arreglar automáticamente”.');
 if(R.mode==='flx4'&&m!=='flx4')bad('Modo 4 canales no disponible','Pediste monitores 1-2 + audífonos 3-4, pero la salida actual solo tiene '+n+' canales. Por ahora todo sale por estéreo.');
 else if(R.mode==='dual'&&m!=='dual')warn('Audífonos por otra salida','Elige abajo el dispositivo para los audífonos.');
 else ok('Modo activo',{dual:'Monitores por la salida elegida · audífonos por otra salida: '+(R.hpLabel||'—'),stereo:'Estéreo normal (sin audífonos separados)',split:'Audífonos divididos: izquierda = mezcla, derecha = pre-escucha',flx4:'4 canales: monitores = 1-2, audífonos = 3-4',native:'Puente nativo: monitores = 1-2 por el navegador · audífonos = 3-4 de la FLX4, solo CUE (HP MIX no aplica)'}[m]);
 if(R.err)bad('Aviso',R.err);
 return L;
}

/* ---------- ventana ---------- */
function modal(){
 let m=$('#mRoute');
 if(!m){m=document.createElement('div');m.className='modal';m.id='mRoute';document.body.appendChild(m);
  m.addEventListener('click',e=>{if(e.target===m||e.target.hasAttribute('data-close'))close();});}
 return m;
}
let liveRaf=0;
function close(){const m=$('#mRoute');if(m)m.classList.remove('open');cancelAnimationFrame(liveRaf);}
function lvl(a){a[0].getFloatTimeDomainData(a[2]);let x=0;for(let i=0;i<a[2].length;i+=2){const v=Math.abs(a[2][i]);if(v>x)x=v;}
 const y=x;a[1].getFloatTimeDomainData(a[2]);let z=0;for(let i=0;i<a[2].length;i+=2){const v=Math.abs(a[2][i]);if(v>z)z=v;}
 const f=v=>Math.max(0,Math.min(1,(20*Math.log10(v+1e-6)+48)/48));return[f(y),f(z)];}
function renderLive(){
 const m=$('#mRoute');if(!m||!m.classList.contains('open')||!R.mM)return;
 const a=lvl(R.mM),b=lvl(R.mP),set=(id,v)=>{const e=$(id,m);if(e)e.style.width=(v*100)+'%';};
 set('#rmML',a[0]);set('#rmMR',a[1]);set('#rmPL',b[0]);set('#rmPR',b[1]);
}
function liveLoop(){renderLive();liveRaf=requestAnimationFrame(liveLoop);}
function render(){
 const m=modal(),eff=R.lastEffective,n=(()=>{try{return ctx.destination.maxChannelCount;}catch(e){return 2;}})();
 const sel=ctx&&ctx.sinkId&&typeof ctx.sinkId==='string'?ctx.sinkId:'';
 const opts=[`<option value="">Salida predeterminada del sistema</option>`].concat(R.devs.filter(d=>d.deviceId!=='default'&&d.deviceId!=='communications').map((d,i)=>`<option value="${esc(d.deviceId)}" ${d.deviceId===sel?'selected':''}>${esc(d.label||('Salida '+(i+1)))}</option>`)).join('');
 const icon={ok:'✅',warn:'⚠️',bad:'❌'};
 const cur=(R.mode==='flx4'||R.mode==='dual'||R.mode==='native')?R.mode:(typeof SET!=='undefined'&&SET.split?'split':'stereo');
 const mode=(k,t,d,dis)=>`<label class="rmM ${eff===k||(cur===k)?'on':''} ${dis?'dis':''}"><input type="radio" name="rmMode" value="${k}" ${cur===k?'checked':''}><span><b>${t}</b><small>${d}</small></span></label>`;
 m.innerHTML=`<div class="mbox"><h2>🔊 Salida de audio<button class="x" data-close>✕</button></h2>
 <p class="mut" style="font-size:13px;margin-top:0">Aquí eliges por dónde suena DECKS: los <b>monitores</b> (parlantes) y tus <b>audífonos</b>. Con la DDJ-FLX4 conectada por USB, la salida master va por los canales 1-2 y los audífonos por los 3-4.</p>
 <h3>Diagnóstico</h3>
 <div class="brow"><button class="btn pri" id="rmFix">🛠 Arreglar automáticamente</button><button class="btn" id="rmCopy">📋 Copiar diagnóstico</button></div>
 ${R.fixLog&&R.fixLog.length?`<div class="rmDiag">${R.fixLog.map(x=>`<div class="rmD ${x.ok?'ok':'warn'}"><span>${x.ok?'✅':'⚠️'}</span><span><b>${esc(x.t)}</b></span></div>`).join('')}</div>`:''}
 <div class="rmDiag">${diag().map(x=>`<div class="rmD ${x.s}"><span>${icon[x.s]}</span><span><b>${esc(x.t)}</b><small>${esc(x.d)}</small></span></div>`).join('')}</div>
 <h3>1 · Dispositivo de salida</h3>
 <select class="in" id="rmSink" ${sinkSupported()?'':'disabled'}>${opts}</select>
 <div class="brow"><button class="btn" id="rmPick">Elegir salida…</button><button class="btn" id="rmRef">Actualizar lista</button></div>
 ${(n<4&&eff!=='native'&&R.sink&&FLX_RE.test(R.sinkLabel||''))?'<div class="brow"><button class="btn" id="rmReload">🔁 Reiniciar audio (abre la FLX4 en 4 canales)</button></div>':''}
 <h3>2 · Cómo se reparten monitores y audífonos</h3>
 ${mode('stereo','Estéreo normal','Todo por la salida elegida. Sin audífonos separados.',false)}
 ${mode('split','Audífonos divididos (cualquier tarjeta estéreo)','Izquierda = mezcla que escucha el público, derecha = pre-escucha. Úsalo con unos audífonos conectados a la misma salida (cable en Y).',false)}
 ${mode('flx4','DDJ-FLX4 / interfaz de 4 canales','Monitores = canales 1-2 · Audífonos = canales 3-4. '+(n>=4?'✔ Tu salida tiene '+n+' canales.':'⚠ Tu salida actual solo tiene '+n+' canales.'),false)}
 ${NAT()?mode('native','Audífonos por el puente nativo (canales 3-4 de la FLX4)','Los monitores salen por la salida elegida y el CUE por canal va a los canales 3-4 de la FLX4 con un ayudante nativo de CoreAudio. Sirve cuando el navegador solo abre 2 canales de la FLX4. '+(R.nat?(R.nat.ok?'✔ '+esc(R.nat.msg):'⚠ '+esc(R.nat.msg)):''),false):''}
 ${mode('dual','Audífonos por otra salida (jack del Mac, Bluetooth u otra tarjeta)','Los monitores salen por la salida elegida (la FLX4) y los audífonos por otro dispositivo. Sirve cuando la FLX4 solo abre 2 canales. La pre-escucha llega con un poco de retraso, normal para escuchar un tema antes de mezclarlo.',false)}
 <div id="rmHp" style="${R.mode==='dual'?'':'display:none'};margin:-2px 0 8px"><select class="in" id="rmHpSel">${[`<option value="">— elige la salida de audífonos —</option>`].concat(R.devs.filter(d=>d.deviceId!=='communications'&&d.deviceId!==sel).map((d,i)=>`<option value="${esc(d.deviceId)}" ${d.deviceId===R.hpSink?'selected':''}>${esc(d.label||('Salida '+(i+1)))}</option>`)).join('')}</select>${hpOut()?'':'<small class="mut">Este navegador no permite elegir una segunda salida.</small>'}</div>
 <div id="rmPh" style="${R.mode==='flx4'?'':'display:none'}"><label class="tg" style="border:none"><span>Audífonos en 4 canales<small>“Mezcla por software”: el control HP MIX de DECKS (o la perilla MIX de la Controladora por MIDI) mezcla master y pre-escucha. “Solo pre-escucha”: sale únicamente el canal con 🎧 CUE, y la mezcla la hace la propia FLX4.</small></span><select id="rmPhSel" class="in" style="width:auto"><option value="soft" ${R.phMix==='soft'?'selected':''}>Mezcla por software</option><option value="cue" ${R.phMix==='cue'?'selected':''}>Solo pre-escucha</option></select></label></div>
 <h3>3 · Pruebas de sonido</h3>
 <p class="mut" style="font-size:12.5px;margin:0 0 6px">Baja el volumen de tus parlantes y audífonos antes de probar. Cada tono dura un segundo.</p>
 <div class="rmT"><b>Monitores</b><button class="btn sm" data-t="m" data-p="-1">Izq.</button><button class="btn sm" data-t="m" data-p="1">Der.</button><button class="btn sm" data-t="m" data-p="0">Ambos</button></div>
 <div class="rmMeter"><i><b id="rmML"></b></i><i><b id="rmMR"></b></i></div>
 <div class="rmT"><b>Audífonos</b><button class="btn sm" data-t="p" data-p="-1">Izq.</button><button class="btn sm" data-t="p" data-p="1">Der.</button><button class="btn sm" data-t="p" data-p="0">Ambos</button></div>
 <div class="rmMeter"><i><b id="rmPL"></b></i><i><b id="rmPR"></b></i></div>
 <p class="mut" style="font-size:12px">Los medidores muestran lo que DECKS envía. Con música: activa 🎧 CUE en un canal del mezclador y mira que se mueva el medidor de audífonos.</p>
 <details class="th"><summary>Si no suena por donde esperas</summary><p>1) Elige “DDJ-FLX4” en el paso 1 (si no aparece, toca “Elegir salida…”).<br>2) Si dice que la salida tiene 2 canales: en Windows instala el driver de Pioneer DJ y en Configuración → Sonido → DDJ-FLX4 → Propiedades → Avanzado revisa el formato; en Mac usa Configuración de Audio MIDI. Mientras tanto usa “Audífonos divididos”.<br>3) Si escuchas la mezcla en los audífonos pero no en los monitores (o al revés), mira el modo del paso 2 y prueba de nuevo.<br>4) La perilla de volumen de audífonos de la FLX4 es física: súbela. En DECKS también existe HP VOL.<br>5) Dentro de claude.ai el navegador bloquea la elección de salida y el MIDI: abre el sitio, el HTML o el instalador.</p></details>
 </div>`;
 m.classList.add('open');
 $('#rmSink',m).onchange=async e=>{const o=e.target.selectedOptions[0];await setSink(e.target.value,o&&o.value?o.textContent:'');render();};
 $('#rmFix',m).onclick=autoFix;$('#rmCopy',m).onclick=copyDiag;
 $('#rmPick',m).onclick=pickOutput;$('#rmRef',m).onclick=async()=>{await listDevices();render();};
 $$('input[name=rmMode]',m).forEach(r=>r.onchange=()=>setMode(r.value));
 {const rl=$('#rmReload',m);if(rl)rl.onclick=()=>location.reload();}
 {const hs=$('#rmHpSel',m);if(hs)hs.onchange=()=>{R.hpSink=hs.value;R.hpLabel=hs.value?hs.selectedOptions[0].textContent:'';LSset('dj_route_hpsink',R.hpSink);LSset('dj_route_hplabel',R.hpLabel);apply();render();};}
 {const ps=$('#rmPhSel',m);if(ps)ps.onchange=()=>{R.phMix=ps.value;LSset('dj_route_phmix',R.phMix);apply();};}
 $$('[data-t]',m).forEach(b=>b.onclick=()=>tone(b.dataset.t,+b.dataset.p));
 cancelAnimationFrame(liveRaf);liveLoop();
}
async function setMode(k){
 R.mode=k;LSset('dj_route_mode',k);
 if(k==='native'){const r=await natStart();if(!r.ok)toast('Puente nativo: '+r.msg,4200);}
 else if(R.nat)await natStop();
 if(typeof SET!=='undefined'){SET.split=(k==='split');if(typeof saveSet==='function')saveSet();if(typeof syncSettingsUI==='function')syncSettingsUI();}
 apply();render();
 if(k==='dual'&&!R.hpSink)toast('Elige abajo la salida para los audífonos.',3000);
 if(k==='flx4'&&!canFlx4())toast('Tu salida actual solo tiene 2 canales. Elige la FLX4 en el paso 1.',3600);
}
async function open(){await listDevices();render();}

/* ---------- puente nativo de audífonos (solo app de Mac): CUE a los canales 3-4 de la FLX4 ---------- */
async function natStart(){
 if(!NAT())return{ok:false,msg:'Solo disponible en la app de Mac.'};
 let r;try{r=await NAT().hpStart({device:'FLX4',firstChannel:2,rate:ctx.sampleRate});}catch(e){r={ok:false,msg:String(e&&e.message||e)};}
 R.nat=r;if(!r.ok)return r;
 if(!R.natNode){
  const code="class P extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2048);this.n=0;}process(i){const x=i[0];if(!x||!x.length)return true;const L=x[0],Rr=x[1]||x[0];for(let k=0;k<L.length;k++){this.b[this.n++]=L[k];this.b[this.n++]=Rr[k];if(this.n>=this.b.length){const o=this.b.slice();this.port.postMessage(o,[o.buffer]);this.n=0;}}return true;}}registerProcessor('hp-cap',P);";
  try{
   await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
   const n=new AudioWorkletNode(ctx,'hp-cap',{numberOfInputs:1,numberOfOutputs:1,channelCount:2,channelCountMode:'explicit',outputChannelCount:[1]});
   const z=ctx.createGain();z.gain.value=0;n.connect(z);z.connect(ctx.destination);
   n.port.onmessage=e=>{if(R.natOn&&NAT())NAT().hpWrite(e.data);};R.natNode=n;
  }catch(e){R.nat={ok:false,msg:'No pude crear el captador de audio: '+(e&&e.message||e)};return R.nat;}
 }
 return r;
}
async function natStop(){if(NAT()&&R.nat){try{await NAT().hpStop();}catch(e){}}R.nat=null;R.natOn=false;}

/* ---------- arreglo automático y diagnóstico copiable ---------- */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const realDev=d=>d.deviceId!=='default'&&d.deviceId!=='communications';
function pickHpDevice(){
 const c=R.devs.filter(d=>realDev(d)&&!FLX_RE.test(d.label||''));
 return c.find(d=>/auricular|headphone|airpods|bluetooth|externo|external/i.test(d.label||''))||c.find(d=>/macbook|built-in|integrad|altavoces|speaker/i.test(d.label||''))||c[0];
}
function fixKnobs(L){
 if(typeof HP==='undefined')return;
 if(HP.mix>0.9&&window.CTL&&CTL.hpmix){CTL.hpmix.set(0.5);L(true,'La perilla HP MIX estaba toda hacia MASTER: la dejé al centro para oír CUE y master.');}
 if(HP.vol<0.2&&window.CTL&&CTL.hpvol){CTL.hpvol.set(0.7);L(true,'El volumen de audífonos estaba casi en cero: lo subí.');}
}
function useDual(L){
 const dev=pickHpDevice();
 if(!dev){L(false,'No encontré otra salida para los audífonos. Conecta unos audífonos al Mac (o por Bluetooth), vuelve a pulsar este botón, o usa solo el MASTER CUE de la FLX4.');return false;}
 R.hpSink=dev.deviceId;R.hpLabel=dev.label;LSset('dj_route_hpsink',R.hpSink);LSset('dj_route_hplabel',R.hpLabel);
 setMode('dual');L(true,'La FLX4 solo abre 2 canales en este equipo: puse los audífonos (CUE por canal) en «'+dev.label+'». Los monitores siguen por la FLX4.');return true;
}
async function autoFix(){
 R.fixLog=[];R.err='';const L=(ok,t)=>R.fixLog.push({ok,t});
 const b=$('#rmFix');if(b){b.disabled=true;b.textContent='Revisando…';}
 try{
  if(ctx.state!=='running'){try{await ctx.resume();}catch(e){}}
  L(ctx.state==='running','Audio '+(ctx.state==='running'?'activo.':'en pausa: toca cualquier botón de DECKS.'));
  const md=window.PULSE&&PULSE._MIDI;
  if(md&&!/conectada/.test(md.status)){const c=$('#pbM');if(c)c.click();await sleep(900);}
  if(md)L(/conectada/.test(md.status),'Controladora por MIDI: '+md.status);
  await listDevices();
  const flx=R.devs.find(d=>FLX_RE.test(d.label||'')&&realDev(d));
  if(!flx){L(false,'No veo la FLX4 como salida de audio: revisa el cable USB y que esté encendida. Luego pulsa de nuevo.');}
  else{
   const cur=ctx.sinkId&&typeof ctx.sinkId==='string'?ctx.sinkId:'';
   if(cur!==flx.deviceId){if(await setSink(flx.deviceId,flx.label))L(true,'Elegí «'+flx.label+'» como salida.');else{L(false,R.err||'No pude elegir la FLX4.');}}
   else L(true,'La FLX4 ya es la salida elegida.');
   if(canFlx4()){setMode('flx4');R.phMix='soft';LSset('dj_route_phmix','soft');apply();L(true,'FLX4 con 4 canales: monitores 1-2 y audífonos 3-4. El CUE por canal sale por el jack de audífonos de la FLX4.');fixKnobs(L);}
   else if(NAT()){
    await setMode('native');
    if(R.nat&&R.nat.ok){L(true,'Chromium solo abre 2 canales de la FLX4, así que activé el puente nativo: monitores 1-2 por el navegador y audífonos (CUE por canal) en los canales 3-4 de la FLX4. '+R.nat.msg);fixKnobs(L);}
    else{L(false,'El puente nativo no arrancó: '+(R.nat?R.nat.msg:'sin respuesta'));useDual(L);}
   }
   else if(!LSget('dj_route_fixed',0)){
    LSset('dj_route_fixed',1);LSset('dj_route_autofix',1);
    L(true,'Reabriendo el audio directamente en la FLX4 para pedirle sus 4 canales… (se vacían las pistas cargadas)');render();toast('🔁 Reiniciando el audio…',1500);setTimeout(()=>location.reload(),1200);return;}
   else useDual(L);
  }
  LSset('dj_route_fixed',0);
 }catch(e){L(false,'Algo falló: '+(e&&e.message||e));}
 render();
}
// después de reiniciar por “Arreglar automáticamente”: ver si ahora hay 4 canales o pasar al plan B
function postReload(){
 if(!LSget('dj_route_autofix',0))return;LSset('dj_route_autofix',0);
 R.fixLog=[];const L=(ok,t)=>R.fixLog.push({ok,t});
 if(canFlx4()){setMode('flx4');R.phMix='soft';LSset('dj_route_phmix','soft');apply();L(true,'FLX4 abierta con 4 canales: el CUE por canal sale por el jack de audífonos de la FLX4.');fixKnobs(L);toast('✔ FLX4 con 4 canales',2600);}
 else{L(false,'Aun reiniciando, el sistema entrega solo 2 canales a la FLX4.');useDual(L);}
 LSset('dj_route_fixed',0);open();
}
function diagText(){
 const n=(()=>{try{return ctx.destination.maxChannelCount;}catch(e){return '?';}})();
 const md=window.PULSE&&PULSE._MIDI;
 const L=['DECKS · diagnóstico de salida','Navegador: '+navigator.userAgent,
  'Audio: '+ctx.state+' · '+ctx.sampleRate+' Hz · latencia base '+Math.round((ctx.baseLatency||0)*1000)+' ms · salida '+Math.round((ctx.outputLatency||0)*1000)+' ms',
  'Canales máximos de la salida: '+n+' · channelCount: '+(ctx.destination.channelCount)+' · sinkId: '+(typeof ctx.sinkId==='string'?(ctx.sinkId||'(predeterminada)'):'(objeto)'),
  'Modo elegido: '+R.mode+' · modo efectivo: '+R.lastEffective+' · mezcla de audífonos: '+R.phMix,
  'HP MIX: '+(typeof HP!=='undefined'?HP.mix.toFixed(2)+' · HP VOL: '+HP.vol.toFixed(2):'?'),
  'Audífonos por otra salida: '+(R.hpLabel||'—'),
  'Puente nativo: '+(NAT()?(R.nat?(R.nat.ok?'activo · ':'falló · ')+R.nat.msg:'disponible, sin activar'):'no disponible'),
  'Salidas de audio: '+(R.devs.map(d=>d.label||d.deviceId).join(' | ')||'—'),
  'MIDI: '+(md?md.status:'—'),'',...diag().map(x=>'['+x.s+'] '+x.t+': '+x.d)];
 return L.join('\n');
}
async function copyDiag(){
 const t=diagText();
 try{await navigator.clipboard.writeText(t);toast('📋 Diagnóstico copiado: pégalo en el chat',2600);}
 catch(e){const ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');toast('📋 Diagnóstico copiado',2200);}catch(_){toast('No pude copiar',2000);}ta.remove();}
}

/* ---------- botones ---------- */
function mount(){
 const hb=document.createElement('button');hb.className='hb';hb.id='btnRoute';hb.title='Salida de audio: monitores y audífonos';hb.textContent='🔊';hb.setAttribute('aria-label','Salida de audio');hb.onclick=open;
 const bar=$('.hbtns');if(bar)bar.prepend(hb);
 const chip=document.createElement('button');chip.className='pbChip';chip.id='pbRoute';chip.textContent='🔊 Salida';chip.onclick=open;
 const mc=$('#pbM');if(mc)mc.after(chip);
 const ab=$('#btnSetRoute');if(ab)ab.onclick=()=>{$('#mSet').classList.remove('open');open();};
}
window.ROUTE={init,apply,open,tone,state:R,build4,effective,setMode};
mount();
})();
