const {contextBridge,ipcRenderer}=require('electron');
// Puente nativo de audífonos (CoreAudio): ver native/decks-hp.c
contextBridge.exposeInMainWorld('DECKSNATIVE',{
  available:true,
  assistWindow:o=>ipcRenderer.invoke('win:assist',o),
  micAccess:()=>ipcRenderer.invoke('mic:access'),
  hpStart:o=>ipcRenderer.invoke('hp:start',o),
  hpWrite:b=>ipcRenderer.send('hp:data',b),
  hpStop:()=>ipcRenderer.invoke('hp:stop'),
  pickDir:()=>ipcRenderer.invoke('dir:pick'),
  readFile:p=>ipcRenderer.invoke('file:read',p),
  amLists:()=>ipcRenderer.invoke('am:lists'),
  amTracks:id=>ipcRenderer.invoke('am:tracks',id)
});
