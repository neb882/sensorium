"""The loudness guard: a cap on how loud changed sound can get (`CLAUDE.md`, "Sound gets a loudness guard").

It runs after every sound effect and before the samples leave `render_sound`, and nothing in a profile or in
`render_sound`'s arguments switches it off. It is built to `docs/work-orders/AU-02a-sound-guard-and-render.md`.

What it holds to. Changed sound may not be louder than the input's own loudest moment. That is held three ways:
the level over 0.4 seconds of all channels together, the level over 0.4 seconds of the loudest single channel,
and the largest sample. Where the input is quieter than a fixed quiet level, that level is allowed instead.
[A listener has set the volume for the input, so the input's own loudest moment is the measure of what is safe
at that setting. The single channel is held because a sound moved into one ear is about 3 dB louder in that ear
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
- Not held, and not built yet: nothing here tells a held high tone from any other sound. A ringing tone at
  6 kHz that stays under the caps passes. A guard for that is not built yet, and no effect that adds a tone is
  ordered before it exists.

What it does to sound that passes a cap: it turns it down and never cuts it off flat. It is a limiter. For the
peak step the gain falls in a straight line over the 5 milliseconds before the block that holds the peak (the
attack), stays down for that block and the 40 after it (a hold of about 0.2 seconds), and rises in a straight
line over the next 5 milliseconds (the release). For the level step the gain is down over the whole of any
window that is too loud, with the same 5-millisecond lines at each side.

Blocks are 5 milliseconds (`block_length`), and a level is taken over 80 blocks, 0.4 seconds, in windows that
start on the lines between blocks. Below a sample rate of 400 a block is still at least one sample, so the window
is 80 samples and not 0.4 seconds.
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


@dataclass(frozen=True)
class Caps:
    cap: float  # the loudest level over 0.4 seconds, all channels together
    channel_cap: float  # the loudest level over 0.4 seconds that any one channel may have
    ceiling: float  # the largest sample size


@dataclass(frozen=True)
class Guarded:
    samples: np.ndarray
    not_finite: int  # samples silenced for not being a number, or for being beyond 1e9
    cap: float
    channel_cap: float
    ceiling: float
    level_gain: float  # the smallest gain the level step used, 1.0 if it did nothing
    peak_gain: float  # the smallest gain the peak step used, 1.0 if it did nothing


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


def caps(reference, rate: int) -> Caps:
    """The caps that sound made from `reference` (the input, before any effect) is held to.

        cap         = max(QUIET_LEVEL, RELATIVE * the largest of window_levels(reference))
        channel_cap = max(QUIET_LEVEL, RELATIVE * the largest of channel_levels(reference))
        ceiling     = min(FULL, max(QUIET_PEAK, RELATIVE * the largest sample size in reference))

    `channel_cap` is one number: the loudest that any one channel of the input gets. A channel of the output is
    held to the input's loudest channel, not to its own channel of the input, so swapping left and right is
    allowed. An empty reference has a loudest level and a largest sample of 0.
    """
    reference = _sound(np.asarray(reference, dtype=np.float64), "reference")
    energies = block_energies(reference, rate)
    both = _largest(np.sqrt(_windows(energies.mean(axis=1))))
    single = _largest(np.sqrt(_windows(energies)))
    peak = _largest_sample(reference)
    return Caps(
        max(QUIET_LEVEL, RELATIVE * both),
        max(QUIET_LEVEL, RELATIVE * single),
        min(FULL, max(QUIET_PEAK, RELATIVE * peak)),
    )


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
    5. A step whose gains are all 1 leaves the samples as they are, to the last bit.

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
    level_gain = peak_gain = 1.0
    size, channels = x.shape
    if size:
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
    return Guarded(x, not_finite, limits.cap, limits.channel_cap, limits.ceiling, level_gain, peak_gain)
