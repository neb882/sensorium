"""Frames of a slow move across one still picture, for trying a clip tool. Not part of the sensorium package, and not
run by the test suite. It needs only NumPy and Pillow.

usage: make_test_clip.py PICTURE OUT_FOLDER [--seconds 4] [--fps 12] [--size 640x360]

Writes OUT_FOLDER/frame-0000.png and on, one a frame, all of --size. Over the clip the view slides by 0.1 of its
own height and the picture is enlarged by 5 percent, both at a steady rate from the first frame to the last. The
view starts as the middle 90 percent of the picture (the largest piece of the output's shape that fits, then
90 percent of that), so the slide stays inside the picture; where it would not, the edge is repeated. Every
frame is read from the picture between pixels (bilinear), so nothing jumps from one frame to the next. The
picture is cut to the output's shape, not stretched.

The pictures committed to this repository are synthetic (`uv run sensorium synth scene out/scene.png`). Any other
picture must be freely licensed, with its source and licence noted beside it, and show no people.
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image

SLIDE = 0.1      # of the view's height, over the whole clip
ENLARGE = 0.05   # over the whole clip


def frame_at(source, width, height, u):
    """The view at time u (0 to 1 through the clip), as uint8 height by width by 3."""
    src_h, src_w = source.shape[:2]
    view_h0 = 0.9 * min(src_h, src_w * height / width)         # the view's height in picture pixels at u = 0
    view_h = view_h0 / (1 + ENLARGE * u)
    view_w = view_h * width / height
    centre_y = src_h / 2 + (0.5 - u) * SLIDE * view_h0         # moves from below the middle to above it
    centre_x = src_w / 2
    ys = centre_y + ((np.arange(height) + 0.5) / height - 0.5) * view_h - 0.5
    xs = centre_x + ((np.arange(width) + 0.5) / width - 0.5) * view_w - 0.5
    ys = np.clip(ys, 0, src_h - 1)
    xs = np.clip(xs, 0, src_w - 1)
    y0 = np.minimum(np.floor(ys).astype(int), src_h - 2)
    x0 = np.minimum(np.floor(xs).astype(int), src_w - 2)
    fy = (ys - y0)[:, None, None]
    fx = (xs - x0)[None, :, None]
    s = source
    top = s[y0][:, x0] * (1 - fx) + s[y0][:, x0 + 1] * fx
    bottom = s[y0 + 1][:, x0] * (1 - fx) + s[y0 + 1][:, x0 + 1] * fx
    return np.clip(np.rint(top * (1 - fy) + bottom * fy), 0, 255).astype(np.uint8)


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("picture")
    p.add_argument("out_folder")
    p.add_argument("--seconds", type=float, default=4)
    p.add_argument("--fps", type=float, default=12)
    p.add_argument("--size", default="640x360", help="WIDTHxHEIGHT")
    args = p.parse_args()

    width, height = (int(v) for v in args.size.lower().split("x"))
    count = round(args.seconds * args.fps)
    if count < 2:
        p.error("the clip needs at least two frames")
    source = np.asarray(Image.open(args.picture).convert("RGB"), np.float32)
    out = Path(args.out_folder)
    out.mkdir(parents=True, exist_ok=True)
    for i in range(count):
        Image.fromarray(frame_at(source, width, height, i / (count - 1))).save(out / f"frame-{i:04d}.png")
    print(f"wrote {count} frames of {width} by {height} to {out}")


if __name__ == "__main__":
    main()
