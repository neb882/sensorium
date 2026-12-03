"""Visual noise: fine grain lies over the whole view and changes all the time, like the static of an untuned
television, faint at first.

Built to https://effectindex.com/effects/geometry (its first level, visual noise) and docs/REFERENCES.md,
videos 1 and 5. The Effect Index has no entry of its own for it, so the name is a plain one.

The grain is laid on in linear light, and it adds as much light as it takes away at every level (FX-38, fault 5 of
docs/EFFECTS.md, "Faults seen by a second model"). Until FX-38 it was a number added to each sRGB-encoded channel
and then held to 0 to 1: the grain below black was cut off and the grain above it kept, so the shadows were lifted
(the mean luminance of the photograph rose by 13 percent at `amount` 0.3, measured by a second model). Now each
channel's light `L` gets `a * g`. `g` is the grain (a mean of 0 and a spread of 1), held to `REACH` spreads either
way; the grain is symmetric about 0, so holding it both ways keeps its mean at 0. `a` is `amount` turned into linear
light at the pixel's own level (times the slope of the sRGB curve there), but never more than lets the pixel keep
`KEEP` of its light and `KEEP` of its room to white: `(1 - KEEP) * min(L, 1 - L) / REACH`. So the grain never reaches
black or white and is never cut off, black stays black and white stays white, and the grain is fainter in deep
shadows and bright highlights than in the middle tones. At a middle grey the grain is what it was up to `amount`
about 0.06; above that a grey of 0.5 has its grain held by the room below it. Why a pixel keeps a fifth of its light:
near black the sRGB curve is steep, so a grain that took a light pixel almost to black turned the page's small
differences of floating point into differences of 3 levels against this render (FX-38). Keeping a fifth holds the
slope from a pixel's level to where its grain takes it to a factor of about 2.5.

Photosensitivity. The grain changes many times a second (`rate`, up to 60), and each change is a new pattern.
Grain whose cells were drawn each on its own flashed: neighbouring cells often leaned the same way, so clumps of
them moved a block's mean light, and a new pattern moved it again. Each cell here is its own draw less the mean of
the 3 by 3 cells round it, so a cell that leans one way pulls its neighbours the other way and the clumps go. That
the grain then stays under the flash line is measured, not proved, and only on frames of 320 by 180 and over:
smaller frames hold too few cells in a block, and the two smallest measured go over the limit. The figures for
both are under `MAX_SIZE`, and nowhere else in this file. `flicker` stays False.

Static in patches (`patchy`, FX-23). Makers of deliriant videos lay patches of coarse coloured static over a dim
room (`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part B, videos 9, 12 and 15). At `patchy` 0 the
grain is everywhere, as it always was. At `patchy` 1 the grain's spread at each pixel, after the room of its level
has held it (`lay`), is multiplied by a smooth cloud from 0 to 1 (`cloud` in `sensorium/effects/visual_haze.py`), so that the static gathers in patches about 0.3
of the fitted height across with clear picture between them. The cloud drifts at a tenth of the fitted height a
second, in a direction set by the seed, and slides to a new pattern every ten seconds. It is drawn from the
lattice with the grain's own seed on streams of its own, so it takes no random number the effect did not take
before. The cloud only ever lowers the grain at a pixel. Before FX-38 the grain made a flat grey's light larger, so a
patch that drifted onto or off a block moved the block's light slowly, by up to about one swing of the flash count at
grey 0.5; since FX-38 the grain's mean light is the pixel's own. Measured before FX-38 (`tests/test_mist_and_patches.py`, `docs/reports/FX-23.md`): over the grain's own flat-grey clips the
worst block is no higher than without patches (1.0 a second either way), and on a pan of the photograph the same,
but a single grey clip can rise from 0 to 1.0.

Not built yet: grain that is stronger in dark areas, and grain that swarms. Each pattern of grain is new, with
nothing carried from the one before.

How it works. The grain is made from whole-number arithmetic alone, so that a shader can draw the very same
grain. `grain_hash` turns five whole numbers (a cell's column and row, the time step, the seed and a stream
number) into one unsigned 32-bit number, with every product wrapping round. A cell's draw is four of those,
scaled to a mean of 0 and a spread of 1 (`grain_value`). A cell's grain is its draw less the mean of the nine
draws of the 3 by 3 cells centred on it, divided by the square root of 8 / 9 to keep the spread at 1
(`grain_field`). Every pixel of a cell has the same grain. The cell is a part of the fitted height (`span` in
`sensorium/effects/nystagmus.py`), so a frame narrower than 16 by 9 gets finer grain. The time step is
`floor(seconds * rate)`, so the grain is the same for every frame inside one step.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.nystagmus import span
from sensorium.effects.visual_haze import GRAIN_CUTS, cloud
from sensorium.lattice import grain_hash, height as lattice_height

# The streams: the grey grain, then the red, green and blue grain. Each takes four numbers from the hash.
GREY, RED, GREEN, BLUE = 0, 4, 8, 12
# The patches: the cloud's two surfaces are streams 16 and 17 of the grain's seed, and stream 18 sets the way it
# drifts. PATCH is the larger surface's lattice step, DRIFT its speed and RENEW its patterns a second.
CLOUD, DIRECTION = 16, 18
PATCH, DRIFT, RENEW = 0.3, 0.1, 0.1


# How far the grain may reach, in spreads, either way: about one cell in a thousand reaches further and is held at
# it. And the part of its light, and of its room to white, that a pixel always keeps. FX-38.
REACH = 3.0
KEEP = 0.2


def srgb_slope(srgb: np.ndarray) -> np.ndarray:
    """How fast linear light grows with the sRGB-encoded value at `srgb`: the slope of `srgb_to_linear`."""
    srgb = np.asarray(srgb, dtype=np.float64)
    high = 2.4 / 1.055 * ((np.maximum(srgb, 0.04045) + 0.055) / 1.055) ** 1.4
    return np.where(srgb <= 0.04045, 1.0 / 12.92, high)


def lay(frame: np.ndarray, amount: float, grain: np.ndarray, share=1.0) -> np.ndarray:
    """`grain` laid on `frame` (sRGB-encoded) in linear light with a spread of `amount` sRGB units at each pixel's
    level, the grain held to REACH spreads and the spread to what leaves each channel KEEP of its light and of its
    room to white, and then the spread times `share`, the patches' cloud: a number or an array that broadcasts
    against the frame. The cloud scales the grain after the room has held it, so patches show at any amount."""
    light = srgb_to_linear(frame)
    room = (1.0 - KEEP) * np.minimum(light, 1.0 - light) / REACH
    spread = share * np.minimum(amount * srgb_slope(frame), room)
    return np.clip(linear_to_srgb(np.clip(light + spread * np.clip(grain, -REACH, REACH), 0.0, 1.0)), 0.0, 1.0)


def grain_value(cx, cy, n, seed, k) -> np.ndarray:
    """One draw for each cell: a mean of 0 and a spread of 1."""
    total = sum(grain_hash(cx, cy, n, seed, k + j).astype(np.float64) / 2.0**32 for j in range(4))
    return (total - 2.0) * np.sqrt(3.0)


def grain_field(columns: int, rows: int, n: int, seed: int, k: int) -> np.ndarray:
    """The grain of the cells 0 to `columns - 1` and 0 to `rows - 1`, rows by columns: each cell's draw less the
    mean of the draws of the 3 by 3 cells centred on it, itself included, divided by the square root of 8 / 9 so
    that the spread stays 1. The draws are read one cell beyond the frame on every side, so the edge needs no
    padding."""
    cx, cy = np.arange(-1, columns + 1)[None, :], np.arange(-1, rows + 1)[:, None]
    v = grain_value(cx, cy, n, seed, k)
    mean = sum(v[1 + dy : rows + 1 + dy, 1 + dx : columns + 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1)) / 9.0
    return (v[1:-1, 1:-1] - mean) / np.sqrt(8.0 / 9.0)


# The coarsest grain a profile may ask for. Coarser grain makes whole patches of the picture brighten and darken
# together: with each cell drawn on its own, at 0.02 of the height and the strongest amount, nearly every block of
# a 32 by 18 grid flashed about seven times a second (2026-12-01).
#
# Measured with the grain of FL-03 at the top of the ranges (amount 0.3, size 0.005, rate the frame rate), on flat
# greys, counted as `sensorium.flash` counts (tests/test_visual_noise.py, docs/reports/FL-03.md):
# - frames of 320 by 180, 535 by 301 and 180 by 320, greys 0.1, 0.5, 0.8 and 0.95, seeds 0 to 7, grey and
#   coloured grain, 24 and 60 frames a second: the worst block made at most 2.0 flashes a second;
# - smaller frames hold too few cells in a block. Greys 0.1, 0.5 and 0.8, seeds 0 to 7, grey and coloured grain,
#   the worst block in flashes a second at 24 and 60 frames a second: 64 by 36, 10.5 and 22.5; 160 by 90, 6.0
#   and 9.5; 213 by 120, 2.0 and 2.5; 267 by 150, 1.0 and 1.0. `sensorium render` refuses a clip over the limit,
#   so 64 by 36 and 160 by 90 are refused at these settings.
MAX_SIZE = 0.005


def time_step(seconds: float, rate: float) -> int:
    """Which grain pattern a moment has: the count of whole steps of 1 / rate that have passed. Frame times
    are fractions that do not come out exactly, so a frame meant to start a step can land a hair before it
    (frame 123 at 30 a second gave step 122). The small allowance puts it where it belongs."""
    return int(np.floor(seconds * rate + 1e-6))


@register
class VisualNoise(Effect):
    name = "visual-noise"
    title = "Grain"
    index_entry = False
    built_to = "https://effectindex.com/effects/geometry (its first level, visual noise) and docs/REFERENCES.md, videos 1 and 5"
    summary = "Fine grain lies over the whole picture and is new many times a second, like the static of an untuned television."
    params = (
        Param(
            "amount",
            0.0,
            0.3,
            0.0,
            "The spread of the grain, in sRGB-encoded units at a pixel's own level, laid on in linear light so "
            "that it adds as much light as it takes. At 0 there is none. At 0.05 a flat grey of 0.5 varies by "
            "about a twentieth of the way from black to white. Near black and near white the grain is held "
            "fainter, so that it neither lifts the shadows nor dims the highlights.",
            strength=True,
        ),
        Param(
            "size",
            0.001,
            MAX_SIZE,
            0.004,
            "The width of one grain as a fraction of the frame's fitted height (the height of the largest 16 by 9 "
            "frame that fits inside it), and never under one pixel. A higher value gives coarser grain. It "
            "changes nothing while amount is 0.",
        ),
        Param(
            "rate",
            1.0,
            60.0,
            24.0,
            "How many new grain patterns there are each second. A higher value gives faster static. It "
            "changes nothing while amount is 0 or in a still picture.",
            steady=True,
        ),
        Param(
            "colour",
            0.0,
            1.0,
            0.0,
            "At 0 the grain is grey, the same in red, green and blue. At 1 each of the three has grain of "
            "its own and the grain is coloured. It changes nothing while amount is 0.",
        ),
        Param(
            "patchy",
            0.0,
            1.0,
            0.0,
            "How much the grain gathers into patches. At 0 it is everywhere. At 1 its amount at each pixel is "
            "multiplied by a smooth cloud from 0 to 1 that drifts slowly, so that the static lies in patches about "
            "0.3 of the fitted height across with clear picture between them. It changes nothing while amount is 0.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))

    def patches(self, height: int, width: int, seconds: float) -> np.ndarray:
        """Where the grain is, 0 to 1: the cloud, moved DRIFT fitted heights a second in the seed's direction."""
        angle = 2.0 * np.pi * (float(lattice_height(0, 0, 0, self.seed, DIRECTION)) + 0.5)
        travel = DRIFT * seconds
        shift = (travel * np.cos(angle), travel * np.sin(angle))
        return cloud(height, width, PATCH, shift, RENEW * seconds, self.seed, CLOUD, GRAIN_CUTS)

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        amount = values["amount"]
        if amount == 0.0:
            return frame
        height, width = frame.shape[:2]
        cell = max(1, round(values["size"] * span(height, width)))
        n = time_step(info.seconds, values["rate"])
        # One value per cell, then read out at every pixel. The last cell of a row or column may be cut short.
        columns, rows = -(-width // cell), -(-height // cell)
        cell_row, cell_column = (np.arange(height) // cell)[:, None], (np.arange(width) // cell)[None, :]

        def grain_of(k):
            return grain_field(columns, rows, n, self.seed, k)[cell_row, cell_column]

        colour = values["colour"]
        grain = np.zeros((height, width, 1))
        if colour < 1.0:
            grain = grain + (1.0 - colour) * grain_of(GREY)[..., None]
        if colour > 0.0:
            grain = grain + colour * np.stack([grain_of(k) for k in (RED, GREEN, BLUE)], axis=-1)
        patchy = values["patchy"]
        if patchy == 0.0:
            return lay(frame, amount, grain)
        seconds = 0.0 if self.context.fps is None else info.seconds
        share = (1.0 - patchy) + patchy * self.patches(height, width, seconds)
        return lay(frame, amount, grain, share[..., None])
