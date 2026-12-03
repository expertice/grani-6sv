'use strict';
const Club=(()=>{
  const get=id=>document.getElementById(id);
  const stats={'09':{force:25,speed:4,health:102,dodge:.09},'02':{force:24,speed:4,health:102,dodge:.11},'29':{force:24,speed:4,health:103,dodge:.10},'14':{force:25,speed:4,health:101,dodge:.10}};
  const ids=['09','02',...(window.snowClubExtras||[])],cats=['Бусты','Штрафы','Помехи'],key='snow226-club-v1';
  let data={hero:'09',stage:1,seen:[],prize:null,awaiting:false};
  try{const saved=JSON.parse(localStorage.getItem(key));if(saved){
    if(ids.includes(saved.hero))data.hero=saved.hero;
    if(Number.isSafeInteger(saved.stage)&&saved.stage>0)data.stage=saved.stage;
    if(Array.isArray(saved.seen))data.seen=[...new Set(saved.seen.filter(id=>Object.hasOwn(FieldKit.items,id)))];
    if(FieldKit.rewards.includes(saved.prize))data.prize=saved.prize;
    data.awaiting=saved.awaiting===true&&data.stage>=3&&!data.prize;
  }}catch{}
  function save(){try{localStorage.setItem(key,JSON.stringify(data))}catch{}}
  let assets,onPick,onPause,heroIndex=0,group=0,entry='glove',queue=[],current=null;
  const atlasCache={};
  function illustration(id){
    const art=FieldKit.items[id].art,el=document.createElement('span');el.className='item-art';el.setAttribute('aria-hidden','true');
    if(typeof art==='number'){el.style.backgroundImage='url(club-items.png)';el.style.backgroundSize='300% 300%';el.style.backgroundPosition=(art%3)*50+'% '+Math.floor(art/3)*50+'%'}
    else if(/^w\d$/.test(art)){const i=+art[1];el.style.backgroundImage='url(winter-props.png)';el.style.backgroundSize='300% 200%';el.style.backgroundPosition=i%3*50+'% '+Math.floor(i/3)*100+'%';el.style.aspectRatio='1'}
    else{
      if(!atlasCache[id]){const c=document.createElement('canvas');c.width=180;c.height=128;const g=c.getContext('2d');const z=118/SnowBirds.types[id].size;g.scale(z,z);SnowBirds.drawOnSnow(g,{species:id,x:90/z,y:86/z,state:'flying',wave:300,phase:.7,fear:0,facing:1},.06,()=>200);atlasCache[id]=c.toDataURL()}
      el.style.backgroundImage='url('+atlasCache[id]+')';
    }
    return el;
  }
  function exhibit(prefix,id){const item=FieldKit.items[id];get(prefix+'Art').replaceChildren(illustration(id));get(prefix+'Title').textContent=item.name;get(prefix+'Note').textContent=item.note}
  function discover(id){if(!Object.hasOwn(FieldKit.items,id)||data.seen.includes(id)||queue.includes(id)||current===id)return;queue.push(id);pump()}
  function pump(){
    if(current||!queue.length||get('gallery').open||get('roster').open||get('settings').open)return;
    current=queue.shift();onPause?.();exhibit('discovery',current);get('discovery').showModal();get('readInfo').focus();
  }
  function accept(){if(!current)return;data.seen.push(current);save();current=null;get('discovery').close();pump()}
  function gallery(){
    const tabs=get('categories');tabs.replaceChildren();
    cats.forEach((v,i)=>{const b=document.createElement('button');b.textContent=v;b.setAttribute('aria-pressed',String(i===group));b.onclick=()=>{group=i;entry=Object.values(FieldKit.items).find(it=>it.group===i).id;gallery();tabs.children[i].focus()};tabs.append(b)});
    const shelf=get('exhibits');shelf.replaceChildren();
    for(const it of Object.values(FieldKit.items).filter(it=>it.group===group)){
      const b=document.createElement('button');b.append(illustration(it.id),it.name);b.dataset.id=it.id;b.setAttribute('aria-pressed',String(it.id===entry));
      b.onclick=()=>{entry=it.id;for(const btn of shelf.children)btn.setAttribute('aria-pressed',String(btn.dataset.id===entry));exhibit('exhibit',entry)};shelf.append(b);
    }
    exhibit('exhibit',entry);
  }
  function cardImage(id){return id==='02'?'hero-02-hq.png':assets[id+'-hero'].src}
  function roster(delta=0){
    heroIndex=(heroIndex+delta+ids.length)%ids.length;
    const id=ids[heroIndex],s=stats[id];get('heroArt').src=cardImage(id);get('heroArt').alt='Герой № '+id+' в геройской позе';get('heroName').textContent='Герой № '+id;
    for(const [name,off] of [['prevHero',-1],['nextHero',1]])get(name).querySelector('img').src=cardImage(ids[(heroIndex+off+ids.length)%ids.length]);
    const dl=get('heroStats');dl.replaceChildren();
    for(const [name,value] of [['Сила',s.force],['Шаги',s.speed],['Здоровье',s.health],['Уворот',Math.round(s.dodge*100)+'%']]){
      const cell=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;cell.append(dt,dd);dl.append(cell);
    }
    const dots=get('heroDots');if(!dots.childElementCount)ids.forEach((n,i)=>{const b=document.createElement('button');b.setAttribute('aria-label','Герой № '+n);b.onclick=()=>{heroIndex=i;roster()};dots.append(b)});
    for(let i=0;i<ids.length;i++)dots.children[i].setAttribute('aria-pressed',String(i===heroIndex));
  }
  function install(images,choose,pause){
    assets=images;onPick=choose;onPause=pause;get('pickPortrait').src=assets[data.hero+'-hero'].src;
    get('openRoster').disabled=get('openGallery').disabled=false;
    get('openRoster').onclick=()=>{heroIndex=ids.indexOf(data.hero);roster();get('roster').showModal()};
    get('openGallery').onclick=()=>{gallery();get('gallery').showModal()};
    for(const id of ['roster','gallery']){
      const d=get(id);d.querySelector('.club-close').onclick=()=>d.close();d.addEventListener('close',pump);
    }
    get('settings').addEventListener('close',pump);
    get('readInfo').onclick=accept;get('discovery').addEventListener('cancel',e=>{e.preventDefault();accept()});
    get('nextHero').onclick=()=>roster(1);get('prevHero').onclick=()=>roster(-1);
    get('roster').addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();roster(e.key==='ArrowRight'?1:-1)}});
    const card=get('heroCard');let touch=null;
    card.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;touch={id:e.pointerId,x:e.clientX,y:e.clientY};card.setPointerCapture(e.pointerId)};
    card.onpointerup=e=>{if(touch?.id===e.pointerId){const dx=e.clientX-touch.x,dy=e.clientY-touch.y;if(Math.abs(dx)>28&&Math.abs(dx)>Math.abs(dy))roster(dx<0?1:-1);touch=null}};
    card.onpointercancel=card.onlostpointercapture=()=>{touch=null};
    get('pickHero').onclick=()=>{const id=ids[heroIndex],changed=id!==data.hero;data.hero=id;save();get('pickPortrait').src=assets[id+'-hero'].src;get('roster').close();get('settings').close();if(changed)onPick(id)};
  }
  const paused=()=>['settings','result','gallery','roster','discovery'].some(id=>get(id).open);
  const full=get('full'),root=document.documentElement;
  function syncFull(){const is=Boolean(document.fullscreenElement||document.webkitFullscreenElement||root.classList.contains('court-immersive'));full.setAttribute('aria-pressed',String(is));full.title=is?'Свернуть экран':'На весь экран';full.setAttribute('aria-label',full.title)}
  full.onclick=async()=>{try{
    if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else if(root.requestFullscreen||root.webkitRequestFullscreen)await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);
    else{root.classList.toggle('court-immersive');get('status').textContent=root.classList.contains('court-immersive')?'Экран развёрнут в пределах браузера':'Обычный экран'}
  }catch{get('status').textContent='Браузер ограничил полноэкранный режим'}syncFull()};
  document.addEventListener('fullscreenchange',syncFull);document.addEventListener('webkitfullscreenchange',syncFull);
  return {data,save,stats,ids,illustration,discover,install,paused,pump};
})();