"""Static: a band of noise added to the clip's sound, in bursts or held, whose band can climb along the slider.

The Effect Index has no entry for it, so it takes a plain name, `static`, and is marked `index_entry = False`. It is built
to two things in the references' sound that no other built effect makes (order AU-22):

- The bursts of harsh static in video 4 of the deliriant references: distant voices, then about 6 seconds of static, on
  a loop of about 39 seconds (`docs/REFERENCES.md`; described and measured). It is built to that sound's shape and never
  to its level: that static is at full scale, and the loudness guard holds every output under the input's loudest moment.
- The rush that climbs on the way into the top of DMT: a wind-like noise whose pitch rises 8 to 12 dB into the passage
  (`docs/REFERENCES.md`, "Clips that show a way into the top of DMT"; described by a second model, reply 044). Here the
  band climbs by the profile's curves over the slider, not by a clock.

Every figure here is guessed, and nobody has listened to any of it.

The arithmetic, at `rate` samples a second, for sample `n` with every value read at its own sample unless said:

    noise     e[n, c] = 2 * sqrt(3) * height(n, c, 0, seed, 1)               unit mean square, channel c = 0 or 1
    edges     fl = low, fh = max(high, fl * 2 ** (1 / 3)), then fh = min(fh, 0.45 * rate), fl = min(fl, fh / 2 ** (1 / 3)),
              read at the first sample of each block of `block_length(rate)` samples (5 ms; the guard's blocks, counted
              from the clip's start)
    band      e through a Butterworth high-pass of three poles at fl and then a low-pass of three poles at fh (18 dB an
              octave each), by the bilinear transform with each corner pre-warped: for each, one section of one pole and
              one of two (Q 1), each `y[i] = b0 x[i] + b1 x[i-1] + b2 x[i-2] - a1 y[i-1] - a2 y[i-2]` with the block's
              coefficients and its state carried across blocks
    size      the band's power gain for white noise, from the analog filter: P = (pi / 3) * (fh - fl) / (1 - (fl / fh) ** 6)
              / (rate / 2), and the band's output is divided by sqrt(P). P is never under the digital filter's own
              gain, and over it by at most 0.26 dB at 48000, 0.30 at 44100, 0.87 at 22050, 1.25 at 16000 and 1.42 at
              8000, worst for the narrowest band at the top (measured over a 30 by 30 grid of the parameters' ranges,
              the report of AU-22, and held by `tests/test_static.py`): the noise is then that much quieter than its
              stated size, never louder
    grit      h[k] = 2 * (height(k, 0, 0, seed, 2) + 0.5), k = floor(n * 30 / rate): a new height every thirtieth of a second;
              a jump goes from h[k - 1] to h[k] over 2 ms by a raised cosine (h[-1] = h[0]);
              G[n] = ((1 - grit) + grit * level[n]) / sqrt(1 + grit ** 2 / 3), whose mean square is 1
    width     right = ((1 - w) * b1 + w * b2) / sqrt((1 - w) ** 2 + w ** 2), left = b1, with b1 and b2 the band of channel
              0's and channel 1's noise
    level     A[n] = amount[n] * 10 ** (-6 / 20) * max(clip_level[n], QUIET_LEVEL)    (clip_level of the input, below)
    out[n]    = x[n] + A[n] * gate[n] * G[n] * band[n] / sqrt(P)

How loud. At `amount` 1 the noise's level is 6 dB under the clip's own level over the 3 seconds before (`clip_level` of
`auditory_hallucination.py`, read from the input before the profile's first sound effect, `SoundContext.source`, or from
the sound handed in when the effect is run alone), and 6 dB under the guard's quiet level (`QUIET_LEVEL`, -30 dB of full
scale) over a quieter clip. Below 1 it is `amount` times that. The loudness guard runs after this effect, as after every
sound effect (`sensorium/sound/render.py`), and nothing here turns it off or works round it.

When. `gate[n]` is 1 wherever `every` is exactly 0 (the noise is held). Elsewhere it is the bursts' envelope, and 0
between bursts, so that between them the added sound is exactly 0. The bursts are placed by a walk over the clip, in
seconds: the first candidate is at `u * E(0)`, with `u = height(0, 0, 0, seed, 3) + 0.5` and `E(t) = max(every(t), hold(t)
+ 0.5)`. At a candidate `t` with `every(t)` above 0 a burst starts, `hold(t)` seconds long; the next candidate is at
`t + hold(t) + 0.5 + (E(t) - hold(t) - 0.5) * g[k]`, with `g[k]` half the sum of two waits drawn from an exponential (a
gamma of shape 2 and mean 1, from `height(1, k, 0, seed, 3)` and `height(2, k, 0, seed, 3)`, as `knocks.py` places its
knocks) for the `k`-th candidate. At a candidate where `every` is 0 no burst starts and the next is `hold(t) + 0.5`
seconds on. So bursts never overlap. A burst starts at sample `round(t * rate)` and is `round(hold * rate)` samples long;
it fades in and out over a quarter of a second each, a raised cosine `0.5 - 0.5 * cos(pi * m / F)` with `F =
round(0.25 * rate)` at `m` samples from either end, applied after the band; one that the clip's end cuts is cut. Where
`every` turns from 0 to above 0 inside a clip the held noise stops at once (the order left that case open).

The band runs from silence at the start of each stretch where `gate` is not 0, so nothing is filtered between bursts. A
mono clip comes out with two channels where `width` is above 0 at some sample where `amount` is above 0 (`widens`); with
more than two channels every channel gets the left's noise.

Repeatable, and made to be repeated in JavaScript (`web/lib/sound/static.js`). The effect takes one number, `seed`, from
the stream the renderer gives it, and nothing else from that stream. Every other number comes from the repository's
whole-number hash (`sensorium/lattice.py`). No Fourier transform is used. The band's recurrence is worked here a block at a
time, every block at once: the part from the block's own input from silence, and the part from the two outputs carried in
from the block before, added in order block by block. That is the same arithmetic as the page's loop one sample at a time,
added in another order.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.effects import Param
from sensorium.lattice import height
from sensorium.sound import SoundEffect, register_sound
from sensorium.sound.effects.auditory_hallucination import clip_level
from sensorium.sound.guard import QUIET_LEVEL, block_length

# At `amount` 1 the noise's level is this times the clip's: 6 dB under. The main session's guess (order AU-22).
UNDER = 10.0 ** (-6.0 / 20.0)
# The band is at least this wide: a third of an octave.
NARROWEST = 2.0 ** (1.0 / 3.0)
# The band's upper edge is held under this share of the sample rate.
HIGHEST = 0.45
# How often the grit's level jumps, a second, and how long a jump takes, in seconds.
JUMPS = 30
JUMP = 0.002
# A burst fades in and out over this many seconds; bursts are at least this many seconds apart, end to start.
FADE = 0.25
GAP = 0.5
# The kinds of draw (the hash's last number).
NOISE, GRIT, WHEN = 1, 2, 3


def u(a, b, seed: int, kind: int):
    """A number from 0 up to 1 from the whole-number hash: one for each `a` when `a` is an array."""
    return height(a, b, 0, seed, kind) + 0.5


def gap_draw(seed: int, k: int) -> float:
    """Half the sum of two waits drawn from an exponential: a gamma of shape 2 and mean 1."""
    return -0.5 * (math.log1p(-float(u(1, k, seed, WHEN))) + math.log1p(-float(u(2, k, seed, WHEN))))


def bursts(seed: int, seconds: float, read) -> list[tuple[float, float]]:
    """The bursts that start in a clip of `seconds`: each `(start, hold)` in seconds. `read(name, t)` is a parameter at
    `t` seconds."""

    def every_at(t: float) -> float:
        return max(read("every", t), read("hold", t) + GAP)

    out = []
    t = float(u(0, 0, seed, WHEN)) * every_at(0.0)
    k = 0
    while t < seconds:
        hold = read("hold", t)
        if read("every", t) > 0.0:
            out.append((t, hold))
            t += hold + GAP + (every_at(t) - hold - GAP) * gap_draw(seed, k)
        else:
            t += hold + GAP
        k += 1
    return out


def gate(seed: int, size: int, rate: int, every: np.ndarray, read) -> np.ndarray:
    """`gate[n]`: 1 where `every` is 0, the bursts' envelope elsewhere."""
    out = np.where(np.asarray(every) == 0.0, 1.0, 0.0)
    fade = round(FADE * rate)
    for t, hold in bursts(seed, size / rate, read):
        start = round(t * rate)
        length = round(hold * rate)
        m = np.arange(length, dtype=np.float64)
        ends = np.minimum(m, length - m)
        envelope = np.where(ends < fade, 0.5 - 0.5 * np.cos(np.pi * ends / fade), 1.0)
        stop = min(size, start + length)
        if stop <= start:
            continue
        here = slice(start, stop)
        out[here] = np.where(np.asarray(every[here]) == 0.0, 1.0, envelope[: stop - start])
    return out


def edges(low, high, rate: int) -> tuple[np.ndarray, np.ndarray]:
    """The band's edges `(fl, fh)` in Hz, held a third of an octave apart and under `HIGHEST` of the rate."""
    fl = np.asarray(low, dtype=np.float64)
    fh = np.maximum(np.asarray(high, dtype=np.float64), fl * NARROWEST)
    fh = np.minimum(fh, HIGHEST * rate)
    fl = np.minimum(fl, fh / NARROWEST)
    return fl, fh


def power(fl, fh, rate: int):
    """The band's power gain for white noise of mean square 1, from the analog filter."""
    return (math.pi / 3.0) * (fh - fl) / (1.0 - (fl / fh) ** 6) / (rate / 2.0)


def sections(fl, fh, rate: int) -> list[tuple[np.ndarray, ...]]:
    """`(b0, b1, b2, a1, a2)` of each of the four sections in order, one value for each block: the high-pass's one pole
    and two poles at `fl`, then the low-pass's at `fh`."""
    kl = np.tan(np.pi * fl / rate)
    kh = np.tan(np.pi * fh / rate)
    zero = np.zeros_like(kl)
    out = []
    # High-pass, one pole.
    out.append((1.0 / (1.0 + kl), -1.0 / (1.0 + kl), zero, (kl - 1.0) / (1.0 + kl), zero))
    # High-pass, two poles (Q 1).
    n = 1.0 / (1.0 + kl + kl * kl)
    out.append((n, -2.0 * n, n, 2.0 * (kl * kl - 1.0) * n, (1.0 - kl + kl * kl) * n))
    # Low-pass, one pole.
    out.append((kh / (1.0 + kh), kh / (1.0 + kh), zero, (kh - 1.0) / (1.0 + kh), zero))
    # Low-pass, two poles (Q 1).
    n = 1.0 / (1.0 + kh + kh * kh)
    out.append((kh * kh * n, 2.0 * kh * kh * n, kh * kh * n, 2.0 * (kh * kh - 1.0) * n, (1.0 - kh + kh * kh) * n))
    return out


def section(x: np.ndarray, coefficients) -> np.ndarray:
    """`x`, blocks by samples, from silence, through one section whose coefficients are one value for each block (rows):
    `y[i] = b0 x[i] + b1 x[i-1] + b2 x[i-2] - a1 y[i-1] - a2 y[i-2]`, with the inputs and outputs carried from the
    block before."""
    b0, b1, b2, a1, a2 = (c[:, None] for c in coefficients)
    blocks, size = x.shape
    flat = x.ravel()
    before1 = np.concatenate([[0.0], flat[:-1]]).reshape(blocks, size)
    before2 = np.concatenate([[0.0, 0.0], flat[:-2]]).reshape(blocks, size) if len(flat) > 1 else np.zeros_like(x)
    v = b0 * x + b1 * before1 + b2 * before2
    a1, a2 = a1[:, 0], a2[:, 0]
    # From silence in each block, and from y[-1] = 1 and from y[-2] = 1 with no input.
    own = np.empty_like(v)
    first = np.empty_like(v)
    second = np.empty_like(v)
    p1 = p2 = np.zeros(blocks)
    q1, q2 = np.ones(blocks), np.zeros(blocks)
    r1, r2 = np.zeros(blocks), np.ones(blocks)
    for i in range(size):
        p1, p2 = v[:, i] - a1 * p1 - a2 * p2, p1
        q1, q2 = -a1 * q1 - a2 * q2, q1
        r1, r2 = -a1 * r1 - a2 * r2, r1
        own[:, i], first[:, i], second[:, i] = p1, q1, r1
    # The two outputs carried into each block, in order.
    carried1 = np.zeros(blocks)
    carried2 = np.zeros(blocks)
    y1 = y2 = 0.0
    ends1, ends2 = own[:, -1].tolist(), (own[:, -2] if size > 1 else np.zeros(blocks)).tolist()
    f1, f2 = first[:, -1].tolist(), (first[:, -2] if size > 1 else np.ones(blocks)).tolist()
    s1, s2 = second[:, -1].tolist(), (second[:, -2] if size > 1 else np.zeros(blocks)).tolist()
    for b in range(blocks):
        carried1[b], carried2[b] = y1, y2
        y1, y2 = ends1[b] + y1 * f1[b] + y2 * s1[b], ends2[b] + y1 * f2[b] + y2 * s2[b]
    return own + carried1[:, None] * first + carried2[:, None] * second


def band(noise: np.ndarray, start: int, stop: int, fl: np.ndarray, fh: np.ndarray, rate: int) -> np.ndarray:
    """The band of `noise` (the samples `start` to `stop`) from silence at `start`, each block's edges `fl[b]`, `fh[b]`,
    divided by the root of its power gain."""
    b = block_length(rate)
    first, last = start // b, -(-stop // b)
    x = np.zeros((last - first) * b)
    x[start - first * b : stop - first * b] = noise
    x = x.reshape(last - first, b)
    low, high = fl[first:last], fh[first:last]
    for coefficients in sections(low, high, rate):
        x = section(x, coefficients)
    x = x / np.sqrt(power(low, high, rate))[:, None]
    return x.ravel()[start - first * b : stop - first * b]


def grit_level(seed: int, size: int, rate: int) -> np.ndarray:
    """`level[n]`: the grit's height, a new one every `1 / JUMPS` seconds, each jump over `JUMP` seconds."""
    n = np.arange(size, dtype=np.float64)
    k = np.floor(n * JUMPS / rate).astype(np.int64)
    heights = 2.0 * u(np.arange(int(k[-1]) + 1 if size else 0), 0, seed, GRIT)
    now = heights[k]
    before = heights[np.maximum(k - 1, 0)]
    since = n / rate - k / JUMPS
    blend = np.where(since < JUMP, 0.5 - 0.5 * np.cos(np.pi * since / JUMP), 1.0)
    return before + (now - before) * blend


def stretches(on: np.ndarray) -> list[tuple[int, int]]:
    """The runs of samples where `on` is true, each `(start, stop)`."""
    edges_ = np.flatnonzero(np.diff(np.concatenate([[0], on.astype(np.int8), [0]])))
    return list(zip(edges_[0::2].tolist(), edges_[1::2].tolist()))


@register_sound
class Static(SoundEffect):
    name = "static"
    title = "Static and a rising rush"
    index_entry = False
    built_to = (
        "The bursts of harsh static in video 4 of the deliriant references (docs/REFERENCES.md, described and measured), "
        "built to their shape and not their level, and the wind-like rush whose pitch climbs on the way into the top of "
        "DMT (docs/REFERENCES.md, described by a second model). The Effect Index has no entry for it."
    )
    summary = "Adds a band of noise over the sound, held or in bursts, rough or smooth, whose band can climb with the slider."
    widens = True
    params = (
        Param(
            "amount",
            0.0,
            1.0,
            0.0,
            "How loud the noise is: at 1, 6 dB under the clip's own level over the 3 seconds before (or under the guard's "
            "quiet level, -30 dB of full scale, over a quieter clip); below 1, this times that. At 0 the sound is handed "
            "on unchanged. Standing: guessed.",
            strength=True,
        ),
        Param(
            "low",
            100.0,
            4000.0,
            800.0,
            "The band's lower edge, in Hz: a high-pass of three poles (18 dB an octave). Standing: guessed.",
        ),
        Param(
            "high",
            400.0,
            8000.0,
            4000.0,
            "The band's upper edge, in Hz: a low-pass of three poles. Held at least a third of an octave above `low`. "
            "Standing: guessed.",
        ),
        Param(
            "every",
            0.0,
            120.0,
            0.0,
            "The mean time from one burst's start to the next, in seconds, uneven from one to the next; at exactly 0 the "
            "noise is held. Under `hold` plus half a second it is read as that, so bursts never overlap. Standing: "
            "guessed.",
        ),
        Param(
            "hold",
            0.5,
            12.0,
            4.0,
            "How long a burst lasts, in seconds, with a fade in and out of a quarter of a second each. Standing: guessed.",
        ),
        Param(
            "grit",
            0.0,
            1.0,
            0.3,
            "How rough the noise is: at 0 a smooth hiss; at 1 its level jumps to a new height 30 times a second, as a "
            "badly tuned radio's does. Its level over a long stretch stays the same. Standing: guessed.",
        ),
        Param(
            "width",
            0.0,
            1.0,
            0.7,
            "How different the noise is in the two ears: at 0 the same in both; above 0 a mono clip comes out with two "
            "channels. Standing: guessed.",
        ),
    )

    def apply(self, samples, values):
        if self.off(values):
            return samples
        size, channels = samples.shape
        rate = self.context.rate
        seed = int(self.context.rng.integers(0, 2**32))
        amount = np.asarray(values["amount"])
        width = np.asarray(values["width"])
        two = channels == 2 or (channels == 1 and bool(np.any((width > 0.0) & (amount > 0.0))))

        def read(name: str, t: float) -> float:
            return float(values[name][min(size - 1, max(0, int(t * rate)))])

        g = gate(seed, size, rate, values["every"], read)
        # The input's level (AU-19); the sound handed in when run alone.
        heard = samples if self.context.source is None else self.context.source
        level = amount * UNDER * np.maximum(clip_level(heard, rate), QUIET_LEVEL)
        grit = np.asarray(values["grit"])
        rough = ((1.0 - grit) + grit * grit_level(seed, size, rate)) / np.sqrt(1.0 + grit * grit / 3.0)
        scale = level * g * rough
        b = block_length(rate)
        firsts = np.arange(0, size, b)
        fl, fh = edges(np.asarray(values["low"])[firsts], np.asarray(values["high"])[firsts], rate)
        left = np.zeros(size)
        right = np.zeros(size) if two else None
        n = np.arange(size)
        for start, stop in stretches(g != 0.0):
            here = n[start:stop]
            b1 = band(2.0 * math.sqrt(3.0) * height(here, 0, 0, seed, NOISE), start, stop, fl, fh, rate)
            left[start:stop] = scale[start:stop] * b1
            if two:
                w = width[start:stop]
                if np.any(w != 0.0):
                    b2 = band(2.0 * math.sqrt(3.0) * height(here, 1, 0, seed, NOISE), start, stop, fl, fh, rate)
                    mixed = ((1.0 - w) * b1 + w * b2) / np.sqrt((1.0 - w) ** 2 + w * w)
                else:
                    mixed = b1
                right[start:stop] = scale[start:stop] * mixed
        if channels == 1 and two:
            out = np.empty((size, 2))
            out[:, 0] = samples[:, 0] + left
            out[:, 1] = samples[:, 0] + right
            return out
        out = np.array(samples, dtype=np.float64)
        if channels == 2:
            out[:, 0] += left
            out[:, 1] += right
        else:
            out += left[:, None]
        return out
