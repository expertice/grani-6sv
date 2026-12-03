'use strict';
const AimStyles=(()=>{
  const names=[
    ['Тренерский мел','Меловая линия и дуга с засечками'],
    ['Снежный след','Цепочка снежков и семь шариков силы'],
    ['Спидометр','Деления на дуге и стрелочный прибор'],
    ['Командный вымпел','Флажки маршрута и заполняющийся вымпел'],
    ['Табло 226','Светодиодный след и цифровая шкала']
  ];
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function ramp(i){return 'hsl('+Math.round(133-127*i)+' 83% 63%)'}
  function line(c,points,color,width){
    if(points.length<2)return;
    c.beginPath();c.moveTo(points[0].x,points[0].y);
    for(const p of points.slice(1))c.lineTo(p.x,p.y);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function dot(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
  function arc(c,r,start,end,color,width){
    c.beginPath();c.arc(0,0,r,start,end);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function rounded(c,x,y,w,h,r,fill,edge){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
    if(edge){c.lineWidth=1.3;c.strokeStyle=edge;c.stroke()}
  }
  function number(c,power,y,color='#fff4d5',size=17){
    c.fillStyle=color;c.font='850 '+size+'px Gym, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(power+'%',0,y);
  }
  // Place symbols at equal distances in screen pixels, independent of simulation steps.
  function markers(points,gap,draw){
    let length=0,next=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
      if(!len)continue;
      while(next<=length+len){
        const t=(next-length)/len;draw(a.x+dx*t,a.y+dy*t,dx/len,dy/len,next);
        next+=gap;
      }
      length+=len;
    }
  }
  function trace(c,style,points){
    if(points.length<2)return;
    c.save();c.lineCap='round';c.lineJoin='round';
    const end=points.at(-1),start=points[0];
    switch(style){
      case 0:
        line(c,points,'#203c31',4.4);line(c,points,'#fff5ce',2.4);
        markers(points,9,(x,y,dx,dy)=>line(c,[{x:x-dy*.6,y:y+dx*.6},{x:x-dy*1.6+dx*2,y:y+dx*1.6+dy*2}],'#e1dab4',.8));
        break;
      case 1:{
        const extent=points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-points[i].x,p.y-points[i].y),0);
        markers(points,7,(x,y,dx,dy,d)=>{const r=2.6-1.25*d/extent;dot(c,x,y,r+.7,'#336c83');dot(c,x,y,r,'#c7f1ff');dot(c,x-.45,y-.55,r*.43,'white')});
        break;
      }
      case 2:
        line(c,points,'#133a3c',4.1);line(c,points,'#87ffe6',1.8);
        markers(points,13,(x,y,dx,dy)=>line(c,[{x:x-dy*3,y:y+dx*3},{x:x+dy*3,y:y-dx*3}],'#adfff2',1.2));
        dot(c,end.x,end.y,2.1,'#ffb15e');break;
      case 3:
        line(c,points,'#62451c',3.3);line(c,points,'#f1cc7d',1.6);
        markers(points,17,(x,y,dx)=>{const side=dx<0?-1:1;
          line(c,[{x,y},{x,y:y-6}],'#fff0c1',1.2);c.beginPath();c.moveTo(x,y-6);c.lineTo(x+side*5.7,y-4.1);c.lineTo(x,y-2.1);c.closePath();c.fillStyle='#57d89b';c.fill();c.strokeStyle='#143d30';c.lineWidth=.6;c.stroke();
        });break;
      case 4:
        markers(points,5,(x,y)=>{const left=Math.round(x)-1,top=Math.round(y)-1;c.fillStyle='#275541';c.fillRect(left-1,top-1,5,5);c.fillStyle='#8eff9d';c.fillRect(left,top,3,3)});
        c.fillStyle='#edffab';c.fillRect(Math.round(end.x)-2,Math.round(end.y)-2,4,4);break;
    }
    dot(c,start.x,start.y,1.3,'#fff5ce');c.restore();
  }
  function dialTicks(c,start,end,r,amount,filled,weight){
    for(let i=0;i<amount;i++){
      const a=start+(end-start)*i/amount,b=start+(end-start)*(i+.72)/amount;
      arc(c,r,a,b,i<filled?ramp(i/(amount-1)):'#425f51',weight);
    }
  }
  function flag(c){
    c.beginPath();c.moveTo(-26,-23);c.lineTo(26,-23);c.lineTo(24,7);c.lineTo(0,21);c.lineTo(-24,7);c.closePath();
  }
  const glyphs=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
  const strokes={a:[1,0,7,0],b:[8,1,8,7],c:[8,9,8,15],d:[1,16,7,16],e:[0,9,0,15],f:[0,1,0,7],g:[1,8,7,8]};
  function led(c,digit,x,y){
    for(const [key,[x1,y1,x2,y2]] of Object.entries(strokes))line(c,[{x:x+x1,y:y+y1},{x:x+x2,y:y+y2}],glyphs[digit].includes(key)?'#ffcd67':'#473f2c',1.9);
  }
  function gauge(c,style,x,y,power,scale=1){
    const fill=power/100;
    c.save();c.translate(x,y);c.scale(scale,scale);c.lineCap='round';c.lineJoin='round';
    switch(style){
      case 0:
        rounded(c,-35,-23,70,44,7,'#193d32','#d3c797');
        c.save();c.translate(0,15);arc(c,28,Math.PI*1.13,Math.PI*1.87,'#dcd3b0',1);
        dialTicks(c,Math.PI*1.13,Math.PI*1.87,26,13,13*fill,3.8);c.restore();
        number(c,power,5);break;
      case 1:
        rounded(c,-42,-23,84,42,18,'#183c4bed','#96c2ce');number(c,power,-9,'#f0fcff',16);
        for(let i=0;i<7;i++){
          const px=-30+i*10;dot(c,px,6,4.4,'#a7c7c9');dot(c,px,6,3.65,i<fill*7?ramp(i/6):'#35515e');
          if(i<fill*7)dot(c,px-.8,4.9,1.05,'#fff9e7');
        }break;
      case 2:{
        rounded(c,-35,-27,70,52,10,'#172e29','#d6b77c');c.save();c.translate(0,9);
        const start=Math.PI*1.02,span=Math.PI*.96;dialTicks(c,start,start+span,24,17,17,3.6);
        const a=start+fill*span;line(c,[{x:-3*Math.cos(a),y:-3*Math.sin(a)},{x:20*Math.cos(a),y:20*Math.sin(a)}],'#fffae5',2.4);dot(c,0,0,3.5,'#c59756');c.restore();
        number(c,power,17,'#ffeac0',12);break;
      }
      case 3:
        flag(c);c.fillStyle='#153e2e';c.fill();c.save();c.clip();c.fillStyle='#46785a';c.fillRect(-28,21-44*fill,56,44*fill);
        if(power){c.fillStyle=ramp(fill);c.fillRect(-28,20-44*fill,56,2.6)}c.restore();flag(c);c.strokeStyle='#f0c06c';c.lineWidth=1.7;c.stroke();
        line(c,[{x:-29,y:-24},{x:29,y:-24}],'#d2a15c',4);dot(c,-30,-24,2.8,'#f9d895');dot(c,30,-24,2.8,'#f9d895');
        number(c,power,-3);break;
      case 4:{
        rounded(c,-39,-23,78,43,4,'#182520','#bba371');const digits=String(power),left=-(digits.length*12+10)/2+1;
        [...digits].forEach((d,i)=>led(c,Number(d),left+i*12,-16));c.font='700 11px monospace';c.textAlign='left';c.fillStyle='#e7c780';c.fillText('%',left+digits.length*12,0);
        for(let i=0;i<12;i++){c.fillStyle=i<12*fill?ramp(i/11):'#384a3a';c.fillRect(-32+i*5.45,7,3.9,6)}break;
      }
    }
    c.restore();
  }
  return {names,trace,gauge,rounded,line,dot,clamp};
})();