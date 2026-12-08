"""A tool, not a test (FX-69): the sheet of the spider before and after its body, from frames that
`tools/page_clip.mjs --frames DIR` wrote (PNG, one a frame, numbered from 1) and where the spider stood.

    uv run python tools/fx69_sheet.py OUT.jpg SPEC.json

SPEC is a list of rows, each { "label", "before", "after", "frame", "x", "y" }: the two folders of frames, the frame's
number (from 1), and the spider's middle in that frame (pixels, rows from the top). A row is the whole frame before, the
whole frame after, then the two crops round the middle, 120 pixels a side made four times as large (nearest pixel). The
crops are the clip's own brightness; the sheet is a JPEG cut in quality until it is under 400,000 bytes. A thin ring on
the whole frames marks the crop. No pixel of a frame is changed but by the scaling.
"""

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

LIMIT = 400_000
SIDE = 120
TIMES = 4
WHOLE = 480  # the whole frame's width on the sheet
LINE = 22


def crop(frame, x, y):
    half = SIDE // 2
    left = min(max(int(round(x)) - half, 0), frame.width - SIDE)
    top = min(max(int(round(y)) - half, 0), frame.height - SIDE)
    box = (left, top, left + SIDE, top + SIDE)
    return frame.crop(box).resize((SIDE * TIMES, SIDE * TIMES), Image.NEAREST), box


def main():
    out, spec = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
    tiles = []
    for row in spec:
        pair = []
        for side in ("before", "after"):
            frame = Image.open(Path(row[side]) / f"{row['frame']:05d}.png").convert("RGB")
            big, box = crop(frame, row["x"], row["y"])
            scale = WHOLE / frame.width
            whole = frame.resize((WHOLE, round(frame.height * scale)), Image.LANCZOS)
            ImageDraw.Draw(whole).rectangle([round(v * scale) for v in box], outline=(200, 60, 60))
            pair.append((side, whole, big))
        tiles.append((row, pair))
    height = SIDE * TIMES
    width = 2 * WHOLE + 2 * SIDE * TIMES + 5 * 8
    sheet = Image.new("RGB", (width, len(tiles) * (height + 2 * LINE + 8) + 8), (24, 24, 24))
    draw = ImageDraw.Draw(sheet)
    y = 8
    for row, pair in tiles:
        draw.text((8, y), row["label"], fill=(235, 235, 235))
        x = 8
        for side, whole, _ in pair:
            draw.text((x, y + LINE), f"{side}, whole frame", fill=(200, 200, 200))
            sheet.paste(whole, (x, y + 2 * LINE))
            x += WHOLE + 8
        for side, _, big in pair:
            draw.text((x, y + LINE), f"{side}, x{TIMES} round the middle", fill=(200, 200, 200))
            sheet.paste(big, (x, y + 2 * LINE))
            x += SIDE * TIMES + 8
        y += height + 2 * LINE + 8
    for quality in range(92, 40, -4):
        sheet.save(out, quality=quality)
        if out.stat().st_size < LIMIT:
            break
    print(f"wrote {out}: {out.stat().st_size} bytes at quality {quality}")


if __name__ == "__main__":
    main()
