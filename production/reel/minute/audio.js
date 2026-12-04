'use strict';
const MinuteSound=(()=>{
 const rate=48000,total=60*rate;
 function boundaries(x){
   const win=480, cutoff=.0003;
   function active(i){let energy=0;for(let j=i;j<Math.min(x.length,i+win);j+=4)energy+=x[j]*x[j];return energy>cutoff}
   let first=0,last=x.length;while(first+win<last&&!active(first))first+=win;
   while(last-win>first&&!active(last-win))last-=win;
   return [Math.max(0,first-480),Math.min(x.length,last+2400)];
 }
 function stretch(input,ctx){
   const [start,end]=boundaries(input.getChannelData(0)),length=end-start;
   if(length<rate*20||length>rate*95)throw Error('Проверьте подготовленный музыкальный монтаж: '+(length/rate).toFixed(1)+' с');
   const out=ctx.createBuffer(2,total,rate),src=[0,1].map(c=>input.getChannelData(Math.min(c,input.numberOfChannels-1)).subarray(start,end));
   const dst=[0,1].map(c=>out.getChannelData(c)),hop=1024,ratio=length/total;
   if(Math.abs(length-total)<rate*.09){for(let c=0;c<2;c++)dst[c].set(src[c].subarray(0,total))}
   else{
     for(let c=0;c<2;c++)dst[c].set(src[c].subarray(0,hop*2));
     const weights=Float32Array.from({length:hop},(_,i)=>(1-Math.cos(Math.PI*i/hop))*.5);
     for(let p=hop;p<total;p+=hop){
       const expected=Math.round(p*ratio);let chosen=expected;
       const low=Math.max(0,expected-360),high=Math.min(length-hop*2,expected+360);
       let best=-Infinity;
       for(let at=low;at<=high;at+=5){
         let xy=0,yy=.000001;for(let i=0;i<Math.min(hop,total-p);i+=8){const y=src[0][at+i];xy+=dst[0][p+i]*y;yy+=y*y}
         const score=xy/Math.sqrt(yy)-.00002*Math.abs(expected-at);
         if(score>best){best=score;chosen=at}
       }
       for(let c=0;c<2;c++)for(let i=0;i<2*hop&&p+i<total;i++){
         const s=src[c][Math.min(length-1,chosen+i)]||0;
         if(i<hop)dst[c][p+i]+=(s-dst[c][p+i])*weights[i];else dst[c][p+i]=s;
       }
     }
   }
   for(const a of dst)for(let k=0;k<2880;k++){if(k<240)a[k]*=k/240;a[total-1-k]*=k/2880}
   return out;
 }
 function timing(sound){
   const x=sound.getChannelData(0),f=new Float64Array(6000);let bass=0,mid=0,prev=[0,0,0];
   for(let b=0;b<f.length;b++){
     const e=[0,0,0];for(let j=b*480;j<(b+1)*480;j+=4){
       bass+=.060*(x[j]-bass);mid+=.49*(x[j]-mid);
       e[0]+=bass*bass;e[1]+=(mid-bass)**2;e[2]+=(x[j]-mid)**2;
     }
     const q=e.map(n=>Math.log(.004+n));f[b]=q.reduce((n,val,i)=>n+Math.max(0,val-prev[i])*[1.1,.85,1.05][i],0);prev=q;
   }
   const env=f.map((v,i)=>Math.max(0,v-(f[Math.max(i-4,0)]+f[Math.max(i-8,0)]+f[Math.max(i-13,0)])/4));
   let lag=52,score=-Infinity;
   for(let k=38;k<=74;k++){let s=0;for(let i=k*2;i<env.length;i++)s+=env[i]*(env[i-k]+.4*env[i-2*k]);if(s>score){score=s;lag=k}}
   const pulses=[];for(let i=3;i<env.length-3;i++)if(env[i]>env[i-1]&&env[i]>=env[i+1]&&env[i]>.20)pulses.push(i);
   const beats=[];for(let a=0;a<6000;a+=400){
      const lo=Math.max(0,a-120),hi=Math.min(6000,a+520);let phase=0,smax=-1;
      for(let d=0;d<lag;d++){let s=0;for(let j=a+d-lag*3;j<hi;j+=lag)if(j>=lo)s+=Math.max(env[j],(env[j-1]||0)*.85,(env[j+1]||0)*.85);if(s>smax){smax=s;phase=d}}
      for(let j=a+phase-lag;j<Math.min(a+400,6000);j+=lag)if(j>=a){
       let at=j;for(let n=Math.max(a,j-5);n<=Math.min(5999,j+5);n++)if(env[n]-.035*Math.abs(j-n)>env[at]-.035*Math.abs(j-at))at=n;
       beats.push(at/100);
      }
   }
   function cut(t){let p=beats.reduce((a,b)=>Math.abs(t-a)<Math.abs(t-b)?a:b);if(Math.abs(t-p)>.23){const candidates=pulses.filter(n=>Math.abs(n/100-t)<.19);if(candidates.length)p=candidates.sort((a,b)=>env[b]/(1+Math.abs(t-b/100)*3)-env[a]/(1+Math.abs(t-a/100)*3))[0]/100}return Math.round(p*60)/60}
   return {bpm:6000/lag,beats,cut};
 }
 return {async read(file){const ctx=new OfflineAudioContext(2,1,rate);const input=await ctx.decodeAudioData(await file.arrayBuffer());const sound=stretch(input,ctx);return {sound,grid:timing(sound),seconds:input.duration}}};
})();