import {Peer} from 'peerjs';

// Forward only streams from the local Unreal player. Never capture a desktop or microphone.
window.hostGame=(id,password)=>new Promise((resolve,reject)=>{
    const peer=new Peer(id);
    const permitted=new Set([65,68,87,83,32,16,9,74,75,85,82]);
    const send=window.gameInput;
    let active,detach,lastMode=0;
    peer.on('open',()=>resolve(true));
    peer.on('error',e=>reject(new Error(e.type)));
    peer.on('disconnected',()=>{if(!peer.destroyed)setTimeout(()=>peer.reconnect(),2000)});
    peer.on('connection',conn=>{
        const timeout=setTimeout(()=>{if(conn!==active)conn.close()},8000);
        let call,mouse=false,rate=0,windowStart=0;
        const held=new Set();
        function stop(){
            clearTimeout(timeout);
            if(active!==conn)return;
            active=null;detach=null;
            for(const k of held)send('KeyUp',[k]);
            if(mouse)send('MouseUp',[0,32768,32768]);
            call?.close();
        }
        conn.on('close',stop);conn.on('error',stop);
        conn.on('data',msg=>{
            if(active!==conn){
                if(msg!==password){conn.close();return}
                // A closed mobile tab may not send an orderly WebRTC disconnect.
                // The invite holder may reclaim the single player slot.
                if(active){
                    const previous=active;
                    detach();
                    previous.close();
                }
                const media=new MediaStream();
                const video=document.querySelector('#screen video').srcObject;
                for(const track of video.getVideoTracks())media.addTrack(track.clone());
                for(const track of window.gameAudio()?.getAudioTracks()||[])media.addTrack(track.clone());
                if(!media.getVideoTracks().length){conn.close();return}
                media.getVideoTracks()[0].contentHint='motion';
                active=conn;detach=stop;
                send('KeyDown',[74,0]);setTimeout(()=>send('KeyUp',[74]),100);
                call=peer.call(conn.peer,media,{sdpTransform:preferH264});
                const pc=call.peerConnection;
                pc.addEventListener('connectionstatechange',async()=>{
                    if(pc.connectionState!=='connected')return;
                    const sender=pc.getSenders().find(s=>s.track?.kind==='video');
                    if(!sender)return;
                    const params=sender.getParameters();
                    params.degradationPreference='maintain-framerate';
                    for(const encoding of params.encodings){
                        encoding.maxFramerate=60;
                        // A ceiling, not a target. Leave headroom for sharp 60 fps
                        // on fast links; WebRTC can reduce resolution under load.
                        encoding.maxBitrate=9500000;
                    }
                    await sender.setParameters(params).catch(()=>{});
                });
                call.on('close',()=>{media.getTracks().forEach(t=>t.stop());conn.close()});
                call.on('error',()=>conn.close());
                return;
            }
            const now=performance.now();
            if(now-windowStart>1000){rate=0;windowStart=now}
            if(++rate>500||!Array.isArray(msg)||!Array.isArray(msg[1]))return;
            const [type,[key,,dx,dy]]=msg;
            if(type==='MouseEnter')send(type,[]);
            if(type==='MouseMove'&&Number.isInteger(dx)&&Number.isInteger(dy)&&Math.max(Math.abs(dx),Math.abs(dy))<32768)
                send(type,[32768,32768,dx,dy]);
            if(type==='MouseDown'||type==='MouseUp'){
                mouse=type==='MouseDown';send(type,[0,32768,32768]);
            }
            if(!permitted.has(key))return;
            if(type==='KeyDown'&&!held.has(key)){
                if([74,75,85].includes(key)){
                    if(now-lastMode<750)return;
                    lastMode=now;
                }
                held.add(key);send(type,[key,0]);
            }
            if(type==='KeyUp'&&held.delete(key))send(type,[key]);
        });
    });
});

// Keep codec fallback for browsers without H.264, but prefer hardware encoding.
function preferH264(sdp){
    const ids=new Set(Array.from(sdp.matchAll(/^a=rtpmap:(\d+) H264\//gmi),m=>m[1]));
    return sdp.replace(/^(m=video \S+ \S+ )([\d ]+)/m,(_,header,formats)=>{
        const list=formats.trim().split(' ');
        return header+list.sort((a,b)=>Number(ids.has(b))-Number(ids.has(a))).join(' ');
    });
}
