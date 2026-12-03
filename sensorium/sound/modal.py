"""Modal synthesis for the knocks and the heartbeat (`sensorium/sound/effects/knocks.py`, `heartbeat.py`): a short
impulse into a few damped resonances, and what they share.

`u`, `between`, `recur`, `resonate` and `wall` are copies of the voices' own (`sensorium/sound/effects/
auditory_hallucination.py`) as they stood on 2026-12-03, kept apart so that the voices can change without moving the
knocks and the heartbeat. Only `knocks.py` and `heartbeat.py` use this module. The arithmetic of each is written out in
the voices' module text; `resonate` with its pole held still is the classic resonator
`y[n] = A x[n] + 2 r cos(t) y[n-1] - r**2 y[n-2]`, with `r = exp(-pi * B / rate)`, `t = 2 * pi * F / rate` and
`A = 1 - 2 r cos(t) + r**2`, whose sound falls by 60 dB in `log(1000) / (pi * B)` seconds.

How loud. `clip_peak` is, for each sample, the clip's largest sample over the 3 seconds before (all channels, in the
guard's blocks of 5 milliseconds), and `reference` is half of that or half the guard's quiet peak (`QUIET_PEAK`, -20 dB
of full scale), whichever is larger. At `amount` 1 an event's largest sample is `reference`: half the clip's own largest
nearby, so that the two together seldom pass the guard's ceiling, which is never below the clip's largest sample or
the quiet peak.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.lattice import height
from sensorium.sound.guard import QUIET_PEAK, block_length

# The clip's largest sample is taken over this many seconds before each moment.
BEFORE = 3.0
# At `amount` 1 an event's largest sample is this share of the clip's largest over the seconds before.
SHARE = 0.5


def u(a, b, n: int, seed: int, kind: int):
    """A number from 0 up to 1 from the whole-number hash: one for each `a` when `a` is an array."""
    return height(a, b, int(n), seed, kind) + 0.5


def between(low: float, high: float, draw):
    return low + (high - low) * draw


def recur(x: np.ndarray, p: np.ndarray, size: int) -> np.ndarray:
    """`z[n] = p[b] * z[n-1] + x[n]`, `z[-1] = 0`, with `p[b]` the pole of the block of `size` samples that holds `n`,
    worked block by block in closed form, `z = p**(n+1) * z0 + p**n * cumsum(x / p**n)`. `abs(p) ** -size` must stay
    under about 10**4."""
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


def resonate(x: np.ndarray, centre: np.ndarray, width: float, size: int, rate: int) -> np.ndarray:
    """A two-pole resonator with its centre (Hz) read once a block of `size` samples: 1 at no frequency and about
    `centre / width` at the centre."""
    r = math.exp(-math.pi * width / rate)
    t = 2.0 * math.pi * np.asarray(centre, dtype=np.float64) / rate
    p = r * np.exp(1j * t)
    first = 1.0 - 2.0 * r * np.cos(t) + r * r
    k = 2.0 * first * p / (p - np.conj(p))
    z = recur(x, p, size)
    return np.real(np.repeat(k, size)[: len(x)] * z)


def wall(x: np.ndarray, corner: float, rate: int) -> np.ndarray:
    """Two averaging steps in a row, 6 dB down at `corner` Hz."""
    a = 1.0 - math.exp(-2.0 * math.pi * corner / rate)
    r = 1.0 - a
    size = max(1, min(4096, int(9.2 / -math.log(r)))) if r > 0 else 1
    blocks = -(-len(x) // size)
    poles = np.full(blocks, r)
    return recur(a * recur(a * x, poles, size), poles, size)


def width(fall: float) -> float:
    """The width in Hz of a resonance whose sound falls by 60 dB in `fall` seconds."""
    return math.log(1000.0) / (math.pi * fall)


def ring(x: np.ndarray, modes, rate: int) -> np.ndarray:
    """`x` through each resonance `(frequency, fall, weight)` side by side, each fed `weight / frequency` of it, which
    makes its ring about `weight` times the same size whatever its frequency."""
    size = block_length(rate)
    blocks = -(-len(x) // size)
    out = np.zeros(len(x))
    for frequency, fall, weight in modes:
        out += resonate(x * (weight / frequency), np.full(blocks, frequency), width(fall), size, rate)
    return out


def pulse(seconds: float, rate: int) -> np.ndarray:
    """A raised sine over `seconds`: the shape of an impulse."""
    n = max(2, round(seconds * rate))
    return np.sin(math.pi * (np.arange(n) + 0.5) / n) ** 2


def largest(x: np.ndarray) -> float:
    return float(np.max(np.abs(x))) if len(x) else 0.0


def clip_peak(samples: np.ndarray, rate: int) -> np.ndarray:
    """For each sample, the clip's largest sample size over the `BEFORE` seconds up to it: over the blocks of the
    guard's length that end with the sample's own, all channels together (at the start, over what there is)."""
    size, channels = samples.shape
    b = block_length(rate)
    blocks = -(-size // b)
    padded = np.zeros((blocks * b, channels))
    padded[:size] = np.abs(samples)
    peaks = padded.reshape(blocks, b * channels).max(axis=1)
    reach = max(1, round(BEFORE / (b / rate)))
    # The largest over `reach` blocks ending at each, by doubling: after step k each holds the largest of 2**k blocks.
    out = peaks.copy()
    span = 1
    while span < reach:
        step = min(span, reach - span)
        if step < blocks:
            out[step:] = np.maximum(out[step:], out[: blocks - step])
        span += step
    return np.repeat(out, b)[:size]


def reference(samples: np.ndarray, rate: int) -> np.ndarray:
    """For each sample, an event's largest sample at `amount` 1: `SHARE` of the larger of `clip_peak` and
    `QUIET_PEAK`."""
    return SHARE * np.maximum(clip_peak(samples, rate), QUIET_PEAK)


def pan(side: float) -> tuple[float, float]:
    """The gains of the left and the right ear for a place `side` from -1 (left) to 1 (right): equal power, with the
    nearer ear at 1, so that the event's largest sample is the same in that ear as alone."""
    angle = (side + 1.0) * math.pi / 4.0
    left, right = math.cos(angle), math.sin(angle)
    top = max(left, right)
    return left / top, right / top
