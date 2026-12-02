"""Put pictures side by side with a label under each, and print each one's mean absolute difference from the first
(in levels, 0 to 255, over every pixel and colour). Used for the strip in TL-02.md; it needs only NumPy and Pillow.

usage: make_strip.py OUT.png COLUMNS LABEL=FILE [LABEL=FILE ...]

The first picture is the input. The rest are laid out left to right, COLUMNS across, in the order given.
"""

import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

BAND = 32


def main():
    if len(sys.argv) < 5:
        sys.exit(__doc__)
    out, columns = sys.argv[1], int(sys.argv[2])
    items = [arg.split("=", 1) for arg in sys.argv[3:]]
    pictures = [Image.open(path).convert("RGB") for _, path in items]
    width, height = pictures[0].size
    rows = -(-len(pictures) // columns)
    sheet = Image.new("RGB", (columns * width, rows * (height + BAND)), "white")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=12)
    reference = np.asarray(pictures[0], np.float32)
    for index, ((label, _), picture) in enumerate(zip(items, pictures)):
        x, y = (index % columns) * width, (index // columns) * (height + BAND)
        sheet.paste(picture, (x, y))
        difference = float(np.abs(np.asarray(picture, np.float32) - reference).mean())
        draw.text((x + 3, y + height + 2), label, fill="black", font=font)
        if index:
            draw.text((x + 3, y + height + 16), f"mean change {difference:.1f} levels", fill="black", font=font)
        print(f"{label}: mean absolute difference from the first picture {difference:.3f} levels")
    sheet.save(out)


if __name__ == "__main__":
    main()
