/* ================= TECLADO: usar DECKS sin controladora ni mezclador =================
   - Cada función se puede asignar a la tecla que quieras (también con Shift).
   - Se guarda en este navegador (localStorage "dj_keys"). */
(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSget=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}};
const LSset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const DK=id=>id==='A'?A:B;
const live=()=>!!ctx;

/* ---------- registro de acciones ---------- */
const ACTS=[],ACT={};
function add(o){o.rep=!!o.rep;ACTS.push(o);ACT[o.id]=o;}
const GRP_ORDER=['Deck A','Deck B','Mezclador','Efectos y volumen'];
const DEF_HOT={A:['Digit1','Digit2','Digit3','Digit4','Shift+Digit1','Shift+Digit2','Shift+Digit3','Shift+Digit4'],B:['Digit7','Digit8','Digit9','Digit0','Shift+Digit7','Shift+Digit8','Shift+Digit9','Shift+Digit0']};
const DEF={ // [A,B]
 play:['KeyQ','KeyP'],cue:['KeyW','KeyO'],sync:['KeyR','KeyU'],loop4:['KeyE','KeyI'],loopHalf:['KeyA','KeyL'],loopDouble:['KeyS','Semicolon'],
 jumpB4:['KeyV','KeyN'],jumpF4:['KeyB','KeyM'],nudgeM:['KeyD','KeyJ'],nudgeP:['KeyF','KeyK'],pitchUp:['KeyT','KeyY'],pitchDn:['KeyG','KeyH'],pitchReset:['Digit5','Digit6'],
 faderDn:['F1','F3'],faderUp:['F2','F4'],pfl:['Shift+KeyW','Shift+KeyO'],lowKill:['Shift+KeyQ','Shift+KeyP']
};
const dk=(id,k)=>(DEF[k]||[])[id==='A'?0:1]||'';
const tick=()=>{if(typeof ctx!=='undefined'&&ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});};

DK_BUILD();
function DK_BUILD(){
 ['A','B'].forEach(id=>{
  const g='Deck '+id,P=n=>`${id}.${n}`,sel=s=>`#deck${id} ${s}`,d=()=>DK(id);
  add({id:P('play'),grp:g,t:'Play / Pausa',s:id+' ▶',def:dk(id,'play'),el:sel('.play'),down(){d().togglePlay();}});
  add({id:P('cue'),grp:g,t:'CUE (mantén para escuchar, suelta para volver)',s:id+' CUE',def:dk(id,'cue'),el:sel('.cue'),down(){d().cueDown();},up(){d().cueUp();}});
  add({id:P('sync'),grp:g,t:'SYNC (igualar tempo y fase con el otro deck)',s:id+' SYNC',def:dk(id,'sync'),el:sel('.sync'),down(){d().sync();}});
  add({id:P('shift'),grp:g,t:'SHIFT del deck (mantener)',s:id+' SHIFT',def:'',el:sel('.shift'),down(){d().shSet(true);},up(){d().shSet(false);}});
  add({id:P('mode'),grp:g,t:'Disco: VINYL ↔ JOG',s:id+' JOG',def:'',el:sel('.mode'),down(){const b=$('.mode',d().el);if(b)b.click();}});
  add({id:P('pitchUp'),grp:g,t:'Pitch más rápido (+0,1 %)',s:id+' +',def:dk(id,'pitchUp'),rep:true,down(){const x=d();x.pitchF.set(cl(x.pitchVal+0.1/x.range,-1,1));}});
  add({id:P('pitchDn'),grp:g,t:'Pitch más lento (−0,1 %)',s:id+' −',def:dk(id,'pitchDn'),rep:true,down(){const x=d();x.pitchF.set(cl(x.pitchVal-0.1/x.range,-1,1));}});
  add({id:P('pitchReset'),grp:g,t:'Pitch a 0 %',s:id+' 0%',def:dk(id,'pitchReset'),down(){d().pitchF.set(0);}});
  add({id:P('nudgeM'),grp:g,t:'Frenar un poco (mantén) ◀',s:id+' ◀',def:dk(id,'nudgeM'),el:sel('.nud[data-n="-1"]'),down(){const x=d();x.bend=-0.04;x.send({t:'bend',v:x.bend});ev('nudgeM'+id);},up(){const x=d();x.bend=0;x.send({t:'bend',v:0});}});
  add({id:P('nudgeP'),grp:g,t:'Empujar un poco (mantén) ▶',s:id+' ▶▶',def:dk(id,'nudgeP'),el:sel('.nud[data-n="1"]'),down(){const x=d();x.bend=0.04;x.send({t:'bend',v:x.bend});ev('nudgeP'+id);},up(){const x=d();x.bend=0;x.send({t:'bend',v:0});}});
  const jump=(n,key,name,def)=>add({id:P(key),grp:g,t:name,s:id+(n>0?' +':' −')+Math.abs(n),def,down(){const x=d();if(x.bpm&&x.loaded){x.seek(x.posEst()+n*x.beatLen());ev('beatJump');}}});
  jump(-4,'jumpB4','Saltar −4 beats',dk(id,'jumpB4'));jump(4,'jumpF4','Saltar +4 beats',dk(id,'jumpF4'));
  jump(-1,'jumpB1','Saltar −1 beat','');jump(1,'jumpF1','Saltar +1 beat','');jump(-16,'jumpB16','Saltar −16 beats','');jump(16,'jumpF16','Saltar +16 beats','');
  add({id:P('loop4'),grp:g,t:'Loop de 4 beats (activar / salir)',s:id+' LOOP',def:dk(id,'loop4'),el:sel('.l4'),down(){d().loop4();}});
  add({id:P('loopIn'),grp:g,t:'Loop IN',s:id+' IN',def:'',el:sel('.lin'),down(){d().loopIn();}});
  add({id:P('loopOut'),grp:g,t:'Loop OUT',s:id+' OUT',def:'',el:sel('.lout'),down(){d().loopOut();}});
  add({id:P('loopHalf'),grp:g,t:'Loop ÷2 (o cue anterior si no hay loop)',s:id+' ◁',def:dk(id,'loopHalf'),el:sel('.cl[data-d="-1"]'),down(){d().cueLoopCall(-1);}});
  add({id:P('loopDouble'),grp:g,t:'Loop ×2 (o cue siguiente si no hay loop)',s:id+' ▷',def:dk(id,'loopDouble'),el:sel('.cl[data-d="1"]'),down(){d().cueLoopCall(1);}});
  [1,2,8].forEach(n=>add({id:P('loop'+n),grp:g,t:`Loop de ${n} beat${n>1?'s':''}`,s:id+' L'+n,def:'',down(){d().loopPress(n);}}));
  for(let i=0;i<8;i++)add({id:P('hot'+(i+1)),grp:g,t:`Hot cue ${i+1} (guardar / saltar)`,s:id+' H'+(i+1),def:DEF_HOT[id][i],el:sel(`.pad[data-i="${i}"]`),down(){const x=d();if(KB.del[id]&&x.hot[i]!=null){x.hot[i]=null;ev('hotDel');x.ui();}else x.hotPress(i);}});
  add({id:P('hotDel'),grp:g,t:'Borrar hot cue (mantén + tecla del hot cue)',s:id+' ✕H',def:'',down(){KB.del[id]=true;},up(){KB.del[id]=false;}});
  for(let i=0;i<8;i++)add({id:P('samp'+(i+1)),grp:g,t:`Sampler: ${['bombo','caja','clap','hat','bocina','sirena','láser','subida'][i]}`,s:id+' S'+(i+1),def:'',down(){playSample(i,d());}});
  [['hot','HOT CUE'],['padfx','PAD FX'],['jump','BEAT JUMP'],['loop','BEAT LOOP'],['samp','SAMPLER']].forEach(([m,n])=>add({id:P('pm_'+m),grp:g,t:'Modo de pads: '+n,s:id+' '+n.split(' ')[0],def:'',down(){const x=d();x.padMode=m;ev('padMode'+m);x.ui();}}));
  ['ROLL 1/4','ROLL 1/2','ROLL 1','ROLL 2','ECO','REVERB','FLANGER','FILTRO'].forEach((n,i)=>add({id:P('pfx'+(i+1)),grp:g,t:`PAD FX (mantén): ${n}`,s:id+' FX'+(i+1),def:'',down(){const x=d();x.padMode='padfx';x.ui();x.pfxDown(i);},up(){d().pfxUp(i);}}));
  // mezclador del canal
  const m='Mezclador',C=()=>CTL[id],X=()=>MX[id];
  add({id:P('faderUp'),grp:m,t:`Canal ${id}: subir fader`,s:id+' VOL+',def:dk(id,'faderUp'),rep:true,el:`.ch[data-id=${id}] .chfader`,down(){const f=C().fader;f.set(cl(f.get()+0.04,0,1));}});
  add({id:P('faderDn'),grp:m,t:`Canal ${id}: bajar fader`,s:id+' VOL−',def:dk(id,'faderDn'),rep:true,down(){const f=C().fader;f.set(cl(f.get()-0.04,0,1));}});
  add({id:P('fader0'),grp:m,t:`Canal ${id}: fader a 0`,s:id+' VOL0',def:'',down(){C().fader.set(0);}});
  add({id:P('fader100'),grp:m,t:`Canal ${id}: fader a tope`,s:id+' VOL▲',def:'',down(){C().fader.set(1);}});
  add({id:P('pfl'),grp:m,t:`Canal ${id}: 🎧 CUE (pre-escucha)`,s:id+' 🎧',def:dk(id,'pfl'),el:`.ch[data-id=${id}] .pfl`,down(){const b=$(`.ch[data-id=${id}] .pfl`);if(b)b.click();}});
  [['gain','TRIM'],['hi','HI'],['mid','MID'],['low','LOW'],['filter','CFX (filtro)']].forEach(([k,n])=>{
   add({id:P(k+'Up'),grp:m,t:`Canal ${id}: ${n} +`,s:id+' '+k.toUpperCase()+'+',def:'',rep:true,down(){const c=C()[k];c.set(cl(X()[k]+0.08,-1,1));}});
   add({id:P(k+'Dn'),grp:m,t:`Canal ${id}: ${n} −`,s:id+' '+k.toUpperCase()+'−',def:'',rep:true,down(){const c=C()[k];c.set(cl(X()[k]-0.08,-1,1));}});
  });
  [['low','LOW (graves)','lowKill'],['mid','MID (medios)','midKill'],['hi','HI (agudos)','hiKill']].forEach(([k,n,key])=>add({id:P(key),grp:m,t:`Canal ${id}: ${n} anulado (kill) ↔ normal`,s:id+' '+k.toUpperCase()+'✕',def:dk(id,key),down(){const c=C()[k];c.set(X()[k]<-0.9?0:-1);}}));
  add({id:P('eqFlat'),grp:m,t:`Canal ${id}: EQ y filtro al centro`,s:id+' FLAT',def:'',down(){['hi','mid','low','filter'].forEach(k=>C()[k]&&C()[k].set(0));}});
 });
 const M='Mezclador';
 add({id:'xfA',grp:M,t:'Crossfader: todo a A',s:'XF ◀A',def:'KeyZ',down(){XF.set(-1);}});
 add({id:'xfC',grp:M,t:'Crossfader: centro',s:'XF ●',def:'KeyC',down(){XF.set(0);}});
 add({id:'xfB',grp:M,t:'Crossfader: todo a B',s:'XF B▶',def:'KeyX',down(){XF.set(1);}});
 add({id:'xfL',grp:M,t:'Crossfader: un poco hacia A (mantén)',s:'XF ←',def:'ArrowLeft',rep:true,down(){XF.set(cl(MX.xf-0.06,-1,1));}});
 add({id:'xfR',grp:M,t:'Crossfader: un poco hacia B (mantén)',s:'XF →',def:'ArrowRight',rep:true,down(){XF.set(cl(MX.xf+0.06,-1,1));}});
 add({id:'curve',grp:M,t:'Curva del crossfader SUAVE ↔ CORTE',s:'CURVA',def:'',el:'#curve',down(){const b=$('#curve');if(b)b.click();}});
 add({id:'tap',grp:M,t:'TAP (medir el BPM a mano)',s:'TAP',def:'Backquote',el:'#tap',down(){const t=$('#tap');if(t)t.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));}});
 const F='Efectos y volumen';
 add({id:'fxOn',grp:F,t:'BEAT FX encendido / apagado',s:'FX',def:'Minus',el:'#fxOn',down(){FX.on=!FX.on;applyFx();if(FX.on)ev('fxOn');}});
 add({id:'fxNext',grp:F,t:'BEAT FX: siguiente efecto (eco → reverb → flanger → delay → ping pong → …)',s:'FX►',def:'Equal',down(){FX.sel=(FX.sel+1)%FXN.length;applyFx();ev('fxSel');}});
 add({id:'fxTimeDn',grp:F,t:'BEAT FX: tiempo más corto',s:'FX −',def:'',down(){FX.div=Math.max(0,FX.div-1);applyFx();}});
 add({id:'fxTimeUp',grp:F,t:'BEAT FX: tiempo más largo',s:'FX +',def:'',down(){FX.div=Math.min(FXDIV.length-1,FX.div+1);applyFx();}});
 add({id:'fxA',grp:F,t:'BEAT FX: aplicar al canal A (on/off)',s:'FX A',def:'',down(){FX.asg.A=!FX.asg.A;applyFx();}});
 add({id:'fxB',grp:F,t:'BEAT FX: aplicar al canal B (on/off)',s:'FX B',def:'',down(){FX.asg.B=!FX.asg.B;applyFx();}});
 add({id:'fxLvlUp',grp:F,t:'BEAT FX: nivel +',s:'FX LV+',def:'',rep:true,down(){CTL.fxlvl.set(cl(FX.lvl+0.05,0,1));}});
 add({id:'fxLvlDn',grp:F,t:'BEAT FX: nivel −',s:'FX LV−',def:'',rep:true,down(){CTL.fxlvl.set(cl(FX.lvl-0.05,0,1));}});
 add({id:'masterUp',grp:F,t:'Volumen master +',s:'MASTER+',def:'',rep:true,down(){CTL.master.set(cl(MX.master+0.03,0,1));}});
 add({id:'masterDn',grp:F,t:'Volumen master −',s:'MASTER−',def:'',rep:true,down(){CTL.master.set(cl(MX.master-0.03,0,1));}});
 add({id:'hpVolUp',grp:F,t:'Volumen de audífonos +',s:'HP+',def:'',rep:true,down(){CTL.hpvol.set(cl(HP.vol+0.04,0,1));}});
 add({id:'hpVolDn',grp:F,t:'Volumen de audífonos −',s:'HP−',def:'',rep:true,down(){CTL.hpvol.set(cl(HP.vol-0.04,0,1));}});
 add({id:'hpMixUp',grp:F,t:'Mezcla de audífonos hacia el master',s:'HPMIX▶',def:'',rep:true,down(){CTL.hpmix.set(cl(HP.mix+0.05,0,1));}});
 add({id:'hpMixDn',grp:F,t:'Mezcla de audífonos hacia la pre-escucha',s:'HPMIX◀',def:'',rep:true,down(){CTL.hpmix.set(cl(HP.mix-0.05,0,1));}});
}
/* teclas fijas (las maneja el navegador de música) */
const FIXED=[['ArrowUp / ArrowDown','Subir / bajar en la lista de temas (vista Rekordbox)'],['Shift + ←','Cargar el tema marcado en el deck A'],['Shift + →','Cargar el tema marcado en el deck B']];

/* ---------- estado y persistencia ---------- */
const KB={map:{},assign:{},held:{},del:{A:false,B:false},hints:LSget('dj_kb_hints',false),capture:null,tab:'guia',selCode:null,lm:null};
function loadAssign(){const sv=LSget('dj_keys',{});KB.assign={};ACTS.forEach(a=>{KB.assign[a.id]=(a.id in sv)?sv[a.id]:a.def;});rebuild();}
function rebuild(){KB.map={};ACTS.forEach(a=>{const c=KB.assign[a.id];if(c)KB.map[c]=a.id;});}
function save(){const o={};ACTS.forEach(a=>{if(KB.assign[a.id]!==a.def)o[a.id]=KB.assign[a.id];});LSset('dj_keys',o);rebuild();badges();}
const RESERVED=new Set(['F5','F11','F12','Escape','MetaLeft','MetaRight','ContextMenu']);
const FIXEDC=new Set(['ArrowUp','ArrowDown','Shift+ArrowLeft','Shift+ArrowRight']);
const comboOf=e=>(e.ctrlKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+e.code;
const MODS=new Set(['ShiftLeft','ShiftRight','ControlLeft','ControlRight','AltLeft','AltRight','MetaLeft','MetaRight','CapsLock']);

/* ---------- etiquetas de teclas (respetan el teclado del usuario: Ñ, ;, etc.) ---------- */
const NAMES={Space:'Espacio',Enter:'Enter',Tab:'Tab',Backspace:'⌫',Delete:'Supr',Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Home:'Inicio',End:'Fin',PageUp:'RePág',PageDown:'AvPág',IntlBackslash:'<'};
function keyName(code){
 const lm=KB.lm&&KB.lm.get&&KB.lm.get(code);if(lm)return lm.length===1?lm.toUpperCase():lm;
 if(NAMES[code])return NAMES[code];if(/^Key[A-Z]$/.test(code))return code[3];if(/^Digit\d$/.test(code))return code[5];if(/^Numpad/.test(code))return 'Num '+code.slice(6);return code;
}
function label(combo){if(!combo)return'';const p=combo.split('+'),code=p.pop();return p.concat(keyName(code)).join('+');}
function kbd(id){const c=KB.assign[id];return c?`<kbd>${esc(label(c))}</kbd>`:'<kbd class="no">sin tecla</kbd>';}
if(navigator.keyboard&&navigator.keyboard.getLayoutMap){navigator.keyboard.getLayoutMap().then(m=>{KB.lm=m;badges();if($('#mKeys.open'))render();}).catch(()=>{});}

/* ---------- ejecución ---------- */
function typing(e){const t=e.target;return t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable);}
function onDown(e){
 if(KB.capture)return;
 if(!live()||typing(e)||e.ctrlKey||e.metaKey||MODS.has(e.code))return;
 if($('.modal.open'))return;
 const id=KB.map[comboOf(e)];if(!id)return;
 const a=ACT[id];e.preventDefault();
 if(e.repeat&&!a.rep)return;
 if(!e.repeat)KB.held[e.code]=id;
 tick();
 try{a.down(e);ev('kb:'+id);}catch(err){console.warn('tecla',id,err);}
 const b=a._el&&a._el();if(b&&!e.repeat){b.classList.add('kbhit');setTimeout(()=>b.classList.remove('kbhit'),110);}
}
function onUp(e){
 const id=KB.held[e.code];if(!id)return;delete KB.held[e.code];
 const a=ACT[id];if(a&&a.up){try{a.up(e);}catch(err){}}e.preventDefault();
}
function releaseAll(){Object.keys(KB.held).forEach(c=>{const a=ACT[KB.held[c]];if(a&&a.up){try{a.up();}catch(e){}}});KB.held={};KB.del={A:false,B:false};}
ACTS.forEach(a=>{a._el=()=>{if(!a.el)return null;return $(a.el);};});

/* ---------- etiquetas sobre los botones ---------- */
function badges(){
 document.body.classList.toggle('kbhint',!!KB.hints);
 $$('[data-kb]').forEach(el=>el.removeAttribute('data-kb'));
 if(!KB.hints)return;
 ACTS.forEach(a=>{const c=KB.assign[a.id];if(!c||!a.el)return;const el=$(a.el);if(el)el.dataset.kb=label(c).replace('Shift+','⇧');});
}

/* ---------- ventana ---------- */
function modal(){
 let m=$('#mKeys');
 if(!m){m=document.createElement('div');m.className='modal';m.id='mKeys';document.body.appendChild(m);
  m.addEventListener('click',e=>{if(e.target===m||e.target.hasAttribute('data-close')){stopCap();m.classList.remove('open');}});}
 return m;
}
function open(tab){if(tab)KB.tab=tab;ev('kbOpen');render();}
function tabs(){return[['guia','📖 Guía rápida'],['asignar','⌨ Asignar teclas'],['mapa','🗺 Mapa del teclado']];}
function guide(){
 const k=kbd;
 return `<div class="kbG"><p>Puedes mezclar <b>sin controladora y sin tocar el mouse</b>: una mano maneja el deck A y la otra el deck B. Todas las teclas se pueden cambiar en la pestaña <b>Asignar teclas</b>.</p>
 <ol>
  <li><b>Carga un tema en cada deck.</b> En la vista Rekordbox elige con <kbd>↑</kbd><kbd>↓</kbd> y carga con <kbd>⇧ Shift</kbd>+<kbd>←</kbd> (deck A) o <kbd>⇧ Shift</kbd>+<kbd>→</kbd> (deck B). En la vista Clásica, toca ⏏ LOAD.</li>
  <li><b>Deck A:</b> ${k('A.play')} = play/pausa. Antes de lanzar, ${k('A.cue')} marca el punto de inicio (mantenlo apretado para escuchar).</li>
  <li><b>Prepara el deck B</b> con los audífonos: activa ${k('B.pfl')} (🎧 CUE de B) para escucharlo sin que lo oiga el público, y lánzalo con ${k('B.play')}.</li>
  <li><b>Iguala el tempo:</b> ${k('B.sync')} lo hace de golpe. A oído: ${k('B.pitchUp')} acelera y ${k('B.pitchDn')} frena de a poquito; con ${k('B.nudgeM')} / ${k('B.nudgeP')} frenas o empujas el disco para que los bombos caigan juntos.</li>
  <li><b>Mezcla:</b> baja los graves del que entra con ${k('B.lowKill')} y mueve el crossfader con <kbd>←</kbd><kbd>→</kbd> (o salta con ${k('xfA')} ${k('xfC')} ${k('xfB')}). Cambia graves en un cambio de frase: ${k('A.lowKill')} anula los graves de A y ${k('B.lowKill')} los devuelve.</li>
  <li><b>Volumen de cada canal:</b> ${k('A.faderDn')}/${k('A.faderUp')} (A) y ${k('B.faderDn')}/${k('B.faderUp')} (B). Efectos: ${k('fxOn')} enciende/apaga el BEAT FX y ${k('fxNext')} cambia de efecto.</li>
  <li><b>Pads:</b> hot cues del A en ${k('A.hot1')} ${k('A.hot2')} ${k('A.hot3')} ${k('A.hot4')} y del B en ${k('B.hot1')} ${k('B.hot2')} ${k('B.hot3')} ${k('B.hot4')} (con ⇧ Shift: hot cues 5 a 8). Loop de 4 beats: ${k('A.loop4')} / ${k('B.loop4')}.</li>
 </ol>
 <div class="rmD ok" style="margin-top:8px"><span>💡</span><span><b>Ayuda visual</b><small>Activa “Mostrar la tecla sobre cada botón” y verás la tecla escrita en la esquina de PLAY, CUE, SYNC, los pads y más.</small></span></div>
 <h4>Teclas fijas</h4><div class="kbFixed">${FIXED.map(f=>`<div><kbd>${esc(f[0])}</kbd><span>${esc(f[1])}</span></div>`).join('')}</div>
 <p class="mut" style="font-size:12.5px">Las teclas no actúan mientras escribes en un cuadro de texto o tienes una ventana abierta. Si cambias de pestaña con una tecla apretada, DECKS la suelta sola.</p></div>`;
}
function assignTab(){
 const row=a=>`<div class="kbRow"><span>${esc(a.t)}</span><button class="kbk ${KB.capture===a.id?'cap':''}" data-a="${esc(a.id)}">${KB.capture===a.id?'Presiona una tecla…':(KB.assign[a.id]?esc(label(KB.assign[a.id])):'—')}</button><button class="kbx" data-x="${esc(a.id)}" title="Quitar tecla" ${KB.assign[a.id]?'':'disabled'}>✕</button></div>`;
 const sections=GRP_ORDER.map(g=>{const L=ACTS.filter(a=>a.grp===g);
  return `<details class="th" ${g==='Deck A'||g==='Deck B'?'open':''}><summary>${esc(g)} <small class="mut">(${L.filter(a=>KB.assign[a.id]).length} con tecla / ${L.length})</small></summary><div>${L.map(row).join('')}</div></details>`;}).join('');
 return `<p class="mut" style="font-size:13px">Toca el botón de una función y presiona la tecla que quieras (también con ⇧ Shift). <b>Esc</b> cancela. Si la tecla ya se usaba, se quita de la otra función.</p>${sections}`;
}
const KROWS=[['Backquote','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0','Minus','Equal'],['KeyQ','KeyW','KeyE','KeyR','KeyT','KeyY','KeyU','KeyI','KeyO','KeyP','BracketLeft','BracketRight'],['KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyK','KeyL','Semicolon','Quote'],['KeyZ','KeyX','KeyC','KeyV','KeyB','KeyN','KeyM','Comma','Period','Slash']];
const FROW=['F1','F2','F3','F4'],AROW=['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'];
function mapTab(){
 const by={};ACTS.forEach(a=>{const c=KB.assign[a.id];if(c){(by[c]=by[c]||a);}});
 const cap=code=>{const p=by[code],sh=by['Shift+'+code],fx=code==='ArrowUp'||code==='ArrowDown';
  const deck=p?(p.id[0]==='A'&&p.id[1]==='.'?'dA':p.id[0]==='B'&&p.id[1]==='.'?'dB':'dm'):'';
  return `<button class="kcap ${deck} ${KB.selCode===code?'sel':''} ${fx?'fx':''}" data-c="${code}"><em>${esc(keyName(code))}</em><span>${p?esc(p.s):fx?'LISTA':''}</span>${sh?`<i>⇧ ${esc(sh.s)}</i>`:''}</button>`;};
 const rows=[FROW,...KROWS,AROW].map((r,i)=>`<div class="krow r${i}">${r.map(cap).join('')}</div>`).join('');
 let panel='';
 if(KB.selCode){const c=KB.selCode,opt=(cur)=>`<option value="">— sin función —</option>`+GRP_ORDER.map(g=>`<optgroup label="${esc(g)}">${ACTS.filter(a=>a.grp===g).map(a=>`<option value="${esc(a.id)}" ${cur&&cur.id===a.id?'selected':''}>${esc(a.t)}</option>`).join('')}</optgroup>`).join('');
  const fixed=FIXEDC.has(c);
  panel=`<div class="kbPanel"><b>Tecla ${esc(keyName(c))}</b>${fixed?'<p class="mut">Esta tecla la usa el navegador de música y no se puede cambiar.</p>':`<label>Sola<select data-s="${c}">${opt(by[c])}</select></label><label>Con ⇧ Shift<select data-s="Shift+${c}">${opt(by['Shift+'+c])}</select></label>`}</div>`;}
 return `<p class="mut" style="font-size:13px">Cada tecla muestra lo que hace (<span class="dotA">naranja</span> = deck A, <span class="dotB">azul</span> = deck B, gris = mezclador y efectos). Toca una tecla para elegir su función.</p><div class="kmap">${rows}</div>${panel||'<p class="mut" style="font-size:12.5px">Las teclas ↑ ↓ están reservadas para la lista de temas.</p>'}`;
}
function render(){
 const m=modal(),T=tabs();
 m.innerHTML=`<div class="mbox hub"><div class="hubH"><h2>⌨ Controlar DECKS con el teclado<button class="x" data-close aria-label="Cerrar">✕</button></h2><div class="tabs">${T.map(t=>`<button data-tab="${t[0]}" class="${t[0]===KB.tab?'on':''}">${t[1]}</button>`).join('')}</div></div>
 <div class="hubB">${KB.tab==='guia'?guide():KB.tab==='asignar'?assignTab():mapTab()}
  <div class="brow" style="margin-top:12px"><label class="btn"><input type="checkbox" id="kbHints" ${KB.hints?'checked':''}> Mostrar la tecla sobre cada botón</label><button class="btn" id="kbReset">Restaurar teclas</button><button class="btn" id="kbExp">Copiar mi configuración</button><button class="btn" id="kbImp">Pegar configuración</button><button class="btn" id="kbPrint">🖨 Imprimir hoja de teclas</button></div></div></div>`;
 m.classList.add('open');
 $$('[data-tab]',m).forEach(b=>b.onclick=()=>{stopCap();KB.tab=b.dataset.tab;render();});
 $$('.kbk',m).forEach(b=>b.onclick=()=>startCap(b.dataset.a));
 $$('.kbx',m).forEach(b=>b.onclick=()=>{KB.assign[b.dataset.x]='';save();render();});
 $$('.kcap',m).forEach(b=>b.onclick=()=>{KB.selCode=KB.selCode===b.dataset.c?null:b.dataset.c;render();});
 $$('[data-s]',m).forEach(s=>s.onchange=()=>{const combo=s.dataset.s;const old=KB.map[combo];if(old)KB.assign[old]='';if(s.value)setKey(s.value,combo,true);else save();render();});
 $('#kbHints',m).onchange=e=>{KB.hints=e.target.checked;LSset('dj_kb_hints',KB.hints);badges();};
 $('#kbReset',m).onclick=()=>{if(!confirm('¿Restaurar todas las teclas a las predeterminadas?'))return;try{localStorage.removeItem('dj_keys');}catch(e){}loadAssign();badges();render();toast('Teclas restauradas',1400);};
 $('#kbExp',m).onclick=async()=>{const o={};ACTS.forEach(a=>{o[a.id]=KB.assign[a.id];});const t=JSON.stringify(o);try{await navigator.clipboard.writeText(t);toast('Configuración copiada. Pégala en otro navegador con “Pegar configuración”.',2800);}catch(e){prompt('Copia este texto:',t);}};
 $('#kbImp',m).onclick=()=>{const t=prompt('Pega aquí la configuración de teclas:');if(!t)return;try{const o=JSON.parse(t);ACTS.forEach(a=>{if(a.id in o&&typeof o[a.id]==='string')KB.assign[a.id]=o[a.id];});save();render();toast('Teclas importadas',1400);}catch(e){toast('Ese texto no es una configuración válida',2200);}};
 $('#kbPrint',m).onclick=printSheet;
}
function setKey(id,combo,silent){
 const other=KB.map[combo];if(other&&other!==id){KB.assign[other]='';if(!silent)toast(`“${label(combo)}” se quitó de: ${ACT[other].t}`,2200);}
 KB.assign[id]=combo;save();
}
/* captura de una tecla para una función */
function startCap(id){stopCap();KB.capture=id;render();window.addEventListener('keydown',capKey,true);}
function stopCap(){if(KB.capture){KB.capture=null;window.removeEventListener('keydown',capKey,true);}}
function capKey(e){
 if(!KB.capture)return;e.preventDefault();e.stopImmediatePropagation();
 if(MODS.has(e.code))return;
 if(e.code==='Escape'){stopCap();render();return;}
 if(e.ctrlKey||e.metaKey||e.altKey){toast('No uses Ctrl, Alt ni Windows: el navegador las necesita.',2200);return;}
 const combo=comboOf(e);
 if(RESERVED.has(e.code)){toast('Esa tecla la usa el navegador. Elige otra.',2000);return;}
 if(FIXEDC.has(combo)){toast('Esa tecla la usa el navegador de música. Elige otra.',2200);return;}
 const id=KB.capture;stopCap();setKey(id,combo);render();
}
/* hoja imprimible */
function printSheet(){
 const w=window.open('','_blank');if(!w){toast('El navegador bloqueó la ventana. Permite ventanas emergentes para imprimir.',2800);return;}
 const rows=GRP_ORDER.map(g=>`<h2>${esc(g)}</h2><table>${ACTS.filter(a=>a.grp===g&&KB.assign[a.id]).map(a=>`<tr><td class="k">${esc(label(KB.assign[a.id]))}</td><td>${esc(a.t)}</td></tr>`).join('')}</table>`).join('');
 w.document.write(`<!DOCTYPE html><meta charset="utf-8"><title>Teclas de DECKS</title><style>body{font:14px system-ui,sans-serif;margin:24px;color:#111}h1{font-size:20px}h2{font-size:15px;margin:18px 0 6px;border-bottom:2px solid #111}table{border-collapse:collapse;width:100%}td{padding:3px 6px;border-bottom:1px solid #ddd}td.k{width:90px;font:700 13px monospace;background:#f1f1f1;text-align:center}.f td{color:#555}</style><h1>DECKS · mis teclas</h1>${rows}<h2>Fijas</h2><table class="f">${FIXED.map(f=>`<tr><td class="k">${esc(f[0])}</td><td>${esc(f[1])}</td></tr>`).join('')}</table><script>onload=()=>print()<\/script>`);w.document.close();
}

/* ---------- lección de Academia ---------- */
function addLesson(){
 if(typeof LESSONS==='undefined'||LESSONS.some(l=>l.t==='Sin mezcladora: solo teclado'))return;
 const K=id=>label(KB.assign[id])||'(sin tecla)';
 LESSONS.push({t:'Sin mezcladora: solo teclado',d:'Mezcla con las teclas que tú elijas',
  intro:'No necesitas controladora: con el teclado puedes lanzar, igualar tempo, mezclar graves y mover el crossfader. Esta lección usa las teclas que tengas asignadas (puedes cambiarlas en ⌨ Teclado).',
  prep:async()=>{if(!isDemo(A,'d2'))await loadDemo(A,'d2');if(!isDemo(B,'d3'))await loadDemo(B,'d3');XF.set(-1);B.setPct(0);},
  steps:[
   {get t(){return'Abre ⌨ Teclado (botón de la barra de arriba) y mira la pestaña “Guía rápida”.';},ok:()=>E('kbOpen')>0},
   {t:'Cierra la ventana. Carga un tema en cada deck (o usa “Preparar decks”).',ok:()=>A.loaded&&B.loaded&&!$('#mKeys.open')},
   {get t(){return`Lanza el deck A con la tecla ${K('A.play')}.`;},ok:()=>E('kb:A.play')>0&&A.playing},
   {get t(){return`Prepara B: activa su pre-escucha con ${K('B.pfl')} y lánzalo con ${K('B.play')} justo en un bombo de A.`;},ok:()=>E('kb:B.play')>0&&B.playing},
   {get t(){return`Iguala el tempo de B con ${K('B.sync')} (o con ${K('B.pitchUp')} / ${K('B.pitchDn')} a oído) y mantenlos juntos 6 segundos.`;},ok:()=>(E('kb:B.sync')>0||E('kb:B.pitchUp')>0||E('kb:B.pitchDn')>0)&&H('lk6',matched(0.15)&&phaseErr()<0.08,6)},
   {get t(){return`Anula los graves de B con ${K('B.lowKill')} y mueve el crossfader con las flechas ← → hasta el centro.`;},ok:()=>E('kb:B.lowKill')>0&&MX.B.low<-0.7&&Math.abs(MX.xf)<0.35},
   {get t(){return`Cambia los graves: ${K('A.lowKill')} (anula A) y ${K('B.lowKill')} (devuelve B). Luego lleva el crossfader a B con → o con ${K('xfB')}.`;},ok:()=>MX.A.low<-0.7&&MX.B.low>-0.15&&MX.xf>0.85},
  ],tip:'Todo lo que haces con el mouse tiene tecla: usa ⌨ Teclado → “Asignar teclas” para poner las tuyas.'});
 if(typeof buildAcad==='function')buildAcad();
}

/* ---------- botones y arranque ---------- */
function mount(){
 const hb=document.createElement('button');hb.className='hb';hb.id='btnKeys';hb.title='Controlar con el teclado';hb.textContent='⌨';hb.setAttribute('aria-label','Teclado');hb.onclick=()=>open();
 const bar=$('.hbtns');if(bar)bar.prepend(hb);
 const sb=$('#btnSetKeys');if(sb)sb.onclick=()=>{$('#mSet').classList.remove('open');open('asignar');};
 const mk=$('#mHelp .kbOpen');if(mk)mk.onclick=()=>{$('#mHelp').classList.remove('open');open('guia');};
}
loadAssign();
document.addEventListener('keydown',onDown);
document.addEventListener('keyup',onUp);
addEventListener('blur',releaseAll);
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseAll();});
mount();addLesson();
window.addEventListener('load',()=>{badges();});
window.KEYS={open,ACTS,ACT,KB,label,rebuild,badges};
})();
