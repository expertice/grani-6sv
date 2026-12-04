'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=process.cwd(),target=path.join(root,'production/reel/minute-frames');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf','.wav':'audio/wav'};
(async()=>{
  await fs.mkdir(target,{recursive:true});
  const server=http.createServer(async(req,res)=>{try{
    let pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if(pathname.endsWith('/'))pathname+='index.html';
    const name=path.resolve(root,'.'+pathname);if(!name.startsWith(root+path.sep))throw Error();
    const data=await fs.readFile(name);res.writeHead(200,{'Content-Type':types[path.extname(name)]||'application/octet-stream'});res.end(data)
  }catch{res.writeHead(404);res.end()}});
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const host='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  try{
    const page=await browser.newPage({viewport:{width:432,height:768},deviceScaleFactor:2,reducedMotion:'reduce'});
    async function go(url){await page.goto(host+url,{waitUntil:'networkidle'});await page.evaluate(()=>document.fonts.ready)}
    async function shot(key){await page.evaluate(async()=>{await Promise.all(Array.from(document.images,i=>i.decode().catch(()=>{})));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
      await page.screenshot({path:path.join(target,key+'.jpg'),type:'jpeg',quality:90});console.log('captured',key)}
    await go('/');await shot('home');await page.locator('#openTeacherLetter').click();await shot('letter');
    const scroll=await page.locator('.letter-scroll').evaluate(e=>{e.scrollTop=e.scrollHeight;return e.scrollTop/e.clientHeight});await shot('letterEnd');
    await go('/stories/');for(let i=0;i<5;i++){if(i)await page.locator('#next').click();await shot('shelf'+i)}
    await page.locator('#openDrawer').click();await shot('drawer');
    await go('/snowball/play.html');await page.locator('#enterGame').click();await page.locator('#openRoster').click();
    for(let i=0;i<4;i++){if(i)await page.locator('#nextHero').click();await shot('hero'+i)}
    await page.keyboard.press('Escape');await page.locator('#openGallery').click();
    for(const [i,t] of ['Бусты','Штрафы','Помехи'].entries()){await page.locator('#categories').getByRole('button',{name:t}).click();await shot('exhibit'+i)}
    await page.keyboard.press('Escape');await page.locator('#openVenue').click();await shot('venue');await page.keyboard.press('Escape');
    await page.locator('#fine').click();await shot('aim');await page.locator('#throw').click();
    const canvas=await page.locator('#field').elementHandle();
    const film=await canvas.evaluate(async(el)=>{
      const result=[],sample=document.createElement('canvas');sample.width=360;sample.height=640;const g=sample.getContext('2d',{alpha:false});
      const start=performance.now();for(let i=0;i<72;i++){const due=start+i*1000/18;while(performance.now()<due)await new Promise(r=>requestAnimationFrame(r));g.drawImage(el,0,0,sample.width,sample.height);result.push(sample.toDataURL('image/jpeg',.79).split(',')[1])}return result;
    });
    const output=await browser.newPage({viewport:{width:1440,height:1280}});
    for(let i=0;i<9;i++){
      const group=film.slice(i*8,(i+1)*8);const jpg=await output.evaluate(async(data)=>{
        const c=document.createElement('canvas');c.width=1440;c.height=1280;const g=c.getContext('2d');
        for(const [j,s] of data.entries()){const im=new Image();im.src='data:image/jpeg;base64,'+s;await im.decode();g.drawImage(im,(j%4)*360,(j>>2)*640)}return c.toDataURL('image/jpeg',.88).split(',')[1]
      },group);
      await fs.writeFile(path.join(target,'live'+i+'.jpg'),Buffer.from(jpg,'base64'));
    }
    const {execFileSync}=require('node:child_process');
    for(const [key,file,begin] of [['roses','17150188456625',1.2],['camp','18278669486769',4.2]]){
      execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-ss',String(begin),'-i',path.join(root,'stories/media',file+'.mp4'),'-t','3','-vf','fps=16,scale=416:240:force_original_aspect_ratio=increase,crop=416:240,tile=4x2','-frames:v','6','-start_number','0','-q:v','3',path.join(target,key+'%d.jpg')]);
    }
    await fs.writeFile(path.join(target,'capture.json'),JSON.stringify({scroll,shots:72,sourceFps:18,viewport:[432,768]}));
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
