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
    function region(image){return {image,x:0,y:0,w:image.width,h:image.height}}
    function chestnutHair(src){
      const canvas=document.createElement('canvas');canvas.width=src.w;canvas.height=src.h;
      const c=canvas.getContext('2d');c.drawImage(src.image,src.x,src.y,src.w,src.h,0,0,src.w,src.h);
      const pixels=c.getImageData(0,0,src.w,src.h);
      for(let i=0;i<pixels.data.length;i+=4){
        pixels.data[i]*=.98;pixels.data[i+1]*=.90;pixels.data[i+2]*=.83;
      }
      c.putImageData(pixels,0,0);return region(canvas);
    }
    const roster=[['09',boy,boyRegions],['02',girl,regions]];
    const extras=await Promise.all((window.snowClubExtras||[]).map(async id=>{
      const [head,prone]=await Promise.all([loadImage('profile-'+id+'.png?v=illustrated'),loadImage('art/prone-'+id+'.png')]);
      const female=id==='14',parts={...(female?regions:boyRegions),'rig/head':region(head),'rig/prone_head':region(prone)};
      if(female)parts['rig/hair']=chestnutHair(regions['rig/hair']);
      return [id,female?girl:boy,parts];
    }));
    roster.push(...extras);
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
  // Iris coordinates in each upright head attachment, before the rig rotates or mirrors it.
  const eyes={'09':[.78,.53],'02':[.80,.47],'29':[.81,.48],'14':[.81,.45]};
  function eyeOffset(id,pose){
    const head=pose.sprites.find(s=>s.path==='rig/head'),[u,v]=eyes[id];
    const x=(u-.5)*head.w,y=(.5-v)*head.h,c=Math.cos(head.angle),s=Math.sin(head.angle);
    return {x:(head.x+x*c-y*s-pose.world.root.x)*scale,y:(head.y+x*s+y*c)*scale};
  }
  const opacity=new WeakMap();
  function pixelsFor(r){
    if(opacity.has(r))return opacity.get(r);
    const canvas=document.createElement('canvas');canvas.width=r.w;canvas.height=r.h;
    const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(r.image,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
    const rgba=c.getImageData(0,0,r.w,r.h).data,alpha=new Uint8Array(r.w*r.h);
    for(let i=0;i<alpha.length;i++)alpha[i]=rgba[4*i+3];
    opacity.set(r,alpha);return alpha;
  }
  function containsPoint(id,pose,x,y){
    const art=rigs[id].textures;
    for(const sprite of pose.sprites){
      const r=art[sprite.path+':'+sprite.tint];if(!r)continue;
      const dx=x+pose.world.root.x-sprite.x,dy=y-sprite.y,c=Math.cos(sprite.angle),s=Math.sin(sprite.angle);
      const u=(dx*c+dy*s)/sprite.w+.5,v=.5-(dy*c-dx*s)/sprite.h;
      if(u<0||u>=1||v<0||v>=1)continue;
      if(pixelsFor(r)[Math.floor(v*r.h)*r.w+Math.floor(u*r.w)]>=32)return true;
    }
    return false;
  }
  function paint(ctx,id,p){
    const art=rigs[id].textures;
    for(const s of p.sprites){
      const r=art[s.path+':'+s.tint];ctx.save();ctx.translate(s.x,-s.y);ctx.rotate(-s.angle);
      ctx.drawImage(r.image,r.x,r.y,r.w,r.h,-s.w/2,-s.h/2,s.w,s.h);ctx.restore();
    }
  }
  return {scale,clips,handOffset,eyeOffset,containsPoint,load,loadImage,throwClip,pose,paint,slideClock,launch:id=>rigs[id].launch};
})();