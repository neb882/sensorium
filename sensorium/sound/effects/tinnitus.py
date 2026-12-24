"""Tinnitus: a drone, a whine and a crackle that no outside source makes, added to the clip's own sound.

Built to https://effectindex.com/effects/tinnitus. The entry says a ringing, humming, buzzing, roaring, hissing or
clicking is heard with no outside source, quiet or loud, low or high (described). Three parts are built:

- The drone, a low bed or a buzz. `docs/SOUND.md`'s reference table has low beds under several states: a hum under
  video 1's lysergamide pattern, psilocybin's warm low drone, ketamine's deep hollow rumble and video 5's low drone
  (described by a second model). The DMT reference ends in a buzz locked on 118 Hz (measured by a second model).
- The whine, a narrow high tone that wavers. DMT's most reported sound is an onset whine that rises and turns into a
  beating buzz (ringing or buzzing in about one report in six, Lawrence et al. 2022; a whine at onset in about half of
  early clinical subjects, Strassman et al. 1994 as cited there; `docs/research/sound/report.md`, `tinnitus`). In the
  DMT reference the whine sits near 3.8 to 4.7 kHz (measured by a second model), rose from about 1.5 kHz and wavered 4
  to 10 times a second (described by ear).
- The crackle, short clicks of noise at random times (the Effect Index's clicking; crackling in 1.8 percent of the DMT
  reports, Lawrence et al. 2022).

Hissing, a tone in one ear only and the ringing bursts of the deliriant reference are not built yet. Every figure here is
guessed, and nobody has listened to any of it.

How loud. Each part has a strength from 0 to 1. At 1 a part is 20 dB under the clip's own level over the 3 seconds
before (`clip_level` of `auditory_hallucination.py`: the root of the mean square over all channels, in the guard's blocks
of 5 ms), and over a clip quieter than the guard's quiet level (`QUIET_LEVEL`, -30 dB of full scale) it is 20 dB under
that level. The clip's level is read from the input, the sound before the profile's first sound effect
(`SoundContext.source`, which `render_sound` gives), not from the sound this effect is handed; run alone, the sound it is
handed stands for the input. This reading is the main session's choice of 2026-12-03 (order AU-07b): in dmt-21
`auditory-suppression` turns the scene down before this effect, and with the level read from the sound handed in the buzz
followed the scene down and stayed 20 dB under it. Read from the input, the buzz stays 20 dB under the scene as it was,
and the scene is turned down under the buzz, as in the DMT state of reference video 1. The loudness guard and the tone
step hold the result as before. At a strength of 0.5 it is 26 dB under. The level of a part is its mean over a long stretch: the drone's two
copies beat, so over 0.4 seconds the drone swings up to 3 dB over its mean and down to nothing, and the crackle's level
over a short stretch depends on how many clicks fall in it. The order's conditions: the main session's, 2026-12-03
(`docs/work-orders/AU-07-part-2-tinnitus.md`).

Each strength fades: before use it is slew-limited, so that it moves by at most 1 a second, from 0 before the clip. A
part that is on from the first sample still rises from silence over a second, and none can jump.

The high parts are held under the tone step's caps by themselves. `render_sound` hands the effect the guard's `Caps`
(`SoundContext.caps`; `None` when the effect is run alone, and then nothing is held here). The whine and the crackle
together are held, before they are mixed in, to half of `held_cap`, 6 dB under it: where the root of the sum of their two
levels' squares would be over that, both are turned down by the same factor. The crackle's level is counted there as the
level of 0.4 seconds (the guard's window) that holds one click of the largest size, where that is over its mean: at a
few clicks a second one click fills a window. So the tone step should find nothing to do (order AU-07: its gain stays
1.0 on every test profile and draft, `tests/test_tinnitus.py`). Nothing here holds a stretch with more clicks than that,
or a channel that a click's side makes louder than the two together. The drone is not held so:
its highs lie under 4 kHz and are far under its fundamental, and it rests on the loudness guard. The guard runs after
this effect, as after every sound effect (`sensorium/sound/render.py`).

The arithmetic, at `rate` samples a second, for sample `n`, with every value read at its own sample:

    slew          s[n] = s[n-1] + clamp(v[n] - s[n-1], -1 / rate, 1 / rate)          with s[-1] = 0
                  (for each strength: drone, whine and crackle)
    level         L[n] = 0.1 * max(clip_level[n], QUIET_LEVEL)                     (clip_level of the input, above)
    drone         p[n] = p[n-1] + 2 * pi * hum[n-1] / rate                           with p[0] = 0
                  q[n] = q[n-1] + 2 * pi * (hum[n-1] + beat[n-1]) / rate             with q[0] = 0
                  a[k](f) = ((1 - edge) * SOFT[k] + edge / k) * clip((4000 - k * f) / 600, 0, 1)
                  SOFT = 1, 0.3, 0.1 for k = 1, 2, 3 and 0 above
                  d[n] = sum over k of a[k](hum) * sin(k * p[n]) + a[k](hum + beat) * cos(k * q[n])
                  N[n] = sqrt(sum over k of (a[k](hum) ** 2 + a[k](hum + beat) ** 2) / 2)
                  drone[n] = s_drone[n] * L[n] * d[n] / N[n]
    whine         r[n] = r[n-1] + 2 * pi * trill[n-1] / rate                         with r[0] = 0
                  f[n] = pitch[n] * 2 ** (wobble[n] / 1200 * sin(r[n]))
                  w[n] = w[n-1] + 2 * pi * f[n-1] / rate                             with w[0] = 0
                  whine[n] = g[n] * s_whine[n] * L[n] * sqrt(2) * sin(w[n])
    crackle       crackle[n] = g[n] * s_crackle[n] * L[n] * c[n]
    hold          H = held_cap / 2; F[n] = sqrt(max(1, 1 / (0.4 * rate_param[n] * Z2)))  (Z2 below)
                  t[n] = L[n] * sqrt(s_whine[n] ** 2 + (F[n] * s_crackle[n]) ** 2)
                  g[n] = min(1, H / t[n])                                              (1 where t[n] is 0 or no caps)
    out[n]        = x[n] + drone[n] + whine[n] + crackle[n]                           (c[n] per channel, below)

The drone's second copy is `beat` Hz higher, so the two beat, and each of its harmonics is a cosine, a quarter turn from
the first copy's sine: at `beat` 0 the two copies add to a level of exactly `N`, and with a beat their mean is `N` too. The
drone at `edge` 0 is a soft bed, its fundamental and two weak overtones; at 1 it is a buzz with every harmonic at `1 / k`,
faded out from 3400 Hz and none at 4000 Hz or above. Both copies hold to that. The whine is a sine, with no band of noise
around it (the order left the choice open). It swings `wobble` cents either way about `pitch`, `trill` times a second.

The crackle `c` is a sum of clicks. A click's draws are `u(j, i)` = `height(j, i, 0, seed, 1) + 0.5`, from 0 up to 1,
for click `j` and draw `i`:

    times         T[j] = T[j-1] + -ln(1 - u(j, 0)) / rate_at(T[j-1])                 with T[-1] = 0, in seconds
                  rate_at(t) = the parameter `rate` at sample min(size - 1, floor(t * rate))
    length        M = max(2, round((0.002 + 0.004 * u(j, 1)) * rate)) samples, from sample round(T[j] * rate)
    noise         e[m] = 2 * (height(m, j, 0, seed, 2) + 0.5) - 1                    for m from 0 to M - 1
    high-pass     h[m] = A * (h[m-1] + e[m] - e[m-1])  with h[-1] = e[-1] = 0, A = exp(-2 * pi * 2000 / rate)
    shape         b[m] = sin(pi * (m + 0.5) / M) ** 2 * h[m]
    size          z = 10 ** (-0.9 * u(j, 2)), over 18 dB
    scale         b is multiplied by z / sqrt(rate_at(T[j]) * Z2 * sum(b ** 2) / rate)
                  with Z2 = (1 - 10 ** -1.8) / (1.8 * ln 10), the mean of z ** 2
    side          with two channels, b goes to the left times sqrt(2) * cos(a) and to the right times sqrt(2) * sin(a),
                  a = (side + 1) * pi / 4 with side = 2 * u(j, 3) - 1; with one channel or more than two, b goes to every channel

So the crackle's mean square over a long stretch is 1, as the drone's and the whine's are. Clicks are drawn in seconds:
a clip at 44100 and one at 48000 give clicks at the same times, of the same length in seconds, the same size and side;
their noise is drawn at each rate's own samples, so the two are alike in level and not in samples.

Repeatable, and made to be repeated in JavaScript (the page's sound lands after WB-28). The effect takes one number,
`seed`, from the stream the renderer gives it (a whole number below 2**32), and nothing else from that stream. Every other
number comes from the repository's whole-number hash (`sensorium/lattice.py`, which `web/lib/hash.js` mirrors). The
phases are running sums, worked as NumPy's `cumsum` works them: one addition a sample, in order, in float64, as a loop in
JavaScript adds them. The slew is a loop over the samples. Nothing here uses a Fourier transform.

The clip is worked in pieces of `CHUNK` samples with the phases carried from one piece to the next. The size of a piece
changes no sample.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.effects import Param
from sensorium.lattice import height
from sensorium.sound import SoundEffect, register_sound
from sensorium.sound.effects.auditory_hallucination import clip_level
from sensorium.sound.guard import QUIET_LEVEL

# Samples worked at once. `apply` reads it when it is called, so that a test can set it. It changes no sample.
CHUNK = 65536
# Each part at its strength's top is this times the clip's level: 20 dB under it. The main session's condition.
UNDER = 0.1
# The most a strength moves in a second. The main session's condition: a part fades in or out over at least a second.
SLEW = 1.0
# The whine and the crackle together are held to this part of the tone step's `held_cap`: 6 dB under it.
HIGH_HOLD = 0.5
# The guard's window, in seconds, over which the crackle's level is counted for the hold.
WINDOW = 0.4
# The drone's harmonics fade out between these, in Hz, and none is at the second or above.
TOP_FADE = 3400.0
TOP = 4000.0
# The soft bed's weights for the fundamental and its first two overtones. Guessed.
SOFT = (1.0, 0.3, 0.1)
# A click lasts this many seconds, at least and at most. The order's figures.
SHORTEST_CLICK, LONGEST_CLICK = 0.002, 0.006
# A click's noise is high-passed by one pole at this many Hz. Guessed.
CLICK_CORNER = 2000.0
# A click's size is 10 ** (-SIZE_SPAN * u) for a draw u from 0 up to 1: it runs over 18 dB. Guessed.
SIZE_SPAN = 0.9
# The mean of the square of a click's size.
SIZE_SQUARED = (1.0 - 10.0 ** (-2.0 * SIZE_SPAN)) / (2.0 * SIZE_SPAN * math.log(10.0))
# The kinds of draw (the hash's last number).
CLICK, NOISE = 1, 2
# Clicks made at once.
CLICKS_AT_ONCE = 1024


def u(a, b, seed: int, kind: int):
    """A number from 0 up to 1 from the whole-number hash: one for each `a` when `a` is an array."""
    return height(a, b, 0, seed, kind) + 0.5


def slewed(values, rate: int) -> np.ndarray:
    """`s[n] = s[n-1] + clamp(v[n] - s[n-1], -SLEW / rate, SLEW / rate)` from `s[-1] = 0`: the strength moves by at most
    `SLEW` a second."""
    values = np.asarray(values, dtype=np.float64)
    if not values.any():
        return np.zeros(len(values))
    step = SLEW / rate
    out = [0.0] * len(values)
    s = 0.0
    for n, v in enumerate(values.tolist()):
        d = v - s
        if d > step:
            d = step
        elif d < -step:
            d = -step
        s += d
        out[n] = s
    return np.array(out, dtype=np.float64)


def _phase(start: float, steps: np.ndarray) -> tuple[np.ndarray, float]:
    """The phase at each sample of a piece, from `start` at its first, each step added in order after its sample (the
    running sum a loop makes), and the phase the next piece starts from. So the phase at `n / rate` seconds is the same
    at every rate."""
    total = np.cumsum(np.concatenate([[start], steps]))
    return total[:-1], float(total[-1])


def drone_weights(f: np.ndarray, edge: np.ndarray, k: int) -> np.ndarray:
    """`a[k](f)`: the weight of harmonic `k` of a copy at `f` Hz."""
    soft = SOFT[k - 1] if k <= len(SOFT) else 0.0
    band = np.clip((TOP - k * f) / (TOP - TOP_FADE), 0.0, 1.0)
    return ((1.0 - edge) * soft + edge / k) * band


def clicks(seed: int, seconds: float, read) -> list[tuple[float, float, float, float, float]]:
    """The clicks of a clip `seconds` long: for each, `(time, length, size, side, rate there)`, the time and length in
    seconds and the side from -1 (left) to 1 (right). `read(t)` is the parameter `rate` at `t` seconds."""
    out = []
    t = 0.0
    j = 0
    while True:
        here = read(t)
        t += -math.log(1.0 - float(u(j, 0, seed, CLICK))) / here
        if t >= seconds:
            return out
        length = SHORTEST_CLICK + (LONGEST_CLICK - SHORTEST_CLICK) * float(u(j, 1, seed, CLICK))
        size = 10.0 ** (-SIZE_SPAN * float(u(j, 2, seed, CLICK)))
        side = 2.0 * float(u(j, 3, seed, CLICK)) - 1.0
        out.append((t, length, size, side, read(t)))
        j += 1


def _shaped(seed: int, first: int, lengths: list[int], rate: int) -> list[np.ndarray]:
    """`b` of the clicks `first`, `first + 1` and on, one for each of `lengths`: noise, high-passed, shaped. The
    high-pass runs down every click at once."""
    longest = max(lengths)
    count = len(lengths)
    m = np.arange(longest)
    noise = np.zeros((count, longest))
    for i, length in enumerate(lengths):
        noise[i, :length] = 2.0 * u(m[:length], first + i, seed, NOISE) - 1.0
    a = math.exp(-2.0 * math.pi * CLICK_CORNER / rate)
    passed = np.zeros((count, longest))
    h = np.zeros(count)
    before = np.zeros(count)
    for i in range(longest):
        h = a * (h + noise[:, i] - before)
        before = noise[:, i]
        passed[:, i] = h
    return [np.sin(np.pi * (np.arange(length) + 0.5) / length) ** 2 * passed[i, :length] for i, length in enumerate(lengths)]


def crackle_sound(seed: int, size: int, rate: int, channels: int, read) -> np.ndarray:
    """`c`: the clicks, samples by 2 for two channels and by 1 otherwise, with a mean square of about 1 over a long
    stretch."""
    out = np.zeros((size, 2 if channels == 2 else 1))
    found = clicks(seed, size / rate, read)
    for first in range(0, len(found), CLICKS_AT_ONCE):
        group = found[first : first + CLICKS_AT_ONCE]
        lengths = [max(2, round(length * rate)) for _, length, _, _, _ in group]
        for (t, _, z, side, here), b in zip(group, _shaped(seed, first, lengths, rate)):
            energy = float(np.sum(b * b)) / rate
            if energy <= 0.0:
                continue
            start = round(t * rate)
            stop = min(size, start + len(b))
            b = (b * (z / math.sqrt(here * SIZE_SQUARED * energy)))[: stop - start]
            if out.shape[1] == 2:
                angle = (side + 1.0) * math.pi / 4.0
                out[start:stop, 0] += math.sqrt(2.0) * math.cos(angle) * b
                out[start:stop, 1] += math.sqrt(2.0) * math.sin(angle) * b
            else:
                out[start:stop, 0] += b
    return out


@register_sound
class Tinnitus(SoundEffect):
    name = "tinnitus"
    title = "Ringing, humming and crackling"
    summary = "Adds a low drone or buzz, a high wavering whine and a crackle of clicks over the sound, each 20 dB under it at most."
    params = (
        Param(
            "drone",
            0.0,
            1.0,
            0.0,
            "How loud the low drone is: at 1, 20 dB under the clip's own level over the 3 seconds before (or under the "
            "guard's quiet level, -30 dB of full scale, over a quieter clip); at 0.5, 26 dB under. It fades in and out "
            "over at least a second. Standing: guessed.",
            strength=True,
        ),
        Param(
            "hum",
            40.0,
            700.0,
            60.0,
            "The drone's fundamental, in Hz: a low bed, or higher a hum that a phone's speaker plays (the first reference "
            "video's lysergamide hum is at 240 to 425 Hz and its psilocybin drone drifts from 673 down to 207 Hz, measured "
            "by a second model). The DMT reference's buzz is locked on 118 Hz (measured by a second model). "
            "Standing: guessed.",
        ),
        Param(
            "edge",
            0.0,
            1.0,
            0.0,
            "How rich in harmonics the drone is: at 0 a soft bed of its fundamental and two weak overtones, at 1 a buzz "
            "with every harmonic up to 4 kHz at 1 over its number (none at 4 kHz or above). Standing: guessed.",
        ),
        Param(
            "beat",
            0.0,
            3.0,
            0.5,
            "In Hz: how much higher the drone's second copy is, so that the two beat this many times a second at the "
            "fundamental. Standing: guessed.",
        ),
        Param(
            "whine",
            0.0,
            1.0,
            0.0,
            "How loud the high whine is: at 1, 20 dB under the clip's own level (as `drone`), and with the crackle never "
            "over half of the guard's held cap on high tones. It fades in and out over at least a second. "
            "Standing: guessed.",
            strength=True,
        ),
        Param(
            "pitch",
            1000.0,
            8000.0,
            1500.0,
            "The whine's pitch, in Hz. In the DMT reference the whine sits near 3.8 to 4.7 kHz (measured by a second "
            "model) and rose from about 1.5 kHz (by ear). Standing: guessed.",
        ),
        Param(
            "wobble",
            0.0,
            100.0,
            30.0,
            "How far the whine's pitch wavers, in cents either way of `pitch`. Standing: guessed.",
        ),
        Param(
            "trill",
            2.0,
            12.0,
            6.0,
            "How many times a second the whine's pitch wavers. The DMT reference's whine wavers 4 to 10 times a second "
            "(by ear). Standing: guessed.",
        ),
        Param(
            "crackle",
            0.0,
            1.0,
            0.0,
            "How loud the crackle of clicks is, over a long stretch: at 1, 20 dB under the clip's own level (as `drone`), "
            "and with the whine never over half of the guard's held cap on high tones. It fades in and out over at least "
            "a second. Standing: guessed.",
            strength=True,
        ),
        Param(
            "rate",
            1.0,
            60.0,
            15.0,
            "Clicks a second, on average, at random times. Each click is 2 to 6 ms of high-passed noise, of a random "
            "size over 18 dB and a random place between the ears. Standing: guessed.",
        ),
    )

    def apply(self, samples, values):
        if self.off(values):
            return samples
        size, channels = samples.shape
        rate = self.context.rate
        seed = int(self.context.rng.integers(0, 2**32))
        # The level of the input, before the profile's first sound effect (AU-07b); the sound handed in when run alone.
        heard = samples if self.context.source is None else self.context.source
        level = UNDER * np.maximum(clip_level(heard, rate), QUIET_LEVEL)
        drone = slewed(values["drone"], rate)
        whine = slewed(values["whine"], rate)
        crackle = slewed(values["crackle"], rate)
        # The hold on the high parts.
        hold = np.ones(size)
        limits = self.context.caps
        if limits is not None and math.isfinite(limits.held_cap):
            fill = np.sqrt(np.maximum(1.0, 1.0 / (WINDOW * values["rate"] * SIZE_SQUARED)))
            high = level * np.sqrt(whine * whine + (fill * crackle) ** 2)
            most = HIGH_HOLD * limits.held_cap
            over = high > most
            hold[over] = most / high[over]
        out = np.array(samples, dtype=np.float64)
        has_drone, has_whine = bool(drone.any()), bool(whine.any())
        p = q = r = w = 0.0
        step = int(CHUNK)
        for start in range(0, size, step):
            stop = min(start + step, size)
            added = np.zeros(stop - start)
            here = level[start:stop]
            if has_drone:
                hum = values["hum"][start:stop]
                upper = hum + values["beat"][start:stop]
                edge = values["edge"][start:stop]
                phase_p, p = _phase(p, 2.0 * math.pi * hum / rate)
                phase_q, q = _phase(q, 2.0 * math.pi * upper / rate)
                d = np.zeros(stop - start)
                energy = np.zeros(stop - start)
                most_k = int(TOP // float(hum.min())) + 1
                for k in range(1, most_k + 1):
                    a1, a2 = drone_weights(hum, edge, k), drone_weights(upper, edge, k)
                    if not (a1.any() or a2.any()):
                        continue
                    d += a1 * np.sin(k * phase_p) + a2 * np.cos(k * phase_q)
                    energy += a1 * a1 + a2 * a2
                added += drone[start:stop] * here * d / np.sqrt(energy / 2.0)
            if has_whine:
                phase_r, r = _phase(r, 2.0 * math.pi * values["trill"][start:stop] / rate)
                f = values["pitch"][start:stop] * 2.0 ** (values["wobble"][start:stop] / 1200.0 * np.sin(phase_r))
                phase_w, w = _phase(w, 2.0 * math.pi * f / rate)
                added += hold[start:stop] * whine[start:stop] * here * math.sqrt(2.0) * np.sin(phase_w)
            out[start:stop] += added[:, None]
        if crackle.any():

            def read(t: float) -> float:
                return float(values["rate"][min(size - 1, max(0, int(t * rate)))])

            c = crackle_sound(seed, size, rate, channels, read)
            out += c * (hold * crackle * level)[:, None]  # one column goes to every channel
        return out
