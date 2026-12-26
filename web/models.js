import * as T from 'three';
const box=new T.BoxGeometry();
const materials=new Map();
function mat(color){
    if(!materials.has(color)){
        const shiny=[0xff530d,0xffb920,0x15283b,0x668193].includes(color);
        materials.set(color,new T.MeshPhongMaterial({color,shininess:shiny?65:8,specular:shiny?0xffedda:0x252525,side:T.DoubleSide}));
    }
    return materials.get(color);
}
function part(parent,shape,c,x,y,z){
    const m=new T.Mesh(shape,mat(c));
    m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;
    parent.add(m);return m;
}
export function block(parent,c,x,y,z,w,h,d){
    const m=part(parent,box,c,x,y,z);
    m.scale.set(w,h,d);return m;
}

// Loft a chamfered body from sections running nose to tail.
function loft(car,c,sections){
    const v=[],idx=[];
    for(const [z,w,b,t,cap] of sections){
        const j=v.length/3;
        v.push(-w*.93,b,z,-w,b+.08,z,-w,t-.09,z,-cap,t,z,cap,t,z,w,t-.09,z,w,b+.08,z,w*.93,b,z);
        if(j)for(let i=0;i<8;i++){
            const a=j+i,k=j+(i+1)%8;
            idx.push(a-8,k-8,k,a-8,k,a);
        }
    }
    const end=v.length/3-8;
    for(let j=1;j<7;j++)idx.push(0,j,j+1,end,end+j+1,end+j);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);
    const flat=g.toNonIndexed();flat.computeVertexNormals();
    return part(car,flat,c,0,0,0);
}
export function vehicle(truck){
    const car=new T.Group(),wheels=[],tail=new T.MeshBasicMaterial({color:0xff3320});
    const paint=truck?0xffb920:0xff530d,rubber=0x171923,glass=0x15283b;
    const b=(...args)=>block(car,...args);
    const lift=truck?.23:0;
    loft(car,paint,[[-2.22,.87,.18,.59,.66],[-1.51,1.02,.16,.79,.82],[-.64,.95,.15,.84,.76],
        [.85,.98,.18,.83,.78],[1.45,1.06,.17,.94,.86],[2.13,1,.24,.88,.85]]);
    loft(car,glass,[[-1.05,.84,.71,.89,.67],[-.36,.75,.72,1.33+lift,.6],[.55,.76,.73,1.33+lift,.61],[1.43,.9,.77,.94,.7]]);
    b(paint,0,1.335+lift,.1,1.32,.05,1);
    b(rubber,0,.29,2.06,1.93,.23,.2);
    b(rubber,0,.685,2.13,1.87,.205,.045);
    b(rubber,0,.28,-2.19,1.7,.16,.17);
    for(let j=0;j<5;j++)b(rubber,0,.965+j*.052,1.45-j*.118,1.29,.029,.08);
    for(const s of [-1,1]){
        b(paint,s*.765,1.08+lift/2,1.006,.107,.11,1.14).rotation.x=.44+lift;
        b(rubber,s*.98,.865,-.52,.3,.126,.19);
        b(paint,s*1.065,.9,-.54,.178,.085,.2);
        b(0xfffac6,s*.605,.54,-2.216,.45,.08,.038);
        b(0xf63818,s*.598,.7,2.169,.615,.068,.034).material=tail;
        b(0xffbb9f,s*.598,.696,2.19,.47,.018,.018);
        b(rubber,s*.955,.23,0,.107,.116,2.65);
        b(0x47555b,s*.697,.27,2.162,.275,.116,.13);
        b(0x12111b,s*.697,.27,2.232,.214,.081,.02);
        if(!truck)b(rubber,s*.65,1.029,1.866,.08,.29,.129);
        for(const z of [-1.42,1.419]){
            const wheel=new T.Group(),r=truck?.481:.378;
            wheel.position.set(s*(truck?1.065:.933),r-lift,z);
            for(const [radius,depth,c] of [[r,.32,rubber],[r*.69,.334,0x374352],[r*.51,.341,0x141722],[r*.22,.36,0x989ca5]]){
                part(wheel,new T.CylinderGeometry(radius,radius,depth,20),c,0,0,0).rotation.z=Math.PI/2;
            }
            for(let j=0;j<5;j++)block(wheel,0xa6acb1,0,0,0,.35,.038,r*1.27).rotation.x=j*Math.PI/5;
            wheels.push(wheel);car.add(wheel);
        }
    }
    if(!truck)b(0x202430,0,1.196,1.91,2.15,.068,.285);
    else{
        b(0x292e30,0,1.66,.07,1.42,.13,1.1);
        for(const s of [-1,1])b(rubber,s*.85,1.26,.54,.1,1,.13);
        part(car,new T.CylinderGeometry(.427,.427,.21,20),rubber,0,1,1.827).rotation.x=Math.PI/2;
    }
    const tag=document.createElement('canvas');tag.width=256;tag.height=64;
    const pen=tag.getContext('2d');
    pen.fillStyle='#ffbf23';pen.fillRect(0,0,256,64);pen.fillStyle='#11161d';
    pen.font='900 53px Arial';pen.textAlign='center';pen.fillText('EITAM 6',128,52);
    const plate=b(0xffffff,0,.499,2.154,.51,.131,.023);
    const map=new T.CanvasTexture(tag);map.colorSpace=T.SRGBColorSpace;
    plate.material=new T.MeshBasicMaterial({map});
    return {car,wheels,tail,lift};
}

export function blaster(){
    const gun=new T.Group();
    block(gun,0x223441,0,0,0,.134,.157,.58);
    block(gun,0xff6525,0,0,-.31,.148,.134,.18);
    block(gun,0x152532,0,.02,-.48,.074,.074,.18);
    block(gun,0x172639,0,.1,.03,.064,.08,.1);
    block(gun,0x8bf5de,0,.11,.09,.04,.015,.01);
    return gun;
}
