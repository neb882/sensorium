"""Form constants drawn through the map from the eye's field to the visual cortex. A first try kept for the record: not part of the package, not tested.

A point of the picture at distance r from the centre and angle th lies in the cortex at about
(X, Y) = (log(r + r0), th). A regular pattern there (stripes, or a lattice of two or three sets of stripes)
looks, back in the picture, like a tunnel of rings, a fan, a spiral or a cobweb whose cells grow outward."""
import sys
import numpy as np
from PIL import Image
from sensorium.colour import srgb_to_linear, linear_to_srgb

def hue_to_rgb(h):
    hh = (h % 1.0) * 6
    return np.stack([np.clip(np.abs(((hh + s) % 6) - 3) - 1, 0, 1) for s in (0, 4, 2)], -1)

def field(h, w, rings, arms, kind, t=0.0, r0=0.03, speed=0.4, twist=0.0):
    y, x = np.mgrid[0:h, 0:w].astype(np.float64)
    u, v = (x - (w - 1) / 2) / h, (y - (h - 1) / 2) / h
    r = np.hypot(u, v); th = np.arctan2(v, u)
    X = np.log(r + r0)                         # e-folds outward
    # whole numbers of repeats round the centre keep the pattern closed
    a = 2 * np.pi * rings * X / np.log((0.9 + r0) / r0) - 2 * np.pi * speed * t   # `rings` rings from centre to edge
    b = arms * th
    if kind == "tunnel":
        p = np.cos(a)
        phase = a
    elif kind == "spiral":
        p = np.cos(a + b)
        phase = a + b
    elif kind == "fan":
        p = np.cos(b + twist * X)
        phase = b
    elif kind == "cobweb":                      # two sets of stripes: rings and spokes
        p = 0.5 * (np.cos(a) + np.cos(b))
        phase = a + b
    elif kind == "honeycomb":                   # three sets at 60 degrees in the cortex
        k = 2 * np.pi * rings / np.log((0.9 + r0) / r0)
        q = arms / k                            # the spoke direction scaled to the same spatial rate
        Xs, Ys = k * X - 2 * np.pi * speed * t, arms * th
        p = (np.cos(Xs) + np.cos(-0.5 * Xs + Ys) + np.cos(-0.5 * Xs - Ys)) / 3
        phase = Xs
    return p, phase, r

def run(src, out, kind, rings=8, arms=8, solidity=0.5, light=0.08, dark_gate=0.0, h_out=540, t=0.0, sharp=3.0):
    if src == "black":
        rgb = np.zeros((h_out, round(h_out * 16 / 9), 3)) + 0.004
    else:
        im = Image.open(src).convert("RGB"); im = im.resize((round(im.width * h_out / im.height), h_out), Image.LANCZOS)
        rgb = srgb_to_linear(np.asarray(im, np.float64) / 255)
    h, w = rgb.shape[:2]
    p, phase, r = field(h, w, rings, arms, kind, t)
    p2, _, _ = field(h, w, rings * 2, arms * 2, kind, t)   # the same pattern at twice the fineness
    line = np.clip(0.5 + 0.5 * p, 0, 1) ** sharp * (0.6 + 0.4 * np.clip(0.5 + 0.5 * p2, 0, 1) ** sharp)
    y, x = np.mgrid[0:h, 0:w].astype(np.float64)
    th = np.arctan2((y - (h - 1) / 2), (x - (w - 1) / 2))
    colour = hue_to_rgb(np.log(r + 0.03) * 0.9 + 0.08 * np.cos(arms * th) + 0.15 * p)  # closes round the centre
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722])
    gate = 1 - dark_gate * np.clip(lum / 0.3, 0, 1)        # stronger where the picture is dark
    fade = np.clip(r / 0.08, 0, 1)                         # nothing at the very centre, where cells are smaller than a pixel
    amount = (solidity * gate * fade * line)[:, :, None]
    # the pattern is light added in its colour, held to a small step of luminance so that it glows rather than flashes
    cl = colour @ np.array([0.2126, 0.7152, 0.0722])
    glow = colour / np.maximum(cl, 0.05)[..., None] * light
    res = rgb * (1 - 0.5 * amount) + glow * amount * 2
    res = np.rint(np.clip(linear_to_srgb(np.clip(res, 0, 1)), 0, 1) * 255).astype(np.uint8)
    Image.fromarray(res).save(out)

if __name__ == "__main__":
    G = sys.argv[1]; P = "docs/images/source.png"
    run("black", f"{G}/c-tunnel.png", "tunnel", rings=9)
    run("black", f"{G}/c-spiral.png", "spiral", rings=7, arms=5)
    run("black", f"{G}/c-cobweb.png", "cobweb", rings=9, arms=12)
    run("black", f"{G}/c-honey.png", "honeycomb", rings=10, arms=12)
    run(P, f"{G}/c-photo-honey.png", "honeycomb", rings=16, arms=18, solidity=0.45, dark_gate=0.8, light=0.05)
    run(P, f"{G}/c-photo-spiral.png", "cobweb", rings=14, arms=16, solidity=0.4, dark_gate=0.8, light=0.05)
