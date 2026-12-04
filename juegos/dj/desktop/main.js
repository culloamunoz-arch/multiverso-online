const {app,BrowserWindow,protocol,net,session,shell,Menu}=require('electron');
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
    webPreferences:{backgroundThrottling:false,contextIsolation:true,sandbox:true}
  });
  w.loadURL('app://decks/index.html');
  w.webContents.setWindowOpenHandler(({url})=>{if(/^https?:/.test(url))shell.openExternal(url);return{action:'deny'};});
  return w;
}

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
