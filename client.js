import {Config,PixelStreaming} from './Infra/Frontend/library';
import {bindControls} from './controls';
const config=new Config({initialSettings:{
    ss:'ws://'+location.host+'/'+location.search,AutoConnect:false,AutoPlayVideo:true,StartVideoMuted:true,
    WaitForStreamer:true,MouseInput:false,KeyboardInput:false,TouchInput:false,GamepadInput:false,MatchViewportRes:false
}});
const stream=new PixelStreaming(config,{videoElementParent:document.querySelector('#screen')});
// Pixel Streaming keeps audio separate from video. Include it in the shared mute controls.
const gameAudio=stream.webRtcController.streamController.audioElement;
gameAudio.muted=true;
document.body.append(gameAudio);
const send=(name,args)=>stream.toStreamerHandlers.get(name)?.(args);

const failure=bindControls(send);
stream.addEventListener('webRtcDisconnected',failure);
stream.addEventListener('playStreamError',failure);
// Only this loopback page can host the game. No access to desktop inputs.
if(location.hostname==='127.0.0.1'){
    window.gameInput=send;
    window.gameAudio=()=>stream.webRtcController.streamController.audioElement.srcObject;
}
stream.connect();
