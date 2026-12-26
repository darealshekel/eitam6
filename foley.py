"""Generate short original mono effects for the Unreal range. No external samples."""
import math
import os
import random
import struct
import wave

def bake(folder):
    os.makedirs(folder,exist_ok=True)
    rng=random.Random(612)
    rate=32000
    def render(name,length,layers):
        samples=[0.0]*int(rate*length)
        for delay,gain,decay,freq,cutoff in layers:
            noise=0
            offset=int(delay*rate)
            for i in range(min(len(samples)-offset,int(rate*decay*8))):
                t=i/rate
                noise+=cutoff*(rng.uniform(-1,1)-noise)
                tone=math.sin(6.283*freq*t*(1+.8*math.exp(-90*t)))
                samples[offset+i]+=gain*(noise+.28*tone)*math.exp(-t/decay)*min(1,t*5900)
        peak=max(map(abs,samples))
        with wave.open(os.path.join(folder,name+".wav"),"wb") as f:
            f.setparams((1,2,rate,0,"NONE","not compressed"))
            f.writeframes(b"".join(struct.pack("<h",round(26800*math.tanh(1.42*s/peak))) for s in samples))
    for name,freq in [("Rifle",123),("Pistol",175),("Launcher",71)]:
        render(name,.54,[(0,.72,.013,0,.96),(.003,1,.058,freq,.27),(.025,.72,.077,freq*.7,.095),
                          (.078,.19,.031,0,.35),(.131,.13,.069,0,.19)])
    render("Load",1.22,[(0,.6,.024,924,.97),(.066,.34,.026,621,.83),(.115,.33,.071,0,.37),
                         (.51,.27,.049,0,.74),(.635,.98,.037,188,.36),(.662,.5,.017,1733,.95),
                         (.92,.38,.04,0,.52),(1.023,.69,.025,803,.87),(1.044,.56,.027,344,.61)])
    render("Strike",.26,[(0,.94,.018,1630,.83),(.022,.35,.041,0,.34),(.082,.15,.013,2450,1)])
    render("Brass",.32,[(0,.7,.04,3100,.58),(.073,.4,.034,2840,.85),(.137,.19,.014,3205,.91)])
    return [os.path.join(folder,k+".wav") for k in ("Rifle","Pistol","Launcher","Load","Strike","Brass")]

def import_sounds():
    files=bake(u.Paths.convert_relative_path_to_full(os.path.join(root,"Saved","Foley")))
    tasks=[]
    for path in files:
        tasks.append(props(u.AssetImportTask(),filename=path,automated=True,replace_existing=True,save=True,destination_path="/Game/Run/Foley"))
    tools.import_asset_tasks(tasks)
    assert all(task.imported_object_paths for task in tasks)
    log("foley saved")
