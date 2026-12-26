import * as T from 'three';

export async function city(scene,show) {
    const res=await fetch('./city.bin');
    if(!res.ok)throw Error('District download failed');
    const bytes=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const data=new DataView(bytes);
    let offset=0;
    function int(){offset+=4;return data.getInt32(offset-4,true)}
    function short(){offset+=2;return data.getInt16(offset-2,true)}
    function byte(){return data.getUint8(offset++)}
    const n=int();
    const map=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,offset,n)));
    offset+=n;
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,shadowSide:T.DoubleSide});
    const rocks=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
    const colors=Array.from({length:256},(_,i)=>Math.round(255*T.ColorManagement.toWorkingColorSpace(new T.Color(i/255,0,0),T.SRGBColorSpace).r));
    const cells=[];
    let time=performance.now();
    while(offset<data.byteLength){
        const x=int()*55,z=int()*55,layer=int(),size=int(),end=offset+size;
        const scale=layer>=2?.1:.01;
        const xyz=new Float32Array(size*.65),rgb=new Uint8Array(xyz.length);
        const index=new Uint32Array(size*.24);
        let pos=0,idx=0;
        while(offset<end){
            const count=byte(),r=colors[byte()],g=colors[byte()],b=colors[byte()],base=pos/3;
            for(let j=0;j<count;j++){
                xyz[pos]=short()*scale;rgb[pos++]=r;
                xyz[pos]=short()*scale;rgb[pos++]=g;
                xyz[pos]=short()*scale;rgb[pos++]=b;
            }
            index[idx++]=base;index[idx++]=base+1;index[idx++]=base+2;
            if(count===4){index[idx++]=base;index[idx++]=base+2;index[idx++]=base+3}
        }
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.BufferAttribute(xyz.slice(0,pos),3));
        geo.setAttribute('color',new T.BufferAttribute(rgb.slice(0,pos),3,true));
        geo.setIndex(new T.BufferAttribute(index.slice(0,idx),1));
        geo.computeVertexNormals();
        geo.computeBoundingSphere();
        const mesh=new T.Mesh(geo,layer===3?rocks:mat);
        mesh.position.set(x,0,z);
        mesh.receiveShadow=layer!==3;
        mesh.castShadow=layer<2;
        scene.add(mesh);
        if(layer<2)cells.push({mesh,x:x+27.5,z:z+27.5,detail:layer===1});
        if(performance.now()-time>35){
            show(15+80*offset/data.byteLength);
            await new Promise(requestAnimationFrame);
            time=performance.now();
        }
    }
    const sky=new T.Mesh(new T.SphereGeometry(1800,40,32),new T.ShaderMaterial({
        side:T.BackSide,depthWrite:false,
        vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec3 dir;
        void main(){
            vec3 v=normalize(dir);
            vec3 c=mix(vec3(1.,.71,.48),vec3(.14,.52,.93),smoothstep(.025,.55,v.y));
            float s=distance(v,normalize(vec3(.98,.345,-.44)));
            c+=vec3(.84,.48,.17)*exp(-7.*s)+vec3(1.,.9,.72)*(1.-smoothstep(.033,.036,s));
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
        }`
    }));
    scene.add(sky);
    scene.fog=new T.FogExp2(0xffddc6,.0054);
    scene.add(new T.HemisphereLight(0xfff5eb,0xffcabd,1.65));
    const light=new T.DirectionalLight(0xffe4c6,2.24);
    light.castShadow=true;
    light.shadow.mapSize.set(1024,1024);
    Object.assign(light.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:.5,far:155});
    light.shadow.normalBias=0;
    light.shadow.bias=-.00052;
    scene.add(light,light.target);
    const touch=matchMedia('(pointer:coarse)').matches;
    map.update=p=>{
        sky.position.copy(p);
        light.target.position.set(Math.round(p.x),0,Math.round(p.z));
        light.position.set(-43,61,-28).add(light.target.position);
        for(const cell of cells){
            const d=(cell.x-p.x)**2+(cell.z-p.z)**2;
            cell.mesh.visible=d<(cell.detail?(touch?104:136):305)**2;
            cell.mesh.castShadow=d<95**2;
        }
    };
    return map;
}

export function radar(canvas,roads){
    const bg=document.createElement('canvas');
    bg.width=bg.height=1536;
    const g=bg.getContext('2d');
    g.translate(768,576);g.scale(2,2);
    g.lineCap='round';g.strokeStyle='#9ab3bb';
    for(const [width,a,b] of roads){
        g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineWidth=width;g.stroke();
    }
    const c=canvas.getContext('2d');
    return (p,yaw)=>{
        c.clearRect(0,0,320,320);
        c.save();c.translate(160,160);c.rotate(yaw);
        c.drawImage(bg,-768-p.x*2,-576-p.z*2);
        c.restore();
        c.fillStyle='#dcff57';c.lineWidth=6;c.strokeStyle='#162732';
        c.beginPath();c.moveTo(160,130);c.lineTo(182,184);c.lineTo(160,174);c.lineTo(138,184);c.closePath();c.stroke();c.fill();
    };
}
