"""FX-57's look: the frames that look.mjs wrote, one row a version, up to eight a row, each labelled with its world, who
and folds, as one JPEG.

    uv run python docs/reports/FX-57/sheet.py out/fx57-look docs/reports/FX-57/sheet.jpg
"""

import json
import pathlib
import sys

from PIL import Image, ImageDraw

folder, target = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
frames = json.loads((folder / "list.json").read_text())
W, H, LABEL = 192, 108, 12
rows = sorted({f["version"] for f in frames})
sheet = Image.new("RGB", (8 * W, len(rows) * (H + LABEL)), "white")
draw = ImageDraw.Draw(sheet)
for r, version in enumerate(rows):
    for c, f in enumerate([f for f in frames if f["version"] == version][:8]):
        x, y = c * W, r * (H + LABEL)
        sheet.paste(Image.open(folder / f["file"]).convert("RGB").resize((W, H), Image.LANCZOS), (x, y + LABEL))
        draw.text((x + 2, y + 1), f"v{version} s{f['stay']}: {f['world']}, {f['who']}, {f['folds']}", fill="black")
sheet.save(target, quality=60)
print(target, target.stat().st_size, "bytes")
