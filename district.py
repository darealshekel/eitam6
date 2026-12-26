"""Build a UE 5.9 district from the user's 680x671 map. Coordinates in metres, X east, Y south."""
import unreal as u
from math import sin,cos,pi,atan2,hypot,sqrt,degrees
from random import Random
from collections import defaultdict
from functools import lru_cache
rand=Random(425)
choice=rand.choice
rnd=rand.uniform
V=u.Vector
E=u.EditorAssetLibrary
tools=u.AssetToolsHelpers.get_asset_tools()
actor=u.get_editor_subsystem(u.EditorActorSubsystem)
level=u.get_editor_subsystem(u.LevelEditorSubsystem)
world=u.get_editor_subsystem(u.UnrealEditorSubsystem)
def log(*msg): u.log("EILAT: "+" ".join(map(str,msg)))
def spawn(cls,x=0,y=0,z=0,yaw=0,pitch=0):
    return actor.spawn_actor_from_class(cls,V(x*100,y*100,z*100),u.Rotator(roll=0,pitch=pitch,yaw=yaw))
def props(obj,**kw):
    for k,v in kw.items():obj.set_editor_property(k,v)
    return obj

@lru_cache(None)
def rgb(c):
    return tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))

def material(key):
    name="M_"+key
    path="/Game/Run/"+name
    m=E.load_asset(path) if E.does_asset_exist(path) else tools.create_asset(name,"/Game/Run",u.Material,u.MaterialFactoryNew())
    ed=u.MaterialEditingLibrary
    ed.delete_all_material_expressions(m)
    props(m,two_sided=key in ["Palms","Canopy","Ridge","Sky"])
    def node(typ,x,y,**args):
        return props(ed.create_material_expression(m,getattr(u,"MaterialExpression"+typ),x,y),**args)
    def connect(a,b,slot=""):
        assert ed.connect_material_expressions(a,"",b,slot),slot
    def output(a,slot):
        assert ed.connect_material_property(a,"",getattr(u.MaterialProperty,"MP_"+slot)),slot
    def op(typ,a,b,x,y):
        n=node(typ,x,y)
        connect(a,n,"A")
        connect(b,n,"B")
        return n
    col=node("VertexColor",-940,-180)
    pos=node("WorldPosition",-1380,220)
    if key in ["Road","Sand","Built","Ridge"]:
        grain=node("Noise",-840,260,scale=0.085 if key=="Road" else 0.042,levels=3,output_min=0.88,output_max=1.08)
        col=op("Multiply",col,grain,-460,0)
    if key in ["Palms","Canopy"]:
        axis=node("Constant3Vector",-1300,540,constant=u.LinearColor(.00063,.00037,.00016,1))
        d=op("DotProduct",pos,axis,-970,280)
        t=node("Time",-940,470)
        wave=node("Sine",-500,300,period=3.4)
        connect(op("Add",d,t,-720,300),wave)
        shift=node("Constant3Vector",-480,540,constant=u.LinearColor(6.5,3.0,1.5,1))
        output(op("Multiply",wave,shift,-225,320),"WORLD_POSITION_OFFSET")
    if key in ["Sky","Lamps"]:
        props(m,shading_model=u.MaterialShadingModel.MSM_UNLIT)
        output(op("Multiply",col,node("Constant",-720,0,r=2.0 if key=="Sky" else 9.0),-390,-230),"EMISSIVE_COLOR")
    else:
        output(col,"BASE_COLOR")
        output(node("Constant",-235,110,r=.22 if key in ["Glass","Water"] else .87),"ROUGHNESS")
    E.save_loaded_asset(m)
    return m

def slope(x,y):
    return -.034*x-.019*y

class Batch:
    def __init__(self):
        self.v=[];self.c=[];self.t=[];self.uv=[]
    def face(self,c,ps,shade):
        n=len(self.v)
        a,b,d=rgb(c)
        self.c.extend([u.LinearColor(a*shade,b*shade,d*shade,1)]*len(ps))
        self.v.extend(V(x*100,y*100,(z+slope(x,y))*100) for x,y,z in ps)
        self.uv.extend(tc[:len(ps)])
        for i in range(1,len(ps)-1): self.t.append(u.IntVector(n,n+i+1,n+i))
    def bake(self,key):
        log(key,len(self.t))
        data=u.GeometryScriptSimpleMeshBuffers()
        data.vertices=self.v; data.triangles=self.t; data.vertex_colors=self.c; data.uv0=self.uv
        mesh=u.DynamicMesh()
        mesh.append_buffers_to_mesh(data)
        settings=u.GeometryScriptCreateNewStaticMeshAssetOptions()
        settings.enable_recompute_normals=True
        settings.enable_recompute_tangents=True
        settings.enable_collision=key in ("Built","Road","Sand","Walls","Street")
        settings.collision_mode=u.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE
        path="/Game/Run/SM_"+key
        if E.does_asset_exist(path): E.delete_asset(path)
        sm,res=u.GeometryScript_NewAssetUtils.create_new_static_mesh_asset_from_mesh(mesh,path,settings)
        assert sm,key
        mat=material(key)
        sm.set_editor_property("static_materials",[u.StaticMaterial(material_interface=mat)])
        E.save_loaded_asset(sm)
        obj=spawn(u.StaticMeshActor)
        obj.set_actor_label(key)
        sc=obj.static_mesh_component
        sc.set_static_mesh(sm)
        sc.set_material(0,mat)
        if not settings.enable_collision:obj.set_actor_enable_collision(False)
        if key in ("Sky","Lamps","Water"): sc.set_cast_shadow(False)
        if key=="Sky":props(sc,visible_in_real_time_sky_captures=True)
tc=[u.Vector2D(*v) for v in ((0,0),(1,0),(1,1),(0,1))]
batches=defaultdict(Batch)
def face(k,c,*ps,s=1): batches[k].face(c,ps,s)
def box(k,c,x,y,z,w,d,h,a=0):
    X=cos(a)*w*.5;Y=sin(a)*w*.5;U=-sin(a)*d*.5;T=cos(a)*d*.5
    base=[(x+i*X+j*U,y+i*Y+j*T,z) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    top=[(r,t,z+h) for r,t,_ in base]
    face(k,c,*top)
    if h>0:
        for i in range(4):face(k,c,base[i-1],base[i],top[i],top[i-1],s=.92 if i%2 else .84)
        if z>.2:face(k,c,*base[::-1],s=.58)
def link(k,c,A,B,z,w,h=.001):
    x,y=A;X,Y=B
    box(k,c,(x+X)/2,(y+Y)/2,z,hypot(Y-y,X-x),w,h,atan2(Y-y,X-x))
def at(x,y,a,i,j):
    return x+i*cos(a)-j*sin(a),y+i*sin(a)+j*cos(a)
def pole(k,c,x,y,z,r,h,n=8,lean=0):
    def pt(i,t):
        ang=i*2*pi/n
        return x+lean*t+r*cos(ang),y+r*sin(ang),z+h*t
    for i in range(n):
        face(k,c,pt(i,0),pt(i+1,0),pt(i+1,1),pt(i,1))
        face(k,c,(x+lean,y,z+h),pt(i,1),pt(i+1,1))

def build():
    u.EditorLoadingAndSavingUtils.new_blank_map(False)
    layout()
    for key,b in batches.items():b.bake(key)
    environment()
    spawn(u.PlayerStart,*start,slope(*start)+1.02,degrees(bearing))
    extras()
    assert u.EditorLoadingAndSavingUtils.save_map(world.get_editor_world(),"/Game/Run/Neviot")
    log("district saved")
    range_mode()
def environment():
    sun=spawn(u.DirectionalLight,0,0,80,-80,-38)
    sun.light_component.set_mobility(u.ComponentMobility.MOVABLE)
    sun.light_component.set_intensity(5.2)
    sun.light_component.set_light_color(u.LinearColor(1,.88,.73,1))
    sky=spawn(u.SkyLight,0,0,50)
    sky.light_component.set_mobility(u.ComponentMobility.MOVABLE)
    sky.light_component.set_intensity(1.45)
    fill=spawn(u.DirectionalLight,0,0,50,88,-60)
    fill.light_component.set_mobility(u.ComponentMobility.MOVABLE)
    fill.light_component.set_cast_shadows(False)
    fill.light_component.set_intensity(.83)
    fill.light_component.set_light_color(u.LinearColor(.76,.86,1,1))
    fog=spawn(u.ExponentialHeightFog,0,0,0)
    props(fog.component,fog_density=.013,fog_height_falloff=.21,fog_inscattering_luminance=u.LinearColor(.85,.59,.6,1))
    pp=spawn(u.PostProcessVolume)
    props(pp,unbound=True)
    s=u.PostProcessSettings()
    for k,v in dict(bloom_intensity=.45,lens_flare_intensity=.08,motion_blur_amount=.23,film_slope=.89,film_toe=.53,depth_of_field_fstop=4,depth_of_field_focal_distance=900,vignette_intensity=.24,auto_exposure_bias=0.0).items():
        props(s,**{"override_"+k:True,k:v})
    props(pp,settings=s)
import os
with open(os.path.join(u.Paths.project_dir(),"neviot.py"),encoding="utf-8") as script:
    exec(compile(script.read(),"neviot.py","exec"))
build()
