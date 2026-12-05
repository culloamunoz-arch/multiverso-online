const {contextBridge,ipcRenderer}=require('electron');
// Puente nativo de audífonos (CoreAudio): ver native/decks-hp.c
contextBridge.exposeInMainWorld('DECKSNATIVE',{
  available:true,
  hpStart:o=>ipcRenderer.invoke('hp:start',o),
  hpWrite:b=>ipcRenderer.send('hp:data',b),
  hpStop:()=>ipcRenderer.invoke('hp:stop'),
  amLists:()=>ipcRenderer.invoke('am:lists'),
  amTracks:id=>ipcRenderer.invoke('am:tracks',id)
});
