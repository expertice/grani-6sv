'use strict';
const SnowGifts=(()=>{
  function field(){return {boxes:[],next:2.5,side:0}}
  function tick(state,dt,players,mask){
    state.next-=dt;
    if(state.next<=0){
      let spawned=false;
      for(const side of [state.side,1-state.side]){
        if(state.boxes.some(b=>b.side===side))continue;
        const actor=players[side],behind=Math.sign(actor.x-players[1-side].x)||(side?1:-1);
        const x=Arena.clamp(actor.x+behind*(40+Math.random()*22),45,Arena.width-45);
        if((x-actor.x)*behind<19)continue;
        const floor=Arena.ground(mask,x);
        state.boxes.push({x,y:Math.max(-24,floor-222),vy:8,side,atRest:false,squash:0,bounces:0});
        state.side=1-side;spawned=true;break;
      }
      state.next=spawned?8+Math.random()*4:2;
    }
    for(const box of state.boxes){
      const floor=Arena.ground(mask,box.x);
      box.squash=Math.max(0,box.squash-3.7*dt);
      if(box.atRest&&Math.abs(box.y-floor)<.1)continue;
      box.atRest=false;
      box.y+=box.vy*dt+260*dt*dt;box.vy+=520*dt;
      if(box.y<floor)continue;
      box.y=floor;box.bounces++;box.squash=Math.min(1,box.vy/340);
      box.vy=-Math.abs(box.vy)*.38;
      if(-box.vy<24){box.vy=0;box.atRest=true}
    }
  }
  function pickup(state,actor,from){
    if(actor.x===from||actor.doubleAttack)return false;
    const left=Math.min(from,actor.x)-10,right=Math.max(from,actor.x)+10;
    const i=state.boxes.findIndex(b=>b.atRest&&b.x>=left&&b.x<=right&&Math.abs(b.y-actor.y)<20);
    if(i<0)return false;
    state.boxes.splice(i,1);actor.doubleAttack=true;return true;
  }
  function target(state,actor,moves){
    if(actor.doubleAttack||moves<=0)return null;
    return state.boxes.filter(b=>b.atRest&&Math.abs(b.x-actor.x)<=moves*Arena.stride+9)
      .sort((a,b)=>Math.abs(a.x-actor.x)-Math.abs(b.x-actor.x))[0]||null;
  }
  function draw(ctx,boxes){
    for(const b of boxes){
      ctx.save();ctx.translate(b.x,b.y);ctx.scale(1+.22*b.squash,1-.24*b.squash);
      if(!b.atRest)ctx.rotate(Math.sin(b.y*.038)*Math.min(.10,Math.abs(b.vy)*.001));
      const ribbon='#ffcf65';
      ctx.lineWidth=1.6;ctx.strokeStyle='#513343';ctx.lineJoin='round';
      ctx.fillStyle=b.side?'#765282':'#d95d58';
      ctx.beginPath();ctx.roundRect(-12,-19,24,19,2);ctx.fill();ctx.stroke();
      ctx.fillStyle=b.side?'#9868a8':'#ef7b66';ctx.fillRect(-13,-21,26,5);ctx.strokeRect(-13,-21,26,5);
      ctx.fillStyle=ribbon;ctx.fillRect(-2.2,-21,4.4,20);ctx.strokeStyle=ribbon;ctx.lineWidth=2.7;
      ctx.beginPath();ctx.moveTo(0,-21);ctx.bezierCurveTo(-15,-22,-9,-35,0,-22);ctx.bezierCurveTo(9,-35,15,-22,0,-21);ctx.stroke();
      ctx.restore();
    }
  }
  function aura(ctx,actor,age){
    if(age<0||age>1.05)return;
    const t=age/1.05;
    ctx.save();ctx.globalAlpha=1-t;ctx.fillStyle='#ffde71';ctx.strokeStyle='#784a22';ctx.lineWidth=1;
    for(let i=0;i<8;i++){
      const angle=Math.PI*2*i/8,x=actor.x+Math.cos(angle)*(19+21*t),y=actor.y-48+Math.sin(angle)*(30+20*t)-t*18;
      ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x+2,y);ctx.lineTo(x,y+4);ctx.lineTo(x-2,y);ctx.closePath();ctx.fill();ctx.stroke();
    }
    ctx.font='900 16px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeText('×2',actor.x,actor.y-108-15*t);ctx.fillText('×2',actor.x,actor.y-108-15*t);ctx.restore();
  }
  return {field,tick,pickup,target,draw,aura};
})();