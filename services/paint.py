"""Render a single rest-pose texture for each deployment. The browser supplies the mask."""
import sys, io, json, base64, os, time
from contextlib import redirect_stdout
from PIL import Image, ImageDraw, ImageOps
import torch
from diffusers import ControlNetModel, LCMScheduler, StableDiffusionControlNetImg2ImgPipeline

torch.set_num_threads(2)
fp = dict(variant='fp16',torch_dtype=torch.float16)
with redirect_stdout(sys.stderr):
    cn = ControlNetModel.from_pretrained('lllyasviel/control_v11p_sd15_scribble', **fp)
    pipe = StableDiffusionControlNetImg2ImgPipeline.from_pretrained(
        'Lykon/dreamshaper-7',controlnet=cn,**fp)
    pipe.load_lora_weights('latent-consistency/lcm-lora-sdv1-5',weight_name='pytorch_lora_weights.safetensors',adapter_name='lcm')
    pipe.fuse_lora()
    pipe.unload_lora_weights()
    pipe.scheduler = LCMScheduler.from_config(pipe.scheduler.config)
    pipe.to('cuda')
    pipe.set_progress_bar_config(disable=True)

@torch.inference_mode()
def render(job, size=384):
    ink = Image.new('RGB',(size,size))
    d = ImageDraw.Draw(ink)
    for path in job['ink']:
        coords = [(round(p['x']*size/256),round(p['y']*size/256)) for p in path]
        d.line(coords+coords[-1:],fill='white',width=max(2,size//100),joint='curve')
    image = ImageOps.invert(ink)
    prompt = 'one adorable '+job['name']+', vibrant illustrated storybook animal, rich watercolor pigment, soft detailed texture, full body, plain white page'
    return pipe(prompt=prompt,image=image,control_image=ink,
        negative_prompt='scenery, letters, duplicate, extra limbs, border',
        generator=torch.Generator('cuda').manual_seed(81),controlnet_conditioning_scale=1.1,
        num_inference_steps=5,strength=.9,guidance_scale=1.4).images[0]

if __name__=='__main__':
    print('ready:ControlNet',flush=True)
    for line in sys.stdin:
        try:
            with redirect_stdout(sys.stderr):
                img = render(json.loads(line))
            if not img.getbbox():
                print('null',flush=True)
                continue
            data=io.BytesIO()
            img.save(data,format='WEBP',quality=90)
            print(json.dumps(base64.b64encode(data.getvalue()).decode()),flush=True)
        except Exception as e:
            print(e,file=sys.stderr)
            print('null',flush=True)
