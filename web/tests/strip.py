"""Writes one strip of frames for the look check: the page's frames above the Python's, labelled.

    strip.py OUT.png TITLE PYTHON_FOLDER PAGE_RAW N N N N

PAGE_RAW holds the page's frames as raw RGB, one after another, for every frame of the clip, each 160 by 120. The
numbers are the frames to show. The strip shows only synthetic pictures.
"""

import sys

import numpy as np
from PIL import Image, ImageDraw

from sensorium import io


def run(argv):
    out, title, folder, raw, *wanted = argv
    wanted = [int(n) for n in wanted]
    width, height = 160, 120
    with open(raw, "rb") as handle:
        page = np.frombuffer(handle.read(), dtype=np.uint8).reshape(-1, height, width, 3)
    python = [io.read_image(f"{folder}/{n:04d}.png") for n in wanted]

    margin, label, gap = 8, 16, 6
    columns = len(wanted)
    sheet_width = margin * 2 + 70 + columns * width + (columns - 1) * gap
    sheet_height = margin * 2 + 20 + label + 2 * height + gap
    sheet = Image.new("RGB", (sheet_width, sheet_height), (32, 32, 32))
    draw = ImageDraw.Draw(sheet)
    draw.text((margin, margin), title, fill=(230, 230, 230))
    for column, n in enumerate(wanted):
        left = margin + 70 + column * (width + gap)
        draw.text((left, margin + 20), f"frame {n}", fill=(230, 230, 230))
        top = margin + 20 + label
        sheet.paste(Image.fromarray(page[n]), (left, top))
        sheet.paste(Image.fromarray(python[column]), (left, top + height + gap))
    draw.text((margin, margin + 20 + label + height // 2 - 6), "page", fill=(230, 230, 230))
    draw.text((margin, margin + 20 + label + height + gap + height // 2 - 6), "Python", fill=(230, 230, 230))
    sheet.save(out)
    return ""


if __name__ == "__main__":
    run(sys.argv[1:])
