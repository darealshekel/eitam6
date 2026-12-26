"""Runtime for the UnrealEditor -game stream, never the level-building commandlet."""
import math
import random
import traceback
import unreal as u

G = u.GameplayStatics
V = u.Vector
R = u.Rotator
reload_key = u.Key()
reload_key.import_text("R")
sounds = {}
scene = None

def log(*args):
    u.log("EILAT: " + " ".join(map(str, args)))

def audio(world, cue, level=1.0, point=None):
    sound = sounds[cue]
    pitch = random.uniform(.955, 1.045) if cue != "Load" else 1
    if point is None:
        G.play_sound2d(world, sound, level, pitch)
    else:
        distance = (point - G.get_player_camera_manager(world,0).get_camera_location()).length()
        G.play_sound_at_location(world, sound, point, R(), level / (1 + distance / 2100), pitch)

class Scene:
    def __init__(self, world):
        self.name = world.get_name()
        for lamp in G.get_all_actors_of_class(world,u.PointLight):
            if not lamp.actor_has_tag("Flash"):
                lamp.light_component.set_intensity(210)
        self.time = -1
        self.routes = []
        for person in G.get_all_actors_with_tag(world, "Patrol"):
            a = person.get_actor_location()
            _, x, y = person.get_editor_property("tags")
            b = V(float(str(x))*100, float(str(y))*100, a.z)
            b.z -= .034*(b.x-a.x) + .019*(b.y-a.y)
            self.routes.append((person.get_path_name(), a, b, (b-a).length()/140))
        # Keep only paths between frames. Strong actor references can pin an old level.
        self.pool = [a.get_path_name() for a in G.get_all_actors_with_tag(world,"Spark")]
        self.flash = next((a.get_path_name() for a in G.get_all_actors_with_tag(world,"Flash")),None)
        self.fx = {}
        self.index = 0
        self.lit = 0
        self.weapon = None
        self.loading = None
        self.input_path = None
        self.held = False
        self.last_step = -1
        self.cases = []
        log(self.name, "walkers",len(self.routes),"pool",len(self.pool))

    def walk(self,t):
        if t-self.last_step < .033:return
        self.last_step = t
        for path,a,b,seconds in self.routes:
            p = u.find_object(None,path)
            if not p:continue
            phase = t % (2*seconds)
            f = 1 - abs(phase/seconds-1)
            yaw = math.degrees(math.atan2(b.y-a.y,b.x-a.x)) + (90 if phase<seconds else -90)
            p.set_actor_location_and_rotation(a+(b-a)*f,R(yaw=yaw),False,True)

    def spark(self,pos,velocity,duration,size,gravity=0):
        if not self.pool:return
        path = self.pool[self.index]
        self.index = (self.index+1)%len(self.pool)
        self.fx[path] = (self.time,pos,velocity,duration,size,gravity)

    def animate(self,world):
        if self.lit and self.time>=self.lit:
            u.find_object(None,self.flash).light_component.set_intensity(0)
            self.lit = 0
        for path,(start,p,v,duration,size,g) in list(self.fx.items()):
            age = self.time-start
            actor = u.find_object(None,path)
            if age>=duration:
                actor.set_actor_hidden_in_game(True)
                del self.fx[path]
                continue
            actor.set_actor_location_and_rotation(p+v*age-V(0,0,g*age*age),v.rotator(),False,True)
            actor.set_actor_scale3d(size*(1-age/duration))
            actor.set_actor_hidden_in_game(False)
        while self.cases and self.time>=self.cases[0]:
            self.cases.pop(0)
            audio(world,"Brass",.16)

    def shot(self,world,pawn,weapon):
        name = weapon.get_name()
        cue = "Launcher" if "Grenade" in name else "Pistol" if "Pistol" in name else "Rifle"
        audio(world,cue,.82)
        if cue!="Launcher":self.cases.append(self.time+.32)
        camera = G.get_player_camera_manager(world,0)
        eye = camera.get_camera_location()
        aim = camera.get_camera_rotation()
        f = aim.get_forward_vector()
        mesh = weapon.get_editor_property("FP_Weapon")
        tip = mesh.get_socket_location("Muzzle")
        if not mesh.does_socket_exist("Muzzle"):
            tip = eye + f*80 + aim.get_right_vector()*14 - aim.get_up_vector()*12
        lamp = u.find_object(None,self.flash)
        lamp.set_actor_location(tip,False,True)
        lamp.light_component.set_intensity(610)
        self.lit = self.time+.062
        self.spark(tip+f*3,f*72,.061,V(.118,.033,.029))
        for i in range(5):
            a = random.random()*math.tau
            spread = aim.get_right_vector()*math.cos(a)+aim.get_up_vector()*math.sin(a)
            v = f*random.uniform(130,330) + spread*random.uniform(35,105)
            self.spark(tip+v*.036,v,random.uniform(.044,.081),V(.071,.006,.006))
        # Subscribe to the physical projectile rather than guessing an impact at the crosshair.
        for projectile in G.get_all_actors_of_class(world,weapon.get_editor_property("Bullet Class")):
            if projectile.get_game_time_since_creation()<.13 and not projectile.on_actor_hit.contains_callable(impact):
                projectile.on_actor_hit.add_callable(impact)

    def gun(self,world,pawn,t):
        w = pawn.get_editor_property("Current Weapon")
        if not w:return
        key = G.get_player_controller(world,0).is_input_key_down(reload_key)
        pressed = key and not self.held
        self.held = key
        path = w.get_path_name()
        shot = w.get_editor_property("Time of Last Shot")
        amount = w.get_editor_property("Current Bullets")
        cap = w.get_editor_property("Mag Size")
        if self.weapon!=path:
            self.restore()
            self.weapon = path
            self.last_shot = shot
            self.amount = amount
            log("equipped",w.get_name(),amount,cap)
        fired = shot!=self.last_shot and shot>0
        self.last_shot = shot
        empty = fired and (amount==0 or self.amount==1)
        self.amount = amount
        if fired and self.loading is None:
            self.shot(world,pawn,w)
        if self.loading is None and (empty or (pressed and amount<cap)):
            w.call_method("Stop Firing")
            for controls in u.ObjectIterator(u.EnhancedInputLocalPlayerSubsystem):
                if controls.get_name().startswith("Default__"):continue
                active=controls.has_mapping_context(mapping)
                if active is not None:
                    self.input_path=controls.get_path_name(),active
                    controls.remove_mapping_context(mapping)
                    break
            mesh = pawn.get_editor_property("FirstPersonMesh")
            # Blueprint struct properties are live views, not snapshots.
            self.loading = (t,mesh.get_editor_property("relative_location").copy(),mesh.get_editor_property("relative_rotation").copy(),mesh.get_path_name())
            audio(world,"Load",.72)
            log("reload", "empty" if empty else "manual",cap)
        if self.loading is not None:
            start,loc,rot,_ = self.loading
            phase = min(1,(t-start)/1.19)
            if phase>=1:
                self.restore()
                u.get_default_object(u.SystemLibrary).call_method("SetIntPropertyByName",(w,"Current Bullets",cap))
                self.amount = cap
                pawn.call_method("Update Weapon HUD",(cap,cap))
                log("loaded",w.get_editor_property("Current Bullets"))
                return
            dip = min(1,phase*4,(1-phase)*4)
            dip = dip*dip*(3-2*dip)
            mesh = pawn.get_editor_property("FirstPersonMesh")
            mesh.set_relative_location_and_rotation(loc+V(-6,0,-8)*dip,
                R(pitch=rot.pitch-6*dip,yaw=rot.yaw+5*dip,roll=rot.roll+7*dip),False,True)

    def restore(self):
        if self.input_path:
            path,priority = self.input_path
            controls = u.find_object(None,path)
            if controls:controls.add_mapping_context(mapping,priority)
            self.input_path = None
        if self.loading:
            _,loc,rot,path = self.loading
            mesh = u.find_object(None,path)
            if mesh:mesh.set_relative_location_and_rotation(loc,rot,False,True)
            self.loading = None

def impact(projectile,other,impulse,hit):
    if not scene:return
    info = u.get_default_object(G).call_method("BreakHitResult",(hit,))
    point,normal = info[5],info[7]
    audio(projectile,"Strike",.53,point)
    for i in range(7):
        v = normal*170+V(*(random.uniform(-120,120) for _ in range(3)))
        scene.spark(point+normal*3,v,random.uniform(.09,.25),V(.058,.011,.011),440)

def tick(dt):
    global scene
    try:
        for name in ("Range","Neviot"):
            world = u.find_object(None,"/Game/Run/"+name+"."+name)
            if not world:continue
            pawn = G.get_player_pawn(world,0)
            if not pawn:continue
            t = G.get_time_seconds(world)
            if scene is None or scene.name!=name or t<scene.time:scene=Scene(world)
            scene.time = t
            scene.walk(t)
            if name=="Range":
                scene.gun(world,pawn,t)
                scene.animate(world)
            return
    except Exception:
        log(traceback.format_exc())
        u.unregister_slate_post_tick_callback(handle)

def start():
    global handle,mapping
    mapping=u.load_asset("/Game/Variant_Shooter/Input/IMC_Weapons")
    for name in ("Rifle","Pistol","Launcher","Load","Strike","Brass"):
        sounds[name]=u.load_asset("/Game/Run/Foley/"+name)
    log("runtime",reload_key.export_text())
    handle = u.register_slate_post_tick_callback(tick)
