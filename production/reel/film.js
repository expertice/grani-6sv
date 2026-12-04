'use strict';
const Reel = (() => {
  const canvas=document.getElementById('cut'), g=canvas.getContext('2d',{alpha:false});
  const W=540,H=960, duration=35.2, images={},screens={},ids=['09','02','29','14'];
  const covers=[{"url":"../stories/covers/17150188456625-wide.jpg","title":"По розе от каждого"},{"url":"../stories/covers/18278669486769-wide.jpg","title":"В лагерь всем классом"},{"url":"../stories/covers/14906988563121-wide.jpg","title":"Швабра вместо мела"},{"url":"../stories/covers/21904929655488-wide.jpg","title":"Мамы, это вам!"},{"url":"../stories/covers/14854829116081-wide.jpg","title":"Денис, ты скоро?"}];
  const qr=["11111110111001000100001111111","10000010000111101010001000001","10111010111101101101101011101","10111010010001001111001011101","10111010011110100110001011101","10000010111001100100001000001","11111110101010101010101111111","00000000011110111000100000000","10100011000111110011000100101","11101101101001010101111100011","10000110010010010001011011101","01011000010101001000001101000","01001011000111001000101100001","01011100110000010101111100011","01111011000101110111001110001","10001000011100100011100000000","01100111011001101001101000001","00100100001011111101101100111","11000011001110011001110111001","00010000100111011011110010000","11110011101111001010111111010","00000000111100011100100011101","11111110110011110000101010001","10000010010010100010100010001","10111010010111111001111111001","10111010000011111001010111101","10111010111001111000110010011","10000010011011010010100101000","11111110111011110000100011001"];
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  const mix=(a,b,t)=>a+(b-a)*t;
  function fit(img,x,y,w,h,pan=.5,tilt=.5,zoom=1){
    const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
    const k=Math.max(w/iw,h/ih)*zoom,sw=w/k,sh=h/k;
    g.drawImage(img,(iw-sw)*pan,(ih-sh)*tilt,sw,sh,x,y,w,h);
  }
  function contain(img,x,y,w,h){const k=Math.min(w/img.width,h/img.height);g.drawImage(img,x+(w-img.width*k)/2,y+(h-img.height*k)/2,img.width*k,img.height*k)}
  function box(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
  function type(str,x,y,px,color='#fff8e9',align='left',serif=false){
    g.fillStyle=color;g.textAlign=align;g.font='bold '+px+'px '+(serif?'Georgia':'Gym, Arial, sans-serif');g.fillText(str,x,y);
  }
  function caption(a,b){const grad=g.createLinearGradient(0,690,0,955);grad.addColorStop(0,'#07191600');grad.addColorStop(1,'#071916ee');g.fillStyle=grad;g.fillRect(0,660,W,310);type(a,35,819,24,'#fbcc79');type(b,32,877,53)}
  function ball(x,y,r){const d=g.createRadialGradient(x-.35*r,y-.5*r,1,x,y,r);d.addColorStop(0,'white');d.addColorStop(.7,'#ebf6f7');d.addColorStop(1,'#8eb4c5');g.fillStyle=d;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
  function powder(x,y,t,k=1){
    if(t<0||t>1)return;
    g.save();g.globalAlpha*=1-t;
    for(let i=0;i<34;i++){const angle=i*2.39996;const speed=(45+(i*29%119))*k;const dx=Math.cos(angle)*speed*t,dy=Math.sin(angle)*speed*t-70*k*t+160*k*t*t;ball(x+dx,y+dy,Math.max(1,(2+i%6)*k*(1-t*.55)))}g.restore()
  }
  function snow(bg,x,y,horizon,pan){
    fit(bg,0,0,W,H,clamp(pan),.52,1.05);const mist=g.createLinearGradient(0,horizon-58,0,H);
    mist.addColorStop(0,'#effaff');mist.addColorStop(1,'#b3d3de');
    g.fillStyle=mist;g.beginPath();g.moveTo(-2,horizon+6);g.quadraticCurveTo(160,horizon-38,313,horizon+1);g.quadraticCurveTo(420,horizon+12,542,horizon-2);g.lineTo(542,H+2);g.lineTo(-2,H+2);g.fill();
    g.fillStyle='#7798aa88';g.beginPath();g.ellipse(x,y,48,5,0,0,7);g.fill()
  }
  function boy(id,x,y,scale,clip,f,dir=1,root=0){
    const p=DuelActors.pose(id,clip,clamp(f,0,DuelActors.clips[clip]));
    g.save();g.beginPath();g.rect(-1000,-1700,2900,y+1702);g.clip();
    g.translate(x,y);g.scale(dir*scale,scale);g.translate(-p.world.root.x*(1-root),0);DuelActors.paint(g,id,p);g.restore();return p
  }
  function bird(type,x,y,size,state,t,fear=0,dir=1){
    const k=size/SnowBirds.types[type].size;g.save();g.translate(x,y);g.scale(k,k);
    const f={species:type,x:0,y:0,age:t,state,fear,phase:.7,facing:dir,r:SnowBirds.types[type].r,wave:300,speed:45,vx:45,pitch:-.42,roll:t*12,threatDir:-1};
    SnowBirds.drawOnSnow(g,f,t,()=>state==='landed'?f.r-2:400);g.restore()
  }
  function prop(cell,x,y,size,bend){g.save();g.translate(x,y);g.transform(1,0,bend,1,0,0);g.drawImage(images.props,cell%3*160,(cell/3|0)*160,160,160,-size/2,-size*.97,size,size);g.restore()}
  function heroCard(i,x,y,w,h){
    const id=ids[i],s=[['25','4','102'],['24','4','102'],['24','4','103'],['25','4','101']][i];
    g.save();g.translate(x-w/2,y);g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.lineTo(w,h*.86);g.lineTo(w/2,h);g.lineTo(0,h*.86);g.closePath();g.fillStyle='#103b30';g.fill();g.strokeStyle='#e7bb67';g.lineWidth=5;g.stroke();g.clip();
    contain(images['h'+id],.02*w,.11*h,.96*w,.6*h);type(id,w/2,.12*h,w*.19,'#ffdea4','center');box(w*.08,h*.72,w*.84,1,'#d7ad60');
    ['Сила','Шаги','Здоровье'].forEach((a,j)=>{type(a,w*(.20+j*.30),h*.77,w*.055,'#dfba7c','center');type(s[j],w*(.20+j*.30),h*.84,w*.1,'#fff2c9','center')});g.restore()
  }
  function photo(key,zoom=1,pan=.5,up=.5){fit(screens[key],0,0,W,H,pan,up,zoom)}
  function home(t){
    if(screens.home)photo('home',1+.035*t,.55,.49);
    else{fit(images.home,0,0,W,H,.5,.5,1.02+.025*t);contain(images.title,100,30,360,158);for(const [i,name] of ['Истории','Приключения'].entries()){box(71,746+i*80,398,63,i?'#184534':'#762531');type(name,270,793+i*80,34,'#fff0ce','center',true)}}
  }
  function shelf(t){
    if(screens.shelf){photo('shelf',1.015+.025*t,.5,.5);return}
    fit(images.case,0,0,W,H);contain(images.title,90,35,360,125);type('Истории',270,203,48,'#ffdc9b','center',true);
    for(let i=0;i<3;i++){g.save();g.beginPath();g.arc(99+i*171,327,76,0,7);g.clip();fit(images['c'+i],23+i*171,251,152,152);g.restore()}
    fit(images.c0,46,507,448,254,.5,.5,1+.03*t);type(covers[0].title,270,829,31,'#f8e3b2','center',true)
  }
  function roster(t){
    const u=clamp(t/2.5)*3.18,k=Math.floor(u),s=k+ease(u-k);
    if(screens.hero0){
      const frac=s-k;photo('hero'+(k%4),1.02);
      if(frac>0){g.save();g.beginPath();g.rect(0,167,540,625);g.clip();
        for(let j=0;j<2;j++){g.save();g.translate((j-frac)*W,0);photo('hero'+((k+j)%4),1.02);g.restore()}g.restore()}
    }else{
      fit(images.gym,0,0,W,H,.5,.5,1.1);box(0,0,W,H,'#0d221d55');type('ВЫБРАТЬ ГЕРОЯ',W/2,135,44,'#ffe5b7','center');for(let j=-1;j<3;j++)heroCard((k+j+4)%4,270+(j-(s-k))*340,203,302,505)
    }
  }
  function closeEmotion(t,id='09'){
    fit(images.gym,0,0,W,H,.43,.35,1.23);box(0,0,W,H,'#271b1dcc');
    const sc=1+.09*t;g.save();g.translate(270,475);g.rotate(-.045+.018*t);g.scale(sc,sc);contain(images['h'+id],-310,-400,620,880);g.restore();
  }
  function launch(t,id='09'){
    snow(images.bg,186,738,738,.32+.04*t);const f=Math.min(51,t*32),p=boy(id,183,737,1.72,'throw_strong',f,1);
    if(f>=25){const rel=DuelActors.pose(id,'throw_strong',25).world.release_point;const d=(f-25)/30;ball(183+rel.x*1.72+650*d,737-rel.y*1.72-350*d+240*d*d,15)}
    if(f>38)powder(365,736,(f-38)/22,1.4);
  }
  function flight(t){
    fit(images.bg,0,0,W,H,.20+.48*clamp(t/1.45),.23,1.05);const u=clamp(t/.98),x=52+301*u,y=636-322*u-100*Math.sin(Math.PI*u);
    bird('crow',352,313+11*Math.sin(t*5),218,'flying',t,clamp((t-.45)*.55,0,.16));
    if(t<1)ball(x,y,14);else powder(348,314,t-.98,2.2)
  }
  function dive(t){
    const ground=722;snow(images.bg,275,ground,ground,.58);
    const a=clamp(t/1.07);const y=165+550*a*a;
    if(t<1.07)bird('crow',255+26*Math.sin(t*6),y,199,'falling',t);
    else{bird('crow',258,ground-34,215,'landed',t-1.07);powder(258,ground,t-1.07,1.95)}
  }
  function rebound(t){
    snow(images.bg,330,735,735,.66);const hit=.83,dt=t-hit,bend=dt<0?0:Math.sin(dt*19)*Math.exp(-dt*5)*.24;
    prop(4,350,738,304,bend);let x,y;
    if(dt<0){const u=t/hit;x=mix(-25,305,u);y=450+88*u-85*Math.sin(u*Math.PI)}
    else{x=305-378*dt;y=538-463*dt+180*dt*dt;powder(305,540,dt*1.55,1.2)}
    ball(x,y,15)
  }
  function reaction(t){
    const u=clamp(t/.95),impact=.52; snow(images.bg,345,735,735,.68);
    const f=clamp((t-impact)*34,0,37);
    const anchor=312+120*ease((t-impact)/.8);
    boy('02',anchor,735,1.62,t<impact?'idle':'hit_back',t<impact?t*30:f,-1);
    if(t<impact)ball(15+268*u/.55,354+24*Math.sin(t*5),15);
    else powder(300,365,(t-impact)*1.5,1.9)
  }
  function attack(t){
    snow(images.bg,284,733,733,.44);const u=clamp(t/1.03);
    boy('09',295-66*ease((t-1.03)/.6),734,1.62,t<1.03?'idle':'hit_back',t<1.03?t*25:(t-1.03)*39);
    bird('crow',580-295*u-175*Math.max(0,t-1.03),196+178*u-50*Math.max(0,t-1.03),175,'revenge',.8+t,0,-1);
    powder(300,365,(t-1.03)*1.4,1.6)
  }
  function split(t,upper,lower){
    const edge=H*.49+28*Math.sin(t*1.4);
    for(const top of [true,false]){
      g.save();g.beginPath();g.moveTo(0,edge+43);g.lineTo(178,edge+11);g.lineTo(161,edge+32);g.lineTo(344,edge-26);g.lineTo(327,edge-4);g.lineTo(W,edge-49);g.lineTo(W,top?0:H);g.lineTo(0,top?0:H);g.closePath();g.clip();
      g.translate(top?-14:5,top?-92:233);g.scale(1.05,.89);(top?upper:lower)();g.restore()
    }
    g.strokeStyle='#fff5ce';g.lineWidth=4;g.beginPath();g.moveTo(0,edge+43);g.lineTo(178,edge+11);g.lineTo(161,edge+32);g.lineTo(344,edge-26);g.lineTo(327,edge-4);g.lineTo(W,edge-49);g.stroke()
  }
  function end(t){
    fit(images.home,0,0,W,H,.28,.5,1.15);box(0,0,W,H,'#0b211de8');
    contain(images.title,80,74,380,162);type('ЛИЦЕЙ № 226  /  САНКТ-ПЕТЕРБУРГ',270,276,19,'#efca83','center');
    const cell=10,x=85,y=321;box(x,y,370,370,'white');g.fillStyle='#13231f';qr.forEach((row,j)=>{for(let i=0;i<row.length;i++)if(row[i]==='1')g.fillRect(x+(4+i)*cell,y+(4+j)*cell,cell,cell)});
    type('Открой нашу ёлку',270,770,42,'#fff1c8','center',true);type('expertice.github.io/grani-6sv/',270,814,24,'#f6d990','center')
  }
  function draw(t){
    g.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);g.globalAlpha=1;box(0,0,W,H,'#152b24');
    if(t<.75){split(t,()=>flight(.43+t*.48),()=>launch(.38+t*.56))}
    else if(t<3.52)home(t-.75);
    else if(t<5.55){if(screens.letter)photo('letter',1+.026*(t-3.52),.50,.30);else {home(1.6);box(30,264,480,392,'#fff1cf');type('Пять пятёрок',64,379,55,'#66352a', 'left',true);type('для моего 6сВ',64,444,47,'#66352a','left',true);type('Ваша Ирина Николаевна',68,566,26,'#794437','left',true)}}
    else if(t<7.8)shelf(t-5.55);
    else if(t<10.36)roster(t-7.8);
    else if(t<11.85){if(screens.game)photo('game',1+.075*(t-10.36),.37,.68);else launch(.16+(t-10.36)*.24)}
    else if(t<13.45)launch(t-11.85);
    else if(t<14.78)flight(t-13.45);
    else if(t<16.75)dive(t-14.78);
    else if(t<18.42){split(t-16.75,()=>closeEmotion(.2+(t-16.75)*.32,'02'),()=>dive(1.08+(t-16.75)*.55))}
    else if(t<20.38)rebound(t-18.42);
    else if(t<22.42)reaction(t-20.38);
    else if(t<23.6){closeEmotion(t-22.42,'29');caption('СНЕЖНАЯ ПЕРЕМЕНА','Ответный ход')}
    else if(t<25.72)attack(t-23.6);
    else if(t<27.8){split(t-25.72,()=>rebound((t-25.72)*.90),()=>launch((t-25.72)*.78,'14'))}
    else if(t<29.42){split(t-27.8,()=>flight((t-27.8)*.8),()=>reaction((t-27.8)*1.02))}
    else if(t<31.12){launch((t-29.42)*.76+.4,'02');caption('ЛИЦЕЙ № 226','Твой бросок!')}
    else end(t-31.12);
    // A snow wipe joins the final impact to the motionless end card.
    if(t>30.91 && t<31.38){const a=Math.max(0,1-Math.abs(t-31.12)/.24);box(0,0,W,H,'rgba(250,252,242,'+a+')')}
  }
  async function load(){
    const source=await fetch('index.html').then(r=>r.text());
    const assets=JSON.parse(new DOMParser().parseFromString(source,'text/html').getElementById('assets').textContent).images;
    const paths={'09-2':assets['09-2'],'09-5':assets['09-5'],'09-7':assets['09-7'],bg:assets['location-1'],home:'../festival/welcome.jpg',title:'../festival/title-6sv.png',case:'../festival/showcase.jpg',props:'winter-props.png',gym:'art/gym.jpg'};
    ids.forEach(id=>paths['h'+id]='art/hero'+id+'.png');covers.forEach((s,i)=>paths['c'+i]=s.url);
    await Promise.all(Object.entries(paths).map(async([key,url])=>images[key]=await DuelActors.loadImage(url)));
    await Promise.all([DuelActors.load(images),SnowBirds.load('bird-atlas.png'),document.fonts.load('bold 24px Gym')]);
    if(new URLSearchParams(location.search).has('screens')){
      for(const key of ['home','letter','shelf','game','hero0','hero1','hero2','hero3'])screens[key]=await DuelActors.loadImage('../production/reel/frames/'+key+'.jpg');
    }
    draw(0)
  }
  return {canvas,draw,duration,ready:load(),setScreen(key,bitmap){screens[key]=bitmap}};
})();