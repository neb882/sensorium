"""Auditory enhancement: the clip's own sound made clearer, warmer and wider.

Built to https://effectindex.com/effects/auditory-enhancement. The entry says sounds seem sharper and more detailed,
that the layers of a scene and the direction each sound comes from are easier to tell apart, and that music is where it
is felt most. Much of that is attention, which a file cannot carry. Three plain moves on the sound stand for the part a
file can carry, all guessed: the entry names none of them, and nobody has listened to them (order AU-17).

- A presence lift (`bright`): the band from 2 to 8 kHz, where the detail of speech, birdsong and leaves sits, is made
  louder, by up to +6 dB at 4 kHz and about +4 dB at 2 and at 8 kHz.
- A warmth lift (`warm`): the sound under 250 Hz is made louder, by up to +4 dB at the lowest notes and about +2.4 dB
  at 250 Hz, a gentle shelf.
- A wider stereo image (`wide`): the difference between the two channels (the side) is made louder, by up to +6 dB,
  and their sum (the middle) is left as it is, so that what is off to one side moves further out. A one-channel sound
  has no side and this move does nothing to it.

`amount` scales all three together, and `bright`, `warm` and `wide` say how much of each. With `amount` at 0 at every
sample the effect returns the very array it was given. No random numbers are taken, and every filter is steady: only
the mix of each filtered copy follows the parameters, so a parameter that moves over time moves no filter's corner.

Louder than the input. Each move raises some part of the sound and lowers none: the band copy and the shelf copy are
added in phase at their centres, and neither filter's response has a negative real part, so no frequency comes out
quieter. The level of a clip that has energy in those bands rises, and the loudness guard (`sensorium/sound/guard.py`)
takes it back down to the input's loudest window; the wider image makes one channel louder than either was, and the
guard's single-channel cap takes that back too. How much each move gives and the guard takes back on the test sounds and
on a real clip is in `docs/reports/AU-17.md`.

The arithmetic, for each channel, with every value read at its own sample `n` of a clip at `rate` samples a second:

    P = BAND(x)          a band-pass of two poles at 4000 Hz, Q = 2/3 (2 to 8 kHz): the cookbook's band-pass with a
                         peak of 0 dB, by the bilinear transform
    L = SHELF(x)         a one-pole low-pass at 250 Hz, by the bilinear transform with the corner pre-warped
    gp[n] = 10 ** (6 * amount[n] * bright[n] / 20) - 1
    gw[n] = 10 ** (4 * amount[n] * warm[n] / 20) - 1
    z[n]  = x[n] + gp[n] * P[n] + gw[n] * L[n]

and then, for two channels only, with `z0` and `z1` the two:

    m = (z0 + z1) / 2,  s = (z0 - z1) / 2 * 10 ** (6 * amount * wide / 20)
    y0 = m + s,  y1 = m - s

A sound of more than two channels gets the presence and the warmth on each, and no widening.

Each filter is `y[i] = b0 * x[i] + b1 * x[i-1] + b2 * x[i-2] - a1 * y[i-1] - a2 * y[i-2]`, with silence before the
start. The presence lift needs 8 kHz under half the rate, so at a rate of 16000 or below it does nothing; the warmth
needs 250 Hz under half the rate, so at 500 or below it does nothing. The page runs the same recurrences one sample at
a time (`web/lib/sound/auditory-enhancement.js`); here they run on whole pieces at once (`sensorium/sound/guard.py`,
`_poles`), which is the same recurrence to rounding.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.effects import Param
from sensorium.sound import SoundEffect, register_sound
from sensorium.sound.guard import _decays, _poles

# Samples worked at once. `apply` reads it when it is called, so that a test can set it. It changes a sample by rounding
# only (measured: 3e-16 between pieces of 65536 and of 1000), since the filters run a piece at a time in segments.
CHUNK = 65536

# The presence band: its centre, its edges and its largest lift. Guessed (order AU-17).
PRESENCE_CENTRE = 4000.0
PRESENCE_LOW = 2000.0
PRESENCE_HIGH = 8000.0
PRESENCE_DB = 6.0
# The warmth shelf: its corner and its largest lift. Guessed (order AU-17).
WARMTH_CORNER = 250.0
WARMTH_DB = 4.0
# The largest lift of the side signal. Guessed (order AU-17).
WIDTH_DB = 6.0


def presence_coefficients(rate: int) -> tuple[float, float, float, float, float] | None:
    """`(b0, b1, b2, a1, a2)` of the presence band, or None where 8 kHz is not under half the rate."""
    if rate <= 2 * PRESENCE_HIGH:
        return None
    w0 = 2.0 * math.pi * PRESENCE_CENTRE / rate
    q = PRESENCE_CENTRE / (PRESENCE_HIGH - PRESENCE_LOW)
    alpha = math.sin(w0) / (2.0 * q)
    a0 = 1.0 + alpha
    return alpha / a0, 0.0, -alpha / a0, -2.0 * math.cos(w0) / a0, (1.0 - alpha) / a0


def warmth_coefficients(rate: int) -> tuple[float, float, float, float, float] | None:
    """`(b0, b1, b2, a1, a2)` of the warmth shelf's low-pass, or None where 250 Hz is not under half the rate."""
    if rate <= 2 * WARMTH_CORNER:
        return None
    k = math.tan(math.pi * WARMTH_CORNER / rate)
    return k / (1.0 + k), k / (1.0 + k), 0.0, (k - 1.0) / (1.0 + k), 0.0


class Filter:
    """One filter of `(b0, b1, b2, a1, a2)` over every channel, with its state carried from one piece to the next."""

    def __init__(self, coefficients, channels: int):
        self.b0, self.b1, self.b2, self.a1, self.a2 = coefficients
        self.decays = _decays(self.a1, self.a2)
        self.x1 = self.x2 = self.y1 = self.y2 = np.zeros(channels)

    def __call__(self, piece: np.ndarray) -> np.ndarray:
        joined = np.concatenate([self.x2[None], self.x1[None], piece])
        v = self.b0 * joined[2:] + self.b1 * joined[1:-1] + self.b2 * joined[:-2]
        self.x1, self.x2 = joined[-1].copy(), joined[-2].copy()
        y = _poles(v, self.a1, self.a2, (self.y1, self.y2), self.decays)
        self.y1, self.y2 = y[-1].copy(), (y[-2].copy() if len(y) > 1 else self.y1)
        return y


@register_sound
class AuditoryEnhancement(SoundEffect):
    name = "auditory-enhancement"
    title = "Clearer, warmer, wider sound"
    summary = "Lifts the clip's presence band and its lowest notes and widens its stereo image."
    params = (
        Param(
            "amount",
            0.0,
            1.0,
            0.0,
            "How far each of the three moves goes. At 1 the presence band is up to 6 dB louder at 4 kHz, the lowest "
            "notes up to 4 dB louder, and the side of a stereo sound up to 6 dB louder, each scaled by its own "
            "parameter. The loudness guard takes back what passes the input's loudest. Standing: guessed.",
            strength=True,
        ),
        Param(
            "bright",
            0.0,
            1.0,
            1.0,
            "How much of the presence lift: the band from 2 to 8 kHz made louder, by `6 * amount * bright` dB at "
            "4 kHz and about two thirds of that in dB at 2 and 8 kHz. Nothing at a sample rate of 16000 or below. "
            "Standing: guessed.",
        ),
        Param(
            "warm",
            0.0,
            1.0,
            1.0,
            "How much of the warmth lift: the sound under 250 Hz made louder, by `4 * amount * warm` dB at the lowest "
            "notes and about 60 percent of that in dB at 250 Hz. Standing: guessed.",
        ),
        Param(
            "wide",
            0.0,
            1.0,
            1.0,
            "How much wider the stereo image: the difference between the two channels made louder by "
            "`6 * amount * wide` dB, their sum left as it is. Nothing on a one-channel sound. Standing: guessed.",
        ),
    )

    def apply(self, samples, values):
        if self.off(values):
            return samples
        size, channels = samples.shape
        rate = self.context.rate
        step = int(CHUNK)
        presence = presence_coefficients(rate)
        warmth = warmth_coefficients(rate)
        band = Filter(presence, channels) if presence else None
        shelf = Filter(warmth, channels) if warmth else None
        out = np.empty_like(samples)
        for start in range(0, size, step):
            stop = min(start + step, size)
            x = np.asarray(samples[start:stop], dtype=np.float64)
            amount = values["amount"][start:stop]
            z = x.copy()
            if band is not None:
                gp = 10.0 ** (PRESENCE_DB * amount * values["bright"][start:stop] / 20.0) - 1.0
                z += gp[:, None] * band(x)
            if shelf is not None:
                gw = 10.0 ** (WARMTH_DB * amount * values["warm"][start:stop] / 20.0) - 1.0
                z += gw[:, None] * shelf(x)
            if channels == 2:
                gs = 10.0 ** (WIDTH_DB * amount * values["wide"][start:stop] / 20.0)
                m = (z[:, 0] + z[:, 1]) * 0.5
                s = (z[:, 0] - z[:, 1]) * 0.5 * gs
                z[:, 0] = m + s
                z[:, 1] = m - s
            out[start:stop] = z
        return out
