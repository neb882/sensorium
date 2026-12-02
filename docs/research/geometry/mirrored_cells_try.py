"""A first try kept for the record: not part of the package, not tested. Mirrored cells with scattered centres,
a share of cells switched on, a texture gate and a place weight. FX-14 was written from it."""
import sys
import numpy as np
from PIL import Image
from sensorium.colour import srgb_to_linear, linear_to_srgb
from sensorium import warp, lattice

S = np.sqrt(3) / 2

def smooth(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)

def box(a, r):
    """Mean over a square of side 2r+1, the edge repeated."""
    for axis in (0, 1):
        p = np.pad(a, [(r + 1, r) if k == axis else (0, 0) for k in range(a.ndim)], mode="edge")
        c = np.cumsum(p, axis=axis)
        n = a.shape[axis]
        hi = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis)
        lo = np.take(c, np.arange(0, n), axis=axis)
        a = (hi - lo) / (2 * r + 1)
    return a

def cells(u, v, seed, scatter):
    """For each (u, v): the nearest scattered centre's place and whole-number name, and the distances to the
    nearest and second nearest."""
    row = np.round(v / S)
    d1 = np.full(u.shape, np.inf); d2 = np.full(u.shape, np.inf)
    bx = np.zeros(u.shape); by = np.zeros(u.shape); bi = np.zeros(u.shape, np.int64); bj = np.zeros(u.shape, np.int64)
    for dr in (-1, 0, 1):
        j = (row + dr).astype(np.int64)
        off = 0.5 * (j % 2)
        col = np.round(u - off)
        for dc in (-1, 0, 1):
            i = (col + dc).astype(np.int64)
            x = i + off + scatter * lattice.height(i & 0xFFFFFFFF, j & 0xFFFFFFFF, 0, seed, 1)
            y = j * S + scatter * lattice.height(i & 0xFFFFFFFF, j & 0xFFFFFFFF, 0, seed, 2)
            d = np.hypot(u - x, v - y)
            closer = d < d1
            d2 = np.where(closer, d1, np.minimum(d2, d))
            bx, by, bi, bj = np.where(closer, x, bx), np.where(closer, y, by), np.where(closer, i, bi), np.where(closer, j, bj)
            d1 = np.where(closer, d, d1)
    return bx, by, bi, bj, d1, d2

def run(src, out, cell=0.15, folds=6, solidity=0.9, share=0.5, scatter=0.5, texture=1.0, place=0.0, seed=0, h_out=540):
    im = Image.open(src).convert("RGB")
    im = im.resize((round(im.width * h_out / im.height), h_out), Image.LANCZOS)
    rgb = srgb_to_linear(np.asarray(im, np.float64) / 255)
    h, w = rgb.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float64)
    size = h * cell
    u, v = (x - (w - 1) / 2) / size, (y - (h - 1) / 2) / size
    cx, cy, ci, cj, d1, d2 = cells(u, v, seed, scatter)
    on = (lattice.height(ci & 0xFFFFFFFF, cj & 0xFFFFFFFF, 0, seed, 3) + 0.5) < share
    turn = (lattice.height(ci & 0xFFFFFFFF, cj & 0xFFFFFFFF, 0, seed, 4) + 0.5) * 2 * np.pi
    du, dv = u - cx, v - cy
    r = np.hypot(du, dv)
    a = 2 * np.pi / folds
    m = np.mod(np.arctan2(dv, du) - turn, a)
    thf = np.minimum(m, a - m) + turn
    sx = (cx + r * np.cos(thf)) * size + (w - 1) / 2
    sy = (cy + r * np.sin(thf)) * size + (h - 1) / 2
    folded = warp.sample(rgb, sx, sy, edge="mirror")
    weight = smooth((d2 - d1), 0.0, 0.35) * on          # 0 on the line between two cells
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722])
    lg = np.log(lum + 0.02)
    rf = max(1, round(h * 0.004)); rc = max(1, round(h * 0.03))
    tex = box(np.abs(lg - box(lg, rf)), rc)
    gate = 1 - texture * (1 - smooth(tex, 0.03, 0.10))
    mx = np.minimum(1 - np.abs(2 * x / (w - 1) - 1), 1 - np.abs(2 * y / (h - 1) - 1))
    edge = 1 - place * (mx * mx * (3 - 2 * mx))            # place 1: nothing at the centre
    mix = (solidity * weight * gate * edge)[:, :, None]
    res = rgb * (1 - mix) + folded * mix
    res = np.rint(np.clip(linear_to_srgb(np.clip(res, 0, 1)), 0, 1) * 255).astype(np.uint8)
    Image.fromarray(res).save(out)

if __name__ == "__main__":
    G = sys.argv[1]
    run("docs/images/source.png", f"{G}/f2-a.png", 0.15, 6, 0.9, share=0.5)
    run("docs/images/source.png", f"{G}/f2-b.png", 0.25, 8, 0.9, share=0.35, place=1.0)
    run(f"{G}/scene.png", f"{G}/f2-c.png", 0.12, 6, 0.9, share=0.7)
    run(f"{G}/scene.png", f"{G}/f2-d.png", 0.12, 6, 0.9, share=0.7, texture=0.0)
