"""Writes the strip for the look at nystagmus: the page's frames above the Python's, and below them each frame's
difference from the input multiplied by 8 (the slide is about a pixel on the test picture and would not show), labelled.

    nystagmus_strip.py OUT.png TITLE INPUT.png PAGE_RAW PYTHON_FOLDER N N N N

PAGE_RAW holds the page's frames, in the order of the numbers N, as raw RGB, each the size of INPUT. PYTHON_FOLDER holds
the Python's frames as 0000.png and on. The strip shows only the synthetic test picture.
"""

import sys

import numpy as np
from PIL import Image, ImageDraw

from sensorium import io


def run(argv):
    out, title, source, raw, folder, *wanted = argv
    wanted = [int(n) for n in wanted]
    base = io.read_image(source)
    height, width = base.shape[:2]
    with open(raw, "rb") as handle:
        page = np.frombuffer(handle.read(), dtype=np.uint8).reshape(-1, height, width, 3)
    python = [io.read_image(f"{folder}/{n:04d}.png") for n in wanted]

    def difference(frame):
        return np.clip(np.abs(frame.astype(np.int16) - base.astype(np.int16)) * 8, 0, 255).astype(np.uint8)

    rows = [
        ("page", [page[i] for i in range(len(wanted))]),
        ("Python", python),
        ("page - input x 8", [difference(page[i]) for i in range(len(wanted))]),
        ("Python - input x 8", [difference(frame) for frame in python]),
    ]
    margin, label, gap, side = 8, 16, 6, 120
    columns = len(wanted)
    sheet_width = margin * 2 + side + columns * width + (columns - 1) * gap
    sheet_height = margin * 2 + 20 + label + len(rows) * height + (len(rows) - 1) * gap
    sheet = Image.new("RGB", (sheet_width, sheet_height), (32, 32, 32))
    draw = ImageDraw.Draw(sheet)
    draw.text((margin, margin), title, fill=(230, 230, 230))
    for column, n in enumerate(wanted):
        left = margin + side + column * (width + gap)
        draw.text((left, margin + 20), f"frame {n} ({n / 24:.3f} s)", fill=(230, 230, 230))
    for row, (name, frames) in enumerate(rows):
        top = margin + 20 + label + row * (height + gap)
        draw.text((margin, top + height // 2 - 6), name, fill=(230, 230, 230))
        for column, frame in enumerate(frames):
            sheet.paste(Image.fromarray(frame), (margin + side + column * (width + gap), top))
    sheet.save(out)
    return ""


if __name__ == "__main__":
    run(sys.argv[1:])
