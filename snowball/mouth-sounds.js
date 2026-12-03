'use strict';
const MouthSounds=(()=>{
  // Offsets and lengths in the 24 kHz mono Foley bank, before browser resampling.
  const cues={"effort":[0,5760],"release":[6000,4320],"snow":[10560,5520],"cry":[16320,5040],"splat":[21600,6960],"fear":[28800,4080],"fallWhistle":[33120,8160],"land":[41520,6960],"angry-sparrow":[48720,7680],"angry-crow":[56640,10560],"angry-gull":[67440,11520],"strike":[79200,5760],"win":[85200,10320],"loss":[95760,8160],"boost":[104160,4800]};
  const base=new URL('audio/',document.currentScript.src),files=['gym-foley.wav','lip-pop.ogg','soft-thump.ogg','mitten-smack.ogg','snow-crunch.ogg','sleeve.ogg'];
  const pending=[],voices=new Set();
  const accents={};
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
      try{context=new AC();bus=context.createGain();bus.gain.value=.64;
        const dynamics=context.createDynamicsCompressor();
        dynamics.threshold.value=-10;dynamics.knee.value=9;dynamics.ratio.value=5;
        dynamics.attack.value=.003;dynamics.release.value=.095;bus.connect(dynamics);dynamics.connect(context.destination)}catch{return}
    }
    if(context.state!=='running')context.resume().then(flush).catch(()=>{});
    if(!loading){
      bytes??=files.map(read);
      const decode=async p=>{try{const data=await p;return data?await context.decodeAudioData(data):null}catch{return null}};
      const names=['soft','smack','snow','sleeve'];
      loading=Promise.all([decode(bytes[0]).then(b=>{bank=b;flush()}),decode(bytes[1]).then(b=>{pop=b}),
        ...names.map((name,i)=>decode(bytes[i+2]).then(b=>{accents[name]=b}))]);
    }
  }
  function bind(input){
    const button=input.tagName==='BUTTON';
    function sync(){
      if(button){
        input.setAttribute('aria-pressed',String(enabled));
        input.title=enabled?'Выключить звук':'Включить звук';
      }else input.checked=enabled;
    }
    function toggle(){
      enabled=button?!enabled:input.checked;sync();try{localStorage.setItem('snow226-sound',enabled?'on':'off')}catch{}
      if(enabled){unlock();play('release')}else stop();
    };
    if(button)input.onclick=toggle;else input.onchange=toggle;
    sync();
    if(enabled)bytes=files.map(read);
    for(const name of ['pointerup','touchend','click','keydown'])document.addEventListener(name,unlock,{capture:true,passive:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
    window.addEventListener('pageshow',()=>{
      try{enabled=localStorage.getItem('snow226-sound')!=='off';sync();if(!enabled)stop()}catch{}
    });
    window.addEventListener('storage',e=>{if(e.key==='snow226-sound'){enabled=e.newValue!=='off';sync();if(!enabled)stop()}});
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
    const layer=(name,after,speed,level,limit)=>{
      const sample=accents[name];if(!sample)return;
      const length=Math.min(sample.duration,limit);
      const v=one(sample,now+after,0,length,speed,volume*level,pan);
      const end=now+after+length/speed;
      v.gain.gain.setValueAtTime(volume*level,Math.max(now+after,end-.025));v.gain.gain.linearRampToValueAtTime(0,end);
    };
    if(cue==='release')layer('sleeve',0,1.55,.65,.27);
    if(cue==='snow'||cue==='splat'||cue==='land')layer('snow',.014,rate*(cue==='snow'?1.04:.88),cue==='snow'?.86:.33,.39);
    if(cue==='splat'||cue==='strike')layer('smack',0,rate*(cue==='splat'?1.18:.97),.69,.34);
    if(cue==='land')layer('soft',0,rate*.9,.68,.38);
    if(pop&&['land','splat'].includes(cue)){
      one(pop,now+.017,0,pop.duration,rate*(cue==='land'?.71:1.04),volume*.37,pan);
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