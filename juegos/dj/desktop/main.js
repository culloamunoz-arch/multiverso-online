const {app,BrowserWindow,protocol,net,session,shell,Menu,ipcMain,dialog,screen,systemPreferences}=require('electron');
const {spawn,execFile}=require('child_process');const fs=require('fs');
const path=require('path');const {pathToFileURL}=require('url');
const tags=require('./tags');

// Esquema propio "app://" = contexto seguro (necesario para Web MIDI y audio)
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');

const ROOT=path.join(__dirname,'app');
const OK=new Set(['midi','midiSysex','speaker-selection','media','audioCapture']);

/* Apertura como la de rekordbox: primero solo el logo, sin ventana; la app aparece ya cargada. */
let splash=null;
function createSplash(){
  splash=new BrowserWindow({width:320,height:320,center:true,frame:false,transparent:true,hasShadow:false,resizable:false,
    movable:false,minimizable:false,maximizable:false,fullscreenable:false,focusable:false,skipTaskbar:true,alwaysOnTop:true,show:false,
    webPreferences:{sandbox:true,contextIsolation:true}});
  splash.once('ready-to-show',()=>{if(splash)splash.showInactive();});
  splash.loadFile(path.join(__dirname,'splash.html'));
}
let reveal=null; // muestra la ventana principal cuando avisa que terminó de cargar
ipcMain.on('app:ready',()=>{if(reveal)reveal();});

function createWindow(){
  const first=!BrowserWindow.getAllWindows().length,t0=Date.now();
  if(first)createSplash();
  const area=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const w=new BrowserWindow({
    x:area.x,y:area.y,width:area.width,height:area.height, // entra completa en la pantalla
    minWidth:1000,minHeight:640,backgroundColor:'#0b0c0e',show:false,
    title:'DECKS · Escuela DJ',
    webPreferences:{backgroundThrottling:false,contextIsolation:true,sandbox:true,preload:path.join(__dirname,'preload.js')}
  });
  let shown=false;
  const show=()=>{
    if(shown)return;shown=true;reveal=null;clearTimeout(guard);
    setTimeout(async()=>{ // el logo se alcanza a ver completo antes de irse
      const s=splash;splash=null;
      if(s&&!s.isDestroyed()){await s.webContents.executeJavaScript("document.body.style.opacity=0").catch(()=>{});await new Promise(r=>setTimeout(r,260));}
      if(!w.isDestroyed())w.show();
      if(s&&!s.isDestroyed())s.destroy();
    },Math.max(0,1600-(Date.now()-t0)));
  };
  const guard=setTimeout(show,8000); // si algo falla al cargar, igual se abre
  reveal=show;w.webContents.once('did-fail-load',show);w.webContents.once('render-process-gone',show);
  restoreOnReload(w);
  w.loadURL('app://decks/index.html');
  w.webContents.setWindowOpenHandler(({url})=>{if(/^https?:/.test(url))shell.openExternal(url);return{action:'deny'};});
  return w;
}

/* ---- asistente de rekordbox: widget pequeño, movible y siempre visible ---- */
const WSIZE={mini:[260,232],normal:[300,560],full:[340,800]};
const wFile=()=>path.join(app.getPath('userData'),'widget.json');
const wRead=()=>{try{return JSON.parse(fs.readFileSync(wFile(),'utf8'));}catch(e){return {};}};
const wSave=o=>{try{fs.writeFileSync(wFile(),JSON.stringify({...wRead(),...o}));}catch(e){}};
let fullBounds=null,wasMax=false,wSizeName='normal',wCorner=0,wBusy=0;
/* deja la ventana dentro de la pantalla */
function fitIn(b){const a=screen.getDisplayMatching(b).workArea;b.width=Math.min(b.width,a.width);b.height=Math.min(b.height,a.height);
  b.x=Math.max(a.x,Math.min(b.x,a.x+a.width-b.width));b.y=Math.max(a.y,Math.min(b.y,a.y+a.height-b.height));return b;}
/* cambia de tamaño sin despegarse del borde en que estaba */
function resized(cur,name){
  const a=screen.getDisplayMatching(cur).workArea,[width,height]=WSIZE[name];
  const right=cur.x+cur.width/2>a.x+a.width/2,low=cur.y+cur.height/2>a.y+a.height/2;
  return fitIn({x:right?cur.x+cur.width-width:cur.x,y:low?cur.y+cur.height-height:cur.y,width,height});
}
function wMoved(w){if(!fullBounds||Date.now()<wBusy)return;const b=w.getBounds();wSave({x:b.x,y:b.y,[wSizeName]:[b.width,b.height]});}
function wSet(w,b){wBusy=Date.now()+700;w.setBounds(b);wSave({x:b.x,y:b.y});}
ipcMain.handle('win:assist',(e,o)=>{
  const w=BrowserWindow.fromWebContents(e.sender);if(!w)return false;
  const float=pin=>{w.setAlwaysOnTop(pin,'floating');if(process.platform==='darwin')w.setVisibleOnAllWorkspaces(pin,{visibleOnFullScreen:true,skipTransformProcessType:true});};
  if(o&&o.on){
    const saved=wRead();
    if(!fullBounds){
      if(w.isFullScreen())w.setFullScreen(false);
      wasMax=w.isMaximized();if(wasMax)w.unmaximize();
      fullBounds=w.getBounds();
      wSizeName=WSIZE[o.size]?o.size:'normal';
      const a=screen.getDisplayMatching(fullBounds).workArea,[width,height]=saved[wSizeName]||WSIZE[wSizeName];
      w.setMinimumSize(220,200);
      // donde la dejaste la última vez; si no, arriba a la derecha
      wSet(w,fitIn({x:saved.x!=null?saved.x:a.x+a.width-width,y:saved.y!=null?saved.y:a.y,width,height}));
    }else if(o.size&&WSIZE[o.size]&&o.size!==wSizeName){
      wSizeName=o.size;const next=resized(w.getBounds(),wSizeName),own=saved[wSizeName];
      if(own){next.width=own[0];next.height=own[1];}
      wSet(w,fitIn(next));
    }
    if(o.corner){
      const b=w.getBounds(),a=screen.getDisplayMatching(b).workArea;wCorner=(wCorner+1)%4;
      wSet(w,{...b,x:wCorner===1||wCorner===0?a.x+a.width-b.width:a.x,y:wCorner===1||wCorner===2?a.y+a.height-b.height:a.y});
    }
    float(!!o.pin);
  }else if(fullBounds){
    float(false);const back=fullBounds;fullBounds=null;w.setMinimumSize(1000,640);w.setBounds(back);if(wasMax)w.maximize();
  }
  return true;
});
function restoreOnReload(w){
  w.on('move',()=>wMoved(w));w.on('resize',()=>wMoved(w));
  // al recargar la página se sale del modo asistente: la ventana vuelve a su tamaño
  w.webContents.on('did-start-loading',()=>{if(fullBounds){const back=fullBounds;fullBounds=null;w.setAlwaysOnTop(false);w.setMinimumSize(1000,640);w.setBounds(back);}});
}
ipcMain.handle('mic:access',()=>process.platform==='darwin'?systemPreferences.askForMediaAccess('microphone'):true);

/* ---- puente nativo de audífonos: lanza decks-hp y le pasa el audio por stdin ---- */
let hp=null;
function helperPath(){
  if(process.env.DECKS_HP_HELPER)return process.env.DECKS_HP_HELPER;
  const p=app.isPackaged?path.join(process.resourcesPath,'decks-hp'):path.join(__dirname,'native','decks-hp');
  return fs.existsSync(p)?p:null;
}
function hpKill(){if(hp){try{hp.stdin.end();hp.kill();}catch(e){}hp=null;}}
ipcMain.handle('hp:start',(e,o)=>new Promise(res=>{
  hpKill();const bin=helperPath();
  if(!bin)return res({ok:false,msg:'No encuentro el ayudante nativo (decks-hp) en esta instalación.'});
  const args=[String((o&&o.device)||'FLX4'),String(o&&o.firstChannel!=null?o.firstChannel:2),String(Math.round((o&&o.rate)||48000))];
  let c;try{c=spawn(bin,args,{stdio:['pipe','ignore','pipe']});}catch(err){return res({ok:false,msg:String(err)});}
  hp=c;let done=false,buf='';
  const fin=r=>{if(!done){done=true;res(r);}};
  c.stderr.on('data',d=>{buf+=d;const m=/READY(.*)/.exec(buf),er=/ERROR(.*)/.exec(buf);if(m)fin({ok:true,msg:m[1].trim()});else if(er)fin({ok:false,msg:er[1].trim()});});
  c.on('exit',code=>{fin({ok:false,msg:'El ayudante terminó (código '+code+'). '+buf.trim()});if(hp===c)hp=null;});
  c.on('error',err=>fin({ok:false,msg:String(err)}));
  c.stdin.on('error',()=>{});
  setTimeout(()=>fin({ok:false,msg:'El ayudante nativo no respondió.'}),4000);
}));
ipcMain.on('hp:data',(e,b)=>{
  if(!hp||!hp.stdin.writable||hp.stdin.writableLength>400000)return;
  hp.stdin.write(b instanceof ArrayBuffer?Buffer.from(b):Buffer.from(b.buffer,b.byteOffset,b.byteLength));
});
ipcMain.handle('hp:stop',()=>{hpKill();return true;});
app.on('before-quit',hpKill);

/* ---- Apple Music: leer listas desde la app Música (solo lectura) ---- */
const AM_LISTS=`function run(){const M=Application('Music');return JSON.stringify(M.userPlaylists().map(p=>({id:p.persistentID(),name:p.name(),n:p.tracks.length})).filter(p=>p.n>0));}`;
const AM_TRACKS=`function run(argv){const M=Application('Music');const p=M.userPlaylists.whose({persistentID:argv[0]})[0];const t=p.tracks;if(!t.length)return '[]';const n=t.name(),a=t.artist(),b=t.bpm(),g=t.genre();return JSON.stringify(n.slice(0,500).map((x,i)=>({title:x,artist:a[i],bpm:b[i],genre:g[i]})));}`;
function jxa(script,args){return new Promise(res=>{
  if(process.platform!=='darwin')return res({ok:false,msg:'Apple Music solo está disponible en Mac.'});
  execFile('/usr/bin/osascript',['-l','JavaScript','-e',script,...args],{timeout:60000,maxBuffer:8e6},(err,out,errOut)=>{
    if(err)return res({ok:false,msg:/-1743|not allowed|no est. autorizad/i.test(errOut)?'macOS no dio permiso. Actívalo en Configuración del Sistema → Privacidad y seguridad → Automatización.':'No pude leer Música: '+String(errOut||err.message).trim().slice(0,200)});
    try{res({ok:true,data:JSON.parse(out)});}catch(e){res({ok:false,msg:'Respuesta inesperada de Música.'});}
  });
});}
ipcMain.handle('am:lists',()=>jxa(AM_LISTS,[]));
ipcMain.handle('am:tracks',(e,id)=>/^[0-9A-F]{16}$/i.test(String(id))?jxa(AM_TRACKS,[String(id)]):{ok:false,msg:'Lista no válida.'});

/* ---- carpetas de música: selector nativo (showDirectoryPicker se queda colgado en Electron) ---- */
const AUDIO=/\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|aif|aiff|webm)$/i;
const rootsFile=()=>path.join(app.getPath('userData'),'carpetas.json');
const roots=()=>{try{return JSON.parse(fs.readFileSync(rootsFile(),'utf8'));}catch(e){return [];}};
async function walk(dir,rel,out){
  let es;try{es=await fs.promises.readdir(dir,{withFileTypes:true});}catch(e){return;}
  const files=[],dirs=[];
  for(const e of es){if(e.name.startsWith('.'))continue;if(e.isDirectory())dirs.push(e.name);else if(e.isFile()&&AUDIO.test(e.name))files.push(e.name);}
  const got=await Promise.all(files.map(async n=>{const f=path.join(dir,n);try{return {name:n,path:rel+'/'+n,disk:f,size:(await fs.promises.stat(f)).size};}catch(e){return null;}}));
  for(const x of got)if(x&&out.length<20000)out.push(x);
  for(const n of dirs)if(out.length<20000)await walk(path.join(dir,n),rel+'/'+n,out);
}
ipcMain.handle('dir:pick',async e=>{
  const r=await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender),{title:'Elige tu carpeta de música',properties:['openDirectory']});
  if(r.canceled||!r.filePaths[0])return null;
  const root=r.filePaths[0],out=[];await walk(root,path.basename(root),out);
  fs.writeFileSync(rootsFile(),JSON.stringify([...new Set([...roots(),root])]));
  return {name:path.basename(root),files:out};
});
ipcMain.handle('lib:tags',()=>tags.scan(roots())); // BPM y tono según las etiquetas de tu música
// solo entrega audio que esté dentro de una carpeta elegida por el usuario
ipcMain.handle('file:read',async(e,p)=>{
  const f=path.resolve(String(p));
  if(!AUDIO.test(f)||!roots().some(r=>f.startsWith(r.endsWith(path.sep)?r:r+path.sep)))return null;
  try{return await fs.promises.readFile(f);}catch(err){return null;}
});

app.whenReady().then(()=>{
  protocol.handle('app',req=>{
    const u=new URL(req.url);let p=decodeURIComponent(u.pathname);if(p==='/'||p==='')p='/index.html';
    const f=path.normalize(path.join(ROOT,p));
    if(!f.startsWith(ROOT))return new Response('No',{status:403});
    return net.fetch(pathToFileURL(f).toString());
  });
  const allow=(wc,perm,cb)=>cb(OK.has(perm));
  session.defaultSession.setPermissionRequestHandler(allow);
  session.defaultSession.setPermissionCheckHandler((wc,perm)=>OK.has(perm));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {role:'appMenu'},{role:'editMenu'},{label:'Ver',submenu:[{role:'reload'},{role:'togglefullscreen'},{role:'toggleDevTools'}]},{role:'windowMenu'}
  ]));
  createWindow();
  app.on('activate',()=>{if(!BrowserWindow.getAllWindows().length)createWindow();});
});
app.on('window-all-closed',()=>{app.quit();});
