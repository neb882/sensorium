"""Pulse: the clip's own sound throbs.

The Effect Index has no entry for a sound that throbs. `auditory-distortion`'s entry
(https://effectindex.com/effects/auditory-distortion, read on 2026-12-03) speaks of echoes, murmurs, reverberation and a
wavering speed and pitch, not of a beat in the level, so this effect takes a plain name, `pulse`, with
`index_entry = False`. It is built to two things. The second model's account of the first reference video
(`docs/REFERENCES.md`, "What a second model saw and heard"): its lysergamide state's sound swells every 2.2 seconds and
its ketamine state's every 2.6, described by a second model and not rated by anyone. And the plan's bar for DMT and
ketamine (`docs/PLAN.md`, "The bar for each profile"): a pulsing that quickens, guessed. Nobody has listened to it.

What it does. The level of the whole sound rises and falls smoothly, `pace` times a second, by `pulse` of the way to
silence at each trough. With `wah`, a low-pass swept in step closes as the level falls and opens as it rises, so the
sound is dull in each trough and bright at each crest. At a slow pace it is a swell; from about 15 a second the beats
are too quick to hear one by one and the sound turns rough, a buzz over the scene, as any sound beaten that fast does.

The place in the beat follows the integral of `pace`, so that a pace that quickens or slows never jumps it: the level's
step from one sample to the next is never more than `pi * pulse * pace / rate`, its largest slope at a steady pace.

Never louder than the input. The gain is at most 1, and the low-pass's output is a mix of past samples with weights
none below 0 that add to at most 1, so no sample is larger than the input's largest and no window louder than the
input's loudest.

The arithmetic, for each channel, with every value read at its own sample `n` of a clip at `rate` samples a second:

    phase[0] = 0,  phase[n] = phase[n - 1] + pace[n - 1] / rate                in beats
    c[n]     = 0.5 - 0.5 * cos(2 * pi * phase[n])                              0 at a crest, 1 in a trough
    g[n]     = 1 - pulse[n] * c[n]
    f[n]     = 8000 * (300 / 8000) ** c[n]                                     the low-pass's corner, in Hz
    a[n]     = 1 - exp(-2 * pi * f[n] / rate)
    l[n]     = l[n - 1] + a[n] * (x[n] - l[n - 1])                             with l[-1] = 0
    y[n]     = g[n] * ((1 - wah[n]) * x[n] + wah[n] * l[n])

The sound starts at a crest. With `pulse` and `wah` both 0 at every sample the effect returns the very array it was
given. No random numbers are taken.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.effects import Param
from sensorium.sound import SoundEffect, register_sound
from sensorium.sound.effects.orbit import phases

# Samples worked at once. `apply` reads it when it is called, so that a test can set it. It changes no sample.
CHUNK = 65536
# The low-pass's corner at a crest and in a trough, in Hz. Guessed.
WAH_OPEN = 8000.0
WAH_SHUT = 300.0


def _low_pass(x: np.ndarray, a: np.ndarray, state: list[float]) -> np.ndarray:
    """One channel's piece through the one-pole low-pass, with its last value carried in `state`."""
    last = state[0]
    out = []
    append = out.append
    for xn, an in zip(x.tolist(), a.tolist()):
        last += an * (xn - last)
        append(last)
    state[0] = last
    return np.array(out, dtype=np.float64)


@register_sound
class Pulse(SoundEffect):
    name = "pulse"
    title = "Sound that throbs"
    index_entry = False
    built_to = (
        "A swell in the level every 2.2 to 2.6 seconds in the first reference video's lysergamide and ketamine states "
        "(docs/REFERENCES.md, described by a second model), and the plan's quickening pulse for DMT and ketamine "
        "(docs/PLAN.md, guessed). The Effect Index has no entry for it."
    )
    summary = "Makes the clip's sound rise and fall in level, with a low-pass that closes in each trough."
    params = (
        Param(
            "pulse",
            0.0,
            1.0,
            0.0,
            "How deep each trough is: the level falls to 1 minus this of the crest's. At 1 each trough is silence. "
            "Standing: guessed.",
            strength=True,
        ),
        Param(
            "pace",
            0.05,
            30.0,
            2.0,
            "Beats a second. The place in the beat follows the sum of this over time, so a curve or a wave that "
            "quickens it never makes a jump. Above about 15 a second the beats merge into a rough buzz. Standing: guessed.",
        ),
        Param(
            "wah",
            0.0,
            1.0,
            0.0,
            "How much of the sound goes through a low-pass that sweeps in step: open at 8 kHz at each crest, shut to "
            "300 Hz in each trough. At 1 only the low-passed sound is heard. Standing: guessed.",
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
        states = [[0.0] for _ in range(channels)]
        # Where `wah` is 0 at every sample the low-pass is not run: `y = g * x` exactly, as the formula gives.
        swept = bool(np.any(np.asarray(values["wah"]) != 0.0))
        phase = 0.0
        for start in range(0, size, step):
            stop = min(start + step, size)
            ph, phase = phases(values["pace"][start:stop], rate, phase)
            c = 0.5 - 0.5 * np.cos(2.0 * math.pi * ph)
            g = (1.0 - values["pulse"][start:stop] * c)[:, None]
            x = np.asarray(samples[start:stop], dtype=np.float64)
            if not swept:
                out[start:stop] = g * x
                continue
            a = 1.0 - np.exp(-2.0 * math.pi * (WAH_OPEN * (WAH_SHUT / WAH_OPEN) ** c) / rate)
            low = np.stack([_low_pass(x[:, ch], a, states[ch]) for ch in range(channels)], axis=1)
            w = values["wah"][start:stop][:, None]
            out[start:stop] = g * ((1.0 - w) * x + w * low)
        return out
