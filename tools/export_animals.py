"""Export SketchNet's causal encoder + animal head with fixed WebGPU shapes."""
import os, torch, numpy as np
from torch import nn
from train_animals import OUT,backbone,names
from sketchnet.model import featurize
import onnxruntime as ort

class BrowserNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.net=backbone()
        self.head=nn.Sequential(nn.Linear(384,384),nn.GELU(),nn.Identity(),nn.Linear(384,len(names)+1))
        self.head.load_state_dict(torch.load(os.getenv('ANIMAL_HEAD','models/animals.pt'),map_location='cpu',weights_only=True)['head'])
        self.register_buffer('causal',torch.triu(torch.full((250,250),-1e4),1))
    def forward(self,features,last):
        # Future zero padding cannot affect the selected token under causal attention.
        x=self.net.inp(features)+self.net.pos.weight[:250]
        for layer in self.net.trunk.layers:
            a=layer.self_attn
            qkv=nn.functional.linear(layer.norm1(x),a.in_proj_weight,a.in_proj_bias)
            q,k,v=qkv.reshape(250,3,6,64).permute(1,2,0,3).unbind(0)
            weights=((q@k.transpose(1,2))*.125+self.causal).softmax(-1)
            x=x+a.out_proj((weights@v).transpose(0,1).reshape(250,384))
            x=x+layer.linear2(nn.functional.gelu(layer.linear1(layer.norm2(x))))
        return self.head(self.net.norm(last@x)).softmax(-1)
if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    torch.set_num_threads(3)
    m=BrowserNet().eval()
    tok=torch.randint(0,255,(1,250,4)).float()
    valid=torch.arange(250)[None]<137
    feat=featurize(tok,valid)[0][0]
    last=torch.zeros(1,250)
    last[0,136]=1
    with torch.no_grad():
        reference=m.head(m.net.encode(feat[None],valid)[:,136]).softmax(-1)
        torch.testing.assert_close(m(feat,last),reference,atol=1e-4,rtol=1e-4)
    path=OUT/'animals.onnx'
    torch.onnx.export(m,(feat,last),str(path),input_names=['features','last'],output_names=['scores'],opset_version=17,dynamo=False)
    session=ort.InferenceSession(str(path),providers=['CPUExecutionProvider'])
    pred=session.run(None,dict(features=feat.numpy(),last=last.numpy()))[0]
    np.testing.assert_allclose(pred,reference.numpy(),atol=1e-4,rtol=1e-4)
    print('ONNX max error',np.abs(pred-reference.numpy()).max(),path.stat().st_size)
