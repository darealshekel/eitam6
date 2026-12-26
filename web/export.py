"""Bake the same deterministic district into a compact web mesh and collision list."""
import json, os, struct, gzip
from collections import defaultdict
from math import sin,cos,pi,atan2,hypot,sqrt,degrees
from random import Random

root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rand=Random(425)
choice=rand.choice
rnd=rand.uniform
log=print
tiles=defaultdict(bytearray)
bodies=[]
# Coordinates: X east, Y up, Z south. Tile small details separately for distance culling.
class Batch:
    c=[]
    def __init__(self,key):self.key=key
    def face(self,c,ps,shade):
        if self.key=='Sky':return
        x,y,z=ps[0]
        detail=self.key in ('Trim','Glass','Canopy','Palms','Lamps')
        key=(int(x//55),int(y//55),int(detail)) if self.key not in ('Ridge','Water','Sand') else (0,0,2)
        if self.key=='Ridge':key=(0,0,3)
        if self.key=='Walls' and abs(x)>270:key=(0,0,2)
        if self.key=='Lamps' and z>300:return
        buf=tiles[key]
        col=tuple(min(255,round(int(c[j:j+2],16)*shade**.5)) for j in (0,2,4))
        buf.extend(struct.pack('4B',len(ps),*col))
        for X,Y,Z in ps:
            buf.extend(struct.pack('<hhh',round((X-key[0]*55)* (10 if key[2]>=2 else 100)),
                                   round(Z*(10 if key[2]>=2 else 100)),round((Y-key[1]*55)*(10 if key[2]>=2 else 100))))
def sky_color(c):return c
batches={k:Batch(k) for k in 'Sky Sand GroundCover Road Paint Street Trim Lamps Built Canopy Palms Glass Walls Water Ridge'.split()}
batches['Rooms']=batches['Glass']
for name in ('shapes.py','neviot.py'):
    with open(os.path.join(root,name),encoding='utf-8') as source:
        exec(compile(source.read(),name,'exec'))

base_box,base_pole=box,pole
def box(k,c,x,y,z,w,d,h,a=0):
    if k in ('Walls','Built','Street') and z<1.4 and z+h>.39:
        bodies.append([round(v,4) for v in [x,y,z,w,d,h,a]])
    # Drop subpixel mullions and repeated A/C trim; retain the retail frontage.
    if k=='Trim' and min(w,d,h)<.065 and hypot(x,y)>46:return
    if k=='Trim' and h<.55 and hypot(x,y)>100 and max(w,d)<1:return
    if k=='GroundCover' and c=='bda793':z=-.035
    if k=='Road' and z+h>=0:z+=.022
    if k=='Paint':z+=.03
    base_box(k,c,x,y,z,w,d,h,a)
def pole(k,c,x,y,z,r,h,n=8,lean=0):
    if k=='Street' and h>3:bodies.append([x,y,z,r*2,r*2,h,0])
    if k=='Trim' and h==.125:return
    base_pole(k,c,x,y,z,r,h,n,lean)
layout()
# Keep the small map, collision geometry and spawn location in one header.
header=json.dumps(dict(roads=[r for r in district['roads'] if r[0]>=4],
                       start=start,bearing=bearing,bodies=bodies,credit=district['credit']),
                  separators=(',',':')).encode()
with gzip.GzipFile('dist/city.bin','wb',compresslevel=6,mtime=0) as out:
    out.write(struct.pack('<I',len(header)))
    out.write(header)
    for tile,buf in tiles.items():
        out.write(struct.pack('<iiiI',*tile,len(buf)))
        out.write(buf)
print(len(tiles),'tiles,',len(bodies),'colliders')
