"""The flash sweep of docs/work-orders/FX-12-nystagmus.md, "Measure". Run from the repository root:

    uv run python docs/reports/FX-12/flash_sweep.py --help

It makes frames of flat black and white stripes, moves them with the effect itself (`sensorium.effects.nystagmus`),
takes the mean linear luminance of each block of a 32 by 18 grid, marks each block's swings over the whole clip as
`tools/flash_count.py` does (a swing is a rise or fall of 0.1 whose darker end is under 0.8), and reports the most
flashes (two opposite swings) any block makes in any run of round(fps) frames. The block edges are the frame's
height and width divided into 18 and 32 parts and rounded to whole pixels. The seed of the effect's own stream is 5.
Blocks whose luminance series are identical are marked once.
"""

from __future__ import annotations

import argparse
import sys
from fractions import Fraction
from multiprocessing import Pool
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))

from sensorium.colour import LUMINANCE, srgb_to_linear  # noqa: E402
from sensorium.effects import Context, FrameInfo, get_effect  # noqa: E402


def swings(sig, th=0.1):
    """Copied from tools/flash_count.py."""
    out = np.zeros(len(sig), bool)
    hi = lo = sig[0]
    d = 0
    for i, v in enumerate(sig):
        if d == 0:
            hi, lo = max(hi, v), min(lo, v)
            if v - lo >= th and lo < 0.8:
                d, p = 1, v
                out[i] = True
            elif hi - v >= th and v < 0.8:
                d, p = -1, v
                out[i] = True
        elif d == 1:
            if v > p:
                p = v
            elif p - v >= th and v < 0.8:
                d, p = -1, v
                out[i] = True
        else:
            if v < p:
                p = v
            elif v - p >= th and p < 0.8:
                d, p = 1, v
                out[i] = True
    return out


def edges(n, parts):
    return np.round(np.linspace(0, n, parts + 1)).astype(int)


def block_means(lum, eh, ew):
    """lum: height by width. Returns the 18 by 32 block means."""
    rows = np.add.reduceat(lum, eh[:-1], axis=0) / np.diff(eh)[:, None]
    return np.add.reduceat(rows, ew[:-1], axis=1) / np.diff(ew)[None, :]


def stripes(height, width, size, shift, orient):
    """Black and white stripes `size` pixels wide, moved by `shift`. orient 'rows': they lie across the frame
    (they vary with y); 'cols': they stand upright (they vary with x)."""
    ys, xs = np.mgrid[0:height, 0:width]
    along = ys if orient == "rows" else xs
    return np.repeat((((along + shift) // size) % 2).astype(np.float64)[..., None], 3, -1)


def most_in_a_second(series, fps):
    """The most flashes any block of `series` (frames by 18 by 32) makes in a run of round(fps) frames."""
    seen, worst = set(), 0.0
    win = int(round(fps))
    for b in range(18 * 32):
        sig = series[:, b // 32, b % 32]
        key = sig.tobytes()
        if key in seen:
            continue
        seen.add(key)
        cs = np.concatenate([[0], np.cumsum(swings(sig))])
        worst = max(worst, ((cs[win:] - cs[:-win]) / 2).max())
    return worst


def one(task):
    height, width, direction, orient, size, shift, speed, rate, exposure, unevenness, fps, seconds = task
    effect = get_effect("nystagmus")(Context(width, height, float(fps), np.random.default_rng(5)))
    values = {"speed": speed, "rate": rate, "direction": direction, "exposure": exposure, "unevenness": unevenness}
    picture = stripes(height, width, size, shift, orient)
    eh, ew = edges(height, 18), edges(width, 32)
    lums = []
    for i in range(int(round(float(fps) * seconds))):
        out = effect.apply(picture, values, FrameInfo(i, i / float(fps)))
        lums.append(block_means(srgb_to_linear(out) @ LUMINANCE, eh, ew))
    return task, most_in_a_second(np.stack(lums), float(fps))


def numbers(text):
    return [Fraction(t) for t in text.split(",")]


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--height", type=int, default=360)
    a.add_argument("--width", type=int, default=32)
    a.add_argument("--direction", type=float, default=90.0)
    a.add_argument("--orient", default="rows", choices=["rows", "cols"])
    a.add_argument("--speed", default="0.03")
    a.add_argument("--rate", default="0.5,1,2")
    a.add_argument("--exposure", default="0,0.05,0.2")
    a.add_argument("--unevenness", default="0,0.5")
    a.add_argument("--fps", default="24,25,30000/1001,30,60")
    a.add_argument("--sizes", default="1,2,3,4,5,6,8,10,20")
    a.add_argument("--seconds", type=float, default=4.0)
    a.add_argument("--jobs", type=int, default=4)
    args = a.parse_args()

    tasks = []
    for speed in numbers(args.speed):
        for rate in numbers(args.rate):
            for exposure in numbers(args.exposure):
                for unevenness in numbers(args.unevenness):
                    for fps in numbers(args.fps):
                        for size in [int(s) for s in args.sizes.split(",")]:
                            for shift in sorted({0, size // 2}):
                                tasks.append((args.height, args.width, args.direction, args.orient, size, shift, float(speed), float(rate), float(exposure), float(unevenness), fps, args.seconds))
    with Pool(args.jobs) as pool:
        results = pool.map(one, tasks, chunksize=2)
    best = {}
    for task, worst in results:
        size, speed, rate, exposure, unevenness, fps = task[4], task[6], task[7], task[8], task[9], task[10]
        key = (speed, rate, exposure, unevenness)
        if key not in best or worst > best[key][0]:
            best[key] = (worst, size, float(fps))
    print("speed | rate | exposure | unevenness | most flashes in a second in any block | stripe size (pixels) | frame rate that gave it")
    top = 0.0
    for (speed, rate, exposure, unevenness), (worst, size, fps) in sorted(best.items()):
        top = max(top, worst)
        print(f"{speed} | {rate} | {exposure} | {unevenness} | {worst:.1f} | {size} | {fps:.3f}")
    print("the most over all:", top)


if __name__ == "__main__":
    main()
