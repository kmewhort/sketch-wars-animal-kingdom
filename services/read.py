"""Line-delimited recognition worker. Stdout carries only replies to the host."""
import os
import json
import sys
from pathlib import Path
import numpy as np
import torch
from sketchnet.model import SketchNet, featurize
from sketchnet.tokenize_core import drawing_to_tokens

torch.set_num_threads(2)
playable = set(json.loads(os.getenv('SW_LABELS', '[]')))
device = os.environ.get('SKETCH_DEVICE','cpu')
root = Path(os.environ.get('SKETCH_MODEL', 'models'))
ck = torch.load(root / 'sketchnet.pt', map_location='cpu', weights_only=True)
net = SketchNet(**ck.get('config', {})).to(device).eval()
net.load_state_dict(ck['model'])
v = np.load(root / 'vocab.npz', allow_pickle=True)
labels = v['labels'].tolist()
anchors = torch.from_numpy(v['emb']).float().to(device)
beta = float(ck.get('infer', {}).get('beta', 0))
penalty = torch.tensor(v['seen'], dtype=torch.float32) * float(v.get('gamma', 0)) if 'seen' in v.files else 0
if torch.is_tensor(penalty):
    penalty = penalty.to(device)


@torch.inference_mode()
def classify(strokes):
    x = torch.from_numpy(drawing_to_tokens(strokes).astype(np.float32))[None].to(device)
    valid = torch.ones(x.shape[:2], dtype=torch.bool, device=device)
    features, _ = featurize(x, valid)
    scores = net.score(features, valid, anchors, beta)[0]
    scores -= net.logit_scale.exp().clamp(max=100) * penalty
    vals, ids = scores.softmax(-1).topk(24)
    return [(str(labels[i]), round(float(p), 5)) for i, p in zip(ids, vals)]


if __name__ == '__main__':
    siglip = None
    if device == 'cuda' and os.getenv('SIGLIP_ROOT'):
        sys.path.insert(0, os.environ['SIGLIP_ROOT'])
        import sketchnet
        sketchnet.__path__.append(os.path.join(os.environ['SIGLIP_ROOT'],'sketchnet'))
        from contextlib import redirect_stdout
        from engine.recognizers import SiglipRecognizer, DEFAULT_SIGLIP_MODEL
        with redirect_stdout(sys.stderr):
            class GameReader(SiglipRecognizer):
                def _vocab(self):
                    return list(dict.fromkeys(super()._vocab() + ['mongoose', 'eagle']))
            reader = GameReader(DEFAULT_SIGLIP_MODEL, root / 'vocab.npz')
            if reader._ensure_loaded():
                siglip = reader
    print('ready:SketchNet' + (' + SigLIP' if siglip else ''), flush=True)
    for line in sys.stdin:
        try:
            paths = [np.array([[p['x'], p['y'], p['t']] for p in s]) for s in json.loads(line)]
            result = classify(paths)
            # Keep a supported top prediction at the same threshold as the drawing pad.
            # The broader canvas cascade was discarding many valid animals.
            word, score = result[0]
            if siglip and score < .9 and not (word in playable and score >= .22):
                groups = [dict(points=[dict(x=x,y=y,tMs=t) for x,y,t in line]) for line in paths]
                with redirect_stdout(sys.stderr):
                    alt = siglip.infer_candidates(groups,24)
                if alt:
                    result = [(x['label'],x['prob']) for x in alt]
                elif result[0][1] < .7:
                    result = []
        except Exception as error:
            print(error, file=sys.stderr)
            result = []
        print(json.dumps(result), flush=True)
