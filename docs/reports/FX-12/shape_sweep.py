"""Rounds 2 and 3 of FX-12: the flash count on frames of seven shapes, for each rule of what the slide's travel is a part of.
The count is `sensorium.flash`'s (through `flash_sweep.one`).
Run from the repository root:

    uv run python docs/reports/FX-12/shape_sweep.py --help

The count's grid is 32 by 18 blocks whatever the frame's shape, so a block's width and height in pixels follow the
shape. A slide sideways crosses the blocks' upright borders, and a slide down their level ones.

Two ways of measuring.

- A stand-in (the default). The stripes lie across the travel, so every line of the picture along the travel is the
  same. A sideways slide on a frame H high and W wide is then measured on a frame 18 high and W wide (one row a
  block), and a slide down on a frame H high and 32 wide (one column a block), as the order's own narrow frame did.
  The effect is called directly with its speed scaled so that the travel in pixels a second is exactly
  `speed * rule(H, W)`: the picture's moves, the blur and the block edges along the travel are those of the full
  frame. `rule` is one of the candidates below, worked out here and not taken from the effect, so the table is the
  same whichever rule the effect itself holds.
- `--true`: the full frame of that shape through the effect as it is, with no scaling. It checks the stand-in, and
  it is what a render gets.

A sideways frame is 640 wide (a block 20 pixels wide) and a frame for a slide down is 360 high (a block 20 pixels
tall); the other side is rounded to a whole pixel.
"""

from __future__ import annotations

import argparse
import sys
from fractions import Fraction
from multiprocessing import Pool
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2]))
sys.path.insert(0, str(HERE))

import flash_sweep  # noqa: E402  (the first sweep's script, beside this one: its clips and its count, which is sensorium.flash's)
from sensorium.effects import nystagmus  # noqa: E402

# width by height
SHAPES = {"16 by 9": (16, 9), "4 by 3": (4, 3), "1 by 1": (1, 1), "4 by 5": (4, 5), "9 by 16": (9, 16), "9 by 21": (9, 21), "21 by 9": (21, 9)}

RULES = {
    "height": lambda h, w: float(h),
    "shorter": lambda h, w: float(min(h, w)),
    # The height of the largest 16 by 9 frame that fits inside the picture: its blocks are never larger than the
    # picture's own, along either side.
    "fitted": lambda h, w: min(float(h), 9.0 * w / 16.0),
}


def effect_span(height: int, width: int) -> float:
    """What the effect as it is now takes the travel as a part of, for a frame of this size."""
    return float(nystagmus.span(height, width)) if hasattr(nystagmus, "span") else float(height)


def frame_size(shape: str, direction: float) -> tuple[int, int]:
    """Height and width in pixels of the full frame of a shape, for a slide in this direction."""
    w, h = SHAPES[shape]
    if direction == 0.0:
        return round(640 * h / w), 640
    return 360, round(360 * w / h)


def tasks_for(shape, direction, rule, speed, args, true_frame):
    height, width = frame_size(shape, direction)
    orient = "cols" if direction == 0.0 else "rows"
    if true_frame:
        run_height, run_width, run_speed = height, width, speed
    else:
        run_height, run_width = (18, width) if direction == 0.0 else (height, 32)
        run_speed = speed * RULES[rule](height, width) / effect_span(run_height, run_width)
    out = []
    for rate in args.rate:
        for exposure in args.exposure:
            for unevenness in args.unevenness:
                for fps in args.fps:
                    for size in args.sizes:
                        for shift in sorted({0, size // 2}):
                            out.append((run_height, run_width, direction, orient, size, shift, round(run_speed, 12), float(rate), float(exposure), float(unevenness), fps, args.seconds))
    return out


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--shapes", default=",".join(SHAPES))
    a.add_argument("--rules", default="fitted")
    a.add_argument("--directions", default="0,90")
    a.add_argument("--speed", default="0.03")
    a.add_argument("--rate", default="0.5,1,2")
    a.add_argument("--exposure", default="0")
    a.add_argument("--unevenness", default="0,0.5")
    a.add_argument("--fps", default="24000/1001,24,25,30000/1001,30,50,60")
    a.add_argument("--sizes", default="1,2,3,4,5,6,7,8,9,10,12,15,20")
    a.add_argument("--seconds", type=float, default=4.0)
    a.add_argument("--jobs", type=int, default=4)
    a.add_argument("--true", action="store_true", help="the full frame through the effect as it is (the rule is the effect's own)")
    args = a.parse_args()
    args.rate = [Fraction(t) for t in args.rate.split(",")]
    args.exposure = [Fraction(t) for t in args.exposure.split(",")]
    args.unevenness = [Fraction(t) for t in args.unevenness.split(",")]
    args.fps = [Fraction(t) for t in args.fps.split(",")]
    args.sizes = [int(t) for t in args.sizes.split(",")]
    rules = ["as the effect is"] if args.true else args.rules.split(",")

    groups, tasks = [], []
    for speed in [float(Fraction(t)) for t in args.speed.split(",")]:
        for shape in args.shapes.split(","):
            for direction in [float(t) for t in args.directions.split(",")]:
                for rule in rules:
                    made = tasks_for(shape, direction, rule, speed, args, args.true)
                    groups.append((speed, shape, direction, rule, len(tasks), len(tasks) + len(made)))
                    tasks += made
    # Shapes whose stand-ins and travel in pixels are the same are counted once.
    unique = list(dict.fromkeys(tasks))
    print(f"{len(tasks)} cases, {len(unique)} of them different", file=sys.stderr)
    with Pool(args.jobs) as pool:
        counted = dict(zip(unique, (worst for _, worst in pool.map(flash_sweep.one, unique, chunksize=4))))
    results = [(task, counted[task]) for task in tasks]
    print("speed | shape | frame (wide by high) | slide | travel is a part of | pixels a second | most flashes in a second in any block | stripe | rate | unevenness | frame rate")
    for speed, shape, direction, rule, start, end in groups:
        task, worst = max(results[start:end], key=lambda r: r[1])
        height, width = frame_size(shape, direction)
        part = effect_span(height, width) if args.true else RULES[rule](height, width)
        slide = "sideways" if direction == 0.0 else "down"
        print(f"{speed} | {shape} | {width} by {height} | {slide} | {rule} | {speed * part:.2f} | {worst:.1f} | {task[4]} | {task[7]} | {task[9]} | {float(task[10]):.3f}")


if __name__ == "__main__":
    main()
