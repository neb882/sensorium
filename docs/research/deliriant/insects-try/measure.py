# Softness and grain of the two scenes at 1280 by 720, at the places the trial draws on.
import sys, numpy as np
from PIL import Image
S = sys.argv[1]; OUT = sys.argv[2]

def blur(q, s):
    k = np.exp(-np.arange(-9, 10)**2/(2*s*s)); k /= k.sum(); p = np.pad(q, 9, mode='edge')
    p = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 0, p); return np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 1, p)
lin = lambda x: np.where(x <= .04045, x/12.92, ((x+.055)/1.055)**2.4)
for n in ('room', 'hillside'):
    im = Image.open(f'{S}/web/scenes/{n}.jpg').convert('RGB').resize((1280, 720), Image.BICUBIC)
    im.save(f'{OUT}/{n}.png')
    a = np.asarray(im).astype(float)/255; y = a @ [.2126, .7152, .0722]; l = lin(a) @ [.2126, .7152, .0722]
    print(n, 'linear light percentiles 0.5 1 5 50 90 95 99', np.round(np.percentile(l, [.5, 1, 5, 50, 90, 95, 99]), 4))
    places = {'room': dict(wall_l=(380, 180), wall_r=(925, 330), seat=(235, 478), floor=(60, 640), floor2=(330, 690)), 'hillside': dict(log=(1040, 490), ground=(700, 640), rock=(1180, 330))}[n]
    for k, (x, yy) in places.items():
        p = a[yy-24:yy+24, x-24:x+24]; q = y[yy-24:yy+24, x-24:x+24]
        hp = q - blur(q, 3)
        ac = [(hp[:, d:]*hp[:, :hp.shape[1]-d]).mean()/(hp*hp).mean() for d in range(1, 5)]
        cr = p[..., 0]-p[..., 1]; crh = cr-blur(cr, 3)
        print(' ', k, 'srgb mean', np.round(p.mean((0, 1))*255).astype(int), 'lin', round(float(l[yy-24:yy+24, x-24:x+24].mean()), 3), 'grain sd (of 255)', round(hp.std()*255, 2), 'chroma', round(crh.std()*255, 2), 'autocorr 1..4 px', np.round(ac, 2))
