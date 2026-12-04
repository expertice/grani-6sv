'use strict';
(() => {
  const button=document.querySelector('#save'),play=document.querySelector('#preview'),status=document.querySelector('#status'),out=document.querySelector('#output'),input=document.querySelector('#music');
  const FPS=30;let playing=0,busy=false,cache=null,previousURL=null;
  function setBusy(v){busy=v;play.disabled=button.disabled=input.disabled=v}
  async function audio(){return cache ||= ReelAudio.make(input.files[0]).catch(e=>{cache=null;throw e})}
  input.onchange=()=>{cache=null;status.textContent=input.files[0]?.name||'Игровые звуки'};
  async function show(){
    if(busy)return;setBusy(true);try{
      const ctx=new AudioContext();await ctx.resume();const {sound}=await audio(),src=ctx.createBufferSource();
      src.buffer=sound;src.connect(ctx.destination);const begin=ctx.currentTime+.1;src.start(begin);
      await new Promise(resolve=>{function tick(){const t=Math.max(0,ctx.currentTime-begin);Reel.draw(Math.min(t,Reel.duration));if(t<Reel.duration)playing=requestAnimationFrame(tick);else resolve()}tick()});
      await ctx.close();
    }finally{playing=0;setBusy(false)}
  }
  async function offline(sound,vconfig,aconfig){
    const target=new Mp4Muxer.ArrayBufferTarget();
    const mux=new Mp4Muxer.Muxer({target,video:{codec:'avc',width:Reel.canvas.width,height:Reel.canvas.height},
      audio:{codec:'aac',sampleRate:sound.sampleRate,numberOfChannels:2},fastStart:'in-memory',firstTimestampBehavior:'offset'});
    let err;
    const ve=new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error:e=>err=e});
    const ae=new AudioEncoder({output:(c,m)=>mux.addAudioChunk(c,m),error:e=>err=e});
    try{
      ve.configure(vconfig);ae.configure(aconfig);
      for(let pos=0;pos<sound.length;pos+=1024){
        const n=Math.min(1024,sound.length-pos),pcm=new Float32Array(2*n);
        pcm.set(sound.getChannelData(0).subarray(pos,pos+n));pcm.set(sound.getChannelData(1).subarray(pos,pos+n),n);
        const block=new AudioData({format:'f32-planar',sampleRate:sound.sampleRate,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(pos*1e6/sound.sampleRate),data:pcm});
        ae.encode(block);block.close();if(ae.encodeQueueSize>48)await ae.flush();if(err)throw err
      }
      await ae.flush();
      for(let i=0;i<Math.round(Reel.duration*FPS);i++){
        Reel.draw(i/FPS);const f=new VideoFrame(Reel.canvas,{timestamp:Math.round(i*1e6/FPS),duration:Math.round(1e6/FPS)});
        ve.encode(f,{keyFrame:!(i%60)});f.close();if(ve.encodeQueueSize>10)await ve.flush();
        if(!(i%30)){status.textContent='Монтаж '+Math.round(100*i/(Reel.duration*FPS))+'%';await new Promise(r=>setTimeout(r,0))}if(err)throw err
      }
      await ve.flush();if(err)throw err;mux.finalize();return new Blob([target.buffer],{type:'video/mp4'});
    }finally{if(ve.state!=='closed')ve.close();if(ae.state!=='closed')ae.close()}
  }
  async function live(sound,ctx){
    if(typeof MediaRecorder==='undefined')throw Error('В этом браузере нет видеокодека');
    const mime=['video/mp4;codecs=avc1.42002a,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
    if(!mime)throw Error('В этом браузере нет видеокодека');
    const dest=ctx.createMediaStreamDestination(),s=Reel.canvas.captureStream(FPS),src=ctx.createBufferSource();
    src.buffer=sound;src.connect(dest);dest.stream.getAudioTracks().forEach(t=>s.addTrack(t));
    const rec=new MediaRecorder(s,{mimeType:mime,videoBitsPerSecond:7800000,audioBitsPerSecond:160000}),parts=[];
    const done=new Promise((ok,no)=>{rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};rec.onstop=()=>ok(new Blob(parts,{type:rec.mimeType}));rec.onerror=e=>no(e.error)});
    try{
      Reel.draw(0);rec.start(500);const begin=ctx.currentTime;src.start(begin);
      await new Promise(resolve=>{function frame(){const t=ctx.currentTime-begin;Reel.draw(Math.min(t,Reel.duration));status.textContent='Монтаж '+Math.min(100,Math.round(t/Reel.duration*100))+'%';if(t<Reel.duration)requestAnimationFrame(frame);else resolve()}frame()});
      rec.stop();return await done;
    }finally{s.getTracks().forEach(t=>t.stop());src.disconnect()}
  }
  async function exportFilm(){
    if(busy)return;setBusy(true);let ctx;
    try{
      ctx=new AudioContext();await ctx.resume();status.textContent='Подготовка звука…';
      const {sound,marks}=await audio(),v={codec:'avc1.42002a',width:Reel.canvas.width,height:Reel.canvas.height,bitrate:7200000,framerate:FPS,avc:{format:'avc'}},a={codec:'mp4a.40.2',numberOfChannels:2,sampleRate:sound.sampleRate,bitrate:160000};
      const useCodecs=window.VideoEncoder&&window.AudioEncoder&&(await VideoEncoder.isConfigSupported(v)).supported&&(await AudioEncoder.isConfigSupported(a)).supported;
      let blob;if(useCodecs){try{blob=await offline(sound,v,a)}catch{blob=await live(sound,ctx)}}else blob=await live(sound,ctx);
      if(previousURL)URL.revokeObjectURL(previousURL);previousURL=URL.createObjectURL(blob);out.src=previousURL;out.hidden=false;
      const link=document.createElement('a');link.href=previousURL;link.download=(marks?'Elka-6sv-Teenagers':'Elka-6sv-Game-Sound')+'.'+(blob.type.includes('mp4')?'mp4':'webm');link.textContent='Сохранить видео';link.id='downloadReel';document.querySelector('#downloadReel')?.remove();button.parentNode.append(link);status.textContent='Готово · '+(marks?'Teenagers · припев с '+marks.chorus.toFixed(2)+' с':'игровые звуки');
    }catch(e){status.textContent=e.message;console.error(e)}finally{if(ctx)await ctx.close();setBusy(false)}
  }
  Reel.ready.then(()=>{status.textContent='35 секунд · 9:16';setBusy(false);play.onclick=show;button.onclick=exportFilm}).catch(e=>{status.textContent='Ошибка загрузки: '+e.message;console.error(e)});
})();