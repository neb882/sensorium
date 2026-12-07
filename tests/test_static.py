"""Static, a band of noise in bursts or held (AU-22): `sensorium/sound/effects/static.py`.

The tests hand the effect one array for each parameter, as `render_sound` does, on the effect alone and before the guard
unless a test says otherwise. They check that it is off at `amount` 0, repeatable, takes one number from the renderer's
stream, adds noise in its band and not clicks, lets the band move without a jump, places bursts that never overlap, sets
its level by the clip's, holds under the guard's caps through `render_sound`, and spreads between the ears by `width`.
The page's copy is held to the Python in `web/tests/sound.test.mjs`. **Nobody listens to anything here**, and nothing here
says the sound is like anything.
"""

import math

import numpy as np
import pytest

from conftest import ROOT
from sensorium.profile import load_profile, parse_profile
from sensorium.sound import SoundContext, get_sound_effect
from sensorium.sound import synth as sounds
from sensorium.sound.guard import QUIET_LEVEL, caps, channel_levels, tone_levels, window_levels
from sensorium.sound.render import render_sound
from soundtools import check_held, sound_data, sound_use

STATIC = get_sound_effect("static")
PROFILES = {name: ROOT / f"tests/profiles/{name}.json" for name in ("static-bursts", "static-rush")}


def make(samples, rate, /, seed=0, rng=None, **given):
    """The effect's result with each parameter at its default, or at the number or array given."""
    size = len(samples)
    values = {}
    for p in STATIC.params:
        v = given.get(p.name, p.default)
        values[p.name] = np.asarray(v, dtype=np.float64) if np.ndim(v) else np.full(size, float(v))
    rng = np.random.default_rng(seed) if rng is None else rng
    return STATIC(SoundContext(rate, samples.shape[1], rng)).apply(samples, values)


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
