'use strict';
const MouthSounds=(()=>{
  // Offsets and lengths in the 24 kHz mono Foley bank, before browser resampling.
  const cues={"effort":[0,8161],"release":[8331,7440],"snow":[15941,7680],"cry":[103121,4032],"splat":[107363,6900],"fear":[35001,6000],"fallWhistle":[43571,9360],"land":[53101,8880],"angry-sparrow":[62151,9360],"angry-crow":[71681,11280],"angry-gull":[83131,12000],"strike":[95301,7440]};
  const base=new URL('audio/',document.currentScript.src),files=['mouth-foley.wav?v=splat1','lip-pop.ogg'];
  const pending=[],voices=new Set();
  let cryVoice=null;
  let context,bus,loading,bytes,bank,pop,enabled=true,epoch=0;
  try{enabled=localStorage.getItem('snow226-sound')!=='off'}catch{}
  function read(file){
    return fetch(new URL(file,base)).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
  }
  function stop(){
    epoch++;pending.length=0;cryVoice=null;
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
    return {source,gain};
  }
  function sound(cue,{species,volume=1,pan=0,duration=Infinity}){
    const tag=cue==='angry'?'angry-'+species:cue,region=cues[tag];if(!region)return;
    const pitch=species==='sparrow'?1.18:species==='gull'?.83:1;
    const rate=(['angry','cry','splat'].includes(cue)?1:pitch)*(.98+Math.random()*.04);
    const now=context.currentTime+.006;
    if(cue==='splat'&&cryVoice){
      const {gain,source}=cryVoice;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0,now,.002);
      try{source.stop(now+.009)}catch{}
      cryVoice=null;
    }
    const length=Math.min(region[1]/24000,duration*rate);
    if(length<=0)return;
    const voice=one(bank,now,region[0]/24000,length,rate,volume,pan);
    if(cue==='cry'){
      cryVoice=voice;
      const end=now+length/rate;
      voice.gain.gain.setValueAtTime(volume,Math.max(now,end-.012));
      voice.gain.gain.linearRampToValueAtTime(0,end);
    }
    if(cue==='splat'&&species){
      const whistle=cues.fallWhistle;
      one(bank,now+.115,whistle[0]/24000,whistle[1]/24000,pitch,volume*.31,pan);
    }
    if(pop&&['strike','land'].includes(cue)){
      one(pop,now+.017,0,pop.duration,rate*(cue==='land'?.71:1.04),volume*.48,pan);
    }
  }
  function flush(){
    if(!bank||context?.state!=='running')return;
    const now=performance.now();
    for(const p of pending.splice(0)){
      const age=(now-p.time)/1000;
      if(!enabled||document.hidden||p.epoch!==epoch||age>=.35)continue;
      if(p.cue==='cry'){
        const left=p.options.duration-age;
        if(left>.035)sound(p.cue,{...p.options,duration:left});
      }else sound(p.cue,p.options);
    }
  }
  function play(cue,options={}){
    if(!enabled||!context||document.hidden)return;
    if(bank&&context.state==='running'){sound(cue,options);return}
    if(cue==='splat'){
      const i=pending.findIndex(p=>p.cue==='cry');if(i!==-1)pending.splice(i,1);
    }
    if(pending.length>=6)pending.shift();
    pending.push({cue,options,epoch,time:performance.now()});
  }
  return {bind,play,stop};
})();