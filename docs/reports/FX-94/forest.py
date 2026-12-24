"""Draws the forest of docs/reports/FX-94.md: trunks near and far over a mossy floor, in code alone. The same every time.

    uv run python docs/reports/FX-94/forest.py OUT.png
"""

import sys

import numpy as np
from PIL import Image

W, H = 1280, 720
rng = np.random.default_rng(94)


def noise(sx, sy):
    """Noise blurred by `sx` across and `sy` down, wrapped at the edges, with a spread of 1."""
    fy, fx = np.fft.fftfreq(H)[:, None], np.fft.fftfreq(W)[None, :]
    keep = np.exp(-2 * np.pi**2 * ((sx * fx) ** 2 + (sy * fy) ** 2))
    n = np.fft.ifft2(np.fft.fft2(rng.standard_normal((H, W))) * keep).real
    return n / n.std()


y, x = np.mgrid[0:H, 0:W].astype(float)
leaves = 0.5 * noise(3, 3) + 0.5 * noise(14, 14)
light = np.clip(0.42 + 0.2 * leaves + 0.25 * np.exp(-(((x - 760) / 330) ** 2) - ((y - 180) / 200) ** 2), 0.05, 1)
picture = light[..., None] * np.array([0.55, 0.78, 0.35])
floor = 470 + 18 * np.sin(x / 170) + 8 * noise(60, 1)[300]
moss = np.clip(0.3 + 0.12 * noise(5, 2.5) + 0.1 * noise(30, 10), 0.03, 1)[..., None] * np.array([0.5, 0.75, 0.22])
ground = np.clip((y - floor) / 14, 0, 1)[..., None]
picture = picture * (1 - ground) + moss * ground
bark = 0.6 * noise(1.6, 16) + 0.4 * noise(4, 5)
# The far trunks first: where each stands at its foot, its foot's row, its half width there, its lean and its light.
trunks = [(90, 500, 9, 0.02, 0.34), (420, 505, 8, -0.03, 0.36), (560, 495, 7, 0.01, 0.4), (700, 500, 10, 0.02, 0.36),
          (985, 505, 9, -0.02, 0.36), (1230, 500, 8, 0.03, 0.36), (250, 640, 38, 0.03, 0.2), (830, 600, 25, -0.05, 0.24),
          (1110, 690, 44, -0.02, 0.18)]
for foot, base, half, lean, tone in trunks:
    up = (base - y) / H
    middle = foot + lean * H * up + 5 * np.sin(up * 4 + foot)
    wide = half * (1 - 0.35 * np.clip(up, 0, 1)) * (1 + 0.5 * np.exp(-np.clip(up, 0, 1) * 22))
    u = (x - middle) / wide
    skin = bark[y.astype(int), np.mod(foot * 3 + u * wide * (1 + 0.4 * u * u), W).astype(int) % W]
    lit = tone * (0.45 + 0.75 * np.sqrt(np.clip(1 - (0.8 * u + 0.35) ** 2, 0, 1))) * np.exp(0.33 * skin)
    inside = (np.clip((1 - np.abs(u)) * wide, 0, 1) * np.clip(base - y + 6 * (1 - u * u), 0, 1))[..., None]
    picture = picture * (1 - inside) + lit[..., None] * np.array([1.0, 0.82, 0.66]) * inside
Image.fromarray(np.clip(picture * 255, 0, 255).astype(np.uint8)).save(sys.argv[1])
