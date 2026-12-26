const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const phone=process.argv.includes('mobile');
 const p=await browser.newPage({viewport:phone?{width:780,height:360}:{width:960,height:480},hasTouch:phone,isMobile:phone});
 await p.addInitScript(()=>{
   window.peers=[];
   const PC=window.RTCPeerConnection;
   window.RTCPeerConnection=class extends PC{constructor(...args){super(...args);window.peers.push(this)}};
 });
 const energy=()=>p.evaluate(async()=>{
   let total=0;
   let packets=0,bytes=0;
   for(const pc of window.peers)for(const s of (await pc.getStats()).values())
    if(s.type==='inbound-rtp'&&s.kind==='audio'){total+=s.totalAudioEnergy||0;packets+=s.packetsReceived;bytes+=s.bytesReceived}
   const a=document.querySelector('audio');
   return {total,packets,bytes,playing:a&&!a.muted&&!a.paused};
 });
 const delay=t=>p.waitForTimeout(t);
 const snap=async s=>{
  const [w,colors]=await p.evaluate(()=>{
   const v=document.querySelector('video'),c=document.createElement('canvas');
   c.width=80;c.height=40;
   const x=c.getContext('2d');x.drawImage(v,0,0,80,40);
   return [v.videoWidth,new Set(x.getImageData(0,0,80,40).data).size];
  });
  console.log(s,w,colors);assert.ok(w&&colors>50);
  await p.screenshot({path:'Saved/'+s+'.jpg',quality:90});
 };
 await p.goto('http://127.0.0.1:8786');
 await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.45,null,{timeout:13000});
 const btn=async n=>phone?p.getByTitle(n).tap():p.getByTitle(n).click();
 const move=async(k,t)=>{await p.keyboard.down(k);await delay(t);await p.keyboard.up(k)};
 await btn('Target range');await delay(2400);
 await snap("street");
 if(process.argv.includes('shop')){
  await move("w",1900);await delay(350);
  for(let i=0;i<3;i++){
   await p.mouse.click(480,240);await delay(435);
   await p.keyboard.press('r');await delay(1410);
   await snap('weapon'+i);
   await move('Shift',125);await delay(390);
  }
  await btn('Restart mode');await delay(2100);
  await move("w",1900);await delay(350);await move("a",1970);await delay(480);await snap("indoors");
  await p.keyboard.press('j');await delay(1300);return;
 }
 await move("w",830);await delay(440);await snap("equipped");
 const before=await energy();
 if(phone)await btn('Shoot');else await p.mouse.click(480,240);
 await delay(420);
 if(phone)await btn('Reload (R)');else await p.keyboard.press('r');
 await delay(390);
 if(!phone)await p.mouse.click(480,240);
 await delay(110);await snap('reload');
 await delay(990);await snap('loaded');
 const after=await energy();
 console.log("audio energy",before,after);
 if(!phone){
 await p.mouse.move(480,240);await p.mouse.down();await delay(139);
 await snap('fire');await delay(6100);await p.mouse.up();await delay(1350);
 await snap('end');
 }
 await p.keyboard.press('j');await delay(1750);await snap('back');
 assert(after.total>before.total);
}finally{await browser.close()}
})().catch(e=>{console.log(e.message);process.exitCode=1})
