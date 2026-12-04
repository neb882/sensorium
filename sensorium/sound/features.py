"""What the picture hears (FX-35): four features of a clip's sound, each from 0 to 1, 100 times a second.

A picture parameter can follow them through its profile's `hears` (`docs/PROFILES.md`). They are worked out from the
input's sound before any sound effect, and after `--level` where that is on. The page works out the same numbers in
`web/lib/sound/features.js`, held to these within 1e-9 by `web/tests/hears.test.mjs`. Every constant here is guessed:
nobody has rated how well a picture that follows them answers what is heard.

- `level`: the loudness of 50 ms blocks, in dB, set between the clip's 10th and 99th percentile and smoothed over
  100 ms.
- `onset`: how far the energy of the 50 ms block rose over the mean of the half second before it, falling back to 0
  over 0.3 seconds.
- `low`: as `level`, of the sound under 300 Hz (a Butterworth low-pass of two poles).
- `high`: as `level`, of the sound over 2.5 kHz (a Butterworth high-pass of two poles); 0 at a rate of 5000 or under.

A sample `k` is at `k * step` seconds, where `step` is two of the guard's blocks (`block_length`): 10 ms where the rate
is a multiple of 200. Its 50 ms block is the ten blocks from 25 ms before it to 25 ms after, blocks before the start or
after the end counting as silence. A clip with no sound, and a still, has every feature at 0.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np

from sensorium.sound.guard import band_energies, block_energies, block_length

FEATURES = ("level", "onset", "low", "high")
LOW_CORNER = 300.0  # Hz
HIGH_CORNER = 2500.0  # Hz
SPAN = 10  # blocks of the guard in a feature's 50 ms block, centred on the sample
BEFORE = 50  # samples in the mean an onset rises over: half a second
SMOOTH = 10  # samples a level is smoothed over: 100 ms, from 5 before to 4 after
FLOOR = 1e-10  # an energy added before a level is taken in dB: -100 dB
LOW_PERCENTILE, HIGH_PERCENTILE = 10.0, 99.0
LEAST_RANGE = 3.0  # dB: a clip whose levels span less than this is set over this many dB above its 10th percentile
ONSET_DB = 6.0  # a rise of this many dB over the half second before it is an onset of 1
FALL = 0.3  # seconds an onset of 1 takes to fall back to 0


def low_coefficients(rate: int) -> tuple[float, float, float, float, float]:
    """`(b0, b1, b2, a1, a2)` of a Butterworth low-pass of two poles at `LOW_CORNER`, by the bilinear transform with the
    corner pre-warped, in the form of `guard.high_band_coefficients`."""
    k = math.tan(math.pi * LOW_CORNER / rate)
    n = 1.0 / (1.0 + math.sqrt(2.0) * k + k * k)
    return k * k * n, 2.0 * k * k * n, k * k * n, 2.0 * (k * k - 1.0) * n, (1.0 - math.sqrt(2.0) * k + k * k) * n


def high_coefficients(rate: int) -> tuple[float, float, float, float, float]:
    """The same of a Butterworth high-pass of two poles at `HIGH_CORNER`."""
    k = math.tan(math.pi * HIGH_CORNER / rate)
    n = 1.0 / (1.0 + math.sqrt(2.0) * k + k * k)
    return n, -2.0 * n, n, 2.0 * (k * k - 1.0) * n, (1.0 - math.sqrt(2.0) * k + k * k) * n


@dataclass(frozen=True)
class Hearing:
    """The features of one clip's sound: `step` seconds between samples, and one array a feature."""

    step: float = 0.01
    values: dict[str, np.ndarray] = field(default_factory=dict)

    def at(self, seconds: float) -> dict[str, float]:
        """Each feature at this many seconds: the straight line between the two samples either side, the first sample
        before the first and the last after the last. All 0 for a clip with no sound."""
        out = {}
        for name in FEATURES:
            v = self.values.get(name)
            if v is None or not len(v):
                out[name] = 0.0
                continue
            x = min(max(seconds / self.step, 0.0), len(v) - 1.0)
            i = int(math.floor(x))
            if i >= len(v) - 1:
                out[name] = float(v[-1])
            else:
                out[name] = float(v[i] + (v[i + 1] - v[i]) * (x - i))
        return out


SILENT = Hearing()


def _windows(energy: np.ndarray) -> np.ndarray:
    """For each sample `k`, the mean of blocks `2k - 5` to `2k + 4`, those outside counting as 0, added in order."""
    count = -(-len(energy) // 2)
    half = SPAN // 2
    padded = np.concatenate([np.zeros(half), energy, np.zeros(SPAN + 1)])
    total = np.zeros(count)
    for j in range(SPAN):
        total += padded[j : j + 2 * count : 2]
    return total / SPAN


def _percentile(values: np.ndarray, q: float) -> float:
    """The linear percentile of NumPy, written out so that the page can do the same: sorted, at `(n - 1) * q / 100`."""
    ordered = np.sort(values)
    at = (len(ordered) - 1) * q / 100.0
    lo = int(math.floor(at))
    hi = min(lo + 1, len(ordered) - 1)
    return float(ordered[lo] + (ordered[hi] - ordered[lo]) * (at - lo))


def _level(window: np.ndarray) -> np.ndarray:
    """A window's energies as dB, set from the 10th percentile (0) to the 99th (1) and held there, then smoothed."""
    db = 10.0 * np.log10(window + FLOOR)
    bottom = _percentile(db, LOW_PERCENTILE)
    top = _percentile(db, HIGH_PERCENTILE)
    span = max(top - bottom, LEAST_RANGE)
    set_ = np.clip((db - bottom) / span, 0.0, 1.0)
    count = len(set_)
    total = np.zeros(count)
    present = np.zeros(count)
    half = SMOOTH // 2
    for j in range(-half, SMOOTH - half):
        lo, hi = max(0, -j), min(count, count - j)
        if hi > lo:
            total[lo:hi] += set_[lo + j : hi + j]
            present[lo:hi] += 1.0
    return total / present


def _onset(window: np.ndarray, step: float) -> np.ndarray:
    count = len(window)
    total = np.zeros(count)
    gap = SPAN // 2  # the window `gap` samples back ends where this one starts
    for j in range(gap, gap + BEFORE):
        if j < count:
            total[j:] += window[: count - j]
    mean = total / BEFORE
    floor = max(_percentile(window, LOW_PERCENTILE), FLOOR)
    rise = np.clip(10.0 * np.log10((window + floor) / (mean + floor)) / ONSET_DB, 0.0, 1.0)
    fall = step / FALL
    out = np.empty(count)
    last = 0.0
    for k, r in enumerate(rise.tolist()):
        last = max(r, last - fall)
        out[k] = last
    return out


def hearing(samples, rate: int) -> Hearing:
    """The features of a sound (samples by channels, float64, as everywhere in `sensorium.sound`)."""
    samples = np.asarray(samples, dtype=np.float64)
    if samples.ndim != 2 or samples.shape[1] < 1:
        raise ValueError(f"samples must be samples by channels, with at least one channel; got shape {samples.shape}")
    step = 2 * block_length(rate) / rate
    if not len(samples):
        return Hearing(step)
    whole = _windows(block_energies(samples, rate).mean(axis=1))
    low = _windows(band_energies(samples, rate, low_coefficients(rate)).mean(axis=1))
    values = {"level": _level(whole), "onset": _onset(whole, step), "low": _level(low)}
    if rate > 2 * HIGH_CORNER:
        values["high"] = _level(_windows(band_energies(samples, rate, high_coefficients(rate)).mean(axis=1)))
    else:
        values["high"] = np.zeros(len(whole))
    return Hearing(step, values)
