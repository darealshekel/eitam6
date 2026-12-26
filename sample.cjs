const {chromium}=require('playwright-core');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:640}});
 await page.addInitScript(()=>{
   window.cues=[];
   document.addEventListener('enginecue',e=>window.cues.push(e.detail));
 });
 page.on('pageerror',err=>console.error(err.message));
 await page.goto("http://127.0.0.1:8786/");
 await page.waitForFunction(()=>document.querySelector("video")?.currentTime>1);
 await page.keyboard.press('j');
 await page.waitForTimeout(2300);
 await page.evaluate(()=>{
 const v=document.querySelector("video");
 const c=document.createElement('canvas');c.width=380;c.height=18*60;
 const ctx=c.getContext('2d');
 let i=0;window.samples=c;
 const t=setInterval(()=>{
   const sx=v.videoWidth/1600,sy=v.videoHeight/800;
   ctx.drawImage(v,1340*sx,690*sy,190*sx,60*sy,(i%2)*190,Math.floor(i/2)*60,190,60);
   if(++i>=36)clearInterval(t);
 },200)
 });
 await page.screenshot({path:'Saved/start.jpg',quality:94});
 await page.keyboard.down('Space');await page.keyboard.down('w');
 await page.waitForTimeout(1100);await page.keyboard.up('Space');
 await page.waitForTimeout(3400);await page.keyboard.up('w');
 await page.keyboard.down('s');await page.waitForTimeout(2600);
 await page.keyboard.up('s');
 const data=await page.evaluate(()=>window.samples.toDataURL('image/jpeg',.96));
 require('fs').writeFileSync('Saved/readout.jpg',Buffer.from(data.split(',')[1],'base64'));
 const cues=await page.evaluate(()=>window.cues);
 console.log(cues);
 const assert=require('node:assert/strict');
 assert.deepEqual(cues.slice(0,2).map(c=>c.name),['neutral','up']);
 assert.ok(cues.some(c=>c.name==='up'&&c.gear===2&&c.offset>0));
 assert.ok(cues.some(c=>c.name==='down'));
 await page.getByTitle('Mute').click();
 await page.keyboard.down('w');await page.waitForTimeout(500);await page.keyboard.up('w');
 assert.equal(await page.evaluate(()=>window.cues.length),cues.length);
 await page.keyboard.press('j');await page.waitForTimeout(2200)
 } finally{await browser.close()}
})()
