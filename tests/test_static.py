"""Static, a band of noise in bursts or held (AU-22): `sensorium/sound/effects/static.py`.

The tests hand the effect one array for each parameter, as `render_sound` does, on the effect alone and before the guard
unless a test says otherwise. They check that it is off at `amount` 0, repeatable, takes one number from the renderer's
stream, adds noise in its band and not clicks, lets the band move without a jump, places bursts that never overlap, sets
its level by the clip's, holds under the guard's caps through `render_sound`, and spreads between the ears by `width`.
The page's copy is held to the Python in `web/tests/sound.test.mjs`. **Nobody listens to anything here**, and nothing here
says the sound is like anything.

The closed-form band gain is never under the digital filter's, and over it by at most 0.26 to 1.42 dB by rate, the
figures `docs/SOUND.md` gives (a break of 0.2 dB failed).

From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Held, from 800 to 3000
Hz, at least 90 percent of the added sound's energy is between 600 and 4000 Hz and its crest factor is under 16 dB.
With `every` 10 and `hold` 4 over 60 seconds, for 20 seeds: 3 to 9 bursts, apart by at least half a second, each
within a quarter of a second of 4 seconds long, exactly 0 between them, and the first and last 10 ms of each under a
tenth of its peak; `every` 3 with `hold` 4 gives bursts that do not overlap. At `amount` 1 held, the added sound is 6
dB under the clip within 2 dB at -25 and -10 dB and under -30 dB over silence, for bands 800 to 4000, 800 to 1600 and
400 to 6400 Hz. `width` 0 gives the same noise in both ears and keeps a mono clip mono; `width` 1 gives a correlation
under 0.3; `width` 0.7 makes a mono clip two-channel.
"""

import math

import numpy as np
import pytest

from conftest import ROOT
from sensorium.profile import load_profile, parse_profile
from sensorium.sound import SoundContext, get_sound_effect
from sensorium.sound import synth as sounds
from sensorium.sound.effects.static import edges, power, sections
from sensorium.sound.guard import QUIET_LEVEL, block_length, caps, channel_levels, tone_levels, window_levels
from sensorium.sound.render import render_sound
from soundtools import check_held, sound_data, sound_use

STATIC = get_sound_effect("static")
PROFILES = {name: ROOT / f"tests/profiles/{name}.json" for name in ("static-bursts", "static-rush")}


def make(samples, rate, /, seed=0, rng=None, source=None, **given):
    """The effect's result with each parameter at its default, or at the number or array given."""
    size = len(samples)
    values = {}
    for p in STATIC.params:
        v = given.get(p.name, p.default)
        values[p.name] = np.asarray(v, dtype=np.float64) if np.ndim(v) else np.full(size, float(v))
    rng = np.random.default_rng(seed) if rng is None else rng
    return STATIC(SoundContext(rate, samples.shape[1], rng, source=source)).apply(samples, values)


def rms(x):
    return float(np.sqrt(np.mean(np.square(x))))


def db(x):
    return 20.0 * math.log10(x)


def runs(added, rate, quiet=0.1):
    """Each stretch of sound in `added` (one channel) after at least `quiet` seconds of exact silence: `(start, stop)`
    in samples."""
    loud = np.flatnonzero(added != 0.0)
    if not len(loud):
        return []
    out = []
    start = prev = int(loud[0])
    for n in loud[1:].tolist():
        if n - prev > quiet * rate:
            out.append((start, prev + 1))
            start = n
        prev = n
    out.append((start, prev + 1))
    return out


# --- 1. off at 0 ----------------------------------------------------------------------------------------------------


def test_at_amount_0_it_returns_the_very_array():
    x = sounds.noise(48000, 3.0, 0.1, channels=2)
    assert make(x, 48000, amount=0.0) is x
    mono = x[:, :1]
    assert make(mono, 48000, amount=0.0) is mono


def test_where_amount_is_0_the_sound_is_the_input_to_the_bit():
    rate = 48000
    x = sounds.noise(rate, 4.0, 0.1, channels=2)
    amount = np.where(np.arange(len(x)) < 2 * rate, 0.0, 1.0)
    y = make(x, rate, amount=amount, every=0.0)
    assert np.array_equal(y[: 2 * rate], x[: 2 * rate])
    assert not np.array_equal(y[2 * rate :], x[2 * rate :])


@pytest.mark.parametrize("name", sorted(PROFILES))
def test_the_test_profiles_give_the_input_at_intensity_0(name):
    x = sounds.noise(48000, 4.0, 0.1, channels=2)
    assert render_sound(x, 48000, load_profile(PROFILES[name]), 0.0, seed=0).samples is x


# --- 2. repeatable --------------------------------------------------------------------------------------------------


def test_repeatable_and_one_number_from_the_stream():
    rate = 16000
    x = sounds.noise(rate, 40.0, 0.1, channels=2)
    a = make(x, rate, amount=1.0, every=8.0, hold=2.0)
    b = make(x, rate, amount=1.0, every=8.0, hold=2.0)
    assert np.array_equal(a, b)
    other = make(x, rate, seed=1, amount=1.0, every=8.0, hold=2.0)
    assert [s for s, _ in runs((a - x)[:, 0], rate)] != [s for s, _ in runs((other - x)[:, 0], rate)]
    rng = np.random.default_rng(7)
    make(x, rate, rng=rng, amount=1.0, every=8.0, hold=2.0)
    fresh = np.random.default_rng(7)
    fresh.integers(0, 2**32)
    assert rng.integers(0, 2**32) == fresh.integers(0, 2**32), "the effect takes exactly one number from its stream"


# --- 3. noise in the band, not clicks ---------------------------------------------------------------------------------


def test_held_it_is_noise_in_its_band_and_not_clicks():
    rate = 48000
    x = sounds.noise(rate, 20.0, 0.1, channels=2)
    added = (make(x, rate, amount=1.0, low=800.0, high=3000.0, grit=0.0, every=0.0) - x)[:, 0]
    energy = np.abs(np.fft.rfft(added)) ** 2
    f = np.fft.rfftfreq(len(added), 1.0 / rate)
    share = energy[(f >= 600.0) & (f <= 4000.0)].sum() / energy.sum()
    assert share >= 0.9, share
    crest = db(np.abs(added).max() / rms(added))
    assert crest < 16.0, crest


# --- 4. the band moves ----------------------------------------------------------------------------------------------


def centroid(x, rate):
    energy = np.abs(np.fft.rfft(x)) ** 2
    return float((energy * np.fft.rfftfreq(len(x), 1.0 / rate)).sum() / energy.sum())


def test_the_band_climbs_smoothly_and_holds_its_level():
    rate = 48000
    size = 6 * rate
    x = sounds.silence(rate, 6.0, channels=2)
    low = np.linspace(300.0, 1200.0, size)
    high = np.linspace(800.0, 3200.0, size)
    moving = make(x, rate, amount=1.0, low=low, high=high, grit=0.0, every=0.0)[:, 0]
    held = make(x, rate, amount=1.0, low=1200.0, high=3200.0, grit=0.0, every=0.0)[:, 0]
    first, last = moving[:rate], moving[-rate:]
    assert centroid(last, rate) >= 2.0 * centroid(first, rate)
    assert abs(db(rms(last) / rms(first))) <= 2.0
    assert np.abs(np.diff(moving)).max() <= 1.2 * np.abs(np.diff(held)).max()


# --- 5. bursts ------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("seed", range(20))
def test_bursts_come_apart_and_last_their_hold(seed):
    rate = 16000
    x = sounds.noise(rate, 60.0, 0.1, channels=1)
    added = (make(x, rate, seed=seed, amount=1.0, every=10.0, hold=4.0, width=0.0) - x)[:, 0]
    found = runs(added, rate)
    assert 3 <= len(found) <= 9, len(found)
    edge = round(0.01 * rate)
    for i, (start, stop) in enumerate(found):
        if i:
            assert start - found[i - 1][1] >= 0.5 * rate - 2, "two bursts overlap or touch"
        if stop < len(added) - 1:
            assert abs((stop - start) / rate - 4.0) <= 0.25, (start, stop)
        burst = np.abs(added[start:stop])
        assert burst[:edge].max() < 0.1 * burst.max() and (stop == len(added) or burst[-edge:].max() < 0.1 * burst.max())
    # Between the bursts the added sound is exactly 0.
    inside = np.zeros(len(added), dtype=bool)
    for start, stop in found:
        inside[start:stop] = True
    assert not added[~inside].any()


def test_bursts_never_overlap_when_every_is_under_hold():
    rate = 16000
    x = sounds.noise(rate, 60.0, 0.1, channels=1)
    for seed in range(5):
        added = (make(x, rate, seed=seed, amount=1.0, every=3.0, hold=4.0, width=0.0) - x)[:, 0]
        found = runs(added, rate, quiet=0.05)
        assert len(found) >= 6
        for (_, stop), (start, _) in zip(found, found[1:]):
            assert start - stop >= 0.5 * rate - 2
        for start, stop in found[:-1]:
            assert abs((stop - start) / rate - 4.0) <= 0.25


# --- 6. the level follows the clip ----------------------------------------------------------------------------------


@pytest.mark.parametrize("band", [(800.0, 4000.0), (800.0, 1600.0), (400.0, 6400.0)])
@pytest.mark.parametrize("clip", [-25.0, -10.0, None])
def test_at_amount_1_it_is_6_db_under_the_clip_or_the_quiet_level(clip, band):
    rate = 48000
    if clip is None:
        x = sounds.silence(rate, 10.0, channels=2)
        reference = QUIET_LEVEL
    else:
        x = sounds.noise(rate, 10.0, math.sqrt(3.0) * 10.0 ** (clip / 20.0), channels=2)
        reference = rms(x)
    added = make(x, rate, amount=1.0, low=band[0], high=band[1], every=0.0) - x
    got = db(rms(added[3 * rate :]) / reference)
    assert abs(got + 6.0) <= 2.0, got


# --- 7. the guard holds -----------------------------------------------------------------------------------------------


def test_through_render_sound_it_stays_under_the_caps_where_alone_it_passes_them():
    rate = 48000
    profile = parse_profile(sound_data(sound_use("static", amount=[[0, 0], [1, 1]], every=[[0, 0], [1, 0]])))
    louder = 0
    for name, made in sounds.SOUNDS.items():
        x = made(rate, 10.0, channels=2)
        limits = caps(x, rate)
        alone = make(x, rate, amount=1.0, every=0.0)
        band, held = tone_levels(alone, rate)
        if (
            window_levels(alone, rate).max() > limits.cap * 1.0001
            or channel_levels(alone, rate).max() > limits.channel_cap * 1.0001
            or np.abs(alone).max() > limits.ceiling * 1.0001
            or band > limits.tone_cap * 1.0001
            or held > limits.held_cap * 1.0001
        ):
            louder += 1
        result = render_sound(x, rate, profile, 1.0, seed=0)
        check_held(result.samples, x, rate)
    assert louder >= 3, "the effect alone never passed the caps, so the guard was not tried"


# --- 8. width -------------------------------------------------------------------------------------------------------


def test_width_0_is_the_same_in_both_ears_and_keeps_mono_mono():
    rate = 48000
    x = np.repeat(sounds.noise(rate, 4.0, 0.1, channels=1), 2, axis=1)  # the same in both ears, so that sums round alike
    added = make(x, rate, amount=1.0, every=0.0, width=0.0) - x
    assert np.array_equal(added[:, 0], added[:, 1])
    mono = x[:, :1]
    assert make(mono, rate, amount=1.0, every=0.0, width=0.0).shape == (len(x), 1)


def test_width_1_parts_the_ears_and_a_mono_clip_comes_out_with_two_channels():
    rate = 48000
    x = sounds.noise(rate, 4.0, 0.1, channels=2)
    added = make(x, rate, amount=1.0, every=0.0, width=1.0) - x
    assert abs(np.corrcoef(added[:, 0], added[:, 1])[0, 1]) < 0.3
    mono = x[:, :1]
    widened = make(mono, rate, amount=1.0, every=0.0, width=0.7)
    assert widened.shape == (len(x), 2)
    assert not np.array_equal(widened[:, 0], widened[:, 1])


# --- round 2: the edges of a block, the level of the input, the clamps, the band's gain ----------------------------------


def test_a_block_takes_its_edges_from_its_first_sample():
    """A step of `low` one sample into a block changes nothing until the next block: the result equals the step at the
    next block's start, and differs from the step at the block's own start. Read at a block's end, the first two differ."""
    rate = 16000
    b = block_length(rate)
    x = sounds.silence(rate, 2.0, channels=1)
    start = 100 * b

    def stepped(at):
        low = np.where(np.arange(len(x)) < at, 300.0, 1200.0)
        return make(x, rate, amount=1.0, low=low, high=3000.0, every=0.0, grit=0.0, width=0.0)

    one_in = stepped(start + 1)
    assert np.array_equal(one_in, stepped(start + b))
    assert not np.array_equal(one_in, stepped(start))


def test_its_level_follows_the_input_and_not_the_sound_an_effect_before_it_turned_down():
    """`static` after `auditory-suppression` turning the scene down 20 dB: the noise is 6 dB under the input, as
    `SoundContext.source` gives it, and not 6 dB under the quieter sound it is handed."""
    rate = 48000
    x = sounds.noise(rate, 8.0, math.sqrt(3.0) * 10.0 ** (-15.0 / 20.0), channels=2)
    suppression = get_sound_effect("auditory-suppression")
    given = {p.name: np.full(len(x), p.default) for p in suppression.params}
    given["quieting"] = np.full(len(x), 0.9)
    quieter = suppression(SoundContext(rate, 2, np.random.default_rng(0), source=x)).apply(x, given)
    assert db(rms(quieter) / rms(x)) < -15.0
    added = make(quieter, rate, source=x, amount=1.0, every=0.0) - quieter
    got = db(rms(added[3 * rate :]) / rms(x))
    assert abs(got + 6.0) <= 2.0, got


def band_share(added, rate, low, high):
    energy = np.abs(np.fft.rfft(added)) ** 2
    f = np.fft.rfftfreq(len(added), 1.0 / rate)
    return energy[(f >= low) & (f <= high)].sum() / energy.sum()


def test_a_high_edge_under_the_low_one_is_held_a_third_of_an_octave_above_it():
    rate = 48000
    x = sounds.silence(rate, 6.0, channels=1)
    added = make(x, rate, amount=1.0, low=2000.0, high=400.0, every=0.0, grit=0.0, width=0.0)[:, 0]
    assert band_share(added, rate, 1400.0, 3600.0) >= 0.8
    assert abs(db(rms(added[3 * rate :]) / QUIET_LEVEL) + 6.0) <= 2.0


@pytest.mark.parametrize("high", [6000.0, 8000.0])
def test_the_high_edge_is_held_under_045_of_the_rate(high):
    # At 8000 a second these edges are at or over half the rate, where the low-pass breaks down. (At 16000, an edge of 8000
    # is at half the rate, and the low-pass there nearly passes everything, so it would not show a missing hold.)
    rate = 8000
    x = sounds.silence(rate, 6.0, channels=1)
    added = make(x, rate, amount=1.0, low=1000.0, high=high, every=0.0, grit=0.0, width=0.0)[:, 0]
    assert np.isfinite(added).all()
    assert abs(db(rms(added[3 * rate :]) / QUIET_LEVEL) + 6.0) <= 2.0
    assert band_share(added, rate, 700.0, 4000.0) >= 0.9


def digital_gain(fl, fh, rate, points=20001):
    """The digital band's power gain for white noise: the mean of |H|^2 over frequency, from 0 to half the rate."""
    w = np.linspace(0.0, math.pi, points)[1:-1]
    z = np.exp(-1j * w)
    response = np.ones_like(w, dtype=complex)
    for b0, b1, b2, a1, a2 in sections(np.array([fl]), np.array([fh]), rate):
        response *= (b0[0] + b1[0] * z + b2[0] * z * z) / (1.0 + a1[0] * z + a2[0] * z * z)
    return float(np.mean(np.abs(response) ** 2))


# The most the closed-form gain is over the digital band's own, in dB, at each rate, over the parameters' ranges (measured
# on a 30 by 30 grid, AU-22 round 2): the noise is then that much quieter than its stated size, never louder.
GAIN_ERROR = {8000: 1.42, 16000: 1.25, 22050: 0.87, 44100: 0.30, 48000: 0.26}


@pytest.mark.parametrize("rate", sorted(GAIN_ERROR))
def test_the_closed_form_gain_is_never_under_the_digital_bands_and_over_it_by_at_most_the_figure(rate):
    worst = 0.0
    for low in np.linspace(100.0, 4000.0, 12):
        for high in np.linspace(400.0, 8000.0, 12):
            fl, fh = (float(v[0]) for v in edges(np.array([low]), np.array([high]), rate))
            error = 10.0 * math.log10(digital_gain(fl, fh, rate) / power(fl, fh, rate))
            assert error <= 0.0, (low, high, error)
            worst = min(worst, error)
    assert worst >= -(GAIN_ERROR[rate] + 0.01), worst
    # The narrowest band at the top of the ranges is where it is worst (clamped by the rate at 8000).
    fl, fh = (float(v[0]) for v in edges(np.array([4000.0]), np.array([400.0]), rate))
    if rate > 8000:
        assert abs(10.0 * math.log10(digital_gain(fl, fh, rate) / power(fl, fh, rate)) + GAIN_ERROR[rate]) <= 0.02
