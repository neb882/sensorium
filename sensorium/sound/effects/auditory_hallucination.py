"""Auditory hallucination, its voices: whispers and murmurs that nobody is speaking, with no words in them.

Built to https://effectindex.com/effects/auditory-hallucination. The entry says sounds are heard that nothing made:
voices, music, tones, pops and scraping. This module builds one part of it, the voices, of the external kind that sits
on a layer of its own beside the real sound. The deliriant references have such voices: garbled chattering and deep
mumbling (video 1), distant overlapping voices (video 4), muffled whispers (video 5) and garbled voices that are not
there (video 12), all described by a second model and none rated (`docs/SOUND.md`). Music, knocks, pops and tones are
not built yet.

A phrase is made in one of two ways. With `recorded` at 0, the default, every phrase is made here in code: no
recording, no word list and no text-to-speech, and the syllables are drawn at random, so they form no language. With
`recorded` above 0, that share of the phrases is made from LibriVox readings (AU-08, described next).

Voices from recordings (AU-08). Four LibriVox readings are in `web/sounds/voices/`, each credited in its `SOURCES.md`:
public domain, released by their readers, 30 seconds each, mono at 24000 a second. The first four voices each speak
from a different reader, the lowest voice from the lowest; a fifth and sixth from the reader nearest in pitch. A
recorded phrase is meant to keep no word, and nobody here has checked by ear that it keeps none:

- It is a run of grains, each 60 to 150 ms of the recording, cut at places drawn at random (not where the recording is
  quiet, which falls between words and would keep short words whole). No grain starts within 1 second of the
  previous grain's start in the same reading.
- A third of a whisper's grains and half of a murmur's are played backwards.
- The phrase is moved in pitch by resampling, by up to 3 semitones either way, drawn for the phrase; a deep murmur
  (its voice's drawn pitch under 120 Hz) by up to `deep` down (AU-12; 5 at its default). Its length in seconds is the
  length AU-05's schedule gives it.
- Each grain fades in and out over 8 ms (raised cosine), and the next starts as it fades out.
- A murmur plays the grains as recorded. A whisper is the same grains with their pitch taken away: over frames of
  20 ms every 10 ms, the spectral shape found by linear prediction (order 24 at 24000 a second) is laid on white
  noise from the hash, so the vowels stay and the voicing goes.
- Phrases, pauses, `talk`, the wall, the place between the ears and the level are as for a phrase made in code. The
  phrase is made at 24000 a second and read at the clip's rate along a straight line between samples.

A recorded phrase's draws: `u(0, voice, phrase, 128)` makes it recorded when under `recorded`, `u(1, voice, phrase,
128)` its shift in pitch, `u(g, voice, phrase, 160 + j)` grain `g`'s place, length and direction, and `u(s, voice,
phrase, 66)` its whisper's noise at sample `s` (at 24000 a second). `recorded` 0 gives AU-05's samples exactly.

Nearer and farther, phrase to phrase (AU-12, after reply 036's second difference: the references' voices swing from at
the ear to through a wall, where each voice here keeps one distance). With `vary` above 0, a phrase's nearness is its
voice's own, `near` plus the voice's `nearer`, plus `vary` times a draw from -1 to 1 made for the phrase, held to 0 to 1:
the draw is `2 * u(0, voice, phrase, 130) - 1`, on a stream that no other draw uses. At 0.4 one phrase can be at the
ear and the next through the wall. At `vary` 0 the sum is the same number as before, so every sound made before is
unchanged. Grains stay 60 to 150 ms: longer ones may let a word through, and nobody here can listen.

How a voice is made, as formant synthesis makes speech:

- A source. A whisper's source is noise. A murmur's is a pulse train at a low pitch (each voice its own, between 85 and
  220 Hz) that wavers and glides, with a little breath noise in it.
- Four formant resonators in a row shape the source: two-pole recurrences whose poles sit at the formant's frequency
  `F` and width `B`, with their coefficients worked out afresh every block of 5 milliseconds.
- The formants move between vowel-like targets drawn at random, one target a syllable, at about 3 to 6 syllables a
  second, and glide from one to the next. Between some syllables falls a short burst of band-passed noise like an s, a
  sh or a t.
- Phrases of about 1 to 4 seconds are parted by pauses.
- A far voice is low-passed and duller, as through a wall: two averaging steps whose corner runs from 500 Hz (far) to
  8000 Hz (near). A near one is clearer. Each voice has its own place between the ears.

No held tone. A murmur's pitch glides through each phrase, rises or falls with every syllable and wavers, so it never
holds one pitch for long. Its pulse train is a sum of harmonics with none above 4000 Hz (they fade out from 3400 Hz),
and the resonators only filter it, so its voiced sound has nothing above 4000 Hz; above that there is noise only.
[`docs/SOUND.md`: no effect adds a held high tone before a guard for such tones exists.]

How loud. While somebody speaks, the voices together are `amount` times the clip's own level over the 3 seconds before
(the level of `sensorium/sound/guard.py`: the root of the mean square over all channels). At 1 they are about as loud
as it, and at 0.2 about 14 dB under it. Where the clip is quieter than the guard's quiet level (`QUIET_LEVEL`, -30 dB
of full scale), that level is used, so over silence the voices are at `amount` times it. Each phrase is made at one
level over its own length, and where several voices speak at once they share that level. The loudness guard runs after
this effect, as after every sound effect (`sensorium/sound/render.py`).

Repeatable, and made to be repeated in JavaScript. The effect takes one number, `seed`, from the stream the renderer
gives it (a whole number below 2**32), and nothing else from that stream. Every other number comes from the
repository's whole-number hash (`sensorium/lattice.py`, which `web/lib/hash.js` mirrors): `u(a, b, n, kind)` is
`height(a, b, n, seed, kind) + 0.5`, from 0 up to 1. A voice's traits are `u(j, voice, 0, 1)` for its `j`-th trait, a
turn's draws `u(j, voice, turn, 2)`, a syllable's `u(i, voice, phrase, 16 + j)` for its `j`-th draw, a phrase's own
`u(0, voice, phrase, 16 + j)` with `j` from 20, and noise sample `s` of a phrase `2 * u(s, voice, phrase, 64 + stream)
- 1`. Everything but the noise is drawn in seconds. So the same clip, profile, intensity and seed give the same
samples, and a clip at 44100 and one at 48000 give the same phrases, syllables and pitches; their noise is drawn at
each rate's own samples, so the two are alike in level and not in samples.

The arithmetic, at `rate` samples a second, with `L = rate // 200` samples to a block (`block_length` of the guard):

    pulse train   phase[n] = phase[n-1] + 2 * pi * pitch[n] / rate             with phase[-1] = 0
                  x[n] = loud[n] * sum over h of a[h, n] * sin(h * phase[n])
                  a[h] = h ** -tilt * clip((4000 - h * pitch) / 600, 0, 1), scaled so that the sum of a[h]**2 is 2
    noise         x[n] = loud[n] * (2 * u(n, voice, phrase, 64) - 1)          (and 0.12 of it added to a murmur's)
    resonator     with F and B read at the first sample of block b:
                  r = exp(-pi * B / rate),  t = 2 * pi * F / rate,  p = r * exp(i * t)
                  k = 2 * (1 - 2 * r * cos(t) + r * r) * p / (p - conj(p))
                  z[n] = p * z[n-1] + x[n]                                     (complex, z[-1] = 0)
                  y[n] = real(k * z[n])
    band-pass     the same with x[n] - x[n-2] for x[n] and (1 - r * r) / 2 for k's first factor
    wall          a = 1 - exp(-2 * pi * corner / rate)
                  s1[n] = s1[n-1] + a * (x[n] - s1[n-1]),  s2[n] = s2[n-1] + a * (s1[n] - s2[n-1])

While `p` holds still, `real(k * z)` is exactly the classic resonator `y[n] = A x[n] + 2 r cos(t) y[n-1] - r**2
y[n-2]` with `A = 1 - 2 r cos(t) + r**2`: 1 at no frequency and about `F / B` at `F`. When `p` changes at a block's edge
the complex `z` carries on. NumPy works each recurrence block by block in closed form, `z[n] = p**(n+1) * z0 + p**n *
cumsum(x / p**n)`, which gives the loop's numbers to about 1 part in 10**10; a loop in JavaScript gives the same.

What each parameter does is read at the start of each phrase, except `amount`, which is read at every sample. `vary`
and `deep` are read there too.
"""

from __future__ import annotations

import functools
import math
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from sensorium.effects import Param
from sensorium.lattice import height
from sensorium.sound import SoundEffect, register_sound
from sensorium.sound.guard import QUIET_LEVEL, block_energies, block_length

# The most voices there can be: the top of `voices`.
MOST = 6
# Control points a second, at which pitches, formants and sizes are worked out. Sample values run in straight lines
# between them.
POINTS = 200
# The clip's level is taken over this many seconds before each moment.
BEFORE = 3.0
# The voiced sound fades out between these, in Hz, and has nothing above the second.
VOICED_FADE = 3400.0
VOICED_TOP = 4000.0
# The phrase's length on average, in seconds, for working out the pauses.
MEAN_PHRASE = 2.5
# The shortest pause, in seconds: a breath.
SHORTEST_PAUSE = 0.15
# A phrase fades in and out over this many seconds.
EDGE = 0.03
# How much breath noise a murmur has beside its pulse train.
BREATH = 0.12
# Each formant's width in Hz, for a murmur and for a whisper.
WIDTHS = (80.0, 130.0, 200.0, 280.0)
WHISPER_WIDTHS = (200.0, 250.0, 300.0, 350.0)
# Samples worked at once in the sum of harmonics.
CHUNK = 16384
# The kinds of draw (the hash's last number). A whisper made from a recording takes its noise from `NOISE + 2`.
TRAIT, TURN, SYLLABLE, NOISE = 1, 2, 16, 64
RECORDED, GRAIN, NEAR = 128, 160, 130

# Voices from recordings (AU-08). The LibriVox readings of `web/sounds/voices/` (credited in its `SOURCES.md`), each
# with its reader's median pitch in Hz, measured. A voice speaks from the one whose pitch is nearest its own.
VOICES_FOLDER = Path(__file__).resolve().parents[3] / "web" / "sounds" / "voices"
RECORDINGS = (
    ("lucretius-rerum-natura.flac", 93.0),
    ("poe-alone.flac", 118.0),
    ("rossetti-dream-land.flac", 182.0),
    ("noyes-drake.flac", 207.0),
)
# The recordings' own rate. A recorded phrase is made at this rate and then read at the clip's.
FILE_RATE = 24000
# A grain is this many seconds of the recording, at least and at most, cut at places drawn at random. [Shorter than a
# syllable or two. Grains of up to 220 ms cut where the recording is quietest held short words whole, since the quiet
# falls between words: the adviser's review of 2026-12-03.]
SHORTEST_GRAIN, LONGEST_GRAIN = 0.06, 0.15
# No grain starts within this many seconds of the previous grain's start in the same recording.
SPACING = 1.0
# Each grain fades in and out over this many seconds (raised cosine), and the next starts as it fades out.
FADE = 0.008
# The share of the grains played backwards, in a whisper and in a murmur.
REVERSED, MURMUR_REVERSED = 1.0 / 3.0, 0.5
# A phrase's pitch is moved by up to this many semitones either way; a deep murmur's by up to `deep` down, which is
# `DEEP_SHIFT` where the profile does not set it.
SHIFT, DEEP_SHIFT = 3.0, 5.0
# A murmur whose voice's drawn pitch is under this (Hz) is a deep voice.
DEEP = 120.0
# The whisper: linear prediction of this order over frames of `LPC_FRAME` samples every `LPC_HOP`, at `FILE_RATE`, and
# white noise shaped in frames of `LPC_FFT` samples.
LPC_ORDER, LPC_FRAME, LPC_HOP, LPC_FFT = 24, 480, 240, 2048


def u(a, b, n: int, seed: int, kind: int):
    """A number from 0 up to 1 from the whole-number hash: one for each `a` when `a` is an array."""
    return height(a, b, int(n), seed, kind) + 0.5


def between(low: float, high: float, draw):
    return low + (high - low) * draw


def recur(x: np.ndarray, p: np.ndarray, size: int) -> np.ndarray:
    """`z[n] = p[b] * z[n-1] + x[n]`, `z[-1] = 0`, with `p[b]` the pole of the block of `size` samples that holds `n`.

    Worked block by block in closed form, `z = p**(n+1) * z0 + p**n * cumsum(x / p**n)`, with the last `z` of a block
    carried into the next. `abs(p) ** size` must not be so small that `x / p**n` loses the numbers: the callers keep
    `abs(p) ** -size` under about 10**4."""
    n = len(x)
    blocks = -(-n // size)
    kind = np.complex128 if np.iscomplexobj(p) else np.float64
    padded = np.zeros(blocks * size, dtype=kind)
    padded[:n] = x
    xs = padded.reshape(blocks, size)
    powers = np.exp(np.log(np.asarray(p, dtype=kind))[:, None] * np.arange(size))  # p ** k
    local = powers * np.cumsum(xs / powers, axis=1)
    whole = powers[:, -1] * p  # p ** size
    carried = np.empty(blocks, dtype=kind)
    z0 = kind(0)
    ends = local[:, -1].tolist()
    steps = whole.tolist()
    for b in range(blocks):
        carried[b] = z0
        z0 = steps[b] * z0 + ends[b]
    out = local + (powers * np.asarray(p)[:, None]) * carried[:, None]
    return out.ravel()[:n]


def resonate(x: np.ndarray, centre: np.ndarray, width: float, size: int, rate: int, band_pass: bool = False) -> np.ndarray:
    """A two-pole resonator with its centre (Hz) read once a block of `size` samples: 1 at no frequency and about
    `centre / width` at the centre. With `band_pass`, zeros at no frequency and at half the rate, and about 1 at the
    centre."""
    r = math.exp(-math.pi * width / rate)
    t = 2.0 * math.pi * np.asarray(centre, dtype=np.float64) / rate
    p = r * np.exp(1j * t)
    if band_pass:
        x = x - np.concatenate([[0.0, 0.0], x[:-2]])
        first = (1.0 - r * r) / 2.0
    else:
        first = 1.0 - 2.0 * r * np.cos(t) + r * r
    k = 2.0 * first * p / (p - np.conj(p))
    z = recur(x, p, size)
    return np.real(np.repeat(k, size)[: len(x)] * z)


def wall(x: np.ndarray, corner: float, rate: int) -> np.ndarray:
    """Two averaging steps in a row, 6 dB down at `corner` Hz: the sound of a voice through a wall."""
    a = 1.0 - math.exp(-2.0 * math.pi * corner / rate)
    r = 1.0 - a
    size = max(1, min(4096, int(9.2 / -math.log(r)))) if r > 0 else 1
    blocks = -(-len(x) // size)
    poles = np.full(blocks, r)
    return recur(a * recur(a * x, poles, size), poles, size)


@dataclass(frozen=True)
class Traits:
    """What makes one voice its own: drawn once for each place."""

    pitch: float  # Hz, the middle of its pitch
    tract: float  # its formants are multiplied by this
    tilt: float  # its pulse train's harmonics fall by this power of their number
    pace: float  # syllables a second
    side: float  # its place between the ears, from -1 to 1, before `spread`
    nearer: float  # added to `near` for this voice
    rank: float  # voices whose rank is lowest among those speaking whisper first


@dataclass(frozen=True)
class Phrase:
    """One phrase of one voice, in seconds. Only phrases that are heard are listed."""

    voice: int
    number: int
    start: float
    lengths: tuple[float, ...]  # each syllable's length
    whisper: bool
    corner: float  # Hz, the corner of its wall
    side: float  # from -1 to 1, after `spread`
    recorded: bool = False  # made from a recording, not in code
    deep: float = DEEP_SHIFT  # semitones a deep murmur's recorded phrase may be moved down, at most

    @property
    def stop(self) -> float:
        return self.start + sum(self.lengths)


def traits(seed: int) -> list[Traits]:
    """Each voice's traits. The places between the ears are spread evenly over the six voices, in an order drawn."""
    order = np.argsort([float(u(6, k, 0, seed, TRAIT)) for k in range(MOST)], kind="stable")
    sides = np.empty(MOST)
    sides[order] = np.linspace(-1.0, 1.0, MOST)
    out = []
    for k in range(MOST):
        pitch = 85.0 * (220.0 / 85.0) ** float(u(0, k, 0, seed, TRAIT))
        out.append(
            Traits(
                pitch=pitch,
                tract=(pitch / 140.0) ** 0.2 * between(0.94, 1.06, float(u(1, k, 0, seed, TRAIT))),
                tilt=between(0.8, 1.3, float(u(2, k, 0, seed, TRAIT))),
                pace=between(3.0, 6.0, float(u(3, k, 0, seed, TRAIT))),
                side=float(np.clip(sides[k] + between(-0.15, 0.15, float(u(4, k, 0, seed, TRAIT))), -1.0, 1.0)),
                nearer=between(-0.2, 0.2, float(u(5, k, 0, seed, TRAIT))),
                rank=float(u(7, k, 0, seed, TRAIT)),
            )
        )
    return out


def schedule(seed: int, seconds: float, read) -> list[Phrase]:
    """Every phrase heard in a clip of `seconds`. `read(name, t)` gives a parameter's value at `t` seconds.

    Each voice takes turns of a phrase and a pause. A turn's draws come from the seed, the voice's place and the turn's
    number. Every voice keeps taking turns whether it is heard or not, so that more voices or less talk at one moment
    does not move the phrases of another."""
    voices = traits(seed)
    out = []
    for k, voice in enumerate(voices):
        t = float(u(8, k, 0, seed, TRAIT)) * (MEAN_PHRASE + 2.0)
        number = 0
        while t < seconds:
            length = between(1.0, 4.0, float(u(0, k, number, seed, TURN)))
            count = max(2, round(length * voice.pace * between(0.85, 1.15, float(u(1, k, number, seed, TURN)))))
            lengths = between(0.7, 1.3, u(np.arange(count) + 4, k, number, seed, TURN)) / voice.pace
            # Half the sum of two waits drawn from an exponential: a gamma of shape 2 and mean 1.
            pause_draw = -0.5 * (math.log1p(-float(u(2, k, number, seed, TURN))) + math.log1p(-float(u(3, k, number, seed, TURN))))
            many = min(MOST, max(1, round(float(read("voices", t)))))
            talk = float(read("talk", t))
            heard = k < many and talk > 0.0
            if talk > 0.0:
                # Each of `many` voices speaks for a part `share` of the time, so that somebody speaks for a part
                # `talk` of it.
                share = 1.0 - (1.0 - min(talk, 1.0)) ** (1.0 / many)
                pause = SHORTEST_PAUSE + pause_draw * MEAN_PHRASE * (1.0 - share) / max(share, 1e-9)
            else:
                pause = 1.0
            if heard:
                ranks = sorted(v.rank for v in voices[:many])
                whispering = round(float(read("whisper", t)) * many)
                swing = float(read("vary", t)) * (2.0 * float(u(0, k, number, seed, NEAR)) - 1.0)
                near = float(np.clip(float(read("near", t)) + voice.nearer + swing, 0.0, 1.0))
                recorded = float(u(0, k, number, seed, RECORDED)) < float(read("recorded", t))
                out.append(
                    Phrase(
                        voice=k,
                        number=number,
                        start=t,
                        lengths=tuple(float(x) for x in lengths),
                        whisper=ranks.index(voice.rank) < whispering,
                        corner=500.0 * 16.0**near,
                        side=voice.side * float(read("spread", t)),
                        recorded=recorded,
                        deep=float(read("deep", t)),
                    )
                )
            t += float(np.sum(lengths)) + pause
            number += 1
    return out


def _syllables(phrase: Phrase, voice: Traits, seed: int, times: np.ndarray):
    """The phrase's formants, pitch, loudness and bursts of noise at `times` (seconds from its start)."""
    lengths = np.array(phrase.lengths)
    starts = np.concatenate([[0.0], np.cumsum(lengths)[:-1]])
    count = len(lengths)
    each = np.arange(count)

    def per_syllable(j):
        return u(each, phrase.voice, phrase.number, seed, SYLLABLE + j)

    def once(j):
        return float(u(0, phrase.voice, phrase.number, seed, SYLLABLE + 20 + j))

    # Vowel-like targets, one a syllable, drawn at random. The formants hold through the middle fifth of a syllable and
    # glide between syllables.
    f1 = between(280.0, 800.0, per_syllable(0))
    low = np.maximum(f1 + 350.0, 850.0)
    f2 = between(low, 2300.0, per_syllable(1))
    low = np.maximum(f2 + 600.0, 2300.0)
    f3 = between(low, 3300.0, per_syllable(2))
    low = np.maximum(f3 + 400.0, 3400.0)
    f4 = between(low, 4500.0, per_syllable(3))
    knots = np.stack([starts + 0.4 * lengths, starts + 0.6 * lengths], axis=1).ravel()
    formants = [voice.tract * np.interp(times, knots, np.repeat(f, 2)) for f in (f1, f2, f3, f4)]

    # Loudness: each syllable swells and falls, with a dip between syllables, and some are stressed.
    stress = between(0.55, 1.0, per_syllable(4))
    which = np.clip(np.searchsorted(starts, times, side="right") - 1, 0, count - 1)
    v = np.clip((times - starts[which]) / lengths[which], 0.0, 1.0)
    loud = stress[which] * (0.12 + 0.88 * np.sin(math.pi * v) ** 0.7)

    # Pitch, in semitones about the voice's own: a glide over the phrase, a rise or fall with each syllable (turn and
    # turn about), and a waver.
    total = float(np.sum(lengths))
    glide = np.interp(times, [0.0, total], [between(0.5, 2.0, once(0)), -between(1.0, 3.0, once(1))])
    sign = 1.0 if once(2) < 0.5 else -1.0
    accents = between(0.8, 2.5, per_syllable(5)) * np.where(each % 2 == 0, 1.0, -1.0) * sign
    accent = np.interp(times, starts + 0.5 * lengths, accents)
    wobble = 0.25 * np.sin(2 * math.pi * between(4.0, 6.5, once(3)) * times + 2 * math.pi * once(4)) + 0.3 * np.sin(
        2 * math.pi * between(0.9, 1.7, once(5)) * times + 2 * math.pi * once(6)
    )
    pitch = np.clip(voice.pitch * 2.0 ** ((glide + accent + wobble) / 12.0), 60.0, 320.0)

    # Bursts of noise between some syllables: an s, a sh or a t. Each is (middle, length, centre, sharpness, size).
    bursts = []
    has, kind, length, centre, size = (per_syllable(j) for j in (6, 7, 8, 9, 10))
    for i in range(1, count):
        if has[i] < 0.35:
            if kind[i] < 0.4:
                bursts.append((starts[i], between(0.06, 0.13, length[i]), between(5000.0, 7500.0, centre[i]), 2.0, between(0.5, 0.9, size[i])))
            elif kind[i] < 0.7:
                bursts.append((starts[i], between(0.06, 0.13, length[i]), between(2600.0, 4000.0, centre[i]), 2.0, between(0.5, 0.9, size[i])))
            else:
                bursts.append((starts[i], between(0.02, 0.035, length[i]), between(3500.0, 5000.0, centre[i]), 0.8, between(0.6, 1.0, size[i])))
    return formants, loud, pitch, bursts


def noise(size: int, phrase: Phrase, seed: int, stream: int) -> np.ndarray:
    """Noise from -1 up to 1, one number for each sample of the phrase, from the hash."""
    return 2.0 * u(np.arange(size), phrase.voice, phrase.number, seed, NOISE + stream) - 1.0


def _voiced(points, pitch, loud, tilt, size, rate) -> np.ndarray:
    """The pulse train: a sum of harmonics of the pitch, none above `VOICED_TOP`, falling by `h ** -tilt`. At each
    control point the harmonics' squares add up to 2, so its level is the loudness."""
    seconds = np.arange(size) / rate
    turn = 2.0 * math.pi * np.cumsum(np.interp(seconds, points, pitch)) / rate
    most = int(VOICED_TOP // np.min(pitch)) + 1
    h = np.arange(1, most + 1)
    freqs = pitch[:, None] * h[None, :]  # points by harmonics
    sizes = h[None, :] ** -float(tilt) * np.clip((VOICED_TOP - freqs) / (VOICED_TOP - VOICED_FADE), 0.0, 1.0)
    sizes *= math.sqrt(2.0) / np.sqrt(np.maximum(np.sum(sizes**2, axis=1, keepdims=True), 1e-30))
    sizes *= loud[:, None]
    out = np.empty(size)
    for start in range(0, size, CHUNK):
        stop = min(start + CHUNK, size)
        at = seconds[start:stop] * POINTS
        i0 = np.minimum(at.astype(np.int64), len(points) - 2)
        frac = (at - i0)[:, None]
        here = sizes[i0] * (1.0 - frac) + sizes[i0 + 1] * frac
        out[start:stop] = np.sum(here * np.sin(turn[start:stop, None] * h[None, :]), axis=1)
    return out


def _level(x: np.ndarray) -> float:
    return math.sqrt(float(np.mean(x**2))) if len(x) else 0.0


def phrase_sound(phrase: Phrase, voice: Traits, seed: int, rate: int) -> np.ndarray:
    """One phrase, alone, at a level of 1 over its length and fading in and out at its ends."""
    size = max(1, round(sum(phrase.lengths) * rate))
    points = np.arange(math.ceil(size / rate * POINTS) + 2) / POINTS
    formants, loud, pitch, bursts = _syllables(phrase, voice, seed, points)
    seconds = np.arange(size) / rate
    block = block_length(rate)
    at_blocks = np.arange(-(-size // block)) * block / rate
    hiss = noise(size, phrase, seed, 0) * np.interp(seconds, points, loud)

    sound = hiss if phrase.whisper else _voiced(points, pitch, loud, voice.tilt, size, rate) + BREATH * hiss
    for track, width in zip(formants, WHISPER_WIDTHS if phrase.whisper else WIDTHS):
        sound = resonate(sound, np.interp(at_blocks, points, track), width, block, rate)
    level = _level(sound)
    if level > 0:
        sound = sound / level

    if bursts:
        rush = noise(size, phrase, seed, 1)
        for middle, length, centre, sharpness, size_of in bursts:
            first = max(0, round((middle - length / 2) * rate))
            last = min(size, round((middle + length / 2) * rate))
            tail = min(size, last + round(0.03 * rate))
            if last <= first:
                continue
            swell = np.sin(math.pi * np.clip((seconds[first:tail] - middle + length / 2) / length, 0.0, 1.0))
            part = resonate(rush[first:tail] * swell, np.full(-(-(tail - first) // block), centre), centre / sharpness, block, rate, band_pass=True)
            level = _level(part[: last - first])
            if level > 0:
                sound[first:tail] += part * (size_of / level)

    sound = wall(sound, phrase.corner, rate)
    level = _level(sound)
    if level > 0:
        sound = sound / level
    return sound * _edges(seconds, size / rate)


def _edges(seconds: np.ndarray, total: float) -> np.ndarray:
    """1 inside a phrase, rising from 0 over `EDGE` seconds at its start and falling to 0 over it at its end."""
    rise = np.clip(seconds / EDGE, 0.0, 1.0)
    fall = np.clip((total - seconds) / EDGE, 0.0, 1.0)
    return np.sin(0.5 * math.pi * np.minimum(rise, fall)) ** 2


# --- voices from recordings (AU-08) -----------------------------------------------------------------------------------


@dataclass(frozen=True)
class Recording:
    """One reading, mono at `FILE_RATE`."""

    name: str
    pitch: float  # Hz, its reader's median pitch, measured
    samples: np.ndarray


@functools.lru_cache(maxsize=None)
def recordings() -> tuple[Recording, ...]:
    """The readings of `VOICES_FOLDER`, read once."""
    from sensorium.io import read_sound

    out = []
    for name, pitch in RECORDINGS:
        path = VOICES_FOLDER / name
        if not path.is_file():
            raise ValueError(f"the voices from recordings need {path}, which is not there")
        sound = read_sound(path)
        if sound is None or sound.rate != FILE_RATE or sound.samples.shape[1] != 1:
            raise ValueError(f"{path} must be one channel of sound at {FILE_RATE} samples a second")
        out.append(Recording(name, pitch, np.array(sound.samples[:, 0], dtype=np.float64)))
    return tuple(out)


def recording_for(k: int, voices: list[Traits]) -> int:
    """The recording voice `k` speaks from. The first `len(RECORDINGS)` voices each have their own, given out in the
    order of their pitches, the lowest voice the lowest reader, so that as many as that speak as different people.
    A later voice speaks from the one whose reader's median pitch is nearest its own, in semitones."""
    first = len(RECORDINGS)
    if k < first:
        order = sorted(range(first), key=lambda j: (voices[j].pitch, j))
        return order.index(k)
    return int(np.argmin([abs(math.log(pitch / voices[k].pitch)) for _, pitch in RECORDINGS]))


def semitones(phrase: Phrase, voice: Traits, seed: int) -> float:
    """How far a recorded phrase's pitch is moved: up to `SHIFT` either way, or for a deep murmur up to the phrase's
    `deep` down."""
    draw = float(u(1, phrase.voice, phrase.number, seed, RECORDED))
    if not phrase.whisper and voice.pitch < DEEP:
        return between(-phrase.deep, 0.0, draw)
    return between(-SHIFT, SHIFT, draw)


@dataclass(frozen=True)
class Grain:
    """One grain of a recorded phrase, in samples at `FILE_RATE`."""

    start: int  # its first sample in the recording
    length: int  # how many samples of the recording it takes
    backwards: bool
    at: int  # where it starts in the phrase
    size: int  # how many samples of the phrase it fills, after its pitch is moved


def grains(phrase: Phrase, voice: Traits, seed: int, recording: Recording) -> list[Grain]:
    """The grains of a recorded phrase, in order, until they fill its length.

    Grain `g` takes three draws `u(g, voice, phrase, GRAIN + j)`, and every cut is where they put it, whatever the
    recording holds there. With `room = len(recording) - round(LONGEST_GRAIN * FILE_RATE)` and `step = SPACING *
    FILE_RATE`, the first grain starts at `floor(draw * room)` and each later one at `(previous start + floor(step +
    draw * (room - 2 * step))) % room`, which is at least `step` samples from the previous start either way. The
    second draw is its length, `round(FILE_RATE * (SHORTEST_GRAIN + draw * (LONGEST_GRAIN - SHORTEST_GRAIN)))`. The
    third plays it backwards when it is under `REVERSED` in a whisper or `MURMUR_REVERSED` in a murmur. A grain fills
    `round(length / f)` samples of the phrase, with `f = 2 ** (semitones / 12)`, and the next starts `FADE` before it
    ends."""
    room = len(recording.samples) - round(LONGEST_GRAIN * FILE_RATE)
    step = round(SPACING * FILE_RATE)
    if room <= 2 * step:
        raise ValueError(f"{recording.name} is too short to take grains {SPACING} seconds apart")
    f = 2.0 ** (semitones(phrase, voice, seed) / 12.0)
    fade = round(FADE * FILE_RATE)
    backwards = REVERSED if phrase.whisper else MURMUR_REVERSED
    total = round(sum(phrase.lengths) * FILE_RATE)
    out: list[Grain] = []
    at, g, previous = 0, 0, None
    while at < total:
        where, long, back = (float(u(g, phrase.voice, phrase.number, seed, GRAIN + j)) for j in range(3))
        if previous is None:
            first = math.floor(where * room)
        else:
            first = (previous + math.floor(between(step, room - step, where))) % room
        length = round(FILE_RATE * between(SHORTEST_GRAIN, LONGEST_GRAIN, long))
        size = max(2 * fade + 1, round(length / f))
        out.append(Grain(first, length, back < backwards, at, size))
        at += size - fade
        previous = first
        g += 1
    return out


def _fades(size: int) -> np.ndarray:
    """1 inside a grain, rising over `FADE` at its start and falling over it at its end, as `0.5 - 0.5 * cos`."""
    fade = round(FADE * FILE_RATE)
    w = np.ones(size)
    rise = 0.5 - 0.5 * np.cos(math.pi * (np.arange(fade) + 0.5) / fade)
    w[:fade] = rise
    w[size - fade :] = rise[::-1]
    return w


def assemble(phrase: Phrase, voices: list[Traits], seed: int) -> np.ndarray:
    """A recorded phrase at `FILE_RATE`, as recorded: its grains read at `f` samples of the recording a sample (a
    straight line between samples), each faded in and out, one after the other."""
    voice = voices[phrase.voice]
    recording = recordings()[recording_for(phrase.voice, voices)]
    f = 2.0 ** (semitones(phrase, voice, seed) / 12.0)
    total = round(sum(phrase.lengths) * FILE_RATE)
    out = np.zeros(total + round(LONGEST_GRAIN * FILE_RATE * 2) + 1)
    for grain in grains(phrase, voice, seed, recording):
        source = recording.samples[grain.start : grain.start + grain.length]
        steps = np.minimum(np.arange(grain.size) * f, grain.length - 1)
        if grain.backwards:
            steps = (grain.length - 1) - steps
        out[grain.at : grain.at + grain.size] += np.interp(steps, np.arange(grain.length), source) * _fades(grain.size)
    return out[:total]


def predict(frames: np.ndarray, order: int) -> tuple[np.ndarray, np.ndarray]:
    """Linear prediction of each row by the autocorrelation method (Levinson and Durbin): the coefficients `a` (with
    `a[0] = 1`) of `A(z) = sum of a[j] z**-j`, and the power of what is left."""
    width = frames.shape[1]
    size = 1 << math.ceil(math.log2(2 * width))
    r = np.fft.irfft(np.abs(np.fft.rfft(frames, size, axis=1)) ** 2, size, axis=1)[:, : order + 1]
    r[:, 0] = r[:, 0] * (1.0 + 1e-9) + 1e-12
    a = np.zeros((len(frames), order + 1))
    a[:, 0] = 1.0
    error = r[:, 0].copy()
    for i in range(1, order + 1):
        k = -(r[:, i] + np.sum(a[:, 1:i] * r[:, i - 1 : 0 : -1], axis=1)) / error
        a[:, 1:i] = a[:, 1:i] + k[:, None] * a[:, i - 1 : 0 : -1]
        a[:, i] = k
        error = error * (1.0 - k * k)
    return a, error


def whisper(y: np.ndarray, phrase: Phrase, seed: int) -> np.ndarray:
    """The phrase made into a whisper: for each frame of `LPC_FRAME` samples every `LPC_HOP` (Hann windows that add up
    to 1), the spectral shape found by linear prediction of order `LPC_ORDER`, laid on white noise from the hash.

    Frame `m` covers samples `m * LPC_HOP - LPC_HOP` up to `m * LPC_HOP + LPC_HOP`. Its noise, `sqrt(3) * (2 *
    u(s, voice, phrase, NOISE + 2) - 1)` at each sample `s` from the frame's first, windowed, is shaped in frames of
    `LPC_FFT` samples by `sqrt(error / sum of the window's squares) / A`, and the frames are added up."""
    size = len(y)
    hop, width = LPC_HOP, LPC_FRAME
    window = 0.5 - 0.5 * np.cos(2.0 * math.pi * np.arange(width) / width)
    count = -(-size // hop) + 1
    padded = np.concatenate([np.zeros(hop), y, np.zeros(width + hop)])
    places = np.arange(count) * hop
    frames = padded[places[:, None] + np.arange(width)] * window
    a, error = predict(frames, LPC_ORDER)
    gain = np.sqrt(np.maximum(error, 0.0) / float(np.sum(window**2)))
    hiss = math.sqrt(3.0) * (2.0 * u(np.arange(len(padded)), phrase.voice, phrase.number, seed, NOISE + 2) - 1.0)
    shaped = np.fft.rfft(hiss[places[:, None] + np.arange(width)] * window, LPC_FFT, axis=1)
    shaped *= gain[:, None] / np.fft.rfft(a, LPC_FFT, axis=1)
    pieces = np.fft.irfft(shaped, LPC_FFT, axis=1)
    out = np.zeros((count - 1) * hop + LPC_FFT)
    np.add.at(out, places[:, None] + np.arange(LPC_FFT), pieces)
    return out[hop : hop + size]


def recorded_sound(phrase: Phrase, voices: list[Traits], seed: int, rate: int) -> np.ndarray:
    """One phrase from a recording, alone, at a level of 1 over its length and fading in and out at its ends, as
    `phrase_sound` makes one in code: made at `FILE_RATE`, whispered if it is a whisper, read at the clip's rate (a
    straight line between samples), then through its wall."""
    y = assemble(phrase, voices, seed)
    if phrase.whisper:
        y = whisper(y, phrase, seed)
    size = max(1, round(sum(phrase.lengths) * rate))
    sound = np.interp(np.arange(size) * (FILE_RATE / rate), np.arange(len(y)), y)
    sound = wall(sound, phrase.corner, rate)
    level = _level(sound)
    if level > 0:
        sound = sound / level
    return sound * _edges(np.arange(size) / rate, size / rate)


def clip_level(samples: np.ndarray, rate: int) -> np.ndarray:
    """For each sample, the clip's level over the `BEFORE` seconds up to it, in blocks of the guard's length (all
    channels together; at the start, over what there is)."""
    energies = block_energies(samples, rate).mean(axis=1)
    b = block_length(rate)
    reach = max(1, round(BEFORE / (b / rate)))
    total = np.concatenate([[0.0], np.cumsum(energies)])
    ends = np.arange(1, len(energies) + 1)
    begins = np.maximum(0, ends - reach)
    level = np.sqrt(np.maximum(total[ends] - total[begins], 0.0) / (ends - begins))
    return np.repeat(level, b)[: len(samples)]


@register_sound
class AuditoryHallucination(SoundEffect):
    name = "auditory-hallucination"
    title = "Voices that nobody is speaking"
    summary = "Adds whispers and murmurs of several voices with no words in them over the sound."
    params = (
        Param(
            "amount",
            0.0,
            1.0,
            0.0,
            "How loud the voices are against the clip's own sound over the 3 seconds before: at 1 about as loud as it, "
            "at 0.2 about 14 dB under it. Over a clip quieter than the guard's quiet level (-30 dB of full scale) they "
            "are this times that level. Standing: guessed.",
            strength=True,
        ),
        Param(
            "voices",
            1.0,
            6.0,
            3.0,
            "How many voices can speak at once (the nearest whole number). Each has its own pitch, timbre, place "
            "between the ears and distance. Standing: guessed.",
        ),
        Param(
            "whisper",
            0.0,
            1.0,
            0.5,
            "The share of the voices that whisper; the rest murmur at a low pitch. Standing: guessed.",
        ),
        Param(
            "talk",
            0.0,
            1.0,
            0.5,
            "The part of the time somebody is speaking. At 0 nobody speaks; at 1 the voices pause only for breath. "
            "Standing: guessed.",
        ),
        Param(
            "near",
            0.0,
            1.0,
            0.3,
            "How near the voices are: at 0 far off and muffled, as through a wall (high notes cut from 500 Hz), at 1 "
            "close and clear (cut from 8000 Hz). Each voice is a little nearer or farther than this. Standing: guessed.",
        ),
        Param(
            "spread",
            0.0,
            1.0,
            0.7,
            "How far apart the voices sit between the ears. At 0 all are in the middle. Standing: guessed.",
        ),
        Param(
            "recorded",
            0.0,
            1.0,
            0.0,
            "The share of the phrases made from recorded readings (cut into grains shorter than a word, shuffled, some "
            "played backwards, moved in pitch, and whispered over noise where the phrase is a whisper); the rest are "
            "made in code. Standing: guessed.",
        ),
        Param(
            "vary",
            0.0,
            1.0,
            0.0,
            "How far each phrase's nearness moves from its voice's own, phrase to phrase: at 0 a voice keeps its "
            "distance, at 0.4 one phrase can be at the ear and the next through the wall. Standing: guessed.",
        ),
        Param(
            "deep",
            0.0,
            12.0,
            5.0,
            "How many semitones a deep voice's recorded murmur may be moved down, at most (a phrase is moved by a "
            "draw from none up to this); it changes recorded phrases only. Standing: guessed.",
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
        bus = np.zeros((size, 2 if channels == 2 else 1))
        crowd = np.zeros(size)  # the sum of the squares of the phrases' edges: how many speak at once
        for phrase in schedule(seed, size / rate, read):
            start = round(phrase.start * rate)
            if start >= size:
                continue
            if phrase.recorded:
                sound = recorded_sound(phrase, voices, seed, rate)[: size - start]
            else:
                sound = phrase_sound(phrase, voices[phrase.voice], seed, rate)[: size - start]
            stop = start + len(sound)
            edges = _edges(np.arange(len(sound)) / rate, sum(phrase.lengths))
            crowd[start:stop] += edges**2
            if bus.shape[1] == 2:
                angle = (phrase.side + 1.0) * math.pi / 4.0
                bus[start:stop, 0] += math.sqrt(2.0) * math.cos(angle) * sound
                bus[start:stop, 1] += math.sqrt(2.0) * math.sin(angle) * sound
            else:
                bus[start:stop, 0] += sound
        level = np.asarray(values["amount"]) * np.maximum(clip_level(samples, rate), QUIET_LEVEL)
        gain = level / np.sqrt(np.maximum(crowd, 1.0))
        out = np.array(samples, dtype=np.float64)
        out += bus * gain[:, None]  # one column is added to every channel
        return out
