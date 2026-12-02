"""The flash sweep of docs/work-orders/FX-12-nystagmus.md, "Measure". Run from the repository root:

    uv run python docs/reports/FX-12/flash_sweep.py --help

It makes frames of flat black and white stripes, moves them with the effect itself (`sensorium.effects.nystagmus`),
rounds each frame to 8 bits as a render does, and counts the clip with `sensorium.flash` (`block_luminance` of a 32
by 18 grid, `swings`, `count`): the most flashes (two opposite swings) any block makes in any window that starts at
a frame and holds the frames less than a second after it. This is the count `uv run sensorium flash` makes. Rounds 1
and 2 of the report counted with `tools/flash_count.py`'s rule on float luminance, in runs of round(fps) frames and
with block edges rounded to whole pixels; their figures were counted another way and are not compared case by case.
The seed of the effect's own stream is 5.
"""

from __future__ import annotations

import argparse
import sys
from fractions import Fraction
from multiprocessing import Pool
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))

from sensorium import flash  # noqa: E402
from sensorium.effects import Context, FrameInfo, get_effect  # noqa: E402


def stripes(height, width, size, shift, orient):
    """Black and white stripes `size` pixels wide, moved by `shift`. orient 'rows': they lie across the frame
    (they vary with y); 'cols': they stand upright (they vary with x)."""
    ys, xs = np.mgrid[0:height, 0:width]
    along = ys if orient == "rows" else xs
    return np.repeat((((along + shift) // size) % 2).astype(np.float64)[..., None], 3, -1)


def rendered(out):
    """The 8-bit frame a render would hand on: rounded and held to 0 to 1, as `sensorium/render.py` does."""
    return np.rint(np.clip(out, 0.0, 1.0) * 255.0).astype(np.uint8)


def one(task):
    height, width, direction, orient, size, shift, speed, rate, exposure, unevenness, fps, seconds = task
    effect = get_effect("nystagmus")(Context(width, height, float(fps), np.random.default_rng(5)))
    values = {"speed": speed, "rate": rate, "direction": direction, "exposure": exposure, "unevenness": unevenness}
    picture = stripes(height, width, size, shift, orient)
    blocks = []
    for i in range(int(round(float(fps) * seconds))):
        out = effect.apply(picture, values, FrameInfo(i, i / float(fps)))
        blocks.append(flash.block_luminance(rendered(out)))
    # The count of `sensorium.flash`, the one `sensorium flash` and the render make: the most flashes any block
    # makes in a window that starts at a frame and holds the frames less than a second after it.
    return task, flash.count(np.stack(blocks), fps=float(fps)).worst_block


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
