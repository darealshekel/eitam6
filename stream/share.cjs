const {chromium}=require('playwright-core');
const {randomBytes}=require('node:crypto');
const fs=require('node:fs');
const {buildSync}=require('esbuild');
const origin=process.argv[2];
if(!/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin))throw Error('Expected a Vercel player origin');
const id='eitam-'+randomBytes(18).toString('hex'),pass=randomBytes(24).toString('hex');
const lifetime=2*60*60*1000;
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling']});
 try{
    const page=await browser.newPage({viewport:{width:1280,height:640}});
    await page.addInitScript(()=>{
        // The loopback hop does not need a playback buffer.
        window.RTCPeerConnection=class extends RTCPeerConnection {
            constructor(...args){
                super(...args);
                this.addEventListener('track',({receiver})=>{
                    if('jitterBufferTarget' in receiver)receiver.jitterBufferTarget=0;
                });
            }
        };
    });
    page.on('pageerror',e=>console.error(e.name,e.message.replace(/[a-f0-9]{12,}/gi,'[id]').slice(0,110)));
    await page.goto('http://127.0.0.1:8786/');
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>1&&!!window.gameInput,null,{timeout:60000});
    const tracks=await page.evaluate(()=>[document.querySelector('video').videoWidth,window.gameAudio?.()?.getAudioTracks().length]);
    console.log('Width and Unreal audio channels:',tracks);
    const bridge=buildSync({entryPoints:['stream/bridge.js'],bundle:true,write:false,minify:true});
    await page.addScriptTag({content:bridge.outputFiles[0].text});
    await Promise.race([page.evaluate(([id,pass])=>window.hostGame(id,pass),[id,pass]),
        new Promise((_,reject)=>setTimeout(()=>reject(Error('Signal timeout')),25000))]);
    fs.writeFileSync('Saved/Friend.txt',origin+'/#'+id+'.'+pass);
    console.log('Invite ready. Expires in two hours.');
    const end=Date.now()+lifetime;
    while(Date.now()<end&&browser.isConnected()&&fs.existsSync('Saved/Friend.txt')&&fs.readFileSync('Saved/Friend.txt','utf8').endsWith(pass)){
        await page.waitForTimeout(2000);
        if(await page.evaluate(()=>document.querySelector('video')?.srcObject?.getVideoTracks()[0]?.readyState!=='live'))break;
    }
 }finally{
    await browser.close();
    if(fs.existsSync('Saved/Friend.txt')&&fs.readFileSync('Saved/Friend.txt','utf8').endsWith(pass))
        fs.writeFileSync('Saved/Friend.txt','Invite closed.');
 }
})().catch(e=>{console.error('Could not start game sharing:',e.message.split('\n')[0].slice(0,130));process.exitCode=1})
