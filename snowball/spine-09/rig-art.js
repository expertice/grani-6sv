function pixels(w,h){return {w,h,data:new Uint8Array(w*h*4)};}
function sample(im,x,y){
 const l=Math.floor(x),t=Math.floor(y),fx=x-l,fy=y-t;
 let r=0,g=0,b=0,a=0;
 for(let j=0;j<2;j++)for(let i=0;i<2;i++){
  const sx=l+i,sy=t+j;if(sx<0||sy<0||sx>=im.w||sy>=im.h)continue;
  const k=4*(sx+sy*im.w),weight=(i?fx:1-fx)*(j?fy:1-fy)*im.data[k+3]/255;
  a+=weight;r+=weight*im.data[k];g+=weight*im.data[k+1];b+=weight*im.data[k+2];
 }
 return a?[r/a,g/a,b/a,a*255]:[0,0,0,0];
}
function inside(x,y,poly){let v=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)v=!v;}return v;}
function extract(src,def){
 const [x0,y0,x1,y1]=def.bounds,im=pixels(x1-x0,y1-y0);
 for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
 const sx=x+x0,sy=y+y0,k=(x+y*im.w)*4,offset=(sx+sy*src.w)*4;let c=[0,0,0,0];
 for(const [cx,cy,rx,ry,tx,ty] of def.caps||[]){
  const d=((sx-cx)/rx)**2+((sy-cy)/ry)**2;
  if(d<1){const tint=(d>.85?.86:1);const v=sample(src,tx+(sx-cx)*.37,ty+(sy-cy)*.36);c=[v[0]*tint,v[1]*tint,v[2]*tint,255*Math.min(1,(1-d)*8)];}
 }
 let coverage=0;for(const dx of [.25,.75])for(const dy of [.25,.75])if(inside(sx+dx,sy+dy,def.poly))coverage+=.25;
 if(coverage&&sx>=0&&sy>=0&&sx<src.w&&sy<src.h){const a=coverage*src.data[offset+3]/255,b=c[3]/255*(1-a),alpha=a+b;if(alpha)c=[...Array.from({length:3},(_,i)=>(a*src.data[offset+i]+b*c[i])/alpha),alpha*255];}
 for(let i=0;i<3;i++)im.data[k+i]=Math.round(c[i]*(def.tint||1));im.data[k+3]=Math.round(c[3]);
 }return im;
}
function rigParts(){
 return {
 head:{bounds:[51,-2,114,70],p:[78,63],poly:[[49,-3],[116,-3],[115,57],[99,63],[91,60],[87,62],[86,65],[81,65],[76,63],[72,59],[72,57],[64,54],[53,44]],caps:[[80,61,6,6,83,56]]},
 torso:{bounds:[44,55,106,154],p:[76,142],poly:[[72,56],[81,63],[91,64],[97,67],[101,78],[103,98],[99,108],[97,117],[98,125],[103,143],[99,146],[92,146],[88,141],[85,146],[80,151],[67,153],[45,143],[45,137],[53,118],[58,101],[57,89],[57,76],[63,66]],caps:[[65,81,8,11,69,87]]},
 upper_arm:{bounds:[40,65,78,111],p:[65,78],q:[45,103],poly:[[53,74],[64,66],[70,70],[74,78],[72,88],[66,97],[51,110],[41,105],[41,96]],caps:[[65,78,9,10,61,83],[45,101,6.6,7.6,48,100]]},
 lower_arm:{bounds:[16,94,56,136],p:[45,103],q:[22,129],poly:[[41,94],[54,99],[54,104],[42,119],[32,131],[29,134],[22,132],[16,127],[18,120]],caps:[[45,102,7,7.5,43,105],[23,127,5.5,5.7,27,121]]},
 ball_hand:{bounds:[0,124,32,158],p:[22,129],poly:[[-1,125],[20,124],[29,130],[29,150],[20,157],[-1,157]],caps:[[21,129,5.4,4.7,20,133]]},
 far_forearm:{bounds:[94,103,130,138],p:[101,109],q:[123,126],poly:[[99,104],[105,104],[112,110],[127,119],[127,127],[121,136],[115,135],[95,123],[96,116]],caps:[[101,110,7,8,105,117],[122,126,5,5,119,124]]},
 open_hand:{bounds:[121,119,155,145],p:[124,127],poly:[[129,120],[153,120],[155,143],[133,144],[121,134],[122,130],[126,125]],caps:[[125,128,4.8,5.5,132,129]]},
 near_thigh:{bounds:[35,131,84,194],p:[65,143],q:[46,184],poly:[[52,138],[69,140],[79,143],[80,149],[72,165],[61,187],[54,193],[39,193],[36,182],[40,170],[45,152]],caps:[[65,144,14,12,62,151],[47,182,11,10,46,184]]},
 near_shin:{bounds:[12,171,61,245],p:[46,184],q:[26,238],poly:[[39,177],[49,173],[59,176],[60,186],[55,200],[46,218],[39,241],[37,243],[14,242],[13,235],[20,213],[27,196]],caps:[[47,184,10.5,11,45,187]]},
 near_shoe:{bounds:[8,234,50,266],p:[26,239],poly:[[13,239],[22,239],[35,241],[40,250],[49,253],[49,266],[8,266],[8,247]],caps:[[25,241,9,5,26,247]]},
 far_thigh:{bounds:[72,133,114,195],p:[87,144],q:[99,184],poly:[[79,139],[96,135],[101,145],[111,166],[114,186],[109,192],[87,193],[84,183],[75,169],[74,159]],caps:[[88,145,12,11,88,152],[98,182,11,10,97,186]]},
 far_shin:{bounds:[84,171,115,244],p:[99,184],q:[99,238],poly:[[85,178],[95,173],[110,174],[113,182],[113,198],[114,238],[111,241],[88,242],[86,238],[85,213],[86,192]],caps:[[99,183,11.2,11,97,190]]},
 far_shoe:{bounds:[85,235,137,261],p:[99,238],poly:[[90,237],[106,237],[113,240],[119,246],[131,248],[136,252],[136,260],[86,260],[85,250]],caps:[[100,240,9,5.8,101,246]]}
 };
}
function splitHeldBall(hand){
 const ball=pixels(22,23);
 for(let y=0;y<ball.h;y++)for(let x=0;x<ball.w;x++){
 const sx=2+x,sy=132+y,i=((sy-124)*hand.w+sx)*4,b=(y*ball.w+x)*4;
 const r=Math.hypot((sx-12.4)/9.3,(sy-144.5)/9.8);
 if(r>1.17||!hand.data[i+3])continue;
 const warm=hand.data[i]-hand.data[i+2];
 const m=Math.min(1,Math.max(0,(48-warm)/22))*Math.min(1,Math.max(0,(1.17-r)*10));
 for(let k=0;k<3;k++)ball.data[b+k]=hand.data[i+k];
 ball.data[b+3]=Math.round(hand.data[i+3]*m);hand.data[i+3]=Math.round(hand.data[i+3]*(1-m));
 }return ball;
}
function newShapes(){return {
 'rig/prone_head':{'source':'7',bounds:[201,32,260,86],poly:[[205,42],[215,32],[240,32],[254,46],[257,67],[260,74],[258,82],[219,85],[206,79],[205,74],[205,65],[201,62],[202,51]]},
 'rig/release_hand':{'source':'5',bounds:[188,46,228,76],poly:[[191,56],[199,53],[228,45],[230,72],[213,75],[194,72],[189,69]]}
};}
function cutCoat(src){
 const sections={waist:[57,99],mid_back:[30,74],chest:[0,48]};const out={};
 for(const [name,[start,end]] of Object.entries(sections)){const bytes=new Uint8ClampedArray(src.w*(end-start)*4);
 for(let y=start;y<end;y++)for(let x=0;x<src.w;x++){const q=(y*src.w+x)*4,d=((y-start)*src.w+x)*4;bytes.set(src.data.subarray(q,q+4),d);
 const edge=Math.min(1,Math.abs((x-src.w*.52)/(src.w*.49))**2);
 let alpha=1;if(start>0)alpha=Math.min(alpha,(y-start+1-edge*7)/3);if(end<src.h)alpha=Math.min(alpha,(end-y-edge*7)/3);bytes[d+3]=Math.round(bytes[d+3]*Math.max(0,alpha));
 }out['rig/coat_'+name]={w:src.w,h:end-start,data:bytes};}
 return out;
}
function cut09Rig(uniform, extraSources){
 const parts={};
 for(const [key,def] of Object.entries(newShapes()))parts[key]=extract(extraSources[def.source],def);
 for(const [name,def] of Object.entries(rigParts())){
  const part=extract(uniform,def);
  if(name==='ball_hand'){parts['rig/snowball']=splitHeldBall(part);parts['rig/holding_hand']=part;}
  else parts['rig/'+name]=part;
  if(name==='torso')Object.assign(parts,cutCoat(part));
 }
 return parts;
}
function rigPixels(image){
 const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;
 const g=c.getContext('2d');g.drawImage(image,0,0);
 return {w:c.width,h:c.height,data:g.getImageData(0,0,c.width,c.height).data};
}
function rigCanvas(part){
 const c=document.createElement('canvas');c.width=part.w;c.height=part.h;
 const g=c.getContext('2d'),im=g.createImageData(c.width,c.height);im.data.set(part.data);g.putImageData(im,0,0);return c;
}
