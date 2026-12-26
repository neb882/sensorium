"""How two of the sheets of docs/reports/DR-20/ketamine.md were made, from frames drawn by look.mjs.

    uv run python docs/reports/DR-20/ketamine/sheets.py strip OUT.jpg COLUMNS WIDTH LABEL=FRAME [LABEL=FRAME ...]
    uv run python docs/reports/DR-20/ketamine/sheets.py slit OUT.jpg ROW LABEL=PREFIX [LABEL=PREFIX ...]
    uv run python docs/reports/DR-20/ketamine/sheets.py holds PREFIX [PREFIX ...]

`strip` lays frames side by side under their labels. `slit` takes one row of pixels (ROW, a part of the height) from every
frame PREFIX-fNNNN.png of a `--run` and lays the rows under one another, 4 pixels high each: what glides is a slope and
what is held is a stair. `holds` counts how many frames of a run are not equal to the one before.
"""

import glob
import itertools
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont


def sheet(out, columns, tiles):
    high = max(picture.height for _, picture in tiles)
    wide = max(picture.width for _, picture in tiles)
    rows = -(-len(tiles) // columns)
    page = Image.new("RGB", (columns * (wide + 4) - 4, rows * (high + 20)), "white")
    draw, font = ImageDraw.Draw(page), ImageFont.load_default(size=13)
    for n, (label, picture) in enumerate(tiles):
        x, y = n % columns * (wide + 4), n // columns * (high + 20)
        draw.text((x + 2, y + 2), label, fill="black", font=font)
        page.paste(picture, (x, y + 19))
    page.save(out, quality=85)


def frames(prefix):
    return [
        np.asarray(Image.open(f).convert("RGB"))
        for f in sorted(glob.glob(prefix + "-f*.png"))
    ]


what, *rest = sys.argv[1:]
if what == "strip":
    out, columns, width, *pairs = rest
    tiles = []
    for pair in pairs:
        label, path = pair.split("=", 1)
        picture = Image.open(path).convert("RGB")
        tiles.append(
            (
                label,
                picture.resize(
                    (int(width), round(picture.height * int(width) / picture.width)),
                    Image.LANCZOS,
                ),
            )
        )
    sheet(out, int(columns), tiles)
elif what == "slit":
    out, row, *pairs = rest
    tiles = []
    for pair in pairs:
        label, prefix = pair.split("=", 1)
        lines = np.stack([f[int(float(row) * f.shape[0])] for f in frames(prefix)])
        tiles.append(
            (
                label,
                Image.fromarray(
                    np.repeat(
                        np.minimum(lines.astype(int) * 2, 255).astype("uint8"),
                        4,
                        axis=0,
                    )
                ),
            )
        )
    sheet(out, 2, tiles)
else:
    for prefix in rest:
        run = frames(prefix)
        new = [bool((a != b).any()) for a, b in itertools.pairwise(run)]
        print(f"{prefix}: {sum(new)} of {len(new)} frames differ from the one before")
