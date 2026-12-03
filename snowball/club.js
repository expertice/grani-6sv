'use strict';
const Club=(()=>{
  const get=id=>document.getElementById(id);
  const stats={'09':{force:25,speed:4,health:102,dodge:.09},'02':{force:24,speed:4,health:102,dodge:.11},'29':{force:24,speed:4,health:103,dodge:.10},'14':{force:25,speed:4,health:101,dodge:.10}};
  const ids=['09','02',...(window.snowClubExtras||[])],cats=['Бусты','Штрафы','Помехи'],key='snow226-club-v1';
  let data={hero:'09',botHero:null,stage:1,seen:[],prize:null,awaiting:false};
  try{const saved=JSON.parse(localStorage.getItem(key));if(saved){
    if(ids.includes(saved.hero))data.hero=saved.hero;
    if(ids.includes(saved.botHero))data.botHero=saved.botHero;
    if(Number.isSafeInteger(saved.stage)&&saved.stage>0)data.stage=saved.stage;
    if(Array.isArray(saved.seen))data.seen=[...new Set(saved.seen.filter(id=>Object.hasOwn(FieldKit.items,id)))];
    if(FieldKit.rewards.includes(saved.prize))data.prize=saved.prize;
    data.awaiting=saved.awaiting===true&&data.stage>=3&&!data.prize;
  }}catch{}
  function save(){try{localStorage.setItem(key,JSON.stringify(data))}catch{}}
  function botHero(){
    const others=ids.filter(id=>id!==data.hero);
    return data.botHero??others[(data.stage-1)%others.length];
  }
  let editingBot=false,onPick,onPause,heroIndex=0,group=2,queue=[],current=null;
  const catalog=cats.map((_,i)=>Object.values(FieldKit.items).filter(item=>item.group===i));
  const positions=[0,0,catalog[2].findIndex(item=>item.id==='net')];
  const atlasCache={};
  const wrap=(index,length)=>(index%length+length)%length;
  function element(tag,className,value){
    const node=document.createElement(tag);
    if(className)node.className=className;
    if(value!==undefined)node.textContent=value;
    return node;
  }
  function illustration(id){
    const art=FieldKit.items[id].art,el=document.createElement('span');el.className='item-art';el.setAttribute('aria-hidden','true');
    if(typeof art==='number'){el.style.aspectRatio='1';el.style.backgroundImage='url(art/exhibits.png)';el.style.backgroundSize='300% 300%';el.style.backgroundPosition=(art%3)*50+'% '+Math.floor(art/3)*50+'%'}
    else if(/^w\d$/.test(art)){const i=+art[1];el.style.backgroundImage='url(winter-props.png)';el.style.backgroundSize='300% 200%';el.style.backgroundPosition=i%3*50+'% '+Math.floor(i/3)*100+'%';el.style.aspectRatio='1'}
    else{
      if(!atlasCache[id]){const c=document.createElement('canvas');c.width=360;c.height=256;const g=c.getContext('2d');g.scale(2,2);const z=118/SnowBirds.types[id].size;g.scale(z,z);SnowBirds.drawOnSnow(g,{species:id,x:90/z,y:86/z,state:'flying',wave:300,phase:.7,fear:0,facing:1},.06,()=>200);atlasCache[id]=c.toDataURL()}
      el.style.backgroundImage='url('+atlasCache[id]+')';
    }
    return el;
  }
  function exhibit(prefix,id){const item=FieldKit.items[id];get(prefix+'Art').replaceChildren(illustration(id));get(prefix+'Title').textContent=item.name;get(prefix+'Note').textContent=item.note}
  function discover(id){if(!Object.hasOwn(FieldKit.items,id)||data.seen.includes(id)||queue.includes(id)||current===id)return;queue.push(id);pump()}
  function pump(){
    if(current||!queue.length||get('briefing').open||get('gallery').open||get('roster').open||get('venue').open)return;
    current=queue.shift();onPause?.();exhibit('discovery',current);get('discovery').showModal();get('readInfo').focus();
  }
  function accept(){if(!current)return;data.seen.push(current);save();current=null;get('discovery').close();pump()}
  const labels={
    glove:'Первое попадание снежком наносит вдвое меньше урона.',
    press:'Следующий снежок пробивает тонкий слой снега толщиной до половины шага.',
    board:'Показывает всю траекторию следующего броска до первого столкновения.',
    green:'Ещё один шаг за ход и +10 п. п. к увороту до конца раунда. С уровня 5 выстрел по коробке выпускает чайку.',
    red:'Восполняет до 25 здоровья. С уровня 5 выстрел по коробке выпускает ворону.',
    blue:'Удваивает урон следующего снежка. С уровня 5 выстрел по коробке выпускает воробья.',
    wet:'Если сбить мишень, мощность следующего броска ограничится 80%.',
    boot:'Если сбить мишень, в следующий ход станет на шаг меньше. Один шаг гарантирован.',
    hat:'Сбитая мишень скрывает мини-карту вместе с обеими траекториями до следующего броска.',
    wind:'Ветер сносит снежок в ту сторону, куда вытянут рукав.',
    net:'Ловит первый снежок и провисает. Следующие броски проходят сквозь сетку.',
    ring:'Попадите в просвет или перебросьте кольцо. Удар об обод остановит снежок.'
  };
  function animateChange(node,direction){
    if(!direction||matchMedia('(prefers-reduced-motion: reduce)').matches||!node.animate)return;
    for(const animation of node.getAnimations())animation.cancel();
    node.animate([{translate:direction*22+'px 0',opacity:.68},{translate:'0 0',opacity:1}],{duration:185,easing:'ease-out'});
  }
  function showGallery(direction=0){
    const list=catalog[group],index=positions[group],selected=list[index];
    const tabs=get('categories'),shelf=get('exhibits');
    if(!tabs.childElementCount)cats.forEach((name,i)=>{
      const button=element('button','',name);
      button.onclick=()=>{group=i;showGallery()};
      tabs.append(button);
    });
    Array.from(tabs.children).forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===group)));
    const thumbnails=[-1,0,1].map(offset=>{
      const item=list[wrap(index+offset,list.length)],button=element('button','shelf-item');
      button.append(illustration(item.id),element('span','brass-label',item.name));
      button.setAttribute('aria-pressed',String(offset===0));
      button.onclick=()=>{if(offset){moveGallery(offset);shelf.children[1].focus({preventScroll:true})}};
      return button;
    });
    shelf.replaceChildren(...thumbnails);
    exhibit('exhibit',selected.id);
    get('exhibitNote').textContent=labels[selected.id]||selected.note;
    animateChange(get('exhibitArt'),direction);
  }
  function moveGallery(delta){
    positions[group]=wrap(positions[group]+delta,catalog[group].length);showGallery(delta);
  }
  function drawFlag(card,id,main){
    const s=stats[id],number=element(main?'h3':'span','flag-number',id);
    if(main)number.setAttribute('aria-label','Герой № '+id);
    const figure=element('div','flag-figure'),art=element('img');
    art.src='art/hero'+id+'.png';art.alt='';art.draggable=false;figure.append(art);
    const statsList=element('dl','flag-stats');
    for(const [label,value] of [['Сила',s.force],['Скорость',s.speed],['Здоровье',s.health]]){
      const cell=element('div');cell.append(element('dt','',label),element('dd','',value));statsList.append(cell);
    }
    const dodge=element('p','flag-dodge','Уворот '+Math.round(s.dodge*100)+'%');
    card.replaceChildren(number,figure,statsList,dodge);
  }
  function roster(delta=0){
    heroIndex=wrap(heroIndex+delta,ids.length);
    const stage=get('flagStage'),cards=stage.querySelectorAll('.hanging-flag');
    [-1,0,1].forEach((offset,i)=>drawFlag(cards[i],ids[wrap(heroIndex+offset,ids.length)],offset===0));
    const dots=get('heroDots');
    if(!dots.childElementCount)ids.forEach((id,i)=>{
      const dot=element('button');dot.setAttribute('aria-label','Герой № '+id);
      dot.onclick=()=>roster(i-heroIndex);dots.append(dot);
    });
    Array.from(dots.children).forEach((dot,i)=>dot.setAttribute('aria-pressed',String(i===heroIndex)));
    for(const card of cards)animateChange(card.querySelector('.flag-figure'),Math.sign(delta));
  }
  function carousel(dialog,surfaces,previous,next,move){
    get(previous).onclick=()=>move(-1);get(next).onclick=()=>move(1);
    dialog.addEventListener('keydown',e=>{
      if(e.target.closest('select,input')||!['ArrowRight','ArrowLeft'].includes(e.key))return;
      e.preventDefault();move(e.key==='ArrowRight'?1:-1);
    });
    for(const surface of surfaces){
      let touch=null,suppressClick=false;
      surface.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return;
        suppressClick=false;
        if(e.target.closest('.scene-arrow'))return;
        touch={id:e.pointerId,x:e.clientX,y:e.clientY};
      });
      surface.addEventListener('pointermove',e=>{
        if(touch?.id===e.pointerId&&Math.abs(e.clientX-touch.x)>9&&!surface.hasPointerCapture(e.pointerId))surface.setPointerCapture(e.pointerId);
      });
      surface.addEventListener('pointerup',e=>{
        if(touch?.id!==e.pointerId)return;
        const dx=e.clientX-touch.x,dy=e.clientY-touch.y;
        touch=null;
        if(Math.abs(dx)>28&&Math.abs(dx)>Math.abs(dy)){suppressClick=true;move(dx<0?1:-1)}
      });
      surface.addEventListener('pointercancel',()=>{touch=null});
      surface.addEventListener('click',e=>{if(suppressClick&&e.detail!==0){suppressClick=false;e.stopImmediatePropagation();e.preventDefault()}},true);
    }
  }
  function install(choose,pause){
    onPick=choose;onPause=pause;
    function openRoster(bot){
      onPause();editingBot=bot;
      heroIndex=ids.indexOf(bot?botHero():data.hero);
      get('rosterTitle').textContent=bot?'Герой бота':'Выбрать героя';
      get('autoBot').hidden=!bot;
      get('rosterDifficulty').closest('label').hidden=!bot;
      get('autoBot').setAttribute('aria-pressed',String(data.botHero===null));
      roster();get('roster').showModal();
    }
    get('openBotRoster').disabled=get('openRoster').disabled=get('openGallery').disabled=false;
    get('openRoster').onclick=()=>openRoster(false);
    get('openBotRoster').onclick=()=>openRoster(true);
    get('openGallery').onclick=()=>{onPause();showGallery();get('gallery').showModal()};
    for(const id of ['roster','gallery']){
      const d=get(id);d.querySelector('.club-close').onclick=()=>d.close();d.addEventListener('close',pump);
    }
    get('venue').addEventListener('close',pump);
    get('readInfo').onclick=accept;get('discovery').addEventListener('cancel',e=>{e.preventDefault();accept()});
    carousel(get('roster'),[get('flagStage')],'prevHero','nextHero',roster);
    carousel(get('gallery'),[get('displayCase'),get('exhibits')],'prevExhibit','nextExhibit',moveGallery);
    function pick(id){
      let changed;
      if(editingBot){
        const previous=botHero();data.botHero=id;changed=previous!==botHero();
      }else{changed=data.hero!==id;data.hero=id}
      save();get('roster').close();if(changed)onPick();
    }
    get('autoBot').onclick=()=>pick(null);
    get('pickHero').onclick=()=>pick(ids[heroIndex]);
  }
  const paused=()=>['venue','briefing','result','gallery','roster','discovery'].some(id=>get(id).open);
  const full=get('full'),root=document.documentElement;
  function syncFull(){const is=Boolean(document.fullscreenElement||document.webkitFullscreenElement||root.classList.contains('court-immersive'));full.setAttribute('aria-pressed',String(is));full.title=is?'Свернуть экран':'На весь экран';full.setAttribute('aria-label',full.title)}
  full.onclick=async()=>{try{
    if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else if(root.requestFullscreen||root.webkitRequestFullscreen)await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);
    else{root.classList.toggle('court-immersive');get('status').textContent=root.classList.contains('court-immersive')?'Экран развёрнут в пределах браузера':'Обычный экран'}
  }catch{get('status').textContent='Браузер ограничил полноэкранный режим'}syncFull()};
  document.addEventListener('fullscreenchange',syncFull);document.addEventListener('webkitfullscreenchange',syncFull);
  return {data,save,stats,ids,botHero,illustration,discover,install,paused,pump};
})();