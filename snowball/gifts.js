'use strict';
const SnowGifts=(()=>{
  // The six 160px cells are the three approved parcels followed by the three tree designs.
  const kinds=[
    {name:'Ловкость',bird:'gull',color:'#77d68a',badge:'+1 шаг'},
    {name:'Здоровье',bird:'crow',color:'#ff9c98',badge:'+25'},
    {name:'Двойной урон',bird:'sparrow',color:'#8bbcff',badge:'×2'}
  ];
  const boxSize=36;
  const atlasURL='winter-props.png';
  let atlas,coverage;
  function setSupport(p,mask){
    p.support=Arena.support(mask,p.x,p.size*(p.cell<3?.36:.27));
    if(p.cell>=3||p.atRest)p.y=p.support.y;
  }
  function settle(state,mask){
    for(const tree of state.trees)setSupport(tree,mask);
    for(const box of state.boxes){
      const previous=box.y,wasResting=box.atRest;
      setSupport(box,mask);
      if(wasResting&&box.y>previous+3){box.atRest=false;box.y=previous;box.vy=0}
    }
  }
  async function load(){
    atlas=await DuelActors.loadImage(atlasURL);
    const c=document.createElement('canvas');c.width=480;c.height=320;
    const g=c.getContext('2d');g.drawImage(atlas,0,0);
    coverage=g.getImageData(0,0,c.width,c.height).data;
  }
  function field(){return {boxes:[],trees:[],next:3+Math.random()*5}}
  function plant(state,players,mask,random=Math.random,count=3){
    const left=Math.min(...players.map(p=>p.x)),span=Math.abs(players[1].x-players[0].x);
    const slots=[.17,.35,.65,.83];
    for(let i=0;i<count;i++){
      const index=Math.floor(random()*slots.length),fraction=slots.splice(index,1)[0]+(random()-.5)*.064;
      const x=Math.round(left+span*fraction);
      state.trees.push({x,y:Arena.ground(mask,x),cell:3+i,size:82+random()*17,
        shear:0,bendSpeed:0,compression:0,impactAge:1});
    }
    settle(state,mask);
  }
  function landing(players,mask,random){
    const [a,b]=players[0].x<=players[1].x?players:[players[1],players[0]];
    // Each traversable column has one surface. Choose a ground point on the perpendicular bisector.
    const delta=x=>{const y=Arena.ground(mask,x);return Math.hypot(x-a.x,y-a.y)-Math.hypot(x-b.x,y-b.y)};
    let lastX=Math.ceil(a.x),last=delta(lastX),best=lastX,min=Math.abs(last);
    const crossings=[];
    for(let x=lastX+1;x<=Math.floor(b.x);x++){
      const value=delta(x);
      if(Math.abs(value)<min){best=x;min=Math.abs(value)}
      if(last===0||last*value<0)crossings.push(Math.abs(last)<=Math.abs(value)?lastX:x);
      lastX=x;last=value;
    }
    return crossings.length?crossings[Math.floor(random()*crossings.length)]:best;
  }
  function tick(state,dt,players,mask){
    for(const tree of state.trees){
      tree.impactAge+=dt;
      // A damped spring swings back past the resting pose.
      tree.bendSpeed+=(-120*tree.shear-7.5*tree.bendSpeed)*dt;tree.shear+=tree.bendSpeed*dt;
      tree.compression=Math.max(0,1-tree.impactAge/.24)*.13;
    }
    if(!state.boxes.length){
      state.next-=dt;if(state.next>0)return;
      const x=landing(players,mask,Math.random);
      state.boxes.push({x,y:Arena.ground(mask,x)-225,vy:9,cell:Math.floor(Math.random()*3),size:boxSize,
        atRest:false,squash:0,bounces:0});
      setSupport(state.boxes[0],mask);
      state.next=8+Math.random()*8;
    }
    const box=state.boxes[0],floor=box.support.y;
    box.squash=Math.max(0,box.squash-3.7*dt);
    if(box.atRest&&Math.abs(box.y-floor)<.1)return;
    box.atRest=false;box.y+=box.vy*dt+260*dt*dt;box.vy+=520*dt;
    if(box.y<floor)return;
    box.y=floor;box.bounces++;box.squash=Math.min(1,box.vy/340);box.vy=-Math.abs(box.vy)*.38;
    if(-box.vy<24){box.vy=0;box.atRest=true}
  }
  function pickup(state,actor,from,maxHp){
    const b=state.boxes[0];if(!b||!b.atRest||actor.x===from)return null;
    if(b.x<Math.min(actor.x,from)-12||b.x>Math.max(actor.x,from)+12||Math.abs(b.y-actor.y)>20)return null;
    state.boxes.pop();
    let badge=kinds[b.cell].badge,message;
    if(b.cell===0){actor.agility=(actor.agility||0)+1;message='Ловкость · +1 шаг и выше шанс уворота'}
    else if(b.cell===1){const before=actor.hp;actor.hp=Math.min(maxHp,before+25);badge='+'+(actor.hp-before);message=badge+' здоровья'}
    else{actor.doubleAttack=true;message='Следующий бросок ×2'}
    actor.boostBadge=badge;actor.boostColor=kinds[b.cell].color;return {cell:b.cell,message};
  }
  function target(state,actor,moves,maxHp){
    const b=state.boxes[0];
    if(!b?.atRest||!moves||(b.cell===2&&actor.doubleAttack)||(b.cell===1&&actor.hp>=maxHp))return null;
    return Math.abs(b.x-actor.x)<=moves*Arena.stride+11?b:null;
  }
  function frameOf(p){
    return p.cell<3?{sx:1+.22*p.squash,sy:1-.24*p.squash,shear:0}:
      {sx:1+p.compression*.4,sy:1-p.compression,shear:p.shear};
  }
  function tilt(p){
    return p.cell>=3||p.atRest?p.support.angle:p.support.angle*Arena.clamp(1-(p.support.y-p.y)/34,0,1);
  }
  function draw(ctx,state){
    for(const group of [state.trees,state.boxes])for(const p of group){
      const size=p.size,{sx,sy,shear}=frameOf(p);
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(tilt(p));ctx.transform(sx,0,-shear,sy,0,0);
      ctx.drawImage(atlas,p.cell%3*160,Math.floor(p.cell/3)*160,160,160,-size/2,-size*.97,size,size);ctx.restore();
    }
  }
  function overlaps(p,x,y){
    const size=p.size;
    const dx=x-p.x,dy=y-p.y;
    if(Math.abs(dx)>size*1.3+6||Math.abs(dy)>size*1.3+6)return false;
    const angle=tilt(p),cos=Math.cos(angle),sin=Math.sin(angle);
    const {sx,sy,shear}=frameOf(p),localY=(-dx*sin+dy*cos)/sy;
    const u=((dx*cos+dy*sin+shear*localY)/sx/size+.5)*160,v=(localY/size+.97)*160;
    const rad=4*160/size,ox=(p.cell%3)*160,oy=Math.floor(p.cell/3)*160;
    for(const [dx,dy] of [[0,0],[rad,0],[-rad,0],[0,rad],[0,-rad]]){
      const ix=Math.floor(u+dx),iy=Math.floor(v+dy);
      if(ix<0||ix>=160||iy<0||iy>=157)continue;
      if(iy>147&&Math.abs(ix-80)>(p.cell<3?52:17))continue;
      if(coverage[((oy+iy)*480+ox+ix)*4+3]>105)return true;
    }
    return false;
  }
  function sample(state,b){
    const box=state.boxes[0];
    if(box&&overlaps(box,b.x,b.y)){b.prop=box;return 'box'}
    for(const tree of state.trees){
      if(tree===b.lastTree){
        if(!overlaps(tree,b.x,b.y))b.clearance=(b.clearance||0)+1;else b.clearance=0;
        if(b.clearance<8)continue;
        b.lastTree=null;
      }
      if(overlaps(tree,b.x,b.y)){b.prop=tree;return 'tree'}
    }
    return '';
  }
  function rebound(b,random=Math.random){
    const tree=b.prop,speed=Math.max(105,Math.hypot(b.vx,b.vy)*(.83+.12*random()));
    const out=Math.atan2(-b.vy,-b.vx)+(random()-.5)*Math.PI*.89;
    const push=Math.sign(b.vx)||Math.sign(tree.x-b.x)||1;
    tree.bendSpeed=Arena.clamp(tree.bendSpeed+push*4.2,-5.2,5.2);tree.impactAge=0;
    b.vx=Math.cos(out)*speed;b.vy=Math.sin(out)*speed;b.dir=Math.sign(b.vx)||push;
    b.lastTree=tree;b.clearance=0;b.pause=.095;b.prop=null;b.hitCry=false;b.checkedDodge=false;b.dodged=false;
  }
  function aura(ctx,actor,age){
    if(age<0||age>1.05)return;
    const t=age/1.05;
    ctx.save();ctx.globalAlpha=1-t;ctx.fillStyle=actor.boostColor||'#ffde71';ctx.strokeStyle='#784a22';ctx.lineWidth=1;
    for(let i=0;i<8;i++){
      const angle=Math.PI*2*i/8,x=actor.x+Math.cos(angle)*(19+21*t),y=actor.y-48+Math.sin(angle)*(30+20*t)-t*18;
      ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x+2,y);ctx.lineTo(x,y+4);ctx.lineTo(x-2,y);ctx.closePath();ctx.fill();ctx.stroke();
    }
    ctx.font='900 16px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeText(actor.boostBadge||'×2',actor.x,actor.y-108-15*t);ctx.fillText(actor.boostBadge||'×2',actor.x,actor.y-108-15*t);ctx.restore();
  }
  return {kinds,atlasURL,load,field,plant,settle,tick,pickup,target,draw,sample,rebound,aura};
})();