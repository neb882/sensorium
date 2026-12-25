# A dark room with a string of coloured lights over a striped cloth, made by this script alone (no photograph).
import numpy as np, sys
from PIL import Image, ImageFilter
W,H=1920,1080
rng=np.random.default_rng(104)
y,x=np.mgrid[0:H,0:W].astype(np.float64); u=x/H; v=y/H
def srgb(l): l=np.clip(l,0,1); return np.where(l<=0.0031308,12.92*l,1.055*np.power(np.maximum(l,1e-9),1/2.4)-0.055)
# the cloth: folds and stripes
fold=0.5+0.5*np.sin(9*u+2.2*np.sin(2.1*v+0.7)+0.9*np.sin(5*v))
stripe=0.5+0.5*np.sign(np.sin(2*np.pi*(v*9+0.35*np.sin(4*u)+0.12*fold)))
stripe=np.asarray(Image.fromarray((stripe*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)),float)/255
weave=0.92+0.08*np.sin(2*np.pi*x/5)*np.sin(2*np.pi*y/5)
cloth=(0.35+0.65*fold)*weave
base=np.stack([cloth*(0.55*stripe+0.20*(1-stripe)),cloth*(0.42*stripe+0.17*(1-stripe)),cloth*(0.34*stripe+0.26*(1-stripe))],-1)
light=np.zeros((H,W,3))+0.012
pts=[]
N=15
for k in range(N):
    s=k/(N-1)
    px=0.12+s*1.56; py=0.42+0.20*np.sin(2*np.pi*(1.15*s+0.08))+0.10*np.sin(2*np.pi*3.1*s+1)
    pts.append((px,py+0.045))
cols=[(1,.16,.10),(1,.62,.12),(.14,.9,.25),(.12,.35,1),(1,.18,.55),(1,.85,.45)]
wire=np.zeros((H,W))
xs=np.linspace(0,1,4000)
wx=0.02+xs*1.76
wy=0.42+0.20*np.sin(2*np.pi*(1.15*((wx-0.12)/1.56)+0.08))+0.10*np.sin(2*np.pi*3.1*((wx-0.12)/1.56)+1)
wi=Image.new('L',(W,H),0)
from PIL import ImageDraw
ImageDraw.Draw(wi).line([(a*H,b*H) for a,b in zip(wx,wy)],fill=255,width=4)
wire=np.asarray(wi.filter(ImageFilter.GaussianBlur(0.8)),float)/255
img=np.zeros((H,W,3))
bulbs=np.zeros((H,W,3))
for k,(px,py) in enumerate(pts):
    c=np.array(cols[k%6]); d=np.hypot(u-px,v-py); r=0.021+0.004*((k*7)%5)/4
    light+=(0.0032/(d*d+0.004))[...,None]*c*0.35
    e=np.clip((r-d)/(1.5/H)+0.5,0,1)
    core=np.exp(-(d/(0.55*r))**2)
    bulbs+=e[...,None]*(c*(0.55+0.45*core[...,None])+0.55*core[...,None]*(1-c))
    halo=0.10*np.exp(-d/0.030)[...,None]*c
    img+=halo
img+=base*light
img=img*(1-0.8*wire[...,None])+wire[...,None]*0.012*0
cover=np.clip(bulbs.max(-1)*3,0,1)[...,None]
img=img*(1-cover)+bulbs
Image.fromarray((srgb(img)*255+0.5).astype(np.uint8)).save(sys.argv[1])
