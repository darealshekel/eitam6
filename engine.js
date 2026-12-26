import rev from './sound/neutral.mp3';
import up from './sound/up.mp3';
import down from './sound/down.mp3';

// Entry, sustain start and sustain end in the acceleration recording (seconds).
// Cut at matching zero crossings before the next recorded gear change.
const shifts=[
    [0,.58696,1.22576],
    [1.28,1.84268,2.33329],
    [3.08,3.99234,4.92395],
    [5.08,5.94927,6.89612]
];

// Sample the source vehicle HUD in 1600 x 800 reference coordinates, not phone pixels.
// Keep the previous gear for unreadable frames and the brief N between shifts.
function gearbox(video) {
    const box=document.createElement('canvas');
    box.width=32;box.height=34;
    const c=box.getContext('2d',{willReadFrequently:true});
    const pixels=(threshold=220)=>{
        const data=c.getImageData(0,0,32,34).data;
        const mask=[];
        for(let i=0;i<data.length;i+=4)mask.push(Math.min(data[i],data[i+1],data[i+2])>threshold);
        return mask;
    };
    c.fillStyle='#fff';c.font='bold 38px Arial';c.textAlign='center';
    const templates=Array.from('NR12345678',label=>{
        c.clearRect(0,0,32,34);c.fillText(label,16,31);
        const mask=pixels();
        return {label,mask,count:mask.filter(Boolean).length};
    });
    return ()=>{
        if(!video||video.readyState<2)return null;
        c.drawImage(video,1360*video.videoWidth/1600,705*video.videoHeight/800,
            32*video.videoWidth/1600,34*video.videoHeight/800,0,0,32,34);
        // Adaptive video softens white glyphs down to a couple of source pixels.
        const frame=pixels(video.videoWidth<1000?182:212),white=frame.filter(Boolean).length;
        let best=.66,result=null;
        for(const {label,mask,count} of templates){
            let shared=0;
            for(let i=0;i<frame.length;i++)if(mask[i]&&frame[i])shared++;
            const score=2*shared/(count+white);
            if(score>best){best=score;result=label}
        }
        return result;
    };
}

export function createEngine(keys,enabled,telemetry) {
    let ac,clips,voice,readGear,lastSample,gear=0,accelerating=false;
    const unlock=()=>{
        if(!enabled())return;
        if(!ac){
            ac=new AudioContext();
            Promise.all([rev,up,down].map(async url=>{
                const raw=atob(url.split(',')[1]);
                return ac.decodeAudioData(Uint8Array.from(raw,ch=>ch.charCodeAt(0)).buffer);
            })).then(([neutral,up,down])=>{clips={neutral,up,down}});
        }
        if(ac.state==='suspended')ac.resume().catch(()=>{});
    };
    for(const event of ['pointerdown','touchend','keydown'])window.addEventListener(event,unlock,true);
    function fade(){
        if(!voice)return;
        const now=ac.currentTime;
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setTargetAtTime(0,now,.025);
        voice.node.stop(now+.12);
        voice=null;
    }
    function play(name,offset=0){
        fade();
        const node=ac.createBufferSource(),gain=ac.createGain();
        node.buffer=clips[name];
        node.loop=name!=='down';
        if(name==='up'){
            [offset,node.loopStart,node.loopEnd]=shifts[Math.min(3,Math.max(0,gear-1))];
        }
        node.connect(gain).connect(ac.destination);
        gain.gain.setValueAtTime(0,ac.currentTime);
        gain.gain.linearRampToValueAtTime(.91,ac.currentTime+.05);
        node.onended=()=>{node.disconnect();gain.disconnect();if(voice?.node===node)voice=null};
        voice={node,gain,name};
        node.start(0,offset);
        document.dispatchEvent(new CustomEvent('enginecue',{detail:{name,gear,offset}}));
    }
    function reset(){
        fade();gear=0;lastSample=null;accelerating=false;
    }
    setInterval(()=>{
        if(!enabled()){reset();return}
        if(!clips||ac.state!=='running')return;
        const throttle=keys.has(87)&&!keys.has(83);
        const held=throttle&&keys.has(32);
        if(!throttle&&!accelerating&&!voice)return;
        if(telemetry)readGear=telemetry;
        else {
            const video=document.querySelector('video');
            if(!video)return;
            readGear??=gearbox(video);
        }
        const sample=readGear(),previous=gear;
        if(sample&&sample===lastSample&&sample!=='N')gear=sample==='R'?-1:Number(sample);
        lastSample=sample;
        // Space + throttle is the stationary rev gesture on the automatic vehicles.
        if(held||throttle&&sample==='N'&&!gear&&!accelerating){
            if(voice?.name!=='neutral')play('neutral');
            accelerating=false;
        }else if(throttle){
            if(!accelerating||gear>previous&&gear>1)play('up');
            else if(gear>0&&gear<previous)play('down',.92);
            else if(!voice)play('up');
            accelerating=true;
        }else{
            if(accelerating)play('down');
            else if(voice?.name==='neutral')fade();
            else if(voice?.name==='down'&&gear>0&&previous>gear)play('down',Math.min(3.35,4.35-gear));
            accelerating=false;
        }
    },100);
    return {unlock,reset};
}
