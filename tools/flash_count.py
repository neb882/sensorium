"""Count flashes in block luminance. A swing is a rise or fall of at least 0.1 in relative luminance whose darker end
is under 0.8; two opposite swings make one flash. Reported: for each second, the share of blocks with more than
3 flashes, and the worst seconds. This follows the general-flash limit of WCAG 2.x, 2.3.1, with a block grid
standing in for its area rule. Usage: flash_count.py BLOCKS.npy FPS"""
import sys
import numpy as np
lum = np.load(sys.argv[1]); fps = float(sys.argv[2])
n, h, w = lum.shape
def swings(sig, th=0.1):
    out = np.zeros(len(sig), bool); hi = lo = sig[0]; d = 0
    for i, v in enumerate(sig):
        if d == 0:
            hi, lo = max(hi, v), min(lo, v)
            if v - lo >= th and lo < 0.8: d, p = 1, v; out[i] = True
            elif hi - v >= th and v < 0.8: d, p = -1, v; out[i] = True
        elif d == 1:
            if v > p: p = v
            elif p - v >= th and v < 0.8: d, p = -1, v; out[i] = True
        else:
            if v < p: p = v
            elif v - p >= th and p < 0.8: d, p = 1, v; out[i] = True
    return out
sw = np.stack([[swings(lum[:, y, x]) for x in range(w)] for y in range(h)])  # h, w, n
whole = swings(lum.mean((1, 2)))
win = int(round(fps)); c = np.cumsum(np.concatenate([np.zeros((h, w, 1)), sw], 2), 2)
per = (c[:, :, win:] - c[:, :, :-win])  # swings in each one-second window, per block
flashes = per / 2
share = (flashes > 3).mean((0, 1))  # share of blocks over the limit, per window start
cw = np.cumsum(np.concatenate([[0], whole])); wholeper = (cw[win:] - cw[:-win]) / 2
print("frames", n, "whole-frame swings", int(whole.sum()), "| most whole-frame flashes in one second: %.1f" % wholeper.max())
print("largest share of blocks with more than 3 flashes in one second: %.0f%% at %.1f s" % (100 * share.max(), share.argmax() / fps))
bad = share >= 0.25
print("seconds in which a quarter or more of the blocks flash more than 3 times: %.1f s of %.1f s" % (bad.sum() / fps, n / fps))
if bad.any():
    idx = np.flatnonzero(bad); cuts = np.flatnonzero(np.diff(idx) > win); starts = np.r_[idx[0], idx[cuts + 1]]; ends = np.r_[idx[cuts], idx[-1]]
    print(" stretches:", ", ".join("%.1f-%.1f s" % (a / fps, b / fps + 1) for a, b in zip(starts, ends)))
print("most flashes any one block makes in a second: %.1f" % flashes.max())
