import {Peer} from 'peerjs';
import {bindControls} from '../controls';
const status=document.querySelector('#veil span');
const [host,pass]=location.hash.slice(1).split('.');
if(!/^[a-z0-9-]{20,70}$/.test(host)||!/^[a-f0-9]{48}$/.test(pass)){
    status.textContent='Open the private invite from the host to play.';
}else{
    const peer=new Peer();
    let controller,closed=false;
    const video=document.createElement('video');
    video.autoplay=true;video.playsInline=true;video.muted=true;
    document.querySelector('#screen').append(video);
    const fail=bindControls((name,args)=>{
        if(controller?.open)controller.send([name,args]);
    });
    function end(error){
        if(error?.type)console.error('Session disconnected:',error.type);
        if(closed)return;
        closed=true;
        fail();peer.destroy();video.srcObject=null;
        status.textContent='Host unavailable or invite expired';
    }
    peer.on('open',()=>{
        if(controller)return;
        controller=peer.connect(host,{reliable:true,serialization:'json'});
        controller.on('open',()=>controller.send(pass));
        controller.on('close',end);controller.on('error',end);
        controller.on('data',message=>{if(message==='busy')end()});
    });
    peer.on('call',call=>{
        if(call.peer!==host||!controller?.open)return call.close();
        call.on('stream',media=>{
            for(const receiver of call.peerConnection.getReceivers()){
                if('jitterBufferTarget' in receiver)receiver.jitterBufferTarget=0;
            }
            // PeerJS emits once per track for the same stream. Reassigning
            // srcObject interrupts the pending play() and aborts the session.
            if(video.srcObject===media)return;
            video.srcObject=media;
            video.play().catch(err=>{if(err.name!=='AbortError')end(err)});
        });
        call.on('close',end);call.on('error',end);call.answer();
    });
    peer.on('error',end);
    addEventListener('pagehide',end);
}
