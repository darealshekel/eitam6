import * as T from 'three';
import {block} from './models';

// A 4 x 4 animated opacity atlas, generated once. The lobes evolve across frames.
function atlas(){
    const tile=96,c=document.createElement('canvas');c.width=c.height=tile*4;
    const ctx=c.getContext('2d');
    for(let f=0;f<16;f++){
        const a=f*Math.PI/8;
        for(let j=0;j<13;j++){
            const x=(f%4+.5+.19*Math.cos(j*5+a))*tile;
            const y=((f>>2)+.5+.18*Math.sin(j*3-a))*tile;
            const r=tile*(.23+.062*Math.sin(j*8+a));
            const g=ctx.createRadialGradient(x,y,0,x,y,r);
            g.addColorStop(0,'rgba(255,255,255,.57)');g.addColorStop(1,'rgba(255,255,255,0)');
            ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
        }
    }
    const t=new T.CanvasTexture(c);t.flipY=false;t.minFilter=T.LinearFilter;t.generateMipmaps=false;return t;
}
export function effects(scene,renderer,cam,sim,map){
    const fxScene=new T.Scene(),size=new T.Vector2();
    const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)});
    target.texture.colorSpace=T.SRGBColorSpace;
    const copy=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
    copy.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:target.texture,depthWrite:false})));
    const tex=atlas();
    const vert=`
        attribute vec4 offsetSize;
        attribute vec4 tint;
        attribute float tile;
        varying vec4 rgba;
        varying vec2 st;
        varying float distanceZ;
        void main(){
            vec4 p=modelViewMatrix*vec4(offsetSize.xyz,1.);
            distanceZ=-p.z;
            p.xy+=position.xy*offsetSize.w;
            gl_Position=projectionMatrix*p;
            rgba=tint;
            st=(vec2(mod(tile,4.),floor(tile/4.))+uv)*.25;
        }`;
    const frag=`
        uniform sampler2D depthMap;
        uniform sampler2D sheet;
        uniform vec2 resolution;
        uniform float nearPlane,farPlane;
        varying vec2 st;
        varying float distanceZ;
        varying vec4 rgba;
        void main(){
            float d=texture2D(depthMap,gl_FragCoord.xy/resolution).r;
            float z=nearPlane*farPlane/(farPlane-(farPlane-nearPlane)*d);
            float fade=smoothstep(0.,.27,z-distanceZ);
            gl_FragColor=vec4(rgba.rgb,rgba.a*texture2D(sheet,st).a*fade);
            #include <colorspace_fragment>
        }`;
    function pool(additive,max){
        const geo=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry();
        geo.index=plane.index;geo.attributes=plane.attributes;
        for(const [name,n] of [['offsetSize',4],['tint',4],['tile',1]]){
            geo.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(max*n),n));
        }
        const mat=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,transparent:true,
            depthWrite:false,depthTest:false,blending:additive?T.AdditiveBlending:T.NormalBlending,
            uniforms:{sheet:{value:tex},depthMap:{value:target.depthTexture},resolution:{value:size},
                nearPlane:{value:cam.near},farPlane:{value:cam.far}}});
        const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=+additive;
        fxScene.add(mesh);
        const parts=[];
        return {
            clear(){parts.length=0},
            push(p){if(parts.length<max)parts.push(p)},
            tick(dt){
                const {offsetSize,tint,tile}=geo.attributes;
                let n=0;
                for(let i=parts.length-1;i>=0;i--){
                    const p=parts[i];p.age+=dt;
                    const t=p.age/p.life;
                    if(t>=1){parts.splice(i,1);continue}
                    p.v.y+=(p.spark?-12:1.17)*dt;
                    p.v.x+=dt*.4;p.pos.addScaledVector(p.v,dt);
                    const {x,y,z}=p.pos;
                    offsetSize.setXYZW(n,x,y,z,p.size*(p.spark?1:additive?1-t:1+2.3*t));
                    tile.setX(n,Math.floor(p.age*16+p.phase)%16);
                    if(additive)tint.setXYZW(n,1,.4*(1-t)**3,.018,(1-t)*.85);
                    else tint.setXYZW(n,.066,.056,.053,Math.sin(t*Math.PI)*.23);
                    n++;
                }
                geo.instanceCount=n;
                offsetSize.needsUpdate=tint.needsUpdate=tile.needsUpdate=true;
                return n;
            }
        };
    }
    const smoke=pool(false,94),fire=pool(true,190),fires=[];
    const random=()=>Math.random()-.5;
    const point=new T.Vector3();
    function emit(pos,spark=false){
        const ash=!spark&&Math.random()<.21;
        const v=new T.Vector3(random(),Math.random()*1.3+.9,random());
        if(spark)v.set(random()*9,Math.random()*6,random()*9);
        const origin=point.copy(pos).clone();
        if(ash)origin.y+=.55;
        (ash?smoke:fire).push({pos:origin,v,age:0,life:spark?.49:ash?2.4:.24+Math.random()*.44,
            size:spark?.077:ash?.79:.46+Math.random()*.32,spark,phase:Math.random()*16});
    }
    const [x,z]=map.start,a=map.bearing;
    const barrel=new T.Vector3(x+15*Math.cos(a)+3.65*Math.sin(a),.84,z+15*Math.sin(a)-3.65*Math.cos(a));
    for(const y of [.08,.39,.77]){
        const m=new T.Mesh(new T.CylinderGeometry(.35,.35,.065,16),new T.MeshStandardMaterial({color:0x31323a}));
        m.position.set(barrel.x,y,barrel.z);scene.add(m);
    }
    const drum=new T.Mesh(new T.CylinderGeometry(.325,.325,.815,16),new T.MeshStandardMaterial({color:0x984536}));
    drum.position.set(barrel.x,.407,barrel.z);drum.castShadow=true;scene.add(drum);
    const glow=new T.PointLight(0xff6316,6,4);
    glow.position.copy(barrel);glow.position.y+=.41;scene.add(glow);
    const flash=new T.PointLight(0xff982d,0,2);
    flash.position.set(.25,-.19,-1);cam.add(flash);
    function impact(p){
        for(let i=0;i<13;i++)emit(p,true);
        if(fires.length<5)fires.push({pos:new T.Vector3(p.x,p.y+.08,p.z),ttl:1.2});
    }
    let delay=0;
    sim.car.addEventListener('collide',e=>{
        if(e.body.mass===0&&Math.abs(e.contact.getImpactVelocityAlongNormal())>8&&delay<=0){
            const c=e.contact;
            const pt=sim.car.position.vadd(c.bi===sim.car?c.ri:c.rj);
            impact(pt);delay=.5;
        }
    });
    let clock=0;
    return {
        impact,flash(){flash.intensity=5},
        reset(){smoke.clear();fire.clear();fires.length=0;flash.intensity=0},
        render(dt,time){
            flash.intensity=Math.max(0,flash.intensity-dt*48);delay-=dt;
            glow.intensity=7+2*Math.sin(time*37);
            for(let i=fires.length-1;i>=0;i--)if((fires[i].ttl-=dt)<0)fires.splice(i,1);
            clock+=dt;
            while(clock>.017){
                clock-=.017;
                if(cam.position.distanceTo(barrel)<55)emit(barrel,Math.random()<.085);
                for(const f of fires)emit(f.pos);
            }
            if(smoke.tick(dt)+fire.tick(dt)===0){renderer.render(scene,cam);return}
            renderer.getDrawingBufferSize(size);
            if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y);
            renderer.setRenderTarget(target);renderer.render(scene,cam);renderer.setRenderTarget(null);
            renderer.render(copy,ortho);
            renderer.autoClear=false;renderer.render(fxScene,cam);renderer.autoClear=true;
        }
    };
}
