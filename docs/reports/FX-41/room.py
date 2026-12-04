# A synthetic dim room (made in code, no people): back wall, two side walls and ceiling in perspective, plank floor,
# plaster mottling, a soft light falling off from a lamp up left. 640 by 360.
import sys
import numpy as np
from PIL import Image
W, H = 640, 360
rng = np.random.default_rng(3)
y, x = np.mgrid[0:H, 0:W].astype(float)
# back wall rectangle
bx0, bx1, by0, by1 = 150, 490, 60, 250
img = np.zeros((H, W, 3))
def noise(scale, seed):
    r = np.random.default_rng(seed)
    small = r.random((H // scale + 2, W // scale + 2))
    im = Image.fromarray((small * 255).astype(np.uint8)).resize((W + 2 * scale, H + 2 * scale), Image.BICUBIC)
    return np.asarray(im, float)[scale:scale + H, scale:scale + W] / 255
mott = 0.75 * noise(40, 1) + 0.25 * noise(8, 2)
fine = noise(2, 4)
wall = np.array([0.46, 0.42, 0.37])
floorc = np.array([0.30, 0.22, 0.16])
light = np.exp(-(((x - 230) / 330) ** 2 + ((y - 90) / 260) ** 2))
region = np.full((H, W), 0)  # 0 back, 1 left, 2 right, 3 ceiling, 4 floor
t_left = (bx0 - x) / bx0
region[(x < bx0) & (y > by0 * (1 - t_left)) & (y < by1 + (H - by1) * t_left)] = 1
t_right = (x - bx1) / (W - bx1)
region[(x > bx1) & (y > by0 * (1 - t_right)) & (y < by1 + (H - by1) * t_right)] = 2
region[(region == 0) & (y < by0) ] = 3
region[(region == 0) & (y > by1)] = 4
shade = np.choose(region, [1.0, 0.55, 0.45, 0.4, 0.7])
base = wall[None, None, :] * (0.8 + 0.25 * mott[..., None]) * (0.96 + 0.08 * fine[..., None])
fl = floorc[None, None, :] * (0.85 + 0.3 * noise(3, 5)[..., None])
# planks: lines converging to the back wall
planks = np.abs(((x - W / 2) / np.maximum(y - by1 + 30, 1) * 8) % 1 - 0.5) < 0.04
fl = fl * np.where(planks[..., None], 0.6, 1.0)
img = np.where((region == 4)[..., None], fl, base)
img = img * (shade * (0.35 + 0.9 * light))[..., None]
img = np.clip(img * 0.55, 0, 1)
Image.fromarray((img * 255).astype(np.uint8)).save(sys.argv[1] if len(sys.argv) > 1 else 'room.png')
print(img.mean())
