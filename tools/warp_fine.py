"""One pair of full-size frames: a fine field of how far each small patch has moved.

usage: warp_fine.py UNALTERED.gray ALTERED.gray OUT.npz

Each file is one 8-bit grey frame, 1920 by 1080. Blocks of 24 pixels, every 12 pixels, are looked for within 20
pixels each way, to the whole pixel. OUT.npz holds `field`: for each block dx, dy and how well it matched.
"""
import sys
import numpy as np
W, H = 1920, 1080
ref = np.fromfile(sys.argv[1], np.uint8).reshape(H, W).astype(np.float32) / 255
alt = np.fromfile(sys.argv[2], np.uint8).reshape(H, W).astype(np.float32) / 255
B, STEP, R, F = 24, 12, 20, 64
ys = np.arange(R, H - R - B + 1, STEP); xs = np.arange(R, W - R - B + 1, STEP)
out = np.zeros((len(ys), len(xs), 3), np.float32)
def box(a):
    c = np.cumsum(np.cumsum(np.pad(a, ((0, 0), (1, 0), (1, 0))), axis=1, dtype=np.float64), axis=2)
    return c[:, B:, B:] - c[:, :-B, B:] - c[:, B:, :-B] + c[:, :-B, :-B]
for r, y in enumerate(ys):
    win = np.stack([ref[y - R:y + B + R, x - R:x + B + R] for x in xs])
    blk = np.stack([alt[y:y + B, x:x + B] for x in xs]); blk = blk - blk.mean(axis=(1, 2), keepdims=True)
    s1, s2 = box(win), box(win * win); wvar = np.maximum(s2 - s1 * s1 / (B * B), 1e-8)
    energy = np.maximum((blk * blk).sum(axis=(1, 2)), 1e-8)
    corr = np.fft.irfft2(np.fft.rfft2(win, (F, F)) * np.conj(np.fft.rfft2(blk, (F, F))), (F, F))[:, :2 * R + 1, :2 * R + 1]
    ncc = corr / np.sqrt(wvar * energy[:, None, None])
    flat = ncc.reshape(len(xs), -1); k = flat.argmax(axis=1); py, px = np.divmod(k, 2 * R + 1)
    out[r, :, 0] = -(px - R); out[r, :, 1] = -(py - R); out[r, :, 2] = flat[np.arange(len(k)), k]
np.savez(sys.argv[3], field=out, ys=ys, xs=xs)
print("grid", out.shape, "median peak", float(np.median(out[..., 2])))
