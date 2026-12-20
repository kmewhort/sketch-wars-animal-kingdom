"""Animal-only SketchNet reader. Last class abstains, even for strong runner-ups."""
import json,os,sys
from pathlib import Path
import numpy as np
import torch
from torch import nn
from sketchnet.model import SketchNet,featurize
from sketchnet.tokenize_core import drawing_to_tokens

torch.set_num_threads(2)
device=os.getenv('SKETCH_DEVICE','cpu')
ck=torch.load(Path(os.getenv('SKETCH_MODEL','models'))/'sketchnet.pt',map_location='cpu',weights_only=True)
net=SketchNet(**ck['config'])
net.load_state_dict(ck['model'])
net.to(device).eval()
animal=torch.load(os.getenv('ANIMAL_HEAD','models/animals.pt'),map_location='cpu',weights_only=True)
names=animal['names']
head=nn.Sequential(nn.Linear(384,384),nn.GELU(),nn.Identity(),nn.Linear(384,len(names)+1))
head.load_state_dict(animal['head'])
head.to(device).eval()

@torch.inference_mode()
def classify(strokes):
    tokens=drawing_to_tokens(strokes)
    tok=torch.tensor(tokens.astype(np.float32),device=device)[None]
    valid=torch.ones(tok.shape[:2],device=device,dtype=torch.bool)
    feats,_=featurize(tok,valid)
    scores=head(net.encode(feats,valid)[0,-1]).softmax(-1)
    i=int(scores.argmax())
    return [] if i==len(names) else [[names[i],round(float(scores[i]),5)]]

if __name__=='__main__':
    if 'SW_LABELS' in os.environ and json.loads(os.environ['SW_LABELS'])[:len(names)]!=names:
        raise RuntimeError('Roster and animal head disagree')
    print('ready:SketchNet Animals',flush=True)
    for line in sys.stdin:
        try:
            result=classify([np.asarray([[p['x'],p['y'],p['t']] for p in stroke]) for stroke in json.loads(line)])
        except Exception as error:
            print(error,file=sys.stderr)
            result=[]
        print(json.dumps(result),flush=True)
