"""Makes the stills of docs/reports/FX-12.md and the table of the slide's place. Run from the repository root:

    uv run python docs/reports/FX-12/make_frames.py

Every picture is one of the repository's synthetic test pictures (`sensorium/synth.py`) through the effect or
through the profiles of the report. Nothing here shows a person. The slide's speed is the top of its range,
`MAX_SPEED`. The pictures were made again in round 2, when that fell to 0.0225, and in round 3, when it went back to
0.03 and the travel became a part of the fitted height: the strips, on a frame of 16 by 9, are then the bytes of
round 1.
"""

from __future__ import annotations

import json
import sys
import zlib
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))

from sensorium import synth  # noqa: E402
from sensorium.effects import Context, FrameInfo, get_effect  # noqa: E402
from sensorium.effects.nystagmus import MAX_SPEED, place  # noqa: E402
from sensorium.io import write_image  # noqa: E402
from sensorium.profile import load_profile, parse_profile  # noqa: E402
from sensorium.render import render  # noqa: E402

OUT = ROOT / "docs/reports/FX-12"
LABEL = 28


def labelled(picture: np.ndarray, lines: list[str]) -> np.ndarray:
    """The picture with a band of text under it."""
    height, width = picture.shape[:2]
    band = Image.new("RGB", (width, LABEL * len(lines) + 4), (255, 255, 255))
    draw = ImageDraw.Draw(band)
    for i, line in enumerate(lines):
        draw.text((3, 2 + i * LABEL), line, fill=(0, 0, 0))
    return np.vstack([picture, np.asarray(band)])


def row(cells: list[np.ndarray], gap: int = 6) -> np.ndarray:
    tallest = max(c.shape[0] for c in cells)
    padded = [np.vstack([c, np.full((tallest - c.shape[0], c.shape[1], 3), 255, np.uint8)]) for c in cells]
    spacer = np.full((tallest, gap, 3), 255, np.uint8)
    parts = []
    for c in padded:
        parts += [c, spacer]
    return np.hstack(parts[:-1])


def half(picture: np.ndarray) -> np.ndarray:
    """Half the size, by the mean of 2 by 2 pixels."""
    h, w = picture.shape[:2]
    return np.rint(picture.reshape(h // 2, 2, w // 2, 2, 3).astype(np.float64).mean(axis=(1, 3))).astype(np.uint8)


def strip(name: str, direction: float) -> None:
    """Frames 0 to 12 of the scene at 640 by 360 and 24 frames a second through the test profile at intensity 1,
    each half size, with its seconds and place under it, and a second row of how far each differs from the
    unmoved scene (four times as bright)."""
    data = json.loads((ROOT / "tests/profiles/nystagmus.json").read_text(encoding="utf8"))
    if direction:
        data["effects"][0]["params"]["direction"] = [[0, direction]]
    profile = parse_profile(data)
    scene = synth.scene(640, 360)
    frames = list(render([scene] * 13, profile, 1.0, fps=24.0))
    top, bottom = [], []
    for index, frame in enumerate(frames):
        seconds = index / 24.0
        where, own = place(seconds, MAX_SPEED, 2.0, 0.0, 0)
        top.append(labelled(half(frame), [f"frame {index}", f"{seconds:.4f} s", f"place {where:+.5f} H", f"= {where * 360:+.2f} px"]))
        difference = np.clip(np.abs(frame.astype(np.int32) - scene.astype(np.int32)) * 4, 0, 255).astype(np.uint8)
        bottom.append(half(difference))
    write_image(OUT / name, np.vstack([row(top), np.full((6, row(top).shape[1], 3), 255, np.uint8), row(bottom)]))


def crop_window(picture: np.ndarray, height: int = 48, width: int = 64) -> tuple[int, int]:
    """The top left of the window of the picture with the most edge in it, by the sum of absolute differences
    between neighbouring pixels along x. The same window is used for every exposure."""
    grey = picture.astype(np.float64).mean(axis=2)
    edge = np.abs(np.diff(grey, axis=1))[:, :]
    best, at = -1.0, (0, 0)
    for y in range(0, picture.shape[0] - height, 8):
        for x in range(0, picture.shape[1] - width - 1, 8):
            total = edge[y : y + height, x : x + width].sum()
            if total > best:
                best, at = total, (y, x)
    return at


def exposures(name: str, picture: np.ndarray) -> None:
    """The picture, then the effect's frame at 0 seconds, `speed` at the top of its range, with `exposure` 0, 0.05 and 0.2; whole,
    and one crop enlarged 4 times without smoothing."""
    height, width = picture.shape[:2]
    effect_class = get_effect("nystagmus")
    y0, x0 = crop_window(picture)
    wholes, crops = [], []
    versions = [("input", None)] + [(f"exposure {e}", e) for e in (0.0, 0.05, 0.2)]
    for label, exposure in versions:
        if exposure is None:
            out = picture
        else:
            effect = effect_class(Context(width, height, 24.0, np.random.default_rng(0)))
            values = {"speed": MAX_SPEED, "rate": 1.0, "direction": 0.0, "exposure": exposure, "unevenness": 0.0}
            out = np.rint(np.clip(effect.apply(picture.astype(np.float64) / 255.0, values, FrameInfo(0, 0.0)), 0, 1) * 255).astype(np.uint8)
        wholes.append(labelled(out, [label, f"speed {MAX_SPEED:g}, 0 s" if exposure is not None else "unchanged"]))
        crop = out[y0 : y0 + 48, x0 : x0 + 64]
        big = np.repeat(np.repeat(crop, 4, axis=0), 4, axis=1)
        crops.append(labelled(big, [f"{label}: crop x{4}", f"from ({x0}, {y0}), 64 by 48"]))
    top, bottom = row(wholes), row(crops)
    width_out = max(top.shape[1], bottom.shape[1])
    pad = lambda a: np.hstack([a, np.full((a.shape[0], width_out - a.shape[1], 3), 255, np.uint8)])
    write_image(OUT / name, np.vstack([pad(top), np.full((6, width_out, 3), 255, np.uint8), pad(bottom)]))


def place_table() -> str:
    """The place of the picture frame by frame over 3 seconds at 24 frames a second, in parts of the height."""
    stream = np.random.SeedSequence([0, 0, zlib.crc32(b"nystagmus")])
    seed = int(np.random.default_rng(stream).integers(0, 2**31))
    lines = [
        f"The unevenness 0.5 column uses seed {seed}, the one the renderer gives the effect first in a profile at its seed 0.",
        "",
        "| frame | seconds | rate 0.5 | rate 1 | rate 2 | rate 1, unevenness 0.5 |",
        "|---|---|---|---|---|---|",
    ]
    for index in range(72):
        seconds = index / 24.0
        cells = [
            place(seconds, MAX_SPEED, 0.5, 0.0, 0)[0],
            place(seconds, MAX_SPEED, 1.0, 0.0, 0)[0],
            place(seconds, MAX_SPEED, 2.0, 0.0, 0)[0],
            place(seconds, MAX_SPEED, 1.0, 0.5, seed)[0],
        ]
        lines.append(f"| {index} | {seconds:.4f} | " + " | ".join(f"{c:+.5f}" for c in cells) + " |")
    return "\n".join(lines) + "\n"


def wander_strip(name: str) -> None:
    """8 frames one second apart of the scene through the wander profile of tests/test_double_vision_wander.py."""
    sys.path.insert(0, str(ROOT / "tests"))
    from test_double_vision_wander import wander_profile  # the profile of the test itself

    profile = wander_profile()
    scene = synth.scene()
    frames = list(render([scene] * 8, profile, 1.0, fps=1.0))
    use = profile.effects[0]
    cells = []
    for second, frame in enumerate(frames):
        values = use.values(1.0, float(second), 1.0)
        cells.append(labelled(frame, [f"{second} s", f"separation {values['separation']:.3f}", f"angle {values['angle']:+.1f}"]))
    write_image(OUT / name, np.vstack([row(cells[:4]), np.full((6, row(cells[:4]).shape[1], 3), 255, np.uint8), row(cells[4:])]))


if __name__ == "__main__":
    strip("strip-direction-0.png", 0.0)
    strip("strip-direction-90.png", 90.0)
    exposures("exposures-scene.png", synth.scene())
    exposures("exposures-chart.png", synth.chart())
    (OUT / "place-table.md").write_text(place_table(), encoding="utf8")
    wander_strip("wander-strip.png")
