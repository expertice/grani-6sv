'use strict';
(()=>{
  const get=id=>document.getElementById(id);
  const {names,trace,gauge,rounded,line,dot,clamp}=AimStyles;
  const canvas=get('sample'),c=canvas.getContext('2d'),power=get('power'),angle=get('angle');
  const mask=Arena.generate(()=>.42,3);
  const player={x:170,y:Arena.ground(mask,170)},bot={x:790,y:Arena.ground(mask,790)};
  const ground=[];for(let x=0;x<=Arena.width;x+=8)ground.push({x,y:Arena.ground(mask,x)});
  let index=0,images={},width=1,height=1,hero,opponent,drag=null,flight=null,frame=0;
  let previous=null,current=null,point=null;
  const nodes=[];
  const fromHash=()=>{const n=Number(location.hash.slice(1));return Number.isInteger(n)&&n>=1&&n<=5?n-1:0};
  function pathFor(degrees,strength){
    if(!strength)return {full:[],guide:[]};
    const dir=Arena.throwDirection(player,bot,degrees),hand={x:player.x+dir*11,y:player.y-81},eye={x:player.x+dir*5,y:player.y-90};
    const b=Arena.shot(player,bot,degrees,strength,hand),full=[hand],guide=[eye];
    let distance=0;
    for(let i=1;i<=360;i++){
      const end=Arena.advance(mask,b,bot,1/60),p={x:b.x,y:b.y},last=full.at(-1);
      full.push(p);distance+=Math.hypot(p.x-last.x,p.y-last.y);
      if(i<=50&&Math.abs(p.x-hand.x)<360){
        const t=clamp(distance/100,0,1),bias=1-t*t*(3-2*t);
        guide.push({x:p.x+(eye.x-hand.x)*bias,y:p.y+(eye.y-hand.y)*bias});
      }
      if(end)break;
    }
    return {full,guide};
  }
  function fitCanvas(el){
    const box=el.getBoundingClientRect(),ratio=Math.min(window.devicePixelRatio||1,2.5);
    const w=Math.max(1,box.width),h=Math.max(1,box.height);
    el.width=Math.round(w*ratio);el.height=Math.round(h*ratio);
    el.getContext('2d').setTransform(el.width/w,0,0,el.height/h,0,0);return {w,h};
  }
  function message(){
    get('powerValue').value=power.value+'%';get('angleValue').value=angle.value+'°';
    get('launch').disabled=Number(power.value)===0||Boolean(flight);
  }
  function aim(){current=pathFor(Number(angle.value),Number(power.value));message();redraw()}
  function choose(i,updateUrl=true){
    index=(i+names.length)%names.length;
    get('sampleName').textContent=names[index][0];get('sampleNo').textContent='0'+(index+1)+' / 05';
    nodes.forEach((b,j)=>b.setAttribute('aria-pressed',String(index===j)));
    if(updateUrl)history.replaceState(null,'','#'+(index+1));
    redraw();
  }
  function mini(x,y,w,h){
    const ceil=Math.min(60,...current.guide.map(p=>p.y),...previous.map(p=>p.y))-18;
    const project=p=>({x:x+9+p.x*(w-18)/Arena.width,y:y+11+(p.y-ceil)*(h-16)/(Arena.height-ceil)});
    c.save();rounded(c,x,y,w,h,7,'rgba(22,46,48,.84)','#d4c197');
    c.save();c.beginPath();c.roundRect(x+1,y+1,w-2,h-2,6);c.clip();
    c.font='600 8px system-ui';c.fillStyle='#efe6c9';c.textAlign='center';
    for(let k=0;k<=6;k++){
      const px=x+9+(w-18)*k/6;line(c,[{x:px,y:y+11},{x:px,y:y+h}],'#b4d2cc3d',.7);c.fillText(String(k),px,y+9);
    }
    for(let k=1;k<=3;k++){const py=y+10+(h-15)*k/4;line(c,[{x:x+1,y:py},{x:x+w-1,y:py}],'#b4d2cc3d',.7)}
    const terrain=ground.map(project);c.beginPath();c.moveTo(terrain[0].x,y+h);for(const p of terrain)c.lineTo(p.x,p.y);c.lineTo(terrain.at(-1).x,y+h);c.fillStyle='#b9daec75';c.fill();
    c.save();c.setLineDash([3,5]);line(c,previous.map(project),'#ecc26d',1.45);c.restore();
    for(const [actor,color,dir] of [[player,'#b3f09d',1],[bot,'#f3afd2',-1]]){
      const p=project(actor);line(c,[p,{x:p.x,y:p.y-11}],color,1.3);c.beginPath();c.moveTo(p.x,p.y-12);c.lineTo(p.x+dir*5,p.y-10);c.lineTo(p.x,p.y-8);c.fillStyle=color;c.fill();dot(c,p.x,p.y,2.3,color);
    }
    trace(c,index,current.guide.map(project));c.restore();c.restore();
  }
  function figure(actor,im,dir){
    if(!im)return;
    const rect=actor;c.save();c.translate(rect.x,rect.y);c.scale(dir,1);
    c.drawImage(im,-rect.w/2,-rect.h,rect.w,rect.h);c.restore();
  }
  function cover(im){
    const factor=Math.max(width/im.width,height/im.height),w=im.width*factor,h=im.height*factor;
    c.drawImage(im,(width-w)*.5,(height-h)*.56,w,h);
  }
  function transform(){
    const meters=(opponent.x-hero.x)/(bot.x-player.x);
    return p=>({x:hero.x+(p.x-player.x)*meters,y:hero.y+(p.y-player.y)*hero.h/106});
  }
  function examplePoint(){
    const r=Number(angle.value)*Math.PI/180,dist=46+Number(power.value)*.48;
    return {x:hero.x+Math.cos(r)*dist,y:hero.y-hero.h*.35-Math.sin(r)*dist*.43};
  }
  function paint(time){
    c.clearRect(0,0,width,height);
    if(images.bg)cover(images.bg);else{c.fillStyle='#bdd7de';c.fillRect(0,0,width,height)}
    c.fillStyle='#ebf5faae';c.beginPath();c.moveTo(0,hero.y+3);c.quadraticCurveTo(width*.45,hero.y-10,width,opponent.y+5);c.lineTo(width,height);c.lineTo(0,height);c.fill();
    for(const a of [hero,opponent]){c.beginPath();c.ellipse(a.x,a.y,a.w*.44,2.6,0,0,Math.PI*2);c.fillStyle='#4b62694f';c.fill()}
    const facing=Math.abs(Number(angle.value))>90?-1:1;
    figure(hero,images.boy,facing);figure(opponent,images.girl,-1);
    const mw=clamp(width*.58,170,275),mh=clamp(height*.25,62,86);
    mini((width-mw)/2,9,mw,mh);
    if(flight){
      const elapsed=(time-flight.start)*.060;
      if(elapsed>=flight.points.length-1){previous=flight.points;flight=null;message();redraw();return}
      const i=Math.floor(elapsed),p=flight.points[i],q=flight.points[i+1],f=elapsed-i;
      const pos=transform()({x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f});dot(c,pos.x,pos.y,5.1,'#546b79');dot(c,pos.x,pos.y-1,4.1,'#f4fcff');
      redraw();
    }else{
      const p=point||examplePoint(),gx=clamp(p.x,45,width-45),gy=clamp(p.y-40,34,height-31);
      c.save();c.strokeStyle='#fcf1d8';c.lineWidth=1.6;c.fillStyle='#2948424d';c.beginPath();c.arc(p.x,p.y,7.5,0,Math.PI*2);c.fill();c.stroke();c.restore();
      gauge(c,index,gx,gy,Number(power.value));
    }
  }
  function redraw(){
    if(frame||!current||!previous||!hero)return;
    frame=requestAnimationFrame(t=>{frame=0;paint(t)});
  }
  function resize(){
    const z=fitCanvas(canvas);width=z.w;height=z.h;
    const h=clamp(height*.52,100,186);
    hero={x:width*.25,y:height*.88,w:h*(images.boy?images.boy.width/images.boy.height:.35),h};
    opponent={x:width*.84,y:height*.88,w:h*(images.girl?images.girl.width/images.girl.height:.37),h};
    thumbnails();redraw();
  }
  function launch(){
    if(flight||!Number(power.value))return;
    flight={points:current.full,start:performance.now()};point=null;message();redraw();
  }
  function thumbnails(){
    nodes.forEach((button,id)=>{
      const cv=button.querySelector('canvas'),s=fitCanvas(cv),g=cv.getContext('2d');
      const scale=Math.min(s.w/118,s.h/55);g.save();g.translate((s.w-118*scale)/2,(s.h-55*scale)/2);g.scale(scale,scale);
      for(let x=0;x<65;x+=13)line(g,[{x,y:8},{x,y:45}],'#3e5b4b',.65);
      for(let y=10;y<=45;y+=12)line(g,[{x:0,y},{x:65,y}],'#3e5b4b',.65);
      const points=Array.from({length:35},(_,i)=>({x:4+1.67*i,y:38-.95*i+.017*i*i}));
      trace(g,id,points);gauge(g,id,89,29,64,.67);g.restore();
    });
  }
  function pos(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
  let heroAlpha;
  function onHero(p){
    const u=(p.x-hero.x)/hero.w,v=(p.y-hero.y+hero.h)/hero.h;
    const fx=Math.abs(Number(angle.value))>90?.5-u:.5+u;
    if(fx<0||fx>=1||v<0||v>=1)return false;
    if(!heroAlpha)return true;
    return heroAlpha.data[4*(Math.floor(v*heroAlpha.height)*heroAlpha.width+Math.floor(fx*heroAlpha.width))+3]>30;
  }
  function move(p){
    point=p;const dx=p.x-drag.x,dy=drag.y-p.y,len=Math.hypot(dx,dy);
    if(len<5||onHero(p))power.value=0;
    else{
      angle.value=Math.round(Math.atan2(dy,dx)*180/Math.PI);
      power.value=onHero(p)?0:Math.round(clamp(len/Math.min(140,width*.29)*100,1,100));
    }
    aim();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||flight||drag)return;
    const p=pos(e);
    if(Math.abs(p.x-hero.x)>Math.max(28,hero.w*.65)||p.y<hero.y-hero.h-5||p.y>hero.y+6)return;
    drag={...p,id:e.pointerId,oldPower:power.value,oldAngle:angle.value};canvas.setPointerCapture(e.pointerId);move(p);
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id===e.pointerId)move(pos(e));
    else if(!drag&&!flight&&e.pointerType==='mouse'&&onHero(pos(e))&&Number(power.value)){power.value=0;point=null;aim()}
  });
  canvas.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;move(pos(e));drag=null;point=null;launch();redraw();
  });
  function cancel(e){if(drag?.id!==e.pointerId)return;power.value=drag.oldPower;angle.value=drag.oldAngle;drag=null;point=null;aim()}
  canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('lostpointercapture',cancel);
  for(const slider of [power,angle])slider.oninput=()=>{flight=null;point=null;aim()};
  get('launch').onclick=launch;get('prev').onclick=()=>choose(index-1);get('next').onclick=()=>choose(index+1);
  names.forEach(([name,desc],i)=>{
    const b=document.createElement('button');b.type='button';b.className='choice';b.setAttribute('aria-label',(i+1)+'. '+name+'. '+desc);
    const cv=document.createElement('canvas'),body=document.createElement('span'),strong=document.createElement('strong'),small=document.createElement('small');
    cv.setAttribute('aria-hidden','true');strong.textContent=(i+1)+'. '+name;small.textContent=desc;body.append(strong,small);b.append(cv,body);
    b.onclick=()=>choose(i);nodes.push(b);get('options').append(b);
  });
  window.addEventListener('hashchange',()=>choose(fromHash(),false));
  previous=pathFor(56,44).full;choose(fromHash(),false);aim();resize();
  const observer=new ResizeObserver(resize);observer.observe(canvas);observer.observe(get('options'));
  async function loadScene(){
    const response=await fetch('../index.html');if(!response.ok)throw Error('court art');
    const page=new DOMParser().parseFromString(await response.text(),'text/html');
    const source=JSON.parse(page.getElementById('assets').textContent).images;
    const entries=await Promise.all([['bg','location-1'],['boy','09-1'],['girl','02-1']].map(async([key,id])=>{
      const im=new Image();im.src=source[id];await im.decode();return [key,im];
    }));
    images=Object.fromEntries(entries);
    const maskCanvas=document.createElement('canvas');maskCanvas.width=images.boy.width;maskCanvas.height=images.boy.height;
    const g=maskCanvas.getContext('2d');g.drawImage(images.boy,0,0);heroAlpha=g.getImageData(0,0,maskCanvas.width,maskCanvas.height);
    resize();
  }
  loadScene().catch(()=>{document.querySelector('.hint').textContent='Не удалось загрузить рисунки двора. Силу и угол можно сравнить ползунками.'});
})();