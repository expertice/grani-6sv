'use strict';
const SnowFx=(()=>{
  const tau=Math.PI*2;
  const ice=['#ffffff','#ddf3ff','#a6d7ef'];
  function emit(list,x,y,event,power=70,direction=1){
    const landing=event==='land',release=event==='release';
    const n=landing?21:release?5:17;
    for(let i=0;i<n;i++){
      const side=i%2?1:-1,t=Math.random(),k=.60+power/140;
      const vx=landing?side*(18+74*t):release?-direction*(9+35*t):Math.cos(i/n*tau)*k*(32+86*t)+direction*15;
      const vy=landing?-(29+75*Math.random()):release?-4-30*Math.random():Math.sin(i/n*tau)*k*(35+70*t)-21;
      const powder=landing?i%3!==0:i%4===0;
      list.push({x,y,vx,vy,kind:powder?'powder':'chip',r:powder?3+3.4*t:1.5+2.6*t,age:0,
        life:(release?.23:landing?.55:.39)+Math.random()*.17,gravity:powder?(landing?95:52):210,
        rot:i*2.4,spin:side*(2.5+t*4),color:ice[i%3]});
    }
    if(!release)list.push({kind:landing?'groundRing':'splash',x,y,age:0,life:landing?.42:.23,r:landing?30:19,direction});
  }
  function tick(list,dt){
    let out=0;
    for(const p of list){p.age+=dt;if(p.age>=p.life)continue;
      if(p.gravity!==undefined){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=p.gravity*dt;p.rot+=p.spin*dt}
      list[out++]=p;
    }list.length=out;
  }
  function draw(g,list){
    g.save();g.lineCap='round';g.lineJoin='round';
    for(const p of list){
      const t=p.age/p.life;g.save();g.translate(p.x,p.y);g.globalAlpha*=1-t*t;
      if(p.kind==='chip'){
        g.rotate(p.rot);const r=p.r*(1-.38*t);g.beginPath();g.moveTo(-r,-r*.4);g.lineTo(r*.23,-r*.75);g.lineTo(r,r*.12);g.lineTo(0,r*.69);g.closePath();
        g.fillStyle=p.color;g.strokeStyle='#6b9eb6';g.lineWidth=.65;g.fill();g.stroke();
      }else if(p.kind==='powder'){
        g.globalAlpha*=.62*(1-t);g.fillStyle=p.color;
        g.beginPath();g.arc(0,0,p.r*(.64+t),0,tau);g.fill();
      }else if(p.kind==='groundRing'){
        const r=p.r*(.18+.82*t);
        g.beginPath();g.ellipse(0,0,r,2.1+t*2,0,Math.PI,2*Math.PI);g.lineWidth=2.3*(1-t)+.3;g.strokeStyle='#f9ffff';g.stroke();
      }else{
        const r=p.r*(.37+t);
        g.scale(p.direction||1,1);
        for(let i=0;i<7;i++){const a=i*tau/7+.22,c=Math.cos(a),s=Math.sin(a);
          g.beginPath();g.moveTo(c*r*.68,s*r*.68);g.lineTo(c*r*(i%2?.95:1.24),s*r*(i%2?.95:1.24));g.strokeStyle='#5590ad';g.lineWidth=3.1*(1-t)+.5;g.stroke();g.strokeStyle='#fffef2';g.lineWidth=1.65*(1-t)+.3;g.stroke();
        }
      }g.restore();
    }g.restore();
  }
  function effort(g,pose,frame,power){
    if(frame<10||frame>27.5)return;
    const k=Math.min(1,(frame-10)/5,(27.5-frame)/2.5)*(.48+.52*power/100);
    const hand=pose.world.near_hand,shoulder=pose.world.near_upper;
    const heading=Math.atan2(shoulder.y-hand.y,hand.x-shoulder.x);
    g.save();g.translate(hand.x,-hand.y);g.rotate(heading);g.lineCap='round';g.globalAlpha*=k;
    for(let i=0;i<(power>=90?3:2);i++){
      const r=19+i*7;
      g.beginPath();g.arc(0,0,r,-1.23+i*.12,-.36+i*.05);g.strokeStyle='#794c29';g.lineWidth=4.8;g.stroke();
      g.lineWidth=2.6;g.strokeStyle='#ffe3a3';g.stroke();
    }g.restore();
  }
  return {emit,tick,draw,effort};
})();