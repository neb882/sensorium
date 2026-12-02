"""Frames of the page's test video (WB-15), as the Python makes them: testclip.py FOLDER FIRST COUNT.

Writes frames FIRST to FIRST + COUNT - 1 of the clip as FOLDER/0000.png and on, named by their place in the folder
from 0, since a folder render (`sensorium render FOLDER --fps 24`) sorts by name and times a frame by its place. A
frame number past the clip's last (239) is taken round the loop, so FIRST 0 and COUNT 480 are two loops back to back.

The clip is defined in `docs/work-orders/WB-15-test-clip-in-the-page.md`, "The clip", and `web/lib/test-clip.js` makes
the same frames in the page: 640 by 360, 24 frames a second, 240 frames. Frame i is at t = i / 24 seconds. The
photograph (`web/photo.png`) is slid and enlarged by `frame_at` of `tools/make_test_clip.py` at u = t / 5 up to 5
seconds and (10 - t) / 5 after, in 64-bit floats, and a disc of soft edge goes round over it once every 5 seconds.
The frames show only the photograph, which is CC0 1.0 (`web/README.md`, "Files"), and the disc.
"""

import importlib.util
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
PHOTO = ROOT / "web" / "photo.png"

WIDTH, HEIGHT, FPS, FRAMES = 640, 360, 24, 240
COLOUR = np.array([255.0, 217.0, 76.0])  # synth.disc's (1.0, 0.85, 0.30) as bytes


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
    a = 2 * np.pi * t / 5
    cx = 320 + 0.3 * 640 * np.cos(a)
    cy = 180 + 0.3 * 360 * np.sin(a)
    r = 0.08 * 360
    y, x = np.mgrid[0:HEIGHT, 0:WIDTH]
    x = x.astype(np.float64)
    y = y.astype(np.float64)
    d = np.sqrt((x - cx) ** 2 + (y - cy) ** 2)
    c = np.minimum(1.0, np.maximum(0.0, r + 0.5 - d))[..., None]
    return np.rint(slid * (1 - c) + COLOUR * c).astype(np.uint8)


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
