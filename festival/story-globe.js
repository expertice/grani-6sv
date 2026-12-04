'use strict';
(() => {
  const globe = document.querySelector('#globeFilm');
  const g = globe.getContext('2d');
  const portrait = document.querySelector('.welcome-art');
  const letter = document.querySelector('#teacherLetter');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const posters = (window.schoolStories || []).map(s => new URL('stories/' + s.poster, document.baseURI).href);
  if (!g || !posters.length) return;
  const n = Math.min(440, Math.max(220, Math.round(globe.clientWidth * Math.min(devicePixelRatio, 2))));
  globe.width = globe.height = n;
  const frame = g.createImageData(n,n);
  const target = new Uint32Array(frame.data.buffer);
  const nx = new Float32Array(n), depth = new Float32Array(n*n);
  const spans = [];
  for (let x=0;x<n;x++) nx[x]=(2*x+1)/n-1;
  for (let y=0;y<n;y++) {
    const radius=Math.sqrt(1-nx[y]*nx[y]);
    const start=Math.max(0,Math.ceil((1-radius)*n/2-.5)), end=n-start;
    spans.push([start,end]);
    for(let x=start;x<end;x++) depth[y*n+x]=Math.sqrt(Math.max(0,radius*radius-nx[x]*nx[x]));
  }
  // Inverse rotation on the visible hemisphere. At rest neither photograph is warped.
  function paint(outgoing,incoming,turn) {
    const angle=Math.PI*turn, co=Math.cos(angle), si=Math.sin(angle);
    for(let y=0;y<n;y++){
      const row=y*n, [start,end]=spans[y];
      for(let x=start;x<end;x++){
        const z=depth[row+x],front=z*co>=nx[x]*si;
        const u=(nx[x]*co+z*si)*(front?1:-1);
        const sx=Math.max(0,Math.min(n-1,Math.floor((u+1)*n/2)));
        target[row+x]=(front?outgoing:incoming)[row+sx];
      }
    }
    g.putImageData(frame,0,0);
  }
  const sources=new Map();
  function texture(index) {
    if(sources.has(index))return sources.get(index);
    const ready=(async()=>{
      const img=index?new Image():portrait;
      if(index){img.decoding='async';img.fetchPriority='low';img.src=posters[index-1]}
      await img.decode();
      const c=document.createElement('canvas');c.width=c.height=n;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      if(!index)ctx.drawImage(img,27,593,414,412,0,0,n,n);
      else {
        const size=Math.min(img.naturalWidth,img.naturalHeight);
        ctx.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,n,n);
      }
      return new Uint32Array(ctx.getImageData(0,0,n,n).data.buffer);
    })().catch(()=>null);
    sources.set(index,ready);return ready;
  }

  let index=0, current, next, nextIndex=0, elapsed=0, start=0, timer=0, raf=0, loading=false;
  const active=()=>!document.hidden && !letter.open && !reduced.matches;
  const duration=1580;
  function tick(now){
    raf=0;
    const t=Math.min(1,(elapsed+now-start)/duration);
    // Brief anticipation, a quicker middle and a long, gentle landing.
    const u=Math.max(0,(t-.14)/.86);
    const phase=u<.29 ? .27*(u/.29)**2 : 1-.73*(1-(u-.29)/.71)**2.4;
    paint(current,next,phase);
    if(t<1){raf=requestAnimationFrame(tick);return}
    current=next;index=nextIndex;next=null;elapsed=0;schedule();
  }
  async function prepare(){
    loading=true;
    for(let offset=1;offset<=posters.length;offset++){
      nextIndex=(index+offset)%(posters.length+1);
      next=await texture(nextIndex);
      if(next)break;
    }
    loading=false;schedule();
  }
  function schedule(){
    clearTimeout(timer);
    if(!active()){
      if(raf){elapsed+=performance.now()-start;cancelAnimationFrame(raf);raf=0}
      if(reduced.matches && current){next=null;elapsed=0;paint(current,current,0)}
      return;
    }
    if(!current || loading || raf)return;
    if(next){start=performance.now();raf=requestAnimationFrame(tick)}
    else timer=setTimeout(prepare,3400);
  }
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',schedule);
  new MutationObserver(schedule).observe(letter,{attributes:true,attributeFilter:['open']});
  texture(0).then(image=>{current=image;if(image){paint(image,image,0);schedule()}});
})();