"""FX-54's strip: the frames FX-53's draw.mjs wrote (960 by 540 each) for the jobs of FX-54's find.mjs, laid in three rows,
as docs/images/fx-53-moving.jpg. Rows 1 and 2 are whole frames shrunk to half: row 1 the walk, row 2 at rest, a lean, an
arm and a glide. Row 3 is the spider's 8 frames after the one its place was found in, each a crop of 240 by 135 around
its middle (from draw.mjs's placed.json) at twice the size, labelled with the time. Run from the repository's top folder:
python3 docs/reports/FX-54/strip.py FRAMES OUT."""
import glob
import json
import sys

from PIL import Image, ImageDraw

frames, out = sys.argv[1], sys.argv[2]
TW, TH = 480, 270
rows = [
    [(f, '') for f in sorted(glob.glob(f'{frames}/walk-*.png'))],
    [(f'{frames}/stand-lean-00.png', 'at rest')]
    + [(f'{frames}/stand-{k}-01.png', k) for k in ('lean', 'arm', 'glide')],
    [],
]
spider = next(j for j in json.load(open(f'{frames}/placed.json')) if j['name'] == 'spider')
for i, (t, placed) in enumerate(zip(spider['times'], spider['placed'])):
    if i == 0:
        continue
    m = next(p['middle'] for p in placed if p['kind'] == 'spiders')
    x0 = min(max(round(m['x']) - 120, 0), 960 - 240)
    y0 = min(max(round(m['y']) - 67, 0), 540 - 135)
    rows[2].append((f'{frames}/spider-{i:02d}.png', f't = {t:.2f} s', (x0, y0, x0 + 240, y0 + 135)))
strip = Image.new('RGB', (8 * TW, 3 * TH), (0, 0, 0))
draw = ImageDraw.Draw(strip)
for r, row in enumerate(rows):
    for c, (path, label, *box) in enumerate(row):
        tile = Image.open(path).convert('RGB')
        if box:
            tile = tile.crop(box[0])
        tile = tile.resize((TW, TH), Image.LANCZOS)
        strip.paste(tile, (c * TW, r * TH))
        if label:
            draw.text((c * TW + 8, r * TH + 6), label, fill=(255, 255, 255))
strip.save(out, quality=82)
