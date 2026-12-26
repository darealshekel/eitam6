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
    props(m,two_sided=key in ["Palms","Canopy","Ridge","Sky","Built"])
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
    if key=="Rooms":
        # Intersect the view ray with a virtual room in the window's tangent frame.
        shader=node("Custom",-400,-100,output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
            inputs=[props(u.CustomInput(),input_name=s) for s in ["Pane","Eye","Wall","Tint"]],
            code="""
float3 axis = normalize(cross(float3(0,0,1),Wall) + float3(0.0001,0,0));
float3 ray = float3(-dot(Eye,axis),-Eye.z,max(.02,dot(Wall,Eye)));
float3 origin = float3(Pane.xy - .5,0);
float3 exitT = (float3(sign(ray.xy)*.501,1.5) - origin) / (ray + .00001);
float dist = min(min(exitT.x,exitT.y),exitT.z);
float3 p = origin + dist*ray;
float3 room = Tint.rgb * (dist==exitT.z ? .74 : .45);
if (p.y < -.498) room = float3(.095,.057,.035);
if (p.y > .498) room = float3(.26,.22,.18);
if (p.z>1.49 && abs(p.x)<.25 && abs(p.y-.09)<.16)
    room = abs(p.x)<.22 && abs(p.y-.09)<.13 ? float3(.49,.27,.095) : .022;
if (abs(origin.x)>.398) room = Tint.rgb * 1.12;
return lerp(room,Tint.rgb,.18 + .5*pow(1-saturate(ray.z),3));
""")
        connect(node("TextureCoordinate",-820,0),shader,"Pane")
        connect(node("CameraVectorWS",-820,160),shader,"Eye")
        connect(node("PixelNormalWS",-820,300),shader,"Wall")
        connect(col,shader,"Tint")
        col=shader
    if key=="Flash":
        props(m,shading_model=u.MaterialShadingModel.MSM_UNLIT)
        output(node("Constant3Vector",-200,0,constant=u.LinearColor(26,8,.65,1)),"EMISSIVE_COLOR")
    elif key in ["Sky","Lamps"]:
        props(m,shading_model=u.MaterialShadingModel.MSM_UNLIT)
        output(op("Multiply",col,node("Constant",-720,0,r=2.0 if key=="Sky" else 9.0),-390,-230),"EMISSIVE_COLOR")
    else:
        output(col,"BASE_COLOR")
        output(node("Constant",-235,110,r=.22 if key in ["Glass","Water","Rooms"] else .87),"ROUGHNESS")
    E.save_loaded_asset(m)
    return m

def sky_color(c):
    return u.LinearColor(*rgb(c),1)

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

def build():
    u.EditorLoadingAndSavingUtils.new_blank_map(False)
    import_sounds()
    material("Flash")
    material("Rooms")
    cast()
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
root=u.Paths.project_dir()
for name in ["shapes.py","neviot.py","street_cast.py","foley.py"]:
    with open(os.path.join(root,name),encoding="utf-8") as script:
        exec(compile(script.read(),name,"exec"))
build()
