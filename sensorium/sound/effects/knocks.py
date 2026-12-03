"""Knocks and steps that nobody makes: now and then a short run of knocks, or a few footsteps, somewhere in the room.

The Effect Index has no entry of this name. It is a part of https://effectindex.com/effects/auditory-hallucination,
whose own example is a knock at the door when a visitor is due, and video 5 of the deliriant references has sudden
knocks (`docs/SOUND.md`, described by a second model). So it takes a plain name, `knocks`, and is marked
`index_entry = False`. Nobody has listened to what it makes. Every figure here is guessed.

Every sound is made here in code, by modal synthesis: a short impulse into a few damped resonances, as a struck door
or floor rings. No recording is used.

How an event is made:

- A knock is an impulse of 2 to 4 milliseconds into 3 to 8 resonances between 80 and 900 Hz, each falling by 60 dB in
  0.08 to 0.5 seconds. A run is 2 to 4 knocks, 0.15 to 0.35 seconds apart (each gap 0.9 to 1.1 times the run's own).
- A step is duller: an impulse of 8 to 15 milliseconds into 3 to 5 resonances between 50 and 300 Hz, each falling by
  60 dB in 0.03 to 0.12 seconds. A run is 3 to 6 steps, 0.42 to 0.6 seconds apart.
- The impulse is shaped noise: a raised sine over its length, times `1 + 0.5 * (2 * u - 1)` with `u` from the hash, so
  it pushes one way, as a blow does, and no two are the same. Each hit of a run strikes the same door or floor, at its
  own strength.
- Far is low-passed by the voices' wall (`auditory_hallucination.wall`): two averaging steps whose corner runs from
  500 Hz (`near` 0) to 8000 Hz (`near` 1). Each event is up to 0.2 nearer or farther than `near`, and has its own place
  between the ears.

No held tone. Every resonance falls by 60 dB in at most 0.5 seconds, so an event's sound is over 1 second after its
last hit, where it is cut off. Events start at least 4 seconds apart and a run lasts at most about 3 seconds, so two
never overlap.

When. The first event starts at `u * every` seconds. After event `k` at `t`, the next starts at
`t + 4 + (every - 4) * g`, with `g` half the sum of two waits drawn from an exponential (a gamma of shape 2 and mean
1), and `every` read at `t`. So events are on average `every` seconds apart and never under 4.

How loud. Each event is set so that its loudest 0.4 seconds (the guard's window) are at a level of 1, then multiplied
by `0.5 + 0.5 * near` (6 dB down when far off), by `amount` and by the clip's own level over the 3 seconds before
(`auditory_hallucination.clip_level`, the level of the guard: the root of the mean square over all channels), or by
the guard's quiet level (`QUIET_LEVEL`, -30 dB of full scale) where the clip is quieter. So at `amount` 1 a near
event's loudest 0.4 seconds are as loud as the clip. A knock's largest sample is well over its level, so the guard's
peak step can turn the whole sound down around it. The loudness guard runs after this effect, as after every sound
effect (`sensorium/sound/render.py`).

Repeatable, and made to be repeated in JavaScript. The effect takes one number, `seed`, from the stream the renderer
gives it, and nothing else from that stream. Every other number comes from the repository's whole-number hash
(`sensorium/lattice.py`): `u(a, b, n, kind)` is `height(a, b, n, seed, kind) + 0.5`, from 0 up to 1. The first
event's time is `u(0, 0, 0, 4)` and the gap after event `k` uses `u(1, k, 0, 4)` and `u(2, k, 0, 4)`. Event `k`'s own
draws are `u(j, k, 0, 1)`, its hits' gaps `u(i, k, 1, 2)` and strengths `u(i, k, 2, 2)`, its resonance `j`'s
frequency, fall and weight `u(j, k, 0, 3)`, `u(j, k, 1, 3)` and `u(j, k, 2, 3)`, and sample `s` of hit `i`'s impulse
`u(s, k, i, 64)`. Everything but the impulse's samples is drawn in seconds, so a clip at 44100 and one at 48000 have
events at the same seconds, of the same doors and floors.

Each resonance is the two-pole recurrence of `auditory_hallucination.resonate`, written out in that module's text,
with its pole held still: the classic resonator `y[n] = A x[n] + 2 r cos(t) y[n-1] - r**2 y[n-2]`, with
`r = exp(-pi * B / rate)`, `t = 2 * pi * F / rate` and `A = 1 - 2 r cos(t) + r**2`. Its sound falls by 60 dB in
`log(1000) / (pi * B)` seconds, so `B = log(1000) / (pi * fall)`. Resonance `j` is fed the impulse times
`weight / F`, which makes its ring about `weight` times the same size whatever its frequency.

`every`, `steps` and `near` are read at the start of each event. `amount` is read at every sample.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from sensorium.effects import Param
from sensorium.sound import SoundEffect, register_sound
from sensorium.sound.effects.auditory_hallucination import between, clip_level, resonate, u, wall
from sensorium.sound.guard import QUIET_LEVEL, block_length

# The shortest time between the starts of two events, in seconds.
SHORTEST = 4.0
# An event's sound runs this many seconds after its last hit, and is cut off there.
TAIL = 1.0
# An event's level is taken over its loudest window of this many seconds: the guard's.
WINDOW = 0.4
# An event's level at `near` 0, against `near` 1: 6 dB down.
FAR = 0.5
# How rough the impulse is: the share of noise in it.
ROUGH = 0.5
# The kinds of draw (the hash's last number).
EVENT, HIT, MODE, GAP, NOISE = 1, 2, 3, 4, 64


@dataclass(frozen=True)
class Event:
    """One run of knocks or of steps, in seconds."""

    number: int
    start: float
    step: bool
    hits: tuple[float, ...]  # each hit's time from the start
    strengths: tuple[float, ...]  # each hit's strength
    modes: tuple[tuple[float, float, float], ...]  # each resonance's frequency (Hz), fall of 60 dB (s) and weight
    impulse: float  # the impulse's length, in seconds
    side: float  # from -1 to 1
    near: float  # from 0 to 1


def gap_draw(seed: int, k: int) -> float:
    """Half the sum of two waits drawn from an exponential: a gamma of shape 2 and mean 1."""
    return -0.5 * (math.log1p(-float(u(1, k, 0, seed, GAP))) + math.log1p(-float(u(2, k, 0, seed, GAP))))


def event(seed: int, k: int, start: float, read) -> Event:
    """Event `k`, starting at `start` seconds. `read(name, t)` gives a parameter's value at `t` seconds."""

    def d(j):
        return float(u(j, k, 0, seed, EVENT))

    step = d(0) < float(read("steps", start))
    if step:
        count, pace = 3 + min(3, int(d(1) * 4)), between(0.42, 0.6, d(2))
        modes, low, high, falls = 3 + min(2, int(d(3) * 3)), 50.0, 300.0, (0.03, 0.12)
        impulse, strongest = between(0.008, 0.015, d(4)), (0.6, 1.0)
    else:
        count, pace = 2 + min(2, int(d(1) * 3)), between(0.15, 0.35, d(2))
        modes, low, high, falls = 3 + min(5, int(d(3) * 6)), 80.0, 900.0, (0.08, 0.5)
        impulse, strongest = between(0.002, 0.004, d(4)), (0.75, 1.0)
    each = np.arange(count)
    gaps = pace * between(0.9, 1.1, u(each, k, 1, seed, HIT))
    hits = np.concatenate([[0.0], np.cumsum(gaps[:-1])])
    strengths = between(*strongest, u(each, k, 2, seed, HIT))
    rings = []
    for j in range(modes):
        frequency = low * (high / low) ** float(u(j, k, 0, seed, MODE))
        fall = between(*falls, float(u(j, k, 1, seed, MODE)))
        weight = between(0.4, 1.0, float(u(j, k, 2, seed, MODE))) * (frequency / low) ** -0.5
        rings.append((frequency, fall, weight))
    return Event(
        number=k,
        start=start,
        step=step,
        hits=tuple(float(x) for x in hits),
        strengths=tuple(float(x) for x in strengths),
        modes=tuple(rings),
        impulse=impulse,
        side=between(-1.0, 1.0, d(5)),
        near=float(np.clip(float(read("near", start)) + between(-0.2, 0.2, d(6)), 0.0, 1.0)),
    )


def schedule(seed: int, seconds: float, read) -> list[Event]:
    """Every event that starts in a clip of `seconds`."""
    out = []
    t = float(u(0, 0, 0, seed, GAP)) * float(read("every", 0.0))
    k = 0
    while t < seconds:
        out.append(event(seed, k, t, read))
        every = max(SHORTEST, float(read("every", t)))
        t += SHORTEST + (every - SHORTEST) * gap_draw(seed, k)
        k += 1
    return out


def width(fall: float) -> float:
    """The width in Hz of a resonance whose sound falls by 60 dB in `fall` seconds."""
    return math.log(1000.0) / (math.pi * fall)


def ring(x: np.ndarray, modes, rate: int) -> np.ndarray:
    """`x` through each resonance `(frequency, fall, weight)` side by side, each fed `weight / frequency` of it."""
    size = block_length(rate)
    blocks = -(-len(x) // size)
    out = np.zeros(len(x))
    for frequency, fall, weight in modes:
        out += resonate(x * (weight / frequency), np.full(blocks, frequency), width(fall), size, rate)
    return out


def loudest(x: np.ndarray, rate: int) -> float:
    """The level of `x` over its loudest `WINDOW` seconds, with silence counted before and after it."""
    w = max(1, round(WINDOW * rate))
    total = np.concatenate([[0.0], np.cumsum(x * x)])
    if len(x) <= w:
        return math.sqrt(total[-1] / w)
    return math.sqrt(max(0.0, float(np.max(total[w:] - total[:-w]))) / w)


def pulse(seconds: float, rate: int) -> np.ndarray:
    """A raised sine over `seconds`: the shape of an impulse."""
    n = max(2, round(seconds * rate))
    return np.sin(math.pi * (np.arange(n) + 0.5) / n) ** 2


def event_sound(ev: Event, seed: int, rate: int) -> np.ndarray:
    """One event alone, its loudest 0.4 seconds at a level of `0.5 + 0.5 * near`, from its start to `TAIL` seconds
    after its last hit."""
    size = round((ev.hits[-1] + TAIL) * rate)
    x = np.zeros(size)
    shape = pulse(ev.impulse, rate)
    n = len(shape)
    for i, (at, strength) in enumerate(zip(ev.hits, ev.strengths)):
        first = round(at * rate)
        rough = 1.0 + ROUGH * (2.0 * u(np.arange(n), ev.number, i, seed, NOISE) - 1.0)
        x[first : first + n] += (strength * shape * rough)[: size - first]
    sound = wall(ring(x, ev.modes, rate), 500.0 * 16.0**ev.near, rate)
    level = loudest(sound, rate)
    if level > 0:
        sound = sound * ((FAR + (1.0 - FAR) * ev.near) / level)
    return sound


@register_sound
class Knocks(SoundEffect):
    name = "knocks"
    index_entry = False
    built_to = (
        "The Effect Index's own example of auditory-hallucination, a knock at the door when a visitor is due "
        "(https://effectindex.com/effects/auditory-hallucination), and the sudden knocks of video 5 of the deliriant "
        "references (docs/SOUND.md, described by a second model)."
    )
    title = "Knocks and steps that nobody makes"
    summary = "Now and then adds a short run of knocks, or a few footsteps, somewhere in the room."
    params = (
        Param(
            "amount",
            0.0,
            1.0,
            0.0,
            "How loud the knocks and steps are against the clip's own sound over the 3 seconds before: at 1 a near "
            "event's loudest 0.4 seconds are about as loud as it. Over a clip quieter than the guard's quiet level "
            "(-30 dB of full scale) they are this times that level. Standing: guessed.",
            strength=True,
        ),
        Param(
            "every",
            4.0,
            60.0,
            15.0,
            "The mean time between events, in seconds, uneven from one to the next and never under 4. Standing: "
            "guessed.",
        ),
        Param(
            "steps",
            0.0,
            1.0,
            0.3,
            "The share of events that are a few footsteps; the rest are a run of knocks. Standing: guessed.",
        ),
        Param(
            "near",
            0.0,
            1.0,
            0.3,
            "How near the events are: at 0 far off, muffled (high notes cut from 500 Hz) and 6 dB quieter, at 1 close "
            "(cut from 8000 Hz). Each event is a little nearer or farther than this. Standing: guessed.",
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

        bus = np.zeros((size, 2 if channels == 2 else 1))
        for ev in schedule(seed, size / rate, read):
            start = round(ev.start * rate)
            if start >= size:
                continue
            sound = event_sound(ev, seed, rate)[: size - start]
            stop = start + len(sound)
            if bus.shape[1] == 2:
                angle = (ev.side + 1.0) * math.pi / 4.0
                bus[start:stop, 0] += math.sqrt(2.0) * math.cos(angle) * sound
                bus[start:stop, 1] += math.sqrt(2.0) * math.sin(angle) * sound
            else:
                bus[start:stop, 0] += sound
        level = np.asarray(values["amount"]) * np.maximum(clip_level(samples, rate), QUIET_LEVEL)
        out = np.array(samples, dtype=np.float64)
        out += bus * level[:, None]  # one column is added to every channel
        return out
