"""How far each patch of an altered frame has moved from the same frame of the unaltered footage.

usage: warp_pair.py FRAMES.gray W H LAG FIRST LAST STEP OUT.npz

FRAMES.gray holds 8-bit grey frames, W by H, one after another: the unaltered footage first, then the altered
footage that replays it. `ffmpeg ... -vf "scale=640:360:flags=area,format=gray" -f rawvideo` writes such a
file. Frame i is matched with frame i + LAG, for i from FIRST to LAST in steps of STEP. LAG is found by trying:
the right one gives the smallest difference between the two frames before the alteration begins.

For each block of 32 pixels, every 16 pixels, the altered frame's block is looked for in the unaltered frame
within 32 pixels each way, by normalised correlation, to a part of a pixel. In OUT.npz, (dx, dy) is how far
the picture at that block has moved, in pixels, and `peak` is how well it matched (1 is exactly).
"""
import sys
import numpy as np

path, W, H, lag, first, last, step, out = sys.argv[1], *map(int, sys.argv[2:8]), sys.argv[8]
frames = np.memmap(path, np.uint8, "r").reshape(-1, H, W)
B, STEP, R, F = 32, 16, 32, 128
N = B + 2 * R
ys = np.arange(R, H - R - B + 1, STEP); xs = np.arange(R, W - R - B + 1, STEP)
gy, gx = [a.ravel() for a in np.meshgrid(ys, xs, indexing="ij")]

def box_sums(a):
    c = np.cumsum(np.cumsum(np.pad(a, ((0, 0), (1, 0), (1, 0))), axis=1, dtype=np.float64), axis=2)
    return c[:, B:, B:] - c[:, :-B, B:] - c[:, B:, :-B] + c[:, :-B, :-B]

rows = []
for i in range(first, last, step):
    ref = frames[i].astype(np.float32) / 255; alt = frames[i + lag].astype(np.float32) / 255
    win = np.stack([ref[y - R:y + B + R, x - R:x + B + R] for y, x in zip(gy, gx)])
    s1, s2 = box_sums(win), box_sums(win * win)
    wvar = np.maximum(s2 - s1 * s1 / (B * B), 1e-8)
    blk = np.stack([alt[y:y + B, x:x + B] for y, x in zip(gy, gx)])
    blk = blk - blk.mean(axis=(1, 2), keepdims=True)
    energy = np.maximum((blk * blk).sum(axis=(1, 2)), 1e-8)
    corr = np.fft.irfft2(np.fft.rfft2(win, (F, F)) * np.conj(np.fft.rfft2(blk, (F, F))), (F, F))[:, :2 * R + 1, :2 * R + 1]
    ncc = corr / np.sqrt(wvar * energy[:, None, None])
    flat = ncc.reshape(len(ncc), -1); k = flat.argmax(axis=1)
    py, px = np.divmod(k, 2 * R + 1); idx = np.arange(len(k)); peak = flat[idx, k]
    def refine(p, axis):
        lo, hi = np.clip(p - 1, 0, 2 * R), np.clip(p + 1, 0, 2 * R)
        a = ncc[idx, lo, px] if axis == 0 else ncc[idx, py, lo]
        c = ncc[idx, hi, px] if axis == 0 else ncc[idx, py, hi]
        d = a - 2 * peak + c
        with np.errstate(all="ignore"):
            off = np.where(np.abs(d) > 1e-9, 0.5 * (a - c) / d, 0.0)
        return p + np.clip(np.nan_to_num(off), -0.5, 0.5)
    zero = ncc[:, R, R]
    rows.append((-(refine(px, 1) - R), -(refine(py, 0) - R), peak, zero, blk.std(axis=(1, 2)),
                 np.full(len(k), np.abs(alt - ref).mean())))
a = np.array(rows, np.float32)
np.savez(out, dx=a[:, 0], dy=a[:, 1], peak=a[:, 2], zero=a[:, 3], texture=a[:, 4], diff=a[:, 5, 0],
         index=np.arange(first, last, step), gy=gy, gx=gx, ny=len(ys), nx=len(xs), H=H, W=W)
print("pairs", len(a), "blocks", len(gy), "grid", len(ys), len(xs))
