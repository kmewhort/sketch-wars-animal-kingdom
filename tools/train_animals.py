"""Fit an animal-specific classifier on frozen SketchNet stroke representations."""
import os,json,sys,subprocess
from pathlib import Path
import numpy as np
import torch
from torch import nn
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'services'))
from sketchnet.model import SketchNet,featurize
from sketchnet.tokenize_core import drawing_to_tokens

ROOT=Path(os.getenv('SKETCH_ROOT','.'))
OUT=Path('reports/animals')
names='frog bee turtle rabbit snake spider elephant lion eagle porcupine mongoose tiger fish rhino giraffe cat bat butterfly snail crab octopus shark whale pig ant bear camel cow crocodile dog dolphin duck flamingo horse kangaroo lobster monkey mosquito mouse owl panda parrot penguin raccoon scorpion sheep squirrel swan zebra deer'.split()
aliases={'sea turtle':'turtle','bird':'eagle','hedgehog':'porcupine','rhinoceros':'rhino'}
def backbone():
    ck=torch.load(Path(os.getenv('SKETCH_MODEL', 'models'))/'sketchnet.pt',map_location='cpu',weights_only=True)
    net=SketchNet(**ck['config'])
    net.load_state_dict(ck['model'])
    return net.eval().requires_grad_(False)

def sample():
    rng=np.random.default_rng(431)
    batches=[[],[],[]]
    for folder in ['qd_prep','pengpt_prep_all']:
        root=ROOT/'data'/folder
        classes=json.loads((root/'classes.json').read_text())
        labels,offsets,test,tok=[np.load(root/(k+'.npy'),mmap_mode='r') for k in ['labels','offsets','is_test','tokens']]
        keep=np.load(root/'keep.npy') if folder.startswith('pengpt') else np.ones(len(labels),bool)
        for i,word in enumerate(classes):
            label=aliases.get(word,word)
            extra=folder.startswith('pengpt')
            if extra and word not in ['deer','porcupine']:continue
            target=names.index(label) if label in names else len(names)
            idx=np.flatnonzero((labels==i)&keep)
            train=rng.permutation(idx[~test[idx]])
            held=rng.permutation(idx[test[idx]])
            n=3000 if target<len(names) else 240
            m=160 if target<len(names) else 20
            # Development drawings come from training IDs. Test IDs never enter fitting.
            dev=min(m,len(train)//8)
            for batch,ids in zip(batches,[train[dev:dev+n],train[:dev],held[:m]]):
                if extra and batch is batches[0]:ids=rng.choice(ids,1200,replace=True)
                for j in ids:
                    batch.append((tok[offsets[j]:offsets[j+1]],target))
    source = """import {examples} from './web/src/ink.ts'
    console.log(JSON.stringify(examples.slice(0,24).map(s=>s.map(l=>l.map(p=>[p.x,p.y,p.t])))))"""
    guides = json.loads(subprocess.check_output(['node','--experimental-strip-types','--input-type=module','-e',source]))
    for i,example in enumerate(guides):
        for k in range(100):
            scale=rng.uniform(.8,1.2,3)
            if k%2:scale[0]*=-1
            if k==0:scale[:]=1
            strokes=[np.asarray(line)*scale for line in example]
            batches[0].append((drawing_to_tokens(strokes),i))
    return batches

@torch.no_grad()
def encode(net,batch):
    batch.sort(key=lambda pair:len(pair[0]))
    xs=[]
    for i in range(0,len(batch),192):
        rows=batch[i:i+192]
        w=len(rows[-1][0])
        padded=np.zeros((len(rows),w,4),np.float32)
        for j,(tok,_) in enumerate(rows):padded[j,:len(tok)]=tok
        last=torch.tensor([len(t)-1 for t,_ in rows],device='cuda')
        valid=torch.arange(w,device='cuda')[None]<=last[:,None]
        feats,_=featurize(torch.from_numpy(padded).cuda(),valid)
        with torch.autocast('cuda',dtype=torch.bfloat16):
            h=net.encode(feats,valid)
        xs.append(h[torch.arange(len(rows)),last].float())
        if i%19200==0:print('encoded',i,len(batch),flush=True)
    return torch.cat(xs),torch.tensor([y for _,y in batch],device='cuda')

def metrics(logits,y,gate=.22):
    p,idx=logits.softmax(-1).max(-1)
    accepted=(idx<len(names))&(p>=gate)
    ok=accepted&(idx==y)
    a=y<len(names)
    return dict(correct=int(ok.sum()),wrong=int((accepted&a&~ok).sum()),animals=int(a.sum()),
                false=int((accepted&~a).sum()),negatives=int((~a).sum()))
def main():
    torch.manual_seed(431)
    torch.set_num_threads(3)
    torch.set_float32_matmul_precision('high')
    OUT.mkdir(parents=True,exist_ok=True)
    net=backbone().cuda()
    if not os.getenv('REUSE_FEATURES') or not (OUT/'features.pt').exists():
        data=[encode(net,b) for b in sample()]
        torch.save(data,OUT/'features.pt')
    (x,y),(v,z),(q,t)=torch.load(OUT/'features.pt',weights_only=True)
    print('split',x.shape,v.shape,q.shape)
    head=nn.Sequential(nn.Linear(x.shape[1],384),nn.GELU(),nn.Dropout(.22),nn.Linear(384,len(names)+1)).cuda()
    opt=torch.optim.AdamW(head.parameters(),lr=.002,weight_decay=.02)
    best=1e9
    for epoch in range(18):
        head.train()
        for ids in torch.randperm(len(y),device='cuda').split(768):
            loss=nn.functional.cross_entropy(head(x[ids]),y[ids])
            opt.zero_grad()
            loss.backward()
            opt.step()
        head.eval()
        with torch.no_grad():
            logits=head(v)
            loss=nn.functional.cross_entropy(logits,z).item()
            print(epoch,round(loss,4),metrics(logits,z),flush=True)
            if loss<best:
                best=loss
                torch.save(dict(names=names,head=head.state_dict()),OUT/'head.pt')
    head.load_state_dict(torch.load(OUT/'head.pt',weights_only=True)['head'])
    with torch.no_grad():
        logits=head(q)
        score=metrics(logits,t)
        print('test',score)
        for i,label in enumerate(names):
            if (t==i).any():print(label,metrics(logits[t==i],t[t==i]))
        torch.save((logits,t),OUT/'eval.pt')
if __name__=='__main__':main()
