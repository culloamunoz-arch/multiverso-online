/* DECKS · SMART CFX y SMART FADER
   Filosofía operativa de la DDJ-FLX4 (un solo control, muchos parámetros) con arquitectura propia.
   No depende de Rekordbox: todo el DSP es de DECKS.

   Módulos:
     BUS                  bus de eventos (on / off / emit)
     SmartCFXEngine       MacroPreset + AutomationCurves + DSPBindings + ParameterRouter
     SmartFaderEngine     VolumeCurve + EQCurve + FilterCurve + EnergyBalancer
     TransitionManager    transición automática de N tiempos (usa el BPM)
     DeckStates           máquina de estados derivada de cada deck (vacío, listo, cue, suena, scratch)
*/
(()=>{
'use strict';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};   // smoothstep
const db=g=>20*Math.log10(Math.max(0.03,g));
const LSget=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}};
const LSset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const T=()=>ctx.currentTime;

/* ───────────── Event Bus ───────────── */
const H={};
const BUS={
 on(e,f){(H[e]||(H[e]=[])).push(f);return()=>BUS.off(e,f);},
 off(e,f){H[e]=(H[e]||[]).filter(x=>x!==f);},
 emit(e,p){[...(H[e]||[])].forEach(f=>{try{f(p);}catch(err){console.error(err);}});[...(H['*']||[])].forEach(f=>{try{f(e,p);}catch(err){}});}
};

/* ───────────── Smart CFX ───────────── */
// AutomationCurves: puntos [x de la perilla 0..1, y 0..1] unidos con interpolación suave
class Curve{
 constructor(pts){this.p=pts;}
 at(x){const p=this.p;if(x<=p[0][0])return p[0][1];
  for(let i=1;i<p.length;i++){if(x<=p[i][0]){const a=p[i-1],b=p[i],t=(x-a[0])/((b[0]-a[0])||1),e=(1-Math.cos(t*Math.PI))/2;return a[1]+(b[1]-a[1])*e;}}
  return p[p.length-1][1];}
}
// Un parámetro de un preset por lado de la perilla: {pts, a, b, exp}. valor = a → b (lineal o exponencial) según la curva
const L=[[0,0],[1,1]];                 // lineal
const LATE=[[0,0],[0.55,0.1],[1,1]];   // entra tarde
const EARLY=[[0,0],[0.2,0.55],[1,1]];  // entra pronto
const spec=(a,b,pts=L,exp=false)=>({a,b,pts,exp,c:new Curve(pts)});
const both=s=>({neg:s,pos:s});

// MacroPreset: qué efectos participan, con qué curva, límites mínimo/máximo y comportamiento según BPM
const PRESETS=[
 {id:'sweep',name:'SWEEP',desc:'Barrido clásico: filtro con resonancia, eco, reverb y ducking.',params:{
  filter:{neg:spec(22000,240,L,true),pos:spec(20,5200,L,true)},
  resonance:{neg:spec(1,10,LATE),pos:spec(1,7,LATE)},
  echoMix:{neg:spec(0,0.4,LATE),pos:spec(0,0.85,L)},
  echoFeedback:both(spec(0.3,0.75,LATE)),
  echoBeats:both(spec(0.75,0.75)),
  reverbMix:{neg:spec(0,1.1,L),pos:spec(0,0.5,L)},
  noise:{pos:spec(0,0.12,[[0,0],[0.7,0],[1,1]])},noiseCut:{pos:spec(3000,3000)},
  duck:both(spec(0,0.4)),
  mod:both(spec(0,0.5,[[0,0],[0.6,0],[1,1]])),modBeats:both(spec(4,4))}},
 {id:'riser',name:'SUBIDA',desc:'Tensión: ruido que sube, resonancia, eco y ducking fuerte hacia la derecha.',params:{
  filter:{neg:spec(22000,300,L,true),pos:spec(20,6500,L,true)},
  resonance:{neg:spec(1,6,LATE),pos:spec(1,9,LATE)},
  echoMix:{neg:spec(0,0.3,LATE),pos:spec(0,0.55,EARLY)},
  echoFeedback:{neg:spec(0.3,0.6,LATE),pos:spec(0.3,0.82,LATE)},
  echoBeats:both(spec(0.5,0.5)),
  reverbMix:{neg:spec(0,0.9,L),pos:spec(0,0.4,LATE)},
  noise:{neg:spec(0,0.14,LATE),pos:spec(0,0.38,EARLY)},noiseCut:{neg:spec(900,900),pos:spec(800,7500,L,true)},
  duck:{neg:spec(0,0.25),pos:spec(0,0.5)},
  mod:{pos:spec(0,0.35,LATE)},modBeats:both(spec(2,2))}},
 {id:'space',name:'ESPACIO',desc:'Ambiente: reverb grande, filtro suave y modulación de tono.',params:{
  filter:{neg:spec(22000,1200,L,true),pos:spec(20,1500,L,true)},
  resonance:both(spec(0.7,2.5)),
  echoMix:both(spec(0,0.35,LATE)),echoFeedback:both(spec(0.35,0.6)),echoBeats:both(spec(1,1)),
  reverbMix:both(spec(0,1.25,EARLY)),
  duck:both(spec(0,0.25)),
  mod:both(spec(0,0.6,L)),modBeats:both(spec(8,8))}},
 {id:'dub',name:'DUB',desc:'Eco largo sincronizado al BPM, con ducking para que respire.',params:{
  filter:{neg:spec(22000,900,L,true),pos:spec(20,900,L,true)},
  resonance:both(spec(1,3.5,LATE)),
  echoMix:{neg:spec(0,0.7,EARLY),pos:spec(0,1,EARLY)},
  echoFeedback:both(spec(0.35,0.88,L)),
  echoBeats:both(spec(0.75,0.75)),
  reverbMix:{neg:spec(0,0.3,LATE)},
  duck:both(spec(0,0.55,EARLY))}}
];
// valores neutros (perilla al centro, o parámetro que el preset no usa)
const NEUTRAL={filter:null,resonance:0,echoMix:0,echoFeedback:0.45,echoBeats:0.75,reverbMix:0,noise:0,noiseCut:3000,duck:0,mod:0,modBeats:4};
const DEAD=0.03;

// ParameterRouter: convierte la posición de la perilla (-1..1) y el BPM en valores de cada parámetro DSP
const ParameterRouter={
 route(preset,v,bpm){
  const m=Math.abs(v)<DEAD?0:(Math.abs(v)-DEAD)/(1-DEAD),side=v<0?'neg':'pos',out={side,m,bpm};
  for(const k in NEUTRAL){
   const s=m>0&&preset.params[k]&&preset.params[k][side];
   if(s){const y=s.c.at(m);out[k]=s.exp?s.a*Math.pow(s.b/s.a,y):s.a+(s.b-s.a)*y;}
   else out[k]=(k==='filter')?(side==='neg'?22000:20):NEUTRAL[k];}
  if(m===0)out.filterOff=true;
  return out;}
};

// DSPBindings: cada parámetro lógico se conecta a un nodo de audio del deck
const DSPBindings={
 apply(d,o){
  const N=d.cfxN,f=d.filt,t=T(),k=0.03;
  const bl=60/Math.max(60,o.bpm||120);                              // duración de un tiempo
  // filtro + resonancia
  if(o.filterOff){f.type='lowpass';f.frequency.setTargetAtTime(22000,t,0.01);f.Q.setTargetAtTime(0,t,0.01);}
  else{f.type=o.side==='neg'?'lowpass':'highpass';f.frequency.setTargetAtTime(o.filter,t,0.01);f.Q.setTargetAtTime(o.resonance,t,0.02);}
  // eco (mezcla, realimentación y tiempo sincronizado al BPM)
  N.ed.delayTime.setTargetAtTime(clamp(o.echoBeats*bl,0.05,1.9),t,0.05);
  N.eg.gain.setTargetAtTime(o.echoMix,t,k);N.efb.gain.setTargetAtTime(o.echoFeedback,t,0.05);
  N.sg.gain.setTargetAtTime(o.reverbMix,t,k);                        // reverb
  N.nf.type=o.side==='neg'?'lowpass':'highpass';N.nf.frequency.setTargetAtTime(o.noiseCut,t,0.03);
  N.ng.gain.setTargetAtTime(o.noise,t,k);                            // ruido
  N.cg.gain.setTargetAtTime(0,t,0.02);
  N.pg.gain.setTargetAtTime(o.mod,t,0.05);                           // modulación de tono, LFO a ritmo del tema
  if(N.lfo)N.lfo.frequency.setTargetAtTime(clamp(1/(o.modBeats*bl),0.05,4),t,0.1);
  d.dryG.gain.setTargetAtTime(1-o.duck,t,k);                         // ducking del original
 }
};

class SmartCFXEngine{
 constructor(d){this.d=d;}
 get preset(){return PRESETS[SMART.presetIdx];}
 apply(v){const d=this.d,bpm=d.bpm?d.effBpm():120;DSPBindings.apply(d,ParameterRouter.route(this.preset,v,bpm));BUS.emit('cfx:value',{id:d.id,v});}
}

/* ───────────── Smart Fader ───────────── */
// Para cada deck se calcula su "presencia" s (0..1, según la posición del crossfader) y su rol: entra o sale.
const VolumeCurve={
 in:s=>Math.sin(s*Math.PI/2),
 out:s=>Math.pow(Math.sin(s*Math.PI/2),1.15)
};
const EQCurve={ // dB por banda. Los graves entran tarde y salen primero; al cruzarse suman potencia constante
 in:s=>({low:db(Math.sqrt(ss(0.4,0.7,s))),mid:-5*(1-ss(0.15,0.6,s)),hi:-2*(1-ss(0,0.35,s))}),
 out:s=>({low:db(Math.sqrt(ss(0.3,0.6,s))),mid:-6*(1-ss(0.25,0.8,s)),hi:-4*(1-ss(0.05,0.5,s))})
};
const FilterCurve={ // el que entra se abre (pasa-altos que baja); el que sale se cierra suavemente (pasa-bajos)
 in:s=>({hp:10+500*Math.pow(1-ss(0,0.65,s),2),lp:22000}),
 out:s=>({hp:10,lp:22000*Math.pow(0.08,1-ss(0.1,0.7,s))})
};
const EnergyBalancer={ // mantiene la energía percibida total ≈ 1 mientras se cruzan
 energy(vol,eq){const a=Math.pow(10,eq.low/20),b=Math.pow(10,eq.mid/20),c=Math.pow(10,eq.hi/20);return vol*vol*(0.45*a*a+0.35*b*b+0.2*c*c);},
 comp(E){return clamp(1/Math.sqrt(Math.max(E,0.4)),1,1.6);}
};

class SmartFaderEngine{
 constructor(){this.enabled=!!LSget('dj_smart_fader',false);this.dir=1;this.lastX=0;this.active=false;}
 role(){return this.dir>0?{A:'out',B:'in'}:{A:'in',B:'out'};}
 deckParams(s,role){
  if(s>=0.999)return{vol:1,eq:{low:0,mid:0,hi:0},hp:10,lp:22000};
  return{vol:VolumeCurve[role](s),eq:EQCurve[role](s),hp:FilterCurve[role](s).hp,lp:FilterCurve[role](s).lp};}
 apply(){
  const x=(MX.xf+1)/2,dx=MX.xf-this.lastX;
  if(Math.abs(dx)>0.004){this.dir=dx>0?1:-1;this.lastX=MX.xf;}
  if(x<=0.03)this.dir=1;else if(x>=0.97)this.dir=-1;    // en un extremo, el que viene es el otro
  const sA=1-x,sB=x,r=this.role(),pa=this.deckParams(sA,r.A),pb=this.deckParams(sB,r.B);
  const comp=EnergyBalancer.comp(EnergyBalancer.energy(pa.vol,pa.eq)+EnergyBalancer.energy(pb.vol,pb.eq));
  const t=T();
  [[A,pa],[B,pb]].forEach(([d,p])=>{
   d.xg.gain.setTargetAtTime(clamp(p.vol*comp,0,1.6),t,0.02);
   d.sm.low=p.eq.low;d.sm.mid=p.eq.mid;d.sm.hi=p.eq.hi;d.applyEq();
   d.sfHp.frequency.setTargetAtTime(p.hp,t,0.03);d.sfLp.frequency.setTargetAtTime(p.lp,t,0.03);});
  const act=x>0.03&&x<0.97;if(act!==this.active){this.active=act;BUS.emit('fader:'+(act?'blend':'rest'),{dir:this.dir});}
  BUS.emit('fader:value',{x,dir:this.dir,comp});
 }
 reset(){[A,B].forEach(d=>{d.sm.low=d.sm.mid=d.sm.hi=0;d.applyEq();const t=T();d.sfHp.frequency.setTargetAtTime(10,t,0.03);d.sfLp.frequency.setTargetAtTime(22000,t,0.03);});}
 set(on){this.enabled=!!on;LSset('dj_smart_fader',this.enabled);if(!this.enabled)this.reset();applyXF();BUS.emit('fader:mode',{enabled:this.enabled});}
 toggle(){this.set(!this.enabled);toast(this.enabled?'SMART FADER activado: el crossfader mueve volumen, EQ, filtro y energía a la vez':'SMART FADER apagado: crossfader normal',2600);}
}

/* ───────────── Transición automática ───────────── */
const Transition={
 state:'idle',beats:LSget('dj_smart_beats',8),raf:0,
 setBeats(n){this.beats=n;LSset('dj_smart_beats',n);BUS.emit('fader:beats',{beats:n});},
 cycleBeats(){const o=[4,8,16,32];this.setBeats(o[(o.indexOf(this.beats)+1)%o.length]);},
 bpm(){const p=[A,B].filter(d=>d.loaded&&d.playing&&d.bpm);return p.length?p[0].effBpm():120;},
 start(){
  if(this.state==='auto'){this.cancel();return;}
  const to=MX.xf<0?1:-1,inc=to>0?B:A;
  if(!inc.loaded||!inc.playing){toast('Pon a sonar el deck '+inc.id+' antes de hacer la transición automática',2600);return;}
  if(!SMART.fader.enabled)SMART.fader.set(true);
  const from=MX.xf,dur=this.beats*60/this.bpm(),t0=performance.now();
  this.state='auto';BUS.emit('fader:transition:start',{from,to,beats:this.beats,dur});
  const step=now=>{if(this.state!=='auto')return;const p=clamp((now-t0)/1000/dur,0,1),e=p*p*(3-2*p);XF.set(from+(to-from)*e);
   if(p>=1){this.state='idle';BUS.emit('fader:transition:end',{to});return;}this.raf=requestAnimationFrame(step);};
  this.raf=requestAnimationFrame(step);},
 cancel(){if(this.state==='auto'){this.state='idle';cancelAnimationFrame(this.raf);BUS.emit('fader:transition:cancel',{});}}
};

/* ───────────── Máquina de estados del deck (derivada) ───────────── */
const DeckStates={
 cur:{},
 of(d){if(!d.loaded)return'EMPTY';if(d.scratching)return'SCRATCH';if(d.playing)return'PLAYING';if(d.cuePrev)return'CUEING';return'READY';},
 get(d){return this.cur[d.id]||this.of(d);},
 tick(){[A,B].forEach(d=>{const s=this.of(d),o=this.cur[d.id];if(s!==o){this.cur[d.id]=s;if(o)BUS.emit('deck:state',{id:d.id,from:o,to:s});}});}
};

/* ───────────── API pública y UI ───────────── */
const SMART={BUS,PRESETS,fader:new SmartFaderEngine(),transition:Transition,states:DeckStates,
 cfxOn:false,presetIdx:clamp(LSget('dj_smart_preset',0),0,PRESETS.length-1),   // SMART CFX es GENERAL: un solo interruptor y un solo preset para los dos decks
 cfx(d){return d.sc||(d.sc=new SmartCFXEngine(d));},
 setCfx(on){this.cfxOn=!!on;[A,B].forEach(d=>{d.cfx.smart=this.cfxOn;d.setFilter(d.cfx.v);d.cfxUi();});BUS.emit('cfx:smart',{on:this.cfxOn});},
 toggleCfx(){this.setCfx(!this.cfxOn);toast(this.cfxOn?'SMART CFX activado · '+PRESETS[this.presetIdx].name+' (las perillas CFX de ambos canales mueven varios efectos a la vez)':'SMART CFX apagado',2400);},
 setPreset(i){this.presetIdx=((i%PRESETS.length)+PRESETS.length)%PRESETS.length;LSset('dj_smart_preset',this.presetIdx);[A,B].forEach(d=>{d.setFilter(d.cfx.v);d.cfxUi();});BUS.emit('cfx:preset',{preset:PRESETS[this.presetIdx]});},
 nextPreset(){this.setPreset(this.presetIdx+1);}};
window.SMART=SMART;

function sfUi(){
 const b=document.getElementById('sfBtn'),a=document.getElementById('sfAuto'),n=document.getElementById('sfBeats');
 if(b)b.classList.toggle('on',SMART.fader.enabled);
 if(a){a.classList.toggle('on',Transition.state==='auto');a.textContent=Transition.state==='auto'?'■ STOP':'▶ AUTO';}
 if(n)n.textContent=Transition.beats+' T';
}
function mount(){
 const b=document.getElementById('sfBtn');if(!b||b._sm)return;b._sm=1;
 b.onclick=()=>SMART.fader.toggle();
 document.getElementById('sfAuto').onclick=()=>Transition.start();
 document.getElementById('sfBeats').onclick=()=>Transition.cycleBeats();
 const xf=document.getElementById('xfader');if(xf)xf.addEventListener('pointerdown',()=>Transition.cancel(),true);
 sfUi();
}
BUS.on('fader:mode',sfUi);BUS.on('fader:beats',sfUi);BUS.on('fader:transition:start',sfUi);BUS.on('fader:transition:end',sfUi);BUS.on('fader:transition:cancel',sfUi);
BUS.on('cfx:preset',e=>{toast('SMART CFX: '+e.preset.name+' · '+e.preset.desc,2800);});
setInterval(()=>{try{if(!A||!B)return;DeckStates.tick();mount();}catch(e){}},150);

/* ───────────── Luces de la FLX4 y parpadeo del FX ───────────── */
// Las luces de la FLX4 responden a la misma nota que envía cada botón: se devuelve el estado a las teclas aprendidas.
const ledSent={};
function sendKeys(act,on,force){
 const M=window.PULSE&&PULSE._MIDI;if(!M||!M.outs||!M.outs.length)return;
 Object.keys(M.map).forEach(k=>{if(M.map[k]!==act)return;const [st,d1]=k.split(':').map(x=>parseInt(x,16)),id=act+k;
  if(ledSent[id]===on&&!force)return;ledSent[id]=on;M.outs.forEach(o=>{try{o.send([st,d1,on?0x7F:0]);}catch(e){}});});
}
let lastForce=0;
function refLeds(){
 const t=performance.now(),force=t-lastForce>3000;if(force)lastForce=t;
 sendKeys('smart',SMART.cfxOn,force);sendKeys('sfader',SMART.fader.enabled,force);
 // BEAT FX ON/OFF: parpadea al compás mientras el efecto está activo (en pantalla y en la FLX4)
 const fb=document.getElementById('fxOn');let on=false;
 if(typeof FX!=='undefined'&&FX.on){
  const ref=[A,B].find(d=>d.loaded&&d.playing&&d.bpm);
  const ph=ref?ref.phase():((t/500)%1);on=ph<0.5;
  if(fb)fb.classList.toggle('dim',!on);
 }else if(fb)fb.classList.toggle('dim',false);
 const M=window.PULSE&&PULSE._MIDI;
 if(M&&M.outs&&M.outs.length){const on2=(typeof FX!=='undefined'&&FX.on)?on:false;if(ledSent.fx!==on2||force){ledSent.fx=on2;M.outs.forEach(o=>{try{o.send([0x94,0x47,on2?0x7F:0]);o.send([0x95,0x47,on2?0x7F:0]);}catch(e){}});}}
}
setInterval(()=>{try{if(A&&B)refLeds();}catch(e){}},80);
})();
