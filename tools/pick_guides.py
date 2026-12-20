"""Build a review sheet from the QuickDraw training split, never the test IDs."""
from train_animals import *
from PIL import Image,ImageDraw
root=ROOT/'data/qd_prep'
classes=json.loads((root/'classes.json').read_text())
labels,offsets,test,tok=[np.load(root/(k+'.npy'),mmap_mode='r') for k in ['labels','offsets','is_test','tokens']]
net=backbone().cuda()
torch.set_num_threads(3)
head=nn.Sequential(nn.Linear(384,384),nn.GELU(),nn.Identity(),nn.Linear(384,len(names)+1)).cuda().eval()
head.load_state_dict(torch.load(os.getenv('ANIMAL_HEAD','models/animals.pt'),weights_only=True)['head'])
sheet=Image.new('RGB',(1060,100*25),'white')
draw=ImageDraw.Draw(sheet)
options={}
for i,name in enumerate(names[24:-1]):
    ids=np.flatnonzero((labels==classes.index(name))&~test)[:600]
    batch=[(tok[offsets[j]:offsets[j+1]],int(j)) for j in ids]
    x,indices=encode(net,batch)
    scores=head(x).softmax(1)[:,i+24].detach().cpu().numpy()
    good=[]
    for n,(data,j) in enumerate(batch):
        span=np.ptp(data[:,:2],axis=0)
        if scores[n]>.89 and min(span)>119 and 80<len(data)<243 and data[:,3].sum()<24:
            good.append(n)
    if len(good)<10:good=list(np.argsort(-scores)[:10])
    options[name]=[]
    draw.text((1,i*100+40),name,fill='black')
    for k,n in enumerate(good[::max(1,len(good)//10)][:10]):
        data,j=batch[n]
        lines=[]
        for x,y,dt,st in data.tolist():
            if st:lines.append([])
            lines[-1].append([x,y,dt])
        for line in lines:
            draw.line([(64+k*100+x*.35,i*100+3+y*.35) for x,y,_ in line],fill='black',width=2)
        options[name].append([j,lines])
sheet.save(OUT/'guides.png')
json.dump(options,open(OUT/'choices.json','w'))
