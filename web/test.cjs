const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const mobile=process.argv.includes('mobile');
 const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1366,height:768},isMobile:mobile,hasTouch:mobile});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,250))});
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,420))});
 page.on('response',r=>{if(!r.ok())console.log(r.status(),r.url().slice(0,100))});
 await page.addInitScript(()=>{
    window.speech=[];
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){return play.call(this).then(()=>window.speech.push(this.src))};
 });
 await page.goto(process.argv.find(arg=>arg.startsWith('https://'))||'http://127.0.0.1:8791/');
 await page.waitForSelector('#load[hidden]',{state:'attached',timeout:45000});
 const snap=async name=>{
   await page.waitForTimeout(520);
   const pixels=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
     const c=document.createElement('canvas');c.width=80;c.height=40;
     const ctx=c.getContext('2d');ctx.drawImage(document.querySelector('#game canvas'),0,0,80,40);
     const data=ctx.getImageData(0,0,80,40).data.filter((_,i)=>i%4===1);
     resolve(new Set(data).size);
   })));
   console.log(name,pixels,await page.locator('#speed strong').textContent());
   await page.screenshot({path:'Saved/'+(mobile?'touch':'pc')+name+'.jpg',quality:90});
   assert.ok(pixels>24);
 };
 await snap('web');
 const act=title=>page.getByTitle(title)[mobile?'tap':'click']();
 await act('Leave car (E)');await snap('foot');
 await act('Talk (T)');
 await page.waitForFunction(()=>window.speech.length>0);
 await snap('talk');
 await act('Enter car (E)');await act('Off-road (U)');await snap('trail');
 const cdp=await page.context().newCDPSession(page);
 if(mobile){
   const r=await page.getByTitle('Accelerate').boundingBox();
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+30,y:r.y+30}]});
 }else await page.keyboard.down('w');
 await page.waitForFunction(()=>Number(document.querySelector('#speed strong').textContent)>12);
 await snap('advance');
 if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 else await page.keyboard.up('w');
 await act('Restart (R)');
 if(mobile){await page.setViewportSize({width:390,height:844});assert.ok(await page.locator('#rotate').isVisible())}
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,320));process.exitCode=1});
