const {chromium}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
const mobile=process.argv.includes('mobile');
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:640},hasTouch:mobile,isMobile:mobile});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(()=>{
 window.cues=[];
 document.addEventListener('enginecue',e=>window.cues.push(e.detail.name));
});
page.on('console',msg=>{if(/error|warn/i.test(msg.type()))console.log(msg.text().slice(0,140))});
await page.goto(mobile?fs.readFileSync('Saved/Phone.txt','utf8'):'http://127.0.0.1:8786/');
const pause=t=>page.waitForTimeout(t)
const snap=async name=>{
 await pause(550);
 const stats=await page.evaluate(()=>{
 const v=document.querySelector('video');if(!v)return 'no video';
 const c=document.createElement('canvas');c.width=96;c.height=48;
 const ctx=c.getContext('2d');ctx.drawImage(v,0,0,96,48);
 const a=ctx.getImageData(0,0,96,48).data.filter((_,i)=>i%4===1);
 return [v.videoWidth,v.videoHeight,v.currentTime,Math.round(a.reduce((s,i)=>s+i,0)/a.length),new Set(a).size];
 });
 console.log(name,stats);
 assert.ok(stats[4]>30,name+' has no image');
 await page.screenshot({path:'Saved/'+name+'.jpg',quality:93})
};
await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0.25,null,{timeout:13000}).catch(()=>{});
await snap(mobile?'phone':'drive');
if(process.argv.includes('test')){
 if(mobile){
  const button=page.getByTitle('Accelerate'),box=await button.boundingBox();
  if(!box)throw Error('No accelerator');
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+33,y:box.y+33}]});
  await pause(1750);await snap('moving');
  assert.ok(await page.evaluate(()=>window.cues.includes('up')));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await pause(1450);await snap('impact');
  assert.ok(await page.evaluate(()=>window.cues.includes('down')));
  await page.getByTitle('Target range').tap();
 }else await page.keyboard.press('k')
 await pause(4300);await snap('range');
 await page.keyboard.down('w');await pause(1200);await page.keyboard.up('w');
 if(mobile)await page.getByTitle('Shoot').tap();else await page.mouse.click(640,320);
 await snap('shoot');
 await page.keyboard.press('j');await pause(1700);await snap('return');
 await page.getByTitle('Off-road').click();await pause(3900);await snap('truck');
 await page.getByTitle('Sports car').click();await pause(2400);await snap('sports');
 if(mobile){
  await page.setViewportSize({width:390,height:844});await snap('portrait');
  assert.ok(await page.locator('#portrait').isVisible());
 }
}
assert.deepEqual(errors,[]);
} finally {await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,450));process.exitCode=1})
