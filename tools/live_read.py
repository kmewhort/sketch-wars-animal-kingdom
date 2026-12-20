"""Sample the public recognition endpoint with actual stroke timing from local QuickDraw archives."""
from pathlib import Path
import json, os, sys
import time
import urllib.request
import numpy as np

labels = {'frog': 'frog', 'bee': 'bee', 'sea turtle': 'turtle', 'rabbit': 'rabbit',
          'snake': 'snake', 'spider': 'spider', 'elephant': 'elephant', 'lion': 'lion',
          'bird': 'eagle', 'tiger': 'tiger', 'fish': 'fish', 'giraffe': 'giraffe'}
pack = 'cat bat butterfly snail crab octopus shark whale pig'.split()
labels.update({name:name for name in pack})
aliases = {**labels, 'flying bird':'eagle', 'standing bird':'eagle','tortoise':'turtle',
           'bunny':'rabbit', 'toad':'frog', 'bumblebee':'bee', 'rattlesnake':'snake'}
if os.getenv('CANDIDATES'):
    labels = {name:name for name in os.environ['CANDIDATES'].split(',')}
active = set(labels.values()) | set(aliases.values()) | {'mongoose','rhino','porcupine'}
if os.getenv('COMPARE'):
    sys.path.insert(0,'services')
    from read import classify
total = {}
offset = int(os.getenv('OFFSET','0'))
for name,target in list(labels.items())+[(x,'negative') for x in ('apple','chair','tree','sun','car','house')]:
    data = np.load((Path(os.getenv('SKETCH_ROOT','.'))/'data/qd_raw') / (name+'.npz'))
    lengths, points = data['stroke_len'], data['points']
    ends = np.cumsum(lengths)
    count = int(data["draw_nstrokes"][:offset].sum())
    errors = {}
    ok = 0
    durations = []
    for n in data['draw_nstrokes'][offset:offset+20]:
        lines = [points[ends[i]-lengths[i]:ends[i]].astype(float) for i in range(count, count+int(n))]
        count += int(n)
        pts = np.vstack(lines)
        low = pts[:,:2].min(0)
        scale = 240 / max(np.ptp(pts[:,:2],axis=0).max(),1)
        ink = [[dict(x=(x-low[0])*scale+8,y=(y-low[1])*scale+8,t=t) for x,y,t in s] for s in lines]
        req = urllib.request.Request('http://127.0.0.1:8094/read', json.dumps(dict(ink=ink)).encode(), {'Content-Type':'application/json'})
        start = time.monotonic()
        with urllib.request.urlopen(req, timeout=5) as reply:
            rows = json.load(reply)
        durations.append((time.monotonic()-start)*1000)
        policies={'live':rows}
        if os.getenv('COMPARE'):
            sk=classify(lines)
            for t in [.22,.4,.6,.75]:
                policies[str(t)] = sk if sk[0][1]>=t and aliases.get(sk[0][0],sk[0][0]) in active else rows
        for key,choices in policies.items():
            out=total.setdefault(key,[0,0,0,0])
            if not choices:
                if target!='negative': out[2]+=1
                continue
            word=choices[0][0]
            winner=aliases.get(word,word)
            score=sum(p for label,p in choices if aliases.get(label,label)==winner)
            accepted=winner in active and score>=.22
            if target=='negative':
                out[3]+=int(accepted)
            elif not accepted: out[2]+=1
            elif winner==target:
                out[0]+=1
                if key=='live':ok+=1
            else:
                out[1]+=1
                if key=='live': errors[winner]=errors.get(winner,0)+1
    print(target, ok, round(np.median(durations),1),round(np.percentile(durations,95),1),errors,flush=True)
print('correct, wrong, abstain, false claims on negatives',total)
