"""Visual noise: fine grain lies over the whole view and changes all the time, like the static of an untuned
television, faint at first.

Built to https://effectindex.com/effects/geometry (its first level, visual noise) and docs/REFERENCES.md,
videos 1 and 5. The Effect Index has no entry of its own for it, so the name is a plain one. The grain is laid
on the sRGB-encoded values, as a number added to each channel.

Photosensitivity. The grain changes many times a second (`rate`, up to 60). Its grains are small, so that no
large part of the picture brightens and darkens together. Whether it stays within the limit on flashing has
not been measured, so `flicker` stays False.

Not built yet: grain that is stronger in dark areas, and grain that drifts or swarms. Here the grain is the
same strength everywhere and each pattern is new, with nothing carried from the one before.

How it works. The grain is made from whole-number arithmetic alone, so that a shader can later draw the very
same grain. `grain_hash` turns five whole numbers (a cell's column and row, the time step, the seed and a
stream number) into one unsigned 32-bit number, with every product wrapping round. A grain value is four of
those, scaled to a mean of 0 and a spread of 1. Every pixel of a cell has the same value. The time step is
`floor(seconds * rate)`, so the grain is the same for every frame inside one step.
"""

from __future__ import annotations

import numpy as np

from sensorium.effects import Effect, FrameInfo, Param, register

_M1, _M2, _M3, _M4, _M5 = (np.uint32(v) for v in (0x9E3779B1, 0x85EBCA77, 0xC2B2AE3D, 0x27D4EB2F, 0x165667B1))
_F1, _F2 = np.uint32(0x7FEB352D), np.uint32(0x846CA68B)
_S15, _S16 = np.uint32(15), np.uint32(16)

# The streams: the grey grain, then the red, green and blue grain. Each takes four numbers from the hash.
GREY, RED, GREEN, BLUE = 0, 4, 8, 12


def grain_hash(cx, cy, n, seed, k) -> np.ndarray:
    """The 32-bit number for each cell. All arithmetic is on unsigned 32-bit numbers and wraps round."""
    with np.errstate(over="ignore"):
        h = (
            np.asarray(cx, np.uint32) * _M1
            ^ np.asarray(cy, np.uint32) * _M2
            ^ np.uint32(int(n) & 0xFFFFFFFF) * _M3
            ^ np.uint32(seed) * _M4
            ^ np.uint32(k) * _M5
        )
        h ^= h >> _S16
        h = h * _F1
        h ^= h >> _S15
        h = h * _F2
        h ^= h >> _S16
    return h


def grain_value(cx, cy, n, seed, k) -> np.ndarray:
    """One grain value for each cell: a mean of 0 and a spread of 1."""
    total = sum(grain_hash(cx, cy, n, seed, k + j).astype(np.float64) / 2.0**32 for j in range(4))
    return (total - 2.0) * np.sqrt(3.0)


# The coarsest grain a profile may ask for. Coarser grain makes whole patches of the picture brighten and darken
# together: at 0.02 of the height and the strongest amount, nearly every block of a 32 by 18 grid flashed about
# seven times a second, measured on 2026-12-01. At 0.005 no block reaches three (tests/test_visual_noise.py).
MAX_SIZE = 0.005


def time_step(seconds: float, rate: float) -> int:
    """Which grain pattern a moment has: the count of whole steps of 1 / rate that have passed. Frame times
    are fractions that do not come out exactly, so a frame meant to start a step can land a hair before it
    (frame 123 at 30 a second gave step 122). The small allowance puts it where it belongs."""
    return int(np.floor(seconds * rate + 1e-6))


@register
class VisualNoise(Effect):
    name = "visual-noise"
    index_entry = False
    built_to = "https://effectindex.com/effects/geometry (its first level, visual noise) and docs/REFERENCES.md, videos 1 and 5"
    summary = "Fine grain lies over the whole picture and is new many times a second, like the static of an untuned television."
    params = (
        Param(
            "amount",
            0.0,
            0.3,
            0.0,
            "The spread of the grain, in sRGB-encoded units. At 0 there is none. At 0.1 a flat grey of 0.5 "
            "varies by about a tenth of the way from black to white.",
            strength=True,
        ),
        Param(
            "size",
            0.001,
            MAX_SIZE,
            0.004,
            "The width of one grain as a fraction of the frame's height, and never under one pixel. A "
            "higher value gives coarser grain. It changes nothing while amount is 0.",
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
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        amount = values["amount"]
        if amount == 0.0:
            return frame
        height, width = frame.shape[:2]
        cell = max(1, round(values["size"] * height))
        n = time_step(info.seconds, values["rate"])
        # One value per cell, then read out at every pixel. The last cell of a row or column may be cut short.
        cx, cy = np.arange(-(-width // cell))[None, :], np.arange(-(-height // cell))[:, None]
        rows, columns = (np.arange(height) // cell)[:, None], (np.arange(width) // cell)[None, :]

        def grain_of(k):
            return grain_value(cx, cy, n, self.seed, k)[rows, columns]

        colour = values["colour"]
        grain = np.zeros((height, width, 1))
        if colour < 1.0:
            grain = grain + (1.0 - colour) * grain_of(GREY)[..., None]
        if colour > 0.0:
            grain = grain + colour * np.stack([grain_of(k) for k in (RED, GREEN, BLUE)], axis=-1)
        return np.clip(frame + amount * grain, 0.0, 1.0)
