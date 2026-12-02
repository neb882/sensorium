"""Draws figure.png of WB-10 from series.json (made by figure.mjs): for the made-up source of 4 flashes a second on a flat grey,
over 10 seconds of drawn time, the count of the drawn frames with and without the guard (the flashes of the worst block in
the last second), and d over time. Pillow only.

    uv run docs/reports/WB-10/draw.py
"""

import json
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
W, H = 1000, 640
LEFT, RIGHT = 70, 20
INK, GRID, LIMIT = (30, 30, 34), (210, 210, 214), (176, 32, 26)
WITHOUT, WITH = (120, 120, 128), (42, 93, 176)


def panel(draw, box, xs, lines, ymax, label, marks=()):
    x0, y0, x1, y1 = box
    draw.rectangle(box, outline=INK)
    for k in range(int(ymax) + 1):
        y = y1 - (y1 - y0) * k / ymax
        draw.line([(x0, y), (x1, y)], fill=GRID)
        draw.text((x0 - 30, y - 6), f"{k}", fill=INK)
    for s in range(0, 11):
        x = x0 + (x1 - x0) * s / 10
        draw.line([(x, y1), (x, y1 + 4)], fill=INK)
        draw.text((x - 6, y1 + 6), f"{s}", fill=INK)
    for value, colour in marks:
        y = y1 - (y1 - y0) * value / ymax
        draw.line([(x0, y), (x1, y)], fill=colour, width=1)
    for ys, colour in lines:
        points = [(x0 + (x1 - x0) * x / 10, y1 - (y1 - y0) * min(y, ymax) / ymax) for x, y in zip(xs, ys)]
        draw.line(points, fill=colour, width=2)
    draw.text((x0, y0 - 16), label, fill=INK)


def main():
    series = json.loads((HERE / "series.json").read_text())
    image = Image.new("RGB", (W, H), (250, 250, 250))
    draw = ImageDraw.Draw(image)
    draw.text((LEFT, 8), "WB-10: a source of 4 flashes a second on a flat grey, 10 seconds at 30 frames a second (made up, counted and never shown)", fill=INK)
    xs = [f["t"] for f in series["without"]["frames"]]
    panel(
        draw,
        (LEFT, 50, W - RIGHT, 300),
        xs,
        [([f["window"] for f in series["without"]["frames"]], WITHOUT), ([f["window"] for f in series["with"]["frames"]], WITH)],
        5,
        "Flashes of the worst block in the last second of the drawn frames. Grey: without the guard. Blue: with it. Red line: 3, the limit.",
        marks=[(3, LIMIT)],
    )
    panel(
        draw,
        (LEFT, 360, W - RIGHT, 600),
        xs,
        [([f["d"] * 1.0 for f in series["with"]["frames"]], WITH)],
        1,
        "d, the guard's strength of the effects (1 is the render, 0 is the input), with the guard. Seconds of drawn time along the bottom.",
    )
    for a in series["with"]["acts"]:
        x = LEFT + (W - RIGHT - LEFT) * a / 10
        draw.line([(x, 360), (x, 600)], fill=LIMIT, width=1)
        draw.text((x + 3, 362), f"act {a:.2f}", fill=LIMIT)
    image.save(HERE / "figure.png")


if __name__ == "__main__":
    main()
