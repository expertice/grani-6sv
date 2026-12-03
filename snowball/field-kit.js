'use strict';
const FieldKit=(()=>{
  const items={};
  function item(id,group,name,note,art){items[id]={id,group,name,note,art}}
  item('glove',0,'Крага ловца','Первое попадание снежком наносит вдвое меньше урона. После этого крага израсходована.',0);
  item('press',0,'Снежный пресс','Следующий снежок пробивает один тонкий слой снега толщиной до половины шага. Толстый сугроб его остановит.',3);
  item('board',0,'Планшет капитана','При следующем прицеливании виден весь расчётный путь снежка до первого столкновения.',6);
  item('green',0,'Зелёная коробка','Наступите на подарок. До конца раунда он даёт ещё один шаг за ход и прибавляет 10 процентных пунктов к шансу уворота. С уровня 5 попадание снежком выпускает чайку.','w0');
  item('red',0,'Красная коробка','Наступите на подарок, чтобы восстановить до 25 единиц здоровья. С уровня 5 попадание снежком выпускает ворону.','w1');
  item('blue',0,'Синяя коробка','Наступите на подарок, чтобы удвоить урон следующего снежка. С уровня 5 попадание снежком выпускает воробья.','w2');
  item('wet',1,'Мокрые варежки','Попадание в бордовую мишень намочит варежки бросившего. Мощность его следующего броска ограничена 80%.',1);
  item('boot',1,'Снег в ботинке','Попадание в эту мишень отнимает один шаг в следующий ход бросившего. У него останется хотя бы один шаг.',4);
  item('hat',1,'Шапка на глаза','Сбейте эту мишень — и до следующего броска у вас пропадёт мини-карта. Вместе с ней исчезнут подсказка прицела и след прошлого броска.',7);
  for(const [id,n,d] of [['sparrow','Воробей',8],['crow','Ворона',15],['gull','Чайка',23]])
    item(id,1,n,'Сбитая птица возвращается к хозяину снежка. Он падает, теряет '+d+' здоровья и пропускает ход.',id);
  item('wind',2,'Сквозняк','В полосе над флюгером ветер сносит снежок в сторону, куда вытянут рукав. За пределами полосы снежок летит свободно.',2);
  item('net',2,'Сетка','Натянутая сетка ловит первый попавший в неё снежок. Провисшая сетка пропускает все следующие броски до конца раунда.',5);
  item('ring',2,'Кольцо-маятник','Кольцо раскачивается. Через середину снежок пройдёт, а удар об обод остановит его. Можно перебросить и сверху.',8);
  for(const [i,n] of ['Ёлочка','Пушистая ель','Высокая ель'].entries())
    item('tree'+i,2,n,'Ветки пружинят и отбрасывают снежок в случайную сторону. Если после рикошета сбить птицу, она запомнит бросившего.','w'+(3+i));
  const unlocks=[['wind',6],['wet',7],['net',8],['boot',9],['ring',10],['hat',11]];
  const rewards=['glove','press','board'],boxes=['green','red','blue'];
  let art;
  async function load(){art=await DuelActors.loadImage('club-items.png')}
  function drawPaper(ctx,id,x,y,w,h){
    const n=items[id].art;
    ctx.drawImage(art,(n%3)*180,Math.floor(n/3)*128,180,128,x,y,w,h);
  }
  function place(stage,mask,trees,random=Math.random){
    const pool=unlocks.filter(v=>v[1]<=stage).map(v=>v[0]);
    if(!pool.length)return [];
    const chosen=[pool.pop()];
    if(stage>11){pool.push(chosen.pop());chosen.push(pool.splice(Math.floor(random()*pool.length),1)[0])}
    while(chosen.length<Math.min(3,1+Math.floor((stage-6)/3))&&pool.length)chosen.push(pool.splice(Math.floor(random()*pool.length),1)[0]);
    const xs=[275,342,409,477,546,613,683],used=trees.map(t=>t.x);
    return chosen.map(id=>{
      const space=x=>Math.min(300,...used.map(v=>Math.abs(v-x)));
      const candidates=xs.filter(x=>space(x)>38);
      const x=candidates.length?candidates[Math.floor(random()*candidates.length)]:xs.reduce((a,b)=>space(a)>space(b)?a:b);
      used.push(x);xs.splice(xs.indexOf(x),1);
      return {id,x,foot:Arena.ground(mask,x),dir:random()<.5?-1:1,phase:random()*Math.PI*2,spent:false};
    });
  }
  function hoop(p,t){const a=Math.sin(t*1.65+p.phase)*.68;return {x:p.x+29*Math.sin(a),y:p.foot-117+29*Math.cos(a)}}
  function probe(field,b,dt,oldX,oldY,t){
    for(const p of field){
      if(p.spent)continue;
      if(p.id==='wind'){
        if(Math.abs(b.x-p.x)<37&&b.y<p.foot&&b.y>p.foot-215)b.vx+=p.dir*265*dt;
      }else if(p.id==='net'){
        const dx=Math.abs(b.x-p.x);
        if(dx<38&&b.y>=p.foot-72+11*(1-(dx/38)**2)&&b.y<=p.foot-11){b.obstacle=p;return 'kit'}
      }else if(p.id==='ring'){
        const a=hoop(p,t-dt),h=hoop(p,t),before=oldX-a.x,after=b.x-h.x;
        if(before*after<=0&&before!==after){
          const f=before/(before-after),dy=Math.abs(oldY+(b.y-oldY)*f-(a.y+(h.y-a.y)*f));
          if(dy>=11&&dy<=24){b.obstacle=p;return 'kit'}
        }
      }else if(Math.hypot((b.x-p.x)*.85,b.y-(p.foot-62))<=21){b.obstacle=p;return 'kit'}
    }
    return '';
  }
  function collide(b,actor){
    const p=b.obstacle;
    if(p.id==='ring')return 'Снежок ударил в обод';
    p.spent=true;
    if(p.id==='net')return 'Сетка поймала снежок';
    actor[p.id]=true;return items[p.id].name+' · штраф бросившему';
  }
  function draw(c,field,t){
    c.save();c.lineCap='round';c.lineJoin='round';
    function line(x,y,xx,yy,color,w){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke()}
    for(const p of field){
      const x=p.x,y=p.foot;
      if(p.id==='wind'){
        line(x,y,x,y-86,'#4e4b46',4);line(x,y-86,x+7*p.dir,y-93,'#c89b56',3);
        c.save();c.translate(x+7*p.dir,y-93);c.scale(p.dir,1);
        for(let i=0;i<5;i++){const wave=n=>Math.sin(t*4-n*.7)*n*.55;
          c.fillStyle=i%2?'#ead9aa':'#be4937';c.beginPath();c.moveTo(i*7,wave(i)-7+i*.8);c.lineTo((i+1)*7,wave(i+1)-7+(i+1)*.8);c.lineTo((i+1)*7,wave(i+1)+7-(i+1)*.8);c.lineTo(i*7,wave(i)+7-i*.8);c.closePath();c.fill()}
        c.restore();
      }else if(p.id==='net'){
        for(const side of [-1,1])line(x+side*38,y,x+side*38,y-74,'#384a53',5);
        const point=(k,row)=>{const u=k/10,sag=Math.sin(u*Math.PI);return [x-38+u*76,y-72+sag*(p.spent?50:9)+row*(p.spent?3:12)]};
        for(let k=0;k<10;k++)for(let row=0;row<5;row++){
          const a=point(k,row);for(const off of [0,1])line(...a,...point(k+1,Math.min(5,row+off)),'#345c54',1.45)}
      }else if(p.id==='ring'){
        const h=hoop(p,t);line(x-32,y,x-32,y-117,'#76522e',6);line(x-32,y-117,x,y-117,'#9b6838',7);
        line(x,y-117,h.x,h.y-17,'#806037',2);c.beginPath();c.ellipse(h.x,h.y,13,18,0,0,Math.PI*2);c.strokeStyle='#724719';c.lineWidth=5;c.stroke();c.strokeStyle='#efc77d';c.lineWidth=2;c.stroke();
      }else if(!p.spent){
        line(x,y,x,y-62,'#725437',4);c.fillStyle='#742d42';c.fillRect(x-22,y-82,44,40);
        drawPaper(c,p.id,x-17,y-78,34,27);c.fillStyle='#efcc8d';c.fillRect(x-20,y-47,40,2);
      }
    }
    c.restore();
  }
  return {items,rewards,boxes,load,drawPaper,place,probe,collide,draw,hoop};
})();