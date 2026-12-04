'use strict';
const MinuteShots=(()=>{
 const shots={},live=[],clips={};let frame=null,doc=null,win=null;
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const timeout=(p,ms=18000)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('Время ожидания источника истекло')),ms))]);
 async function go(url){
   if(frame)frame.remove();frame=document.createElement('iframe');frame.title='Съёмка интерфейса';
   Object.assign(frame.style,{position:'fixed',width:'432px',height:'768px',border:'0',left:'-860px',top:'0',pointerEvents:'none'});
   const loaded=new Promise((ok,no)=>{frame.onload=ok;frame.onerror=no});frame.src=url;document.body.append(frame);await timeout(loaded,70000);
   win=frame.contentWindow;doc=frame.contentDocument;await doc.fonts.ready;await sleep(550);
 }
 async function snap(name){
   await sleep(175);await timeout(Promise.all(Array.from(doc.images,i=>i.decode().catch(()=>{}))),6000).catch(()=>{});
   shots[name]=await timeout(html2canvas(doc.documentElement,{scale:1.75,backgroundColor:'#18352a',width:432,height:768,windowWidth:432,windowHeight:768,x:0,y:0,scrollX:0,scrollY:0,logging:false,useCORS:false,ignoreElements:e=>e.tagName==='IFRAME',
   onclone:d=>{for(const dlg of d.querySelectorAll('dialog[open]')){const b=doc.querySelector('#'+dlg.id)?.getBoundingClientRect();if(!b)continue;Object.assign(dlg.style,{position:'fixed',margin:'0',top:b.y+'px',left:b.x+'px',width:b.width+'px',height:b.height+'px',zIndex:'10000'});}
   }}),35000);
 }
 function click(id){const e=doc.getElementById(id);if(e)e.click()}
 function close(){for(const el of doc.querySelectorAll('dialog[open]'))el.close()}
 async function sampleVideo(key,id,start){
   let video=document.createElement('video');video.muted=true;video.preload='auto';video.playsInline=true;
   try{const ready=new Promise((ok,no)=>{video.onloadedmetadata=ok;video.onerror=()=>no(Error('Видео недоступно'))});video.src='../stories/media/'+id+'.mp4';await timeout(ready,12500);
     const set=new Promise(ok=>video.onseeked=ok);video.currentTime=Math.min(start,video.duration*.18);await timeout(set,7000);
     await timeout(video.play(),3500);const list=[];const begin=video.currentTime;const wall=performance.now();
     while(list.length<55&&performance.now()-wall<5600){
       if(video.currentTime>=begin+list.length/18){const c=document.createElement('canvas');c.width=640;c.height=Math.round(640*video.videoHeight/video.videoWidth);c.getContext('2d').drawImage(video,0,0,c.width,c.height);list.push(c)}
       await sleep(12);
     } if(list.length>8)clips[key]=list;
   }finally{video.pause();video.removeAttribute('src');video.load()}
 }
 async function load(status){
   const records=[]; async function part(label,fn){status(label);try{await fn()}catch(e){records.push(label+' · '+e.message)}}
   await part('Съёмка приветствия и письма',async()=>{await go('../');await snap('home');click('openTeacherLetter');await snap('letter');const sc=doc.querySelector('.letter-scroll');if(sc){sc.scrollTop=sc.scrollHeight*.55;await snap('letterMid');sc.scrollTop=sc.scrollHeight;await snap('letterEnd')}});
   await part('Съёмка историй и ящика',async()=>{await go('../stories/');for(let i=0;i<5;i++){if(i)click('next');await snap('shelf'+i)}click('openDrawer');await snap('drawer')});
   await part('Съёмка карусели и игрового поля',async()=>{await go('play.html');click('enterGame');await sleep(450);close();click('openRoster');
    for(let i=0;i<4;i++){if(i)click('nextHero');await snap('hero'+i)}
    close();click('openGallery');for(const [i,t] of ['Бусты','Штрафы','Помехи'].entries()){Array.from(doc.querySelectorAll('#categories button')).find(e=>e.textContent.includes(t))?.click();await snap('exhibit'+i)}
    close();click('openVenue');await snap('venue');close();click('fine');await snap('aim');
    const field=doc.querySelector('#field');click('throw');const start=performance.now();
    for(let i=0;i<72;i++){await sleep(Math.max(0,start+i*1000/18-performance.now()));const c=document.createElement('canvas');c.width=432;c.height=768;c.getContext('2d').drawImage(field,0,0,c.width,c.height);live.push(c)}
   });
   if(frame){frame.remove();frame=null}await part('Фрагменты историй класса',async()=>{await Promise.allSettled([sampleVideo('roses','17150188456625',1.25),sampleVideo('camp','18278669486769',4.2)])});
   return {records,count:Object.keys(shots).length};
 }
 return {load,shots,live,clips};
})();