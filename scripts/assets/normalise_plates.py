# Normalises the two ATLAS character images to the plate spec in Character_plate_prompts.md.
# Usage: python3 normalise_plates.py [source_dir] [output_dir]
# spec per plate: crown y, chin y, crown x in the source; last clean row; target crown x; fade-out length below it.
from PIL import Image, ImageCms, ImageFilter
import numpy as np, sys
srgb = ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
spec = {'robot':(93,600,486,835,819,70),'analyst':(75,720,772,880,1229,160)}
C=2048; src=sys.argv[1] if len(sys.argv)>1 else '../../renders'; out=sys.argv[2] if len(sys.argv)>2 else '.'
for n,(cy,chin,cx,lim,tx,dk) in spec.items():
    im=np.array(Image.open(f'{src}/{n}_plate_atlas_original.png').convert('RGBA')).astype(float)
    rgb=im[...,:3].copy(); a=np.clip((im[...,3]-24)/(235-24),0,1)
    rgb=rgb[:lim+1]; a=a[:lim+1]
    # extension below the clean limit: the average of the last 24 clean rows, softened sideways and
    # darkening into the room's navy, so the body falls away into shadow instead of streaking
    pad=700; base=rgb[lim-24:lim+1].mean(0)
    base=np.array(Image.fromarray(base[None].clip(0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(6)))[0].astype(float)
    k=np.arange(1,pad+1)[:,None]; d=np.exp(-k/float(dk))
    last=rgb[lim]; ext=np.repeat(base[None],pad,0)
    # first rows: blend from the true last row to the softened colour so there is no seam
    w=np.clip(k/30.,0,1)[...,None]; ext=last[None]*(1-w)+ext*w
    rgb=np.concatenate([rgb,ext]); a=np.concatenate([a,np.repeat(a[-1:],pad,0)*d])
    s=760/(chin-cy); Hs,Ws=a.shape; W,H=int(round(Ws*s)),int(round(Hs*s))
    pm=np.dstack([rgb*a[...,None], a*255]).clip(0,255).astype('uint8')
    big=np.array(Image.fromarray(pm,'RGBA').resize((W,H),Image.LANCZOS)).astype(float)
    al=big[...,3:4]; big[...,:3]=np.where(al>0, big[...,:3]*255/np.maximum(al,1),0)
    canvas=np.zeros((C,C,4)); ox=int(round(tx-cx*s)); oy=int(round(164-cy*s))
    x0,y0=max(0,ox),max(0,oy); x1,y1=min(C,ox+W),min(C,oy+H)
    canvas[y0:y1,x0:x1]=big[y0-oy:y1-oy, x0-ox:x1-ox]
    y=np.arange(C)/C; t=np.clip((y-0.62)/0.18,0,1); f=1-t*t*(3-2*t)
    canvas[...,3]*=f[:,None]; canvas[...,3][canvas[...,3]<3]=0; canvas[canvas[...,3]==0,:3]=0
    Image.fromarray(canvas.clip(0,255).astype('uint8'),'RGBA').save(f'{out}/{n}_plate.png', icc_profile=srgb, optimize=True)
