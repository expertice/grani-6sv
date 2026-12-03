'use strict';
(() => {
  const get=id=>document.getElementById(id);
  const canvas=get('field'), ctx=canvas.getContext('2d');
  const ink=document.createElement('canvas');ink.width=Arena.width;ink.height=Arena.height;
  const snowCtx=ink.getContext('2d'), images={};
  const badge=(name)=>'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"></use></svg>';
  const venue=get('venue'),result=get('result'),briefing=get('briefing');
  const stats=Club.stats,wins=[0,0];
  const W=Arena.width,H=Arena.height;
  let stage=Club.data.stage,fieldItems=[],botPrize=null,turnNoticeUntil=0,displayedSteps='';
  MouthSounds.bind(get('sound'));
  const controls=['left','right','angle','power','throw'];
  let ready=false,mask,players=[],turn=0,moves=0,mode='loading',clock=0,round=0,seedPlace='1';
  let activeShot=null,ball=null,trail=[],particles=[],drag=null,winner=null,releaseDone=false;
  let previousTime=0,thrownAt=0,impactAt=0,lastImpact='',lastAim=[38,76];
const camera={width:1,height:1,dpr:1,x:W/2,y:H/2,zoom:1,view:'play'};
  const touches=new Map();
  let focus=null,track=[],ghosts=[[],[]],sampleAt=0,pinch=null;
  const RELEASE=25/30;
  const windupFor=power=>RELEASE*Math.sqrt(power>=68?.52:.26);
  const pauseBeforeRise=.12;
  const smooth=t=>{t=Arena.clamp(t,0,1);return t*t*(3-2*t)};
  const mini=get('mini'), miniCtx=mini.getContext('2d');
  let evade=null,hoverAim=false,hoverBlocked=false,mapGround=[],mapKey='';
  let walking=null,botSteps=null,turnNumber=0,elapsed=0,defeated=null,noticeUntil=0;
  let difficulty='normal';
  const levels={easy:'Лёгкий',normal:'Обычный',hard:'Сложный'};
  try{const saved=localStorage.getItem('snow226-bot-level-v1');if(Object.hasOwn(levels,saved))difficulty=saved}catch{}
  const rosterDifficulty=get('rosterDifficulty');
  const knob=get('levelKnob'),levelKeys=Object.keys(levels);
  const levelStops=Array.from(venue.querySelectorAll('[data-setting]'));
  const terrainLevels={
    easy:{label:'Лёгкая', relief:.6, offset:-2, note:'Низкие сугробы. Птицы и помехи появляются позже.'},
    normal:{label:'Обычная', relief:1, offset:0, note:'Сугробы растут постепенно. Новые помехи открываются по ходу серии.'},
    hard:{label:'Сложная', relief:1.35, offset:2, note:'Высокие сугробы. После первого уровня птицы и помехи появятся раньше.'}
  };
  let course='normal', draftCourse=course, fieldStage=1, pendingField=null;
  try {
    const saved=localStorage.getItem('snow226-course-v1');
    if(Object.hasOwn(terrainLevels,saved))course=draftCourse=saved;
  } catch {}
  rosterDifficulty.value=difficulty;
  rosterDifficulty.onchange=()=>{
    difficulty=rosterDifficulty.value;
    try{localStorage.setItem('snow226-bot-level-v1',difficulty)}catch{}
  };
  function canReshape(){
    return (mode==='aim'||mode==='bot')&&!ball&&!players.some(a=>a.fall)&&
      !flyers.some(f=>f.offender!=null&&['falling','landed','revenge'].includes(f.state));
  }
  function showFieldBadge(){
    get('courseLabel').textContent=terrainLevels[course].label;
    const label='Уровень '+stage+' · '+terrainLevels[course].label+' сложность площадки';
    get('openVenue').title=label;
    get('openVenue').setAttribute('aria-label',label);
  }
  function showDifficulty(){
    const index=levelKeys.indexOf(draftCourse),profile=terrainLevels[draftCourse];
    knob.style.setProperty('--angle',((index-1)*65)+'deg');
    knob.setAttribute('aria-valuenow',String(index+1));
    knob.setAttribute('aria-valuetext',profile.label);
    get('courseNote').textContent=profile.note+(ready&&!canReshape()?' Площадка сменится по завершении действия.':'');
    showFieldBadge();
    for(const button of levelStops)button.setAttribute('aria-pressed',String(button.dataset.setting===draftCourse));
  }
  function changeDifficulty(value){
    if(!Object.hasOwn(terrainLevels,value))return;
    draftCourse=value;
    showDifficulty();
  }
  for(const button of levelStops)button.onclick=()=>changeDifficulty(button.dataset.setting);
  function nudgeLevel(delta){changeDifficulty(levelKeys[Math.max(0,Math.min(2,levelKeys.indexOf(draftCourse)+delta))])}
  knob.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowDown','ArrowUp','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Home'||e.key==='End')changeDifficulty(levelKeys[e.key==='Home'?0:2]);
    else nudgeLevel(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1);
  });
  let dialPointer=null;
  function turnDial(e){
    const rect=knob.getBoundingClientRect();
    const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
    if(Math.hypot(x,y)<rect.width*.12)return;
    const angle=Math.atan2(x,-y)*180/Math.PI;
    changeDifficulty(levelKeys[angle<-32?0:angle>32?2:1]);
  }
  knob.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    dialPointer=e.pointerId;knob.setPointerCapture(e.pointerId);turnDial(e);
  });
  knob.addEventListener('pointermove',e=>{if(e.pointerId===dialPointer)turnDial(e)});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])knob.addEventListener(event,e=>{if(e.pointerId===dialPointer)dialPointer=null});
  let lastWheel=-Infinity;
  knob.addEventListener('wheel',e=>{
    e.preventDefault();if(!e.deltaY||e.timeStamp-lastWheel<160)return;
    lastWheel=e.timeStamp;nudgeLevel(Math.sign(-e.deltaY));
  },{passive:false});
  showDifficulty();
  let flyers=[],flightTime=0,gifts=SnowGifts.field(),actionCam=null;
  let miniProjection=null;
  const miniBase=document.createElement('canvas'),miniBaseCtx=miniBase.getContext('2d');
  function sizeCamera(){
    const rect=canvas.getBoundingClientRect();
    camera.width=Math.max(1,rect.width);camera.height=Math.max(1,rect.height);
    camera.dpr=Math.min(window.devicePixelRatio||1,2.5);
    canvas.width=Math.round(camera.width*camera.dpr);canvas.height=Math.round(camera.height*camera.dpr);
    if(players.length){clearGesture(true);setCamera('play');follow(1,true)}
  }
  function screen(x,y){
    return {x:(x-camera.x)*camera.zoom+camera.width/2,y:(y-camera.y)*camera.zoom+camera.height/2};
  }
  function world(p){
    return {x:camera.x+(p.x-camera.width/2)/camera.zoom,y:camera.y+(p.y-camera.height/2)/camera.zoom};
  }
  function nearZoom(){
    const fraction=camera.width>camera.height?0.55:0.39;
    return Math.max(camera.width/W,Arena.clamp(camera.height*fraction,105,235)/105);
  }
  function wideZoom(){return Math.min(camera.width/W,camera.height/H)}
  function bound(v,lo,hi){return lo>hi?(lo+hi)/2:Arena.clamp(v,lo,hi)}
  function setCamera(view){
    camera.view=view;
    get('overview').setAttribute('aria-pressed',String(view==='wide'));
    get('homeView').setAttribute('aria-pressed',String(view==='play'));
  }
  function grabRadius(zoom){return Math.max(28,Math.min(40*zoom,camera.width*.14))}
  function reactionFrame(f,a){
    // Use the ordinary impact zoom so a manual overview cannot turn a distant chase into a cutscene.
    const z=nearZoom()*.91,pad=SnowBirds.types[f.species].size*.55+8;
    const left=Math.min(f.x-pad,a.x-35),right=Math.max(f.x+pad,a.x+35);
    let top=Math.min(f.y-pad,a.y-119);
    for(let x=Math.min(f.x,a.x);x<=Math.max(f.x,a.x);x+=8)top=Math.min(top,Arena.ground(mask,x)-f.r-40);
    const bottom=Math.max(a.y+12,Arena.ground(mask,f.x)+12);
    if((right-left)*z>camera.width-8||(bottom-top)*z>camera.height-8)return null;
    return {x:(left+right)/2,y:(top+bottom)/2};
  }
  function follow(dt,snap=false){
    if(camera.view==='free')return;
    const w=camera.width,h=camera.height,actor=players[turn],dir=Math.sign(players[1-turn].x-actor.x)||1;
    let z=nearZoom(),x,y;
    if(camera.view==='wide'){z=wideZoom();x=W/2;y=H/2}
    else if(drag?.kind==='pull'){
      z=drag.zoom;
      const dx=drag.point.x-drag.start.x,dy=drag.point.y-drag.start.y;
      const edgeX=Math.max(0,1-Math.min(drag.start.x,w-drag.start.x)/(w*.25));
      const edgeY=Math.max(0,1-Math.min(drag.start.y,h-drag.start.y)/(h*.18));
      const recenterX=(actor.x-drag.camX)*edgeX,recenterY=(actor.y-54-drag.camY)*edgeY;
      x=drag.camX+recenterX+Arena.clamp(dx*.65,-w*.23,w*.23)/z;
      y=drag.camY+recenterY+Arena.clamp(dy*.55,-h*.20,h*.20)/z;
    }else if(ball){
      z=Math.max(w/W,nearZoom()*.69);
      x=ball.x+ball.vx*.12;y=ball.y+ball.vy*.10;
    }else if(focus){
      z=nearZoom()*.91;x=focus.x;y=focus.y-(focus.pair?0:h*.10/z);
    }else{
      x=actor.x+dir*grabRadius(z)/z;y=actor.y-h*.26/z;
    }
    const halfW=w/2/z,halfH=h/2/z;
    if(camera.view!=='wide'&&drag?.kind!=='pull'){
      if(ball||focus)x=bound(x,halfW,W-halfW);
      y=bound(y,(ball||focus)?-230+halfH:halfH,H-halfH);
    }
    const blend=snap?1:1-Math.exp(-dt*(ball?9.5:5.8));
    camera.zoom+=(z-camera.zoom)*blend;
    camera.x+=(x-camera.x)*blend;camera.y+=(y-camera.y)*blend;
    // Keep a fast projectile inside the frame even while the camera is changing scale.
    if(ball&&camera.view==='play'){
      const dx=w*.39/camera.zoom,dy=h*.38/camera.zoom;
      camera.x=Arena.clamp(camera.x,ball.x-dx,ball.x+dx);
      camera.y=Arena.clamp(camera.y,ball.y-dy,ball.y+dy);
    }
  }
  function clampFree(){
    const hh=camera.height/(2*camera.zoom);
    camera.x=bound(camera.x,0,W);camera.y=bound(camera.y,hh-230,H-hh);
  }
  const setStatus=s=>{if(get('status').textContent!==s)get('status').textContent=s};
  function showInputs(){if(players[0]?.wet&&+get('power').value>80)get('power').value=80;get('degrees').value=get('angle').value+'°';get('percent').value=get('power').value+'%';get('throw').disabled=mode!=='aim'||turn!==0||Number(get('power').value)<=0}
  function strideCount(a){return stats[a.id].speed+(a.agility||0)}
  function evadeChance(a){return Math.min(.65,stats[a.id].dodge+.1*(a.agility||0))}
  const sampleProps=(b,dt,oldX,oldY,t)=>FieldKit.probe(fieldItems,b,dt,oldX,oldY,t)||SnowGifts.sample(gifts,b);
  function updateHud(){
    if(!players.length)return;
    const playerTurn=mode==='aim'&&turn===0;
    get('overview').disabled=get('homeView').disabled=!ready||mode==='won';
    for(const id of controls)get(id).disabled=!playerTurn||(['left','right'].includes(id)&&moves===0);
    for(const [i,prefix] of ['p','e'].entries()){
      const a=players[i];get(prefix+'Name').textContent='Игрок-'+(i+1);get(prefix+'Portrait').src=(images[a.id+'-portrait']||images[a.id+'-hero']).src;
      get(prefix+'Portrait').closest('.team').dataset.armed=String(Boolean(a.doubleAttack));
      get(prefix+'Bar').max=stats[a.id].health;get(prefix+'Bar').value=a.hp;get(prefix+'Hp').textContent=a.hp;
    }
    get('round').textContent=round;get('stage').textContent=stage;
    get('seriesScore').textContent=wins.join(' : ');
    const total=strideCount(players[turn]);
    get('steps').textContent=mode==='won'?'':'Шаги '+moves+'/'+total;
    get('steps').title='Шанс уворота '+Math.round(100*evadeChance(players[turn]))+'%';
    get('openBotRoster').disabled=get('openRoster').disabled=mode==='won';
    get('throw').disabled=!playerTurn||Number(get('power').value)<=0;
    get('fine').disabled=!playerTurn;
    if(!playerTurn)closeAim();
    const key=moves+'/'+total;
    if(displayedSteps!==key){
      displayedSteps=key;
      const soles=get('soles');soles.replaceChildren();
      for(let i=0;i<Math.min(5,total);i++){
        const token=document.createElement('span');token.innerHTML=badge('foot');
        token.classList.toggle('spent',i>=moves);soles.append(token);
      }
      if(total>5)soles.append(' '+moves);
    }
  }
  function paintSnow(){
    const im=snowCtx.createImageData(W,H),v=im.data,dusk=seedPlace==='2';
    for(let x=0;x<W;x++){let depth=0;for(let y=0;y<H;y++){
      const n=y*W+x;if(!mask[n]){depth=0;continue}depth++;
      const h=Math.min(depth/58,1),grain=(Math.sin(x*.021+y*.08)+Math.cos(x*.054-y*.05))*2.2;
      const col=depth<=3?(dusk?[239,232,253]:[253,255,255]):(dusk?[207-39*h,211-31*h,236-16*h]:[229-49*h,245-37*h,249-20*h]);
      const k=n*4;v[k]=col[0]+grain;v[k+1]=col[1]+grain;v[k+2]=col[2]+grain;v[k+3]=255;
    }}
    snowCtx.putImageData(im,0,0);
    mapGround=[];for(let x=0;x<=W;x+=6)mapGround.push({x,y:Arena.ground(mask,x)});mapKey='';
  }
  function buildField(){
    const profile=terrainLevels[course];
    fieldStage=stage===1?1:Math.max(1,stage+profile.offset);
    mask=Arena.generate(Math.random,stage,profile.relief);
    paintSnow();flightTime=0;guideCacheKey='';
    for(const actor of players)actor.y=Arena.ground(mask,actor.x);
    flyers=fieldStage<5?[]:Arena.makeFlyers(mask).filter((f,i)=>i===0||(i===2&&fieldStage>=6)||(i===3&&fieldStage>=7)||(i===1&&fieldStage>=10));
    gifts=SnowGifts.field();
    if(fieldStage>=4)SnowGifts.plant(gifts,players,mask,Math.random,Math.min(3,fieldStage-3));
    fieldItems=FieldKit.place(fieldStage,mask,gifts.trees);
  }
  function applyFieldSelection(){
    const choice=pendingField;
    if(!choice)return;
    pendingField=null;
    course=choice.course;
    seedPlace=choice.place;
    if(choice.stage!==null){stage=choice.stage;Club.data.stage=stage;Club.save()}
    try{localStorage.setItem('snow226-course-v1',course)}catch{}
    showFieldBadge();
  }
  function reshape(){
    applyFieldSelection();buildField();
    actionCam=null;focus=null;ghosts=[[],[]];track=[];botSteps=null;
    updateHud();follow(1,true);introduceField();
    setStatus('Уровень '+stage+' · '+terrainLevels[course].label+' площадка');
  }
  function introduceField(){
    for(const p of gifts.trees)Club.discover('tree'+(p.cell-3));
    for(const b of flyers)Club.discover(b.species);
    for(const p of fieldItems)Club.discover(p.id);
  }
  function startRound(deferHelp=false){
    if(!ready)return;actionCam=null;MouthSounds.stop();clearGesture(false);walking=null;botSteps=null;turnNumber=0;defeated=null;noticeUntil=0;get('birdNews').hidden=true;evade=null;hoverAim=false;focus=null;ghosts=[[],[]];track=[];ball=null;trail=[];particles=[];winner=null;activeShot=null;round++;
    stage=Club.data.stage;applyFieldSelection();showFieldBadge();
    players=[Club.data.hero,Club.botHero()].map((n,i)=>({id:n,hp:stats[n].health,x:i?798:160,launch:DuelActors.launch(n),skip:0}));
    players[0].prize=Club.data.prize;players[1].prize=botPrize;botPrize=null;
    buildField();
    if(get('result').open)get('result').close();lastAim=[38,76];beginTurn(0);follow(1,true);
    if(!deferHelp)introduceField();
  }
  function beginTurn(index){
    if(!(drag?.kind==='pan'&&drag.active)&&!pinch){clearGesture(false);setCamera('play')}
    focus=null;evade=null;hoverAim=false;
    turn=index;turnNumber++;moves=0;clock=0;activeShot=null;trail=[];walking=null;botSteps=null;
    resolveTurnStart();
  }
  function resolveTurnStart(){
    clock=0;focus=null;
    const actor=players[turn];
    if(actor.skip>0){actor.skip--;skipTurn();return}
    if(actor.fall||actor.throwPose){mode='recover';setStatus('№ '+actor.id+' поднимается');updateHud();return}
    mode=turn?'bot':'aim';moves=Math.max(1,strideCount(actor)-(actor.boot?1:0));actor.boot=false;
    if(!turn){get('angle').value=lastAim[0];get('power').value=lastAim[1];showInputs()}
    setStatus(turn?'Соперник целится':stage===1&&turnNumber===1?'Ведите палец от героя в сторону броска':'Ваш ход');
    const banner=get('turnBanner');
    banner.textContent=(turnNumber===1?'Раунд '+round+' · ':'')+(turn?'Ход соперника':'Ваш ход');
    banner.classList.toggle('away',Boolean(turn));banner.hidden=false;turnNoticeUntil=elapsed+1.15;
    updateHud();
  }
  function skipTurn(){
    clearGesture(false);walking=null;botSteps=null;activeShot=null;mode='skip';clock=0;focus=null;moves=0;
    setStatus('Игрок-'+(turn+1)+' пропускает ход');updateHud();
  }
  function startStep(direction){
    if(!moves||walking)return false;
    const a=players[turn],other=players[1-turn],test={...a};
    if(!Arena.walk(mask,test,direction,{...other},1))return false;
    const facing=Math.sign(other.x-a.x)||1,clip=direction===facing?'step_forward':'step_back';
    walking={direction,facing,clip,time:0,advanced:0,end:DuelActors.clips[clip],length:DuelActors.pose(a.id,clip,DuelActors.clips[clip]).world.root.x};
    moves--;mode='walk';setCamera('play');setStatus(turn?'Соперник делает шаг':'Шаг');updateHud();return true;
  }
  function animateStep(dt){
    const w=walking,a=players[turn];w.time=Math.min(w.end/30,w.time+dt);
    const root=DuelActors.pose(a.id,w.clip,w.time*30).world.root.x;
    const desired=Math.round(Arena.stride*Arena.clamp(root/w.length,0,1)),n=desired-w.advanced;
    if(n>0){
      const from=a.x;Arena.walk(mask,a,w.direction,players[1-turn],n);w.advanced=desired;
      const taken=SnowGifts.pickup(gifts,a,from,stats[a.id].health);
      if(taken){
        if(taken.cell===0)moves++;
        a.boostAt=elapsed;playAt('boost',a.x);birdNotice('Игрок-'+(turn+1)+' · '+taken.message,1.8);updateHud();
      }
    }
    if(w.time>=w.end/30){walking=null;mode=turn?'bot':'aim';setStatus(turn?'Соперник целится':'Ваш ход');updateHud()}
  }
  function move(direction){
    if(mode!=='aim'||turn||moves<=0)return;
    if(!startStep(direction))setStatus('Дальше пройти нельзя');
  }
  function throwBall(angle,power,windup=0){
    if((mode!=='aim'&&mode!=='bot')||!Number.isFinite(power)||power<=0)return;
    power=Math.min(power,players[turn].wet?80:100);
    const aimedOrigin=!turn?aimingPose().eye:null;
    if(!turn)lastAim=[angle,power];hoverAim=false;
    const a=players[turn];activeShot={angle,power,aimedOrigin,actor:a,dir:Arena.throwDirection(a,players[1-turn],angle),originX:a.x,started:elapsed-windup,stepped:false,riseAt:null,clip:DuelActors.throwClip(power)};
    clearGesture(false);setCamera('play');focus=null;track=[];sampleAt=0;
    a.throwPose=activeShot;playAt('effort',a.x);mode='shot';clock=windup;releaseDone=false;lastImpact='';impactAt=0;ball=null;trail=[];drag=null;
    setStatus(turn?'Замах соперника':'Замах');updateHud();
  }
  function impact(kind){
    const target=players[1-turn],b=ball;lastImpact=kind;impactAt=clock;focus={x:Arena.clamp(b.x,0,W),y:Arena.clamp(b.y,-100,H)};
    track.push({x:b.x,y:b.y});ghosts[turn]=track.slice();mapKey='';
    if(kind==='hit'){
      let damage=Math.round(stats[players[turn].id].force*(.34+.66*b.power/100))*b.multiplier;
      if(target.prize==='glove'){damage=Math.ceil(damage/2);consumePrize(target)}
      focus.damage=damage;target.hp=Math.max(0,target.hp-damage);startFall(1-turn,b);focus.followActor=target;
      playAt('splat',b.x);
      setStatus('Попадание · −'+damage+' здоровья');SnowFx.emit(particles,b.x,b.y,kind,b.power,b.dir);
      if(target.hp===0)endAfterFall(1-turn);
    }else if(kind==='flyer'){
      const f=b.flyer;const pair=reactionFrame(f,players[b.owner]);
      Arena.dropFlyer(f,b,b.hitTime,b.owner,turnNumber+(pair?0:1));
      activeShot.bird=f;activeShot.close=!!pair;
      if(pair)focus={...pair,pair:true};
      playAt('splat',f.x,f.species);
      SnowFx.emit(particles,b.x,b.y,kind,b.power,b.dir);setStatus(SnowBirds.types[f.species].label+(pair?' падает рядом!':' ответит вдогонку!'));
    }else if(kind==='box'){
      const box=b.prop,kind=SnowGifts.kinds[box.cell];
      gifts.boxes.pop();
      SnowFx.emit(particles,b.x,b.y,'snow',b.power,b.dir);playAt('snow',box.x);
      if(fieldStage>=5){const f=Arena.birdFromBox(mask,box,kind.bird);flyers.push(f);Club.discover(f.species);setStatus('Из коробки вылетает '+SnowBirds.types[f.species].label.toLowerCase()+'!')}
      else setStatus('Подарок рассыпался');
    }else if(kind==='kit'){
      setStatus(FieldKit.collide(b,players[b.owner]));SnowFx.emit(particles,b.x,b.y,'snow',b.power,b.dir);playAt('snow',b.x);
    }else if(kind==='snow'){
      Arena.crater(mask,b.x,b.y,17+b.power*.33+(stats[players[turn].id].force-25)*.37);
      for(const a of players)a.y=Arena.ground(mask,a.x,a.y-1);
      FieldKit.settle(fieldItems,mask);SnowGifts.settle(gifts,mask);
      paintSnow();playAt('snow',b.x);SnowFx.emit(particles,b.x,b.y,kind,b.power,b.dir);setStatus('Снежок разбил укрытие');
    }else setStatus('Снежок пролетел мимо');
    if(b.dodged&&kind!=='flyer')setStatus('Уворот! Снежок пролетел дальше');
    ball=null;trail=[];updateHud();
  }
  function consumePrize(actor){actor.prize=null;if(actor===players[0]){Club.data.prize=null;Club.save()}}
  function endAfterFall(victim){
    defeated=victim;mode='ending';clearGesture(false);ball=null;trail=[];walking=null;
    setStatus('№ '+players[victim].id+' выбывает');updateHud();
  }
  function finish(winningTurn=turn){
    if(mode==='won')return;
    turn=winningTurn;mode='won';winner=players[turn].id;wins[turn]++;
    setStatus('Дуэль окончена');updateHud();
    get('turnBanner').hidden=true;get('birdNews').hidden=true;
    result.dataset.state=turn?'loss':'win';
    get('roundTitle').textContent='Раунд '+round;
    get('winner').textContent=turn?'Поражение':'Победа!';
    get('resultScore').hidden=false;get('resultScore').textContent=wins.join(' : ');
    get('rewardText').textContent='';
    get('boosts').hidden=true;get('boosts').replaceChildren();
    if(!turn){Club.data.stage=stage+1;Club.data.prize=null;Club.data.awaiting=Club.data.stage>=3;Club.save()}
    const offer=!turn&&Club.data.awaiting;
    get('choose').hidden=!offer;get('again').hidden=offer;
    get('again').textContent=turn?'Повторить уровень':'Следующий уровень';
    get('rewardText').textContent=turn?'Ещё одна попытка на уровне '+stage:'Открыт уровень '+Club.data.stage;
    if(turn&&stage>=3){botPrize=FieldKit.rewards[Math.floor(Math.random()*FieldKit.rewards.length)];get('rewardText').textContent+=' · Соперник получает «'+FieldKit.items[botPrize].name+'»'}
    MouthSounds.play(turn?'loss':'win');result.showModal();if(turn&&botPrize)Club.discover(botPrize);
  }
  function rewardChoice(){
    if(!Club.data.awaiting)return;
    const box=get('boosts');box.replaceChildren();box.hidden=false;
    result.dataset.state='boost';get('winner').textContent='Выберите усиление';
    get('rewardText').textContent='Один предмет на уровень '+Club.data.stage;
    get('resultScore').hidden=get('choose').hidden=get('again').hidden=true;
    for(const id of FieldKit.rewards){
      const it=FieldKit.items[id],button=document.createElement('button');button.className='boost';
      const label=document.createElement('span'),name=document.createElement('b'),note=document.createElement('small');
      name.textContent=it.name;note.textContent=it.note;label.append(name,note);button.append(Club.illustration(id),label);
      button.onclick=()=>{if(!Club.data.awaiting)return;Club.data.prize=id;Club.data.awaiting=false;Club.save();startRound();MouthSounds.play('boost')};box.append(button);
    }
    if(!result.open)result.showModal();
    box.firstElementChild.focus();
    for(const id of FieldKit.rewards)Club.discover(id);
  }
  get('choose').onclick=rewardChoice;
  function startFall(victim,hit){
    const target=players[victim];
    target.throwPose=null;
    target.fall=Arena.fall(mask,target,hit);
    target.fall.facing=Math.sign(players[1-victim].x-target.x)||1;
  }
  function updateFall(a,i,dt){
    const r=a.fall;if(!r||r.done)return;
    const before=DuelActors.slideClock(a.id,r.time);r.time+=dt;
    Arena.slide(mask,a,players[1-i],r,DuelActors.slideClock(a.id,r.time)-before);
    if(r.stopped&&r.time>=DuelActors.clips.hit_back/30)r.rest+=dt;
    const restNeeded=a.hp>0?pauseBeforeRise+DuelActors.clips.get_up_back/30:.25;
    if(r.rest<restNeeded)return;
    r.done=true;
    if(a.hp>0){a.idleSince=elapsed-(r.rest-restNeeded);a.fall=null}
  }
  function advanceThrowPose(a,i){
    const shot=a.throwPose;if(!shot)return;
    const t=elapsed-shot.started,strong=shot.clip==='throw_strong';
    if(!strong){if(t>=DuelActors.clips.throw/30+.15)a.throwPose=null;return}
    if(!shot.stepped&&t>=36/30){Arena.walk(mask,a,shot.dir,players[1-i]);shot.stepped=true}
    if(shot.riseAt===null&&t>=DuelActors.clips.throw_strong/30&&(activeShot!==shot||(lastImpact&&(shot.bird||focus?.followActor||clock>=impactAt+.35)))){
      shot.riseAt=t;a.idleSince=elapsed+DuelActors.clips.get_up_front/30;
      if(activeShot===shot&&!shot.bird&&!focus?.followActor)focus={x:a.x,y:a.y-34};
    }
    if(shot.riseAt!==null&&t>=shot.riseAt+DuelActors.clips.get_up_front/30)a.throwPose=null;
  }
  function playAt(cue,x,species,duration){
    const offset=(screen(x,0).x-camera.width/2)/Math.max(1,camera.width/2);
    MouthSounds.play(cue,{species,duration,pan:Arena.clamp(offset*.55,-.78,.78),volume:Math.abs(offset)>1?.56:1});
  }
  function birdNotice(message,seconds){
    const news=get('birdNews');news.textContent=message;news.hidden=false;noticeUntil=elapsed+seconds;
  }
  function birdStrike(f){
    const victim=f.offender,target=players[victim],type=SnowBirds.types[f.species];
    const close=activeShot?.bird===f&&activeShot.close;
    watchBird(f,true);
    const dir=f.facing||Math.sign(target.x-players[1-victim].x)||1;
    target.hp=Math.max(0,target.hp-type.damage);startFall(victim,{dir,power:type.knockback});
    SnowFx.emit(particles,f.x,f.y,'revenge',type.knockback,dir);playAt('strike',f.x,f.species);
    Arena.returnToLane(mask,f);
    const message=type.label+' → Игрок-'+(victim+1)+' · −'+type.damage+' здоровья';
    birdNotice(message+(target.hp?' · пропуск хода':''),2.25);
    if(close){activeShot.answered=true;focus={x:target.x,y:target.y-32,followActor:target};setStatus(message)}
    if(!target.hp){endAfterFall(victim);return}
    const canInterrupt=victim===turn&&(['aim','walk','bot','recover'].includes(mode)||(mode==='shot'&&!releaseDone));
    if(canInterrupt)skipTurn();else target.skip++;
    updateHud();
  }
  function updateBirds(dt){
    flightTime+=dt;
    Arena.updateFlyers(flyers,mask,flightTime,dt,f=>{
      SnowFx.emit(particles,f.x,f.y+f.r-2,'land');playAt('land',f.x,f.species);
    });
    for(const f of flyers){
      if(f.state==='landed'&&f.offender!=null&&f.dueTurn<=turnNumber&&f.age>=.9){
        const target=players[f.offender],message=SnowBirds.types[f.species].label+' летит к Игроку-'+(f.offender+1);
        Arena.retaliate(mask,f,target);playAt('angry',f.x,f.species);
        if(activeShot?.bird===f&&activeShot.close)setStatus(message);else birdNotice(message,1.35);
      }
      if(f.state==='revenge')watchBird(f,false);
      if(f.state==='revenge'&&Arena.pursue(mask,f,players[f.offender],dt)){
        birdStrike(f);
        if(mode==='ending')break;
      }
    }
  }
  function animate(dt){
    clock+=dt;elapsed+=dt;
    if(mode==='won')return;
    if(pendingField&&canReshape()){reshape();if(Club.paused())return}
    if(mode!=='ending'){
      if(fieldStage>=3){
        const oldBox=gifts.boxes[0];SnowGifts.tick(gifts,dt,players,mask);
        if(!oldBox&&gifts.boxes[0])Club.discover(FieldKit.boxes[gifts.boxes[0].cell]);
      }
      updateBirds(dt);
    }
    for(const [i,a] of players.entries()){updateFall(a,i,dt);if(mode!=='ending')advanceThrowPose(a,i)}
    if(focus?.followActor){focus.x=focus.followActor.x;focus.y=focus.followActor.y-32}
    if(turnNoticeUntil&&elapsed>=turnNoticeUntil){get('turnBanner').hidden=true;turnNoticeUntil=0}
    if(noticeUntil&&elapsed>=noticeUntil){get('birdNews').hidden=true;noticeUntil=0}
    SnowFx.tick(particles,dt);
    if(mode==='ending'){if(players[defeated].fall?.done)finish(1-defeated);return}
    if(mode==='recover'){if(!players[turn].fall&&!players[turn].throwPose)resolveTurnStart();return}
    if(mode==='skip'){if(clock>=1.15)beginTurn(1-turn);return}
    if(mode==='walk'){animateStep(dt);return}
    if(mode==='bot'&&clock>.78){
      const gift=SnowGifts.target(gifts,players[1],moves,stats[players[1].id].health);
      if(gift&&startStep(Math.sign(gift.x-players[1].x)||1))return;
      const cfg=Arena.botLevels[difficulty];
      if(botSteps==null)botSteps=Math.random()<cfg.walkChance?Math.min(moves,1+Math.floor(Math.random()*cfg.maxWalk)):0;
      if(botSteps>0){
        botSteps--;if(startStep(Math.sign(players[0].x-players[1].x)))return;botSteps=0;
      }
      const aim=Arena.aimBot(mask,players[1],players[0],Math.random,difficulty,sampleProps,undefined,flightTime);throwBall(aim.angle,aim.power);return;
    }
    if(mode!=='shot')return;
    if(evade){evade.time+=dt;if(evade.time>.82)evade=null}
    const release=activeShot.actor.launch[activeShot.clip].time;
    const launchNow=!releaseDone&&clock>=release;
    if(launchNow){
      releaseDone=true;
      const actor=activeShot.actor,hand=actor.launch[activeShot.clip],scale=giftScale(actor);
      const origin=activeShot.aimedOrigin||{x:actor.x+activeShot.dir*hand.x*scale,y:actor.y-hand.y*scale};
      ball=Arena.shot(actor,players[1-turn],activeShot.angle,activeShot.power,origin);ball.press=actor.prize==='press';if(ball.press||actor.prize==='board')consumePrize(actor);actor.wet=false;actor.hat=false;ball.owner=turn;ball.multiplier=activeShot.actor.doubleAttack?2:1;
      if(activeShot.actor.doubleAttack){activeShot.actor.doubleAttack=false;updateHud()}
      thrownAt=clock;track.push({x:ball.x,y:ball.y});
      playAt('release',ball.x);SnowFx.emit(particles,ball.x,ball.y,'release',ball.power,ball.dir);
      setStatus('Снежок в полёте');
    }
    if(ball){
      if(clock>=sampleAt){track.push({x:ball.x,y:ball.y});sampleAt=clock+.045}
      trail.push({x:ball.x,y:ball.y});if(trail.length>8)trail.shift();
      const target=players[1-turn];
      if(Arena.warnOfSnowball(mask,ball,flyers,flightTime,target))target.alarmUntil=elapsed+.26;
      const step=launchNow?Math.min(dt,clock-release):dt;
      if(!ball.hitCry){
        const time=flightTime-step;
        let next=Arena.upcomingContact(mask,ball,target,flyers,time,sampleProps);
        if(next?.kind==='hit'&&!ball.checkedDodge){
          ball.checkedDodge=true;
          if(Math.random()<evadeChance(target)){
            ball.dodged=true;evade={actor:target,time:0};setStatus('Уворот!');
            next=Arena.upcomingContact(mask,ball,target,flyers,time,sampleProps);
          }
        }
        if(next){
          ball.hitCry=true;
          if(next.lead>.025)playAt('cry',next.x,next.species,next.lead-.010);
        }
      }
      const event=Arena.advance(mask,ball,target,step,flyers,flightTime-step,sampleProps);
      if(event==='tree'){
        track.push({x:ball.x,y:ball.y});SnowGifts.rebound(ball);trail=[];
        playAt('release',ball.x);setStatus('Рикошет от ёлки!');
      }else if(event)impact(event);
    }
    if(mode!=='shot'||!releaseDone||ball||!lastImpact)return;
    const shot=activeShot;
    if(shot.bird&&!shot.close){
      if(clock-impactAt>=.20)beginTurn(1-turn);
      return;
    }
    if(shot.close&&(!shot.answered||shot.actor.fall))return;
    if(!shot.actor.throwPose&&!players[1-turn].fall&&clock>impactAt+1.23)beginTurn(1-turn);
  }
  function drawRig(a,dir,clip,frame,options={}){
    const pose=options.pose||DuelActors.pose(a.id,clip,frame),scale=DuelActors.scale;
    ctx.save();ctx.globalAlpha*=options.opacity??1;
    const bank=options.ground||0;
    ctx.translate(a.x,a.y);const growth=giftScale(a);ctx.scale(growth,growth);
    if(bank){
      // Hide the submerged silhouette against the same surface used for sliding.
      ctx.beginPath();ctx.moveTo(-145,-300);ctx.lineTo(145,-300);
      for(let dx=145;dx>=-145;dx-=5)ctx.lineTo(dx,Arena.surface(mask,a.x+dx,a.y-22)-a.y+1);
      ctx.closePath();ctx.clip();ctx.rotate(Math.atan(Arena.clamp(Arena.grade(mask,a),-.8,.8))*bank);
    }
    ctx.scale(dir*scale,scale);
    if(options.duck){ctx.translate(-26*options.duck,0);ctx.rotate(-.16*options.duck);ctx.scale(1,1-.42*options.duck)}
    ctx.translate(-pose.world.root.x+(options.shift||0),0);
    DuelActors.paint(ctx,a.id,pose);
    if(options.snowball&&!pose.sprites.some(s=>s.path==='rig/snowball')){
      const p=pose.world.release_point;circle(p.x,-p.y,10.5,'#f6fcff','#67869a');
    }
    if(clip==='throw'||clip==='throw_strong'){
      const power=a.throwPose?.power??Number(get('power').value);
      SnowFx.effort(ctx,pose,frame,power);
    }
    ctx.restore();
  }
  function giftScale(a){
    const t=elapsed-(a.boostAt??-5);
    return t<0||t>=.66?1:1+.18*Math.abs(Math.sin(t*Math.PI*4.5))*(1-t/.66);
  }
  function aimingPose(){
    const a=players[0],angle=+get('angle').value,power=drag?.posePower??+get('power').value;
    const pulling=drag?.kind==='pull'&&drag.active;
    const clip=pulling?DuelActors.throwClip(power):'idle';
    const frame=pulling?windupFor(power)*30:Math.max(0,elapsed-(a.idleSince||0))*30%DuelActors.clips.idle;
    const dir=Arena.throwDirection(a,players[1],angle),pose=DuelActors.pose(a.id,clip,frame);
    const growth=giftScale(a);
    const anchor=offset=>({x:a.x+dir*offset.x*growth,y:a.y-offset.y*growth});
    return {dir,clip,frame,pose,origin:anchor(DuelActors.handOffset(pose)),eye:anchor(DuelActors.eyeOffset(a.id,pose))};
  }
  function aimBall(aim){const b=Arena.shot(players[0],players[1],+get('angle').value,+get('power').value,aim.eye);b.press=players[0].prize==='press';return b}
  function forecast(aim,step,count,limit=Infinity){
    if(Number(get('power').value)<=0)return [];
    const b=aimBall(aim),points=[{x:b.x,y:b.y}],full=players[0].prize==='board'&&!players[0].hat;
    for(let i=0;i<(full?Math.ceil(5/step):count);i++){
      const end=Arena.advance(mask,b,players[1],step,flyers,flightTime+i*step,sampleProps);
      points.push({x:b.x,y:b.y});if(end||(!full&&Math.abs(b.x-points[0].x)>=limit))break;
    }
    return points;
  }
  function drawActor(a,i,aim){
    const facing=Math.sign(players[1-i].x-a.x)||1;
    const idleFrame=(a.idleSince==null?elapsed*30+19*i:Math.max(0,elapsed-a.idleSince)*30)%DuelActors.clips.idle;
    ctx.fillStyle='rgba(31,60,95,.16)';ctx.beginPath();ctx.ellipse(a.x,a.y,21,4,0,0,Math.PI*2);ctx.fill();
    const recoil=a.fall;
    if(recoil){
      if(a.hp===0||recoil.rest<=pauseBeforeRise){
        drawRig(a,recoil.facing,'hit_back',recoil.time*30,{ground:smooth(recoil.time/.5)});
      }else if(!recoil.done){
        const frame=(recoil.rest-pauseBeforeRise)*30;
        drawRig(a,recoil.facing,'get_up_back',frame,{ground:1-smooth((frame-20)/16)});
      }else drawRig(a,facing,'idle',idleFrame);
    }else if(mode==='walk'&&i===turn){
      drawRig(a,walking.facing,walking.clip,walking.time*30);
    }else if(a.throwPose){
      const shot=a.throwPose,t=elapsed-shot.started;
      const strong=shot.clip==='throw_strong',total=DuelActors.clips[shot.clip]/30;
      if(strong){
        const shift=shot.stepped?(shot.originX-a.x)*shot.dir/DuelActors.scale:0;
        if(shot.riseAt===null){
          drawRig(a,shot.dir,'throw_strong',t*30,{ground:smooth((t-.94)/.26),shift});
        }else{
          const frame=(t-shot.riseAt)*30;
          if(frame<DuelActors.clips.get_up_front){
            drawRig(a,shot.dir,'get_up_front',frame,{ground:1-smooth((frame-20)/16),shift:shift*(1-smooth((frame-12)/23))});
          }else drawRig(a,facing,'idle',idleFrame);
        }
      }else{
        const standing=smooth((t-total)/.15);
        if(standing<1)drawRig(a,shot.dir,'throw',t*30,{opacity:1-standing});
        if(standing)drawRig(a,facing,'idle',idleFrame,{opacity:standing});
      }
    }else if(aim){
      drawRig(a,aim.dir,aim.clip,aim.frame,{pose:aim.pose,snowball:true});
    }else{
      const duck=evade?.actor===a?smooth(evade.time/.12)*(1-smooth((evade.time-.34)/.37)):0;
      const alarm=Arena.clamp(((a.alarmUntil||0)-elapsed)/.17,0,1);
      drawRig(a,facing,'idle',idleFrame,{duck:Math.max(duck,alarm*.17)});
      if(alarm)SnowBirds.fearMark(ctx,a.x-facing*17,a.y-98,alarm,-facing);
    }
    SnowGifts.aura(ctx,a,elapsed-(a.boostAt??-5));
    if(mode==='aim'&&i===0){
      const cx=a.x,cy=a.y-116;
      ctx.fillStyle='#11666f';ctx.strokeStyle='#edfffc';ctx.lineWidth=2;ctx.beginPath();
      ctx.moveTo(cx-6,cy-7);ctx.lineTo(cx+6,cy-7);ctx.lineTo(cx,cy);ctx.closePath();ctx.fill();ctx.stroke();
    }
  }
  function circle(x,y,r,fill,stroke){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.6;ctx.stroke()}
  }
  const skyColors={'1':['#497fb7','#7aaeef'],'2':['#192449','#2945b5'],'3':['#726789','#a18ba2']};
  const softBackdrops={};
  function drawMatte(back,w,h){
    if(!softBackdrops[seedPlace]){
      const thumbnail=document.createElement('canvas');thumbnail.width=32;thumbnail.height=18;
      thumbnail.getContext('2d').drawImage(back,0,0,32,18);softBackdrops[seedPlace]=thumbnail;
    }
    const scale=Math.max(w/32,h/18);
    ctx.drawImage(softBackdrops[seedPlace],(w-scale*32)/2,(h-scale*18)/2,scale*32,scale*18);
    ctx.fillStyle='rgba(16,45,65,.78)';ctx.fillRect(0,0,w,h);
  }
  function pathStroke(painter,points,xOf,yOf){
    painter.beginPath();
    for(let i=0;i<points.length;i++){
      const pt=points[i],x=xOf(pt.x),y=yOf(pt.y);
      if(i)painter.lineTo(x,y);else painter.moveTo(x,y);
    }
    painter.stroke();
  }
  function aimingGuide(){
    return mode==='aim'&&!Club.paused()&&drag?.kind!=='pan'&&!pinch&&
      (drag?.kind==='pull'||!get('adjust').hidden||(hoverAim&&camera.view==='play'));
  }
  let guideCacheKey='',guidePoints=[];
  function guideArc(aim){
    const actor=players[0],distanceToOpponent=Math.abs(players[1].x-actor.x);
    const key=[round,turnNumber,Math.floor(flightTime*12),get('angle').value,get('power').value,actor.hat,actor.prize,
      distanceToOpponent,Math.round(aim.eye.x),Math.round(aim.eye.y)].join('|');
    if(key!==guideCacheKey){
      guidePoints=forecast(aim,1/60,actor.hat?9:51,actor.hat?65:Math.min(380,distanceToOpponent*.58));
      guideCacheKey=key;
    }
    return guidePoints;
  }
  function updateMini(aim,arc){
    const visible=aimingGuide()&&!players[0].hat&&camera.view!=='wide';
    if(mini.hidden!==!visible)mini.hidden=!visible;
    if(!visible){mapKey='';return}
    const rect=mini.getBoundingClientRect(),width=Math.round(rect.width),height=Math.round(rect.height);
    if(!width||!height)return;
    const key=[width,height,Math.floor(flightTime*8),camera.dpr,Math.round(aim.origin.x),Math.round(aim.origin.y),Math.round(aim.eye.x),Math.round(aim.eye.y),get('angle').value,get('power').value,...players.map(a=>a.x+','+a.y)].join('|');
    if(key!==mapKey){
      mapKey=key;
      if(mini.width!==Math.round(width*camera.dpr)||mini.height!==Math.round(height*camera.dpr)){
        mini.width=miniBase.width=Math.round(width*camera.dpr);mini.height=miniBase.height=Math.round(height*camera.dpr);
      }
      drawMapBase(width,height,arc);
    }
    miniCtx.setTransform(camera.dpr,0,0,camera.dpr,0,0);miniCtx.clearRect(0,0,width,height);miniCtx.drawImage(miniBase,0,0,width,height);
    for(const tree of gifts.trees){
      const x=miniProjection.x(tree.x),y=miniProjection.y(tree.y-tree.size*.33);
      miniCtx.fillStyle='#387353';miniCtx.beginPath();miniCtx.moveTo(x,y-4);miniCtx.lineTo(x-3,y+3);miniCtx.lineTo(x+3,y+3);miniCtx.fill();
    }
    const box=gifts.boxes[0];
    if(box){miniCtx.fillStyle=SnowGifts.kinds[box.cell].color;miniCtx.fillRect(miniProjection.x(box.x)-2,miniProjection.y(box.y-12)-2,5,5)}
    for(const f of flyers){
      if(f.state==='landed')continue;
      miniCtx.beginPath();miniCtx.arc(miniProjection.x(f.x),miniProjection.y(f.y),2.6,0,2*Math.PI);
      miniCtx.fillStyle=SnowBirds.types[f.species].map;miniCtx.fill();miniCtx.lineWidth=1;miniCtx.strokeStyle='#112b3d';miniCtx.stroke();
    }
  }
  function drawMapBase(width,height,arc){
    const c=miniBaseCtx;c.setTransform(camera.dpr,0,0,camera.dpr,0,0);
    c.clearRect(0,0,width,height);c.fillStyle='rgba(25,49,75,.48)';c.fillRect(0,0,width,height);
    const ceil=Math.min(60,...arc.map(p=>p.y),...ghosts[0].map(p=>p.y),...mapGround.map(p=>p.y-95))-15;
    const X=x=>9+(width-18)*x/W,Y=y=>16+(height-20)*(y-ceil)/(H-ceil);
    miniProjection={x:X,y:Y};
    c.font='600 9px system-ui';c.fillStyle='#fff9da';c.strokeStyle='rgba(255,255,255,.32)';c.lineWidth=1;
    for(let i=0;i<=6;i++){const x=X(W*i/6);c.beginPath();c.moveTo(x,12);c.lineTo(x,height);c.stroke();c.fillText(String(i),x-2,10)}
    for(let i=1;i<=3;i++){const y=12+(height-15)*i/4;c.beginPath();c.moveTo(6,y);c.lineTo(width-4,y);c.stroke();c.fillText(String(4-i),1,y-1)}
    c.fillStyle='rgba(225,244,238,.53)';c.beginPath();c.moveTo(X(0),height);
    for(const pt of mapGround)c.lineTo(X(pt.x),Y(pt.y));
    c.lineTo(X(W),height);c.closePath();c.fill();
    c.save();c.beginPath();c.rect(1,2,width-2,height-3);c.clip();c.lineCap='round';
    if(ghosts[0].length>1){
      c.setLineDash([3,5]);c.strokeStyle='#ffd663';c.lineWidth=1.7;pathStroke(c,ghosts[0],X,Y);
    }
    c.setLineDash([]);AimStyles.trace(c,2,arc.map(p=>({x:X(p.x),y:Y(p.y)})));c.restore();
    for(const [i,a] of players.entries()){
      const x=X(a.x),y=Y(a.y),flagY=Math.max(10,y-17),color=i?'#edb7ff':'#a9fa8d';
      c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.moveTo(x,flagY);c.lineTo(x,y);c.stroke();
      c.fillStyle=color;c.beginPath();c.arc(x,y,3,0,2*Math.PI);c.fill();
      const dir=i?-1:1;
      c.beginPath();c.moveTo(x,flagY-3);c.lineTo(x+8*dir,flagY);c.lineTo(x,flagY+3);c.closePath();
      c.fillStyle=color;c.fill();c.strokeStyle='#153327';c.lineWidth=.8;c.stroke();
    }
  }
  function drawSideExtension(rightSide){
    // Extend the edge snow depth into the space used for the pulling gesture.
    ctx.drawImage(ink,rightSide?W-1:0,0,1,H,rightSide?W:-W,0,W,H);
  }
  function render(){
    const w=camera.width,h=camera.height,z=camera.zoom,back=images['location-'+seedPlace];
    ctx.setTransform(camera.dpr,0,0,camera.dpr,0,0);
    const matte=camera.view==='wide'||(camera.view==='free'&&z<nearZoom()*.72);
    if(matte)drawMatte(back,w,h);
    else{ctx.fillStyle=skyColors[seedPlace][1];ctx.fillRect(0,0,w,h)}
    ctx.save();ctx.translate(w/2,h/2);ctx.scale(z,z);ctx.translate(-camera.x,-camera.y);
    const top=camera.y-h/(2*z),bottom=camera.y+h/(2*z);
    const left=camera.x-w/(2*z),right=camera.x+w/(2*z);
    if(top<0&&!matte){
      const sky=ctx.createLinearGradient(0,-320,0,0);
      sky.addColorStop(0,skyColors[seedPlace][0]);sky.addColorStop(1,skyColors[seedPlace][1]);
      ctx.fillStyle=sky;ctx.fillRect(left,top,right-left,-top+1);
    }
    if(bottom>H&&!matte){ctx.fillStyle=seedPlace==='2'?'#aaaaca':'#b8d2dc';ctx.fillRect(left,H-1,right-left,bottom-H+2)}
    SnowBackdrop.draw(ctx,back,seedPlace,camera,wideZoom(),matte);
    if(!matte&&left<0)drawSideExtension(false);
    if(!matte&&right>W)drawSideExtension(true);
    SnowGifts.draw(ctx,gifts);FieldKit.draw(ctx,fieldItems,flightTime);
    ctx.drawImage(ink,0,0);
    for(const f of flyers)SnowBirds.drawOnSnow(ctx,f,flightTime,x=>Arena.ground(mask,x));
    
    const aim=mode==='aim'?aimingPose():null;
    const arc=aim&&aimingGuide()?guideArc(aim):[];
    if(arc.length>1){
      ctx.save();ctx.setTransform(camera.dpr,0,0,camera.dpr,0,0);
      AimStyles.trace(ctx,2,arc.map(p=>screen(p.x,p.y)));ctx.restore();
    }
    for(const [i,a] of players.entries())drawActor(a,i,i===0?aim:null);
    if(ball){
      if(trail.length>1){
        ctx.save();ctx.lineWidth=3.6/z;ctx.strokeStyle='#17576c';ctx.lineCap='round';
        pathStroke(ctx,trail,x=>x,y=>y);ctx.restore();
      }
      for(let i=0;i<trail.length;i++)circle(trail[i].x,trail[i].y,1+i*.36,'rgba(246,255,255,'+(.10+i*.05)+')');
      ctx.save();ctx.translate(ball.x,ball.y);
      if(ball.pause>0){ctx.rotate(Math.atan2(ball.vy,ball.vx));ctx.scale(.68,1.22)}
      circle(0,0,7,'#f9ffff','#5488a4');ctx.restore();
    }
    SnowFx.draw(ctx,particles);
    ctx.restore();
    if(mode==='aim'&&camera.view==='play'&&!drag){
      const other=players[1],p=screen(other.x,other.y-50);
      if(p.x>w-14||p.x<14){
        const right=p.x>w-14,cx=right?w-34:34,cy=Arena.clamp(p.y,75,h-32);
        pill(cx,cy,right?'Игрок-2 →':'← Игрок-2');
      }
    }
    if(evade&&evade.time<.79){
      const a=evade.actor,p=screen(a.x,a.y-76);
      if(p.x>-15&&p.x<w+15)pill(Arena.clamp(p.x,35,w-35),Arena.clamp(p.y,28,h-18),'Уворот!');
    }
    if(focus?.damage&&clock-impactAt<1){
      const p=screen(focus.x,focus.y-32-(clock-impactAt)*18);
      pill(Arena.clamp(p.x,30,w-30),Arena.clamp(p.y,26,h-20),'−'+focus.damage);
    }
    const stride=get('stride');
    const showStride=!turn&&(mode==='aim'||mode==='walk')&&camera.view==='play'&&!Club.paused()&&drag?.kind!=='pull';
    stride.hidden=!showStride;
    if(showStride){
      const foot=screen(players[0].x,players[0].y),width=stride.offsetWidth;
      const left=Arena.clamp(foot.x-width/2,1,Math.max(1,w-width-1));
      stride.style.transform='translate('+Math.round(left)+'px,'+Math.round(Arena.clamp(foot.y+3,0,h-44))+'px)';
    }
    updateMini(aim,arc);drawActionCam();
    if(drag?.kind==='pull')drawGauge(drag);
  }
  function watchBird(bird,hit){
    const index=bird.offender;if(index==null)return;
    const victim=players[index],p=screen(victim.x,victim.y-52);
    const margin=18*camera.zoom;
    const offscreen=p.x<margin||p.x>camera.width-margin||p.y<margin||p.y>camera.height-margin;
    if(actionCam?.bird!==bird){
      if(!offscreen||(!hit&&Math.hypot(bird.x-victim.x,bird.y-victim.y+56)>Math.max(112,bird.speed*1.35)))return;
      actionCam={bird,index,left:screen(players[turn].x,0).x>camera.width/2,until:Infinity,hitAt:null};
    }
    if(hit){actionCam.until=elapsed+1.35;actionCam.hitAt=elapsed}
  }
  function drawActionCam(){
    if(!actionCam)return;
    if(elapsed>=actionCam.until||mode==='won'){actionCam=null;return}
    const {index,bird,left,hitAt}=actionCam,victim=players[index],w=camera.width,h=camera.height;
    const cw=Math.min(228,Math.max(128,w*.36),w*.48);
    const ch=Math.min(142,Math.max(86,h*.22)),x=left?8:w-cw-8,y=h-ch-10;
    const birdX=hitAt===null?bird.x:victim.x,birdY=hitAt===null?bird.y:victim.y-48;
    const minX=Math.min(victim.x-43,birdX-19),maxX=Math.max(victim.x+43,birdX+19);
    const minY=Math.min(victim.y-115,birdY-21),maxY=Math.max(victim.y+9,birdY+16);
    const zoom=Math.min((cw-10)/(maxX-minX),(ch-22)/(maxY-minY)),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
    ctx.save();ctx.beginPath();ctx.roundRect(x,y,cw,ch,9);ctx.clip();ctx.fillStyle=skyColors[seedPlace][1];ctx.fillRect(x,y,cw,ch);
    ctx.save();ctx.translate(x+cw/2,y+(ch+16)/2);ctx.scale(zoom,zoom);ctx.translate(-cx,-cy);
    SnowBackdrop.draw(ctx,images['location-'+seedPlace],seedPlace,{x:cx,y:cy,width:cw,height:ch,zoom},Math.min(cw/W,ch/H),false);
    SnowGifts.draw(ctx,gifts);FieldKit.draw(ctx,fieldItems,flightTime);
    ctx.drawImage(ink,0,0);drawSideExtension(false);drawSideExtension(true);
    drawActor(victim,index);
    SnowBirds.drawOnSnow(ctx,bird,flightTime,x=>Arena.ground(mask,x));SnowFx.draw(ctx,particles);ctx.restore();
    ctx.fillStyle='#153e31';ctx.fillRect(x,y,cw,17);ctx.fillStyle='#fff0c8';ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.font='700 10px system-ui';ctx.fillText('Экшн-камера · Игрок-'+(index+1),x+7,y+9);
    if(hitAt!==null){ctx.textAlign='right';ctx.fillStyle='#ffc56a';ctx.font='800 16px system-ui';
      ctx.fillText('−'+SnowBirds.types[bird.species].damage,x+cw-8,y+30);}
    ctx.restore();ctx.save();ctx.strokeStyle='#e3b65b';ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(x,y,cw,ch,9);ctx.stroke();ctx.restore();
  }
  function drawGauge(gesture){
    const w=camera.width,h=camera.height,point=gesture.point;
    const power=gesture.active?+get('power').value:0;
    const cx=Arena.clamp(point.x,39,w-39),cy=Arena.clamp(point.y-48,31,h-29);
    AimStyles.gauge(ctx,2,cx,cy,power);
  }
  function pill(cx,cy,text){
    ctx.save();ctx.font='bold 14px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    const width=ctx.measureText(text).width+14;
    ctx.fillStyle='#17495a';ctx.beginPath();ctx.roundRect(cx-width/2,cy-12,width,24,12);ctx.fill();
    ctx.fillStyle='#fff';ctx.fillText(text,cx,cy);ctx.restore();
  }
  function frame(t){
    const dt=previousTime?Math.min(.045,(t-previousTime)/1000):0;previousTime=t;
    if(!Club.paused()){
      animate(dt);follow(dt);
      if(mode==='aim'&&drag?.kind==='pull'&&drag.active)pullTo(drag.point);
    }
    render();requestAnimationFrame(frame);
  }
  get('left').onclick=()=>move(-1);get('right').onclick=()=>move(1);get('throw').onclick=()=>{if(mode==='aim')throwBall(+get('angle').value,+get('power').value)};
  get('again').onclick=()=>{if(mode==='won')startRound()};
  get('result').addEventListener('cancel',e=>e.preventDefault());
  function clearGesture(restore){
    if(restore&&drag?.kind==='pull'){
      get('angle').value=drag.original[0];get('power').value=drag.original[1];showInputs();
    }
    const ids=Array.from(touches.keys());drag=null;pinch=null;touches.clear();hoverAim=false;hoverBlocked=true;
    for(const id of ids)if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);
  }
  function pointOf(e){
    const rect=canvas.getBoundingClientRect();return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  }
  function midpoint(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2}}
  function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
  function pullTo(p){
    drag.point=p;const facing=Math.sign(players[1].x-players[0].x)||1;
    const dx=(p.x-drag.start.x)*facing,dy=drag.start.y-p.y;
    const length=Math.hypot(dx,dy);drag.active=length>5;
    if(!drag.active){get('angle').value=drag.original[0];get('power').value=0;drag.posePower=0}
    else{
      const px=(p.x-drag.start.x)/length,py=(p.y-drag.start.y)/length;
      const roomX=Math.abs(px)<.001?Infinity:(px<0?drag.start.x:camera.width-drag.start.x)/Math.abs(px);
      const roomY=Math.abs(py)<.001?Infinity:(py<0?drag.start.y:camera.height-drag.start.y)/Math.abs(py);
      const pull=Arena.clamp(Math.min(camera.width,camera.height)*.32,76,142);
      const maxPull=Math.max(6,Math.min(pull,(Math.min(roomX,roomY)-2)*.90));
      get('angle').value=Math.round(Math.atan2(dy,dx)*180/Math.PI);
      drag.posePower=Math.min(players[0].wet?80:100,Math.round(Arena.clamp(100*length/maxPull,1,100)));
      const overBody=onFigure(p,drag.standing)||onFigure(p,aimingPose());
      get('power').value=overBody?0:drag.posePower;
    }
    showInputs();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!ready||mode==='won'||Club.paused()||e.button!==0||touches.size>=2)return;
    const p=pointOf(e);touches.set(e.pointerId,p);canvas.setPointerCapture(e.pointerId);
    if(touches.size===2){
      if(drag?.kind==='pull'){get('angle').value=drag.original[0];get('power').value=drag.original[1];showInputs()}
      drag=null;const [a,b]=Array.from(touches.values());pinch={span:Math.max(distance(a,b),1),zoom:camera.zoom,anchor:world(midpoint(a,b))};
      setCamera('free');return;
    }
    if(mode==='aim'&&overThrower(p)){
      setCamera('play');
      drag={kind:'pull',id:e.pointerId,start:p,point:p,began:elapsed,camX:camera.x,camY:camera.y,zoom:camera.zoom,standing:aimingPose(),
        original:[get('angle').value,get('power').value],active:false};
      pullTo(p);
    }else drag={kind:'pan',id:e.pointerId,start:p,point:p,active:false};
  });
  function overThrower(p){
    const a=players[0],feet=screen(a.x,a.y),head=screen(a.x,a.y-106);
    if(Math.abs(p.x-feet.x)<=grabRadius(camera.zoom)&&p.y>=head.y-12&&p.y<=feet.y+12)return true;
    const hand=aimingPose().origin;
    return distance(p,screen(hand.x,hand.y))<Math.max(19,11*camera.zoom);
  }
  function onFigure(p,aim){
    const a=players[0],position=world(p),scale=DuelActors.scale*giftScale(a);
    return DuelActors.containsPoint(a.id,aim.pose,(position.x-a.x)/(aim.dir*scale),(a.y-position.y)/scale);
  }
  function hoverAt(e){
    if(e.pointerType!=='mouse'||e.buttons||mode!=='aim'||drag||pinch)return;
    const p=pointOf(e),over=overThrower(p);
    if(over&&onFigure(p,aimingPose())){get('power').value=0;showInputs()}
    if(!over)hoverBlocked=false;
    hoverAim=over&&!hoverBlocked;
  }
  canvas.addEventListener('pointerenter',e=>{hoverBlocked=false;hoverAt(e)});
  canvas.addEventListener('pointerleave',()=>{hoverAim=false});
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'&&e.buttons===0&&touches.has(e.pointerId)){clearGesture(true);return}
    hoverAt(e);
    if(!touches.has(e.pointerId))return;const p=pointOf(e);touches.set(e.pointerId,p);
    if(pinch&&touches.size===2){
      const [a,b]=Array.from(touches.values()),mid=midpoint(a,b);
      camera.zoom=Arena.clamp(pinch.zoom*distance(a,b)/pinch.span,wideZoom(),nearZoom()*1.45);
      camera.x=pinch.anchor.x-(mid.x-camera.width/2)/camera.zoom;camera.y=pinch.anchor.y-(mid.y-camera.height/2)/camera.zoom;
      clampFree();return;
    }
    if(!drag||e.pointerId!==drag.id)return;
    if(drag.kind==='pull'){pullTo(p);return}
    if(!drag.active&&distance(p,drag.start)<4)return;
    setCamera('free');drag.active=true;camera.x-=(p.x-drag.point.x)/camera.zoom;camera.y-=(p.y-drag.point.y)/camera.zoom;
    drag.point=p;clampFree();
  });
  canvas.addEventListener('pointerup',e=>{
    if(!touches.has(e.pointerId))return;
    if(pinch){clearGesture(false);return}
    if(!drag||drag.id!==e.pointerId){clearGesture(true);return}
    if(drag.kind==='pull'&&mode==='aim'){
      pullTo(pointOf(e));
      const power=Number(get('power').value);
      if(drag.active&&power>0)throwBall(+get('angle').value,power,windupFor(power));
      else clearGesture(false);
      return;
    }
    clearGesture(true);
  });
  const cancel=e=>{if(touches.has(e.pointerId))clearGesture(true)};
  canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('lostpointercapture',cancel);
  window.addEventListener('blur',()=>clearGesture(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearGesture(true)});
  get('overview').onclick=()=>{if(ready&&mode!=='won'){clearGesture(true);setCamera('wide')}};
  get('homeView').onclick=()=>{if(ready&&mode!=='won'){clearGesture(true);setCamera('play');follow(1,true)}};
  function closeAim(){get('adjust').hidden=true;get('fine').setAttribute('aria-expanded','false')}
  const fold=get('foldTools'),toolButtons=get('toolButtons');
  fold.onclick=()=>{
    toolButtons.hidden=!toolButtons.hidden;
    fold.setAttribute('aria-expanded',String(!toolButtons.hidden));
    fold.setAttribute('aria-label',fold.title=toolButtons.hidden?'Развернуть кнопки':'Свернуть кнопки');
  };
  const lessonNotes=[
    'Стрелки под ногами двигают героя. По следам видно, сколько шагов осталось.',
    'Веди палец от героя в сторону броска. Чем дальше ведёшь, тем сильнее бросок.',
    'Отпусти палец, когда дуга пройдёт над сугробом. Под счётом можно сменить площадку, а по портрету — героя.'
  ];
  const lessons=Array.from(briefing.querySelectorAll('[data-lesson]'));
  for(const button of lessons)button.onclick=()=>{
    for(const entry of lessons)entry.setAttribute('aria-pressed',String(entry===button));
    get('lessonNote').textContent=lessonNotes[Number(button.dataset.lesson)];
  };
  function updateVenueScenery(){
    const scene=images['location-'+get('place').value];
    if(scene){get('venueScenery').src=scene.src;get('venueScenery').hidden=false}
  }
  get('place').addEventListener('change',updateVenueScenery);
  const stageInput=get('fieldNumber');
  function stepStage(by){
    const value=stageInput.valueAsNumber;
    stageInput.value=String(Math.max(1,(Number.isSafeInteger(value)?value:stage)+by));
  }
  get('stageDown').onclick=()=>stepStage(-1);
  get('stageUp').onclick=()=>stepStage(1);
  get('openVenue').onclick=()=>{
    if(!ready||Club.paused())return;
    clearGesture(true);draftCourse=pendingField?.course??course;
    stageInput.value=pendingField?.stage??stage;
    get('place').value=pendingField?.place??seedPlace;
    updateVenueScenery();showDifficulty();venue.showModal();
  };
  get('venueClose').onclick=()=>venue.close();
  get('resume').onclick=()=>{
    const number=stageInput.valueAsNumber;
    if(!stageInput.reportValidity()||!Number.isSafeInteger(number))return;
    const place=get('place').value;
    pendingField=course===draftCourse&&number===stage&&place===seedPlace?null:{
      course:draftCourse,stage:number===stage?null:number,place
    };
    if(pendingField&&canReshape())reshape();
    venue.close();
  };
  get('fine').onclick=()=>{
    if(mode!=='aim'||turn)return;
    if(!get('adjust').hidden){closeAim();return}
    clearGesture(true);get('adjust').hidden=false;get('fine').setAttribute('aria-expanded','true');get('angle').focus();
  };
  get('closeAim').onclick=()=>{closeAim();(toolButtons.hidden?fold:get('fine')).focus()};
  window.addEventListener('keydown',e=>{
    if(Club.paused()||mode!=='aim'||turn||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select,button'))return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}
  });
  get('angle').oninput=get('power').oninput=()=>{if(mode==='aim')setCamera('play');showInputs()};
  get('enterGame').onclick=()=>briefing.close();
  briefing.addEventListener('close',()=>{
    if(!ready)return;
    if(Club.data.awaiting)rewardChoice();else Club.pump();
  });
  briefing.showModal();
  sizeCamera();new ResizeObserver(sizeCamera).observe(canvas);
  async function loadDuel(){
    // The existing edition of the game owns the art. Read its data element without running its scripts.
    const response=await fetch('./index.html');
    if(!response.ok)throw Error('Не удалось загрузить графику');
    const page=new DOMParser().parseFromString(await response.text(),'text/html');
    const data=JSON.parse(page.getElementById('assets').textContent);
    const keys=['09-hero','02-hero','09-2','09-5','09-7','location-1','location-2','location-3'];
    await Promise.all(keys.map(async key=>{images[key]=await DuelActors.loadImage(key==='09-hero'?'portrait-09-v3.png?v=waist1':data.images[key])}));
    await Promise.all([DuelActors.load(images),FieldKit.load(),SnowGifts.load(),SnowBirds.load('bird-atlas.png?v=flock1'),
      ...(window.snowClubExtras||[]).map(async id=>{[images[id+'-hero'],images[id+'-portrait']]=await Promise.all(['hero-','portrait-'].map(prefix=>DuelActors.loadImage(prefix+id+'.png')))})]);
    Club.install(()=>{wins.fill(0);round=0;startRound()},()=>clearGesture(true));
    ready=true;startRound(Club.data.awaiting);if(Club.data.awaiting&&!briefing.open)rewardChoice();requestAnimationFrame(frame);
  }
  loadDuel().catch(error=>{console.error(error);setStatus('Не удалось загрузить рисунки дуэли. Обновите страницу.');});
})();
