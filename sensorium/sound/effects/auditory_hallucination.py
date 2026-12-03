"""Auditory hallucination, its voices: whispers and murmurs that nobody is speaking, with no words in them.

Built to https://effectindex.com/effects/auditory-hallucination. The entry says sounds are heard that nothing made:
voices, music, tones, pops and scraping. This module builds one part of it, the voices, of the external kind that sits
on a layer of its own beside the real sound (the entry's "partially defined" level). The deliriant references have
such voices: garbled chattering and deep mumbling (video 1), distant overlapping voices (video 4), muffled whispers
(video 5) and garbled voices that are not there (video 12), all described by a second model and none rated
(`docs/SOUND.md`). Music, knocks, pops and tones are not built yet.

Every voice is made here in code. No recording of anyone, no word list and no text-to-speech is used: the syllables
are drawn at random, so they form no language.

How a voice is made, as formant synthesis makes speech:

- A source. A whisper's source is noise. A murmur's is a pulse train at a low pitch (each voice its own, between 85 and
  220 Hz) that wavers and glides, with a little breath noise under it.
- Four formant resonators shape the source. Each is a resonance of the vocal tract, `F` Hz high and `B` Hz wide, and a
  tone of `f` Hz comes through it multiplied by `F**2 / sqrt((F**2 - f**2)**2 + (f * B)**2)`, which is 1 at no
  frequency and `F / B` at `F`. The four are in a row, so their sizes multiply. The pulse train is a sum of harmonics of
  one size before them, and each harmonic is given the four resonators' size at its own frequency; the noise is shaped
  by them in short frames of 0.02 seconds. [A resonator worked sample by sample in Python would take minutes on a
  clip. The size of the response is the same, the phase is not, and the ear hears the size.]
- The formants move between vowel-like targets drawn at random, one target a syllable, at about 3 to 6 syllables a
  second, and glide from one to the next. Between some syllables falls a short burst of shaped noise like an s, a sh
  or a t.
- Phrases of about 1 to 4 seconds are parted by pauses.
- A far voice is low-passed and duller, as through a wall (its corner from 500 Hz far off to 8000 Hz near); a near one
  is clearer. Each voice has its own place between the ears.

No held tone. A murmur's pitch glides through each phrase, rises or falls with every syllable and wavers, so it never
holds one pitch for long. Its voiced sound has nothing above 4000 Hz (the harmonics fade out from 3400 Hz); above that
there is noise only. [`docs/SOUND.md`: no effect adds a held high tone before a guard for such tones exists.]

How loud. While somebody speaks, the voices together are `amount` times the clip's own level over the 3 seconds
before (the level of `sensorium/sound/guard.py`: the root of the mean square over all channels). At 1 they are about as
loud as it, and at 0.2 about 14 dB under it. Where the clip is quieter than the guard's quiet level (`QUIET_LEVEL`,
-30 dB of full scale), that level is used, so over silence the voices are at `amount` times it. Each phrase is made at
one level over its own length, and where several voices speak at once they share that level. The loudness guard runs
after this effect, as after every sound effect (`sensorium/sound/render.py`).

Repeatable. The effect takes one number from the stream the renderer gives it. Each voice's traits are drawn from that
number and the voice's place, and each phrase's from that number, the voice's place and the phrase's number, all in
seconds. So the same clip, profile, intensity and seed give the same samples, and a clip at 44100 and one at 48000 give
the same phrases, syllables and pitches. Their noise is drawn at each rate's own length, so the two are alike in level
and not in samples.

What each parameter does is read at the start of each phrase, except `amount`, which is read at every sample.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from sensorium.effects import Param
from sensorium.sound import SoundEffect, register_sound
from sensorium.sound.guard import QUIET_LEVEL, block_energies, block_length

# The most voices there can be: the top of `voices`.
MOST = 6
# Control points a second, at which pitches, formants and sizes are worked out. Sample values run in straight lines
# between them.
POINTS = 200
# The clip's level is taken over this many seconds before each moment.
BEFORE = 3.0
# A noise frame, in seconds. Frames overlap by half.
FRAME = 0.02
# The voiced sound fades out between these, in Hz, and has nothing above the second.
VOICED_FADE = 3400.0
VOICED_TOP = 4000.0
# The phrase's length on average, in seconds, for working out the pauses.
MEAN_PHRASE = 2.5
# The shortest pause, in seconds: a breath.
SHORTEST_PAUSE = 0.15
# A phrase fades in and out over this many seconds.
EDGE = 0.03
# Samples worked at once in the sum of harmonics.
CHUNK = 16384


def resonance(f: np.ndarray, centre, width) -> np.ndarray:
    """The size of a resonator's response at `f` Hz: 1 at no frequency, `centre / width` at `centre`."""
    c2 = np.asarray(centre) ** 2
    return c2 / np.sqrt((c2 - f**2) ** 2 + (f * np.asarray(width)) ** 2)


def band(f: np.ndarray, centre, q) -> np.ndarray:
    """The size of a band-pass response at `f` Hz: 1 at `centre`, `q` its sharpness."""
    r = f / np.asarray(centre)
    return (r / q) / np.sqrt((1.0 - r**2) ** 2 + (r / q) ** 2)


def wall(f: np.ndarray, corner) -> np.ndarray:
    """A two-pole low-pass: half the size at `corner` Hz, and a quarter for each doubling above it."""
    return 1.0 / (1.0 + (f / np.asarray(corner)) ** 2)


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

    @property
    def stop(self) -> float:
        return self.start + sum(self.lengths)


def traits(base: int) -> list[Traits]:
    """Each voice's traits, from the effect's one number."""
    order = np.random.default_rng([base, 0]).permutation(MOST)
    sides = np.linspace(-1.0, 1.0, MOST)[np.random.default_rng([base, 1]).permutation(MOST)]
    out = []
    for k in range(MOST):
        g = np.random.default_rng([base, 2, k])
        pitch = 85.0 * (220.0 / 85.0) ** g.random()
        out.append(
            Traits(
                pitch=pitch,
                tract=(pitch / 140.0) ** 0.2 * g.uniform(0.94, 1.06),
                tilt=g.uniform(0.8, 1.3),
                pace=g.uniform(3.0, 6.0),
                side=float(np.clip(sides[k] + g.uniform(-0.15, 0.15), -1.0, 1.0)),
                nearer=g.uniform(-0.2, 0.2),
                rank=(float(order[k]) + 0.5) / MOST,
            )
        )
    return out


def schedule(base: int, seconds: float, read) -> list[Phrase]:
    """Every phrase heard in a clip of `seconds`. `read(name, t)` gives a parameter's value at `t` seconds.

    Each voice takes turns of a phrase and a pause. A turn's draws come from the effect's number, the voice's place and
    the turn's number. Every voice keeps taking turns whether it is heard or not, so that more voices or less talk at
    one moment does not move the phrases of another."""
    voices = traits(base)
    out = []
    for k, voice in enumerate(voices):
        g = np.random.default_rng([base, 3, k])
        t = g.random() * (MEAN_PHRASE + 2.0)
        number = 0
        while t < seconds:
            g = np.random.default_rng([base, 4, k, number])
            length = g.uniform(1.0, 4.0)
            count = max(2, round(length * voice.pace * g.uniform(0.85, 1.15)))
            lengths = g.uniform(0.7, 1.3, count) / voice.pace
            pause_draw = g.gamma(2.0) / 2.0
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
                near = float(np.clip(float(read("near", t)) + voice.nearer, 0.0, 1.0))
                out.append(
                    Phrase(
                        voice=k,
                        number=number,
                        start=t,
                        lengths=tuple(float(x) for x in lengths),
                        whisper=ranks.index(voice.rank) < whispering,
                        corner=500.0 * 16.0**near,
                        side=voice.side * float(read("spread", t)),
                    )
                )
            t += float(np.sum(lengths)) + pause
            number += 1
    return out


def _syllables(phrase: Phrase, voice: Traits, g: np.random.Generator, times: np.ndarray):
    """The phrase's formants, pitch, loudness and bursts of noise at `times` (seconds from its start)."""
    lengths = np.array(phrase.lengths)
    starts = np.concatenate([[0.0], np.cumsum(lengths)[:-1]])
    count = len(lengths)

    # Vowel-like targets, one a syllable, drawn at random. The formants hold through the middle of a syllable and glide
    # between syllables.
    f1 = g.uniform(280.0, 800.0, count)
    f2 = g.uniform(np.maximum(f1 + 350.0, 850.0), 2300.0)
    f3 = g.uniform(np.maximum(f2 + 600.0, 2300.0), 3300.0)
    f4 = g.uniform(np.maximum(f3 + 400.0, 3400.0), 4500.0)
    knots = np.stack([starts + 0.4 * lengths, starts + 0.6 * lengths], axis=1).ravel()
    formants = [voice.tract * np.interp(times, knots, np.repeat(f, 2)) for f in (f1, f2, f3, f4)]

    # Loudness: each syllable swells and falls, with a dip between syllables, and some are stressed.
    stress = g.uniform(0.55, 1.0, count)
    which = np.clip(np.searchsorted(starts, times, side="right") - 1, 0, count - 1)
    u = np.clip((times - starts[which]) / lengths[which], 0.0, 1.0)
    loud = stress[which] * (0.12 + 0.88 * np.sin(math.pi * u) ** 0.7)

    # Pitch, in semitones about the voice's own: a glide over the phrase, a rise or fall with each syllable (turn and
    # turn about), and a waver.
    total = float(np.sum(lengths))
    glide = np.interp(times, [0.0, total], [g.uniform(0.5, 2.0), -g.uniform(1.0, 3.0)])
    accents = g.uniform(0.8, 2.5, count) * np.where(np.arange(count) % 2 == 0, 1.0, -1.0) * (1 if g.random() < 0.5 else -1)
    accent = np.interp(times, starts + 0.5 * lengths, accents)
    wobble = 0.25 * np.sin(2 * math.pi * g.uniform(4.0, 6.5) * times + g.uniform(0, 2 * math.pi)) + 0.3 * np.sin(
        2 * math.pi * g.uniform(0.9, 1.7) * times + g.uniform(0, 2 * math.pi)
    )
    pitch = np.clip(voice.pitch * 2.0 ** ((glide + accent + wobble) / 12.0), 60.0, 320.0)

    # Bursts of noise between some syllables: an s, a sh or a t.
    bursts = []
    for i in range(1, count):
        if g.random() < 0.35:
            kind = g.random()
            if kind < 0.4:
                bursts.append((starts[i], g.uniform(0.06, 0.13), g.uniform(5000.0, 7500.0), 2.0, g.uniform(0.5, 0.9)))
            elif kind < 0.7:
                bursts.append((starts[i], g.uniform(0.06, 0.13), g.uniform(2600.0, 4000.0), 2.0, g.uniform(0.5, 0.9)))
            else:
                bursts.append((starts[i], g.uniform(0.02, 0.035), g.uniform(3500.0, 5000.0), 0.8, g.uniform(0.6, 1.0)))
    return formants, loud, pitch, bursts


def _noise(shape_at, frames: int, hop: int, rate: int, g: np.random.Generator) -> np.ndarray:
    """Noise shaped frame by frame. `shape_at(seconds, freqs)` gives each frame's size at each frequency (frames by
    bins). Frames of `2 * hop` samples overlap by half under a sine window, so the noise's level is steady."""
    width = 2 * hop
    freqs = np.arange(width // 2 + 1) * rate / width
    centres = (np.arange(frames) * hop + hop) / rate
    sizes = shape_at(centres, freqs)
    spectrum = (g.standard_normal(sizes.shape) + 1j * g.standard_normal(sizes.shape)) * sizes * math.sqrt(width / 2.0)
    pieces = np.fft.irfft(spectrum, n=width, axis=1) * np.sin(math.pi * (np.arange(width) + 0.5) / width)
    out = np.zeros((frames + 1) * hop)
    out[: frames * hop] += pieces[:, :hop].ravel()
    out[hop:] += pieces[:, hop:].ravel()
    return out


def _flat(sizes: np.ndarray) -> np.ndarray:
    """Each row scaled so that the mean of its squares is 1: noise of that shape then has a level of 1."""
    return sizes / np.sqrt(np.maximum(np.mean(sizes**2, axis=1, keepdims=True), 1e-30))


def phrase_sound(phrase: Phrase, voice: Traits, base: int, rate: int) -> np.ndarray:
    """One phrase, alone, at a level of 1 over its length and fading in and out at its ends."""
    g = np.random.default_rng([base, 5, phrase.voice, phrase.number])
    size = max(1, round(sum(phrase.lengths) * rate))
    points = np.arange(math.ceil(size / rate * POINTS) + 2) / POINTS
    formants, loud, pitch, bursts = _syllables(phrase, voice, g, points)
    widths = [80.0, 130.0, 200.0, 280.0] if not phrase.whisper else [200.0, 250.0, 300.0, 350.0]
    seconds = np.arange(size) / rate

    def tract(t: np.ndarray, f: np.ndarray) -> np.ndarray:
        """The four resonators and the wall, at `t` seconds (one row each) and `f` Hz: the same for every row, or one
        row of its own for each."""
        f = f[None, :] if f.ndim == 1 else f
        shape = wall(f, phrase.corner)
        for track, width in zip(formants, widths):
            shape = shape * resonance(f, np.interp(t, points, track)[:, None], width)
        return shape

    noise_g = np.random.default_rng([base, 6, phrase.voice, phrase.number])
    hop = max(1, round(FRAME / 2 * rate))
    frames = size // hop + 1

    def at_loudness(t):
        return np.interp(t, points, loud)[:, None]

    if phrase.whisper:
        sound = _noise(lambda t, f: _flat(tract(t, f)) * at_loudness(t), frames, hop, rate, noise_g)[:size]
    else:
        sound = _voiced(tract, points, pitch, loud, voice.tilt, size, rate)
        breath = _noise(lambda t, f: _flat(tract(t, f)) * at_loudness(t), frames, hop, rate, noise_g)[:size]
        sound = sound + 0.18 * breath

    if bursts:

        def burst_shape(t, f):
            out = np.zeros((len(t), len(f)))
            for middle, length, centre, q, size_of in bursts:
                u = np.clip((t - middle + length / 2) / length, 0.0, 1.0)
                swell = size_of * np.sin(math.pi * u)
                out += swell[:, None] * _flat(band(f, centre, q)[None, :] * wall(f, phrase.corner)[None, :])
            return out

        sound = sound + _noise(burst_shape, frames, hop, rate, np.random.default_rng([base, 7, phrase.voice, phrase.number]))[:size]

    level = math.sqrt(float(np.mean(sound**2)))
    if level > 0:
        sound = sound / level
    return sound * _edges(seconds, size / rate)


def _edges(seconds: np.ndarray, total: float) -> np.ndarray:
    """1 inside a phrase, rising from 0 over `EDGE` seconds at its start and falling to 0 over it at its end."""
    rise = np.clip(seconds / EDGE, 0.0, 1.0)
    fall = np.clip((total - seconds) / EDGE, 0.0, 1.0)
    return np.sin(0.5 * math.pi * np.minimum(rise, fall)) ** 2


def _voiced(tract, points, pitch, loud, tilt, size, rate) -> np.ndarray:
    """The pulse train through the resonators: a sum of harmonics of the pitch, each the size the resonators give at its
    own frequency, none above `VOICED_TOP`. At each control point the harmonics' squares add up to 2, so the voiced
    sound has a level of 1 times the loudness."""
    seconds = np.arange(size) / rate
    turn = 2.0 * math.pi * np.cumsum(np.interp(seconds, points, pitch)) / rate
    most = int(VOICED_TOP // np.min(pitch)) + 1
    h = np.arange(1, most + 1)
    freqs = pitch[:, None] * h[None, :]  # points by harmonics
    sizes = tract(points, freqs) * h[None, :] ** -tilt
    sizes *= np.clip((VOICED_TOP - freqs) / (VOICED_TOP - VOICED_FADE), 0.0, 1.0)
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
    )

    def apply(self, samples, values):
        if self.off(values):
            return samples
        size, channels = samples.shape
        rate = self.context.rate
        base = int(self.context.rng.integers(0, 2**62))

        def read(name: str, t: float) -> float:
            return float(values[name][min(size - 1, max(0, int(t * rate)))])

        voices = traits(base)
        bus = np.zeros((size, 2 if channels == 2 else 1))
        crowd = np.zeros(size)  # the sum of the squares of the phrases' edges: how many speak at once
        for phrase in schedule(base, size / rate, read):
            start = round(phrase.start * rate)
            if start >= size:
                continue
            sound = phrase_sound(phrase, voices[phrase.voice], base, rate)[: size - start]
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
        if bus.shape[1] == 2:
            out += bus * gain[:, None]
        else:
            out += bus[:, :1] * gain[:, None]
        return out
