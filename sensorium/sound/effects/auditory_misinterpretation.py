"""Auditory misinterpretation: now and then, for a phrase, the clip's own sound takes on the rhythm and vowels of speech.

Built to https://effectindex.com/effects/auditory-misinterpretation. The entry says a real sound is taken for a
different one for a moment, for instance noise heard as voices or music, and that it ends when the person notices
(`docs/SOUND.md`, described). Deliriant reports hear voices in fans, wind and running water. The voices of
`auditory-hallucination` are added on top of the scene; this effect makes the scene itself speak, by a vocoder: the
clip's own sound is the carrier, and the band levels of a phrase of the voices shape it. Where the clip is silent,
nothing speaks: only real sound can be misheard. Nobody has listened to what it makes. Every figure here is guessed.

How a phrase is made (order AU-14):

- The speech. A phrase of the voices of `auditory-hallucination` (`sensorium/sound/effects/auditory_hallucination.py`),
  made by its own functions: with `recorded` 1 grains of 60 to 150 ms cut at random from the four LibriVox readings and
  shuffled, so that no word survives (AU-08, `recorded_sound`); with `recorded` 0 a murmur made in code by formant
  synthesis (AU-05, `phrase_sound`). It is always a murmur, near (its wall's corner at 8000 Hz), and its level is 1
  over its length. Between them the share of phrases from the readings is `recorded`, drawn phrase by phrase.
- The bands. `bands` bands (the nearest whole number, 6 to 24), with edges spaced evenly in octaves from 150 to 6000 Hz.
  Each band is two two-pole band-passes in a row, centred on the band's middle (the square root of its edges' product)
  and as wide as the band: each pass is the voices' band-pass, `y = real(k z)`, `z[n] = p z[n-1] + x[n] - x[n-2]`, with
  `r = exp(-pi * width / rate)`, `p = r * exp(i * 2 * pi * centre / rate)` and `k = (1 - r**2) * p / (p - conj(p))`.
  The carrier's bands and the speech's bands are made by the same filters.
- The carrier. The clip's sound, each channel, split in two: below 150 Hz (`low`, the voices' wall, two averaging
  steps 6 dB down at 150 Hz) and the rest (`high`, the clip minus `low`). `high` is what speaks; `low`, the rumble under
  it, stays as it is. The carrier's filters start `LEAD` seconds before the phrase, so that they have settled when it
  starts; the speech's start with the phrase.
- Levels, in blocks of the guard's length (5 ms, `block_length`) from the phrase's first sample. A block's energy is the
  mean of its samples' squares (over all channels, for the carrier), and each block's energy is smoothed as the mean of
  its own and its two neighbours' (15 ms; one neighbour at the phrase's ends). For band `b` and block `j`: `S[b, j]` the
  speech's, `C[b, j]` the carrier's band, and `H[j]` the carrier's `high`.
- The shape. `M` is the mean over the phrase's blocks of the sum over bands of `S`: the speech's mean level. Band `b`'s
  target is `T[b, j] = S[b, j] / M * H[j]`, so that the bands together follow the speech's loudness about its mean, at
  the carrier's own level. Its gain is `g[b, j] = sqrt(T[b, j] / C[b, j])`, at most `MOST_GAIN` (24 dB), and 0 where
  `C` is 0: a band the carrier has nothing in stays silent.
- The shaped sound `v`, each channel, is the sum over bands of `g` times the carrier's band, with each gain running in
  a straight line between the middles of the blocks (`numpy.interp`). Its level is held to the carrier's own block by
  block: where `v`'s smoothed energy `V[j]` is above `H[j]`, `v` is turned down by `sqrt(H[j] / V[j])` (again in
  straight lines between the middles of blocks). It is never louder than what it replaces, and where the carrier is
  silent it is silent.
- The mix. Over the phrase, `out = clip + w * (low + v - clip)`, which is `clip - w * high + w * v`, with
  `w = amount * fade`: `fade` rises from 0 to 1 over the phrase's first `EDGE` seconds (80 ms) and falls back over its
  last (`sin**2`, as the voices' edges). So `amount` is how much of the phrase replaces the carrier. Outside a phrase
  the clip is as it was.

When. The first phrase starts at `u(0, 0, 0, 4) * every` seconds. Phrase `k` at `t` lasts `length` seconds times
`between(0.85, 1.15, u(0, k, 0, 1))`, held to 1 to 3 seconds. The next starts `length + PAUSE + max(0, every - length -
PAUSE) * g` later, with `g` half the sum of two waits drawn from an exponential (`u(1, k, 0, 4)` and `u(2, k, 0, 4)`,
a gamma of shape 2 and mean 1), as the knocks' gaps are (`knocks.py`). So phrases start on average `every` seconds
apart, never overlap, and each is followed by at least `PAUSE` (1 second) of the clip as it is. A phrase that runs past
the clip's end is cut there.

A phrase's speech. Its voice is `min(5, floor(u(1, k, 0, 1) * 6))` of the voices' six (`traits`), its number in the
voices' draws is `k`, and it is recorded when `u(2, k, 0, 1)` is under `recorded`. Its syllables (they shape a phrase
made in code; a recorded phrase uses only their sum) number `max(2, round(length * pace))`, `pace` its voice's, each
`between(0.7, 1.3, u(i, k, 0, 2))` scaled so that they add up to the phrase's length (Python's `sum`, one after another).

Repeatable, and made to be repeated in JavaScript (`web/lib/sound/auditory-misinterpretation.js`). The effect takes one
number, `seed`, from the stream the renderer gives it, and nothing else from that stream. Every other number comes from
the repository's whole-number hash (`sensorium/lattice.py`): `u(a, b, n, kind)` is `height(a, b, n, seed, kind) + 0.5`.
Everything is drawn in seconds, so a clip at 44100 and one at 48000 have their phrases at the same seconds.

`every`, `length`, `bands` and `recorded` are read at the start of each phrase. `amount` is read at every sample.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from sensorium.effects import Param
from sensorium.sound import SoundEffect, register_sound
from sensorium.sound.effects.auditory_hallucination import (
    DEEP_SHIFT,
    MOST,
    Phrase,
    phrase_sound,
    recorded_sound,
    recur,
    traits,
    u,
    wall,
)
from sensorium.sound.guard import block_length

# The bands' lowest and highest edges, in Hz.
LOWEST, HIGHEST = 150.0, 6000.0
# The fewest and most bands.
FEWEST_BANDS, MOST_BANDS = 6, 24
# The carrier below this (Hz) is its rumble, which stays as it is.
LOW_CORNER = 150.0
# The speech's wall: a near voice.
CORNER = 8000.0
# A phrase fades in and out over this many seconds.
EDGE = 0.08
# The carrier's filters start this many seconds before a phrase.
LEAD = 0.05
# A band's gain is at most this: 24 dB.
MOST_GAIN = 10.0 ** (24.0 / 20.0)
# At least this many seconds of the clip as it is after each phrase.
PAUSE = 1.0
# A phrase's length is `length` times a draw from 1 - SPREAD to 1 + SPREAD, held to SHORTEST to LONGEST seconds.
SPREAD = 0.15
SHORTEST, LONGEST = 1.0, 3.0
# The kinds of draw (the hash's last number).
EVENT, SYLLABLE, GAP = 1, 2, 4


@dataclass(frozen=True)
class Misheard:
    """One phrase, in seconds."""

    phrase: Phrase  # the voices' phrase whose speech shapes the carrier
    bands: int


def edges(count: int) -> np.ndarray:
    """The `count + 1` edges of `count` bands, evenly spaced in octaves from `LOWEST` to `HIGHEST`."""
    return LOWEST * (HIGHEST / LOWEST) ** (np.arange(count + 1) / count)


def gap_draw(seed: int, k: int) -> float:
    """Half the sum of two waits drawn from an exponential: a gamma of shape 2 and mean 1."""
    return -0.5 * (math.log1p(-float(u(1, k, 0, seed, GAP))) + math.log1p(-float(u(2, k, 0, seed, GAP))))


def schedule(seed: int, seconds: float, read) -> list[Misheard]:
    """Every phrase that starts in a clip of `seconds`. `read(name, t)` gives a parameter's value at `t` seconds."""
    voices = traits(seed)
    out = []
    t = float(u(0, 0, 0, seed, GAP)) * float(read("every", 0.0))
    k = 0
    while t < seconds:
        draw = float(u(0, k, 0, seed, EVENT))
        length = min(LONGEST, max(SHORTEST, float(read("length", t)) * (1.0 - SPREAD + 2.0 * SPREAD * draw)))
        voice = min(MOST - 1, int(float(u(1, k, 0, seed, EVENT)) * MOST))
        count = max(2, round(length * voices[voice].pace))
        raw = [0.7 + 0.6 * float(x) for x in u(np.arange(count), k, 0, seed, SYLLABLE)]
        total = sum(raw)
        phrase = Phrase(
            voice=voice,
            number=k,
            start=t,
            lengths=tuple(x * length / total for x in raw),
            whisper=False,
            corner=CORNER,
            side=0.0,
            recorded=float(u(2, k, 0, seed, EVENT)) < float(read("recorded", t)),
            deep=DEEP_SHIFT,
        )
        bands = min(MOST_BANDS, max(FEWEST_BANDS, round(float(read("bands", t)))))
        out.append(Misheard(phrase, bands))
        every = float(read("every", t))
        t += length + PAUSE + max(0.0, every - length - PAUSE) * gap_draw(seed, k)
        k += 1
    return out


def band_pass(x: np.ndarray, centre: float, width: float, rate: int) -> np.ndarray:
    """One two-pole band-pass: about 1 at `centre` Hz, 3 dB down `width / 2` either side, 0 at no frequency."""
    r = math.exp(-math.pi * width / rate)
    p = r * complex(math.cos(2.0 * math.pi * centre / rate), math.sin(2.0 * math.pi * centre / rate))
    k = (1.0 - r * r) * p / (p - p.conjugate())
    # The closed form of `recur` needs `abs(p) ** -size` under about 10**4.
    size = max(1, min(4096, int(9.2 * rate / (math.pi * width))))
    blocks = -(-len(x) // size)
    driven = x - np.concatenate([[0.0, 0.0], x[:-2]])
    return np.real(k * recur(driven, np.full(blocks, p), size))


def band(x: np.ndarray, low: float, high: float, rate: int) -> np.ndarray:
    """The band from `low` to `high` Hz: two band-passes in a row."""
    centre, width = math.sqrt(low * high), high - low
    return band_pass(band_pass(x, centre, width, rate), centre, width, rate)


def energies(x: np.ndarray, size: int) -> np.ndarray:
    """The mean of the squares of `x` (samples, or samples by channels) in each block of `size` samples from its first,
    the last over what there is, then each the mean of itself and its neighbours."""
    squares = x**2 if x.ndim == 1 else np.mean(x**2, axis=1)
    count = -(-len(squares) // size)
    padded = np.zeros(count * size)
    padded[: len(squares)] = squares
    sums = padded.reshape(count, size).sum(axis=1)
    lengths = np.full(count, float(size))
    lengths[-1] = len(squares) - (count - 1) * size
    raw = sums / lengths
    total = np.concatenate([[0.0], raw, [0.0]])
    each = np.arange(count)
    near = 1.0 + (each > 0) + (each < count - 1)
    return (total[:-2] + total[1:-1] + total[2:]) / near


def fade(size: int, rate: int) -> np.ndarray:
    """1 inside a phrase of `size` samples, rising from 0 over `EDGE` seconds at its start and falling to 0 at its end."""
    seconds = np.arange(size) / rate
    total = size / rate
    rise = np.clip(seconds / EDGE, 0.0, 1.0)
    fall = np.clip((total - seconds) / EDGE, 0.0, 1.0)
    return np.sin(0.5 * math.pi * np.minimum(rise, fall)) ** 2


def shaped(carrier: np.ndarray, high: np.ndarray, speech: np.ndarray, start: int, bands: int, rate: int) -> np.ndarray:
    """The shaped sound `v` over a phrase. `carrier` is the clip (samples by channels) from `start` samples before the
    phrase to its end, `high` its part above `LOW_CORNER` over the phrase alone, and `speech` the phrase's speech, as long
    as `high`. Returns `v`, as long as `high`, one column a channel."""
    size, channels = high.shape
    b = block_length(rate)
    middles = (np.arange(-(-size // b)) + 0.5) * b
    at = np.arange(size, dtype=np.float64)
    cut = edges(bands)
    parts, gains_s, gains_c = [], [], []
    for low, top in zip(cut[:-1], cut[1:]):
        lo, hi = float(low), float(top)
        part = np.stack([band(carrier[:, c], lo, hi, rate)[start:] for c in range(channels)], axis=1)
        parts.append(part)
        gains_c.append(energies(part, b))
        gains_s.append(energies(band(speech, lo, hi, rate), b))
    s = np.array(gains_s)
    c = np.array(gains_c)
    mean = float(np.mean(np.sum(s, axis=0)))
    out = np.zeros((size, channels))
    if mean <= 0.0:
        return out
    h = energies(high, b)
    target = s / mean * h[None, :]
    with np.errstate(divide="ignore", invalid="ignore"):
        gain = np.where(c > 0.0, np.minimum(MOST_GAIN, np.sqrt(target / np.where(c > 0.0, c, 1.0))), 0.0)
    for j, part in enumerate(parts):
        out += part * np.interp(at, middles, gain[j])[:, None]
    v = energies(out, b)
    with np.errstate(divide="ignore", invalid="ignore"):
        hold = np.where(v > h, np.sqrt(h / np.where(v > 0.0, v, 1.0)), 1.0)
    return out * np.interp(at, middles, hold)[:, None]


@register_sound
class AuditoryMisinterpretation(SoundEffect):
    name = "auditory-misinterpretation"
    title = "Sound heard as voices"
    summary = (
        "Now and then, for a phrase of 1 to 3 seconds, shapes the clip's own sound by the band levels of speech, so "
        "that wind or hum takes on its rhythm and vowels; where the clip is silent, nothing speaks."
    )
    params = (
        Param(
            "amount",
            0.0,
            1.0,
            0.0,
            "How much of a phrase replaces the clip's own sound above 150 Hz: at 1 all of it is the shaped sound, which "
            "is never louder than what it replaces, block by block. Standing: guessed.",
            strength=True,
        ),
        Param(
            "every",
            3.0,
            60.0,
            12.0,
            "The mean time between the starts of phrases, in seconds, uneven from one to the next; each phrase is "
            "followed by at least 1 second of the clip as it is. Standing: guessed.",
        ),
        Param(
            "length",
            1.0,
            3.0,
            2.0,
            "How long a phrase lasts, in seconds, each 0.85 to 1.15 times this and held to 1 to 3. It fades in and out "
            "over 80 ms. Standing: guessed.",
        ),
        Param(
            "bands",
            6.0,
            24.0,
            16.0,
            "How many bands, from 150 to 6000 Hz, the clip's sound is split into and each given the level of the same "
            "band of the speech (the nearest whole number). More bands give clearer vowels. Standing: guessed.",
        ),
        Param(
            "recorded",
            0.0,
            1.0,
            0.0,
            "The share of the phrases whose speech is cut from the recorded readings (grains of 60 to 150 ms, shuffled, "
            "so that no word survives); the rest are made in code. Standing: guessed.",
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

        voices = traits(seed)
        amount = np.asarray(values["amount"])
        out = np.array(samples, dtype=np.float64)
        lead = round(LEAD * rate)
        for heard in schedule(seed, size / rate, read):
            phrase = heard.phrase
            start = round(phrase.start * rate)
            if start >= size:
                continue
            if phrase.recorded:
                speech = recorded_sound(phrase, voices, seed, rate)
            else:
                speech = phrase_sound(phrase, voices[phrase.voice], seed, rate)
            stop = min(size, start + len(speech))
            first = max(0, start - lead)
            carrier = np.asarray(samples[first:stop], dtype=np.float64)
            low = np.stack([wall(carrier[:, c], LOW_CORNER, rate) for c in range(channels)], axis=1)
            high = (carrier - low)[start - first :]
            v = shaped(carrier, high, speech[: stop - start], start - first, heard.bands, rate)
            w = amount[start:stop] * fade(len(speech), rate)[: stop - start]
            out[start:stop] += w[:, None] * (v - high)
        return out
