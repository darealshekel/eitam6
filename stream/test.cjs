const {chromium}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
    const browser=await chromium.launch({channel:'msedge',headless:true});
    try{
        const invite=fs.readFileSync('Saved/Friend.txt','utf8').trim();
        assert.ok(/^https:\/\/[\w-]+\.vercel\.app\/#/.test(invite),'Invite not ready');
        const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
        await page.addInitScript(()=>{
            window.cues=[];
            document.addEventListener('enginecue',e=>window.cues.push(e.detail));
        });
        if(process.argv.includes('local'))await page.route('**/client.js',r=>r.fulfill({path:'player/client.js',contentType:'text/javascript'}));
        await page.goto(invite.split('#')[0]);
        await page.waitForFunction(()=>document.querySelector('#veil span').textContent.includes('private invite'));
        console.log('Uninvited browser: no access');
        await page.goto('about:blank');
        page.on('console',m=>{if(m.text().startsWith('Session disconnected:'))console.log(m.text())});
        await page.goto(invite);
        await page.waitForTimeout(6000);
        console.log(await page.evaluate(()=>{
            const v=document.querySelector('video');
            return [document.querySelector('#veil span').textContent,v?.currentTime,v?.srcObject?.getTracks().map(t=>t.kind)];
        }));
        await page.waitForFunction(()=>document.querySelector('video')?.currentTime>5||document.querySelector('#veil span').textContent.startsWith('Host unavailable'),null,{timeout:12500});
        assert.ok(await page.evaluate(()=>document.querySelector('video')?.currentTime>5));
        async function shot(key){
            const info=await page.evaluate(()=>{
                const video=document.querySelector('video');
                const surface=document.createElement('canvas');surface.width=120;surface.height=60;
                const ctx=surface.getContext('2d');ctx.drawImage(video,0,0,120,60);
                const v=ctx.getImageData(0,0,120,60).data.filter((a,i)=>i%4===1);
                return [video.videoWidth,video.videoHeight,new Set(v).size,video.srcObject.getTracks().map(t=>t.kind)];
            });
            console.log(key,info);
            assert.ok(info[2]>32);
            assert.ok(info[3].includes('video')&&info[3].includes('audio'));
            await page.screenshot({path:'Saved/invite-'+key+'.jpg',quality:93});
        }
        await shot('start');
        const box=await page.getByTitle('Accelerate').boundingBox();
        const cdp=await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+27,y:box.y+33}]});
        await page.waitForTimeout(4200);await shot('moving');
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await page.waitForTimeout(500);
        const cues=await page.evaluate(()=>window.cues);
        console.log(cues);
        assert.ok(cues.some(c=>c.name==='up'));
        assert.ok(cues.some(c=>c.name==='down'));
        await page.getByTitle('Restart mode').tap();await page.waitForTimeout(2200);
        await page.setViewportSize({width:390,height:844});
        assert.ok(await page.locator('#portrait').isVisible());
    }finally{await browser.close()}
})().catch(e=>{console.error(e.name,e.message.split('\n')[0].replace(/https?:.*/,'[url]'));process.exitCode=1});
