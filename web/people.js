import * as T from 'three';
import * as C from 'cannon-es';
import {block} from './models';
import lines from './lines.json';
const {sin,cos,PI}=Math;
const wrap=a=>Math.atan2(sin(a),cos(a));
const vec=(...p)=>new T.Vector3(...p);
const up=vec(0,1,0);

// Search a small synthetic motion database by velocity, gait phase and foot position.
const poses=[];
for(const speed of [0,1.25,3.5]){
    for(let i=0;i<32;i++){
        const phase=i*PI/16,stride=speed===0?0:speed<2?.265:.39;
        poses.push({speed,phase,reach:stride*cos(phase),lift:stride*sin(phase)});
    }
}
function animate(n,dt,t){
    const {parts,pos,yaw}=n;
    n.phase+=dt*(n.speed>1.9?11:6.5);
    let best=Infinity,pose;
    for(const p of poses){
        const cost=(p.speed-n.speed)**2+wrap(n.phase-p.phase)**2+2*(p.reach-n.reach)**2;
        if(cost<best){best=cost;pose=p}
    }
    const blend=1-Math.exp(-dt*21);
    n.reach+=blend*(pose.reach-n.reach);n.lift+=blend*(pose.lift-n.lift);
    const at=(x,y,z)=>vec(pos.x+x*cos(yaw)+z*sin(yaw),y,pos.z-x*sin(yaw)+z*cos(yaw));
    const face=vec(sin(yaw),0,cos(yaw));
    const y=n.floor;
    // Dialogue and breathing are layered on top of locomotion.
    const hipY=y+.83-Math.abs(n.reach)*.19+.012*sin(t*3.1+n.id);
    const nod=n.speaking?.03*sin(t*12):0;
    const lean=n.speed*.03;
    parts.torso.position.copy(at(0,hipY+.28,lean));
    parts.torso.rotation.set(lean,yaw,.047*sin(n.phase)*n.speed,'YXZ');
    parts.head.position.copy(at(0,hipY+.762+nod,lean*2));
    parts.head.rotation.set(nod*2,yaw,0,'YXZ');
    function segment(m,a,b){
        m.position.lerpVectors(a,b,.5);
        const d=b.clone().sub(a);
        m.scale.y=d.length()+.027;
        m.quaternion.setFromUnitVectors(up,d.normalize());
    }
    for(const side of [-1,1]){
        const hip=at(side*.115,hipY,0);
        const ankle=at(side*.12,y+.093+Math.max(0,side*n.lift)*.52,n.reach*side);
        const foot=parts['foot'+side];
        foot.position.copy(ankle).addScaledVector(face,.045);
        foot.rotation.y=yaw;
        // Two-bone leg IK: solve the knee along the projected forward pole.
        const axis=ankle.clone().sub(hip);
        const half=Math.min(.42,axis.length()/2);
        axis.normalize();
        const pole=face.clone().addScaledVector(axis,-face.dot(axis)).normalize();
        const knee=hip.clone().lerp(ankle,.5).addScaledVector(pole,Math.sqrt(.42**2-half**2));
        segment(parts['thigh'+side],hip,knee);
        segment(parts['shin'+side],knee,ankle);
        const wave=n.speaking&&side===1?1:0;
        const shoulder=at(side*.245,hipY+.49,lean);
        const elbow=at(side*(.27+.19*wave),hipY+.21+.25*wave,-.05-n.reach*side*.65);
        const hand=at(side*(.265+wave*(.25+.095*sin(t*7))),hipY-.042+.73*wave,.08-n.reach*side);
        segment(parts['upper'+side],shoulder,elbow);
        segment(parts['arm'+side],elbow,hand);
    }
}

function fall(n,sim){
    const bodies={},links=[];
    for(const [key,part] of Object.entries(n.parts)){
        const b=new C.Body({mass:key==='torso'?12:3,shape:new C.Box(new C.Vec3(part.scale.x*.46,part.scale.y*.46,part.scale.z*.46))});
        b.position.copy(part.position);b.quaternion.copy(part.quaternion);
        b.velocity.copy(sim.car.velocity);b.velocity.scale(.34,b.velocity);b.velocity.y=2.5;
        b.angularDamping=.48;
        sim.world.addBody(b);bodies[key]=b;
    }
    function join(a,b){
        const A=bodies[a],B=bodies[b];
        const top=new C.Vec3(0,n.parts[b].scale.y/2,0);
        const mid=b==='head'?B.pointToWorldFrame(top.negate()):b.startsWith('foot')?B.position.clone():B.pointToWorldFrame(top);
        const link=new C.PointToPointConstraint(A,A.pointToLocalFrame(mid),B,B.pointToLocalFrame(mid));
        link.collideConnected=false;sim.world.addConstraint(link);links.push(link);
    }
    join('head','torso');
    for(const side of [-1,1]){
        join('torso','thigh'+side);join('thigh'+side,'shin'+side);join('shin'+side,'foot'+side);
        join('torso','upper'+side);join('upper'+side,'arm'+side);
    }
    n.rag={bodies,links,timer:4};
}

export function people(scene,sim,map,audible,focus){
    const cast=[],speech=document.querySelector('#speech');
    let current,audio,finish=0;
    const voices={noa:'נועה',dor:'דור'};
    const [X,Z]=map.start,a=map.bearing;
    for(const [id,[dist,across,shirt]] of [[2,-5.2,0x008e98],[6,-5.25,0xd45036],
        [17,4.75,0xfebb48],[27,-4.93,0x4f63a2],[34,5.2,0x2b7964],[44,-4.8,0xdb4980]].entries()){
        const group=new T.Group();scene.add(group);
        const skin=id%2?0xae6b46:0xe8a67e,pants=0x24314a;
        const piece=(c,w,h,d)=>block(group,c,0,0,0,w,h,d);
        const parts={torso:piece(shirt,.42,.565,.27),head:piece(skin,.272,.32,.27)};
        block(parts.head,0x332522,0,.43,-.035,1.11,.32,1.05);
        block(parts.head,0x332522,0,id%2?.12:-.32,-.47,1.1,id%2?.5:1.43,.24);
        for(const side of [-1,1]){
            block(parts.head,0x28212a,side*.21,.027,.511,.087,.084,.034);
            parts['thigh'+side]=piece(pants,.172,.4,.167);
            parts['shin'+side]=piece(pants,.139,.4,.144);
            parts['foot'+side]=piece(0xf0eadb,.156,.139,.264);
            parts['upper'+side]=piece(shirt,.133,.3,.134);
            parts['arm'+side]=piece(skin,.112,.3,.113);
        }
        const origin=vec(X+dist*cos(a)-across*sin(a),0,Z+dist*sin(a)+across*cos(a));
        cast.push({id,group,parts,origin,pos:origin.clone(),floor:across<0?.12:.08,voice:id%2?'dor':'noa',line:0,
            yaw:sim.yaw,phase:id,reach:0,lift:0,speed:0});
    }
    function silence(){
        audio?.pause();speech.hidden=true;
        if(current)current.speaking=false;
        current=null;
    }
    function caption(name,text){
        const label=document.createElement('b');label.textContent=name+'  ';
        speech.replaceChildren(label,document.createTextNode(text));speech.hidden=false;
    }
    function talk(){
        silence();
        const dist=n=>n.pos.distanceTo(sim.player.position);
        const n=cast.filter(o=>!o.rag&&dist(o)<10).sort((x,y)=>dist(x)-dist(y))[0];
        if(!n){caption('','צריך להתקרב למישהו כדי לדבר');finish=performance.now()+1800;return}
        current=n;n.speaking=true;
        focus(n.pos);
        const line=n.line++%lines[n.voice].length;
        caption(voices[n.voice],lines[n.voice][line]);
        finish=performance.now()+4700;
        if(audible()){
            audio=new Audio('./dialogue/'+n.voice+line+'.mp3');
            audio.play().catch(()=>{});
        }
    }
    function recover(n){
        if(n.rag){
            for(const c of n.rag.links)sim.world.removeConstraint(c);
            for(const b of Object.values(n.rag.bodies))sim.world.removeBody(b);
            n.rag=null;
        }
        n.pos.copy(n.origin);n.speed=0;n.dir=1;n.wait=n.id<2?6:0;n.offset=0;
    }
    function update(dt,time,foot){
        if(!speech.hidden&&(!foot||performance.now()>finish))silence();
        for(const n of cast){
            if(n.rag){
                if((n.rag.timer-=dt)<0)recover(n);
                else{
                    for(const [key,b] of Object.entries(n.rag.bodies)){
                        n.parts[key].position.copy(b.position);n.parts[key].quaternion.copy(b.quaternion);
                    }
                    continue;
                }
            }
            const car=sim.car,dist=n.pos.distanceTo(car.position);
            if(dist<3&&Math.abs(sim.speed)>3.2){
                const local=car.pointToLocalFrame(new C.Vec3(n.pos.x,.7,n.pos.z));
                if(Math.abs(local.x)<1.27&&Math.abs(local.z)<2.43){
                    if(current===n)silence();
                    fall(n,sim);continue;
                }
            }
            n.wait-=dt;
            const close=foot&&n.pos.distanceTo(sim.player.position)<4.4;
            const avoid=!foot&&dist<8&&Math.abs(sim.speed)>4;
            const target=n.speaking||close||n.wait>0&&!avoid?0:avoid?3.5:1.25;
            n.speed=T.MathUtils.damp(n.speed,target,6,dt);
            if(avoid)n.dir=(n.pos.x-car.position.x)*cos(a)+(n.pos.z-car.position.z)*sin(a)>0?1:-1;
            n.offset+=n.dir*n.speed*dt;
            if(Math.abs(n.offset)>5&&!avoid){n.dir=-Math.sign(n.offset);n.wait=1.6;n.offset=-n.dir*4.94}
            n.pos.x=n.origin.x+n.offset*cos(a);n.pos.z=n.origin.z+n.offset*sin(a);
            const look=close||n.speaking||target===0?Math.atan2(sim.p.x-n.pos.x,sim.p.z-n.pos.z):Math.atan2(cos(a)*n.dir,sin(a)*n.dir);
            n.yaw+=wrap(look-n.yaw)*Math.min(1,dt*7);
            n.group.visible=n.pos.distanceTo(sim.p)<85;
            if(n.group.visible)animate(n,dt,time);
        }
    }
    return {update,talk,silence,reset(){silence();cast.forEach(recover)}};
}
