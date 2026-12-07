"""The loudness guard: a cap on how loud changed sound can get (`CLAUDE.md`, "Sound gets a loudness guard").

It runs after every sound effect and before the samples leave `render_sound`, and nothing in a profile or in
`render_sound`'s arguments switches it off. It is built to `docs/work-orders/AU-02a-sound-guard-and-render.md`.

What it holds to. Changed sound may not be louder than the input's own loudest moment. That is held three ways:
the level over 0.4 seconds of all channels together, the level over 0.4 seconds of the loudest single channel,
and the largest sample. Where the input is quieter than a fixed quiet level, that level is allowed instead.
[The listener sets the volume for the levelled input where levelling is on (`level`, below, order AU-16), and for
the input where it is off, so that sound's own loudest moment is the measure of what is safe at that setting. The single channel is held because a sound moved into one ear is about 3 dB louder in that ear
while the level of both together stays the same. The fixed quiet level lets a later effect add a faint tone to
a silent clip.]

What is proven, what is measured, and what is not held:

- Proven: every window of 0.4 seconds that starts on a line between blocks is at or under the caps, and every
  sample is at or under `ceiling`. [Every sample of a block gets a gain no larger than every `Q` and `R` that
  covers it.] The caps have no headroom, so a check of this allows rounding only.
- Proven, a bound: a stretch of 0.4 seconds that starts between two lines can be louder. Such a stretch lies
  inside 81 blocks, so its energy is at most that of a window on the lines plus one more block. With `m` the
  largest energy of any block of the result, its level is at most `sqrt(cap ** 2 + m / 80)`, and the same holds
  for one channel with `channel_cap`. Measured (the planning trial of 2026-12-02, nine kinds of loud sound at
  three rates): at most 0.0032 dB over `cap`, and a largest bound of 0.072 dB. The bound can never pass 3.01 dB,
  and comes near that only for sound whose loudest 0.4 seconds sit in a single block, which `ceiling` rules out
  unless the input is itself like that.
- Measured, not proven: the caps hold in the samples, and so in a file that loses nothing. An AAC or Opus file
  reads back a little differently. Measured in the trial of 2026-12-02 over 60 sounds: the loudest window came
  back up to 0.107 dB over what was written from AAC and 0.038 dB from Opus, and a single sample came back up to
  5.0 times as large. So "never louder than the input" holds in such a file only if it is written a little under
  the cap (`sensorium.io` writes those types 0.25 dB down, `LOSSY_MARGIN`; measured once). The largest sample is
  not held in those types at all, where a player cuts it off at full scale.
- Held high tones are held by a step of their own, the last (the tone step, below). Before it, nothing here told a
  held high tone from any other sound.

What it does to sound that passes a cap: it turns it down and never cuts it off flat. It is a limiter. For the
peak step the gain falls in a straight line over the 5 milliseconds before the block that holds the peak (the
attack), stays down for that block and the 40 after it (a hold of about 0.2 seconds), and rises in a straight
line over the next 5 milliseconds (the release). For the level step the gain is down over the whole of any
window that is too loud, with the same 5-millisecond lines at each side.

Blocks are 5 milliseconds (`block_length`), and a level is taken over 80 blocks, 0.4 seconds, in windows that
start on the lines between blocks. Below a sample rate of 400 a block is still at least one sample, so the window
is 80 samples and not 0.4 seconds.

The tone step (order AU-07, the adviser's rule of 2026-12-03, `docs/reports/lane-sound-dmt-notes.md`). It runs last,
after the peak step, and nothing switches it off. Its gains are at most 1, so what is proven above still holds.

- `E`, the high band: one Butterworth high-pass of two poles at 1250 Hz on each channel. With `k = tan(pi * 1250 /
  rate)` (the corner pre-warped for the bilinear transform) and `n = 1 / (1 + sqrt(2) * k + k * k)`:

      y[i] = n * x[i] - 2 * n * x[i - 1] + n * x[i - 2] - a1 * y[i - 1] - a2 * y[i - 2]
      a1 = 2 * (k * k - 1) * n        a2 = (1 - sqrt(2) * k + k * k) * n

  with silence before the start. It is about -42 dB at 110 Hz, -5.4 dB at 1 kHz, -3 dB at 1250 Hz, -1.7 dB at
  1.5 kHz and -0.01 dB at 6 kHz.
- `W`, the weight for the reference level: one one-pole high-pass at 500 Hz, on the input only. With `k = tan(pi *
  500 / rate)`: `y[i] = (x[i] - x[i - 1]) / (1 + k) - (k - 1) / (1 + k) * y[i - 1]`. It is -16 dB at 80 Hz.
- A level is the loudest single channel's, on the 5 ms block lines, as the loudness guard measures. The 0.4 s
  level is the loudness guard's window. The 8 s level is the mean over 1600 blocks, and over the whole clip where
  the clip is shorter than 8 seconds (the mean over its length, with no silence added).
- `R` is the loudest 8 s level of `W(input)`. Then, from the input:

      tone_cap = max(loudest 0.4 s level of E(input), R * 10 ** (-12 / 20), TONE_QUIET)
      held_cap = max(loudest 8 s level of E(input),   R * 10 ** (-12 / 20), TONE_QUIET)

  `TONE_QUIET` is -42 dB of full scale, 12 dB under `QUIET_LEVEL`. The 12 dB and the floor are guessed.
- Where a 0.4 s window of `E(output)` is over `tone_cap`, or an 8 s window is over `held_cap`, the window needs the
  gain `cap / level`, and the gain line of the smallest need of every window over a block multiplies every channel,
  as in the level step (the same 5 ms lines). The filter has memory, so a moving gain does not lower the band by
  exactly its own size: `E` of the result is measured again, and where a window is still over, the whole clip is
  multiplied by one constant that brings the loudest under. `E` is linear, so that last step is exact to rounding.
  The constant is at most 1 and comes after the peak step, so no sample passes `ceiling` and no level window grows.
- At a rate of 2500 or below the 1250 Hz corner is at or over half the rate, no tone over it can be held, and the
  step does nothing: `caps` gives `tone_cap` and `held_cap` as infinity there.
- The recurrences are worked in pieces of `PIECE` rows with the filter's state carried, so that no filtered array
  of the sound's size is made. Inside a piece the recurrence runs on segments of `SEGMENT` rows side by side from
  silence, and the true start of each segment is added after as the filter's own decay from the two values before
  it. That is the same recurrence (`tests/test_sound_guard.py` holds it to a loop over single samples within
  1e-12 of the loudest value).

What the tone step does not hold:

- A tone is not told from noise. A scene with highs of its own lets a tone as loud as those highs through.
- One bright burst in the loudest 8 seconds of the input raises the held cap for the whole clip.
- Nothing knows the listener's volume. Under the floors (`TONE_QUIET` and `R` minus 12 dB) the output's high band
  can be louder than the input's.
- Tones from 1 to 1.5 kHz are held only in part, since the band is 5.4 to 1.7 dB down there. A low drone rests on
  the loudness guard alone.
- A stretch that starts between block lines carries the loudness guard's bound, not the caps.
- The high band of an AAC or Opus file is not measured after encoding: what the encoder does to it is not known.
- Repeated plays, and listeners who already have tinnitus, are not considered.

Levelling (`level`, order AU-16). Levelling is a change of volume, the same as the listener turning their own knob, and
not an effect. It comes before the effects and before `caps`, so that the caps are the levelled sound's. One gain serves
the whole clip:

- The clip is cut into blocks of `round(0.4 * rate)` samples, side by side; the last part block is dropped unless the clip
  is shorter than one block, when the whole clip is one block. A block's power is the mean of the squares over its
  samples and all its channels. Blocks whose power is above -70 dB of full scale are kept (a gate, so that silence does
  not count), and the clip's level is the mean of their powers, in dB. A sample that is not finite counts as 0.
- The gain is `min(10 ** ((-23 - level) / 20), 10 ** (-1 / 20) / peak, 10 ** (24 / 20))`, and never below 1, with `peak`
  the clip's largest sample. With no block kept, or a largest sample of 0, it is 1. The -23 dB, the -1 dB, the +24 dB and
  the gate are the main session's figures (`docs/PLAN.md`, item 1), guessed.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

# How far over the input's own loudest the output may go: not at all. Decided on 2026-12-02
# (`docs/work-orders/AU-02a-sound-guard-and-render.md`). The owner may loosen it.
RELATIVE = 1.0
# The level always allowed, however quiet the input: -30 dB of full scale. Guessed.
QUIET_LEVEL = 10 ** (-30 / 20)
# The sample size always allowed, however quiet the input: -20 dB of full scale. Guessed.
QUIET_PEAK = 10 ** (-20 / 20)
# No sample passes full scale, whatever the input. By definition.
FULL = 1.0

# A level is taken over this many blocks, 0.4 seconds (80 samples where the rate is below 400, as a block is at least one sample).
WINDOW_BLOCKS = 80
# A peak's gain holds for this many blocks after the block that holds it, about 0.2 seconds.
HOLD_BLOCKS = 40
# Beyond this either way a sample is silenced: a square of it can overflow, and nothing sound holds such a value.
BEYOND = 1e9
# Rows worked on at once where an array of the samples' own size would otherwise be made.
CHUNK = 1 << 16

# The tone step. The high band's corner, in hertz: a Butterworth high-pass of two poles. The adviser's figure.
TONE_CORNER = 1250.0
# The weight's corner for the reference level, in hertz: a one-pole high-pass. The adviser's figure.
WEIGHT_CORNER = 500.0
# How far under the weighted reference level a tone may be: 12 dB. Guessed.
TONE_UNDER = 10 ** (-12 / 20)
# The high band's level always allowed, however quiet the input: -42 dB of full scale, 12 dB under QUIET_LEVEL. Guessed.
TONE_QUIET = QUIET_LEVEL * TONE_UNDER
# The held level is taken over this many blocks, 8 seconds.
HELD_BLOCKS = 1600
# Rows of a piece that the tone step's filters work on at once, with their state carried from piece to piece. It is
# smaller than CHUNK, since a piece makes a few arrays of its size and the guard may hold little beyond its one copy.
PIECE = 1 << 13
# Rows of a segment that the recurrence runs on side by side inside a piece.
SEGMENT = 64

# Levelling (AU-16). The level a clip is brought to: -23 dB of full scale. Guessed.
LEVEL_TARGET = -23.0
# The largest sample after levelling: no more than -1 dB of full scale. Guessed.
LEVEL_PEAK = -1.0
# The most levelling may raise a clip: +24 dB. Guessed.
LEVEL_MOST = 24.0
# Blocks at or under this power, in dB of full scale, are not counted in the clip's level. Guessed.
LEVEL_GATE = -70.0
# A block of the level is this many seconds.
LEVEL_BLOCK = 0.4


@dataclass(frozen=True)
class Caps:
    cap: float  # the loudest level over 0.4 seconds, all channels together
    channel_cap: float  # the loudest level over 0.4 seconds that any one channel may have
    ceiling: float  # the largest sample size
    # The tone step's caps on the high band: over 0.4 seconds and over 8 seconds, loudest single channel. A Caps built
    # by hand with three values gets the floor, the lowest these can be. `caps` gives infinity at a rate of 2500 or below.
    tone_cap: float = TONE_QUIET
    held_cap: float = TONE_QUIET


@dataclass(frozen=True)
class Guarded:
    samples: np.ndarray
    not_finite: int  # samples silenced for not being a number, or for being beyond 1e9
    cap: float
    channel_cap: float
    ceiling: float
    level_gain: float  # the smallest gain the level step used, 1.0 if it did nothing
    peak_gain: float  # the smallest gain the peak step used, 1.0 if it did nothing
    tone_gain: float = 1.0  # the smallest gain the tone step used, its constant included; 1.0 if it did nothing


def block_length(rate: int) -> int:
    """Samples in a block: 5 milliseconds, at least 1."""
    return max(1, rate // 200)


def _sound(samples, what: str) -> np.ndarray:
    samples = np.asarray(samples)
    if samples.ndim != 2 or samples.shape[1] < 1:
        raise ValueError(f"{what} must be samples by channels, with at least one channel; got shape {samples.shape}")
    return samples


def block_energies(samples, rate: int) -> np.ndarray:
    """One row for each block and one column for each channel: the mean of the squares of that channel's
    samples in the block. The last block is filled up with zeros for measuring only. No array of the samples'
    size is made."""
    samples = _sound(samples, "samples")
    size, channels = samples.shape
    b = block_length(rate)
    blocks = -(-size // b)
    out = np.zeros((blocks, channels))
    full = size // b
    if full:
        view = samples[: full * b].reshape(full, b, channels)
        out[:full] = np.einsum("ijk,ijk->ik", view, view) / b
    if blocks > full:
        tail = samples[full * b :]
        out[full] = np.einsum("jk,jk->k", tail, tail) / b
    return out


def _windows(energies: np.ndarray) -> np.ndarray:
    """The mean of each row and the 79 before it, rows before the first counting as 0. Added up window by window,
    so that no step of the sum is a difference of two large sums."""
    blocks = len(energies)
    padded = np.concatenate([np.zeros((WINDOW_BLOCKS - 1,) + energies.shape[1:]), energies])
    total = np.zeros_like(energies)
    for k in range(WINDOW_BLOCKS):
        total += padded[k : k + blocks]
    return total / WINDOW_BLOCKS


def channel_levels(samples, rate: int) -> np.ndarray:
    """For each block and each channel: the square root of the mean energy of that block and the 79 before it
    in that channel. Blocks before the start count as silence."""
    return np.sqrt(_windows(block_energies(samples, rate)))


def window_levels(samples, rate: int) -> np.ndarray:
    """For each block: the same, with the energy of a block taken as the mean over its channels."""
    return np.sqrt(_windows(block_energies(samples, rate).mean(axis=1)))


def _largest(values: np.ndarray) -> float:
    """The largest of a measured level, 0 for none. A level that is not a number counts as 0: the caps then fall
    to the quiet ones, which is the safe way for a reference that holds garbage."""
    if not values.size:
        return 0.0
    largest = float(values.max())
    return largest if math.isfinite(largest) else 0.0


def _largest_sample(samples: np.ndarray) -> float:
    if not samples.size:
        return 0.0
    largest = float(max(samples.max(), -samples.min()))
    return largest if math.isfinite(largest) else 0.0


def tone_step_runs(rate: int) -> bool:
    """Whether the tone step can work at this rate: the 1250 Hz corner must be under half the rate."""
    return rate > 2 * TONE_CORNER


def high_band_coefficients(rate: int) -> tuple[float, float, float, float, float]:
    """`(b0, b1, b2, a1, a2)` of `E`, the high band: `y[i] = b0 * x[i] + b1 * x[i - 1] + b2 * x[i - 2] - a1 * y[i - 1]
    - a2 * y[i - 2]`. A Butterworth high-pass of two poles at `TONE_CORNER`, by the bilinear transform with the
    corner pre-warped."""
    k = math.tan(math.pi * TONE_CORNER / rate)
    n = 1.0 / (1.0 + math.sqrt(2.0) * k + k * k)
    return n, -2.0 * n, n, 2.0 * (k * k - 1.0) * n, (1.0 - math.sqrt(2.0) * k + k * k) * n


def weight_coefficients(rate: int) -> tuple[float, float, float, float, float]:
    """`(b0, b1, b2, a1, a2)` of `W`, the weight for the reference level, in the same form: a one-pole high-pass at
    `WEIGHT_CORNER`, by the bilinear transform with the corner pre-warped. `b2` and `a2` are 0."""
    k = math.tan(math.pi * WEIGHT_CORNER / rate)
    return 1.0 / (1.0 + k), -1.0 / (1.0 + k), 0.0, (k - 1.0) / (1.0 + k), 0.0


def _decays(a1: float, a2: float) -> tuple[np.ndarray, np.ndarray]:
    """The recurrence `y[i] = -a1 * y[i - 1] - a2 * y[i - 2]` over `SEGMENT` rows from no input: from `y[-1] = 1,
    y[-2] = 0`, and from `y[-1] = 0, y[-2] = 1`."""
    first, second = [0.0] * SEGMENT, [0.0] * SEGMENT
    p1, p2, q1, q2 = 1.0, 0.0, 0.0, 1.0
    for i in range(SEGMENT):
        p1, p2 = -a1 * p1 - a2 * p2, p1
        q1, q2 = -a1 * q1 - a2 * q2, q1
        first[i], second[i] = p1, q1
    return np.array(first), np.array(second)


def _poles(v: np.ndarray, a1: float, a2: float, before: tuple[np.ndarray, np.ndarray], decays) -> np.ndarray:
    """`y[i] = v[i] - a1 * y[i - 1] - a2 * y[i - 2]` down each column of `v`, from `before = (y[-1], y[-2])`.

    The rows are cut into segments of `SEGMENT`. Every segment runs the recurrence from zeros, all of them side by
    side. Then the values before each segment are found segment by segment, and each segment gets their decay
    (`_decays`) added. The sum is the recurrence run straight through, to rounding."""
    rows, channels = v.shape
    count = -(-rows // SEGMENT)
    z = np.zeros((count, SEGMENT, channels))
    z.reshape(-1, channels)[:rows] = v
    last1 = np.zeros((count, channels))
    last2 = np.zeros((count, channels))
    for i in range(SEGMENT):
        column = z[:, i]
        column -= a1 * last1
        column -= a2 * last2
        last1, last2 = column, last1
    first, second = decays
    g11, g12, g21, g22 = first[-1], second[-1], first[-2], second[-2]
    starts1 = np.empty((count, channels))
    starts2 = np.empty((count, channels))
    ends1, ends2 = z[:, -1].tolist(), z[:, -2].tolist()
    for c in range(channels):
        y1, y2 = float(before[0][c]), float(before[1][c])
        for j in range(count):
            starts1[j, c], starts2[j, c] = y1, y2
            y1, y2 = ends1[j][c] + g11 * y1 + g12 * y2, ends2[j][c] + g21 * y1 + g22 * y2
    z += first[None, :, None] * starts1[:, None, :]
    z += second[None, :, None] * starts2[:, None, :]
    return z.reshape(-1, channels)[:rows]


def band_energies(samples, rate: int, coefficients) -> np.ndarray:
    """`block_energies` of the samples run through the filter of `coefficients` (`high_band_coefficients` or
    `weight_coefficients`), with silence before the start. The filter works on pieces of `PIECE` rows with its
    state carried, so that no filtered array of the samples' size is made."""
    samples = _sound(samples, "samples")
    size, channels = samples.shape
    b = block_length(rate)
    out = np.zeros((-(-size // b), channels))
    rows = b * max(1, PIECE // b)
    b0, b1, b2, a1, a2 = coefficients
    decays = _decays(a1, a2)
    x1 = x2 = y1 = y2 = np.zeros(channels)
    for start in range(0, size, rows):
        piece = np.asarray(samples[start : start + rows], dtype=np.float64)
        joined = np.concatenate([x2[None], x1[None], piece])
        v = b0 * joined[2:]
        v += b1 * joined[1:-1]
        if b2:
            v += b2 * joined[:-2]
        x1, x2 = joined[-1].copy(), joined[-2].copy()
        del joined
        y = _poles(v, a1, a2, (y1, y2), decays)
        y1, y2 = y[-1].copy(), (y[-2].copy() if len(y) > 1 else y1)
        out[start // b : start // b + -(-len(y) // b)] = block_energies(y, rate)
    return out


def chain_energies(samples, rate: int, first, second) -> np.ndarray:
    """`block_energies` of the samples run through the filter of `first` and then through the filter of `second`, each
    with silence before the start, as `band_energies` runs one (FX-56: the middle band of `sensorium.sound.features`, a
    high-pass and then a low-pass). Beside `band_energies` and not in place of it: the guard uses neither this nor its
    coefficient sets."""
    samples = _sound(samples, "samples")
    size, channels = samples.shape
    b = block_length(rate)
    out = np.zeros((-(-size // b), channels))
    rows = b * max(1, PIECE // b)
    stages = []
    for coefficients in (first, second):
        b0, b1, b2, a1, a2 = coefficients
        zero = np.zeros(channels)
        stages.append({"c": (b0, b1, b2, a1, a2), "decays": _decays(a1, a2), "x": (zero, zero), "y": (zero, zero)})
    for start in range(0, size, rows):
        y = np.asarray(samples[start : start + rows], dtype=np.float64)
        for stage in stages:
            b0, b1, b2, a1, a2 = stage["c"]
            x1, x2 = stage["x"]
            joined = np.concatenate([x2[None], x1[None], y])
            v = b0 * joined[2:]
            v += b1 * joined[1:-1]
            if b2:
                v += b2 * joined[:-2]
            stage["x"] = (joined[-1].copy(), joined[-2].copy())
            del joined
            y1, y2 = stage["y"]
            y = _poles(v, a1, a2, (y1, y2), stage["decays"])
            stage["y"] = (y[-1].copy(), (y[-2].copy() if len(y) > 1 else y1))
        out[start // b : start // b + -(-len(y) // b)] = block_energies(y, rate)
    return out


def _held_windows(energies: np.ndarray, short: np.ndarray, size: int, b: int) -> np.ndarray:
    """For each 8-second window, a row of each channel's mean energy: the windows of `HELD_BLOCKS` blocks that end on
    block `HELD_BLOCKS - 1` and after, or one window of the whole clip where it is shorter than 8 seconds (the mean
    over its length). `short` is `_windows(energies)`, whose rows from 79 on are whole windows of 80 blocks; a window
    of 1600 is the mean of 20 of them."""
    if size < HELD_BLOCKS * b:
        return (energies.sum(axis=0) * b / size)[None]
    parts = HELD_BLOCKS // WINDOW_BLOCKS
    first = HELD_BLOCKS - 1
    total = np.zeros((len(energies) - first, energies.shape[1]))
    for k in range(parts):
        total += short[first - k * WINDOW_BLOCKS : len(energies) - k * WINDOW_BLOCKS]
    return total / parts


def _band_levels(energies: np.ndarray, size: int, b: int) -> tuple[np.ndarray, np.ndarray]:
    """The loudest single channel's level of every 0.4-second window (one for each block) and of every 8-second
    window (`_held_windows`)."""
    short = _windows(energies)
    held = _held_windows(energies, short, size, b)
    return np.sqrt(short.max(axis=1)), np.sqrt(held.max(axis=1))


def tone_levels(samples, rate: int) -> tuple[float, float]:
    """The loudest 0.4-second and the loudest 8-second level of `E(samples)`, the loudest single channel's, as the tone
    step measures them. `(0.0, 0.0)` for no samples, and for a rate of 2500 or below, where there is no band."""
    samples = _sound(samples, "samples")
    if not len(samples) or not tone_step_runs(rate):
        return 0.0, 0.0
    with np.errstate(all="ignore"):
        short, held = _band_levels(band_energies(samples, rate, high_band_coefficients(rate)), len(samples), block_length(rate))
        return _largest(short), _largest(held)


def _tone_caps(reference: np.ndarray, rate: int) -> tuple[float, float]:
    if not tone_step_runs(rate):
        return math.inf, math.inf
    size = len(reference)
    if not size:
        return TONE_QUIET, TONE_QUIET
    short, held = tone_levels(reference, rate)
    with np.errstate(all="ignore"):
        weighted = band_energies(reference, rate, weight_coefficients(rate))
        reach = _largest(_band_levels(weighted, size, block_length(rate))[1])
    floor = max(reach * TONE_UNDER, TONE_QUIET)
    return max(short, floor), max(held, floor)


def caps(reference, rate: int) -> Caps:
    """The caps that sound made from `reference` (the input, before any effect) is held to.

        cap         = max(QUIET_LEVEL, RELATIVE * the largest of window_levels(reference))
        channel_cap = max(QUIET_LEVEL, RELATIVE * the largest of channel_levels(reference))
        ceiling     = min(FULL, max(QUIET_PEAK, RELATIVE * the largest sample size in reference))

    `channel_cap` is one number: the loudest that any one channel of the input gets. A channel of the output is
    held to the input's loudest channel, not to its own channel of the input, so swapping left and right is
    allowed. An empty reference has a loudest level and a largest sample of 0.

        tone_cap    = max(loudest 0.4 s level of E(reference), R * 10 ** (-12 / 20), TONE_QUIET)
        held_cap    = max(loudest 8 s level of E(reference), R * 10 ** (-12 / 20), TONE_QUIET)

    with `R` the loudest 8 s level of `W(reference)` (the module's text, "The tone step"). Both are infinity at a
    rate of 2500 or below. A reference that holds what is not a number gets the floors, as the other caps do.
    """
    reference = _sound(np.asarray(reference, dtype=np.float64), "reference")
    energies = block_energies(reference, rate)
    both = _largest(np.sqrt(_windows(energies.mean(axis=1))))
    single = _largest(np.sqrt(_windows(energies)))
    peak = _largest_sample(reference)
    tone_cap, held_cap = _tone_caps(reference, rate)
    return Caps(
        max(QUIET_LEVEL, RELATIVE * both),
        max(QUIET_LEVEL, RELATIVE * single),
        min(FULL, max(QUIET_PEAK, RELATIVE * peak)),
        tone_cap,
        held_cap,
    )


def level_gain(samples, rate: int) -> float:
    """The one gain that levels the whole clip (the module's text, "Levelling"): at least 1, and 1 for silence."""
    samples = _sound(samples, "samples")
    size, channels = samples.shape
    block = max(1, round(LEVEL_BLOCK * rate))
    blocks = size // block if size >= block else (1 if size else 0)
    length = block if size >= block else size
    gate = 10 ** (LEVEL_GATE / 10)
    kept, count, peak = 0.0, 0, 0.0
    step = max(1, CHUNK // max(1, length))
    for first in range(0, blocks, step):
        last = min(blocks, first + step)
        part = np.asarray(samples[first * length : last * length], dtype=np.float64)
        with np.errstate(invalid="ignore"):
            part = np.where(np.isfinite(part), part, 0.0)
        view = part.reshape(last - first, length * channels)
        powers = np.einsum("ij,ij->i", view, view) / (length * channels)
        loud = powers[powers > gate]
        kept += float(loud.sum())
        count += len(loud)
    # The largest sample is the whole clip's, the part block that is not measured included.
    for start in range(0, size, CHUNK):
        part = np.asarray(samples[start : start + CHUNK], dtype=np.float64)
        with np.errstate(invalid="ignore"):
            finite = np.abs(part[np.isfinite(part)])
        if finite.size:
            peak = max(peak, float(finite.max()))
    if not count or peak == 0.0:
        return 1.0
    level = 10 * math.log10(kept / count)
    gain = min(10 ** ((LEVEL_TARGET - level) / 20), 10 ** (LEVEL_PEAK / 20) / peak, 10 ** (LEVEL_MOST / 20))
    return max(1.0, gain)


def level(samples, rate: int) -> tuple[np.ndarray, float]:
    """`(levelled samples, gain)`: the clip times the one gain of `level_gain`. Where the gain is 1 the very array given
    comes back, the same object. Levelling is a change of volume, not an effect; it comes before the effects and before
    `caps`, so that the caps are the levelled sound's."""
    samples = _sound(samples, "samples")
    gain = level_gain(samples, rate)
    if gain == 1.0:
        return samples, 1.0
    return np.asarray(samples, dtype=np.float64) * gain, gain


def _silence_what_is_not_a_number(x: np.ndarray) -> int:
    """Sets every sample that is not finite, or is beyond 1e9 either way, to 0 in place. Returns how many."""
    count = 0
    for start in range(0, len(x), CHUNK):
        part = x[start : start + CHUNK]
        with np.errstate(invalid="ignore"):
            bad = ~np.isfinite(part) | (np.abs(part) > BEYOND)
        found = int(np.count_nonzero(bad))
        if found:
            part[bad] = 0.0
            count += found
    return count


def _smallest_over(values: np.ndarray, reach: int, back: bool) -> np.ndarray:
    """For each block, the smallest of `values` over `reach` blocks: that block and the `reach - 1` after it
    (blocks past the end count as 1), or, with `back`, that block and the `reach - 1` before it (blocks before
    the start count as 1)."""
    blocks = len(values)
    out = values.copy()
    for k in range(1, reach):
        if k >= blocks:
            break
        if back:
            np.minimum(out[k:], values[: blocks - k], out=out[k:])
        else:
            np.minimum(out[: blocks - k], values[k:], out=out[: blocks - k])
    return out


def _apply_gains(x: np.ndarray, per_block: np.ndarray, rate: int) -> None:
    """Multiplies every channel of `x` in place by the gain line of `per_block`, one gain for each block. The
    gain at the edge between two blocks is the smaller of the two, the first and last edges take their one
    block's gain, and the gain of a sample runs in a straight line between the edges of its block. One gain
    serves all channels, so the sound keeps its place between the ears."""
    b = block_length(rate)
    edges = np.minimum(np.concatenate([[1.0], per_block]), np.concatenate([per_block, [1.0]]))
    along = np.arange(len(edges), dtype=np.float64)
    for start in range(0, len(x), CHUNK):
        stop = min(start + CHUNK, len(x))
        gain = np.interp(np.arange(start, stop) / b, along, edges)
        x[start:stop] *= gain[:, None]


def _loudness(x: np.ndarray, rate: int, limits: Caps) -> tuple[float, float]:
    """The loudness guard's level step and peak step (steps 3 and 4 of `guard`), in place on `x`, which holds no
    value that is not finite. Returns the smallest gain of each, 1.0 for a step that did nothing."""
    level_gain = peak_gain = 1.0
    size, channels = x.shape
    if not size:
        return level_gain, peak_gain
    b = block_length(rate)
    blocks = -(-size // b)

    energies = block_energies(x, rate)
    both = np.sqrt(_windows(energies.mean(axis=1)))
    single = np.sqrt(_windows(energies)).max(axis=1)
    del energies
    with np.errstate(divide="ignore"):
        need = np.minimum(
            np.where(both > limits.cap, limits.cap / np.maximum(both, 1e-300), 1.0),
            np.where(single > limits.channel_cap, limits.channel_cap / np.maximum(single, 1e-300), 1.0),
        )
    allowed = _smallest_over(need, WINDOW_BLOCKS, back=False)
    if allowed.min() < 1.0:
        _apply_gains(x, allowed, rate)
        level_gain = float(allowed.min())

    full = size // b
    peaks = np.zeros(blocks)
    if full:
        view = x[: full * b].reshape(full, b, channels)
        peaks[:full] = np.maximum(view.max(axis=(1, 2)), -view.min(axis=(1, 2)))
    if blocks > full:
        tail = x[full * b :]
        peaks[full] = max(tail.max(), -tail.min())
    needed = np.where(peaks > limits.ceiling, limits.ceiling / np.maximum(peaks, 1e-300), 1.0)
    held = _smallest_over(needed, HOLD_BLOCKS + 1, back=True)
    if held.min() < 1.0:
        _apply_gains(x, held, rate)
        np.clip(x, -limits.ceiling, limits.ceiling, out=x)
        peak_gain = float(held.min())
    return level_gain, peak_gain


def _over(levels: np.ndarray, cap: float) -> np.ndarray:
    """The gain each window needs to come to `cap`: `cap / level` where the level is over it, 1 elsewhere."""
    return np.where(levels > cap, cap / np.maximum(levels, 1e-300), 1.0)


def _tone_step(x: np.ndarray, rate: int, limits: Caps) -> float:
    """The tone step (step 5 of `guard`), in place on `x`. Returns the smallest gain it used, its constant
    included, 1.0 if it did nothing."""
    size = len(x)
    if not size or not tone_step_runs(rate):
        return 1.0
    b = block_length(rate)
    blocks = -(-size // b)
    coefficients = high_band_coefficients(rate)
    short, held = _band_levels(band_energies(x, rate, coefficients), size, b)
    need = _smallest_over(_over(short, limits.tone_cap), WINDOW_BLOCKS, back=False)
    held_need = _over(held, limits.held_cap)
    if len(held_need) == 1:  # one window of the whole clip, over every block
        need = np.minimum(need, held_need[0])
    else:  # the windows that end on block 1599 and after
        ends = np.ones(blocks)
        ends[HELD_BLOCKS - 1 :] = held_need
        need = np.minimum(need, _smallest_over(ends, HELD_BLOCKS, back=False))
    gain = float(need.min())
    if gain >= 1.0:
        return 1.0
    _apply_gains(x, need, rate)
    # The filter has memory, so the moving gain need not have lowered every window of the band by its own size.
    short, held = _band_levels(band_energies(x, rate, coefficients), size, b)
    trim = min(1.0, float(_over(short, limits.tone_cap).min()), float(_over(held, limits.held_cap).min()))
    if trim < 1.0:
        x *= trim
    return gain * trim


def guard(samples, rate: int, reference=None, *, limits: Caps | None = None) -> Guarded:
    """Holds `samples` to the caps of `reference`, or to `limits`, and returns the result and what was done.

    Exactly one of `reference` and `limits` is given, and a `ValueError` otherwise. `limits` is a `Caps` that
    `caps` worked out from the input before any effect ran. `render_sound` gives `limits`, so that an effect
    that writes into the sound it was handed cannot raise the caps it is held to. Given `reference`, the guard
    works the caps out from it at once.

    1. What is not a number becomes silence: a sample that is not finite, or is beyond 1e9 either way, is set
       to 0 and counted.
    2. The caps are `limits`, or come from `reference`: the sound before any effect.
    3. The level step. With `L` the `window_levels` of the samples and `M` the largest of their
       `channel_levels` in each block, the window that ends at block `e` needs the gain `Q[e]`: the smallest of
       1, `cap / L[e]` where `L[e]` is above `cap`, and `channel_cap / M[e]` where `M[e]` is above
       `channel_cap`. Block `b` may have no more gain than `N[b]`, the smallest `Q` of blocks `b` to `b + 79`.
       The gain line of `N` multiplies every channel.
    4. The peak step, on the result of step 3. With `P[b]` the largest sample size in block `b` over all
       channels, the block needs `R[b] = ceiling / P[b]` where `P[b]` is above `ceiling`, and 1 elsewhere.
       Block `b` may have no more gain than `H[b]`, the smallest `R` of blocks `b - 40` to `b`. The gain line
       of `H` multiplies every channel, and then the samples are held to `-ceiling` to `ceiling`, which moves a
       sample by rounding only.
    5. The tone step, on the result of step 4 (the module's text, "The tone step"): where a window of the high
       band `E` is over `tone_cap` (0.4 seconds) or `held_cap` (8 seconds), a gain line as in step 3 over every
       channel, and then, where `E` of that is still over, one constant over the whole clip. Steps 3 and 4 are
       `_loudness` and step 5 is `_tone_step`.
    6. A step whose gains are all 1 leaves the samples as they are, to the last bit.

    One copy of the samples is made and worked on in place. No second array of the samples' size is made.
    Neither `samples` nor `reference` is written into.
    """
    if (reference is None) == (limits is None):
        raise ValueError("give the guard exactly one of reference and limits")
    if limits is not None and not isinstance(limits, Caps):
        raise ValueError(f"limits is the Caps that caps() gives, not {type(limits).__name__}")
    _sound(samples, "samples")
    if limits is None:
        limits = caps(reference, rate)
    x = np.array(samples, dtype=np.float64, order="C")
    not_finite = _silence_what_is_not_a_number(x)
    level_gain, peak_gain = _loudness(x, rate, limits)
    tone_gain = _tone_step(x, rate, limits)
    return Guarded(x, not_finite, limits.cap, limits.channel_cap, limits.ceiling, level_gain, peak_gain, tone_gain)
