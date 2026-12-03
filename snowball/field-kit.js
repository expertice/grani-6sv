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
  item('wet',1,'Мокрые варежки','Варежки время от времени подпрыгивают. Попадание ограничивает мощность следующего броска до 80%. Варежки остаются на поле.',1);
  item('boot',1,'Снег в ботинке','Ботинок подпрыгивает. Попадание отнимает шаг в следующий ход бросившего, оставляя хотя бы один. Ботинок остаётся на поле.',4);
  item('hat',1,'Шапка на глаза','Попадание в прыгучую шапку скрывает подсказку прицела, мини-карту и след прошлого броска до следующего броска. Шапка остаётся на поле.',7);
  for(const [id,n,d] of [['sparrow','Воробей',8],['crow','Ворона',15],['gull','Чайка',23]])
    item(id,1,n,'Сбитая птица возвращается к хозяину снежка. Он падает, теряет '+d+' здоровья и пропускает ход.',id);
  item('wind',2,'Сквозняк','В полосе над флюгером ветер сносит снежок в сторону, куда вытянут рукав. За пределами полосы снежок летит свободно.',2);
  item('net',2,'Сетка','Натянутая сетка ловит первый попавший в неё снежок. Провисшая сетка пропускает все следующие броски до конца раунда.',5);
  item('ring',2,'Кольцо-маятник','Кольцо раскачивается. Через середину снежок пройдёт, а удар об обод остановит его. Можно перебросить и сверху.',8);
  for(const [i,n] of ['Ёлочка','Пушистая ель','Высокая ель'].entries())
    item('tree'+i,2,n,'Ветки пружинят и отбрасывают снежок в случайную сторону. Если после рикошета сбить птицу, она запомнит бросившего.','w'+(3+i));
  const unlocks=[['wind',6],['wet',7],['net',8],['boot',9],['ring',10],['hat',11]];
  const rewards=['glove','press','board'],boxes=['green','red','blue'];
  const atlasURL='art/exhibits.png', cell=294;
  // Dimensions are in world units. The pivots are pixels in the original gallery cells.
  const layout={
    wet:{size:52,ax:147,ay:249,foot:14}, boot:{size:50,ax:147,ay:280,foot:17},
    hat:{size:52,ax:147,ay:280,foot:18}, wind:{size:90,ax:58,ay:260,foot:12},
    net:{size:102,ax:147,ay:253,foot:36}, ring:{size:110,ax:84,ay:283,foot:13}
  };
  let art, pixels, ringStand, ringSwing;
  function paintCell(c,id,x=0,y=0,w=cell,h=cell){
    const n=items[id].art;
    c.drawImage(art,(n%3)*cell,Math.floor(n/3)*cell,cell,cell,x,y,w,h);
  }
  async function load(){
    art=await DuelActors.loadImage(atlasURL);
    const sheet=document.createElement('canvas');sheet.width=art.width;sheet.height=art.height;
    const g=sheet.getContext('2d');g.drawImage(art,0,0);
    pixels=g.getImageData(0,0,sheet.width,sheet.height).data;
    ringStand=document.createElement('canvas');ringStand.width=ringStand.height=cell;
    ringSwing=ringStand.cloneNode();const stand=ringStand.getContext('2d'),swing=ringSwing.getContext('2d');
    paintCell(stand,'ring');
    for(const [x,y,w,h] of [[180,46,89,61],[139,107,130,130]]){
      swing.drawImage(ringStand,x,y,w,h,x,y,w,h);stand.clearRect(x,y,w,h);
    }
  }
  function settle(field,mask){
    for(const p of field)p.support=Arena.support(mask,p.x,layout[p.id].foot);
  }
  function place(stage,mask,trees,random=Math.random){
    const pool=unlocks.filter(v=>v[1]<=stage).map(v=>v[0]);
    if(!pool.length)return [];
    const chosen=[pool.pop()];
    if(stage>11){pool.push(chosen.pop());chosen.push(pool.splice(Math.floor(random()*pool.length),1)[0])}
    while(chosen.length<Math.min(3,1+Math.floor((stage-6)/3))&&pool.length)chosen.push(pool.splice(Math.floor(random()*pool.length),1)[0]);
    const xs=[275,342,409,477,546,613,683],used=trees.map(t=>t.x);
    const field=chosen.map(id=>{
      const space=x=>Math.min(300,...used.map(v=>Math.abs(v-x)));
      const candidates=xs.filter(x=>space(x)>38);
      const x=candidates.length?candidates[Math.floor(random()*candidates.length)]:xs.reduce((a,b)=>space(a)>space(b)?a:b);
      used.push(x);xs.splice(xs.indexOf(x),1);
      return {id,x,dir:random()<.5?-1:1,phase:random()*Math.PI*2,spent:false};
    });
    settle(field,mask);return field;
  }
  function jump(p,t){
    if(items[p.id].group!==1)return 0;
    const period=3.4+p.phase*.23,phase=(t+p.phase*.32)%period;
    const arc=u=>4*u*(1-u);
    if(phase<1.38)return (86+p.phase*4)*arc(phase/1.38);
    if(phase<1.83)return 13*arc((phase-1.38)/.45);
    return 0;
  }
  function swingAngle(p,t){return Math.sin(t*1.65+p.phase)*.52}
  function opaque(id,x,y){
    x=Math.floor(x);y=Math.floor(y);
    if(x<0||y<0||x>=cell||y>=cell)return false;
    const n=items[id].art;
    return pixels[((Math.floor(n/3)*cell+y)*art.width+n%3*cell+x)*4+3]>100;
  }
  function probe(field,b,dt,oldX,oldY,t){
    for(const p of field){
      const shape=layout[p.id],s=p.support;
      const dx=b.x-p.x, air=jump(p,t),dy=b.y-s.y+air;
      const x=dx*s.cos+dy*s.sin,y=-dx*s.sin+dy*s.cos;
      if(p.id==='wind'){
        if(Math.abs(x)<40&&y<0&&y>-215)b.vx+=p.dir*265*dt;
        continue;
      }
      if(p.spent||Math.abs(x)>shape.size+5||y>7||y< -shape.size-6)continue;
      const k=cell/shape.size,u=x*k+shape.ax,v=y*k+shape.ay;
      let hit=false;
      if(p.id==='net'){
        const span=(u-43)/204;
        if(span>=0&&span<=1){
          const sag=4*span*(1-span);
          hit=v>=57+50*sag-3*k&&v<=76+140*sag+3*k;
        }
      }else if(p.id==='ring'){
        const angle=swingAngle(p,t),cx=u-203,cy=v-46;
        const rx=cx*Math.cos(angle)+cy*Math.sin(angle)+203;
        const ry=-cx*Math.sin(angle)+cy*Math.cos(angle)+46;
        const d=Math.hypot((rx-203)/59,(ry-172)/61);
        hit=d>=.65-3*k/60&&d<=1+3*k/60;
      }else{
        const r=3*k;
        hit=opaque(p.id,u,v)||opaque(p.id,u-r,v)||opaque(p.id,u+r,v)||opaque(p.id,u,v-r)||opaque(p.id,u,v+r);
      }
      if(hit){b.obstacle=p;return 'kit'}
    }
    return '';
  }
  function collide(b,actor){
    const p=b.obstacle;
    if(p.id==='ring')return 'Снежок ударил в обод';
    if(p.id==='net'){p.spent=true;return 'Сетка поймала снежок'}
    actor[p.id]=true;return items[p.id].name+' · штраф бросившему';
  }
  function draw(c,field,t){
    for(const p of field){
      const a=layout[p.id],s=p.support,k=a.size/cell;
      c.save();c.translate(p.x,s.y-jump(p,t));c.rotate(s.angle);
      c.scale(k*(p.id==='wind'?p.dir:1),k);c.translate(-a.ax,-a.ay);
      if(p.id==='ring'){
        c.drawImage(ringStand,0,0);c.translate(203,46);c.rotate(swingAngle(p,t));c.drawImage(ringSwing,-203,-46);
      }else if(p.id==='net'&&p.spent){
        const n=items.net.art,sx=n%3*cell,sy=Math.floor(n/3)*cell;
        for(let x=0;x<cell;x+=4){
          const w=Math.min(4,cell-x),u=Arena.clamp((x-59)/175,0,1),sag=4*u*(1-u);
          c.drawImage(art,sx+x,sy,w,cell,x,125*sag,w,cell*(1-.38*sag));
        }
      }else if(p.id==='wind'){
        const sx=items.wind.art*cell;
        c.drawImage(art,sx,140,cell,cell-140,0,140,cell,cell-140);
        c.drawImage(art,sx,0,105,140,0,0,105,140);
        for(let x=105;x<cell;x+=6){
          const w=Math.min(6,cell-x),offset=(x-105)/189*6*Math.sin(t*3.4-x*.016);
          c.drawImage(art,sx+x,0,w,140,x,offset,w,140);
        }
      }else paintCell(c,p.id);
      c.restore();
    }
  }
  return {items,rewards,boxes,atlasURL,load,drawPaper:paintCell,place,settle,probe,collide,draw};
})();