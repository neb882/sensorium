"""FX-60's sheets: the frames that look.mjs wrote, one sheet a form, three worlds across and the pods beside them, two
moments down, each frame labelled, as JPEG files under 400,000 bytes. Also prints each frame's mean luminance (levels) and
the mean of its absolute horizontal steps (how lined it is), for the comparison with the pods.

    uv run python docs/reports/FX-60/sheet.py out/fx60-look docs/reports/FX-60
"""

import json
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw

folder, target = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
frames = json.loads((folder / "list.json").read_text())
W, H, LABEL = 384, 288, 14
for name in sorted({f["sheet"] for f in frames}):
    mine = [f for f in frames if f["sheet"] == name]
    rows, columns = 1 + max(f["row"] for f in mine), 1 + max(f["column"] for f in mine)
    sheet = Image.new("RGB", (columns * W, rows * (H + LABEL)), "white")
    draw = ImageDraw.Draw(sheet)
    for f in mine:
        picture = Image.open(folder / f["file"]).convert("RGB")
        y = 0.2126 * np.asarray(picture, float)[..., 0] + 0.7152 * np.asarray(picture, float)[..., 1] + 0.0722 * np.asarray(picture, float)[..., 2]
        print(f"{name}: {f['form']:6} in {f['world']:7} at {f['seconds']:4} s: mean {y.mean():5.1f}, steps {np.abs(np.diff(y, axis=1)).mean():4.1f}")
        x, top = f["column"] * W, f["row"] * (H + LABEL)
        sheet.paste(picture.resize((W, H), Image.LANCZOS), (x, top + LABEL))
        draw.text((x + 2, top + 1), f"{f['form']}, {f['world']} world (seed {f['seed']}), {f['seconds']} s", fill="black")
    out = target / f"sheet-{name}.jpg"
    quality = 80
    while True:
        sheet.save(out, quality=quality)
        if out.stat().st_size < 400_000 or quality <= 40:
            break
        quality -= 5
    print(out, out.stat().st_size, "bytes at quality", quality)
