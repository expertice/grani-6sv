'use strict';
const MinuteFilm=(()=>{
 const c=document.querySelector('#master'),g=c.getContext('2d',{alpha:false}),W=540,H=960;
 const qr=["11111110111001000100001111111","10000010000111101010001000001","10111010111101101101101011101","10111010010001001111001011101","10111010011110100110001011101","10000010111001100100001000001","11111110101010101010101111111","00000000011110111000100000000","10100011000111110011000100101","11101101101001010101111100011","10000110010010010001011011101","01011000010101001000001101000","01001011000111001000101100001","01011100110000010101111100011","01111011000101110111001110001","10001000011100100011100000000","01100111011001101001101000001","00100100001011111101101100111","11000011001110011001110111001","00010000100111011011110010000","11110011101111001010111111010","00000000111100011100100011101","11111110110011110000101010001","10000010010010100010100010001","10111010010111111001111111001","10111010000011111001010111101","10111010111001111000110010011","10000010011011010010100101000","11111110111011110000100011001"],a={},s=MinuteShots.shots,sc=MinuteShots,cl=(v,l=0,h=1)=>Math.max(l,Math.min(h,v)),sm=x=>{x=cl(x);return x*x*(3-2*x)},mix=(x,y,n)=>x+(y-x)*n;
 const plan=[
 [0,'hook'],[1.1,'gold'],[2.15,'palm'],[3,'home'],[5.2,'letter'],[7.45,'scroll'],[9.7,'shelf0'],[11.8,'roses'],[14.15,'shelf1'],[15.5,'camp'],[18.0,'shelf2'],[18.95,'shelf3'],[19.95,'shelf4'],[21.2,'drawer'],[23.6,'hero0'],[25.05,'hero1'],[26.35,'hero2'],[27.55,'hero3'],[29.35,'exhibit0'],[30.8,'exhibit1'],[32.15,'exhibit2'],[33.6,'venue'],[34.9,'aim'],[36,'live'],[38.5,'wind'],[40.0,'flight'],[41.23,'crow'],[42.85,'fall'],[44.35,'face'],[45.75,'tree'],[47.4,'hit'],[49.45,'retort'],[50.8,'counter'],[52.85,'split'],[54.1,'crash'],[55,'qr'],[60,'end']];
 let timeline=plan.map(p=>p.slice()),beats=[];
 function sync(grid){beats=grid.beats;timeline=plan.map(([t,key])=>[[0,3,36,55,60].includes(t)?t:grid.cut(t),key]);}
 function crop(im,x,y,w,h,zoom=1,px=.5,py=.5){
   const iw=im.width||im.videoWidth,ih=im.height||im.videoHeight,k=Math.max(w/iw,h/ih)*zoom,sw=w/k,sh=h/k;g.drawImage(im,(iw-sw)*px,(ih-sh)*py,sw,sh,x,y,w,h);
 }
 function text(v,x,y,size,color='#ffedc4',align='left',serif=false){g.textAlign=align;g.fillStyle=color;g.font=(serif?'italic bold ':'bold ')+size+'px '+(serif?'Georgia':'Gym, Arial, sans-serif');g.fillText(v,x,y)}
 function rect(x,y,w,h,k){g.fillStyle=k;g.fillRect(x,y,w,h)}
 function backdrop(t,col='#153e31'){
  rect(0,0,W,H,'#0b221d');const grad=g.createLinearGradient(0,0,490,930);grad.addColorStop(0,col);grad.addColorStop(.55,'#163930');grad.addColorStop(1,'#081e1c');g.fillStyle=grad;g.fillRect(0,0,W,H);
  for(let i=0;i<38;i++){const y=(i*89+t*(6+i%11))%970,x=(i*223+15*Math.sin(t*.4+i))%540;g.fillStyle=i%4?'#ddc07741':'#f5e3a79c';g.beginPath();g.arc(x,y,.6+i%3*.45,0,7);g.fill()}
 }
 function logo(x,y,w){const im=a.title;if(im)g.drawImage(im,x,y,w,w*im.height/im.width)}
 function fillLogo(t,u){backdrop(t);if(a.welcome){g.globalAlpha=.38;crop(a.welcome,0,0,W,H,1.35+.09*u,.49,.28);g.globalAlpha=1}const k=1+.09*(1-sm(u*2));g.save();g.translate(240,450);g.scale(k,k);logo(-200,-96,400);g.restore();text('ЛИЦЕЙ № 226',48,676,22,'#f1cb80')}
 function screen(im,u,o={}){
   if(!im)return;const px=o.x??.5,py=o.y??.5,k=(o.z||1)+.038*sm(u), angle=o.angle?Math.sin(u*Math.PI)*o.angle:0;
   g.save();g.translate(270,475);g.rotate(angle);g.scale(k,k);g.translate(-270,-475);crop(im,-3,-5,546,970,1,px,py);g.restore();
 }
 function tap(x,y,u){const n=cl((u-.61)/.34);if(n<=0||n>=1)return;g.save();g.globalAlpha=(1-n)*.93;g.strokeStyle='#ffe0a2';g.lineWidth=3.2*(1-n)+.4;g.beginPath();g.arc(x,y,5+29*sm(n),0,7);g.stroke();g.restore()}
 function frameCard(im,u,direction=1){
  if(!im)return;const v=sm(cl(u/.30)),lag=(1-v)*direction;const x=21+lag*52,y=100+(1-v)*9,w=410,h=729;
  g.save();g.shadowColor='#07100dbb';g.shadowBlur=15;rect(x-2,y-2,w+4,h+4,'#b19156');g.restore();
  for(let i=0;i<20;i++){const l=i/20,r=(i+1)/20;const skew=(l-.5)*lag;const dx=x+w*l+Math.sin(l*Math.PI)*lag*5;const end=x+w*r+Math.sin(r*Math.PI)*lag*5;g.drawImage(im,l*im.width,0,im.width/20,im.height,dx,y+skew*29,end-dx+.5,h-skew*54)}
 }
 function safeScreen(im,t,u){
   backdrop(t);if(!im)return;g.save();g.globalAlpha=.18;crop(im,0,0,W,H,1.7);g.restore();frameCard(im,u);
 }
 function shot(key,t,u,idx){
   let im=s[key];if(key==='gold')return fillLogo(t,u);
   if(['hook','palm','home'].includes(key)){
    im=s.home||a.welcome;if(!im)return fillLogo(t,u);const z=key==='hook'?mix(2.1,1.38,sm(u)):key==='palm'?mix(1.34,1.75,sm(u)):1.01+.07*u;
    crop(im,0,0,W,H,z,key==='palm'?.64:.44,key==='palm'?.56:.35);if(key==='home')tap(313,541,u);
    if(key==='hook'&&!s.home)logo(27,121,360);return;
   }
   if(key==='scroll'){
    const first=s.letter||s.home,last=s.letterEnd||s.letterMid||first;
    if(first){safeScreen(first,t,u);if(last){g.save();g.globalAlpha=sm(u);g.translate(0,20*(1-sm(u)));frameCard(last,1);g.restore()}}else{Reel.draw(4.44);screen(Reel.canvas,u)}return
   }
   if(key==='roses'||key==='camp'){
    const arr=sc.clips[key],cover=a[key==='roses'?'c0':'c1'],im=arr?.[Math.min(arr.length-1,Math.floor(u*arr.length))]||cover;
    backdrop(t);if(!im)return;g.save();g.globalAlpha=.32;crop(im,0,0,W,H,1.37,.49,.34);g.restore();const enter=sm(u*4),w=440+37*enter,h=300+87*enter,x=14,y=277-34*enter;
    rect(x-2,y-2,w+4,h+4,'#d7b16b');crop(im,x,y,w,h,1+.07*u,.5,.36);text(key==='roses'?'По розе от каждого':'В лагерь всем классом',32,727,35,'#fff0cc','left',true);return;
   }
   if(key==='live'&&sc.live.length>25){const list=sc.live;const at=cl(.07+u*.88);crop(list[Math.min(list.length-1,Math.floor(list.length*at))],0,0,W,H,1+.055*u,.42,.49);return}
   const action={live:[11.86,13.43],wind:[11.87,13.44],flight:[13.46,14.77],crow:[14.79,16.01],fall:[15.9,16.74],face:[16.78,18.39],tree:[18.43,20.36],hit:[20.39,22.4],retort:[22.43,23.58],counter:[23.61,25.70],split:[25.76,27.78],crash:[27.83,29.4]}[key];
   if(action){const p=.14*u+.86*sm(u);Reel.draw(mix(action[0],action[1],p));const z=key==='crow'?1.12:key==='hit'?1.09:key==='retort'?1.08:1;crop(Reel.canvas,0,0,W,H,z+.035*Math.sin(u*Math.PI),.43,.46);return}
   if(im){safeScreen(im,t,u);if(key.startsWith('shelf'))tap(382,584,u);if(key.startsWith('hero'))tap(408,464,u);if(key==='letter')tap(282,549,u);return}
   if(key.startsWith('shelf')){const i=+key.slice(-1);backdrop(t);crop(a.showcase,0,0,W,H);const y=326;crop(a['c'+i],45,y,407,255,1.02+.08*u);text(['По розе от каждого','В лагерь всем классом','Швабра вместо мела','Мамы, это вам!','Денис, ты скоро?'][i],42,684,35);return}
   if(key.startsWith('hero')){Reel.draw(7.81+(+key.slice(-1))*.61+u*.37);screen(Reel.canvas,u);return}
   if(key==='venue'||key.startsWith('exhibit')){const im=key==='venue'?a.level:a.cabinet;crop(im,0,0,W,H,1+.075*u);return}
   Reel.draw(key==='letter'||key==='drawer'?4.22:10.79);screen(Reel.canvas,u)
 }
 function end(t){
  backdrop(t,'#1c4837');logo(80,115,300);
  const x=70,y=295,m=8,size=(qr.length+8)*m;g.fillStyle='#fff';g.beginPath();g.roundRect(x-9,y-9,size+18,size+18,15);g.fill();g.fillStyle='#101510';
  for(let j=0;j<qr.length;j++)for(let i=0;i<qr.length;i++)if(qr[j][i]==='1')g.fillRect(x+(i+4)*m,y+(j+4)*m,m,m);
  text('Сканируй и играй',29,701,46,'#ffecbe','left',true);text('ЛИЦЕЙ № 226  ·  6сВ',33,748,21,'#dab979');
 }
 function draw(t){let i=0;while(i<timeline.length-2&&t>=timeline[i+1][0])i++;const [start,key]=timeline[i],u=cl((t-start)/(timeline[i+1][0]-start));
  g.setTransform(2,0,0,2,0,0);g.globalAlpha=1;rect(0,0,W,H,'#162c26');if(key==='qr')return end(t);
  shot(key,t,u,i);
  if(i&&u<.10&&['roses','camp','hero0','hero2','wind','counter','split'].includes(key)){
    const p=1-sm(u*10);g.save();g.beginPath();g.moveTo(-20,410-90*p);g.lineTo(545,100-75*p);g.lineTo(545,215-55*p);g.lineTo(-20,550-50*p);g.closePath();g.clip();g.globalAlpha=p*.72;g.translate(56*p,0);shot(timeline[i-1][1],t,.96,i-1);g.restore()
  }
  if((key==='live'||key==='crash')&&t-start<.10)rect(0,0,W,H,'rgba(239,252,242,'+(1-(t-start)*10)*.76+')');
 }
 async function load(){const urls={title:'../festival/title-6sv.png',welcome:'../festival/welcome.jpg',showcase:'../festival/showcase.jpg',level:'art/cabinet-level.jpg',cabinet:'art/cabinet.jpg'};
  ['17150188456625','18278669486769','14906988563121','21904929655488','14854829116081'].forEach((id,i)=>urls['c'+i]='../stories/covers/'+id+'-wide.jpg');
  await Promise.all(Object.entries(urls).map(async([key,url])=>{a[key]=await DuelActors.loadImage(url)}));await Reel.ready;
 }
 return {draw,load,sync,canvas:c,timeline:()=>timeline};
})();