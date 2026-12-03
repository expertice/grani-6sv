'use strict';
const Arena = (() => {
  const width=960, height=540, floor=519, gravity=590;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const actorMargin=45, spacing=72, stride=24;
  function generate(random=Math.random,stage=12,relief=1) {
    const mask=new Uint8Array(width*height);
    const ridge={x:width*(.475+.05*random()),top:201+18*random(),spread:69+22*random()};
    const shoulders=[.35,.65].map(at=>({x:(at+(random()-.5)*.05)*width,h:32+random()*43,w:40+random()*34}));
    const phase=random()*Math.PI*2;
    for(let x=0;x<width;x++){
      const base=441+8*Math.sin(x/118+phase)+4*Math.cos(x/49-phase);
      let surface=base-(base-ridge.top)*Math.exp(-((x-ridge.x)**2)/(2*ridge.spread**2));
      for(const hill of shoulders)surface-=hill.h*Math.exp(-((x-hill.x)**2)/(2*hill.w**2));
      const heightFactor=stage===1?.19:stage===2?.32:Math.min(1,.48+.065*(stage-3));
      surface=441+(surface-441)*Math.min(1.35,heightFactor*relief);
      for(let y=Math.round(surface);y<height;y++)mask[y*width+x]=1;
    }
    return mask;
  }
  function solid(mask,x,y){return x>=0&&x<width&&y>=0&&y<height&&mask[Math.floor(y)*width+Math.floor(x)]===1}
  function ground(mask,x,start=0){
    const col=clamp(Math.round(x),0,width-1);
    let y=clamp(Math.floor(start),0,floor);while(y<floor&&!solid(mask,col,y))y++;
    return y;
  }
  // Match a sprite's painted footprint to the snow, including a freshly cut crater.
  function support(mask,x,halfWidth){
    const left=ground(mask,x-halfWidth),right=ground(mask,x+halfWidth);
    const angle=Math.atan2(right-left,halfWidth*2),cos=Math.cos(angle),sin=Math.sin(angle);
    let y=ground(mask,x);
    for(let i=-2;i<=2;i++){
      const along=i*halfWidth/2;
      y=Math.max(y,ground(mask,x+along*cos)-along*sin);
    }
    return {y:y+1.6,angle,cos,sin};
  }
  function crater(mask,cx,cy,radius){
    for(let y=Math.max(0,Math.floor(cy-radius));y<=Math.min(floor-1,Math.ceil(cy+radius));y++){
      const dx=Math.sqrt(Math.max(0,radius**2-(y-cy)**2));
      mask.fill(0,y*width+Math.max(0,Math.ceil(cx-dx)),y*width+Math.min(width,Math.floor(cx+dx)+1));
    }
  }
  function walk(mask,actor,dir,other,limit=stride){
    let moved=0;
    for(let i=0;i<limit;i++){
      const x=clamp(actor.x+dir,actorMargin,width-actorMargin);
      if((x-actor.x)*dir<=0)break;
      const gap=Math.abs(x-other.x);
      if(gap<spacing&&gap<Math.abs(actor.x-other.x)){
        // A pinned player can make room by stepping back into the arena.
        const nearEdge=dir>0?actor.x<actorMargin+stride:actor.x>width-actorMargin-stride;
        const continuing=actor.escapeDir===dir&&dir*(width/2-actor.x)>0;
        if(!nearEdge&&!continuing)break;
        const pushed=x+dir*spacing;
        if(pushed<actorMargin||pushed>width-actorMargin)break;
        other.y=surface(mask,pushed,other.y-4);other.x=pushed;actor.escapeDir=dir;
      }else actor.escapeDir=0;
      actor.y=surface(mask,x,actor.y-4);actor.x=x;moved++;
    }
    return moved;
  }
  function surface(mask,x,footY){
    const column=clamp(Math.round(x),0,width-1);
    let y=clamp(Math.floor(footY),0,floor);
    if(!solid(mask,column,y))return ground(mask,column,y);
    while(y>0&&solid(mask,column,y-1))y--;
    return y;
  }
  function grade(mask,actor){
    const reach=12;
    return (surface(mask,actor.x+reach,actor.y)-surface(mask,actor.x-reach,actor.y))/(2*reach);
  }
  const slideGrade=.13;
  function fall(mask,actor,shot){
    const slope=grade(mask,actor),down=Math.abs(slope)>=slideGrade?Math.sign(slope):0;
    return {speed:down?down*(40+.8*shot.power):shot.dir*(38+1.45*shot.power),
      downhill:down,time:0,stopped:false,rest:0,done:false};
  }
  function slide(mask,actor,other,state,dt){
    const count=Math.ceil(dt*120);
    for(let i=0;i<count&&!state.stopped;i++){
      const step=dt/count,slope=grade(mask,actor),steep=Math.abs(slope)>=slideGrade;
      const downhill=steep?Math.sign(slope):0;
      if(downhill&&state.downhill&&downhill!==state.downhill){state.stopped=true;break}
      if(downhill)state.downhill=downhill;
      const gravity=steep?390*slope/(1+slope*slope):0;
      const friction=(steep?29:122)*step,accelerated=state.speed+gravity*step;
      state.speed=Math.sign(accelerated)*Math.min(220,Math.max(0,Math.abs(accelerated)-friction));
      const nextX=clamp(actor.x+state.speed*step,actorMargin,width-actorMargin),nextY=surface(mask,nextX,actor.y);
      if((Math.abs(nextX-other.x)<spacing&&Math.abs(nextX-other.x)<Math.abs(actor.x-other.x))||nextY<actor.y-5||Math.abs(nextX-actor.x)<.0001){
        state.stopped=true;break;
      }
      actor.x=nextX;actor.y=nextY;
    }
  }
  function dodgeChance(speed){return clamp(.10+(speed-4)*.03,.02,.40)}
  function throwDirection(actor,other,angle){
    const toward=other.x>=actor.x?1:-1;
    return toward*(Math.abs(angle)>90?-1:1);
  }
  function shot(actor,other,angle,power,origin){
    const toward=other.x>=actor.x?1:-1,dir=throwDirection(actor,other,angle);
    const rad=angle*Math.PI/180,speed=210+5.25*power;
    const hand=actor.launch?.[power>=95?'throw_strong':'throw']??{x:51,y:73};
    return {x:origin?.x??(actor.x+dir*hand.x),y:origin?.y??(actor.y-hand.y),
      vx:toward*speed*Math.cos(rad),vy:-speed*Math.sin(rad),power,dir};
  }
  function makeFlyers(mask,random=Math.random){
    const lanes=[
      [62,307,286,42,6,'sparrow'],[653,898,258,54,7,'sparrow'],
      [56,904,157,86,8,'crow'],[42,918,80,138,9,'gull']
    ];
    return lanes.map((lane,i)=>laneBird(mask,lane,i<2?.26+.42*random():random(),random));
  }
  function laneBird(mask,lane,start,random){
    const [left,right,height,speed,amplitude,species]=lane;
    const f={left,right,altitude:height,speed,amplitude,species,r:SnowBirds.types[species].r,state:'flying',age:0,fear:0,facing:1,roll:0,
      offset:(start+(random()<.5?0:1))*(right-left),phase:random()*Math.PI*2,wave:185+random()*75,pitch:0};
    for(let x=Math.floor(left);x<=right;x++)f.altitude=Math.min(f.altitude,ground(mask,x)-f.r-amplitude-5);
    Object.assign(f,flyPosition(f,0));f.facing=Math.sign(f.vx)||1;return f;
  }
  function birdFromBox(mask,box,species,random=Math.random){
    const startX=box.x,dir=startX<width*.3?1:startX>width*.7?-1:random()<.5?-1:1;
    const anchor=clamp(startX+dir*(95+random()*55),130,width-130);
    const [alt,speed,amplitude]=species==='gull'?[80,138,9]:species==='crow'?[157,86,8]:[291,48,6];
    const f=laneBird(mask,[anchor-118,anchor+118,alt,speed,amplitude,species],.5,random);
    f.x=startX;f.y=box.y-21;f.facing=dir;f.pitch=-.8;f.state='returning';
    f.route=flightRoute(mask,f,{x:anchor,y:f.altitude+amplitude*Math.sin(anchor*2*Math.PI/f.wave+f.phase)},true);
    return f;
  }
  function flyPosition(f,time){
    // Round each reversal over a short distance, preserving cruise speed between the turns.
    const span=f.right-f.left,period=2*span,travel=((f.offset+time*f.speed)%period+period)%period;
    const sign=travel<span?1:-1,u=sign>0?travel:period-travel,turn=14;
    const near=Math.min(u,span-u);
    let at=u,speed=f.speed;
    if(near<turn){
      const offset=turn/2+near*near/(2*turn);
      at=u<span/2?offset:span-offset;speed*=near/turn;
    }
    const x=f.left+at;
    return {x,y:f.altitude+f.amplitude*Math.sin(x*2*Math.PI/f.wave+f.phase),vx:sign*speed};
  }
  function dropFlyer(f,ball,time,offender,dueTurn){
    Object.assign(f,flyPosition(f,time));f.facing=Math.sign(f.vx)||f.facing;f.state='falling';f.age=0;f.fear=0;f.roll=0;
    f.offender=offender;f.dueTurn=dueTurn;
    f.vx=f.vx*.16+ball.vx*.036;f.vy=31;
    f.spin=(ball.dir||1)*({sparrow:19,crow:15,gull:12}[f.species]);
  }
  // Plan a short flight above the actual snow between the lift-off and the destination.
  function flightRoute(mask,f,to,lift){
    const head={x:f.x,y:lift?Math.min(f.y-38,ground(mask,f.x)-f.r-16):f.y};
    const nodes=[head],count=Math.max(1,Math.ceil(Math.abs(to.x-head.x)/8));
    for(let i=1;i<count;i++){
      const u=i/count,x=head.x+(to.x-head.x)*u;
      nodes.push({x,y:Math.min(head.y+(to.y-head.y)*u,ground(mask,x)-f.r-12)});
    }
    nodes.push(to);
    function visible(a,b){
      const samples=Math.ceil(Math.abs(b.x-a.x)/4);
      for(let j=1;j<samples;j++){const u=j/samples,x=a.x+(b.x-a.x)*u;
        if(a.y+(b.y-a.y)*u>ground(mask,x)-f.r-3)return false;
      }return true;
    }
    const route=lift?[head]:[];let at=0;
    while(at<nodes.length-1){
      let next=nodes.length-1;while(next>at+1&&!visible(nodes[at],nodes[next]))next--;
      route.push(nodes[next]);at=next;
    }
    return route;
  }
  function followRoute(f,dt){
    if(f.state==='revenge'&&f.age<.32)return false;
    let budget=f.speed*dt;
    while(f.route.length){
      const p=f.route[0],dx=p.x-f.x,dy=p.y-f.y,d=Math.hypot(dx,dy);
      if(d>.001){
        if(Math.abs(dx)>.01)f.facing=Math.sign(dx);
        const pitch=clamp(Math.atan2(dy,Math.abs(dx)),-.92,.92);
        f.pitch+=(pitch-f.pitch)*(1-Math.exp(-dt*12));
      }
      if(d>budget){f.x+=dx*budget/d;f.y+=dy*budget/d;return false}
      f.x=p.x;f.y=p.y;budget-=d;f.route.shift();
    }return true;
  }
  function retaliate(mask,f,actor){
    f.state='revenge';f.age=0;f.pitch=0;f.route=flightRoute(mask,f,{x:actor.x,y:actor.y-57},true);
  }
  function pursue(mask,f,actor,dt){
    const to={x:actor.x,y:actor.y-57};
    const end=f.route[f.route.length-1];
    if(!end||Math.hypot(end.x-to.x,end.y-to.y)>4){
      const lift=f.y>ground(mask,f.x)-f.r-10;
      f.route=flightRoute(mask,f,to,lift);
    }
    return followRoute(f,dt)&&Math.hypot(f.x-to.x,f.y-to.y)<=4;
  }
  function returnToLane(mask,f){
    const x=clamp(f.x,f.left+14,f.right-14);
    f.state='returning';f.age=0;f.route=flightRoute(mask,f,{x,y:f.altitude+f.amplitude*Math.sin(x*2*Math.PI/f.wave+f.phase)},false);
    f.offender=null;f.dueTurn=null;
  }
  function updateFlyers(flyers,mask,time,dt,onLand){
    for(const f of flyers){
      f.age+=dt;f.fear=Math.max(0,f.fear-dt);
      if(f.state==='flying'){Object.assign(f,flyPosition(f,time));f.facing=Math.sign(f.vx)||f.facing;continue}
      if(f.state==='revenge')continue;
      if(f.state==='returning'){
        if(followRoute(f,dt)){
          const span=f.right-f.left,period=2*span;
          const along=f.facing>0?f.x-f.left:period-(f.x-f.left);
          f.offset=((along-time*f.speed)%period+period)%period;
          f.state='flying';f.age=0;f.pitch=0;Object.assign(f,flyPosition(f,time));
        }continue;
      }
      if(f.state==='landed'){
        if(solid(mask,f.x,f.y+f.r)||f.y+f.r>=floor)continue;
        f.state='falling';f.age=0;f.vx=0;f.vy=0;
      }
      const steps=Math.ceil(dt*120);
      for(let i=0;i<steps;i++){
        const d=dt/steps;
        f.x=clamp(f.x+f.vx*d,f.r,width-f.r);f.vx*=Math.exp(-5*d);f.y+=f.vy*d+255*d*d;
        f.vy+=510*d;f.roll+=f.spin*d;
        if(solid(mask,f.x,f.y+f.r)||f.y+f.r>=floor){
          f.y=surface(mask,f.x,f.y+f.r)-f.r+2;f.state='landed';f.age=0;
          onLand?.(f);break;
        }
      }
    }
  }
  // Look ahead only along the current live throw. Terrain cuts the line of approach short.
  function warnOfSnowball(mask,ball,flyers,time,target){
    let actorAlarm=false;
    for(let i=1;i<=8;i++){
      const ahead=i*.04,x=ball.x+ball.vx*ahead,y=ball.y+ball.vy*ahead+gravity*ahead*ahead/2;
      if(solid(mask,x,y)||x<0||x>width)break;
      for(const f of flyers){
        if(f.state!=='flying')continue;
        const p=flyPosition(f,time+ahead),near=SnowBirds.types[f.species].size*.55+15;
        if(Math.hypot(p.x-x,p.y-y)<near){f.fear=.32;f.threatDir=Math.sign(ball.x-f.x)||1}
      }
      if(target&&Math.hypot(target.x-x,target.y-65-y)<42)actorAlarm=true;
    }
    return actorAlarm;
  }
  function advance(mask,b,op,dt,flyers=null,startTime=0,props=null){
    if(b.pause>0){const held=Math.min(b.pause,dt);b.pause-=held;dt-=held;startTime+=held;if(!dt)return ''}
    const count=Math.ceil(dt*Math.max(Math.abs(b.vx),Math.abs(b.vy),100)/2);
    for(let i=0;i<count;i++){
      const d=dt/count,oldX=b.x,oldY=b.y;b.x+=b.vx*d;b.y+=b.vy*d+gravity*d*d/2;b.vy+=gravity*d;
      if(props){const event=props(b,d,oldX,oldY,startTime+(i+1)*d);if(event)return event}
      if(flyers){
        const time=startTime+(i+1)*d;
        for(const f of flyers){
          if(f.state!=='flying')continue;
          const reach=SnowBirds.types[f.species].size+7;
          if(b.x<f.left-reach||b.x>f.right+reach||Math.abs(b.y-f.altitude)>f.amplitude+reach)continue;
          const p=flyPosition(f,time);
          if(SnowBirds.touches(f,p,time,b.x,b.y)){
            b.flyer=f;b.hitTime=time;return 'flyer';
          }
        }
      }
      if(!b.dodged&&((b.x-op.x)/20)**2+((b.y-(op.y-54))/55)**2<=1){
        b.hitTime=startTime+(i+1)*d;return 'hit';
      }
      if(solid(mask,b.x,b.y)||solid(mask,b.x,b.y+3)){
        if(!b.press)return 'snow';
        b.inSnow=(b.inSnow||0)+Math.hypot(b.x-oldX,b.y-oldY);
        if(b.inSnow>stride/2)return 'snow';
      }else if(b.inSnow){b.press=false;b.inSnow=0}
      if(b.x<-25||b.x>width+25||b.y>height+20)return 'out';
    }return '';
  }
  // Probe the same moving silhouettes, snow mask and player capsule as the live shot.
  function upcomingContact(mask,ball,target,flyers,time,props=null){
    const probe={...ball};
    const kind=advance(mask,probe,target,.18,flyers,time,props);
    if(kind!=='hit'&&kind!=='flyer')return null;
    return {kind,x:probe.x,lead:probe.hitTime-time,species:probe.flyer?.species};
  }
  const botLevels={
    easy:{angleStep:8,powerStep:7,scatterAngle:19,scatterPower:24,noise:21,walkChance:.30,maxWalk:1},
    normal:{angleStep:4,powerStep:3,scatterAngle:8,scatterPower:10,noise:9,walkChance:.54,maxWalk:3},
    hard:{angleStep:3,powerStep:2,scatterAngle:2,scatterPower:3,noise:2,walkChance:.65,maxWalk:3}
  };
  function aimBot(mask,actor,other,random=Math.random,level='normal',props=null,_legacyStage=5,now=0){
    const cfg=botLevels[level]||botLevels.normal;
    const maxPower=actor.wet?80:100;
    let best={angle:42,power:74},bestCost=Infinity;
    for(let a=22;a<=70;a+=cfg.angleStep){for(let p=30;p<=maxPower;p+=cfg.powerStep){
      const b=shot(actor,other,a,p);b.press=actor.prize==='press';let nearest=Infinity,event='';
      for(let k=0;k<200&&!event;k++){
        event=advance(mask,b,other,.025,null,now+k*.025,props);
        nearest=Math.min(nearest,Math.hypot(b.x-other.x,(b.y-other.y+52)*1.25));
      }
      const cost=(event==='hit'?-80:0)+nearest+.04*Math.abs(a-42)+random()*cfg.noise;
      if(cost<bestCost){best={angle:a,power:p};bestCost=cost}
    }}
    return {angle:clamp(best.angle+(random()-.5)*cfg.scatterAngle,8,78),power:clamp(best.power+(random()-.5)*cfg.scatterPower,12,maxPower)};
  }
  return {width,height,floor,gravity,warnOfSnowball,clamp,generate,solid,ground,support,surface,stride,walk,crater,grade,fall,slide,dodgeChance,throwDirection,shot,advance,upcomingContact,aimBot,makeFlyers,birdFromBox,flyPosition,dropFlyer,updateFlyers,retaliate,pursue,followRoute,returnToLane,botLevels};
})();

// Keep published match links opening the current court. The bird gallery and the current
// court also use Arena and retain their own entry points.
if (typeof document !== 'undefined' && document.querySelector('main > header details.settings') &&
    document.getElementById('assets') && document.getElementById('field')) {
  const match = new URL('play.html', location.href);
  match.search = location.search;
  match.hash = location.hash;
  location.replace(match.href);
}
