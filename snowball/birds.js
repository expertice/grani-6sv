'use strict';
const SnowBirds = (() => {
  const tau=Math.PI*2;
  const types={
    sparrow:{damage:8,knockback:36,label:'Воробей',lane:'Нижний ярус',size:37,r:10,beat:5.7,glide:.16,wing:.63,feet:'#ad8566',map:'#e8a56a',body:[2,2,244,91],feather:[251,2,131,136],eye:[.87,.22]},
    crow:{damage:15,knockback:60,label:'Ворона',lane:'Средний ярус',size:52,r:14,beat:3.1,glide:.35,wing:.77,feet:'#494450',map:'#9da8bd',body:[2,144,244,85],feather:[251,144,148,136],eye:[.84,.19]},
    gull:{damage:23,knockback:88,label:'Чайка',lane:'Верхний ярус',size:64,r:16,beat:2.1,glide:.65,wing:.89,feet:'#dca278',map:'#fff2bb',body:[2,286,244,71],feather:[251,286,161,136],eye:[.85,.19]}
  };
  let atlas;
  async function load(url){
    const im=new Image();im.src=url;await im.decode();atlas=im;
  }
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  function patch(g,rect,x,y,w,h){g.drawImage(atlas,...rect,x,y,w,h)}
  function line(g,points,color,w){
    g.beginPath();g.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.strokeStyle=color;g.lineWidth=w;g.stroke();
  }
  function wing(g,type,size,stroke,far,bank){
    const w=type.wing*size,h=w*type.feather[3]/type.feather[2];
    g.save();g.translate((far?.09:.055)*size,(-.045+bank*(far?-.085:.085))*size);
    g.rotate((far?.14:-.04)+.09*(1-stroke));
    g.scale(far?.88:1,stroke);
    patch(g,type.feather,-w*.86,-h*.92,w,h);g.restore();
  }
  function foot(g,type,x,y,side,kick,web){
    g.save();g.translate(x,y);g.rotate(side*.27+kick);
    const pts=[0,0,side*.14,-.38,side*.50,-.76];
    line(g,pts,'#393544',.16);line(g,pts,type.feet,.085);
    g.translate(pts[4],pts[5]);
    const toes=[[-.30,-.20],[-.04,-.30],[.23,-.27]];
    if(web){g.beginPath();g.moveTo(0,.05);for(const [a,b] of toes)g.lineTo(a,b);g.closePath();g.fillStyle=type.feet;g.fill();g.strokeStyle='#59494a';g.lineWidth=.07;g.stroke()}
    else for(const [a,b] of toes)line(g,[0,0,a*.6,b*.85,a,b],'#49404a',.085);
    g.restore();
  }
  function lodged(g,f,type){
    const w=type.size,t=f.age,dir=f.facing;
    const recoil=Math.exp(-9*t)*Math.cos(22*t);
    const kick=p=>p>=0&&p<.30?Math.sin(p/.30*tau)*Math.sin(p/.30*Math.PI):0;
    const twitch=.74*kick(t-.22)+.46*kick(t-.62)+.22*kick((t-1.10)%1.65);
    const surface=f.r-2;
    g.save();g.translate(0,surface);g.scale(dir,1);
    // The beak and head go under the surface. The tail and both ankles stay above it.
    g.save();g.beginPath();g.rect(-w,-w,w*2,w+1);g.clip();
    g.translate(0,-w*.095);g.rotate(1.48+.045*Math.exp(-4*t)*Math.sin(t*21));
    g.scale(.78-.19*recoil,1.26+.26*recoil);
    patch(g,type.body,-w*.55,-w*type.body[3]/type.body[2]*.49,w,w*type.body[3]/type.body[2]);
    wing(g,type,w*.73,.27,false,.12);g.restore();
    g.save();g.scale(w*.38,w*.38);
    foot(g,type,-.16,-.42,-1,0,f.species==='gull');
    foot(g,type,.07,-.38,1,twitch,f.species==='gull');g.restore();
    // Little collar of displaced snow in front of the embedded head.
    g.beginPath();g.moveTo(-w*.26,1);g.quadraticCurveTo(-w*.20,-w*.09,-w*.13,-w*.05);
    g.quadraticCurveTo(-w*.05,-w*.14,w*.04,-w*.07);g.quadraticCurveTo(w*.14,-w*.10,w*.25,1);
    g.fillStyle='#f8fdff';g.fill();g.strokeStyle='#90b2c5';g.lineWidth=.95;g.stroke();g.restore();
  }
  function fearMark(g,x,y,amount,dir=1){
    if(amount<=0)return;g.save();g.translate(x,y);g.scale(dir,1);g.globalAlpha*=amount;
    for(const [dx,dy,k] of [[0,0,1],[5,4,.65]]){
      g.save();g.translate(dx,dy);g.rotate(.66);g.scale(k,k);
      g.beginPath();g.moveTo(0,3);g.quadraticCurveTo(-4,-2,-1,-5);g.quadraticCurveTo(3,-7,3,-3);g.closePath();
      g.fillStyle='#acf1ff';g.fill();g.strokeStyle='#365979';g.lineWidth=1;g.stroke();g.restore();
    }g.restore();
  }
  function anger(g,x,y,t){
    g.save();g.translate(x,y);const k=1+.13*Math.cos(t*9);g.scale(k,k);
    for(const [color,w] of [['#fff5dc',3.3],['#bc3d25',1.8]]){
      for(let j=0;j<4;j++){g.beginPath();g.moveTo(1,-5.7);g.quadraticCurveTo(.8,-1.7,4.7,-2.1);g.strokeStyle=color;g.lineWidth=w;g.stroke();g.rotate(Math.PI/2)}
    }g.restore();
  }
  function flightStroke(f,time){
    const type=types[f.species],phase=time*tau*type.beat+f.phase;
    const glide=smooth((Math.sin(time*1.9+f.phase)+type.glide-.30)/.86);
    const fear=clamp(f.fear/.16),cruise=.20+.58*Math.sin(phase);
    const stroke=cruise*(1-glide)+(.14+.055*Math.sin(phase*.45))*glide;
    return stroke+fear*(.56+.21*Math.sin(phase*1.7)-stroke);
  }
  function touches(f,p,time,bx,by){
    const type=types[f.species],w=type.size,h=w*type.body[3]/type.body[2],dir=Math.sign(p.vx)||f.facing;
    const x=(bx-p.x)*dir,y=by-p.y;
    if(((x+w*.05)/(w*.47+7))**2+(y/(h*.47+7))**2<=1)return true;
    const wingW=type.wing*w,wingH=wingW*type.feather[3]/type.feather[2];
    const ux=-wingW*.72,uy=-wingH*.78*flightStroke(f,time),dx=x-w*.05,dy=y+h*.12;
    const along=clamp((dx*ux+dy*uy)/(ux*ux+uy*uy));
    return Math.hypot(dx-along*ux,dy-along*uy)<=7+w*.09*(1-along);
  }
  function draw(g,f,time){
    if(!atlas)return;
    const type=types[f.species],w=type.size,h=w*type.body[3]/type.body[2];
    g.save();g.translate(f.x,f.y);g.lineCap='round';g.lineJoin='round';
    if(f.state==='landed'||(f.state==='revenge'&&f.age<.32)){
      const angry=f.state==='revenge';
      if(angry)g.translate(Math.sin(f.age*60)*1.1,0);
      lodged(g,f,type);
      if(angry)anger(g,f.facing*type.size*.29,-type.size*.37,time);
      g.restore();return;
    }
    const dive=f.state==='falling',angry=f.state==='revenge',fear=dive?0:clamp(f.fear/.16);
    const dir=f.facing||1,phase=time*tau*type.beat+f.phase;
    let flap=flightStroke(f,time);
    if(angry)flap=.32+.67*Math.sin(phase*1.23);
    const pitch=dive?1.52*smooth(f.age/.16):angry?1.48+((f.pitch||0)-1.48)*smooth((f.age-.32)/.26):f.state==='returning'?(f.pitch||0):.08*Math.cos(f.x*tau/f.wave+f.phase)-fear*.18;
    const roll=dive?f.roll:0,bank=Math.sin(roll),cos=Math.cos(roll);
    g.scale(dir,1);g.rotate(pitch);
    if(dive){
      // Rotate the wings around the long axis. The side-on body retains its thickness edge-on.
      flap=.45*cos;g.scale(1,.52+.48*Math.abs(cos));
    }else if(f.state==='flying'){g.scale(.76+.24*clamp(Math.abs(f.vx)/f.speed),1)}
    wing(g,type,w,dive?-flap:.58*flap-.12,true,bank);
    patch(g,type.body,-w*.55,-h*.49,w,h);
    wing(g,type,w,flap,false,bank);
    const x=(type.eye[0]-.55)*w,y=(type.eye[1]-.49)*h;
    if(fear>.08){
      g.save();g.globalAlpha*=fear;g.fillStyle='#fffef4';g.strokeStyle='#322e37';g.lineWidth=.8;
      g.beginPath();g.ellipse(x,y,w*.049,w*.055,-.1,0,tau);g.fill();g.stroke();
      g.fillStyle='#2e303c';g.beginPath();g.arc(x+(f.threatDir||1)*dir*w*.018,y,w*.024,0,tau);g.fill();g.restore();
    }
    if(angry)line(g,[x-w*.07,y-w*.061,x+w*.039,y-w*.008],'#542e30',Math.max(1.4,w*.037));
    g.restore();
    if(fear>.01||angry){
      g.save();g.translate(f.x,f.y);g.lineCap='round';
      if(angry)anger(g,dir*w*.39,-h*.68-4,time);
      else fearMark(g,dir*w*.36,-h*.61-3,fear,dir);
      g.restore();
    }
  }
  function drawOnSnow(g,f,time,heightAt){
    const nearGround=f.state==='landed'||f.state==='falling'||(f.state==='revenge'&&f.age<.63);
    if(!nearGround){draw(g,f,time);return}
    const reach=types[f.species].size;
    g.save();g.beginPath();g.moveTo(f.x-reach,f.y-2*reach);g.lineTo(f.x+reach,f.y-2*reach);
    for(let dx=reach;dx>=-reach;dx-=2)g.lineTo(f.x+dx,heightAt(f.x+dx)+1);
    g.closePath();g.clip();draw(g,f,time);g.restore();
  }
  return {types,load,drawOnSnow,fearMark,touches};
})();