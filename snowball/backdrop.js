'use strict';
const SnowBackdrop=(()=>{
  // Art coordinates match the 720 × 405 composition. The plates retain the image resolution.
  const W=720,H=405,cache=new Map();
  const schoolRoof=[[0,138],[124,138],[124,113],[173,112],[184,119],[184,135],[342,135],[342,122],[353,122],[353,135],[379,135],[379,120],[415,120],[415,92],[494,92],[549,76],[599,91],[676,91],[678,115],[714,115],[714,188],[720,188]];
  const courtRoof=[[0,80],[10,80],[10,76],[48,71],[70,72],[70,82],[87,82],[87,77],[102,78],[102,87],[112,87],[112,67],[141,67],[141,61],[165,61],[165,54],[187,54],[187,59],[202,59],[202,64],[245,64],[245,58],[250,58],[250,54],[261,54],[261,60],[267,60],[267,55],[291,55],[292,65],[368,65],[368,59],[392,59],[392,65],[424,65],[424,59],[451,57],[451,65],[494,66],[494,62],[507,62],[507,67],[559,67],[559,60],[568,60],[568,57],[594,58],[598,66],[652,66],[652,118],[665,118],[665,112],[684,112],[684,117],[696,117],[696,108],[709,108],[709,113],[720,113]];
  function roofHeight(points,x){
    let h=points[0][1];
    for(let i=1;i<points.length;i++){
      const [x0,y0]=points[i-1],[x1,y1]=points[i];
      if(x<x1)return y0+(y1-y0)*(x-x0)/(x1-x0);
      h=y1;
    }
    return h;
  }
  function plate(src){
    const c=document.createElement('canvas');c.width=src.naturalWidth;c.height=src.naturalHeight;
    const g=c.getContext('2d');g.scale(c.width/W,c.height/H);return g;
  }
  function path(g,points){
    g.beginPath();for(const [i,p] of points.entries()){if(i)g.lineTo(...p);else g.moveTo(...p)}g.closePath();
  }
  function full(g,src){g.drawImage(src,0,0,W,H)}
  function part(g,src,x,y,w,h,dx,dy,dw=w,dh=h){
    const k=src.naturalWidth/W,l=src.naturalHeight/H;
    g.drawImage(src,x*k,y*l,w*k,h*l,dx,dy,dw,dh);
  }
  function outdoors(src,school){
    const sky=plate(src),building=plate(src),front=plate(src);
    const roof=school?schoolRoof:courtRoof;
    // Extend hidden sky/city down past the roof, so a change of viewing height reveals a clean plate.
    for(let x=0;x<W;x++){
      const sx=school&&x<226?451-x:x;
      const cap=Math.max(2,roofHeight(roof,sx)-2);
      part(sky,src,sx,0,1.08,cap,x,0,1.08,cap);
      sky.save();sky.translate(0,cap*2);sky.scale(1,-1);
      part(sky,src,sx,Math.max(0,cap-39),1.08,Math.min(39,cap),x,cap-145,1.08,145);
      sky.restore();
      part(sky,src,sx,Math.max(0,cap-39),1.08,1,x,cap+144,1.08,H-cap-143);
    }
    building.save();path(building,[...roof,[W,H],[0,H]]);building.clip();full(building,src);building.restore();
    // Recover the snow-laden branch over the school roof against the new city plate.
    if(school){
      const twig=plate(src);full(twig,src);
      const width=twig.canvas.width,height=Math.ceil(146*twig.canvas.height/H);
      const im=twig.getImageData(0,0,width,height),p=im.data,marks=new Uint8Array(width*height);
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const X=x*W/width,Y=y*H/twig.canvas.height,i=y*width+x,k=i*4;
        if(X>230||X>230-1.42*Y+13*Math.sin(Y/14)||Y>roofHeight(roof,X)+2)continue;
        const r=p[k],g=p[k+1],b=p[k+2];
        if((r<136&&g<116&&b<119&&g<b+14)||(r>g*1.52&&r>b*1.35))marks[i]=1;
      }
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const i=y*width+x,k=i*4;
        const snowy=p[k]>161&&p[k+1]>147&&Math.abs(p[k]-p[k+2])<36;
        p[k+3]=marks[i]?255:snowy&&[i-2,i+2,i-width*2,i+width*2].some(j=>marks[j])?215:0;
      }
      twig.putImageData(im,0,0);
      building.drawImage(twig.canvas,0,0,width,height,0,0,W,height*H/twig.canvas.height);
    }
    const floor=school?324:244;
    // Remove the near props from the facades before putting them on the foreground plate.
    if(school)part(building,src,91,299,74,25,9,299);
    else{
      part(building,src,49,221,31,23,21,221);
      part(building,src,401,195,30,49,413,195);
    }
    building.save();building.translate(0,floor*2);building.scale(1,-1);
    const k=building.canvas.height/H;
    building.drawImage(building.canvas,0,(floor-43)*k,building.canvas.width,43*k,0,floor-105,W,105);
    building.restore();
    front.save();
    front.beginPath();front.rect(0,floor,W,H-floor);
    if(school){
      front.moveTo(14,329);front.lineTo(15,316);front.lineTo(18,306);front.lineTo(72,305);front.lineTo(78,313);front.lineTo(81,329);front.closePath();
    }else{
      front.rect(20,239,5,7);front.rect(21,225,28,16);
      front.rect(426,203,3.8,43);front.ellipse(428,205,16,6,0,0,Math.PI*2);
    }
    front.clip();full(front,src);front.restore();
    return [sky.canvas,building.canvas,front.canvas];
  }
  const windows=[[71,109,114,153],[182,222,228,267],[310,350,356,395],[432,473,480,518],[555,596,602,642]];
  function hallway(src){
    const city=plate(src),flakes=plate(src),room=plate(src);
    // Lay out the exterior from the unobstructed panes, skipping the painted frames and crossbars.
    const clear=[[71,109],[114,153],[310,350],[356,395]];
    city.fillStyle='#bad6f2';city.fillRect(0,0,W,H);
    for(let n=0,x=-28;x<W;n++,x+=49){
      const mirrored=n%8>=4,[a,b]=clear[mirrored?7-n%8:n%8];
      city.save();city.translate(x+(mirrored?49:0),0);city.scale(mirrored?-1:1,1);
      part(city,src,a,35,b-a,1,0,0,50,21);
      part(city,src,a,36,b-a,22,0,20,50,38);
      part(city,src,a,66,b-a,84,0,58,50,102);
      part(city,src,a,149,b-a,2,0,160,50,H-160);
      city.restore();
    }
    full(room,src);
    room.save();room.globalCompositeOperation='destination-out';room.fillStyle='#000';
    for(const [a,b,c,d] of windows)for(const [left,right] of [[a,b],[c,d]]){
      room.fillRect(left,35,right-left,23);room.fillRect(left,66,right-left,85);
    }
    room.restore();
    // The handrail and posts sit in front of the glazing, including where they cross a pane.
    room.save();room.beginPath();
    function rail(x1,y1,x2,y2,half){
      room.moveTo(x1,y1-half);room.lineTo(x2,y2-half);room.lineTo(x2,y2+half);room.lineTo(x1,y1+half);room.closePath();
    }
    for(const [a,b,r] of [[236,105,2.4],[251,120,1.55],[266,136,1.55]]){rail(178,a,536,b,r);rail(536,b,676,b,r)}
    for(const [x,y,bottom] of [[439,140,200],[536,105,163],[606,105,153],[674,105,155]])room.rect(x-1.6,y,3.2,bottom-y);
    room.clip();full(room,src);room.restore();
    // A separate snow plane is visible only through the open areas of the window mask.
    let seed=226;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
    for(let i=0;i<270;i++){
      const x=random()*W,y=random()*203,r=.35+random()*1.05;
      flakes.fillStyle=i%4?'rgba(246,252,255,.62)':'#fff';flakes.beginPath();flakes.arc(x,y,r,0,Math.PI*2);flakes.fill();
    }
    // Preserve the glass decorations from the original upper panes.
    for(const [x,y,r] of [[202,94,22],[478,93,26],[578,88,21]]){
      const k=room.canvas.width/W,l=room.canvas.height/H;
      const ox=Math.floor((x-r)*k),oy=Math.floor((y-r)*l),w=Math.ceil(r*2*k),h=Math.ceil(r*2*l);
      const fg=room.getImageData(ox,oy,w,h),orig=plate(src);
      part(orig,src,x-r,y-r,2*r,2*r,x-r,y-r);
      const raw=orig.getImageData(ox,oy,w,h).data;
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const q=(j*w+i)*4,brightness=Math.min(raw[q],raw[q+1],raw[q+2]);
        if(brightness<205||Math.hypot((i+.5)/k-r,(j+.5)/l-r)>r)continue;
        const alpha=Math.min(255,(brightness-205)*7);
        if(alpha>fg.data[q+3]){fg.data[q]=249;fg.data[q+1]=250;fg.data[q+2]=255;fg.data[q+3]=alpha}
      }
      room.putImageData(fg,ox,oy);
    }
    return [city.canvas,flakes.canvas,room.canvas];
  }
  function draw(ctx,src,id,camera,wide,matte){
    if(!cache.has(id))cache.set(id,id==='3'?hallway(src):outdoors(src,id==='1'));
    const layers=cache.get(id),worldW=Arena.width,worldH=Arena.height;
    const left=camera.x-camera.width/(2*camera.zoom),right=2*camera.x-left;
    const top=camera.y-camera.height/(2*camera.zoom);
    ctx.save();
    if(matte){ctx.beginPath();ctx.rect(0,0,worldW,worldH);ctx.clip()}
    const dx=camera.x-worldW/2,dy=camera.y-worldH/2;
    const horizontal=id==='3'?[.22,.43,.70]:[.25,.57,.84];
    for(let i=0;i<3;i++){
      const depth=horizontal[i],scale=Math.max(.85,Math.min(1.05,(wide/camera.zoom)**((1-depth)*.12)));
      const width=worldW*scale,height=worldH*scale;
      const x=worldW/2+dx*(1-depth)-width/2;
      const y=worldH/2+dy*(1-[.63,.79,.93][i])-height/2;
      // Mirror only edge tiles that actually enter the viewport at the gesture margins.
      const first=Math.floor((left-x)/width),last=Math.floor((right-x)/width);
      for(let tile=first;tile<=last;tile++){
        ctx.save();ctx.translate(x+(tile+(Math.abs(tile)%2))*width,y);
        if(tile%2)ctx.scale(-1,1);
        ctx.drawImage(layers[i],0,0,width,height);
        if(i===0&&top<y)ctx.drawImage(layers[i],0,0,layers[i].width,1,0,top-y,width,y-top+.5);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  return {draw};
})();
