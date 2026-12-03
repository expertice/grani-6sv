'use strict';
const MouthSounds=(()=>{
  // Offsets and lengths in the 24 kHz mono Foley bank, before browser resampling.
  const cues={"effort":[0,8161],"release":[8331,7440],"snow":[15941,7680],"snowHit":[23791,11040],"fear":[35001,6000],"dive":[41171,11760],"land":[53101,8880],"angry-sparrow":[62151,9360],"angry-crow":[71681,11280],"angry-gull":[83131,12000],"strike":[95301,7440]};
  const base=new URL('audio/',document.currentScript.src),files=['mouth-foley.wav','lip-pop.ogg'];
  const pending=[],voices=new Set();
  let context,bus,loading,bytes,bank,pop,enabled=true,epoch=0;
  try{enabled=localStorage.getItem('snow226-sound')!=='off'}catch{}
  function read(file){
    return fetch(new URL(file,base)).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
  }
  function stop(){
    epoch++;pending.length=0;
    for(const node of voices){try{node.stop()}catch{}}
    voices.clear();
  }
  function unlock(){
    if(!enabled||document.hidden)return;
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    if(!context){
      try{context=new AC();bus=context.createGain();bus.gain.value=.56;bus.connect(context.destination)}catch{return}
    }
    if(context.state!=='running')context.resume().then(flush).catch(()=>{});
    if(!loading){
      bytes??=files.map(read);
      const decode=async p=>{try{const data=await p;return data?await context.decodeAudioData(data):null}catch{return null}};
      loading=Promise.all([decode(bytes[0]).then(b=>{bank=b;flush()}),decode(bytes[1]).then(b=>{pop=b})]);
    }
  }
  function bind(input){
    input.checked=enabled;
    input.onchange=()=>{
      enabled=input.checked;try{localStorage.setItem('snow226-sound',enabled?'on':'off')}catch{}
      if(enabled){unlock();play('release')}else stop();
    };
    if(enabled)bytes=files.map(read);
    for(const name of ['pointerup','touchend','click','keydown'])document.addEventListener(name,unlock,{capture:true,passive:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
    window.addEventListener('pageshow',()=>{
      try{enabled=localStorage.getItem('snow226-sound')!=='off';input.checked=enabled;if(!enabled)stop()}catch{}
    });
    window.addEventListener('storage',e=>{if(e.key==='snow226-sound'){enabled=e.newValue!=='off';input.checked=enabled;if(!enabled)stop()}});
  }
  function one(buffer,when,offset,duration,rate,volume,pan){
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=buffer;source.playbackRate.value=rate;gain.gain.value=volume;
    source.connect(gain);let panner;
    if(context.createStereoPanner){panner=context.createStereoPanner();panner.pan.value=pan;gain.connect(panner);panner.connect(bus)}
    else gain.connect(bus);
    voices.add(source);source.onended=()=>{voices.delete(source);source.disconnect();gain.disconnect();panner?.disconnect()};
    source.start(when,offset,duration);
  }
  function sound(cue,{species,volume=1,pan=0}){
    const tag=cue==='angry'?'angry-'+species:cue,region=cues[tag];if(!region)return;
    const pitch=species==='sparrow'?1.18:species==='gull'?.83:1;
    const rate=(cue==='angry'?1:pitch)*(.97+Math.random()*.06);
    const now=context.currentTime+.006;
    one(bank,now,region[0]/24000,region[1]/24000,rate,volume,pan);
    if(pop&&['strike','land','snowHit'].includes(cue)){
      one(pop,now+.017,0,pop.duration,rate*(cue==='land'?.71:1.04),volume*.48,pan);
    }
  }
  function flush(){
    if(!bank||context?.state!=='running')return;
    const now=performance.now();
    for(const p of pending.splice(0)){if(enabled&&!document.hidden&&p.epoch===epoch&&now-p.time<350)sound(p.cue,p.options)}
  }
  function play(cue,options={}){
    if(!enabled||!context||document.hidden)return;
    if(bank&&context.state==='running'){sound(cue,options);return}
    if(pending.length>=6)pending.shift();
    pending.push({cue,options,epoch,time:performance.now()});
  }
  return {bind,play,stop};
})();