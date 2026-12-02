"""Writes the page's photograph as it is made from the repository's copy: photo_resize.py OUT.png

`docs/images/source.png` (640 by 360, CC0 1.0; `docs/images/README.md` gives its source) read with Pillow, made RGB,
resized to 512 by 288 with `Image.LANCZOS`, and saved with `optimize=True, icc_profile=None`, so that the file carries no
colour profile. `web/photo.png` was written by this function (WB-15, round 3), and the test video's tests hold it to what
this writes now with the Pillow on record in uv.lock.
"""

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs" / "images" / "source.png"
SIZE = (512, 288)


def write(out):
    Image.open(SOURCE).convert("RGB").resize(SIZE, Image.LANCZOS).save(out, optimize=True, icc_profile=None)


def run(argv):
    write(argv[0])
    return f"wrote {argv[0]}\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
