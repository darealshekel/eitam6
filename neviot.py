"""Eilat street geometry. XY in local metres, from district.json (OpenStreetMap, ODbL)."""
import json
with open(os.path.join(root,"district.json"),encoding="utf-8") as data:
    district=json.load(data)

roads=[]
for w,(x,y),(X,Y) in district['roads']:
    if w>=4 and hypot(X-x,Y-y)>.01:
        roads.append((x,y,atan2(Y-y,X-x),hypot(X-x,Y-y),w))

def distance(pt,skip=-1):
    px,py=pt
    best=1e5
    for j,(x,y,a,l,w) in enumerate(roads):
        if j==skip:continue
        if abs(px-x)>l+14 or abs(py-y)>l+14:continue
        t=max(0,min(l,(px-x)*cos(a)+(py-y)*sin(a)))
        best=min(best,hypot(px-x-t*cos(a),py-y-t*sin(a))-w/2)
    return best

def plant(x,y,z,size,flower=False):
    for i in range(5):
        X=x+rnd(-.59,.59)*size;Y=y+rnd(-.54,.54)*size
        Z=z+rnd(-.22,.27)*size
        c=choice(["a83a69","df407b","951956"] if flower and i%2 else ["647339","5f7738","3b592f","496438","597039"])
        r=rnd(.48,.91)*size
        pts=[(X+r*cos(j*pi*.4),Y+r*sin(j*pi*.4),Z+rnd(-.2,.2)*size) for j in range(5)]
        for j in range(5):
            face("Canopy",c,pts[j-1],pts[j],(X,Y,Z+r*.8),s=rnd(.85,1.1))
            face("Canopy",c,pts[j],pts[j-1],(X,Y,Z-r*.9),s=.69)

def palm(x,y,h):
    lean=rnd(-.58,.58)
    pole("Street","715343",x,y,.02,.205,h,8,lean)
    for k in range(10):pole("Trim","856c52",x+lean*k/10,y,h*k/10,.23,.125,7)
    x+=lean
    for i in range(23):
        a=i*2.399
        length=rnd(1.65,2.95)*min(1,h/4)
        lift=(i%7)*.49-1.82
        c=choice(["738933","558246","3c663c","647f27","91a343","406742"]) if i%7 else "81613c"
        def tip(t,side=0):
            return (*at(x,y,a,t*length,side),h+t*lift+sin(t*pi)*.72)
        for j in range(7):
            t=j/7; end=(j+1)/7
            wid=.035+.42*sin((t+.08)*pi)
            for sign in [-1,1]:
                X,Y,Z=tip(t+.09,wid*sign)
                face("Palms",c,tip(t),tip(end),(X,Y,Z-.18),s=.8+j*.055)
                Q,R,S=tip(end+.09,(.03+.42*sin(end*pi))*sign)
                face("Palms",c,tip(end),(X,Y,Z-.18),(Q,R,S-.18),s=.96)

def plane(k,c,points,indices,z):
    for i in range(0,len(indices),3):
        face(k,c,*[(*points[t],z) for t in indices[i:i+3]])

def building(ref,points,tri,kind):
    center=(sum(p[0] for p in points)/len(points),sum(p[1] for p in points)/len(points))
    sign=1 if sum(p[0]*q[1]-p[1]*q[0] for p,q in zip(points,points[1:]+points[:1]))>0 else -1
    area=abs(sum(p[0]*q[1]-p[1]*q[0] for p,q in zip(points,points[1:]+points[:1]))*.5)
    # Storey counts are estimates except where visible in the reference.
    market=ref==959705874
    high=ref in [959705883,959705884]
    raised=ref in [959705877,959705879] or high
    floors=1 if market else 7 if high else 3 if raised else 1 if area<134 else 2 if area<320 else 3+(ref%2)
    bottom=2.5 if raised else -.08
    top=bottom+floors*(3 if not market else 4.16)
    color="a89883" if raised else "f4eadb" if market else choice(["d7c1a7","e6ceb0","d5bda3","eadcc6","c6ad96"])
    trim="f3efde"
    plane("Built","d1c3ac",points,tri,top)
    if not raised:
        plane("Built","b99b78" if market else "c5b8a4",points,tri,.04)
        plane("Built","eee0c7",points,tri,3.56 if market else 2.76)
        if market:shop()
    if raised:
        plane("Built","999086",points,tri,bottom)
        box("Built","e2d6c3",*center,-.18,4,4,bottom+.3)
    if len(points)<=11 and area>80:
        box("Trim",trim,*center,top,2.1,2.4,1.08)
        pole("Trim","e7dfce",center[0]+1.7,center[1],top,.4,1.27)
        box("Trim","3e5163",center[0]+1.7,center[1]+1.23,top,1.4,1.1,.2)
        pole("Trim","514949",*center,top,.028,2.71,4)
        box("Trim","514949",*center,top+2.55,1.67,.05,.054,.45)
    for edge,((x,y),(X,Y)) in enumerate(zip(points,points[1:]+points[:1])):
        l=hypot(X-x,Y-y);a=atan2(Y-y,X-x)
        if l<.04:continue
        def b(i,j,z,w,d,h,c,k="Trim"):
            box(k,c,*at(x,y,a,i,-j*sign),z,w,d,h,a)
        count=max(1,round(l/(3.46 if raised else 4)))
        entrance=edge in (11,13,15,17,21,27) if market else not raised and l>6
        if entrance:
            mid=l/2 if market else l/(2*count)
            gap=1.04 if market else .83
            cap=2.65 if market else 2.31
            for lo,hi in ((0,mid-gap),(mid+gap,l)):
                b((lo+hi)/2,0,bottom,hi-lo+.02,.19,cap-bottom,color,"Built")
            b(l/2,0,cap,l+.025,.19,top-cap,color,"Built")
            b(mid,0,cap,gap*2+.22,.42,.13,"513a2a")
            for side in (-1,1):b(mid+side*gap,0,0,.105,.42,cap,"513a2a")
            b(mid,-.75,.05,1.44,1.02,.013,"73382b")
            b(mid,-1.5,cap+.18,.88,.24,.05,"ffdfa9","Lamps")
        else:b(l/2,0,bottom,l+.025,.19,top-bottom,color,"Built")
        b(l/2,0,top-.28,l+.12,.29,.43,trim)
        if raised:
            count=max(1,round(l/4.6))
            for i in range(count):b(.25+i*l/count,-.19,-.11,.29,.31,bottom+.12,trim,"Built")
            b(l/2,0,bottom,l,.26,.17,"d9cfbb")
        if l<2.42:continue
        if market:
            if entrance:
                b(mid,.72,2.84,l,1.7,.19,"b03c30")
                b(mid,1.5,2.55,l,.14,.33,"912821")
                for s in (-1,1):
                    b(mid+s*(gap+mid)/2,.13,.4,mid-gap-.12,.08,2.05,"42596a","Glass")
                continue
            if l>4 or x>0:
                b(l/2,.14,.1,l-.45,.09,2.62,"354146","Glass")
                b(l/2,.74,2.76,l,1.8,.23,"ad3434" if x>10 else "ece3d5")
                b(l/2,.14,3.03,l-.15,.12,.69,"3e3537")
                for j in range(count):b(.21+j*l/count,.18,0,.19,.32,2.82,trim)
                if x<8:
                    for j in range(int(l/.24)):b(.07+j*.24,.203,.07,.025,.028,2.53,"d9d5c8")
                else:
                    b(l/2,1.58,2.46,l,.16,.32,"a52421")
                    b(l/2,.39,.08,l-.41,.62,1,"50312e")
                    for j in range(int(l/.38)):
                        b(.32+j*.38,.76,.38,.18,.02,.18,"ee6744")
                    b(l-.62,.58,.12,.72,.77,1.93,"902625")
                    b(l-.62,.99,.43,.56,.08,1.47,"484552")
            continue
        for j in range(count):
            i=(j+.5)*l/count
            if raised:
                b(j*l/count,.103,bottom,.057,.04,top-bottom,trim)
                if j%4==2:b(i,.105,bottom,l/count*.66,.056,top-bottom,"e4ddcd")
            for fl in range(floors):
                z=bottom+fl*3
                if entrance and fl==0 and j==0:continue
                h=1.32
                w=min(1.45,l/count*.46)
                b(i,.151,z+2.34-h,w+.13,.07,h+.13,trim)
                b(i,.196,z+2.4-h,w,.035,h,choice(["60717c","45525d","384551","8e918d"]),"Rooms")
                if w>.65:
                    b(i,.22,z+2.4-h,.055,.034,h,trim)
                    if (j+fl+edge)%3:
                        b(i+.21,.23,z+2.4-h,w*.59,.038,h,choice(["b8b7ad","dfdcdc","e5e1cf"]))
                    if (ref+fl+j)%3==0:
                        b(i-.02,.34,z+.42,.73,.42,.49,"dedcd1")
                        b(i-.09,.56,z+.49,.44,.035,.34,"777778")
                    if raised and j==3 and l>19:
                        b(i,.98,z,4.56,2.13,.27,trim)
                        b(i,2,z+.27,4.58,.098,.75,"408c76" if fl==0 else "d8d8d1")
                        b(i-2.18,1.03,z,.18,2,2.93,trim)
                        b(i+2.18,1.9,z,.16,.16,2.98,trim)
def shop():
    # Clear aisles link the stepped street frontage to the back entrance.
    for x,y in [(-2,-6),(-2,-11),(-2,-15),(1,-15),(4,-18),(8,-21),(12,-24),(15,-28),(15,-32)]:
        box("Lamps","ffe2b5",x,y,3.47,1.55,.29,.08)
    for x,y in [(-4.43,-10.9),(-4.43,-15.4),(-.95,-20),(2,-23),(9,-30),(16,-29)]:
        box("Built","4e4946",x,y,0,.73,3.42,1.93)
        for i in range(4):
            box("Trim","dcb47e",x+.22,y,.23+i*.44,.57,3.44,.06)
            for j in range(10):
                box("Trim",["c25d36","468781","c69f37","773341"][(j+i)%4],x+.35,y+j*.33-1.48,.29+i*.44,.21,.26,.21+.04*(j%4))
    for x,y in [(-1.96,-9.8),(1.95,-16.1),(5.65,-21.6),(13.6,-28.2)]:
        box("Built","80533c",x,y,.02,2.34,.78,.93)
        box("Built","e1c3a2",x,y,.95,2.46,.9,.09)
        box("Trim","303737",x-.7,y,1.04,.42,.36,.26)
        box("Trim","51b2af",x-.7,y+.19,1.1,.35,.02,.16)

def side_road():
    for ref,pts,tris,kind in district["green"]:
        plane("GroundCover","898d55" if kind=="park" else "605e60",pts,tris,.012)
    for w,A,B in district["roads"]:
        if w<4:link("GroundCover","bda793",A,B,.017,w,0)
    for idx,(x,y,a,l,w) in enumerate(roads):
        def road(i,j=0):return at(x,y,a,i,j)
        box("Road","515051",*road(l/2),-.36,l+min(3,w*.56),w,.36,a)
        if w>=9:
            for i in range(4,int(l)-3,6): box("Paint","e3dfd4",*road(i),.011,2.8,.108,0,a)
        for j in [-1,1]:
            edge=j*w/2
            m=int(l/1.6)+1
            for i in range(m):
                s=l*(i+.5)/m
                p=road(s,edge)
                if distance(p,idx)<.26: continue
                parked=((0<p[0]<26 and -30<p[1]<0 and j==1) or (p[0]<-6 and -46<p[1]<-24))
                if parked:continue
                paint=("c04943" if i%2 else "f3e7d8") if w>6 else "aba198"
                box("Street","bba79d",*road(s,edge+j*.96),-.16,l/m+.015,1.85,.285,a)
                box("Street",paint,*p,-.06,l/m,.25,.205,a)
                if i%24==7 and w>6:
                    pole("Street","534d46",*road(s,edge+j*.98),.05,.067,6.21)
                    box("Trim","424052",*p,6.2,.096,2.1,.089,a)
                    box("Lamps","ffd7a6",*road(s,edge-j),6.12,.22,.64,.08,a)
            if w>7:
                for i in range(12,int(l)-3,29):
                    p=road(i,edge+2.75*j)
                    if distance(p,idx)<1.4 or hypot(*p)<68:continue
                    if rnd(0,1)<.46:palm(*p,rnd(5,8.6))
                    else:tree(*p)
def tree(x,y):
    pole("Street","655140",x,y,0,.14,4,7)
    for j in range(6):plant(x+rnd(-1.3,1.3),y+rnd(-1.3,1.3),rnd(3.2,5.4),rnd(1.3,2))

def parked(x,y,a,color):
    def part(i,j,z,w,d,h,c,mesh="Street"):box(mesh,c,*at(x,y,a,i,j),z,w,d,h,a)
    part(0,0,.25,4.24,1.84,.59,color)
    part(-.16,0,.84,2.61,1.69,.59,"35414b","Glass")
    part(-.16,0,1.42,2.58,1.66,.072,color)
    for i in [-1.39,1.39]:
        for j in [-.89,.89]:
            part(i,j,.06,.64,.18,.6,"232329")
            part(i,j*1.12,.19,.37,.04,.33,"aba9a8","Trim")
            part(i*.92,j*.9,.83,.089,.08,.6,color,"Trim")
            part(i*1.525,j*.7,.59,.043,.48,.16,"d53e3e" if i<0 else "eceadb","Trim")
        part(i*1.536,0,.41,.05,.46,.14,"ecbc33","Trim")
def corner():
    # Retail cut-in and parking courts at Tsofit.
    box("Road","625f5c",12,-39,-.29,39,20,.279,.16)
    box("Road","5e5d5a",20,-6,-.26,32,13,.25,bearing)
    body=["b6b7b8","f7f4e9","46556d","292e38","85282b","bdb5a8"]
    for i in range(6):
        parked(*at(5,1,bearing,i*2.82+7,6.35),bearing+pi/2,choice(body))
    for i in range(6):
        parked(i*2.75-2,-43.7,-1.14,choice(body))
    for i in range(5):
        parked(i*2.8-1,-34.82,1.53,choice(body))
    for i in range(8):
        x,y=at(-10,19,bearing,i*1.17,-6.42)
        box("Walls","9f866e",x,y,-.1,1.22,.65,2,bearing)
        for j in range(5):
            box("Trim",choice(["c2aa90","ba9f86","af9278"]),*at(x,y,bearing,.07*(j%2),.32),j*.38,.99,.1,.345,bearing)
        plant(x,y,2.45,1.18,i%3==1)
    for x,y,h in [(13,-47,8),(20,-49,7.1),(24,-48,3.8),(46,-37,5.2),(6,5,6.4),(-11,28,8),(0,13,7.4),(-28,38,7),(-75,22,8)]:
        palm(x,y,h)
    for x,y in [(-2,26),(15,5),(22,4),(29,4),(-19,33),(19,-51),(48,-34),(-5,-57),(78,-31),(-32,23),(-16,44),(-28,11)]:
        tree(x,y)
    for i in range(14):
        plant(10+i*1.9,4.24,.82,1.05)
    for i in range(3):
        box("Street",["215f6b","314c41","486186"][i],34+i*1.46,-19,0,1.27,1.15,1.52,bearing)
    for i in range(4):
        p=at(5,1,bearing,i*10,8.92)
        pole("Street","4b4139",*p,0,.103,7.4,6)
        if i:link("Trim","393333",last,p,7.35,.038,.034)
        last=p

def layout():
    box("Sand","ba997a",0,96,-.67,690,660,.59)
    side_road()
    for lot in district["lots"]:building(*lot)
    corner()
    horizon()
    log(len(district["lots"]),"mapped footprints",len(roads),"road spans")
    pole("Street","ceb69f",.5,34,0,2,.44,28)
    pole("Water","49a5ba",.5,34,.44,1.8,.05,28)
    for i in range(4):
        a=i*pi*.5
        box("Walls","b7a48e",*at(0,96,a,0,297),-1,596,2,2,a)

bearing=atan2(-30,27)
start=at(5,1,bearing,-6,1.16)
def horizon():
    # Multiple overlapping angular ridge lines above the gulf.
    box("Water","237890",0,0,-1.5,3000,3000,.18)
    for near in (0,1):
        pts=[]
        for i in range(103):
            a=i*pi*2/103
            r=1000-near*360+rnd(-54,54)
            pts.append((r*cos(a),r*sin(a),r*(.15+.09*sin(5*a)+.04*sin(16*a)+rnd(.02,.11))*(1-.43*near)))
        for j,p in enumerate(pts):
            q=pts[j-1]; x,y,h=p; X,Y,H=q
            c="c48178" if near==1 else "936f87"
            face("Ridge",c,p,q,(X*.8,Y*.8,-9),(x*.8,y*.8,-9),s=rnd(.5,1.1))
            face("Ridge",c,p,(X*.8,Y*.8,-9),(x*.67,y*.67,-9),s=rnd(.6,1.21))
    sky=batches["Sky"]
    rows=[(-.35,"f4a488"),(.065,"ffe0ae"),(.17,"ffb494"),(.29,"eaaf95"),(.48,"9196ba"),(.72,"5681a4"),(1.02,"204685")]
    for i in range(72):
        for (h,c),(H,C) in zip(rows,rows[1:]):
            def p(j,z):
                r=2600*sqrt(max(.001,1-z*z))
                return r*cos(pi*j/36),r*sin(pi*j/36),2600*z
            sky.face(c,[p(i,h),p(i+1,h),p(i+1,H),p(i,H)],1)
            sky.c[-2:]=[sky_color(C)]*2
    # sunset just above the ridge
    for i in range(40):
        def arc(j):
            t=2*pi*j/40
            return (*at(1010,-1010,-pi*.25,0,54*cos(t)),397+54*sin(t))
        face("Lamps","fff2c7",(1010,-1010,397),arc(i),arc(i+1))
    for i in range(18):
        x=rnd(331,444); y=rnd(-140,382)
        h=rnd(15,68)
        box("Ridge","d4a79d",x,y,-3,18,24,h)
        for j in range(3,int(h-3),4):box("Trim","896972",x-9.05,y,j,.19,23,1.5)
def extras():
    fountain=spawn(u.NiagaraActor,.5,34,slope(.5,34)+.51)
    fountain.get_component_by_class(u.NiagaraComponent).set_asset(u.load_asset("/Niagara/DefaultAssets/Templates/Systems/FountainLightweight"))
    fountain.set_actor_label("Park / fountain")
    cube=E.load_asset("/Engine/BasicShapes/Cube")
    for side,dist in [(-1,23),(1,39)]:
        for j in range(3):
            for i in range(5-j):
                x,y=at(*start,bearing,dist,side*1.78-1.15+(i+.5*j-2)*.47)
                b=spawn(u.StaticMeshActor,x,y,slope(x,y)+.211+.422*j,degrees(bearing))
                b.set_actor_label("Barrier / loose masonry")
                c=b.static_mesh_component
                c.set_mobility(u.ComponentMobility.MOVABLE)
                c.set_static_mesh(cube)
                b.set_actor_scale3d(V(.41,.46,.418))
                c.set_collision_profile_name("PhysicsActor")
                c.set_simulate_physics(True)
                c.set_mass_override_in_kg("None",12,True)
def range_mode():
    effects()
    gm=E.load_blueprint_class("/Game/Variant_Shooter/Blueprints/BP_ShooterGameMode")
    props(world.get_editor_world().get_world_settings(),default_game_mode=gm)
    pickup=E.load_blueprint_class("/Game/Variant_Shooter/Blueprints/Pickups/BP_ShooterPickup")
    table=E.load_asset("/Game/Variant_Shooter/Blueprints/Pickups/DT_WeaponList")
    for i,weapon in enumerate(["Rifle","Pistol","GrenadeLauncher"]):
        pos=at(*start,bearing,2.9+i*4,0)
        item=spawn(pickup,*pos,slope(*pos)+.29)
        props(item,weapon_type=u.DataTableRowHandle(data_table=table,row_name=weapon))
        item.set_actor_label(weapon)
    assert u.EditorLoadingAndSavingUtils.save_map(world.get_editor_world(),"/Game/Run/Range")
    log("range saved")
