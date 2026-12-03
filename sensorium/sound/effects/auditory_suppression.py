"""Auditory suppression: sounds get quieter and duller.

Built to https://effectindex.com/effects/auditory-suppression. The entry says sounds seem farther off, quieter and
muffled. Two of those are built: the sound is turned down (`quieting`) and its high notes are taken out
(`muffling`). The target is a second model's account of the first reference video's ketamine state
(`docs/REFERENCES.md`, "What a second model saw and heard in video 1"), described by a second model and not
rated by anyone: the state's loudest moment is 4 dB under the opening's (measured from the file), the sound
turns duller from 02:27 and heavily muffled from 02:40 (by ear).

What it leaves out. The hollow, tube-like quality in the same account is a short swept echo, and the distance and
the longer time a call takes to die away in the reference's ketamine state are a room's echo: both are parts of
`auditory-distortion` (the comb and the room). This effect makes sound quieter and duller and adds no echo and no room. Nothing
here is louder than its input: a gain below 1 and an average of neighbouring samples cannot make any sample
larger than the input's largest.

The muffled copy is a gentle filter: two one-pole averaging steps in a row, so that the copy falls by 12 dB for
each doubling of frequency above `cutoff`. A steeper cut is not built yet.

The arithmetic, for each channel on its own, with every value read at its own sample `n`:

    a[n]  = 1 - exp(-2 * pi * cutoff[n] / rate)
    s1[n] = s1[n-1] + a[n] * (x[n]  - s1[n-1])        with s1[-1] = 0
    s2[n] = s2[n-1] + a[n] * (s1[n] - s2[n-1])        with s2[-1] = 0
    m[n]  = muffling[n] + (1 - muffling[n]) * blinks[n] * v[n]
    g[n]  = (1 - quieting[n]) * (1 - dip[n] * v[n])
    y[n]  = g[n] * ((1 - m[n]) * x[n] + m[n] * s2[n])

`v[n]` is how closed the picture's blinks hold the view at sample `n`, from 0 (open) to 1 (black): the closedness of
the profile's `blinks` effect times its `closed` (`SoundContext.view`, `sensorium.effects.blinks.view_closed`, order
AU-13). Where the profile has no `blinks` effect it is 0 throughout, and `blinks` and `dip` change nothing. They are
built to the first reference video (`docs/SOUND.md`): its deliriant state muffles suddenly in its bursts, and its
alcohol state drops 6 to 12 dB while the view is dark, described by a second model. Both only take sound away: `m`
stays from 0 to 1 and `g` from 0 to 1.

It is worked sample by sample in float64, in that order, so that the page's version can run the same four lines.
The clip is worked in pieces of `CHUNK` samples with `s1` and `s2` carried from one piece to the next, so that no
list of a whole clip's samples is made. The size of a piece changes no sample.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.effects import Param
from sensorium.sound import SoundEffect, register_sound

# Samples worked at once. `apply` reads it when it is called, so that a test can set it. It changes no sample.
CHUNK = 65536


def _filter(x: np.ndarray, a: np.ndarray, state: list[float]) -> np.ndarray:
    """The two averaging steps over one channel's piece, with `state` (`s1`, `s2`) carried in and out."""
    s1, s2 = state
    out = []
    append = out.append
    for xn, an in zip(x.tolist(), a.tolist()):
        s1 += an * (xn - s1)
        s2 += an * (s1 - s2)
        append(s2)
    state[0], state[1] = s1, s2
    return np.array(out, dtype=np.float64)


@register_sound
class AuditorySuppression(SoundEffect):
    name = "auditory-suppression"
    title = "Muffled, quieter sound"
    summary = "Takes out the high notes and turns the sound down."
    params = (
        Param(
            "muffling",
            0.0,
            1.0,
            0.0,
            "Replaces more of the sound by a copy with its high notes taken out. At 1 only that copy is left. "
            "The copy is two averaging steps in a row: 6 dB down at `cutoff`, 3 dB down at about 0.64 times it, and "
            "12 dB lower for each doubling of frequency above it. A steeper cut is not built yet. Standing: guessed.",
            strength=True,
        ),
        Param(
            "quieting",
            0.0,
            1.0,
            0.0,
            "Turns the sound down: it is multiplied by 1 minus this. At 1 it is silence. A value of 0.369 is 4 dB "
            "down, the figure measured from the first reference video's ketamine state by a second model. "
            "Standing: guessed.",
            strength=True,
        ),
        Param(
            "cutoff",
            200.0,
            8000.0,
            1500.0,
            "In Hz. Lets more high notes through the muffled copy. It is the filter's own corner: the copy is 6 dB "
            "down at this frequency, 3 dB down at about 0.64 times it, and falls by 12 dB for each doubling above "
            "it. It changes nothing while `muffling` is 0. An earlier description of the same video puts the "
            "ketamine state's cut at about 1.5 to 3 kHz, by ear. Standing: guessed.",
        ),
        Param(
            "blinks",
            0.0,
            1.0,
            0.0,
            "While the picture's blinks close the view, the muffling moves toward full by this times how closed the "
            "view is (the blink's closedness times its `closed`). It does nothing in a profile with no `blinks` effect. "
            "Built to the first reference video's deliriant state, which muffles suddenly in its bursts (docs/SOUND.md, "
            "described). Standing: guessed.",
            strength=True,
        ),
        Param(
            "dip",
            0.0,
            1.0,
            0.0,
            "While the picture's blinks close the view, the sound is turned down by this times how closed the view is: "
            "at 0.5 a fully closed view is 6 dB down, at 0.75 12 dB. It does nothing in a profile with no `blinks` "
            "effect. Built to the first reference video's alcohol state, which drops 6 to 12 dB while the view is dark "
            "(docs/SOUND.md, described). Standing: guessed.",
            strength=True,
        ),
    )

    def apply(self, samples, values):
        if self.off(values):
            return samples
        size, channels = samples.shape
        rate = self.context.rate
        step = int(CHUNK)
        out = np.empty_like(samples)
        states = [[0.0, 0.0] for _ in range(channels)]
        view = self.context.view
        for start in range(0, size, step):
            stop = min(start + step, size)
            a = 1.0 - np.exp(-2.0 * math.pi * values["cutoff"][start:stop] / rate)
            m = values["muffling"][start:stop, None]
            g = 1.0 - values["quieting"][start:stop, None]
            if view is not None:
                v = view[start:stop, None]
                m = m + (1.0 - m) * values["blinks"][start:stop, None] * v
                g = g * (1.0 - values["dip"][start:stop, None] * v)
            x = samples[start:stop]
            copy = np.stack([_filter(x[:, c], a, states[c]) for c in range(channels)], axis=1)
            out[start:stop] = g * ((1.0 - m) * x + m * copy)
        return out
