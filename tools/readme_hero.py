"""Puts the README's opening animation together: uv run python tools/readme_hero.py CUT.webm FRAMES_DIR

First draw the frames with the page, which keeps the cut it drew from beside its output:

    node tools/page_clip.mjs --profile web/profiles/lsd-draft.json --video CLIP --intensity 1 --rise 3 --fall 3 \\
        --start 4 --seconds 9 --height 360 --frames DIR --out lsd-draft.mp4

Then `CUT.webm` is that cut (`lsd-draft.input.webm`) and `FRAMES_DIR` the folder of frames. The two go side by side, one frame
in `EVERY`, into docs/images/hero.webp, each frame whole: with frames that keep parts of the one before, flat grey blocks stood
in the sky. Count it for flashing before committing it: the frames are left in FRAMES_DIR/joined for `sensorium flash --fps 7.5`."""

import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "images" / "hero.webp"
PANE = (356, 200)
GAP = 8
EVERY = 4  # of 30 frames a second: 7.5
LABELS = ("the video", "the LSD draft")
QUALITY = 38
LIMIT = 1_000_000  # tests/test_readme.py


def main(cut, drawn):
    font = ImageFont.load_default(13)
    joined = Path(drawn) / "joined"
    joined.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run(["ffmpeg", "-v", "error", "-i", str(cut), f"{folder}/%05d.png"], check=True)
        pairs = list(zip(sorted(Path(folder).glob("*.png")), sorted(Path(drawn).glob("*.png"))))[::EVERY]
        sheets = []
        for number, pair in enumerate(pairs):
            sheet = Image.new("RGB", (2 * PANE[0] + GAP, PANE[1]), (13, 14, 16))
            for side, (path, label) in enumerate(zip(pair, LABELS)):
                pane = Image.open(path).convert("RGB").resize(PANE, Image.LANCZOS)
                ImageDraw.Draw(pane).text((9, 179), label, font=font, fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0))
                sheet.paste(pane, (side * (PANE[0] + GAP), 0))
            sheet.save(joined / f"{number:05d}.png")
            sheets.append(sheet)
    sheets[0].save(OUT, save_all=True, append_images=sheets[1:], duration=round(1000 * EVERY / 30), loop=0, quality=QUALITY, method=4, kmin=1, kmax=1)
    size = OUT.stat().st_size
    print(f"wrote {OUT} ({len(sheets)} frames, {size} bytes)")
    if size >= LIMIT:
        raise SystemExit(f"over {LIMIT} bytes: lower QUALITY")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
