'use strict';
(()=>{
 const status=document.querySelector('#status'),input=document.querySelector('#music'),run=document.querySelector('#render'),link=document.querySelector('#download'),vid=document.querySelector('#result');const stamp=t=>Math.round(t*1000000);
 const tell=v=>status.textContent=v;
 function inspect(buffer){const d=new DataView(buffer);
   function boxes(from,to){const out=[];for(let p=from;p+8<=to;){const n=d.getUint32(p);if(n<8||p+n>to)break;out.push({id:String.fromCharCode(...new Uint8Array(buffer,p+4,4)),lo:p+8,end:p+n});p+=n}return out}
   const root=boxes(0,buffer.byteLength),moov=root.find(x=>x.id==='moov');if(!moov)throw Error('Нет заголовка MP4');
   const children=b=>boxes(b.lo,b.end),child=(b,id)=>children(b).find(x=>x.id===id);
   const times=b=>{const off=b.lo+(d.getUint8(b.lo)?20:12),scale=d.getUint32(off),val=d.getUint8(b.lo)?Number(d.getBigUint64(off+4)):d.getUint32(off+4);return val/scale};
   const tracks=children(moov).filter(b=>b.id==='trak').map(b=>{const md=child(b,'mdia');const h=child(md,'hdlr'),kind=String.fromCharCode(...new Uint8Array(buffer,h.lo+8,4)),ss=child(child(child(md,'minf'),'stbl'),'stsz');return {kind,seconds:times(child(md,'mdhd')),count:d.getUint32(ss.lo+8)}});
   return {duration:times(child(moov,'mvhd')),tracks};
 }
 async function config(){for(const fps of [60,30])for(const codec of ['avc1.42002a','avc1.4d002a','avc1.64002a']){const c={codec,width:1080,height:1920,bitrate:10000000,framerate:fps,latencyMode:'quality',avc:{format:'avc'}};if((await VideoEncoder.isConfigSupported(c)).supported)return c}throw Error('Нужен браузер с кодированием H.264')}
 async function movie(sound,cfg){
  const fps=cfg.framerate,total=fps*60,target=new Mp4Muxer.ArrayBufferTarget(),mux=new Mp4Muxer.Muxer({target,video:{codec:'avc',width:1080,height:1920,frameRate:fps},audio:{codec:'aac',sampleRate:48000,numberOfChannels:2},fastStart:'in-memory',firstTimestampBehavior:'offset'});
  let err,metadata;const video=new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error:e=>err=e});
  const audio=new AudioEncoder({output:(c,m)=>{if(m?.decoderConfig)metadata=m;if(c.timestamp<0||c.timestamp>=60000000)return;const data=new Uint8Array(c.byteLength);c.copyTo(data);mux.addAudioChunkRaw(data,c.type,c.timestamp,Math.min(c.duration||21333,60000000-c.timestamp),metadata||m);metadata=undefined},error:e=>err=e});
  try{video.configure(cfg);audio.configure({codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:192000});
   for(let p=0;p<sound.length;p+=1024){const n=Math.min(1024,sound.length-p),pcm=new Float32Array(2*n);
    for(let c=0;c<2;c++)pcm.set(sound.getChannelData(c).subarray(p,p+n),c*n);
    const block=new AudioData({format:'f32-planar',numberOfChannels:2,numberOfFrames:n,sampleRate:48000,timestamp:stamp(p/48000),data:pcm});
    audio.encode(block);block.close();if(audio.encodeQueueSize>48)await audio.flush();if(err)throw err}
   await audio.flush();
   for(let i=0;i<total;i++){MinuteFilm.draw(i/fps);const f=new VideoFrame(MinuteFilm.canvas,{timestamp:stamp(i/fps),duration:stamp((i+1)/fps)-stamp(i/fps)});
    video.encode(f,{keyFrame:!((i)%(fps*2))||i===55*fps});f.close();if(video.encodeQueueSize>15)await video.flush();if(err)throw err;
    if(!(i%fps)){tell('Монтаж · '+Math.floor(i/fps)+' / 60 с');await new Promise(r=>setTimeout(r,0))}
   }await video.flush();if(err)throw err;mux.finalize();
   const info=inspect(target.buffer),v=info.tracks.find(t=>t.kind==='vide'),a=info.tracks.find(t=>t.kind==='soun');
   if(Math.abs(info.duration-60)>.001||v?.count!==total||Math.abs(v.seconds-60)>.001||!a||Math.abs(a.seconds-60)>.028)throw Error('Длительность не прошла проверку: '+JSON.stringify(info));
   return {blob:new Blob([target.buffer],{type:'video/mp4'}),info,fps}
  }finally{if(audio.state!=='closed')audio.close();if(video.state!=='closed')video.close()}
 }
 let setup=null,oldUrl='';
 async function checkQR(url){
  const v=document.createElement('video');v.muted=true;v.preload='auto';
  const event=name=>new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('Видео не ответило')),15000);v.addEventListener(name,()=>{clearTimeout(timer);ok()},{once:true})});
  try{const ready=event('loadedmetadata');v.src=url;await ready;const seek=event('seeked');v.currentTime=57;await seek;
   const tmp=document.createElement('canvas');tmp.width=360;tmp.height=640;const g=tmp.getContext('2d',{willReadFrequently:true});g.drawImage(v,0,0,360,640);const im=g.getImageData(0,0,360,640);
   const qr=jsQR(im.data,360,640,{inversionAttempts:'dontInvert'});if(qr?.data!=='https://expertice.github.io/grani-6sv/')throw Error('Не удалось прочитать финальный QR-код');
   return qr.data;
  }finally{v.removeAttribute('src');v.load()}
 }
 run.onclick=async()=>{if(!input.files.length)return;run.disabled=input.disabled=true;link.hidden=true;
  try{if(typeof VideoEncoder==='undefined')throw Error('Откройте в актуальном Edge или Chrome');const cfg=await config();
   tell('Разметка музыкальных акцентов');const {sound,grid,seconds}=await MinuteSound.read(input.files[0]);MinuteFilm.sync(grid);
   if(!setup)setup=(async()=>{await MinuteFilm.load();return MinuteShots.load(tell)})().catch(e=>{setup=null;throw e});
   const shots=await setup;if(shots.count<12)throw Error('Снято только '+shots.count+' экранов. '+shots.records.join(' / '));
   const r=await movie(sound,cfg);if(oldUrl)URL.revokeObjectURL(oldUrl);oldUrl=URL.createObjectURL(r.blob);await checkQR(oldUrl);
   link.href=oldUrl;link.hidden=false;vid.src=oldUrl;vid.hidden=false;
   tell('Готово · '+r.info.duration+' с · 1080×1920 · '+r.fps+' кадр/с · '+(r.fps*60)+' кадров · QR проверен · исходник '+seconds.toFixed(2)+' с · '+shots.count+' экранов · '+Math.round(grid.bpm)+' BPM');
  }catch(e){tell('Ошибка: '+e.message);console.error(e)}finally{run.disabled=false;input.disabled=false}
 };
 input.addEventListener('change',()=>{run.disabled=!input.files.length;tell(input.files[0]?input.files[0].name:'Выберите фонограмму')});
})();