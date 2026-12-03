"""The two pictures of the README that the Python renderer makes. Not part of the sensorium package.

usage: uv run python tools/readme_pictures.py [--out docs/images]

Reads `docs/images/source.png` (a photograph of a path through moss, CC0, the source in `docs/images/README.md`)
and writes, beside it:

- `effects.jpg`: the photograph unaltered, then through each effect that changes a still picture, one tile each,
  four tiles wide, each labelled with the effect's name and the setting used. The effects come from
  `all_effects()`, and `SETTINGS` below gives each one's setting for the picture. An effect with no entry makes
  the script stop. An entry of `None` says that the effect does nothing to a still picture (it needs earlier
  frames or time), and the script checks that it does not. An entry of `MotionOnly` says that the effect's motion
  needs time and that all a still picture shows of it is a faint softening; the script checks both halves of that.
- `profile.png`: the photograph through `web/profiles/ketamine.json` at intensity 0, 0.5 and 1.

Every render uses seed 0 and a still picture, and the files are written without a date, so running the script
twice gives the same bytes. The output is an approximation that nobody has rated.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from sensorium.effects import all_effects
from sensorium.io import read_image
from sensorium.profile import load_profile, parse_profile
from sensorium.render import render

ROOT = Path(__file__).resolve().parent.parent


class MotionOnly:
    """An effect that moves the picture over time and has nothing to move in a still, which is at 0 seconds. All
    it does to a still is a faint softening, set by the parameters in `aside`. The script checks that with those
    parameters at the values given the still is unchanged, and that with them at their defaults the change is
    under `LEAST_CHANGE`, too faint for a tile. Such an effect is left out of the grid and is seen in video only.

    A plain class and not a dataclass: the tests load this file without putting it in `sys.modules`, which a
    dataclass needs."""

    def __init__(self, aside: dict[str, float]):
        self.aside = dict(aside)

class InPlaces:
    """An effect that draws on a few parts of the picture and leaves the rest as it was (shapes over the scene). Its
    change spread over the whole picture is small however strong it is, so its tile is judged by the pixels it
    changes: at least `LEAST_SHARE` of the picture must change, and those pixels by `LEAST_CHANGE` levels or more on
    average. `setting` is the dict of parameter values, as for any other effect. A plain class, as `MotionOnly` is."""

    def __init__(self, setting: dict[str, float]):
        self.setting = dict(setting)


# The setting of each effect for the picture, chosen so that the change is plain at the tile's size and well
# below the top of the effect's range. A setting only names strength and character parameters; every other
# parameter keeps its default. `None` marks an effect that does nothing to a still picture.
SETTINGS: dict[str, dict[str, float] | MotionOnly | None] = {
    # A blink needs a clip: a still picture is open.
    "blinks": None,
    "brightness-alteration": {"stops": -1.5},
    "chromatic-aberration": {"spread": 0.02},
    "colour-enhancement": {"vividness": 1.5},
    "colour-shifting": {"amount": 0.35},
    "colour-suppression": {"greyness": 0.7, "darkening": 0.2},
    "contrast": {"amount": 1.0},
    "dark-edge": {"darkness": 0.9, "reach": 0.7},
    "double-vision": {"separation": 0.05, "angle": 20.0},
    "drifting": {"amount": 0.025, "smear": 0.02},
    "environmental-patterning": {"depth": 0.5},
    # A still is the middle of the first burst, when the blobs are at their darkest.
    "external-hallucination": InPlaces({"darkness": 0.85, "count": 8, "size": 0.15, "spread": 1.0}),
    # The stutter holds frames: a still picture has none to hold.
    "frame-rate-suppression": None,
    # A jolt needs a clip: a still picture stands in its own place.
    "jolts": None,
    "magnification": {"zoom": 0.3},
    # The slide needs time. At 0 seconds the picture stands in its own place, and `exposure` blurs it by under a pixel.
    "nystagmus": MotionOnly(aside={"exposure": 0.0}),
    "perspective-distortion": {"stretch": 0.12, "lean": 0.02, "keystone": 0.06},
    "recursion": {"amount": 1.0},
    "scene-mirroring": {"amount": 1.0, "reach": 0.6},
    # A still is the height of the first cycle, when the slices stand furthest apart.
    "scenery-slicing": {"shift": 0.06},
    "stepped-copies": {"reach": 0.1, "angle": 20.0, "solidity": 0.5},
    "symmetrical-texture-repetition": {"solidity": 0.9},
    "texture-liquidation": {"amount": 1.0, "radius": 0.015},
    "tracers": None,
    "visual-acuity-enhancement": {"amount": 1.0, "radius": 0.003},
    # FX-38 bent the reading of `blur` and `density`: these ask for the blur of 0.015 and the veil of 0.5 the tiles
    # always showed.
    "visual-acuity-suppression": {"blur": 0.033773},
    "visual-disconnection": {"distance": 0.5, "round": 0.6, "void": 0.06},
    "visual-haze": {"density": 0.74371},
    "visual-noise": {"amount": 0.2, "colour": 1.0},
}

# What an effect that changes a still must change it by, as the mean difference in levels over the picture.
LEAST_CHANGE = 4.0
# The part of the picture an effect marked `InPlaces` must change.
LEAST_SHARE = 0.02

TILE = (320, 180)       # one tile of effects.jpg
JPEG_QUALITY = 68
PROFILE_TILE = (400, 225)
GAP = 8
LABEL = 38              # the height of the words under a tile
BACKGROUND = (244, 244, 240)
INK = (30, 30, 30)
FONT_SIZE = 13


def font() -> ImageFont.FreeTypeFont:
    return ImageFont.load_default(size=FONT_SIZE)


def one_effect_profile(name: str, setting: dict[str, float]):
    """A profile of one effect whose named parameters run from their defaults at intensity 0 to the given values at
    intensity 1 (a strength parameter must start at its default)."""
    defaults = {p.name: p.default for p in all_effects()[name].params}
    params = {key: [[0, defaults[key]], [1, value]] for key, value in setting.items()}
    return parse_profile({
        "format": 1,
        "name": f"readme-{name}",
        "class": "test",
        "about": "One effect at one setting, for a picture in the README. It stands for no substance.",
        "effects": [{"effect": name, "standing": "guessed", "source": "Chosen to be plain to see.", "params": params}],
    })


def render_still(picture: np.ndarray, profile, intensity: float) -> np.ndarray:
    return next(render([picture], profile, intensity, seed=0, fps=None, allow_flicker=True))


def mean_change(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.abs(a.astype(np.int16) - b.astype(np.int16)).mean())


def setting_text(setting: dict[str, float]) -> str:
    return ", ".join(f"{key} {value:g}" for key, value in setting.items())


def check_table(effects: dict) -> None:
    missing = sorted(set(effects) - set(SETTINGS))
    if missing:
        raise SystemExit(
            f"readme_pictures.py: no setting in SETTINGS for {', '.join(missing)}. "
            "Add each one to the table in tools/readme_pictures.py: a dict of parameter values that makes "
            "the change plain on a still picture, or None if the effect does nothing to a still picture."
        )
    unknown = sorted(set(SETTINGS) - set(effects))
    if unknown:
        raise SystemExit(f"readme_pictures.py: SETTINGS names {', '.join(unknown)}, which is not an effect.")
    for name, setting in SETTINGS.items():
        if setting is None:
            continue
        params = {p.name: p for p in effects[name].params}
        values = setting.aside if isinstance(setting, MotionOnly) else setting.setting if isinstance(setting, InPlaces) else setting
        for key, value in values.items():
            if key not in params:
                raise SystemExit(f"readme_pictures.py: {name} has no parameter {key}.")
            if not params[key].low <= value <= params[key].high:
                raise SystemExit(f"readme_pictures.py: {name} {key} {value} is outside its range.")


def resized(picture: np.ndarray, size: tuple[int, int]) -> Image.Image:
    return Image.fromarray(picture, "RGB").resize(size, Image.LANCZOS)


def sheet(tiles: list[tuple[np.ndarray, str, str]], columns: int, size: tuple[int, int]) -> Image.Image:
    rows = -(-len(tiles) // columns)
    width = GAP + columns * (size[0] + GAP)
    height = GAP + rows * (size[1] + LABEL + GAP)
    image = Image.new("RGB", (width, height), BACKGROUND)
    draw = ImageDraw.Draw(image)
    text_font = font()
    for index, (picture, first, second) in enumerate(tiles):
        x = GAP + (index % columns) * (size[0] + GAP)
        y = GAP + (index // columns) * (size[1] + LABEL + GAP)
        image.paste(resized(picture, size), (x, y))
        draw.text((x, y + size[1] + 4), first, fill=INK, font=text_font)
        draw.text((x, y + size[1] + 4 + FONT_SIZE + 3), second, fill=(90, 90, 90), font=text_font)
    return image


def save(image: Image.Image, path: Path) -> None:
    """A PNG kept under 1 MB by reducing it to 256 colours (a fixed median-cut palette, no dithering), so that it is
    the same bytes every time."""
    reduced = image.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    reduced.save(path, format="PNG", optimize=True)


def save_jpeg(image: Image.Image, path: Path) -> None:
    """A JPEG under the repository's limit of 400,000 bytes for a new file (tests/test_file_sizes.py): 354,000 bytes
    at quality 80 with the colour at half size (4:2:0) on 2026-12-02, with seventeen tiles (417,000 at quality 85).
    With twenty tiles (FX-22) quality 80 gave 418,000 bytes and 76 gives 375,000. With twenty-four tiles (FX-32 and
    FX-33 merged together) quality 72 gave 404,861 bytes and 68 gives 374,245. The labels are dark on white, which the
    colour's size does not touch. The same bytes every time."""
    image.save(path, format="JPEG", quality=JPEG_QUALITY, subsampling=2, optimize=True)


def make_effects(source: np.ndarray, out: Path) -> list[str]:
    effects = all_effects()
    check_table(effects)
    tiles = [(source, "original", "the photograph, unaltered")]
    video_only = []
    for name in effects:  # all_effects() is sorted by name
        setting = SETTINGS[name]
        if setting is None:
            # It must really do nothing to a still, at the top of every strength parameter it has.
            top = {p.name: p.high for p in effects[name].params if p.strength}
            changed = render_still(source, one_effect_profile(name, top), 1.0)
            if mean_change(source, changed) != 0:
                raise SystemExit(f"readme_pictures.py: {name} is marked as doing nothing to a still, and it does. Give it a setting.")
            video_only.append(name)
            continue
        if isinstance(setting, MotionOnly):
            top = {p.name: p.high for p in effects[name].params if p.strength}
            at_rest = render_still(source, one_effect_profile(name, {**top, **setting.aside}), 1.0)
            if mean_change(source, at_rest) != 0:
                raise SystemExit(f"readme_pictures.py: {name} is marked as moving nothing in a still, and with {setting_text(setting.aside)} it still changes one. Give it a setting.")
            change = mean_change(source, render_still(source, one_effect_profile(name, top), 1.0))
            if change >= LEAST_CHANGE:
                raise SystemExit(f"readme_pictures.py: {name} is marked as too faint on a still for a tile, and it changes one by {change:.2f} levels on average, {LEAST_CHANGE} or more. Give it a setting.")
            video_only.append(name)
            continue
        if isinstance(setting, InPlaces):
            picture = render_still(source, one_effect_profile(name, setting.setting), 1.0)
            changed = np.any(picture != source, axis=-1)
            share = float(changed.mean())
            change = float(np.abs(picture[changed].astype(np.int16) - source[changed].astype(np.int16)).mean()) if share else 0.0
            if share < LEAST_SHARE or change < LEAST_CHANGE:
                raise SystemExit(f"readme_pictures.py: {name} at {setting_text(setting.setting)} changes {share:.3f} of the picture by {change:.2f} levels on average there, under {LEAST_SHARE} or {LEAST_CHANGE}. Raise its setting.")
            tiles.append((picture, name, setting_text(setting.setting)))
            continue
        picture = render_still(source, one_effect_profile(name, setting), 1.0)
        change = mean_change(source, picture)
        if change < LEAST_CHANGE:
            raise SystemExit(f"readme_pictures.py: {name} at {setting_text(setting)} changes the picture by {change:.2f} levels on average, under {LEAST_CHANGE}. Raise its setting.")
        tiles.append((picture, name, setting_text(setting)))
    save_jpeg(sheet(tiles, 4, TILE), out / "effects.jpg")
    return video_only


def make_profile(source: np.ndarray, out: Path) -> None:
    profile = load_profile(ROOT / "web" / "profiles" / "ketamine.json")
    tiles = []
    for intensity in (0.0, 0.5, 1.0):
        words = "the photograph, unaltered" if intensity == 0 else "first version of the profile"
        tiles.append((render_still(source, profile, intensity), f"ketamine profile, intensity {intensity:g}", words))
    save(sheet(tiles, 3, PROFILE_TILE), out / "profile.png")


def main() -> None:
    parser = argparse.ArgumentParser(description="Make the README's pictures that the Python renderer draws.")
    parser.add_argument("--out", default=str(ROOT / "docs" / "images"), help="the folder of source.png, and where the pictures go")
    args = parser.parse_args()
    out = Path(args.out)
    source = read_image(out / "source.png")
    video_only = make_effects(source, out)
    make_profile(source, out)
    print(f"wrote {out / 'effects.jpg'} and {out / 'profile.png'}")
    print(f"seen in video only: {', '.join(video_only) if video_only else 'none'}")


if __name__ == "__main__":
    sys.exit(main())
