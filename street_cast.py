"""Lightweight native actors shared between driving and walking."""
def cast():
    base="/Game/Characters/Mannequins/"
    for n,(x,y,X,Y,facing) in enumerate([
        (-1.85,-10.85,-1.85,-10.85,90),(2,-17.12,2,-17.12,90),
        (13.6,-29.24,13.6,-29.24,90),(-3,-6,-3,-13.6,0),
        (2.45,-4.76,6.98,-9.81,0),(9.4,-12.4,16.5,-20,0),
        (2.3,11.4,-6,20.5,0),(22,-11.5,31,-21,0)
    ]):
        walking=x!=X or y!=Y
        h=.04 if n<4 else -.075
        a=spawn(u.SkeletalMeshActor,x,y,slope(x,y)+h,90+(degrees(atan2(Y-y,X-x)) if walking else facing))
        a.set_actor_label("Resident "+str(n))
        if walking:props(a,tags=["Patrol",str(X),str(Y)])
        c=a.skeletal_mesh_component
        c.set_mobility(u.ComponentMobility.MOVABLE)
        c.set_skinned_asset_and_update(E.load_asset(base+"Meshes/SKM_"+("Manny" if n%2 else "Quinn")+"_Simple"))
        c.set_collision_profile_name("NoCollision")
        anim=E.load_asset(base+"Anims/Unarmed/"+("Walk/MF_Unarmed_Walk_Fwd" if walking else "MM_Idle"))
        props(c,animation_mode=u.AnimationMode.ANIMATION_SINGLE_NODE,
              animation_data=props(u.SingleAnimationPlayData(),anim_to_play=anim,saved_looping=True,saved_playing=True,saved_play_rate=.9+n*.025))
    for x,y in [(-2,-7),(1,-14.8),(6,-20),(14,-26)]:
        light=spawn(u.PointLight,x,y,slope(x,y)+3.2)
        c=light.light_component
        c.set_mobility(u.ComponentMobility.MOVABLE)
        c.set_cast_shadows(False)
        c.set_light_color(u.LinearColor(1,.75,.52,1))
        c.set_intensity(1400)
        props(c,attenuation_radius=545)

def effects():
    light=spawn(u.PointLight,0,0,-8)
    props(light,tags=["Flash"])
    c=light.light_component
    c.set_mobility(u.ComponentMobility.MOVABLE)
    c.set_cast_shadows(False)
    c.set_intensity(0)
    props(c,attenuation_radius=235)
    c.set_light_color(u.LinearColor(1,.44,.12,1))
    for i in range(23):
        a=spawn(u.StaticMeshActor,0,0,-8)
        props(a,tags=["Spark"])
        c=a.static_mesh_component
        c.set_mobility(u.ComponentMobility.MOVABLE)
        c.set_static_mesh(E.load_asset("/Engine/BasicShapes/Cube"))
        c.set_material(0,E.load_asset("/Game/Run/M_Flash"))
        c.set_cast_shadow(False)
        a.set_actor_enable_collision(False)
        a.set_actor_hidden_in_game(True)
