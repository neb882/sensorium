"""A tool, not a test: the fixed set of scenes every draft is looked at over.

    uv run python tools/scenes.py out/scenes [--intensity 1] [--seconds 9]

It writes five pictures of 640 by 360 into the folder and a file `jobs.json` beside them, which
`node tools/fx48_look.mjs out/scenes/jobs.json out/scenes/sheet.jpg` draws as one sheet: a row for each profile the
page lists, a column for each scene. A draft tuned over one scene can draw nothing over another (the deliriant draft
over a scene with no wall, 2026-12-06), and a sheet of every draft over every scene shows it at a glance. The idea of
a fixed set of scenes, indoors, outdoors and by night, is the EPFL visual snow simulator's.

The scenes are made from the two freely licensed pictures in `docs/images/` (their sources and licences are in
`docs/images/README.md`) and from code. No file comes from outside.

| Scene | What it is |
|---|---|
| `moss` | the moss photograph: lit, busy, no wall anywhere |
| `forest` | the forest frame: lit, open, a cloudy sky |
| `dusk` | the forest frame at 0.15 of its linear light |
| `night` | the moss photograph at 0.04 of its linear light |
| `room` | a lit room drawn in code: a flat wall, a floor of boards, a bright window, a door and a table |
"""

import argparse
import json
import pathlib

import numpy as np
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
WIDTH, HEIGHT = 640, 360
SCENES = ("moss", "forest", "dusk", "night", "room")


def to_linear(levels):
    s = levels.astype(np.float64) / 255.0
    return np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)


def to_levels(linear):
    s = np.where(linear <= 0.0031308, linear * 12.92, 1.055 * np.clip(linear, 0, 1) ** (1 / 2.4) - 0.055)
    return np.clip(np.rint(s * 255.0), 0, 255).astype(np.uint8)


def read(name):
    picture = Image.open(ROOT / "docs" / "images" / name).convert("RGB")
    assert picture.size == (WIDTH, HEIGHT), f"{name} is {picture.size}"
    return np.asarray(picture)


def dimmed(levels, share):
    """The picture with `share` of its linear light."""
    return to_levels(to_linear(levels) * share)


def room():
    """A lit room: a wall, a floor of boards, a window, a door and a table. Seeded, so it is the same every time."""
    picture = Image.new("RGB", (WIDTH, HEIGHT))
    draw = ImageDraw.Draw(picture)
    horizon = 236
    for y in range(horizon):  # the wall, a little darker toward the ceiling
        v = 150 + 30 * y // horizon
        draw.line([(0, y), (WIDTH, y)], fill=(v, v - 6, v - 18))
    for y in range(horizon, HEIGHT):  # the floor
        v = 78 + 30 * (y - horizon) // (HEIGHT - horizon)
        draw.line([(0, y), (WIDTH, y)], fill=(v, v - 14, v - 30))
    for x in range(-200, WIDTH + 200, 46):  # boards running toward the wall
        draw.line([(320 + (x - 320) * 0.45, horizon), (x, HEIGHT)], fill=(58, 44, 30), width=2)
    draw.rectangle([0, horizon - 5, WIDTH, horizon], fill=(96, 84, 66))  # the skirting
    draw.rectangle([68, 40, 196, 170], fill=(88, 76, 60))  # the window's frame
    draw.rectangle([76, 48, 188, 162], fill=(238, 240, 232))  # its light
    draw.line([(132, 48), (132, 162)], fill=(88, 76, 60), width=5)
    draw.line([(76, 105), (188, 105)], fill=(88, 76, 60), width=5)
    draw.rectangle([492, 58, 580, horizon - 5], fill=(104, 82, 58))  # the door
    draw.rectangle([502, 70, 570, 140], outline=(84, 64, 44), width=3)
    draw.ellipse([504, 150, 514, 160], fill=(196, 176, 110))
    draw.polygon([(250, 250), (430, 250), (452, 276), (228, 276)], fill=(120, 92, 62))  # the table's top
    for x in (238, 440, 262, 418):
        draw.rectangle([x, 276, x + 7, 336], fill=(84, 62, 40))
    levels = np.asarray(picture).astype(np.float64)
    grain = np.random.default_rng(20261206).normal(0.0, 2.0, (HEIGHT, WIDTH, 1))
    return np.clip(np.rint(levels + grain), 0, 255).astype(np.uint8)


def scenes():
    moss, forest = read("source.png"), read("forest.png")
    return {"moss": moss, "forest": forest, "dusk": dimmed(forest, 0.15), "night": dimmed(moss, 0.04), "room": room()}


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("folder")
    parser.add_argument("--intensity", type=float, default=1.0)
    parser.add_argument("--seconds", type=float, default=9.0)
    parser.add_argument("--width", type=int, default=384)
    args = parser.parse_args()
    folder = pathlib.Path(args.folder)
    folder.mkdir(parents=True, exist_ok=True)
    for name, levels in scenes().items():
        Image.fromarray(levels).save(folder / f"{name}.png")
    relative = folder.resolve().relative_to(ROOT)
    profiles = json.loads((ROOT / "web" / "profiles" / "index.json").read_text(encoding="utf-8"))
    rows = [
        {
            "label": f"{profile} at {args.intensity:g},",
            "cells": [
                {
                    "picture": f"{relative.as_posix()}/{name}.png",
                    "profile": f"web/profiles/{profile}.json",
                    "intensity": args.intensity,
                    "seconds": args.seconds,
                    "label": name,
                }
                for name in SCENES
            ],
        }
        for profile in profiles
    ]
    jobs = {"width": args.width, "quality": 0.85, "rows": rows}
    (folder / "jobs.json").write_text(json.dumps(jobs, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {len(SCENES)} scenes and jobs.json into {folder}: {len(rows)} rows of {len(SCENES)}")


if __name__ == "__main__":
    main()
