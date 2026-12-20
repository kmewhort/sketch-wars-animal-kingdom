"""Offline appearance comparison. Never load a second large pipeline into the game host."""
import os, sys, json, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import torch

torch.set_num_threads(3)
from diffusers import Flux2KleinPipeline
root = Path('reports/appearance')
root.mkdir(exist_ok=True,parents=True)
names = ['tiger','elephant','frog','snake','bird']
sizes = [256,384,512]
def samples(name):
    data=np.load(Path(os.getenv('SKETCH_ROOT','.'))/'data/qd_raw'/(name+'.npz'))
    lens=data['stroke_len']
    stops=np.cumsum(lens)
    ns=0
    for idx,c in enumerate(data['draw_nstrokes'][:3]):
        strokes=[data['points'][stops[i]-lens[i]:stops[i],:2].astype(float) for i in range(ns,ns+int(c))]
        ns+=int(c)
        pts=np.vstack(strokes)
        centre=(pts.max(0)+pts.min(0))/2
        scale=192/max(np.ptp(pts,axis=0).max(),1)
        yield [[{'x':float(x),'y':float(y)} for x,y in (s-centre)*scale+128] for s in strokes]

def compare(kind):
    if kind=='klein':
        model=Flux2KleinPipeline.from_pretrained('black-forest-labs/FLUX.2-klein-4B',torch_dtype=torch.bfloat16)
        model.enable_model_cpu_offload()
        model.set_progress_bar_config(disable=True)
    else:
        sys.path.insert(0,'services')
        from paint import render
    results=[]
    for name in names:
        for idx,lines in enumerate(samples(name)):
            base=Image.new('RGB',(512,512),'white')
            d=ImageDraw.Draw(base)
            for line in lines:
                d.line([(2*q['x'],2*q['y']) for q in line],fill='black',width=6)
            base.save(root/f'{name}{idx}_ink.png')
            for size in ([512] if kind=='klein' else sizes):
                t=time.monotonic()
                if kind=='klein':
                    img=model(image=base,prompt='Color this drawing of a '+name+' with beautiful vibrant storybook watercolour paint on white paper. Keep the pose, outlines and proportions exactly as drawn.',height=size,width=size,num_inference_steps=4,guidance_scale=1,generator=torch.Generator('cuda').manual_seed(81)).images[0]
                else:
                    img=render(dict(name=name,ink=lines),size)
                dt=round(time.monotonic()-t,3)
                results.append([name,idx,kind,size,dt])
                print(results[-1],flush=True)
                img.save(root/f'{name}{idx}_{kind}{size}.jpg')
                (root/f'{kind}.json').write_text(json.dumps(results))
compare(sys.argv[1])
