"""FX-53's strip: the frames draw.mjs wrote (960 by 540 each), shrunk to half and laid in three rows, as
docs/images/fx-53-moving.jpg. Run from the repository's top folder: python3 docs/reports/FX-53/strip.py FRAMES OUT."""
import glob
import sys

from PIL import Image, ImageDraw

frames, out = sys.argv[1], sys.argv[2]
TW, TH = 480, 270
rows = [
    [(f, '') for f in sorted(glob.glob(f'{frames}/walk-*.png'))],
    [(f'{frames}/stand-lean-00.png', 'at rest')]
    + [(f'{frames}/stand-{k}-01.png', k) for k in ('lean', 'head', 'arm', 'glide')],
    [(f, '') for f in sorted(glob.glob(f'{frames}/spider-*.png'))],
]
strip = Image.new('RGB', (8 * TW, 3 * TH), (0, 0, 0))
draw = ImageDraw.Draw(strip)
for r, row in enumerate(rows):
    for c, (path, label) in enumerate(row):
        tile = Image.open(path).convert('RGB').resize((TW, TH), Image.LANCZOS)
        strip.paste(tile, (c * TW, r * TH))
        if label:
            draw.text((c * TW + 8, r * TH + 6), label, fill=(255, 255, 255))
strip.save(out, quality=82)
