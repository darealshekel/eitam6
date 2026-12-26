const {chromium}=require('playwright-core');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
    const url=process.argv.includes('host')?'http://127.0.0.1:8786/':fs.readFileSync('Saved/Friend.txt','utf8').trim();
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    if(process.argv.includes('local'))await page.route('**/client.js',r=>r.fulfill({path:'player/client.js',contentType:'text/javascript'}));
    await page.addInitScript(()=>{
        window.pcs=[];
        window.RTCPeerConnection=class extends RTCPeerConnection {
            constructor(...args){super(...args);window.pcs.push(this)}
        };
        window.measure=async()=>{
            const res=[];
            for(const pc of window.pcs){
                if(pc.connectionState!=='connected')continue;
                const stats=await pc.getStats();
                for(const s of stats.values()){
                    if(s.type==='inbound-rtp'&&s.kind==='video'){
                        const pair=stats.get(stats.get(s.transportId)?.selectedCandidatePairId);
                        res.push({codec:stats.get(s.codecId)?.mimeType,width:s.frameWidth,
                            time:s.timestamp,frames:s.framesDecoded,received:s.framesReceived,
                            drops:s.framesDropped,stalls:s.freezeCount,bytes:s.bytesReceived,lost:s.packetsLost,
                            jitter:s.jitterBufferDelay,emitted:s.jitterBufferEmittedCount,decode:s.totalDecodeTime,
                            process:s.totalProcessingDelay, rtt:pair?.currentRoundTripTime,mode:stats.get(pair?.localCandidateId)?.candidateType});
                    }
                }
            }
            return res.at(-1);
        };
    });
    await page.goto(url);
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>6,null,{timeout:23000});
    const start=await page.evaluate(()=>window.measure());
    await page.keyboard.down('w');
    await page.waitForTimeout(4100);
    await page.keyboard.up('w');
    const end=await page.evaluate(()=>window.measure());
    const diff=k=>end[k]-start[k],per=(k,count)=>Math.round(1000*diff(k)/diff(count));
    console.log({codec:end.codec,width:end.width,fps:per('frames','time'),received:per('received','time'),
        dropped:diff('drops'),freezes:diff('stalls'),kbps:Math.round(8*diff('bytes')/diff('time')),
        lost:diff('lost'),jitterBufferMs:per('jitter','emitted'),decodeMs:per('decode','frames'),
        processingMs:per('process','frames'),rttMs:Math.round(1000*end.rtt),mode:end.mode});
    await page.keyboard.press('j');await page.waitForTimeout(1300);
 }finally{await browser.close()}
})().catch(e=>{console.error(e.name,e.message.split('\n')[0].replace(/https?:.*/,'[url]'));process.exitCode=1});
