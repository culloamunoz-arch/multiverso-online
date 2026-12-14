/* Lee BPM, tono, título y artista de las etiquetas de cada archivo (ID3 en MP3/AIFF, comentarios en FLAC).
   Solo lee: no modifica tu música. */
const fs=require('fs');
const path=require('path');

const AUDIO=/\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|aif|aiff|webm)$/i;
const syncsafe=(b,i)=>(b[i]<<21)|(b[i+1]<<14)|(b[i+2]<<7)|b[i+3];
const MAX=8*1024*1024;

function text(buf){
  const enc=buf[0],d=buf.subarray(1);let s;
  if(enc===1||enc===2){const be=enc===2||(d[0]===0xFE&&d[1]===0xFF);const c=Buffer.from(d.subarray(0,d.length&~1));if(be)c.swap16();s=c.toString('utf16le').replace(/^﻿/,'');}
  else s=d.toString(enc===3?'utf8':'latin1');
  return s.replace(/\0+$/,'').trim();
}
function id3(tag){
  const out={},v=tag[3],end=Math.min(tag.length,10+syncsafe(tag,6));let i=10;
  const NAME={TBPM:'bpm',TKEY:'key',TIT2:'title',TPE1:'artist',TCON:'genre'};
  while(i+10<=end&&tag[i]){
    const id=tag.toString('latin1',i,i+4),size=v>=4?syncsafe(tag,i+4):tag.readUInt32BE(i+4);
    if(size<=0||i+10+size>tag.length)break;
    if(NAME[id])out[NAME[id]]=text(tag.subarray(i+10,i+10+size));
    i+=10+size;
  }
  return out;
}
async function read(fh,pos,len){const b=Buffer.alloc(len);const {bytesRead}=await fh.read(b,0,len,pos);return b.subarray(0,bytesRead);}
async function id3At(fh,pos){
  const h=await read(fh,pos,10);
  if(h.length<10||h.toString('latin1',0,3)!=='ID3')return {};
  return id3(await read(fh,pos,Math.min(MAX,10+syncsafe(h,6))));
}
async function aiff(fh){
  const h=await read(fh,0,12);if(h.toString('latin1',0,4)!=='FORM')return {};
  let p=12;
  for(let n=0;n<64;n++){const c=await read(fh,p,8);if(c.length<8)break;const size=c.readUInt32BE(4);
    if(c.toString('latin1',0,4)==='ID3 ')return id3At(fh,p+8);
    p+=8+size+(size&1);}
  return {};
}
async function flac(fh){
  if((await read(fh,0,4)).toString('latin1')!=='fLaC')return {};
  let p=4;
  for(let n=0;n<64;n++){const h=await read(fh,p,4);if(h.length<4)break;const len=h.readUIntBE(1,3);
    if((h[0]&127)===4){
      const d=await read(fh,p+4,Math.min(len,MAX)),out={};let i=4+d.readUInt32LE(0);let count=d.readUInt32LE(i);i+=4;
      while(count--&&i+4<=d.length){const l=d.readUInt32LE(i);i+=4;const s=d.toString('utf8',i,i+l);i+=l;const eq=s.indexOf('=');
        const k={BPM:'bpm',INITIALKEY:'key',KEY:'key',TITLE:'title',ARTIST:'artist',GENRE:'genre'}[s.slice(0,eq).toUpperCase()];if(k)out[k]=s.slice(eq+1).trim();}
      return out;
    }
    if(h[0]&128)break;p+=4+len;}
  return {};
}
async function tagsOf(file){
  let fh;
  try{
    fh=await fs.promises.open(file,'r');
    const e=path.extname(file).toLowerCase();
    if(e==='.mp3')return await id3At(fh,0);
    if(e==='.aif'||e==='.aiff')return await aiff(fh);
    if(e==='.flac')return await flac(fh);
    return {};
  }catch(err){return {};}
  finally{if(fh)await fh.close().catch(()=>{});}
}
/* recorre las carpetas elegidas; folder = la carpeta que contiene el archivo */
async function scan(roots){
  const files=[];
  const walk=async dir=>{
    let es;try{es=await fs.promises.readdir(dir,{withFileTypes:true});}catch(e){return;}
    for(const e of es){if(e.name.startsWith('.'))continue;const f=path.join(dir,e.name);
      if(e.isDirectory())await walk(f);else if(e.isFile()&&AUDIO.test(e.name)&&files.length<20000)files.push(f);}
  };
  for(const r of roots)await walk(r);
  const out=[];
  for(let i=0;i<files.length;i+=24){
    out.push(...await Promise.all(files.slice(i,i+24).map(async f=>{
      const t=await tagsOf(f),stem=path.basename(f,path.extname(f));
      return {path:f,file:path.basename(f),folder:path.basename(path.dirname(f)),title:t.title||stem,artist:t.artist||'',bpm:parseFloat(t.bpm)||0,key:t.key||'',genre:t.genre||''};
    })));
  }
  return out;
}
module.exports={scan,tagsOf};
