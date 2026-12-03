function samplePose(skeleton,name,frame){
 const anim=skeleton.animations[name],t=frame/30,world={};
 function values(keys,base){if(!keys||!keys.length||keys[0].time>t)return base;let i=0;while(i+1<keys.length&&keys[i+1].time<=t+1e-8)i++;const a=keys[i],b=keys[i+1];if(!b||a.curve==='stepped')return a;const p=Math.max(0,Math.min(1,(t-a.time)/(b.time-a.time)));return {value:(a.value??0)+((b.value??0)-(a.value??0))*p,x:(a.x??0)+((b.x??0)-(a.x??0))*p,y:(a.y??0)+((b.y??0)-(a.y??0))*p};}
 for(const bone of skeleton.bones){const timeline=anim.bones?.[bone.name],r=values(timeline?.rotate,{value:0}).value||0,tr=values(timeline?.translate,{x:0,y:0}),p=world[bone.parent]||{x:0,y:0,angle:0},c=Math.cos(p.angle),s=Math.sin(p.angle),x=(bone.x||0)+(tr.x||0),y=(bone.y||0)+(tr.y||0);
 world[bone.name]={x:p.x+x*c-y*s,y:p.y+x*s+y*c,angle:p.angle+((bone.rotation||0)+r)*Math.PI/180};}
 const sprites=[];
 for(const slot of skeleton.slots){
 const keys=anim.slots?.[slot.name]?.attachment||[];let key=slot.attachment;for(const k of keys){if(k.time>t+1e-8)break;key=k.name;}if(!key)continue;
 const a=skeleton.skins[0].attachments[slot.name][key],p=world[slot.bone],c=Math.cos(p.angle),s=Math.sin(p.angle);
 sprites.push({path:a.path||key,x:p.x+(a.x||0)*c-(a.y||0)*s,y:p.y+(a.x||0)*s+(a.y||0)*c,angle:p.angle+(a.rotation||0)*Math.PI/180,w:a.width*(a.scaleX||1),h:a.height*(a.scaleY||1),tint:slot.color||'ffffffff'});
 }return {world,sprites};
}
const snowballClips={idle:54,step_forward:24,step_back:27,throw:36,throw_strong:51,hit_back:37,get_up_back:36,get_up_front:36};
function boot(sk,regions){
 const get=id=>document.getElementById(id);
 regions??=JSON.parse(get('regions').textContent);
 sk??=JSON.parse(get('skeleton').textContent);
 const canvas=get('stage'),ctx=canvas.getContext('2d'),texture=get('atlas'),choice=get('motion'),time=get('frame'),play=get('play'),bones=get('bones'),readout=get('readout');
 const clips=snowballClips;
 const drawTextures={};let playback=0,started=0,available=false;
 function draw(){
  if(!available)return;
  const f=Number(time.value),{world,sprites}=samplePose(sk,choice.value,f);
  const W=canvas.width,H=canvas.height,scale=H/310,floor=H-22;
  // Leave room behind the character for the full hit reaction with a stationary camera.
  const x0=choice.value==='get_up_back'?W*.53-world.root.x*scale:
    W*(choice.value==='hit_back'?.854:choice.value==='get_up_front'?.38:.47);
  ctx.clearRect(0,0,W,H);ctx.strokeStyle='#a5bdc2';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(16,floor+.5);ctx.lineTo(W-16,floor+.5);ctx.stroke();
  for(let i=0;i<W;i+=32){ctx.fillStyle='#b8ced0';ctx.fillRect(i,floor+1,1.3,4);}
  ctx.save();
  if(choice.value==='hit_back'||choice.value==='throw_strong'||choice.value.startsWith('get_up_')){
   ctx.beginPath();ctx.rect(0,0,W,floor+.5);ctx.clip();
  }
  for(const s of sprites){const r=regions[s.path];ctx.save();ctx.translate(x0+s.x*scale,floor-s.y*scale);ctx.rotate(-s.angle);const im=drawTextures[s.path+':'+s.tint];if(im){ctx.drawImage(im,-s.w*scale/2,-s.h*scale/2,s.w*scale,s.h*scale);}else ctx.drawImage(texture,r.x,r.y,r.w,r.h,-s.w*scale/2,-s.h*scale/2,s.w*scale,s.h*scale);ctx.restore();}
  const launch=sk.animations[choice.value].events?.find(e=>e.name==='release');
  if(launch&&f>=launch.time*30){
   const elapsed=f/30-launch.time;
   const at=samplePose(sk,choice.value,launch.time*30).world.release_point;
   const r=regions['rig/snowball'],x=at.x+330*elapsed,y=at.y+110*elapsed-125*elapsed*elapsed;
   ctx.drawImage(texture,r.x,r.y,r.w,r.h,x0+(x-r.w/2)*scale,floor-(y+r.h/2)*scale,r.w*scale,r.h*scale);
  }
  if(bones.checked){
   const bentBack=choice.value==='hit_back'||(choice.value==='get_up_back'&&f<34);
   const upperJoint=bentBack?{x:world.chest.x-52*Math.sin(world.chest.angle),y:world.chest.y+52*Math.cos(world.chest.angle)}:world.chest;
   ctx.lineWidth=2;for(const b of sk.bones){
    if(!b.parent||['body','release_point'].includes(b.name)||(!bentBack&&['waist','mid_back'].includes(b.name)))continue;
    const a=b.name==='chest'?upperJoint:world[b.name];
    let p=world[b.parent];
    if(bentBack&&b.parent==='chest')p=upperJoint;
    if(bentBack&&b.name==='chest')p=world.mid_back;
    if(b.name!=='pelvis'){
     ctx.beginPath();ctx.strokeStyle=b.name.startsWith('far_')?'#399ab7':'#ffc250';ctx.moveTo(x0+p.x*scale,floor-p.y*scale);ctx.lineTo(x0+a.x*scale,floor-a.y*scale);ctx.stroke();
    }
    ctx.beginPath();ctx.fillStyle='#fff4c4';ctx.strokeStyle='#554a37';ctx.arc(x0+a.x*scale,floor-a.y*scale,2.7,0,Math.PI*2);ctx.fill();ctx.stroke();
   }
   if(launch&&Math.abs(f-launch.time*30)<1){
    const p=world.release_point,x=x0+p.x*scale,y=floor-p.y*scale;
    ctx.beginPath();ctx.strokeStyle='#008878';ctx.lineWidth=2;ctx.arc(x,y,6,0,Math.PI*2);ctx.stroke();
   }
  }
  ctx.restore();
  readout.textContent=Math.floor(f)+' / '+time.max+((choice.value==='throw'||choice.value==='throw_strong')&&Math.floor(f)===25?' · выпуск снежка':'');
 }
 function stop(){if(playback)cancelAnimationFrame(playback);playback=0;play.textContent='Проиграть';}
 function tick(now){let f=(now-started)*.03,limit=clips[choice.value];const loop=choice.value==='idle';if(loop)f%=limit;time.value=Math.min(f,limit);draw();if(!loop&&f>=limit)stop();else playback=requestAnimationFrame(tick);}
 function start(){if(!available)return;if(+time.value>=+time.max)time.value=0;started=performance.now()-Number(time.value)/.03;play.textContent='Пауза';playback=requestAnimationFrame(tick);}
 play.onclick=()=>playback?stop():start();
 choice.onchange=()=>{stop();time.max=clips[choice.value];time.value=0;draw();if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)start();};
 time.oninput=()=>{stop();draw();};bones.onchange=draw;
 get('atlasToggle').onchange=e=>{const atlas=e.target.checked;texture.hidden=!atlas;canvas.hidden=atlas;get('controls').hidden=atlas;if(atlas)stop();else draw();};
 texture.decode().then(()=>{
 for(const s of sk.slots){if(!s.color||s.color==='ffffffff')continue;for(const [id,a] of Object.entries(sk.skins[0].attachments[s.name])){const path=a.path||id,r=regions[path],c=document.createElement('canvas');c.width=r.w;c.height=r.h;const g=c.getContext('2d');g.drawImage(texture,r.x,r.y,r.w,r.h,0,0,r.w,r.h);const im=g.getImageData(0,0,r.w,r.h),factor=[0,2,4].map(i=>parseInt(s.color.slice(i,i+2),16)/255);for(let i=0;i<im.data.length;i+=4)for(let k=0;k<3;k++)im.data[i+k]*=factor[k];g.putImageData(im,0,0);drawTextures[path+':'+s.color]=c;}}
 const motion=new URLSearchParams(location.search).get('motion');
 if(Object.hasOwn(clips,motion))choice.value=motion;
 available=true;choice.onchange();
 }).catch(()=>{readout.textContent='Не удалось открыть атлас.';});
}
