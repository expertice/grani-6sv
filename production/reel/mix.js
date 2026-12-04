'use strict';
const ReelAudio = (() => {
  const cues={"effort":[0,5760],"release":[6000,4320],"snow":[10560,5520],"cry":[16320,5040],"splat":[21600,6960],"fear":[28800,4080],"fallWhistle":[33120,8160],"land":[41520,6960],"angry-sparrow":[48720,7680],"angry-crow":[56640,10560],"angry-gull":[67440,11520],"strike":[79200,5760],"win":[85200,10320],"loss":[95760,8160],"boost":[104160,4800]};
  const hits=[[.10,'release'],[.47,'splat'],[3.52,'release'],[5.55,'boost'],[7.81,'release'],[8.51,'release'],[9.32,'release'],[10.33,'snow'],[11.92,'effort'],[12.64,'release'],[14.28,'fear'],[14.43,'splat'],[14.89,'fallWhistle'],[15.85,'land'],[17.45,'angry-crow'],[19.25,'splat'],[19.41,'release'],[20.81,'cry'],[20.91,'strike'],[22.85,'snow'],[23.75,'angry-crow'],[24.55,'cry'],[24.65,'strike'],[26.34,'effort'],[26.61,'splat'],[27.10,'land'],[28.53,'splat'],[29.55,'effort'],[30.08,'release'],[30.98,'land'],[31.21,'win']];
  function landmarks(buffer){
    const data=buffer.getChannelData(0),rate=buffer.sampleRate,stride=Math.round(rate*.08),features=[];
    for(let i=0;i+stride<data.length;i+=stride){
      let e=0,edge=0,lo=0,low=0,last=0;
      for(let j=i;j<i+stride;j+=3){const v=data[j];e+=v*v;edge+=Math.abs(v-last);last=v;lo+=.1*(v-lo);low+=lo*lo}
      features.push([Math.log(.0001+e/stride),Math.log(.0001+edge/stride),Math.log(.0001+low/stride)]);
    }
    const N=features.length,step=.08;
    let onset=0;while(onset<N-1&&features[onset][0]<-7.9)onset++;
    let last=N-1;while(last>0&&features[last][0]<-7.7)last--;
    // Find the repeated full-band refrain, comparing aligned phrases to later repetitions.
    let best=-Infinity,chosen=0;
    for(let i=Math.round(32/step);i<Math.min(N-160,Math.round(62/step));i+=2){
      let similarity=Infinity;
      for(let j=i+Math.round(30/step);j<N-142;j+=3){
        let diff=0;for(let k=0;k<136;k+=6)for(let f=0;f<3;f++)diff+=Math.abs(features[i+k][f]-features[j+k][f]);
        similarity=Math.min(similarity,diff/69);
      }
      let lift=0,vol=0;for(let k=0;k<12;k++){lift+=features[i+k][0]-features[i-12+k][0];vol+=features[i+k][0]}
      const score=-similarity+.13*lift/12+.065*vol/12-.0015*Math.abs(i*step-46);
      if(score>best){best=score;chosen=i}
    }
    return {intro:Math.max(0,onset*step-.035),chorus:chosen?chosen*step:Math.min(buffer.duration*.25,44),end:Math.min(buffer.duration,last*step+.4)}
  }
  async function make(file){
    const rate=48000,ac=new OfflineAudioContext(2,Math.ceil(Reel.duration*rate),rate);
    const bank=await ac.decodeAudioData(await (await fetch('audio/gym-foley.wav')).arrayBuffer());
    let marks;
    function segment(buffer,start,offset,len,volume,fadeIn=.012,fadeOut=.05){
      const src=ac.createBufferSource(),gain=ac.createGain();src.buffer=buffer;
      const duration=Math.min(len,buffer.duration-offset,Reel.duration-start);if(duration<=0)return;
      gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(volume,start+fadeIn);
      gain.gain.setValueAtTime(volume,Math.max(start+fadeIn,start+duration-fadeOut));gain.gain.linearRampToValueAtTime(0,start+duration);
      src.connect(gain);gain.connect(ac.destination);src.start(start,offset,duration);
    }
    if(file){const song=await ac.decodeAudioData(await file.arrayBuffer());marks=landmarks(song);
      segment(song,0,marks.intro,11.91,.73,.01,.095);
      segment(song,11.81,marks.chorus,18.86,.75,.085,.12);
      segment(song,30.54,Math.max(0,marks.end-4.66),4.66,.73,.12,.17);
    }
    for(const [at,key] of hits){const [pos,len]=cues[key];segment(bank,at,pos/24000,len/24000,file ? .25 : .74,.003,.018)}
    return {sound:await ac.startRendering(),marks};
  }
  return {make};
})();