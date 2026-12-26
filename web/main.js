import * as T from 'three';
import {createElement,ArrowUp,ArrowDown,ChevronLeft,ChevronRight,Fullscreen,RotateCw,Car,Truck,Footprints,Camera,Crosshair,MoveUp,Volume2,VolumeX,Repeat,Smartphone,MessageCircle} from 'lucide';
import {city,radar} from './city';
import {simulation} from './physics';
import {vehicle,blaster} from './models';
import {createEngine} from '../engine';
import {effects} from './effects';
import {people} from './people';

const $=q=>document.querySelector(q);
const portrait=matchMedia('(orientation:portrait)');
$('#rotate').prepend(createElement(Smartphone));
const keys=new Set();
let message;
function notice(str){
    clearTimeout(message);$('#hint').textContent=str;$('#hint').hidden=false;
    message=setTimeout(()=>$('#hint').hidden=true,1700);
}
async function start(){
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,2,.075,2500);
    scene.add(cam);cam.rotation.order='YXZ';
    const mobile=matchMedia('(pointer:coarse)').matches;
    const renderer=new T.WebGLRenderer({antialias:!mobile,powerPreference:'high-performance'});
    const canvas=renderer.domElement;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
    $('#game').append(canvas);
    function size(){
        cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.25:1.5,1800/innerWidth));
        renderer.setSize(innerWidth,innerHeight,false);
    }
    addEventListener('resize',size);size();
    const map=await city(scene,p=>$('progress').value=p);
    const sim=simulation(map,scene),drawMap=radar($('#radar'),map.roads);
    const cars=[vehicle(false),vehicle(true)];
    for(const v of cars)scene.add(v.car);
    const gun=blaster();cam.add(gun);
    let foot=false,truck=false,muted=false,angle=sim.yaw,tilt=-.08,gear='N',cameraMode=0;
    let recoil=0,lastShot=0,time=0,acc=0,orbit=0,drag=null,nextMap=0;
    const engine=createEngine(keys,()=>!muted&&!foot&&!portrait.matches&&!document.hidden,()=>gear);
    const fx=effects(scene,renderer,cam,sim,map);
    let speaker=null;
    const npcs=people(scene,sim,map,()=>!muted,pos=>{speaker=pos});
    function clear(){
        keys.clear();engine.reset();drag=null;speaker=null;
        document.querySelectorAll('.active').forEach(b=>b.classList.remove('active'));
    }
    function reset(){
        clear();foot=false;gear='N';angle=sim.yaw;tilt=-.08;orbit=0;
        sim.reset(false);fx.reset();npcs.reset();controls();
    }
    function exit(){
        const reason=sim.toggle();
        if(reason)return notice(reason);
        foot=!foot;angle=sim.yawNow;orbit=0;tilt=-.08;
        clear();controls();
    }
    function button(el,title,icon,action){
        const b=document.createElement('button');b.title=title;b.setAttribute('aria-label',title);
        b.append(createElement(icon));$(el).append(b);
        if(typeof action==='number'){
            b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(action);b.classList.add('active')};
            b.onlostpointercapture=()=>{keys.delete(action);b.classList.remove('active')};
        }else b.onclick=()=>{b.blur();action()};
    }
    function controls(){
        for(const q of ['nav','#left','#right'])$(q).replaceChildren();
        $('#speed').hidden=foot;$('#aim').hidden=!foot;gun.visible=foot;
        button('nav',foot?'Enter car (E)':'Leave car (E)',foot?Car:Footprints,exit);
        if(foot)button('nav','Talk (T)',MessageCircle,npcs.talk);
        else{
            button('nav',truck?'Sports car (U)':'Off-road (U)',truck?Car:Truck,()=>{truck=!truck;reset()});
            button('nav','Camera (C)',Camera,()=>cameraMode=(cameraMode+1)%3);
        }
        button('nav','Restart (R)',RotateCw,reset);
        button('nav',muted?'Enable sound':'Mute',muted?VolumeX:Volume2,()=>{
            muted=!muted;
            if(muted){engine.reset();npcs.silence()}else engine.unlock();
            controls();
        });
        if(document.fullscreenEnabled)button('nav','Full screen',Fullscreen,async()=>{
            if(document.fullscreenElement)await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        });
        button('#left',foot?'Move left':'Turn left',ChevronLeft,65);
        button('#left',foot?'Move right':'Turn right',ChevronRight,68);
        button('#right',foot?'Move back':'Handbrake',foot?ArrowDown:Repeat,foot?83:32);
        button('#right',foot?'Move forward':'Brake / reverse',foot?ArrowUp:ArrowDown,foot?87:83);
        button('#right',foot?'Shoot':'Accelerate',foot?Crosshair:ArrowUp,foot?1:87);
    }
    const shortcuts={69:exit,82:reset,67:()=>{if(!foot)cameraMode=(cameraMode+1)%3},
        85:()=>{if(!foot){truck=!truck;reset()}},84:()=>{if(foot)npcs.talk()}};
    const aliases={37:65,38:87,39:68,40:83};
    onkeydown=onkeyup=e=>{
        if(portrait.matches||e.altKey||e.ctrlKey||e.metaKey)return;
        const k=aliases[e.keyCode]||e.keyCode;
        if(e.target.tagName==='BUTTON'&&k===32)return;
        if([32,65,68,83,87].includes(k)){
            e.preventDefault();
            if(e.type==='keydown')keys.add(k);else keys.delete(k);
        }
        if(e.type==='keydown'&&!e.repeat)shortcuts[k]?.();
    };
    onblur=clear;portrait.onchange=clear;
    document.onvisibilitychange=()=>{clear();npcs.silence()};
    canvas.onpointerdown=e=>{
        canvas.setPointerCapture(e.pointerId);drag=e.pointerId;speaker=null;
        if(foot&&e.pointerType==='mouse'&&e.button===0)keys.add(1);
    };
    canvas.onpointermove=e=>{
        if(drag!==e.pointerId)return;
        const scale=e.pointerType==='mouse'?.004:.008;
        if(foot){
            angle-=e.movementX*scale;
            tilt=T.MathUtils.clamp(tilt-e.movementY*scale,-1.2,1.15);
        }else orbit-=e.movementX*scale;
    };
    canvas.onlostpointercapture=()=>{drag=null;keys.delete(1)};
    oncontextmenu=e=>e.preventDefault();
    reset();
    const aim=new T.Vector3(),p=new T.Vector3(),forward=new T.Vector3();
    function frame(dt){
        acc+=dt;time+=dt;
        while(acc>=1/60){
            sim.step(1/60,keys,angle,truck);acc-=1/60;
        }
        sim.sync();
        p.copy(sim.p);
        map.update(p);
        const speed=sim.speed,km=Math.round(Math.abs(speed)*3.6);
        const v=cars[+truck],car=v.car;
        car.visible=foot||cameraMode!==2;cars[+!truck].car.visible=false;
        car.position.copy(sim.car.position);car.position.y+=v.lift-.56;
        car.quaternion.copy(sim.car.quaternion);
        v.tail.color.set(keys.has(83)||keys.has(32)?0xff7354:0xfa1c0f);
        for(const w of v.wheels){
            w.rotation.x-=dt*speed/.38;w.rotation.order='YXZ';
            w.rotation.y=w.position.z<0?-sim.steer*.36:0;
        }
        if(!foot){
            if(drag===null)orbit=T.MathUtils.damp(orbit,0,6,dt);
            const yaw=sim.yawNow+orbit;
            const dist=[6.25,9.1,-1.25][cameraMode];
            const height=[2.16,4.25,.52][cameraMode];
            aim.set(-Math.sin(yaw),0,-Math.cos(yaw));
            cam.position.copy(p).addScaledVector(aim,-dist);cam.position.y+=height+v.lift;
            cam.rotation.set([-.19,-.32,-.075][cameraMode],yaw,0);
            gear=km<2?'N':speed<0?'R':String(1+[66,104,137,166].filter(s=>km>=s).length);
            $('#gear').textContent=gear;
            $('#speed strong').textContent=String(km).padStart(3,'0');
            const lo=[0,0,66,104,137,166][+gear]||0,hi=[0,66,104,137,166,190][+gear]||45;
            $('#rpm i').style.transform='scaleX('+Math.min(1,.12+(km-lo)/(hi-lo)+(keys.has(32)&&keys.has(87)?.65:0))+')';
        }else{
            if(speaker){
                const diff=Math.atan2(p.x-speaker.x,p.z-speaker.z)-angle;
                angle+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*10));
                tilt=T.MathUtils.damp(tilt,-.085,10,dt);
                if(Math.abs(Math.sin(diff/2))<.004)speaker=null;
            }
            cam.position.copy(p);cam.position.y+=.72;cam.rotation.set(tilt,angle,0);
            recoil=Math.max(0,recoil-dt*7);
            if(keys.has(1)&&time-lastShot>.155){
                lastShot=time;recoil=1;cam.getWorldDirection(forward);
                const hit=sim.fire(cam.position,forward);
                if(hit)fx.impact(hit);
                fx.flash();
            }
            gun.position.set(.26,-.26+Math.sin(time*10)*.016*Math.min(1,Math.abs(speed)),-.48+recoil*.07);
            gun.rotation.x=recoil*.17;
            $('#aim').classList.toggle('hit',recoil>.55);
        }
        npcs.update(dt,time,foot);
        if(time>=nextMap){drawMap(p,foot?angle:sim.yawNow);nextMap=time+.066}
        fx.render(dt,time);
    }
    let then=performance.now();
    function loop(now){
        const dt=Math.min(.085,(now-then)/1000);then=now;
        if(!document.hidden&&!portrait.matches)frame(dt);
        requestAnimationFrame(loop);
    }
    frame(0);$('#load').hidden=true;requestAnimationFrame(loop);
}
start().catch(err=>{
    console.error(err);
    $('#load small').textContent='Unable to load. Check WebGL 2 and reload.';
    $('progress').hidden=true;
});
