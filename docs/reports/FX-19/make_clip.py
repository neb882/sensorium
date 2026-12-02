"""The clip and the sheet of docs/reports/FX-19.md.

    uv run python docs/reports/FX-19/make_clip.py out/fx19/breathe.mp4 docs/reports/FX-19/sheet.jpg

The clip is the first 6 seconds of the pan of FX-18 (the photograph docs/images/source.png, a window of 480 by 270
at row 40 that moves sideways, 24 frames a second) through drifting at `amount` 0.03, `size` 0.12 and `speed` 0.25,
with `breathe` 0, 0.5 and 1 side by side, each under its name. Each panel is counted with `sensorium.flash.measure`
before anything is written. The script ends with status 3 and writes nothing if a panel's worst block is over the
limit (more than 3 flashes in a second), and it says so when a panel's worst block is higher than the pan's. Count
the written file with `uv run sensorium flash`.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from sensorium.flash import LIMIT, measure
from sensorium.io import read_image, write_video
from sensorium.profile import parse_profile
from sensorium.render import render

ROOT = Path(__file__).resolve().parents[3]
FPS, SECONDS, STRIP = 24.0, 6, 30
BREATHE = (0.0, 0.5, 1.0)
SHEET_FRAMES = (0, 72, 143)


def pan():
    """The pan of FX-18, Do 4: frame i of 288 is the window at x = int(160 * i / 287)."""
    photo = read_image(ROOT / "docs/images/source.png")
    return [photo[40:310, x : x + 480] for x in (int(160 * i / 287) for i in range(288))]


def profile(breathe):
    def hold(value):
        return [[0, value], [1, value]]

    return parse_profile({
        "format": 1, "name": "clip", "class": "test", "about": "For the clip of FX-19.",
        "effects": [{
            "effect": "drifting", "standing": "guessed", "source": "The settings the order names.",
            "params": {"amount": [[0, 0], [1, 0.03]], "size": hold(0.12), "speed": hold(0.25), "breathe": hold(breathe)},
        }],
    })


def strip(width, text):
    image = Image.new("RGB", (width, STRIP), (0, 0, 0))
    ImageDraw.Draw(image).text((8, 9), text, fill=(255, 255, 255))
    return np.asarray(image)


def main(clip_path, sheet_path):
    inputs = pan()[: int(FPS * SECONDS)]
    before = measure(inputs, FPS)
    print(f"the pan, {len(inputs)} frames: worst block {before.worst_block} flashes a second, whole frame {before.whole_frame}")
    panels = []
    for breathe in BREATHE:
        frames = list(render(inputs, profile(breathe), 1.0, fps=FPS))
        after = measure(frames, FPS)
        print(f"breathe {breathe:g}: worst block {after.worst_block} flashes a second, whole frame {after.whole_frame}, "
              f"share of blocks over the limit {after.worst_share}")
        if after.worst_block > LIMIT:
            print("a panel flashes over the limit: nothing is written", file=sys.stderr)
            return 3
        if after.worst_block > before.worst_block:
            print(f"breathe {breathe:g}: the worst block is HIGHER than the pan's, {after.worst_block} against {before.worst_block}")
        panels.append(frames)
    width = inputs[0].shape[1]
    names = np.concatenate([strip(width, f"breathe {b:g}") for b in BREATHE], axis=1)
    Path(clip_path).parent.mkdir(parents=True, exist_ok=True)
    write_video(clip_path, (np.concatenate([names, np.concatenate(row, axis=1)], axis=0) for row in zip(*panels)), FPS)
    print(f"written to {clip_path}")
    rows = [np.concatenate([frames[i] for i in SHEET_FRAMES], axis=1) for frames in (inputs, *panels)]
    Path(sheet_path).parent.mkdir(parents=True, exist_ok=True)
    # The repository holds no sheet over 400,000 bytes (tests/test_file_sizes.py): the first quality that fits.
    for quality in range(80, 30, -5):
        Image.fromarray(np.concatenate(rows, axis=0)).save(sheet_path, quality=quality)
        if Path(sheet_path).stat().st_size < 390_000:
            break
    print(f"written to {sheet_path}, {Path(sheet_path).stat().st_size} bytes at quality {quality}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2]))
