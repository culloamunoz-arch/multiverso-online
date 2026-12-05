const {app,BrowserWindow,protocol,net,session,shell,Menu,ipcMain}=require('electron');
const {spawn,execFile}=require('child_process');const fs=require('fs');
const path=require('path');const {pathToFileURL}=require('url');

// Esquema propio "app://" = contexto seguro (necesario para Web MIDI y audio)
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');

const ROOT=path.join(__dirname,'app');
const OK=new Set(['midi','midiSysex','speaker-selection','media','audioCapture']);

function createWindow(){
  const w=new BrowserWindow({
    width:1480,height:920,minWidth:1000,minHeight:640,backgroundColor:'#0e0f12',
    title:'DECKS · Escuela DJ',
    webPreferences:{backgroundThrottling:false,contextIsolation:true,sandbox:true,preload:path.join(__dirname,'preload.js')}
  });
  w.loadURL('app://decks/index.html');
  w.webContents.setWindowOpenHandler(({url})=>{if(/^https?:/.test(url))shell.openExternal(url);return{action:'deny'};});
  return w;
}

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
