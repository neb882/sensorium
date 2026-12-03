"""Orbit: the clip's own sound circles the head.

The Effect Index has no entry for sound that moves round the listener. `auditory-distortion`'s entry
(https://effectindex.com/effects/auditory-distortion, read on 2026-12-03) speaks of echoes, murmurs, reverberation and
a wavering speed and pitch, and says nothing of where a sound is; `auditory-enhancement`'s speaks of telling a sound's
direction more easily, not of its moving. So this effect takes a plain name, `orbit`, with `index_entry = False`. It is
built to the plan's bar for LSD (`docs/PLAN.md`, "The bar for each profile": sounds that move round the head), which is
the main session's reading and guessed; no reference video is described as doing it. Nobody has listened to it.

What it does. The middle of the sound (the one channel of a mono clip, the mean of the two of a stereo clip) is moved
from ear to ear and back, once a turn: first to the right, then through the middle to the left, and back. The near ear
gets it louder and the far ear quieter, with the two ears' powers adding to what they were (the gain of each ear is the
square root of 1 plus or minus the place), and the far ear hears it a little later, by up to 0.6 milliseconds, about
the most a head gives. The side of a stereo clip (half the difference of its two channels) is left where it was. A mono
clip comes out with two channels.

Louder than the input in one ear. At the ends of a swing one ear has all the middle, 3 dB more than it had. The level of
both ears together stays the input's, and the loudness guard (`sensorium/sound/guard.py`) holds the louder ear to the
input's loudest single channel (`channel_cap`), so at `orbit` 1 the guard turns a mono clip down by up to about 3 dB
where it swings to an ear. The report of AU-17 says what it takes on the test sounds and on a real clip.

The place follows the integral of `turns`, so that a change of pace never jumps it. With every value read at its own
sample `n` of a clip at `rate` samples a second:

    phase[0] = 0,  phase[n] = phase[n - 1] + turns[n - 1] / rate             in turns
    p[n]     = orbit[n] * sin(2 * pi * phase[n])                              -1 is the left ear, +1 the right
    gl[n]    = sqrt(1 - p[n]),  gr[n] = sqrt(1 + p[n])
    dl[n]    = max(p[n], 0) * 0.0006 * rate,  dr[n] = max(-p[n], 0) * 0.0006 * rate    in samples
    m = x0, s = 0 for one channel;  m = (x0 + x1) / 2, s = (x0 - x1) / 2 for two
    y0[n]    = gl[n] * read(m, dl[n]) + s[n]
    y1[n]    = gr[n] * read(m, dr[n]) - s[n]

with `read(m, d) = (1 - f) * m[n - k] + f * m[n - k - 1]`, `k = floor(d)`, `f = d - k`, and silence before the start,
as `auditory-distortion` reads a delay. A sound of more than two channels has its first two moved and the rest kept.
With `orbit` at 0 at every sample the effect returns the very array it was given, of one channel if it had one; where
`orbit` is 0 at some samples only, a mono clip's two channels there are each exactly the input. No random numbers are
taken.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.effects import Param
from sensorium.sound import SoundEffect, register_sound

# Samples worked at once. `apply` reads it when it is called, so that a test can set it. It changes no sample.
CHUNK = 65536
# The far ear's largest delay, in seconds: about what a head gives (the order's figure, AU-17).
EAR_DELAY = 0.0006


def phases(turns: np.ndarray, rate: int, start: float = 0.0) -> tuple[np.ndarray, float]:
    """`phase[n]` for the samples of `turns`, from `start` at the first, and the phase after the last: `start` and then
    each `turns[n] / rate` added one at a time, in order (NumPy's `cumsum` adds in order, as the page's loop does)."""
    summed = np.cumsum(np.concatenate([[start], np.asarray(turns, dtype=np.float64) / rate]))
    return summed[:-1], float(summed[-1])


def middle_and_side(samples: np.ndarray, lo: int, stop: int) -> tuple[np.ndarray, np.ndarray]:
    """The middle `m` and the side `s` of the samples `lo` to `stop`, silence where `lo` is before the clip."""
    channels = samples.shape[1]
    m = np.zeros(stop - lo)
    s = np.zeros(stop - lo)
    first = max(lo, 0)
    x = np.asarray(samples[first:stop], dtype=np.float64)
    if channels == 1:
        m[first - lo :] = x[:, 0]
    else:
        m[first - lo :] = (x[:, 0] + x[:, 1]) * 0.5
        s[first - lo :] = (x[:, 0] - x[:, 1]) * 0.5
    return m, s


def read(m: np.ndarray, d: np.ndarray, before: int) -> np.ndarray:
    """`read(m, d)` at the `len(d)` samples that start at `m[before]`."""
    k = np.floor(d).astype(np.int64)
    f = d - k
    at = np.arange(len(d)) + before - k
    return (1.0 - f) * m[at] + f * m[at - 1]


@register_sound
class Orbit(SoundEffect):
    name = "orbit"
    title = "Sound that circles the head"
    index_entry = False
    built_to = (
        "Sound that moves round the head, the plan's bar for LSD (docs/PLAN.md): the main session's reading, guessed. "
        "The Effect Index has no entry for it."
    )
    summary = "Moves the clip's sound from ear to ear and back, as if it circled the head."
    widens = True
    params = (
        Param(
            "orbit",
            0.0,
            1.0,
            0.0,
            "How far the sound swings. At 1 it goes all the way into each ear in turn: the near ear gets all of the "
            "middle of the sound, 3 dB more than it had, and the far ear none, and hears it 0.6 ms later. A mono clip "
            "comes out with two channels. Standing: guessed.",
            strength=True,
        ),
        Param(
            "turns",
            0.02,
            0.5,
            0.1,
            "Turns a second: 0.1 is once round in 10 seconds. The place follows the sum of this over time, so a pace "
            "that changes never makes the sound jump. Standing: guessed.",
        ),
    )

    def apply(self, samples, values):
        if self.off(values):
            return samples
        size, channels = samples.shape
        rate = self.context.rate
        step = int(CHUNK)
        out = np.empty((size, max(2, channels)))
        if channels > 2:
            out[:, 2:] = samples[:, 2:]
        reach = int(math.ceil(EAR_DELAY * rate)) + 2  # samples looked back: the largest delay, and one more for the read
        phase = 0.0
        for start in range(0, size, step):
            stop = min(start + step, size)
            m, s = middle_and_side(samples, start - reach, stop)
            s = s[reach:]
            ph, phase = phases(values["turns"][start:stop], rate, phase)
            p = values["orbit"][start:stop] * np.sin(2.0 * math.pi * ph)
            gl = np.sqrt(1.0 - p)
            gr = np.sqrt(1.0 + p)
            dl = np.maximum(p, 0.0) * (EAR_DELAY * rate)
            dr = np.maximum(-p, 0.0) * (EAR_DELAY * rate)
            out[start:stop, 0] = gl * read(m, dl, reach) + s
            out[start:stop, 1] = gr * read(m, dr, reach) - s
        return out
