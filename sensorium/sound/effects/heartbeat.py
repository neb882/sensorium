"""A slow heartbeat: two low thumps, lub and dub, over and over, felt more than heard.

The Effect Index has no entry for it. Video 5 of the deliriant references has a slow heartbeat (`docs/SOUND.md`,
described by a second model). So it takes a plain name, `heartbeat`, and is marked `index_entry = False`. Nobody has
listened to what it makes. Every figure here is guessed.

Every sound is made here in code, by modal synthesis, as `knocks.py` makes a knock: a short impulse into a few damped
resonances. No recording is used.

How a beat is made:

- The lub is a raised sine of 25 milliseconds into two resonances: one between 38 and 55 Hz, and one 1.3 to 1.45 times
  it (so under 80 Hz), at 0.3 to 0.6 of its weight. Each falls by 60 dB in 0.12 to 0.2 seconds.
- The dub follows 0.22 to 0.28 seconds after the lub, at 0.5 to 0.7 of its strength: a raised sine of 18 milliseconds
  into one resonance between 50 and 72 Hz that falls by 60 dB in 0.08 to 0.14 seconds.
- These are drawn once for a render, from the hash: one heart. Each beat has its own strength, 0.9 to 1 of the
  heart's.
- The whole is then low-passed by the voices' wall (`auditory_hallucination.wall`) at 150 Hz. With the raised sines,
  which have little above 100 Hz, and the resonances, which fall above their own frequency, nothing is left above
  about 200 Hz that is within 40 dB of the thumps (tested at 250 Hz).

No held tone. Every resonance falls by 60 dB in at most 0.2 seconds, well before the next beat.

When. The first beat is at `u * 60 / rate` seconds. After a beat at `t` the next is `60 / rate * (1 + 0.04 *
(2 * u - 1))` seconds later, with `rate` read at `t`: it wavers by up to 4 percent beat to beat.

How loud. A beat alone at the heart's full strength is set so that its loudest 0.4 seconds (the guard's window) are at
a level of 1. Each beat is then at its own strength times `amount` times the clip's own level over the 3 seconds before
(`auditory_hallucination.clip_level`), or times the guard's quiet level (`QUIET_LEVEL`, -30 dB of full scale) where the
clip is quieter. It is the same in both ears. The loudness guard runs after this effect, as after every sound effect.

Repeatable, and made to be repeated in JavaScript. The effect takes one number, `seed`, from the stream the renderer
gives it, and nothing else from it. Every other number comes from the repository's whole-number hash: `u(a, b, n,
kind)` is `height(a, b, n, seed, kind) + 0.5`. The heart's draws are `u(j, 0, 0, 1)`, the first beat's time
`u(0, 0, 0, 2)`, beat `k`'s strength `u(0, k, 1, 2)` and its waver `u(1, k, 1, 2)`. Everything is drawn in seconds and
nothing at the rate's own samples, so a clip at 44100 and one at 48000 have the same beats.

Each resonance is the classic two-pole resonator of `knocks.ring` (`auditory_hallucination.resonate` with its pole held
still), fed `weight / F` of the impulse train, with the width `B = log(1000) / (pi * fall)`.

`rate` is read at each beat. `amount` is read at every sample.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from sensorium.effects import Param
from sensorium.sound import SoundEffect, register_sound
from sensorium.sound.effects.auditory_hallucination import between, clip_level, u, wall
from sensorium.sound.effects.knocks import loudest, pulse, ring
from sensorium.sound.guard import QUIET_LEVEL

# The lub's and the dub's impulses, in seconds.
LUB_PULSE, DUB_PULSE = 0.025, 0.018
# The low-pass after the resonances, in Hz.
CORNER = 150.0
# How far the time between beats wavers each way, as a part of it.
WAVER = 0.04
# The kinds of draw (the hash's last number).
HEART, BEAT = 1, 2


@dataclass(frozen=True)
class Heart:
    lub: tuple[tuple[float, float, float], ...]  # each resonance's frequency (Hz), fall of 60 dB (s) and weight
    dub: tuple[tuple[float, float, float], ...]
    gap: float  # seconds from lub to dub
    dub_strength: float


def heart(seed: int) -> Heart:
    def d(j):
        return float(u(j, 0, 0, seed, HEART))

    low = between(38.0, 55.0, d(0))
    return Heart(
        lub=((low, between(0.12, 0.2, d(1)), 1.0), (low * between(1.3, 1.45, d(2)), between(0.12, 0.2, d(3)), between(0.3, 0.6, d(4)))),
        dub=((between(50.0, 72.0, d(5)), between(0.08, 0.14, d(6)), 1.0),),
        gap=between(0.22, 0.28, d(7)),
        dub_strength=between(0.5, 0.7, d(8)),
    )


def beats(seed: int, seconds: float, read) -> list[tuple[float, float]]:
    """Each beat that starts in a clip of `seconds`: its time and its strength."""
    out = []
    t = float(u(0, 0, 0, seed, BEAT)) * 60.0 / float(read("rate", 0.0))
    k = 0
    while t < seconds:
        out.append((t, between(0.9, 1.0, float(u(0, k, 1, seed, BEAT)))))
        t += 60.0 / float(read("rate", t)) * (1.0 + WAVER * (2.0 * float(u(1, k, 1, seed, BEAT)) - 1.0))
        k += 1
    return out


def track(one: Heart, times: list[tuple[float, float]], size: int, rate: int) -> np.ndarray:
    """The heartbeat of `times` over `size` samples, before it is set to a level."""
    lubs, dubs = np.zeros(size), np.zeros(size)
    for into, length, after, scale in ((lubs, LUB_PULSE, 0.0, 1.0), (dubs, DUB_PULSE, one.gap, one.dub_strength)):
        shape = pulse(length, rate)
        for t, strength in times:
            first = round((t + after) * rate)
            if first < size:
                part = shape[: size - first]
                into[first : first + len(part)] += strength * scale * part
    return wall(ring(lubs, one.lub, rate) + ring(dubs, one.dub, rate), CORNER, rate)


def unit(one: Heart, rate: int) -> float:
    """The level over the loudest 0.4 seconds of one beat alone at full strength."""
    return loudest(track(one, [(0.0, 1.0)], round((one.gap + 1.0) * rate), rate), rate)


@register_sound
class Heartbeat(SoundEffect):
    name = "heartbeat"
    index_entry = False
    built_to = "The slow heartbeat of video 5 of the deliriant references (docs/SOUND.md, described by a second model)."
    title = "A slow heartbeat"
    summary = "Adds a slow heartbeat, two low thumps over and over, under the sound."
    params = (
        Param(
            "amount",
            0.0,
            1.0,
            0.0,
            "How loud the heartbeat is against the clip's own sound over the 3 seconds before: at 1 a beat's loudest "
            "0.4 seconds are about as loud as it. Over a clip quieter than the guard's quiet level (-30 dB of full "
            "scale) it is this times that level. Standing: guessed.",
            strength=True,
        ),
        Param(
            "rate",
            40.0,
            90.0,
            55.0,
            "Beats a minute, wavering by up to 4 percent from one beat to the next. Standing: guessed.",
        ),
    )

    def apply(self, samples, values):
        if self.off(values):
            return samples
        size, channels = samples.shape
        rate = self.context.rate
        seed = int(self.context.rng.integers(0, 2**32))

        def read(name: str, t: float) -> float:
            return float(values[name][min(size - 1, max(0, int(t * rate)))])

        one = heart(seed)
        sound = track(one, beats(seed, size / rate, read), size, rate) / unit(one, rate)
        level = np.asarray(values["amount"]) * np.maximum(clip_level(samples, rate), QUIET_LEVEL)
        out = np.array(samples, dtype=np.float64)
        out += (sound * level)[:, None]  # the same in every channel
        return out
