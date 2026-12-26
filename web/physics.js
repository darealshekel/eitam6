import * as C from 'cannon-es';
import {block} from './models';
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function simulation(city,scene){
    const world=new C.World({gravity:new C.Vec3(0,-17,0),allowSleep:true});
    world.broadphase=new C.SAPBroadphase(world);
    world.defaultContactMaterial.friction=.45;
    const ground=new C.Body({mass:0,shape:new C.Plane()});
    ground.quaternion.setFromEuler(-Math.PI/2,0,0);
    world.addBody(ground);
    function body(x,z,y,w,h,d,angle,mass=0){
        const b=new C.Body({mass,shape:new C.Box(new C.Vec3(w/2,h/2,d/2)),position:new C.Vec3(x,y,z)});
        b.quaternion.setFromEuler(0,angle,0);
        return b;
    }
    // Stream static colliders around the player. Long walls stay in the world.
    const obstacles=city.bodies.map(([x,z,base,w,d,h,a])=>({
        x,z,range:36+Math.max(w,d)/2,box:body(x,z,base+h/2,w,h,d,-a)
    }));
    let lastX=Infinity,lastZ=Infinity;
    function near(p){
        if(Math.abs(lastX-p.x)+Math.abs(lastZ-p.z)<6)return;
        lastX=p.x;lastZ=p.z;
        for(const o of obstacles){
            const want=Math.abs(p.x-o.x)<o.range&&Math.abs(p.z-o.z)<o.range;
            if(want&&!o.box.world)world.addBody(o.box);
            if(!want&&o.box.world)world.removeBody(o.box);
        }
    }
    const [x,z]=city.start;
    const yaw=-Math.PI/2-city.bearing,ax=-Math.sin(yaw),az=-Math.cos(yaw);
    const bricks=[];
    for(const [distance,lateral] of [[23,-2.83],[39,.63],[70,1]]){
        for(let i=0;i<3;i++)for(let j=0;j<5-i;j++){
            const across=lateral+(j+.5*i-2)*.485;
            const X=x+distance*ax-across*az,Z=z+distance*az+across*ax;
            const b=body(X,Z,.22+i*.441,.467,.439,.433,yaw,10);
            const mesh=block(scene,i===2?0xff7549:i?0xffead4:0x967565,X,.22+i*.441,Z,.459,.428,.425);
            world.addBody(b);bricks.push({mesh,b,origin:b.position.clone()});
        }
    }
    const car=body(x,z,.66,1.96,1.16,4.35,yaw,1160);
    const player=body(x,z,.94,.57,1.78,.57,yaw,76);
    ground.material=new C.Material();
    for(const b of [car,player]){
        b.angularFactor.set(0,0,0);b.allowSleep=false;b.material=new C.Material({friction:0});
        world.addContactMaterial(new C.ContactMaterial(b.material,ground.material,{friction:0}));
        world.addContactMaterial(new C.ContactMaterial(b.material,world.defaultMaterial,{friction:0}));
    }
    let actor,speed,steer,angle;
    function reset(walk){
        if(actor===player)world.removeBody(car);
        if(actor)world.removeBody(actor);
        actor=walk?player:car;
        actor.position.set(x,walk?.91:.61,z);
        actor.velocity.setZero();actor.angularVelocity.setZero();
        speed=steer=0;angle=yaw;actor.quaternion.setFromEuler(0,yaw,0);
        actor.aabbNeedsUpdate=true;world.addBody(actor);near(actor.position);
        for(const {b,origin} of bricks){
            b.wakeUp();b.position.copy(origin);b.quaternion.setFromEuler(0,yaw,0);
            b.angularVelocity.setZero();b.velocity.setZero();b.aabbNeedsUpdate=true;
        }
    }
    function toggle(){
        if(actor===car){
            if(Math.abs(speed)>1.6)return 'Stop the car first';
            const candidates=[[-1.93,0],[1.93,0],[0,3.1]];
            for(const [side,back] of candidates){
                const pos=car.position;
                const target=new C.Vec3(pos.x+Math.cos(angle)*side+Math.sin(angle)*back,.92,
                    pos.z-Math.sin(angle)*side+Math.cos(angle)*back);
                const overlap=new C.AABB({lowerBound:target.vsub(new C.Vec3(.38,.87,.38)),upperBound:target.vadd(new C.Vec3(.38,.87,.38))});
                if(obstacles.some(o=>o.box.world&&o.box.aabb.overlaps(overlap)))continue;
                player.position.copy(target);player.velocity.setZero();player.aabbNeedsUpdate=true;
                car.velocity.setZero();car.sleep();
                actor=player;world.addBody(player);speed=0;return;
            }
            return 'Move away from the wall';
        }
        if(player.position.distanceTo(car.position)>4.3)return 'Get closer to the car';
        world.removeBody(player);actor=car;car.wakeUp();
        const angles=new C.Vec3();car.quaternion.toEuler(angles,'YZX');
        angle=angles.y;speed=0;
    }
    function step(dt,keys,look,truck){
        const move=Number(keys.has(87))-Number(keys.has(83));
        const lr=Number(keys.has(68))-Number(keys.has(65));
        const v=actor.velocity,p=actor.position;
        const hand=keys.has(32);
        near(p);
        if(actor===player){
            angle=look;
            const scale=6/Math.max(1,Math.hypot(move,lr));
            v.x=(-Math.sin(angle)*move+Math.cos(angle)*lr)*scale;
            v.z=(-Math.cos(angle)*move-Math.sin(angle)*lr)*scale;
            if(hand&&p.y<.93)v.y=6.4;
        }else{
            steer+=(lr-steer)*Math.min(1,dt*9);
            angle-=dt*steer*clamp(speed/5,-1,1)*(2.22-Math.min(1.25,Math.abs(speed)*.047));
            const s=Math.sin(angle),c=Math.cos(angle);
            let forward=-s*v.x-c*v.z;
            const lateral=(c*v.x-s*v.z)*Math.exp(-dt*(hand?1.65:truck?6:9.4));
            if(hand||!move)forward-=Math.sign(forward)*Math.min(Math.abs(forward),dt*(hand?21:3.8));
            else forward+=dt*move*(move*forward<0?22:truck?8.8:11.9);
            forward=clamp(forward,-10,truck?36:51);
            v.x=-s*forward+c*lateral;v.z=-c*forward-s*lateral;
            actor.quaternion.setFromEuler(0,angle,0);
            actor.aabbNeedsUpdate=true;
        }
        world.step(dt);
        speed=-Math.sin(angle)*v.x-Math.cos(angle)*v.z;
        if(p.y<-3||Math.abs(p.x)>299||Math.abs(p.z-96)>299)reset(actor===player);
    }
    function fire(from,dir){
        const end=new C.Vec3(from.x+dir.x*110,from.y+dir.y*110,from.z+dir.z*110);
        const result=new C.RaycastResult();
        let nearest=Infinity,hit;
        world.raycastAll(new C.Vec3(from.x,from.y,from.z),end,{},r=>{
            if(r.body===actor||r.distance>=nearest)return;
            nearest=r.distance;hit=r.body;
            result.hitPointWorld.copy(r.hitPointWorld);
        });
        if(!hit)return null;
        if(hit.mass)hit.applyImpulse(new C.Vec3(dir.x*135,45,dir.z*135),new C.Vec3(0,.14,0));
        return result.hitPointWorld;
    }
    return {reset,step,fire,yaw,world,car,player,toggle,get p(){return actor.position},get yawNow(){return angle},
        get speed(){return speed},get steer(){return steer},
        sync(){for(const {mesh,b} of bricks){mesh.position.copy(b.position);mesh.quaternion.copy(b.quaternion)}}};
}
