/* ================= DECKS · MPK mini =================
   Área propia para el teclado AKAI MPK mini (25 teclas, 8 pads, 8 perillas y joystick).
   Funciona igual que el área de la FLX4: panel con el equipo dibujado, calibración (aprender),
   señales en vivo y un capítulo propio en la Academia.
   - Es independiente de la FLX4: escucha solo los puertos MIDI que se llamen MPK o AKAI.
   - Todo se puede tocar también con el mouse, así que las lecciones funcionan sin el equipo.
   - Los códigos MIDI exactos de cada MPK mini varían: «Calibrar» los aprende. Sin calibrar usa una suposición
     (pads por el canal 10, perillas CC 70-77) que debes confirmar con «Últimas señales». */
(()=>{
'use strict';
const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
const LSK='dj_mpk';
const cfg=Object.assign({pads:[],ccs:[],mode:'samp',deck:'A',snap:true,chord:false,repeat:false,base:48},(()=>{try{return JSON.parse(localStorage.getItem(LSK))||{};}catch(e){return{};}})());
const save=()=>{try{localStorage.setItem(LSK,JSON.stringify(cfg));}catch(e){}};
const M={acc:null,ins:[],name:'',status:'Sin conectar',log:[],wiz:null,held:{},pad:{},knob:Array(8).fill(0.5),bend:0,mod:0,steady:[],used:new Set()};
const NOTE=['Do','Do#','Re','Re#','Mi','Fa','Fa#','Sol','Sol#','La','La#','Si'];
const MODES={samp:['SAMPLER','Suena un sonido propio en cada pad: bombo, caja, aplauso, platillo…'],hot:['HOT CUE','Guarda y salta a puntos del tema que suena en el deck elegido.'],loop:['BEAT LOOP','Cada pad repite un trozo del tema (1, 2, 4… tiempos).'],padfx:['PAD FX','Efectos de golpe mientras mantienes el pad.']};
const KNOBS=[['A','filter','FILTRO A'],['B','filter','FILTRO B'],['A','low','GRAVES A'],['B','low','GRAVES B'],[null,'fxlvl','BEAT FX'],['A','fader','VOL A'],['B','fader','VOL B'],[null,'master','MASTER']];
const ev2=k=>{try{ev(k);}catch(e){}};
const dk=()=>cfg.deck==='B'?B:A;

/* ---------- el teclado toca en el tono del tema ---------- */
function rootOf(cam){const n=parseInt(cam),minor=/A/i.test(cam);return{pc:(((minor?9:0)+(n-8)*7)%12+12)%12,minor};}
function scaleList(){
 const d=dk(),cam=d&&d.loaded&&d.pa&&d.pa.cam;if(!cfg.snap||!cam)return null;
 const r=rootOf(cam),S=r.minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11],L=[];
 for(let n=0;n<128;n++)if(S.includes(((n-r.pc)%12+12)%12))L.push(n);return{L,cam,r};
}
function pitches(n){
 const sc=scaleList();if(!sc)return{list:[n],snapped:n,cam:null};
 let bi=0,bd=99;sc.L.forEach((x,i)=>{const dd=Math.abs(x-n);if(dd<bd||(dd===bd&&x<sc.L[bi])){bd=dd;bi=i;}});
 const list=cfg.chord?[sc.L[bi],sc.L[bi+2],sc.L[bi+4]].filter(x=>x!=null):[sc.L[bi]];
 return{list,snapped:sc.L[bi],cam:sc.cam,moved:sc.L[bi]!==n};
}
let synG=null;const voices={};
function synth(){if(synG||typeof ctx==='undefined'||!ctx||typeof masterG==='undefined'||!masterG)return synG;synG=ctx.createGain();synG.gain.value=0.5;synG.connect(masterG);return synG;}
function noteOn(n,vel){
 if(!synth())return;try{resumeCtx();}catch(e){}
 noteOff(n);const p=pitches(n),t=ctx.currentTime,vs=[];
 p.list.forEach(m=>{
  const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain();
  o.type='sawtooth';o.frequency.value=440*Math.pow(2,(m-69)/12);o.detune.value=M.bend*200;
  f.type='lowpass';f.frequency.value=900+M.mod*6000;f.Q.value=2;
  const v=0.18*(vel/127)/Math.sqrt(p.list.length);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+0.015);
  o.connect(f);f.connect(g);g.connect(synG);o.start(t);vs.push({o,f,g});
 });
 voices[n]=vs;ev2('mpkKey');if(p.moved)ev2('mpkSnap');if(p.list.length>1)ev2('mpkChord');
 M.last=p;uiKey(n,true);
}
function noteOff(n){
 const vs=voices[n];if(!vs)return;delete voices[n];const t=ctx.currentTime;
 vs.forEach(({o,g})=>{try{g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(0,t+0.18);o.stop(t+0.22);}catch(e){}});
 uiKey(n,false);
}
function synthAll(fn){Object.values(voices).forEach(vs=>vs.forEach(fn));}

/* ---------- pads ---------- */
let rep={};
function hitDeck(){return dk();}
function padOn(i,vel,fromHW){
 const bB=i>=8;i=i%8;const d=bB?(cfg.deck==='B'?A:B):hitDeck(),mode=cfg.mode;M.pad[i+(bB?8:0)]=1;M.padB=M.padB||{};M.padB[i]=bB;uiPad(i,true);if(bB)ev2('mpkBancoB');ev2('mpkPad');ev2('mpkPad'+mode);M.used.add(i);
 const now=performance.now();if(M.lastPad===i&&now-M.lastT<700){ev2('mpkRepeatHW');}M.lastPad=i;M.lastT=now;M.steady.push(now);if(M.steady.length>9)M.steady.shift();
 if(M.steady.length>=6){const iv=M.steady.slice(1).map((x,k)=>x-M.steady[k]),med=[...iv].sort((a,b)=>a-b)[iv.length>>1];
  if(med>150&&med<1500&&iv.every(x=>Math.abs(x-med)/med<0.14)){ev2('mpkSteady');M.steady.length=0;}}
 try{
  if(mode==='samp'){playSample(i,d);}
  else if(mode==='hot'){d.padMode='hot';d.hotPress(i);d.ui();ev2('mpkHot'+(d.hot[i]==null?'':'Set'));}
  else if(mode==='loop'){d.padMode='loop';d.padPress(i);d.ui();}
  else if(mode==='padfx'){d.padMode='padfx';d.pfxDown(i);d.ui();}
 }catch(e){}
 if(cfg.repeat&&mode==='samp'){
  const bpm=d&&d.loaded&&d.effBpm?d.effBpm():120,ms=Math.max(60,60000/bpm/2);
  clearInterval(rep[i]);rep[i]=setInterval(()=>{try{playSample(i,d);}catch(e){}ev2('mpkRepeat');uiPad(i,true);setTimeout(()=>uiPad(i,!!M.pad[i]),60);},ms);
 }
}
function padOff(i){
 const bB=i>=8;i=i%8;M.pad[i+(bB?8:0)]=0;uiPad(i,false);clearInterval(rep[i]);delete rep[i];
 if(cfg.mode==='padfx'){try{(bB?(cfg.deck==='B'?A:B):hitDeck()).pfxUp(i);}catch(e){}}
}

/* ---------- perillas, joystick ---------- */
function knob(k,v){
 M.knob[k]=v;const [id,name]=KNOBS[k],C=window.CTL;ev2('mpkKnob');ev2('mpkKnob'+(k+1));
 if(C){try{
  if(name==='filter'||name==='low'){const cv=v*2-1;C[id][name].set(Math.abs(cv)<0.04?0:cv);}
  else if(id)C[id][name].set(v);else C[name].set(v);
 }catch(e){}}
 uiKnob(k);
}
function bend(v){M.bend=v;synthAll(x=>{try{x.o.detune.value=v*200;}catch(e){}});if(Math.abs(v)>0.2)ev2('mpkJoy');uiJoy();}
function modw(v){M.mod=v;synthAll(x=>{try{x.f.frequency.value=900+v*6000;}catch(e){}});if(v>0.2)ev2('mpkJoy');uiJoy();}

/* ---------- MIDI de entrada ---------- */
const padKey=(ch,n)=>ch+':'+n;
function msg(data){
 const st=data[0],d1=data[1],d2=data[2]||0,type=st&0xF0,ch=st&0x0F;
 if(type===0xF0||st===0xFE||st===0xF8)return;
 M.log.unshift([st.toString(16),d1.toString(16),d2]);if(M.log.length>12)M.log.length=12;
 const lg=q('#mpkLog');if(lg)lg.textContent=M.log.map(x=>x.join(' ')).join('\n');
 const on=type===0x90&&d2>0,off=type===0x80||(type===0x90&&d2===0);
 if(M.wiz){
  const w=M.wiz;
  if((w.kind==='pad'||w.kind==='padB')&&on){const k=padKey(ch,d1);if(!w.tmp.includes(k)){w.tmp.push(k);wizStep();}return;}
  if(w.kind==='knob'&&type===0xB0&&d1!==1&&d1!==64){if(!w.tmp.includes(d1)){w.tmp.push(d1);wizStep();}return;}
  if(w.kind==='knob'&&type===0xB0)return;
 }
 if(on||off){
  const pi=cfg.pads.length?cfg.pads.indexOf(padKey(ch,d1)):(ch===9&&d1>=36&&d1<52?d1-36:-1);
  if(pi>=0){on?padOn(pi,d2,true):padOff(pi);return;}
  if(ch===9)return;
  on?noteOn(d1,d2):noteOff(d1);return;
 }
 if(type===0xB0){
  if(d1===1){modw(d2/127);return;}
  const ki=cfg.ccs.length?cfg.ccs.indexOf(d1):(d1>=70&&d1<=77?d1-70:-1);
  if(ki>=0)knob(ki,d2/127);return;
 }
 if(type===0xE0){bend(((d2<<7|d1)-8192)/8192);}
}
function wizStep(){
 const w=M.wiz,n=w.tmp.length;
 if(n>=8){if(w.kind==='pad')cfg.pads=w.tmp.concat(cfg.pads.slice(8));else if(w.kind==='padB')cfg.pads=cfg.pads.slice(0,8).concat(w.tmp);else cfg.ccs=w.tmp;save();M.wiz=null;ev2('mpkCal');}
 render();
}

function bind(){
 if(!M.acc)return;M.ins.forEach(i=>{if(i.onmidimessage===onm)i.onmidimessage=null;});
 M.ins=[...M.acc.inputs.values()].filter(p=>/mpk|akai/i.test(p.name||''));
 M.ins.forEach(i=>{i.onmidimessage=onm;});
 M.name=M.ins[0]?M.ins[0].name:'';
 M.status=M.ins[0]?M.name+' conectado':'No encuentro el MPK mini: conéctalo por USB (también puedes tocar con el mouse).';
 const b=q('#btnMpk');if(b){b.classList.toggle('on',!!M.ins[0]);b.textContent='🎹 MPK'+(M.ins[0]?' ✓':'');}
 if(q('#mMpk.open'))render();
}
const onm=e=>msg(e.data);
async function connect(){
 if(!navigator.requestMIDIAccess){M.status='Este navegador no tiene MIDI: usa la app de Mac, Chrome o Edge.';render();return;}
 try{M.acc=M.acc||await navigator.requestMIDIAccess();M.acc.onstatechange=bind;bind();}
 catch(e){M.status='No se pudo abrir MIDI: '+(e&&e.message||e);render();}
}

/* ---------- interfaz ---------- */
const BLACK=[1,3,6,8,10];
function keysHTML(){
 let h='';for(let i=0;i<25;i++){const n=cfg.base+i,b=BLACK.includes(n%12);h+=`<button class="mk ${b?'blk':'wht'}" data-n="${n}" title="${NOTE[n%12]}"></button>`;}return h;
}
function lessonsHTML(){
 if(typeof LESSONS==='undefined'||typeof LEVELS==='undefined')return'';
 const lv=LEVELS.find(l=>l.id==='mpk');if(!lv)return'';
 const done=lv.idx.filter(i=>PROG[i]).length;
 return `<h3>Academia MPK · ${done}/${lv.idx.length}</h3>`+lv.idx.map((i,k)=>`<button class="les ${PROG[i]?'done':''}" data-les="${i}"><span class="n">${PROG[i]?'✓':k+1}</span><span><b>${LESSONS[i].t}</b><small>${LESSONS[i].d}</small></span></button>`).join('');
}
function render(){
 let m=q('#mMpk');
 if(!m){m=document.createElement('div');m.className='modal';m.id='mMpk';document.body.appendChild(m);
  m.addEventListener('click',e=>{if(e.target===m||e.target.hasAttribute('data-close')){m.classList.remove('open');M.wiz=null;}});}
 const top=(q('#mMpk .mbox')||{}).scrollTop||0;
 const w=M.wiz,cal=cfg.pads.length>=8&&cfg.ccs.length===8;
 m.innerHTML=`<div class="mbox mpkbox"><h2>🎹 MPK mini<button class="x" data-close>✕</button></h2>
 <p style="font-weight:700" id="mpkSt">${M.status}</p>
 <div class="mpkTop"><button class="btn" id="mpkConn">${M.acc?'Buscar de nuevo':'Conectar MPK mini'}</button>
  <label>Deck <select id="mpkDeck" class="in"><option ${cfg.deck==='A'?'selected':''}>A</option><option ${cfg.deck==='B'?'selected':''}>B</option></select></label>
  <label>Octava <button class="btn" id="mpkOm">−</button><button class="btn" id="mpkOp">+</button></label></div>
 <div class="mpkDev">
  <div class="mpkCtl"><div class="mpkKn">${KNOBS.map((k,i)=>`<label class="mkn"><input type="range" min="0" max="127" value="${Math.round(M.knob[i]*127)}" data-k="${i}"><span>K${i+1}</span><small>${k[2]}</small></label>`).join('')}</div>
   <div class="mpkJoy"><div id="mpkJoyDot"></div><small>JOYSTICK<br>↔ tono · ↕ brillo</small></div></div>
  <div class="mpkPads">${[4,5,6,7,0,1,2,3].map(i=>`<button class="mpad" data-p="${i}"><b>${i+1}</b></button>`).join('')}</div>
 </div>
 <div class="mpkKeys" id="mpkKeys">${keysHTML()}</div>
 <h3>Qué hace cada cosa</h3>
 <p class="mut" style="font-size:13px;line-height:1.5">MPK mini (MK1, MK2 o MK3): si tu equipo tiene el botón <b>BANK A/B</b> (PAD BANK en algunos modelos), el banco A toca el deck elegido y el B el otro deck. Si tiene botones <b>CC</b> o <b>PROG CHANGE</b>, déjalos apagados para que los pads envíen notas. ARP, TAP TEMPO, FULL LEVEL y NOTE REPEAT son del equipo (los modelos MK1 no tienen todos). El joystick, por defecto, dobla el tono a los lados y mueve la rueda de modulación arriba y abajo. Si tu modelo tiene pantalla, muestra el valor de 000 a 127 al mover algo: compáralo con «Últimas señales». Calibra siempre con el mismo programa (por ejemplo el 1: PROG SELECT + pad 1): cada programa puede enviar otros códigos.</p>
 <div class="mpkSet">
  <div class="tg"><div>Pads en modo<small>${MODES[cfg.mode][1]}</small></div><select id="mpkMode" class="in">${Object.keys(MODES).map(k=>`<option value="${k}" ${cfg.mode===k?'selected':''}>${MODES[k][0]}</option>`).join('')}</select></div>
  <div class="tg"><div>NOTE REPEAT de DECKS<small>En SAMPLER, mantén un pad y se repite a corcheas del tempo del deck. Tu MPK tiene su propio NOTE REPEAT (sigue su TAP TEMPO): si lo usas, deja este apagado para no duplicar.</small></div><button class="sw2 ${cfg.repeat?'on':''}" id="mpkRep"></button></div>
  <div class="tg"><div>Teclado en tono<small>Las teclas se ajustan a la escala del tema del deck (por su código Camelot): nunca desafina.</small></div><button class="sw2 ${cfg.snap?'on':''}" id="mpkSnap"></button></div>
  <div class="tg"><div>Acordes<small>Cada tecla toca un acorde de tres notas de esa escala.</small></div><button class="sw2 ${cfg.chord?'on':''}" id="mpkChord"></button></div>
  <p class="mut" style="font-size:13px" id="mpkKey">${keyText()}</p>
 </div>
 <h3>Calibrar (aprender tu MPK)</h3>
 <p class="mut" style="font-size:13px;line-height:1.5">${cal?'✔ Pads y perillas aprendidos.':'Sin calibrar: se supone banco A = notas 36-43 y banco B = 44-51 por el canal 10, y perillas CC 70-77. Confírmalo en «Últimas señales» o calibra.'}</p>
 <div class="mpkTop"><button class="btn" id="mpkCalP">${w&&w.kind==='pad'?'Cancelar':'Calibrar pads'}</button><button class="btn" id="mpkCalB">${w&&w.kind==='padB'?'Cancelar':'Calibrar banco B'}</button><button class="btn" id="mpkCalK">${w&&w.kind==='knob'?'Cancelar':'Calibrar perillas'}</button><button class="btn" id="mpkClr">Olvidar</button></div>
 ${w?`<p style="color:var(--acc);font-weight:700">${w.kind!=='knob'?(w.kind==='padB'?'Con PAD BANK en B, toca':'Con PAD BANK en A, toca')+' el pad '+(w.tmp.length+1)+' (se numeran como en pantalla)':'Mueve la perilla K'+(w.tmp.length+1)}… (${w.tmp.length}/8)</p>`:''}
 <h3>Últimas señales</h3><pre class="aiout" id="mpkLog" style="font-size:12px;min-height:40px">${M.log.map(x=>x.join(' ')).join('\n')||'Toca una tecla, un pad o una perilla…'}</pre>
 ${lessonsHTML()}
 <h3>Lo que ya funciona en DECKS y se aplica aquí</h3>
 <ul class="mpkWhy"><li><b>Un control, una función</b>: cada perilla hace una sola cosa visible en pantalla.</li><li><b>El deck te dice qué pasó</b>: los pads se encienden en la pantalla y los hot cues se guardan por tema.</li><li><b>Lecciones que miran lo que haces</b>: cada paso se cumple solo cuando lo haces de verdad.</li><li><b>Sin equipo también se aprende</b>: todo es tocable con el mouse.</li><li><b>Tonalidad Camelot</b>: el mismo código que usa la sugerencia del siguiente tema ahora guía tus teclas.</li></ul>
 </div>`;
 const g=s=>m.querySelector(s);
 g('#mpkConn').onclick=connect;
 g('#mpkDeck').onchange=e=>{cfg.deck=e.target.value;save();render();};
 g('#mpkOm').onclick=()=>{cfg.base=Math.max(12,cfg.base-12);save();render();};g('#mpkOp').onclick=()=>{cfg.base=Math.min(84,cfg.base+12);save();render();};
 g('#mpkMode').onchange=e=>{cfg.mode=e.target.value;save();render();};
 [['Rep','repeat'],['Snap','snap'],['Chord','chord']].forEach(([id,k])=>g('#mpk'+id).onclick=()=>{cfg[k]=!cfg[k];save();render();});
 g('#mpkCalP').onclick=()=>{M.wiz=M.wiz&&M.wiz.kind==='pad'?null:{kind:'pad',tmp:[]};render();};
 g('#mpkCalB').onclick=()=>{M.wiz=M.wiz&&M.wiz.kind==='padB'?null:{kind:'padB',tmp:[]};render();};
 g('#mpkCalK').onclick=()=>{M.wiz=M.wiz&&M.wiz.kind==='knob'?null:{kind:'knob',tmp:[]};render();};
 g('#mpkClr').onclick=()=>{if(!confirm('¿Olvidar la calibración del MPK mini?'))return;cfg.pads=[];cfg.ccs=[];save();render();};
 m.querySelectorAll('[data-p]').forEach(b=>{const i=+b.dataset.p;
  b.addEventListener('pointerdown',e=>{e.preventDefault();padOn(i,110);});
  const u=()=>{if(M.pad[i])padOff(i);};b.addEventListener('pointerup',u);b.addEventListener('pointerleave',u);b.addEventListener('pointercancel',u);});
 m.querySelectorAll('.mk').forEach(b=>{const n=+b.dataset.n;
  b.addEventListener('pointerdown',e=>{e.preventDefault();noteOn(n,100);});
  const u=()=>{if(voices[n])noteOff(n);};b.addEventListener('pointerup',u);b.addEventListener('pointerleave',u);b.addEventListener('pointercancel',u);});
 m.querySelectorAll('[data-k]').forEach(r=>r.addEventListener('input',()=>knob(+r.dataset.k,r.value/127)));
 m.querySelectorAll('[data-les]').forEach(b=>b.addEventListener('click',()=>{m.classList.remove('open');startLesson(+b.dataset.les);}));
 uiJoy();const bx=q('#mMpk .mbox');if(bx)bx.scrollTop=top;
}
function keyText(){
 const d=dk(),cam=d&&d.loaded&&d.pa&&d.pa.cam;
 if(!cfg.snap)return'Teclado libre: suenan las notas tal cual.';
 return cam?`Deck ${cfg.deck}: tono ${cam} (${rootOf(cam).minor?'menor':'mayor'}). Las teclas se ajustan a esa escala.`:`Deck ${cfg.deck} sin tema o sin tonalidad: el teclado suena libre hasta que cargues un tema.`;
}
const uiKey=(n,on)=>{const b=q(`#mpkKeys [data-n="${n}"]`);if(b)b.classList.toggle('hit',on);};
const uiPad=(i,on)=>{const b=q(`#mMpk [data-p="${i}"]`);if(b)b.classList.toggle('hit',on);};
const uiKnob=k=>{const r=q(`#mMpk [data-k="${k}"]`);if(r)r.value=Math.round(M.knob[k]*127);};
function uiJoy(){const d=q('#mpkJoyDot');if(d){d.style.left=(50+M.bend*40)+'%';d.style.top=(50-M.mod*40)+'%';}}

/* ---------- lecciones de la Academia (capítulo propio) ---------- */
const kv=k=>M.knob[k];
const MPK_L=[
 {t:'Conoce tu MPK mini',d:'Teclas, pads, perillas y joystick',
  intro:'El MPK mini no mezcla: toca. Tiene 25 teclas para notas, 8 pads para golpes y samples, 8 perillas para efectos y un joystick para doblar el sonido. Abre 🎹 MPK para verlo dibujado: lo que toques en el equipo se enciende en pantalla.',
  prep:async()=>{openPanel();},
  steps:[
   {t:'Toca 4 teclas del MPK (o de la pantalla).',ok:()=>E('mpkKey')>=4},
   {t:'Golpea 4 pads.',ok:()=>E('mpkPad')>=4},
   {t:'Mueve 3 perillas distintas.',ok:()=>[1,2,3,4,5,6,7,8].filter(k=>E('mpkKnob'+k)>0).length>=3},
   {t:'Mueve el joystick: izquierda/derecha dobla el tono, arriba abre el brillo.',ok:()=>E('mpkJoy')>=1},
  ],tip:'Si algo no responde, mira «Últimas señales» en el panel: si llegan códigos, usa Calibrar; si no llega nada, revisa el cable USB.'},
 {t:'Pads: ritmo con los dedos',d:'Finger drumming con el sampler',
  intro:'Tocar los pads con los dedos es la base del beatmaking. Lo importante no es la velocidad sino lo parejo: un golpe cada vez a la misma distancia. Pon un tema en A para sentir el pulso mientras tocas.',
  prep:async()=>{cfg.mode='samp';save();try{await loadDemo(A,'d2');}catch(e){}openPanel();},
  steps:[
   {t:'Con los pads en SAMPLER, toca BOMBO (pad 1) 8 veces.',ok:()=>E('mpkPadsamp')>=8},
   {t:'Usa al menos 3 pads distintos: bombo, caja o aplauso y platillo.',ok:()=>M.used.size>=3},
   {t:'Mantén un golpe parejo: 8 golpes con la misma distancia (el panel lo detecta solo).',ok:()=>E('mpkSteady')>=1},
  ],tip:'Primero el bombo en cada tiempo, luego la caja en el 2 y el 4, y el platillo entre medio.'},
 {t:'Hot cues con los pads',d:'Guarda y salta con las manos libres',
  intro:'Con los pads en HOT CUE el MPK hace lo mismo que los pads de la controladora: el primer toque guarda el punto, los siguientes saltan a él. Así marcas la intro, el drop y el break de un tema.',
  prep:async()=>{cfg.mode='hot';save();try{await loadDemo(A,'d2');A.togglePlay();}catch(e){}openPanel();},
  steps:[
   {t:'Con el tema sonando en A, guarda 3 hot cues en pads distintos (pads en HOT CUE).',ok:()=>A.hot.filter(h=>h!=null).length>=3},
   {t:'Salta entre ellos al ritmo: 6 saltos.',ok:()=>E('hotJump')>=6},
  ],tip:'Guarda un cue en el 1 de cada parte: así los saltos caen siempre en el pulso.'},
 {t:'Perillas: filtro y graves',d:'Mover el sonido en vivo con las 8 perillas',
  intro:'Las 8 perillas controlan el mezclador de DECKS: K1 y K2 son el filtro de cada deck, K3 y K4 los graves, K5 el nivel del Beat FX, K6 y K7 los volúmenes y K8 el master. El filtro es lo más usado: cerrarlo y abrirlo hace subidas y caídas.',
  prep:async()=>{try{await loadDemo(A,'d2');A.togglePlay();}catch(e){}openPanel();},
  steps:[
   {t:'Con A sonando, lleva K1 (FILTRO A) hacia la izquierda: el sonido se apaga y queda sordo.',ok:()=>kv(0)<0.15&&E('mpkKnob1')>0},
   {t:'Ábrelo lentamente hasta la derecha, pasando por el centro (sonido normal).',ok:()=>kv(0)>0.85},
   {t:'Corta los graves con K3 y devuélvelos justo en un 1.',ok:()=>kv(2)<0.1&&E('mpkKnob3')>1},
  ],tip:'Una subida buena dura 8 o 16 tiempos. Mueve la perilla un poco más rápido al final.'},
 {t:'Note Repeat y rolls',d:'Repetir el pad a la velocidad del tema',
  intro:'Mantener un pad y que se repita solo, clavado al tempo, es un roll. DECKS lo hace con NOTE REPEAT: repite a corcheas del tempo del deck, así que siempre cae en el pulso.',
  prep:async()=>{cfg.mode='samp';save();try{await loadDemo(A,'d2');A.togglePlay();}catch(e){}openPanel();},
  steps:[
   {t:'Activa NOTE REPEAT (el del panel o el botón del MPK, con su TAP TEMPO al ritmo del deck) y mantén el pad del platillo 4 segundos.',ok:()=>E('mpkRepeat')+E('mpkRepeatHW')>=8},
   {t:'Haz un roll de caja que termine justo en el 1 de un compás.',ok:()=>E('mpkRepeat')+E('mpkRepeatHW')>=24},
  ],tip:'Soltar el pad en el 1 de una frase suena como un cierre de redoble.'},
 {t:'Teclado en tono',d:'Tocar sobre el tema sin desafinar',
  intro:'Cada tema tiene una tonalidad, el código Camelot de la rueda. DECKS ajusta las teclas del MPK a esa escala: cualquier tecla suena bien. Con ACORDES, cada tecla toca un acorde de tres notas. Así improvisas una melodía encima de lo que suena.',
  prep:async()=>{cfg.snap=true;save();try{await loadDemo(A,'d2');A.togglePlay();}catch(e){}openPanel();},
  steps:[
   {t:'Con un tema con tonalidad en A, toca 8 notas libres con TECLADO EN TONO activado.',ok:()=>E('mpkKey')>=8&&(E('mpkSnap')>=1||!!(A.pa&&A.pa.cam))},
   {t:'Activa ACORDES y toca 4 acordes seguidos.',ok:()=>E('mpkChord')>=4},
   {t:'Con el joystick, dobla una nota hacia arriba y suelta.',ok:()=>E('mpkJoy')>=2},
  ],tip:'Prueba las teclas de abajo para un bajo y las de arriba para una melodía. Lo más simple suena mejor.'},
 {t:'Remix en vivo',d:'Pads, filtro y teclado sobre un tema',
  intro:'Une todo: un tema suena en A, tú agregas golpes con los pads, abres y cierras el filtro y tocas una línea de notas en tono. Eso ya es hacer música con un tema ajeno.',
  prep:async()=>{cfg.mode='samp';cfg.snap=true;save();try{await loadDemo(A,'d2');A.togglePlay();}catch(e){}openPanel();},
  steps:[
   {t:'Con A sonando, mete 16 golpes de pads encima.',ok:()=>E('mpkPad')>=16},
   {t:'Cierra y abre el filtro (K1) una vez completa.',ok:()=>E('mpkKnob1')>=6},
   {t:'Toca 8 notas en tono y 2 acordes.',ok:()=>E('mpkKey')>=8&&E('mpkChord')>=2},
  ],tip:'Deja huecos: cada elemento nuevo se nota más si entra solo.'},
];
function openPanel(){render();q('#mMpk').classList.add('open');}

/* ---------- arranque ---------- */
function init(){
 const first=LESSONS.length;MPK_L.forEach(l=>LESSONS.push(l));
 const idx=MPK_L.map((_,i)=>first+i);
 LEVELS.push({id:'mpk',t:'MPK mini',d:'Pads, perillas y teclado en tono: aprende a tocar con el AKAI MPK mini.',idx});
 LESSON_ORDER.push(...idx);
 const a=q('#btnAcad');
 if(a&&!q('#btnMpk')){const b=document.createElement('button');b.className='hb';b.id='btnMpk';b.textContent='🎹 MPK';b.title='Área del AKAI MPK mini';b.onclick=openPanel;a.insertAdjacentElement('afterend',b);}
 try{buildAcad();}catch(e){}
 if(navigator.requestMIDIAccess&&navigator.permissions&&navigator.permissions.query){
  navigator.permissions.query({name:'midi'}).then(p=>{if(p.state==='granted')connect();}).catch(()=>{});
 }
}
window.MPK={_msg:msg,_state:M,cfg,render,open:openPanel,connect,lessons:MPK_L};
if(document.readyState==='complete')init();else window.addEventListener('load',init);
})();
