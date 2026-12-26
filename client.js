import {Config,PixelStreaming} from './Infra/Frontend/library';
import {createElement,ArrowUp,ArrowDown,ChevronLeft,ChevronRight,Fullscreen,RotateCw,Car,Truck,Footprints,Camera,Crosshair,MoveUp,Volume2,VolumeX,Repeat,Smartphone} from 'lucide';
import {createEngine} from './engine';
const $=q=>document.querySelector(q);
const portrait=matchMedia('(orientation:portrait)');
const config=new Config({initialSettings:{
    ss:'ws://'+location.host+'/'+location.search,AutoConnect:false,AutoPlayVideo:true,StartVideoMuted:true,
    WaitForStreamer:true,MouseInput:false,KeyboardInput:false,TouchInput:false,GamepadInput:false,MatchViewportRes:false
}});
const stream=new PixelStreaming(config,{videoElementParent:$('#screen')});
const send=(name,args)=>stream.toStreamerHandlers.get(name)?.(args);
let ready=false,foot=false,truck=false,muted=false,look=null,timer;
let last=0;
const down=new Set();
const engine=createEngine(down,()=>ready&&!muted&&!foot&&!portrait.matches&&!document.hidden);
function key(code,on){
    if(on===down.has(code)||!ready||on&&portrait.matches)return;
    if(on)down.add(code);else down.delete(code);
    if(code===1)send(on?'MouseDown':'MouseUp',[0,32768,32768]);
    else send(on?'KeyDown':'KeyUp',on?[code,0]:[code]);
}
function release(){for(const code of down)key(code,false);look=null;engine.reset()}
function tap(code){key(code,true);setTimeout(()=>key(code,false),100)}
function notice(text){clearTimeout(timer);$('#hint').textContent=text;$('#hint').hidden=false;timer=setTimeout(()=>$('#hint').hidden=true,1800)}
function btn(parent,name,icon,fn){
    const b=document.createElement('button');b.title=name;b.setAttribute('aria-label',name);
    b.append(createElement(icon));parent.append(b);
    if(typeof fn==='function')b.onclick=fn;
    else{
        b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);b.classList.add('pressed');key(fn,true)};
        b.onlostpointercapture=()=>{b.classList.remove('pressed');key(fn,false)};
    }
    return b;
}
function switchMode(walk,offroad=truck){
    if(!ready||performance.now()-last<750)return;
    last=performance.now();release();foot=walk;truck=offroad;
    tap(foot?75:truck?85:74);controls();notice(foot?'Target range':truck?'Off-road':'Street drive');
    document.querySelectorAll('audio,video').forEach(v=>{v.muted=muted||!foot;v.play().catch(()=>{})});
}
function controls(){
    const nav=$('nav'),l=$('#left'),r=$('#right');
    for(const el of [nav,l,r])el.replaceChildren();
    btn(nav,foot?'Drive':'Target range',foot?Car:Footprints,()=>switchMode(!foot));
    if(!foot)btn(nav,truck?'Sports car':'Off-road',truck?Car:Truck,()=>switchMode(false,!truck));
    if(!foot)btn(nav,'Change camera',Camera,()=>tap(9));
    btn(nav,'Restart mode',RotateCw,()=>switchMode(foot));
    btn(nav,muted?'Enable audio':'Mute',muted?VolumeX:Volume2,()=>{
        muted=!muted;
        document.querySelectorAll('audio,video').forEach(v=>{v.muted=muted||!foot;v.play().catch(()=>{})});
        if(!muted)engine.unlock();else engine.reset();
        controls();
    });
    btn(nav,'Full screen',Fullscreen,async()=>{
        if(document.fullscreenElement)return document.exitFullscreen();
        try{await document.documentElement.requestFullscreen();await screen.orientation.lock('landscape')}catch{notice('Use landscape orientation')}
    });
    if(!foot){
        btn(l,'Turn left',ChevronLeft,65);btn(l,'Turn right',ChevronRight,68);
        btn(r,'Handbrake',Repeat,32);btn(r,'Brake / reverse',ArrowDown,83);btn(r,'Accelerate',ArrowUp,87);
    }else{
        const stick=document.createElement('div');stick.id='stick';stick.innerHTML='<i></i>';l.append(stick);
        stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)};
        stick.onpointermove=e=>{
            if(!stick.hasPointerCapture(e.pointerId))return;
            const box=stick.getBoundingClientRect(),x=e.clientX-box.x-63,y=e.clientY-box.y-63;
            const f=Math.max(1,Math.hypot(x,y)/40);
            stick.firstChild.style.transform='translate('+x/f+'px,'+y/f+'px)';
            key(65,x<-15);key(68,x>15);key(87,y<-15);key(83,y>15)
        };
        stick.onlostpointercapture=()=>{stick.firstChild.style.transform='';[65,68,87,83].forEach(k=>key(k,false))};
        btn(r,'Jump',MoveUp,32);btn(r,'Switch weapon',Repeat,16);btn(r,'Shoot',Crosshair,1);
    }
}
const area=$('#screen');
area.onpointerdown=e=>{
    if(!foot||portrait.matches)return;
    area.setPointerCapture(e.pointerId);look=e.pointerId;
    if(e.pointerType==='mouse')key(1,true);
};
area.onpointermove=e=>{
    if(foot&&ready&&(look===e.pointerId||e.pointerType==='mouse')&&!portrait.matches){
        const speed=e.pointerType==='mouse'?20:60;
        send('MouseMove',[32768,32768,Math.round(e.movementX*speed),Math.round(e.movementY*speed)])
    }
};
area.onlostpointercapture=e=>{look=null;if(e.pointerType==='mouse')key(1,false)};
oncontextmenu=e=>e.preventDefault();
onkeydown=onkeyup=e=>{
    const k=e.keyCode;
    if(![65,68,87,83,32,16,9,74,75,85].includes(k)||e.target.tagName==='BUTTON'&&k===32)return;
    e.preventDefault(); if(e.repeat)return;
    if([74,75,85].includes(k)){if(e.type==='keydown')switchMode(k===75,k===85);return}
    key(k,e.type==='keydown');
};
onblur=release;portrait.onchange=release;document.onvisibilitychange=release;
$('#portrait').prepend(createElement(Smartphone));
$('#retry').append(createElement(RotateCw));$('#retry').onclick=()=>location.reload();
function failure(){
    release();ready=false;$('#veil').hidden=false;$('#veil span').textContent='Waiting for the game PC';$('#retry').hidden=false;
}
stream.addEventListener('webRtcDisconnected',failure);
stream.addEventListener('playStreamError',failure);
area.addEventListener('playing',()=>{
    ready=true;$('#veil').hidden=true;send('MouseEnter',[]);
},true);
setTimeout(()=>{if(!ready)failure()},18000);
controls();stream.connect();
