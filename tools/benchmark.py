"""Sanity check on a small existing QuickDraw sample, not a held-out study."""
import os, sys, time
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'services'))
from read import classify
for name in ['frog','bee','sea turtle','rabbit','snake','spider','elephant','lion','bird','tiger','fish','giraffe']:
    d = np.load(Path(os.getenv('SKETCH_ROOT','.'))/'data/qd_raw'/(name+'.npz'))
    lengths, counts, pts = d['stroke_len'], d['draw_nstrokes'], d['points']
    ends = np.cumsum(lengths)
    ns = 0
    times, ranks = [], []
    for n in counts[:20]:
        strokes = [pts[ends[i]-lengths[i]:ends[i]].astype(float) for i in range(ns,ns+int(n))]
        ns += int(n)
        t = time.monotonic()
        labels = [x[0] for x in classify(strokes)]
        times.append(1000*(time.monotonic()-t))
        ranks.append(labels.index(name)+1 if name in labels else 25)
    print(name, ranks.count(1), sum(r<=3 for r in ranks), round(np.median(times),1),flush=True)
