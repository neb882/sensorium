"""Frames of the page's test video (WB-15), as the Python makes them: testclip.py FOLDER FIRST COUNT.

Writes frames FIRST to FIRST + COUNT - 1 of the clip as FOLDER/0000.png and on, named by their place in the folder
from 0, since a folder render (`sensorium render FOLDER --fps 24`) sorts by name and times a frame by its place. A
frame number past the clip's last (239) is taken round the loop, so FIRST 0 and COUNT 480 are two loops back to back.

The clip is defined in `docs/work-orders/WB-15-test-clip-in-the-page.md`, "The clip", and `web/lib/test-clip.js` makes
the same frames in the page: 640 by 360, 24 frames a second, 240 frames. Frame i is at t = i / 24 seconds. The
photograph (`web/photo.png`) is slid and enlarged by `frame_at` of `tools/make_test_clip.py` at u = t / 5 up to 5
seconds and (10 - t) / 5 after, in 64-bit floats, and three small lights drift over it (a disc until 2026-12-22, WB-58).
The frames show only the photograph, which is CC0 1.0 (`web/README.md`, "Files"), and the lights.
"""

import importlib.util
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
PHOTO = ROOT / "web" / "photo.png"

WIDTH, HEIGHT, FPS, FRAMES = 640, 360, 24, 240
# The lights, as web/lib/test-clip.js has them: turns in the clip, start, the ellipse's middle and half-axes, radius, colour.
LIGHTS = [
    (2, 0.0, 320, 180, 192, 108, 16, (255.0, 214.0, 140.0)),
    (2, 0.35, 250, 215, 150, 60, 8, (170.0, 235.0, 255.0)),
    (-1, 0.6, 400, 190, 180, 90, 7, (255.0, 170.0, 215.0)),
]


def _frame_at():
    """`frame_at` of tools/make_test_clip.py, loaded by path: tools/ is not a package."""
    spec = importlib.util.spec_from_file_location("_make_test_clip", ROOT / "tools" / "make_test_clip.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.frame_at


def photo():
    """The photograph as 64-bit floats, height by width by 3, read with Pillow."""
    return np.asarray(Image.open(PHOTO).convert("RGB"), dtype=np.float64)


def frame(source, frame_at, i):
    """Frame i of the clip (taken round the loop), as uint8 360 by 640 by 3."""
    t = (i % FRAMES) / FPS
    u = t / 5 if t <= 5 else (10 - t) / 5
    slid = frame_at(source, WIDTH, HEIGHT, u).astype(np.float64)
    y, x = np.mgrid[0:HEIGHT, 0:WIDTH]
    x = x.astype(np.float64)
    y = y.astype(np.float64)
    for turns, start, middle_x, middle_y, across, down, r, colour in LIGHTS:
        a = 2 * np.pi * (turns * t / 10 + start)
        dx = x - (middle_x + across * np.cos(a))
        dy = y - (middle_y + down * np.sin(a))
        q = (dx * dx + dy * dy) / (r * r)
        near = 1 + q
        edge = 1 - q / 25
        g = np.where(q >= 25, 0.0, np.minimum(1.0, (1.35 / (near * near)) * (edge * edge)))[..., None]
        slid = np.rint(slid + g * np.array(colour) * (1 - slid / 255))
    return slid.astype(np.uint8)


def run(argv):
    folder, first, count = argv[0], int(argv[1]), int(argv[2])
    out = Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    source, frame_at = photo(), _frame_at()
    for place in range(count):
        Image.fromarray(frame(source, frame_at, first + place)).save(out / f"{place:04d}.png")
    return f"wrote {count} frames to {out}\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
