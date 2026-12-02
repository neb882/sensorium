"""Writes one labelled picture for the look check of WB-15: testclip_sheet.py OUT WIDTH HEIGHT TITLE [LABEL RAW]...

OUT ending in .jpg is written as a JPEG at quality 85, anything else as a PNG.

Each RAW file holds one frame as raw RGB bytes, WIDTH by HEIGHT. The frames are laid side by side at full size, each
under its LABEL, with TITLE above them all. The frames are the test video's, which show only a CC0 photograph and a
yellow disc. Used by make_test_clip_frames.mjs; not a test.
"""

import sys

import numpy as np
from PIL import Image, ImageDraw


def run(argv):
    out, width, height, title, *pairs = argv
    width, height = int(width), int(height)
    panels = []
    for k in range(0, len(pairs), 2):
        label, raw = pairs[k], pairs[k + 1]
        with open(raw, "rb") as handle:
            panels.append((label, np.frombuffer(handle.read(), dtype=np.uint8).reshape(height, width, 3)))
    margin, band, gap = 8, 18, 8
    sheet = Image.new("RGB", (margin * 2 + len(panels) * width + (len(panels) - 1) * gap, margin * 2 + band * 2 + height), (32, 32, 32))
    draw = ImageDraw.Draw(sheet)
    draw.text((margin, margin), title, fill=(235, 235, 235))
    for k, (label, frame) in enumerate(panels):
        x = margin + k * (width + gap)
        draw.text((x, margin + band), label, fill=(235, 235, 235))
        sheet.paste(Image.fromarray(frame), (x, margin + band * 2))
    # A JPEG at quality 85 keeps each picture well under the repository's 400,000 bytes (tests/test_file_sizes.py).
    sheet.save(out, quality=85, optimize=True) if out.lower().endswith(('.jpg', '.jpeg')) else sheet.save(out, optimize=True)
    return f"wrote {out}\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
