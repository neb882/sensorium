"""Auditory distortion, built in four parts: a wavering pitch, a swept comb, trailing echoes and a distant room.

Built to https://effectindex.com/effects/auditory-distortion. The entry says real sounds come altered: echoes and
murmurs trail after them, and their speed and pitch waver. This module builds that entry in four parts, each with its
own strength, worked in a fixed order on each channel: the waver, then the comb, then the echo, then the room. Each part
works on what the one before it gave. The figures of every part are guessed, and nobody has listened to any of them.

- The waver: the sound is read through a delay that swings slowly, so that its pitch rises and falls (order AU-06).
- The comb: the sound is mixed with a copy of itself that is fed back through a short delay, and the delay sweeps
  slowly, so that a ring of evenly spaced notes slides up and down over whatever is heard. Four makers of replications
  put such a comb on a scene's own sound (`docs/exchange/032-how-the-new-references-were-made.reply.md`), described and
  not rated by anyone (order AU-04).
- The echo: copies of the sound trail after it, each quieter than the one before (order AU-06).
- The room: the sound is smeared into a long, dull tail, as heard from across a hall (order AU-06).

A part whose strength is at its default (0) at every sample is skipped and changes no bit, and with every strength at
its default the effect returns the very array it was given. No part takes random numbers.

No louder by itself, at `keep` 0 (its default). In the comb, the echo and the room, each changed sample is a mix of past input samples whose
weights are none below 0 and add up to at most 1, and the output mixes the input and that changed copy, so no sample of
it is larger than the input's largest. The waver's output is a straight-line read between two input samples, with
weights none below 0 adding up to 1, so no sample of it is larger either. What is not proven: that no window of 0.4
seconds is louder than the input's loudest. The waver moves a tone's pitch, so that a window no longer holds whole cycles
of it, and a stretch of sound that it slows plays a little longer and fills a window a little more. A part with steady
settings mixes moved copies of the input, and a moved window can start between the lines on which the guard measures the
input, where a window can be a hair louder. Measured on the test sounds at the top of each part, a window came out at
most 0.0026 dB louder than the input's loudest (the waver; `docs/reports/AU-06.md`). The loudness guard runs on every
changed sound (`sensorium/sound/render.py`) and turns such a window down.

`keep` (order AU-15) gives up that bound to keep the level. The bound holds the peaks, and on broad sound it costs
the average: on a room clip the ketamine draft at intensity 1 came out 13.2 dB under its input (measured by the main
session, `docs/PLAN.md`, item 2). At `keep` 1 the comb's, the echo's and the room's changed copies (`c`, `e` and `r`
below, before they are mixed with the input) are each multiplied by `1 / sqrt(P)`, where `P` is the copy's power for
white noise against its input's, worked out in closed form at each sample from that sample's settings; at a `keep`
between, by `1 + keep * (1 / sqrt(P) - 1)`. The scale is outside every loop, so no loop's state changes, and at `keep`
0 it is not applied and no sample changes. The waver is left as it is. Then a copy can be larger than the input's
largest sample, and the loudness guard holds the peaks, as it holds every changed sound.

The closed forms. A read between samples, `(1 - f) * s[n - k] + f * s[n - k - 1]`, keeps `u(w) = 1 - c * (1 - cos w)` of
a tone's power, `c = 2 * f * (1 - f)`. A loop fed back at `g` has peaks so close that averaged over them a tone of power
`v` going round comes out `v / (1 - g**2 * u)` (for `|z| < 1`, the mean of `1 / |1 - z * exp(i * t)|**2` over `t` is
`1 / (1 - |z|**2)`), and `mean_w(1 / (A - B * cos w)) = 1 / sqrt(A**2 - B**2)`. So:

    comb   P = (1 - g)**2 / sqrt(A**2 - g**4 * c**2),  A = 1 - g**2 + g**2 * c      (its input taken whole)
    echo   P = (1 - r)**2 / r**2 * (1 / sqrt(A**2 - r**4 * c**2) - 1),  A = 1 - r**2 + r**2 * c,  and 1 - c at r 0
    room   each comb i: first sample 1 - g_i, tail (1 - g_i)**2 * K_i / sqrt(B_i**2 - 4 * a**2),
           K_i = g_i**2 * (1 - a)**2,  B_i = 1 + a**2 - K_i;
           P = ((sum of 1 - g_i)**2 + sum of tails) / 8**2       (the combs share their first sample; tails unrelated)

At `c` 0 the comb's and the echo's are `(1 - g) / (1 + g)`. The comb's `c` is the mean over its sweep: a sweep across
a whole sample or more passes every `f` alike and `2 * f * (1 - f)` averages 1/3; a sweep narrower than a sample takes
its middle's `c`, with a straight line between (`sweep_share`). The echo's is its gap's own. Measured on white noise
at 44100 and 48000 (`tests/test_auditory_distortion.py`), each part alone at the top of its strength at `keep` 1 kept
the level within 0.3 dB, where at `keep` 0 the comb took 15.7 dB, the echo 9.6 and the room up to 28.2. The forms
are for white noise: on sound whose power lies in a few notes the level moves more, and the comb then the room, both
at their tops, came out 1.2 dB over white noise's level; all three at their tops, 8 dB over (the echo's and the room's
forms are for white noise and the comb's copy is not white). The guard holds such sound.

The arithmetic, for each channel on its own, with every value read at its own sample `n` of a clip at `rate` samples a
second, `x` the part's input, `y` its output, and every sample before the clip 0. A delay `d` in samples that falls
between samples is read by a straight-line mix of the two samples beside it:

    k = floor(d),  f = d - k,  read(s, d) = (1 - f) * s[n - k] + f * s[n - k - 1]

The waver (`waver` in cents, `pace` swings a second):

    depth[n] = (2 ** (waver[n] / 1200) - 1) / (2 * pi * pace[n])                 in seconds
    d[n]     = depth[n] * rate * (1 + sin(2 * pi * pace[n] * n / rate))
    y[n]     = read(x, d[n])

The output is that read alone, not mixed with the input: a mix would be a chorus, not a waver. Why `depth` is that: the
read is at `t - depth * (1 + sin(w * t))` seconds, with `w = 2 * pi * pace`, so a steady tone comes out at its own
frequency times `1 - depth * w * cos(w * t)`. Its largest rise is `1 + depth * w = 2 ** (waver / 1200)`, which is
`waver` cents. Its largest fall is `1 - depth * w = 2 - 2 ** (waver / 1200)`, which is `1200 * log2(2 - 2 ** (waver /
1200))` cents: a little more than `waver`, about 62.2 cents down at 60 up. At `waver` 0 the delay is 0 and the read is
the input's own sample.

The comb (`mix`, `feedback`, `delay` in milliseconds, `sweep`, and `rate` as `speed`, sweeps a second):

    d[n] = max(1, delay[n] / 1000 * rate * (1 + sweep[n] * sin(2 * pi * speed[n] * n / rate)))
    c[n] = (1 - feedback[n]) * x[n] + feedback[n] * read(c, d[n])
    y[n] = (1 - mix[n]) * x[n] + mix[n] * c[n]

`speed` is the parameter `rate` (sweeps a second): the place in the sweep is it times the seconds of the sample, so
that two renders agree and a cut clip agrees with the whole one at the same seconds. The delay is in seconds, so a clip
at 44100 and one at 48000 get the same comb. A delay is never under one sample (which only a low sample rate with a
short, wide sweep reaches). For a steady delay of `d` samples, a tone of `w` radians a sample comes out multiplied by

    H(w) = (1 - mix) + mix * (1 - feedback) / (1 - feedback * exp(-i * w * k) * ((1 - f) + f * exp(-i * w)))

which is 1 at the peaks, where `w * d` is a whole number of turns, and `(1 - mix) + mix * (1 - feedback) / (1 +
feedback)` half way between them, for a whole `d`.

The echo (`echo`, `gap` in milliseconds, `repeats`):

    d[n] = max(1, gap[n] / 1000 * rate)
    e[n] = (1 - repeats[n]) * read(x, d[n]) + repeats[n] * read(e, d[n])
    y[n] = (1 - echo[n]) * x[n] + echo[n] * e[n]

So a click comes out followed by clicks `gap` apart, the first `echo * (1 - repeats)` of the click and each after it
`repeats` times the one before.

The room (`room`, `decay` in seconds, `damping`): eight feedback combs side by side, each with a one-pole average in its
loop, and their mean. Comb `i` of channel `c` has a delay of `D` whole samples, from the milliseconds in `ROOM_DELAYS`
(the second channel's each `ROOM_SPREAD` longer; a mono clip has the first channel's, and a clip of more than two
channels repeats the pair, channel `c` taking the set of channel `c % 2`):

    D    = max(1, floor(ms * rate / 1000 + 0.5))
    g[n] = 10 ** (-3 * D / (decay[n] * rate))                    the loop's gain: 60 dB down in `decay` seconds
    a[n] = (0.4 * damping[n]) ** (44100 / rate)                  the average's own share of its last value
    l[n] = (1 - a[n]) * c[n - D] + a[n] * l[n - 1]               the one-pole average in the loop, 0 before the clip
    c[n] = (1 - g[n]) * x[n] + g[n] * l[n]
    r[n] = (c_0[n] + c_1[n] + ... + c_7[n]) / 8                  added in that order
    y[n] = (1 - room[n]) * x[n] + room[n] * r[n]

The low notes go round each loop at the gain `g`, so they fall by 60 dB in `decay` seconds. The average takes more off
the high notes on each round, so they die sooner, the more so as `damping` rises. At `damping` 0 the average is the
delayed sample itself. `0.4 * damping` is the damping of Freeverb, a public-domain reverb whose comb delays these are,
at 44100; the power `44100 / rate` puts the average's corner at the same frequency in hertz at any rate. Each comb takes
`1 - g` of the input, so each comb and their mean is a mix of past input samples with weights none below 0 that add up
to at most 1. There is no all-pass stage, which would break that bound.

The distortion starts over (order AU-11). The entry says the distortion falls back to nothing when the source of a
sound stops or changes, and then builds again. One envelope `e[n]`, from 0 to 1, is shared by the four parts, and
each part's strength is scaled by it:

    strength_used[n] = strength[n] * (1 - follow[n] + follow[n] * e[n])

for `mix`, `echo` and `room`. The waver does not follow it: its delay is proportional to its depth, so a depth that
falls over 30 ms would make the read race through the input, a rise of pitch of about 540 cents for a few milliseconds
at 30 cents (worked out, `docs/reports/AU-11.md`), and so the lane left it out on 2026-12-03. At `follow` 0 the factor
is exactly 1 and nothing changes; at a `follow` of 0 at every sample the envelope is not worked out at all. The factor
lies from `1 - follow` to 1, so every part's mix keeps weights none below 0 that add up to at most 1. `follow`, `build` and `jump` are guessed.

The envelope is worked on the effect's input `x` (the sound handed to the effect, before the waver), for every
channel, in blocks of the guard's length `L` (`block_length`: 5 ms). With `C` channels, a block `k` of `m` samples
(`L`, or fewer for the last), and `a(f) = 1 - exp(-2 * pi * f / rate)`:

    bands         p[n] = p[n-1] + a(300) * (x[n] - p[n-1]),  q[n] = q[n-1] + a(2500) * (x[n] - q[n-1])
                  (each channel its own, from p[-1] = q[-1] = 0)
                  low = p,  middle = q - p,  high = x - q
    levels        E_low[k] = (sum of low[n] ** 2 over the block's samples, and over the channels for each sample, added
                  in that order: sample by sample, channel by channel within each) / (m * C); the same for middle,
                  high, and the whole level W[k] from x itself
    slow average  A[k] = A[k-1] + c * (E[k] - A[k-1]),  c = 1 - exp(-L / rate)  (a one-pole over 1 second)
                  for each of the four, with A[0] = E[0]
    change        block k, from k = 1: J = 10 ** (jump / 10) with `jump` at the block's last sample;
                  a change if E_b[k] > J * A_b[k-1] for any band b, or W[k] < A_W[k-1] / J (the source stopped)
    envelope      from the first sample of the block after a block with a change, e falls:
                  e[n] = max(0, e[n-1] - 1 / (FALL * rate))                        FALL = 0.03 seconds
                  until it reaches 0 (that sample is 0), and then builds:
                  e[n] = e[n-1] + (1 - e[n-1]) * (1 - exp(-1 / (build[n] * rate)))     with e[-1] = 0

So from 0 the envelope is `1 - exp(-t / build)` after `t` seconds, and on a change it falls to 0 in a straight line
over at most 30 ms, never by a step. A change while it falls keeps it falling. The clip starts at 0 and builds: the
first block is the start of a sound. The sums are added in a fixed order, so that the page adds the same numbers.

It is worked sample by sample in float64, in that order, so that the page's version can run the same lines: plain
recurrences, no filter routine and no transform. A read of the input alone (the waver, and the input's half of the echo)
is worked a piece at a time with NumPy, sample by sample by the same lines. The clip is worked in pieces of `CHUNK`
samples, with what each recurrence reads back carried from one piece to the next. The size of a piece changes no
sample.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.effects import Param
from sensorium.sound import SoundEffect, register_sound
from sensorium.sound.guard import block_length

# Samples worked at once. `apply` reads it when it is called, so that a test can set it. It changes no sample.
CHUNK = 65536

# The longest delay of the comb the ranges allow, in seconds: `delay` at its top and `sweep` at its top.
LONGEST = 15.0 / 1000.0 * (1.0 + 0.9)

# The longest gap of the echo the range allows, in seconds.
LONGEST_GAP = 600.0 / 1000.0

# The room's comb delays for the first channel, in milliseconds, and how much longer each is for the second channel.
ROOM_DELAYS = (25.3, 26.9, 29.0, 30.7, 32.2, 33.8, 35.3, 36.7)
ROOM_SPREAD = 0.52


# The envelope (AU-11): the corners of the three bands in Hz, the slow average's time in seconds, and the fall's time.
LOW_CORNER, HIGH_CORNER = 300.0, 2500.0
SLOW = 1.0
FALL = 0.03
# The parts' strengths that the envelope scales.
FOLLOWING = ("mix", "echo", "room")


def changes(samples: np.ndarray, jump: np.ndarray, rate: int) -> np.ndarray:
    """For each block of the guard's length, True where the block holds a change: a band's level over its slow
    average by `jump` dB, or the whole level under its own by as much. Block 0 is never a change."""
    size, channels = samples.shape
    length = block_length(rate)
    count = -(-size // length)
    a_low = 1.0 - math.exp(-2.0 * math.pi * LOW_CORNER / rate)
    a_high = 1.0 - math.exp(-2.0 * math.pi * HIGH_CORNER / rate)
    c = 1.0 - math.exp(-length / (rate * SLOW))
    p = [0.0] * channels
    q = [0.0] * channels
    found = np.zeros(count, dtype=bool)
    averages = None
    rows = samples.tolist()
    for k in range(count):
        start = k * length
        stop = min(start + length, size)
        low = middle = high = whole = 0.0
        for row in rows[start:stop]:
            for ch, x in enumerate(row):
                pc = p[ch] + a_low * (x - p[ch])
                qc = q[ch] + a_high * (x - q[ch])
                p[ch], q[ch] = pc, qc
                b = qc - pc
                h = x - qc
                low += pc * pc
                middle += b * b
                high += h * h
                whole += x * x
        n = (stop - start) * channels
        levels = (low / n, middle / n, high / n, whole / n)
        if averages is None:
            averages = list(levels)
            continue
        j = 10.0 ** (float(jump[stop - 1]) / 10.0)
        rose = any(levels[i] > j * averages[i] for i in range(3))
        found[k] = rose or levels[3] < averages[3] / j
        averages = [averages[i] + c * (levels[i] - averages[i]) for i in range(4)]
    return found


def envelope(samples: np.ndarray, values: dict[str, np.ndarray], rate: int) -> np.ndarray:
    """`e[n]` of the module's text, from 0 to 1, one for each sample."""
    size = len(samples)
    length = block_length(rate)
    found = changes(samples, values["jump"], rate)
    grow = (1.0 - np.exp(-1.0 / (values["build"] * rate))).tolist()
    step = 1.0 / (FALL * rate)
    out = [0.0] * size
    e = 0.0
    falling = False
    for n in range(size):
        if n % length == 0 and n > 0 and found[n // length - 1]:
            falling = True
        if falling:
            e -= step
            if e <= 0.0:
                e = 0.0
                falling = False
        else:
            e += (1.0 - e) * grow[n]
        out[n] = e
    return np.array(out, dtype=np.float64)


def followed(samples: np.ndarray, values: dict[str, np.ndarray], rate: int) -> dict[str, np.ndarray]:
    """The values with each part's strength scaled by the envelope, or `values` itself where `follow` is 0 at every
    sample."""
    follow = values["follow"]
    if not np.any(follow != 0.0):
        return values
    e = envelope(samples, values, rate)
    factor = 1.0 - follow + follow * e
    return {**values, **{name: values[name] * factor for name in FOLLOWING}}


def delays(delay: np.ndarray, sweep: np.ndarray, speed: np.ndarray, start: int, rate: int) -> np.ndarray:
    """The comb's delay in samples at samples `start` onwards, one for each value given: never under 1."""
    n = np.arange(start, start + len(delay), dtype=np.float64)
    d = delay / 1000.0 * rate * (1.0 + sweep * np.sin(2.0 * math.pi * speed * n / rate))
    return np.maximum(d, 1.0)


def waver_delays(waver: np.ndarray, pace: np.ndarray, start: int, rate: int) -> np.ndarray:
    """The waver's delay in samples at samples `start` onwards, one for each value given."""
    n = np.arange(start, start + len(waver), dtype=np.float64)
    depth = (2.0 ** (waver / 1200.0) - 1.0) / (2.0 * math.pi * pace)
    return depth * rate * (1.0 + np.sin(2.0 * math.pi * pace * n / rate))


def room_delays(rate: int, channel: int) -> list[int]:
    """The room's eight comb delays in whole samples for a channel."""
    extra = ROOM_SPREAD if channel % 2 else 0.0
    return [max(1, math.floor((ms + extra) * rate / 1000.0 + 0.5)) for ms in ROOM_DELAYS]


def _read(x: np.ndarray, d: np.ndarray, start: int) -> np.ndarray:
    """`read(x, d)` at samples `start` onwards, one for each delay given, for every channel of `x` (the whole clip):
    `(1 - f) * x[n - k] + f * x[n - k - 1]`, with samples before the clip 0."""
    n = np.arange(start, start + len(d))
    k = np.floor(d)
    f = (d - k)[:, None]
    at = n - k.astype(np.int64)
    near = np.where((at >= 0)[:, None], x[np.maximum(at, 0)], 0.0)
    far = np.where((at >= 1)[:, None], x[np.maximum(at - 1, 0)], 0.0)
    return (1.0 - f) * near + f * far


def _on(values: np.ndarray) -> bool:
    """A part runs unless its strength is at its default, 0, at every sample."""
    return bool(np.any(np.asarray(values) != 0.0))


# --- the waver -----------------------------------------------------------------------------------------------------


def _waver(samples: np.ndarray, values: dict[str, np.ndarray], rate: int) -> np.ndarray:
    size = len(samples)
    out = np.empty_like(samples)
    step = int(CHUNK)
    for start in range(0, size, step):
        stop = min(start + step, size)
        d = waver_delays(values["waver"][start:stop], values["pace"][start:stop], start, rate)
        out[start:stop] = _read(samples, d, start)
    return out


# --- the comb ------------------------------------------------------------------------------------------------------


def kept(power: np.ndarray, keep: np.ndarray) -> np.ndarray:
    """`keep`'s scale of a changed copy whose power for white noise is `power` times its input's: 1 at `keep` 0, the
    power brought back to the input's at 1, and a straight line between."""
    return 1.0 + keep * (1.0 / np.sqrt(power) - 1.0)


def loop_power(g: np.ndarray, c: np.ndarray) -> np.ndarray:
    """The power for white noise, against its input's, of a copy fed back at `g` through a read between samples, its
    input taken whole: the comb's. The read `(1 - f) * s[n - k] + f * s[n - k - 1]` keeps `1 - c * (1 - cos w)` of a tone's power,
    `c = 2 * f * (1 - f)`, on each pass. Averaged over the loop's close peaks the power is `(1 - g)**2 / sqrt(A**2 -
    g**4 * c**2)` with `A = 1 - g**2 + g**2 * c`; at `c` 0 (a whole delay) it is `(1 - g) / (1 + g)`."""
    big = 1.0 - g * g + g * g * c
    return (1.0 - g) * (1.0 - g) / np.sqrt(big * big - g**4 * c * c)


def echo_power(r: np.ndarray, c: np.ndarray) -> np.ndarray:
    """The power for white noise, against its input's, of the echo's copy, whose input is read between samples as its
    loop is. A tone keeps `u = 1 - c * (1 - cos w)` of its power on each read, and the copy's power averaged over the
    loop's close peaks is `(1 - r)**2 * mean(u / (1 - r**2 * u))`, which is `(1 - r)**2 / r**2 * (1 / sqrt(A**2 - r**4 *
    c**2) - 1)` with `A = 1 - r**2 + r**2 * c`, and `(1 - c)` at `r` 0 (one read and no loop)."""
    small = r < 1e-6
    safe = np.where(small, 0.5, r)
    big = 1.0 - safe * safe + safe * safe * c
    looped = (1.0 - safe) * (1.0 - safe) / (safe * safe) * (1.0 / np.sqrt(big * big - safe**4 * c * c) - 1.0)
    return np.where(small, 1.0 - c, looped)


def read_share(d: np.ndarray) -> np.ndarray:
    """`c = 2 * f * (1 - f)` of a delay of `d` samples, `f` its part between samples."""
    f = d - np.floor(d)
    return 2.0 * f * (1.0 - f)


def sweep_share(delay: np.ndarray, sweep: np.ndarray, rate: int) -> np.ndarray:
    """The comb's `c`: a delay that sweeps across a whole sample or more passes every `f` alike, and `2 * f * (1 - f)`
    averages 1/3 over them; a sweep narrower than a sample has its middle's `c`, and between the two a straight line."""
    middle = delay / 1000.0 * rate
    t = np.minimum(sweep * middle, 1.0)
    return (1.0 - t) * read_share(middle) + t / 3.0


def room_power(gains: list[np.ndarray], a: np.ndarray) -> np.ndarray:
    """The power for white noise, against its input's, of the room's tail: the mean of combs with loop gains `gains`
    (one array a comb) and the average's share `a`. Each comb's first sample is `1 - g`; its tail's power, averaged over
    the comb's close peaks, is `(1 - g)**2 * K / sqrt(B**2 - 4 * a**2)` with `K = g**2 * (1 - a)**2` and
    `B = 1 + a**2 - K`. The combs share their first sample and their tails are taken as unrelated."""
    first = None
    tails = None
    for g in gains:
        k = g * g * (1.0 - a) * (1.0 - a)
        b = 1.0 + a * a - k
        tail = (1.0 - g) * (1.0 - g) * k / np.sqrt(b * b - 4.0 * a * a)
        first = (1.0 - g) if first is None else first + (1.0 - g)
        tails = tail if tails is None else tails + tail
    n = len(gains)
    return (first * first + tails) / (n * n)


def _comb(x: np.ndarray, g: np.ndarray, d: np.ndarray, history: list[float]) -> np.ndarray:
    """The combed copy `c` of one channel's piece. `history` holds the combed samples before the piece (zeros before
    the clip), at least as many as the longest delay and one more; the piece's are added to it."""
    buf = history
    base = len(buf)
    for i, (xn, gn, dn) in enumerate(zip(x.tolist(), g.tolist(), d.tolist())):
        k = int(dn)
        f = dn - k
        j = base + i - k
        back = (1.0 - f) * buf[j] + f * buf[j - 1]
        buf.append((1.0 - gn) * xn + gn * back)
    return np.array(buf[base:], dtype=np.float64)


def _combed(samples: np.ndarray, values: dict[str, np.ndarray], rate: int) -> np.ndarray:
    size, channels = samples.shape
    step = int(CHUNK)
    keep = math.ceil(LONGEST * rate) + 2  # the combed samples the next piece can read back to
    out = np.empty_like(samples)
    histories = [[0.0] * keep for _ in range(channels)]
    for start in range(0, size, step):
        stop = min(start + step, size)
        d = delays(values["delay"][start:stop], values["sweep"][start:stop], values["rate"][start:stop], start, rate)
        g = values["feedback"][start:stop]
        m = values["mix"][start:stop, None]
        x = samples[start:stop]
        copy = np.stack([_comb(x[:, c], g, d, histories[c]) for c in range(channels)], axis=1)
        for c in range(channels):
            del histories[c][:-keep]
        level = values["keep"][start:stop]
        if np.any(level != 0.0):
            copy = copy * kept(loop_power(g, sweep_share(values["delay"][start:stop], values["sweep"][start:stop], rate)), level)[:, None]
        out[start:stop] = (1.0 - m) * x + m * copy
    return out


# --- the echo ------------------------------------------------------------------------------------------------------


def _echo_line(heard: np.ndarray, r: np.ndarray, d: np.ndarray, history: list[float]) -> np.ndarray:
    """The echoed copy `e` of one channel's piece. `heard` is `read(x, d)` for the piece; `history` holds the echoed
    samples before the piece (zeros before the clip), at least as many as the longest gap and one more."""
    buf = history
    base = len(buf)
    for i, (hn, rn, dn) in enumerate(zip(heard.tolist(), r.tolist(), d.tolist())):
        k = int(dn)
        f = dn - k
        j = base + i - k
        buf.append((1.0 - rn) * hn + rn * ((1.0 - f) * buf[j] + f * buf[j - 1]))
    return np.array(buf[base:], dtype=np.float64)


def _echoed(samples: np.ndarray, values: dict[str, np.ndarray], rate: int) -> np.ndarray:
    size, channels = samples.shape
    step = int(CHUNK)
    keep = math.ceil(LONGEST_GAP * rate) + 2  # the echoed samples the next piece can read back to
    out = np.empty_like(samples)
    histories = [[0.0] * keep for _ in range(channels)]
    for start in range(0, size, step):
        stop = min(start + step, size)
        d = np.maximum(values["gap"][start:stop] / 1000.0 * rate, 1.0)
        r = values["repeats"][start:stop]
        m = values["echo"][start:stop, None]
        heard = _read(samples, d, start)
        copy = np.stack([_echo_line(heard[:, c], r, d, histories[c]) for c in range(channels)], axis=1)
        for c in range(channels):
            del histories[c][:-keep]
        x = samples[start:stop]
        level = values["keep"][start:stop]
        if np.any(level != 0.0):
            copy = copy * kept(echo_power(r, read_share(d)), level)[:, None]
        out[start:stop] = (1.0 - m) * x + m * copy
    return out


# --- the room ------------------------------------------------------------------------------------------------------


def _room_comb(x: list[float], g: list[float], a: list[float], delay: int, history: list[float], last: float):
    """One of the room's combs over one channel's piece. `history` holds the comb's samples before the piece (zeros
    before the clip), at least `delay` of them; the piece's are added to it. `last` is the average's value at the
    sample before the piece. Returns the piece's samples and the average's value at its last sample."""
    buf = history
    base = len(buf) - delay
    for i, (xn, gn, an) in enumerate(zip(x, g, a)):
        last = (1.0 - an) * buf[base + i] + an * last
        buf.append((1.0 - gn) * xn + gn * last)
    return buf[len(buf) - len(x) :], last


def _roomed(samples: np.ndarray, values: dict[str, np.ndarray], rate: int) -> np.ndarray:
    size, channels = samples.shape
    step = int(CHUNK)
    sets = [room_delays(rate, c) for c in range(channels)]
    histories = [[[0.0] * delay for delay in sets[c]] for c in range(channels)]
    lasts = [[0.0] * len(ROOM_DELAYS) for _ in range(channels)]
    out = np.empty_like(samples)
    for start in range(0, size, step):
        stop = min(start + step, size)
        decay = values["decay"][start:stop]
        a = (np.power(0.4 * values["damping"][start:stop], 44100.0 / rate)).tolist()
        m = values["room"][start:stop, None]
        x = samples[start:stop]
        tails = np.empty_like(x)
        gains = {delay: np.power(10.0, -3.0 * delay / (decay * rate)).tolist() for delay in set(sum(sets, []))}
        for c in range(channels):
            xc = x[:, c].tolist()
            total = None
            for i, delay in enumerate(sets[c]):
                made, lasts[c][i] = _room_comb(xc, gains[delay], a, delay, histories[c][i], lasts[c][i])
                del histories[c][i][:-delay]
                piece = np.array(made, dtype=np.float64)
                total = piece if total is None else total + piece
            tails[:, c] = total / len(ROOM_DELAYS)
            level = values["keep"][start:stop]
            if np.any(level != 0.0):
                power = room_power([np.array(gains[delay]) for delay in sets[c]], np.array(a))
                tails[:, c] = tails[:, c] * kept(power, level)
        out[start:stop] = (1.0 - m) * x + m * tails
    return out


@register_sound
class AuditoryDistortion(SoundEffect):
    name = "auditory-distortion"
    title = "Sound warps and echoes"
    summary = (
        "Makes the pitch waver, puts a hollow, metallic ring over the sound that slides slowly up and down, trails "
        "echoes after it and smears it into the long, dull tail of a distant room."
    )
    params = (
        Param(
            "mix",
            0.0,
            1.0,
            0.0,
            "The share of the combed copy in the output: the strength of the ring. At 1 only the copy is heard. "
            "Standing: guessed.",
            strength=True,
        ),
        Param(
            "feedback",
            0.0,
            0.9,
            0.55,
            "How much of the delayed copy goes round the loop again. Higher rings longer and makes the notes of the "
            "ring narrower. The copy takes 1 minus this of the input, so a tone at a peak of the comb keeps its size "
            "and a tone half way between two peaks is cut most. It changes nothing while `mix` is 0. Standing: guessed.",
        ),
        Param(
            "delay",
            0.5,
            15.0,
            4.0,
            "In milliseconds: the middle of the sweep. The ring's notes are 1000 / delay Hz apart, so 4 milliseconds "
            "puts peaks at 250, 500, 750 Hz and on up. Standing: guessed.",
        ),
        Param(
            "sweep",
            0.0,
            0.9,
            0.6,
            "How far the delay moves each way, as a part of `delay`. At 0.6 the delay moves between 0.4 and 1.6 times "
            "`delay`. Standing: guessed.",
        ),
        Param(
            "rate",
            0.0,
            2.0,
            0.3,
            "Sweeps a second. The place in the sweep is this times the seconds of the sample, so two renders agree "
            "and a cut clip agrees with the whole one. At 0 the delay holds at `delay`. Standing: guessed.",
            steady=True,
        ),
        Param(
            "waver",
            0.0,
            60.0,
            0.0,
            "In cents: the largest rise of pitch, the strength of the waver. The sound is read through a delay that "
            "swings slowly, so its pitch rises by up to this and falls by a little more (about 62 cents at 60). "
            "Standing: guessed.",
            strength=True,
        ),
        Param(
            "pace",
            0.1,
            2.0,
            0.5,
            "Swings of the pitch a second. The place in the swing is this times the seconds of the sample. It changes "
            "nothing while `waver` is 0. Standing: guessed.",
            steady=True,
        ),
        Param(
            "echo",
            0.0,
            1.0,
            0.0,
            "The share of the echoed copy in the output: the strength of the echoes. At 1 only the echoes are heard. "
            "Standing: guessed.",
            strength=True,
        ),
        Param(
            "gap",
            50.0,
            600.0,
            250.0,
            "In milliseconds: the time between one echo and the next. It changes nothing while `echo` is 0. "
            "Standing: guessed.",
        ),
        Param(
            "repeats",
            0.0,
            0.8,
            0.4,
            "How much of each echo comes round again: each echo is this times the one before, and the first takes 1 "
            "minus this of the sound. Higher trails longer. It changes nothing while `echo` is 0. Standing: guessed.",
        ),
        Param(
            "room",
            0.0,
            1.0,
            0.0,
            "The share of the room's sound in the output: the strength of the distant room. At 1 only the room's "
            "tail is heard. Standing: guessed.",
            strength=True,
        ),
        Param(
            "decay",
            0.5,
            6.0,
            2.5,
            "In seconds: the time the room's tail takes to fall by 60 dB, for the low notes. It changes nothing while "
            "`room` is 0. Standing: guessed.",
        ),
        Param(
            "damping",
            0.0,
            1.0,
            0.5,
            "How much sooner the room's high notes die than its low ones. At 0 all die together. It changes nothing "
            "while `room` is 0. Standing: guessed.",
        ),
        Param(
            "follow",
            0.0,
            1.0,
            0.0,
            "How much every part's strength follows the sound: it falls back toward nothing over 30 ms when a sound "
            "changes or stops, and then builds again. Each strength is multiplied by 1 - follow + follow times the "
            "envelope, which runs from 0 to 1. At 0 nothing changes. It switches nothing on by itself. "
            "Standing: guessed.",
        ),
        Param(
            "build",
            0.5,
            10.0,
            3.0,
            "In seconds: after a change the envelope rises from 0 as 1 - exp(-t / build), so it is at 63 percent "
            "this long after. It changes nothing while `follow` is 0. Standing: guessed.",
        ),
        Param(
            "jump",
            3.0,
            20.0,
            8.0,
            "In dB: what counts as a change. The level of the sound in three bands (split at 300 and 2500 Hz), over "
            "blocks of 5 ms, is compared with its own average over about a second: a band that rises this far over it, "
            "or the whole sound falling this far under it, is a change. It changes nothing while `follow` is 0. "
            "Standing: guessed.",
        ),
        Param(
            "keep",
            0.0,
            1.0,
            0.0,
            "How far the comb's, the echo's and the room's changed copies keep the sound's level. At 0 each is a mix of "
            "past samples whose weights add up to at most 1, which holds the peaks and, on broad sound, costs the level. "
            "At 1 each copy is scaled so that its power for white noise equals its input's; the guard then holds the "
            "peaks. The waver is left as it is. Standing: guessed.",
        ),
    )

    def apply(self, samples, values):
        if self.off(values):
            return samples
        rate = self.context.rate
        values = followed(samples, values, rate)
        out = samples
        for strength, part in (("waver", _waver), ("mix", _combed), ("echo", _echoed), ("room", _roomed)):
            if _on(values[strength]):
                out = part(out, values, rate)
        return out
