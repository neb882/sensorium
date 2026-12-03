"""Auditory distortion, its first part: a swept comb puts a hollow, metallic ring over the sound.

Built to https://effectindex.com/effects/auditory-distortion. The entry says real sounds come altered: echoes and
murmurs trail after them, and their speed and pitch waver. This module builds one part of it, the comb: the sound is
mixed with a copy of itself that is fed back through a short delay, and the delay sweeps slowly, so that a ring of
evenly spaced notes slides up and down over whatever is heard. Four makers of replications put such a comb on a
scene's own sound (`docs/exchange/032-how-the-new-references-were-made.reply.md`), described and not rated by anyone.
Echoes, reverb and wavering pitch are not built yet.

No louder by itself. The copy that goes round the loop takes `1 - feedback` of the input and `feedback` of what came
round before, so that each combed sample is a mix of past input samples whose weights are none below 0 and add up to
at most 1. A tone at a peak of the comb comes out at its own size (a little under it where the delay falls between
samples), and no sample of the combed copy is larger than the input's largest. The output mixes the input and that
copy, so no sample of it is larger either. The loudness guard still runs on every changed sound
(`sensorium/sound/render.py`).

The arithmetic, for each channel on its own, with every value read at its own sample `n` of a clip at `rate` samples
a second:

    d[n] = max(1, delay[n] / 1000 * rate * (1 + sweep[n] * sin(2 * pi * speed[n] * n / rate)))
    k    = floor(d[n]),  f = d[n] - k
    back = (1 - f) * c[n - k] + f * c[n - k - 1]                with c[m] = 0 before the clip
    c[n] = (1 - feedback[n]) * x[n] + feedback[n] * back
    y[n] = (1 - mix[n]) * x[n] + mix[n] * c[n]

`speed` is the parameter `rate` (sweeps a second): the place in the sweep is it times the seconds of the sample, so
that two renders agree and a cut clip agrees with the whole one at the same seconds. The delay is in seconds, so a
clip at 44100 and one at 48000 get the same comb. A delay between samples is read by a straight-line mix of the two
samples beside it, and a delay is never under one sample (which only a low sample rate with a short, wide sweep
reaches).

For a steady delay of `d` samples, a tone of `w` radians a sample comes out multiplied by

    H(w) = (1 - mix) + mix * (1 - feedback) / (1 - feedback * exp(-i * w * k) * ((1 - f) + f * exp(-i * w)))

which is 1 at the peaks, where `w * d` is a whole number of turns, and `(1 - mix) + mix * (1 - feedback) / (1 +
feedback)` half way between them, for a whole `d`.

It is worked sample by sample in float64, in that order, so that the page's version could run the same lines. The
clip is worked in pieces of `CHUNK` samples, with the last combed samples carried from one piece to the next. The size
of a piece changes no sample.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.effects import Param
from sensorium.sound import SoundEffect, register_sound

# Samples worked at once. `apply` reads it when it is called, so that a test can set it. It changes no sample.
CHUNK = 65536

# The longest delay the ranges allow, in seconds: `delay` at its top and `sweep` at its top.
LONGEST = 15.0 / 1000.0 * (1.0 + 0.9)


def delays(delay: np.ndarray, sweep: np.ndarray, speed: np.ndarray, start: int, rate: int) -> np.ndarray:
    """The delay in samples at samples `start` onwards, one for each value given: never under 1."""
    n = np.arange(start, start + len(delay), dtype=np.float64)
    d = delay / 1000.0 * rate * (1.0 + sweep * np.sin(2.0 * math.pi * speed * n / rate))
    return np.maximum(d, 1.0)


def _comb(x: np.ndarray, g: np.ndarray, d: np.ndarray, history: list[float]) -> np.ndarray:
    """The combed copy `c` of one channel's piece. `history` holds the combed samples before the piece (zeros before
    the clip), at least as many as the longest delay and one more; the piece's are added to it."""
    buf = history
    base = len(buf)
    for i, (xn, gn, dn) in enumerate(zip(x.tolist(), g.tolist(), d.tolist())):
        k = int(dn)
        f = dn - k
        j = base + i - k
        back = (1.0 - f) * buf[j] + f * buf[j - 1]
        buf.append((1.0 - gn) * xn + gn * back)
    return np.array(buf[base:], dtype=np.float64)


@register_sound
class AuditoryDistortion(SoundEffect):
    name = "auditory-distortion"
    title = "A sweeping metallic ring"
    summary = "Puts a hollow, metallic ring over the sound that slides slowly up and down."
    params = (
        Param(
            "mix",
            0.0,
            1.0,
            0.0,
            "The share of the combed copy in the output: the strength of the ring. At 1 only the copy is heard. "
            "Standing: guessed.",
            strength=True,
        ),
        Param(
            "feedback",
            0.0,
            0.9,
            0.55,
            "How much of the delayed copy goes round the loop again. Higher rings longer and makes the notes of the "
            "ring narrower. The copy takes 1 minus this of the input, so a tone at a peak of the comb keeps its size "
            "and a tone half way between two peaks is cut most. It changes nothing while `mix` is 0. Standing: guessed.",
        ),
        Param(
            "delay",
            0.5,
            15.0,
            4.0,
            "In milliseconds: the middle of the sweep. The ring's notes are 1000 / delay Hz apart, so 4 milliseconds "
            "puts peaks at 250, 500, 750 Hz and on up. Standing: guessed.",
        ),
        Param(
            "sweep",
            0.0,
            0.9,
            0.6,
            "How far the delay moves each way, as a part of `delay`. At 0.6 the delay moves between 0.4 and 1.6 times "
            "`delay`. Standing: guessed.",
        ),
        Param(
            "rate",
            0.0,
            2.0,
            0.3,
            "Sweeps a second. The place in the sweep is this times the seconds of the sample, so two renders agree "
            "and a cut clip agrees with the whole one. At 0 the delay holds at `delay`. Standing: guessed.",
            steady=True,
        ),
    )

    def apply(self, samples, values):
        if self.off(values):
            return samples
        size, channels = samples.shape
        rate = self.context.rate
        step = int(CHUNK)
        keep = math.ceil(LONGEST * rate) + 2  # the combed samples the next piece can read back to
        out = np.empty_like(samples)
        histories = [[0.0] * keep for _ in range(channels)]
        for start in range(0, size, step):
            stop = min(start + step, size)
            d = delays(values["delay"][start:stop], values["sweep"][start:stop], values["rate"][start:stop], start, rate)
            g = values["feedback"][start:stop]
            m = values["mix"][start:stop, None]
            x = samples[start:stop]
            copy = np.stack([_comb(x[:, c], g, d, histories[c]) for c in range(channels)], axis=1)
            for c in range(channels):
                del histories[c][:-keep]
            out[start:stop] = (1.0 - m) * x + m * copy
        return out
