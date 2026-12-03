'use strict';
const DuelActors = (() => {
  const scale=.40;
  const rigs={};
  const clips=snowballClips;
  function throwClip(power){return power>=95?'throw_strong':'throw'}
  function loadImage(url){
    const im=new Image();im.src=url;return im.decode().then(()=>im);
  }
  async function json(path){
    const r=await fetch(path);if(!r.ok)throw Error('Не удалось загрузить '+path);return r.json();
  }
  function textures(sk,regions){
    const result={};
    for(const slot of sk.slots){
      if(slot.name==='pose')continue;
      for(const [name,attachment] of Object.entries(sk.skins[0].attachments[slot.name])){
        const path=attachment.path||name,tint=slot.color||'ffffffff',key=path+':'+tint;
        if(result[key])continue;
        const region=regions[path];if(!region)throw Error('Нет части персонажа '+path);
        if(tint==='ffffffff'){result[key]=region;continue}
        const c=document.createElement('canvas');c.width=region.w;c.height=region.h;
        const g=c.getContext('2d');g.drawImage(region.image,region.x,region.y,c.width,c.height,0,0,c.width,c.height);
        const im=g.getImageData(0,0,c.width,c.height),factor=[0,2,4].map(i=>parseInt(tint.slice(i,i+2),16)/255);
        for(let i=0;i<im.data.length;i+=4)for(let k=0;k<3;k++)im.data[i+k]*=factor[k];
        g.putImageData(im,0,0);result[key]={image:c,x:0,y:0,w:c.width,h:c.height};
      }
    }
    return result;
  }
  function handOffset(pose){
    const p=pose.sprites.find(s=>s.path==="rig/snowball")||pose.world.release_point;
    return {x:(p.x-pose.world.root.x)*scale,y:p.y*scale};
  }
  async function load(images){
    const [boy,girl,atlas,regions]=await Promise.all([json('spine-09/09-side.json?v=rise1'),json('spine-02/02-side.json?v=rise1'),loadImage('spine-02/02-side.png'),json('spine-02/regions.json')]);
    const cut=cut09Rig(rigPixels(images['09-2']),{'5':rigPixels(images['09-5']),'7':rigPixels(images['09-7'])});
    const boyRegions={};for(const [path,part] of Object.entries(cut))boyRegions[path]={image:rigCanvas(part),x:0,y:0,w:part.w,h:part.h};
    for(const region of Object.values(regions))region.image=atlas;
    const alternate=(base,head,paths,factors)=>{
      const parts={...base,'rig/head':{image:head,x:0,y:0,w:head.width,h:head.height}};
      for(const path of paths){
        const src=base[path],canvas=document.createElement('canvas');canvas.width=src.w;canvas.height=src.h;
        const c=canvas.getContext('2d');c.drawImage(src.image,src.x,src.y,src.w,src.h,0,0,src.w,src.h);
        const pixels=c.getImageData(0,0,src.w,src.h);
        for(let i=0;i<pixels.data.length;i+=4)for(let ch=0;ch<3;ch++)pixels.data[i+ch]*=factors[ch];
        c.putImageData(pixels,0,0);parts[path]={...src,image:canvas,x:0,y:0};
      }
      return parts;
    };
    const roster=[['09',boy,boyRegions],['02',girl,regions]];
    for(const id of window.snowClubExtras||[]){
      const head=await loadImage('profile-'+id+'.png'),female=id==='14';
      const parts=female?alternate(regions,head,['rig/hair','rig/prone_head'],[.64,.52,.47]):
        alternate(boyRegions,head,['rig/prone_head'],[1.13,1.13,1.07]);
      roster.push([id,female?girl:boy,parts]);
    }
    for(const [id,sk,parts] of roster){
      const launch={};
      for(const clip of ['throw','throw_strong']){
        const event=sk.animations[clip].events.find(e=>e.name==='release');
        const pose=samplePose(sk,clip,event.time*30);
        launch[clip]={...handOffset(pose),time:event.time};
      }
      const air=Array.from({length:16},(_,f)=>Math.abs(samplePose(sk,'hit_back',f).world.root.x));
      rigs[id]={sk,textures:textures(sk,parts),launch,air};
    }
  }
  function pose(id,name,frame){return samplePose(rigs[id].sk,name,Math.min(frame,clips[name]))}
  // Map the airborne part of physical knockback onto the root motion in the imported clip.
  // After first contact the existing terrain simulation runs at real time.
  function slideClock(id,time){
    if(time>=.5)return time;
    const keys=rigs[id].air,f=time*30,i=Math.floor(f),p=f-i;
    return .5*(keys[i]+(keys[i+1]-keys[i])*p)/keys[15];
  }
  function paint(ctx,id,p){
    const art=rigs[id].textures;
    for(const s of p.sprites){
      const r=art[s.path+':'+s.tint];ctx.save();ctx.translate(s.x,-s.y);ctx.rotate(-s.angle);
      ctx.drawImage(r.image,r.x,r.y,r.w,r.h,-s.w/2,-s.h/2,s.w,s.h);ctx.restore();
    }
  }
  return {scale,clips,handOffset,load,loadImage,throwClip,pose,paint,slideClock,launch:id=>rigs[id].launch};
})();