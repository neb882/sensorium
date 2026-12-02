"""Test sounds made in code, as `sensorium/synth.py` makes test pictures.

Each function takes `rate` and returns a sound: a float64 array of `round(seconds * rate)` samples by channels,
with full scale at 1.0. Nothing is read from a file, and no sound file is in the repository. For `tone`, `sweep`
and `clicks`, channel `c` is the first channel times `0.5 ** c`, so that swapped channels show. The noise comes
from the repository's own whole-number hash (`sensorium/lattice.py`), as the test pictures' speckle does, so
every machine and every version of NumPy makes the same samples.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.lattice import height


def _count(rate: int, seconds: float) -> int:
    return round(seconds * rate)


def _channels(first: np.ndarray, channels: int) -> np.ndarray:
    return np.stack([first * 0.5**c for c in range(channels)], axis=1)


def tone(rate: int, seconds: float = 1.0, hertz: float = 440.0, amplitude: float = 0.25, channels: int = 1) -> np.ndarray:
    """`amplitude * sin(2 * pi * hertz * n / rate)`."""
    n = np.arange(_count(rate, seconds))
    return _channels(amplitude * np.sin(2.0 * np.pi * hertz * n / rate), channels)


def sweep(
    rate: int, seconds: float = 2.0, low: float = 100.0, high: float = 8000.0, amplitude: float = 0.25, channels: int = 1
) -> np.ndarray:
    """A tone that climbs from `low` to `high` hertz over `seconds`, evenly in octaves."""
    t = np.arange(_count(rate, seconds)) / rate
    k = math.log(high / low)
    return _channels(amplitude * np.sin(2.0 * np.pi * low * seconds / k * (np.exp(t / seconds * k) - 1.0)), channels)


def clicks(rate: int, seconds: float = 1.0, every: float = 0.25, amplitude: float = 0.5, channels: int = 1) -> np.ndarray:
    """Silence with one sample of `amplitude` at each `round(j * every * rate)`."""
    first = np.zeros(_count(rate, seconds))
    j = 0
    while (at := round(j * every * rate)) < len(first):
        first[at] = amplitude
        j += 1
    return _channels(first, channels)


def noise(rate: int, seconds: float = 1.0, amplitude: float = 0.25, channels: int = 1, seed: int = 0) -> np.ndarray:
    """For channel `c`, `2 * amplitude * height(n, c, 0, seed, 0)`: from `-amplitude` up to `amplitude`, and each
    channel its own noise."""
    n = np.arange(_count(rate, seconds))
    return np.stack([2.0 * amplitude * height(n, c, 0, seed, 0) for c in range(channels)], axis=1)


def silence(rate: int, seconds: float = 1.0, channels: int = 1) -> np.ndarray:
    return np.zeros((_count(rate, seconds), channels))


SOUNDS = {"tone": tone, "sweep": sweep, "clicks": clicks, "noise": noise, "silence": silence}
