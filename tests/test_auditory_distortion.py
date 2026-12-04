"""Auditory distortion's swept comb (AU-04), one of its four parts: `sensorium/sound/effects/auditory_distortion.py`.

The tests hand the effect one array for each parameter, as `render_sound` does, and check a tone's size at a peak of the
comb and half way between two peaks against the formula in the module, that two sample rates give the same comb, that it
is no louder by itself, and then the effect under the loudness guard through `tests/profiles/comb.json`. The other three
parts (AU-06) are tested in `tests/test_auditory_distortion_parts.py`. **Nobody listens to anything here.**

The tests of `tests/test_sound_effects.py` find the effect by itself (unchanged at its defaults, repeatable, finite,
writes into nothing). The hashes of what it makes are in `tests/test_sound_golden.py`.
"""

import math

import numpy as np
import pytest

from conftest import ROOT
from sensorium.profile import load_profile
from sensorium.sound import SoundContext, get_sound_effect
from sensorium.sound import synth as sounds
from sensorium.sound.effects import auditory_distortion as module
from sensorium.sound.guard import caps, channel_levels, window_levels
from sensorium.sound.render import render_sound

EFFECT = get_sound_effect("auditory-distortion")
COMB = ROOT / "tests/profiles/comb.json"
RATES = (44100, 48000)
SOUNDS = ("tone", "sweep", "clicks", "noise")


def make(samples, sample_rate, /, **given):
    """The effect's result with each parameter at its default, or at the number (or array) given."""

    def full(value):
        return np.broadcast_to(np.asarray(value, dtype=np.float64), (len(samples),)).copy()

    values = {p.name: full(given.get(p.name, p.default)) for p in EFFECT.params}
    return EFFECT(SoundContext(sample_rate, samples.shape[1], np.random.default_rng(0))).apply(samples, values)


def size_of(y, hertz, rate):
    """The size of the tone of `hertz` in the second half of `y` (one channel), over 0.25, the amplitude of the test tone."""
    n = np.arange(len(y))[len(y) // 2 :]
    return 2.0 * abs(np.mean(y[len(y) // 2 :] * np.exp(-2j * math.pi * hertz * n / rate))) / 0.25


def comb_size(hertz, rate, delay, feedback, mix):
    """The module's formula for a steady delay: `abs(H(w))`, with the straight-line read between samples in the loop."""
    d = delay / 1000.0 * rate
    k = math.floor(d)
    f = d - k
    z = np.exp(-1j * 2.0 * math.pi * hertz / rate)
    h = (1.0 - feedback) / (1.0 - feedback * z**k * ((1.0 - f) + f * z))
    return abs((1.0 - mix) + mix * h)


def tone(rate, hertz, seconds=2.0, channels=1):
    return sounds.tone(rate, seconds, hertz, 0.25, channels)


# --- the comb's figures ------------------------------------------------------------------------------------------


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("feedback, mix", [(0.55, 1.0), (0.7, 0.5), (0.9, 1.0)])
@pytest.mark.parametrize("delay", [4.0, 5.0])
def test_a_tone_at_a_peak_and_half_way_between_two_peaks_comes_out_the_formulas_size(rate, feedback, mix, delay):
    spacing = 1000.0 / delay  # the peaks are this many hertz apart
    peak, between = 4 * spacing, 4.5 * spacing
    settings = dict(delay=delay, feedback=feedback, mix=mix, sweep=0.0)
    at_peak = size_of(make(tone(rate, peak), rate, **settings)[:, 0], peak, rate)
    at_between = size_of(make(tone(rate, between), rate, **settings)[:, 0], between, rate)
    said = (rate, feedback, mix, delay, at_peak, at_between)
    assert at_peak == pytest.approx(comb_size(peak, rate, delay, feedback, mix), rel=1e-3), said
    assert at_between == pytest.approx(comb_size(between, rate, delay, feedback, mix), rel=1e-3), said
    assert at_between / at_peak == pytest.approx(
        comb_size(between, rate, delay, feedback, mix) / comb_size(peak, rate, delay, feedback, mix), rel=1e-3
    ), said
    # Where the delay is a whole number of samples the formula is the plain one: 1 at a peak, and half way between
    # (1 - mix) + mix * (1 - feedback) / (1 + feedback).
    if (delay / 1000.0 * rate).is_integer():
        assert at_peak == pytest.approx(1.0, rel=1e-3), said
        assert at_between == pytest.approx((1.0 - mix) + mix * (1.0 - feedback) / (1.0 + feedback), rel=1e-3), said


def third_octaves(x, y, rate):
    """The change in decibels of the first channel's power in each third-octave band from 200 Hz to 8 kHz."""
    bins = np.fft.rfftfreq(len(x), 1.0 / rate)
    power_x, power_y = (np.abs(np.fft.rfft(s[:, 0])) ** 2 for s in (x, y))
    out = []
    for step in range(-7, 10):  # middles of 200 Hz to 8 kHz, 1000 * 2 ** (step / 3)
        middle = 1000.0 * 2.0 ** (step / 3.0)
        inside = (bins >= middle * 2.0 ** (-1 / 6)) & (bins < middle * 2.0 ** (1 / 6))
        out.append(10.0 * math.log10(power_y[inside].sum() / power_x[inside].sum()))
    return np.array(out)


@pytest.mark.parametrize("seed", [0, 1])
@pytest.mark.parametrize("settings", [{"mix": 1.0}, {"mix": 0.5, "feedback": 0.7}])
def test_two_sample_rates_agree_within_half_a_decibel_in_third_octave_bands(settings, seed):
    # 20 seconds of noise, six sweeps at the default `rate`. On 4 seconds two noises at the same rate differed by up to
    # 0.9 dB in a band, so a shorter clip measures the noise more than the comb. What is not held here, measured by
    # AU-04's builder on 20 seconds: at `feedback` 0.9 the two rates differ by up to 0.9 dB (two noises at one rate by
    # up to 0.5), and with a steady delay of 4 milliseconds, a whole number of samples at 48000 and between samples at
    # 44100, the 8 kHz band differs by up to 0.51 dB, since the straight-line read takes a little off the high notes.
    changes = []
    for rate in RATES:
        x = sounds.noise(rate, 20.0, 0.25, 1, seed=seed)
        changes.append(third_octaves(x, make(x, rate, **settings), rate))
    assert np.abs(changes[0] - changes[1]).max() <= 0.5, (settings, np.round(changes[0] - changes[1], 3).tolist())
    # The comb is there: some band differs from the input's by more than the agreement allows.
    assert np.abs(changes[0]).max() > 1.0


# --- no louder by itself --------------------------------------------------------------------------------------------
# These guard loudness, and were proven by a break: with the copy taking all of the input (`xn` in place of
# `(1.0 - gn) * xn` in `_comb`), each fails.


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("feedback", [0.3, 0.55, 0.9])
@pytest.mark.parametrize("mix", [0.5, 1.0])
def test_a_tone_at_a_peak_of_the_comb_is_no_louder_than_it_went_in(rate, feedback, mix):
    for delay in (2.0, 4.0, 10.0):
        hertz = 3 * 1000.0 / delay
        size = size_of(make(tone(rate, hertz), rate, delay=delay, feedback=feedback, mix=mix, sweep=0.0)[:, 0], hertz, rate)
        assert size <= 1.0 + 1e-9, (rate, feedback, mix, delay, size)
        assert size >= 0.95, (rate, feedback, mix, delay, size)  # and it is a peak: the tone comes through


@pytest.mark.parametrize("name", ["noise", "clicks", "sweep", "tone"])
@pytest.mark.parametrize("feedback", [0.0, 0.55, 0.9])
@pytest.mark.parametrize("settings", [{}, {"delay": 0.5, "sweep": 0.9, "rate": 2.0}, {"delay": 15.0, "sweep": 0.9, "rate": 2.0}])
def test_it_never_makes_a_sample_larger_or_a_window_louder_than_the_guards_caps(name, feedback, settings):
    rate = 48000
    x = getattr(sounds, name)(rate, 2.0, channels=2)
    y = make(x, rate, mix=1.0, feedback=feedback, **settings)
    limits = caps(x, rate)
    said = (name, feedback, settings)
    # The relative allowance is for rounding in the mixes.
    assert np.abs(y).max() <= np.abs(x).max() * (1 + 1e-12), said
    assert window_levels(y, rate).max() <= limits.cap * (1 + 1e-12), said
    assert channel_levels(y, rate).max() <= limits.channel_cap * (1 + 1e-12), said


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("name", SOUNDS)
@pytest.mark.parametrize("intensity", [0.5, 1.0])
def test_under_the_guard_the_guard_does_nothing(name, rate, intensity):
    x = getattr(sounds, name)(rate, channels=2)
    result = render_sound(x, rate, load_profile(COMB), intensity)
    said = f"{name} {rate} {intensity}: gains {result.level_gain} and {result.peak_gain}, not finite {result.not_finite}"
    assert result.not_finite == 0 and result.level_gain == 1.0 and result.peak_gain == 1.0, said
    assert result.samples is not x and not np.array_equal(result.samples, x), said
    assert window_levels(result.samples, rate).max() <= result.cap, said
    assert channel_levels(result.samples, rate).max() <= result.channel_cap, said


def test_intensity_0_through_comb_gives_the_samples_back_the_same_object():
    x = sounds.noise(48000, 0.5, 0.25, 2)
    result = render_sound(x, 48000, load_profile(COMB), 0.0)
    assert result.samples is x and result.level_gain == 1.0 and result.peak_gain == 1.0


# --- how it is worked -----------------------------------------------------------------------------------------------


def test_the_size_of_a_piece_changes_nothing(monkeypatch):
    rate = 44100
    x = sounds.noise(rate, 3.0, 0.25, 2)
    along = np.linspace(0.0, 1.0, len(x))
    values = {"mix": 0.2 + 0.8 * along, "feedback": 0.9 * along, "delay": 0.5 + 14.5 * along, "sweep": 0.9 - 0.9 * along, "rate": 2.0}
    results = []
    for chunk in (1000, 65536):
        monkeypatch.setattr(module, "CHUNK", chunk)
        results.append(make(x, rate, **values))
    assert np.array_equal(results[0], results[1])
    # A piece of one sample gives the same too.
    short = {key: value[:2000] if np.ndim(value) else value for key, value in values.items()}
    monkeypatch.setattr(module, "CHUNK", 1)
    one = make(x[:2000], rate, **short)
    monkeypatch.setattr(module, "CHUNK", 65536)
    assert np.array_equal(one, make(x[:2000], rate, **short))
    assert np.array_equal(one, results[0][:2000])


def test_the_sweep_is_set_by_the_seconds_of_the_sample():
    rate = 48000
    d = module.delays(np.full(4, 4.0), np.full(4, 0.5), np.full(4, 0.25), rate, rate)  # samples 1 to 1 + 3 / rate seconds
    assert d[0] == pytest.approx(4.0 / 1000.0 * rate * (1.0 + 0.5 * math.sin(2.0 * math.pi * 0.25)), rel=1e-12)
    assert np.all(module.delays(np.full(3, 0.5), np.full(3, 0.9), np.zeros(3), 0, 8000) >= 1.0)  # never under a sample
    assert module.delays(np.full(1, 0.5), np.full(1, 0.9), np.full(1, 0.25), 24000, 8000)[0] == 1.0  # 3 seconds in: the bottom of the sweep


def test_it_returns_the_very_array_it_is_given_when_it_is_off():
    x = sounds.noise(48000, 0.2, 0.25, 2)
    assert make(x, 48000) is x
    assert make(x, 48000, feedback=0.9, delay=10.0) is x  # character parameters alone switch nothing on
    assert make(x, 48000, mix=0.01) is not x


def test_the_effect_says_what_it_is_built_to_and_that_the_comb_is_one_of_four_parts():
    assert EFFECT.describes() == "https://effectindex.com/effects/auditory-distortion"
    assert [(p.name, p.low, p.high, p.default, p.strength, p.steady) for p in EFFECT.params][:5] == [
        ("mix", 0.0, 1.0, 0.0, True, False),
        ("feedback", 0.0, 0.9, 0.55, False, False),
        ("delay", 0.5, 15.0, 4.0, False, False),
        ("sweep", 0.0, 0.9, 0.6, False, False),
        ("rate", 0.0, 2.0, 0.3, False, True),
    ]
    # The other three parts (AU-06) are tested in `tests/test_auditory_distortion_parts.py`.
    assert "built in four parts" in module.__doc__
    (use,) = load_profile(COMB).sound
    assert use.effect is EFFECT and set(use.curves) == {"mix", "feedback", "delay", "sweep", "rate"}


# --- `keep` (AU-15): the comb's, the echo's and the room's copies keep the level -------------------------------------


def white(rate, seconds=6.0, channels=2):
    """White noise from a fixed seed, 0.1 of full scale."""
    return np.random.default_rng(15).standard_normal((int(rate * seconds), channels)) * 0.1


def level_change(x, y, rate):
    """The change in decibels of the power over every channel, the first second left out (the loops filling)."""
    return 10.0 * math.log10(np.mean(y[rate:] ** 2) / np.mean(x[rate:] ** 2))


KEEP_PARTS = {
    "the comb": dict(mix=1.0, feedback=0.9),
    "the comb, a still delay between samples": dict(mix=1.0, feedback=0.9, sweep=0.0, delay=4.0104),
    "the comb, short and wide": dict(mix=1.0, feedback=0.9, delay=0.5, sweep=0.9),
    "the echo": dict(echo=1.0, repeats=0.8),
    "the echo, a gap between samples": dict(echo=1.0, repeats=0.8, gap=50.01),
    "the echo, no repeats": dict(echo=1.0, repeats=0.0, gap=50.0104),
    "the room, longest and dullest": dict(room=1.0, decay=6.0, damping=1.0),
    "the room, short and bright": dict(room=1.0, decay=0.5, damping=0.0),
}


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("part", KEEP_PARTS)
def test_at_keep_1_each_part_alone_at_its_top_keeps_the_level_of_white_noise_and_of_the_test_noise(part, rate):
    for x in (white(rate), sounds.noise(rate, 6.0, 0.1, 2)):
        before = level_change(x, make(x, rate, **KEEP_PARTS[part]), rate)
        after = level_change(x, make(x, rate, keep=1.0, **KEEP_PARTS[part]), rate)
        assert abs(after) <= 1.5, (part, rate, before, after)
        assert before < after, (part, rate, before, after)


def test_at_keep_0_the_samples_are_todays_bit_for_bit():
    rate = 44100
    x = white(rate, 2.0)
    settings = dict(mix=0.6, feedback=0.8, echo=0.4, repeats=0.5, gap=50.01, room=0.45, decay=3.0, damping=0.6, waver=20.0)
    assert np.array_equal(make(x, rate, keep=0.0, **settings), make(x, rate, **settings))


def test_keep_scales_the_copy_by_the_closed_forms():
    # At a whole delay and no read between samples, the comb's and the echo's powers are (1 - g) / (1 + g); the room's
    # with no average is each comb's (1 - g) / (1 + g) less its first sample, over 64, with the first samples' sum squared.
    g = np.array([0.2, 0.55, 0.9])
    assert np.allclose(module.loop_power(g, np.zeros(3)), (1.0 - g) / (1.0 + g), rtol=1e-12)
    assert np.allclose(module.echo_power(g, np.zeros(3)), (1.0 - g) / (1.0 + g), rtol=1e-12)
    assert module.echo_power(np.array([0.0]), np.array([0.3]))[0] == pytest.approx(0.7)
    assert module.kept(np.array([0.25]), np.array([1.0]))[0] == pytest.approx(2.0)
    assert module.kept(np.array([0.25]), np.array([0.0]))[0] == 1.0
