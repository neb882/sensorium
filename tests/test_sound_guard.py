"""The loudness guard (`sensorium/sound/guard.py`): changed sound is never louder than the input's own loudest,
by level, by the loudest single channel, or by sample. This is the safety item of the sound work, so each check
here has a break that fails it (`docs/reports/AU-02a.md`, "Breaks").

No sound is played or written. The sounds are made in code (`sensorium/sound/synth.py`).
"""

import math
import tracemalloc

import numpy as np
import pytest

from soundtools import check_held
from sensorium.sound import synth
from sensorium.sound.guard import (
    FULL,
    HELD_BLOCKS,
    HOLD_BLOCKS,
    PIECE,
    QUIET_LEVEL,
    QUIET_PEAK,
    RELATIVE,
    SEGMENT,
    TONE_CORNER,
    TONE_QUIET,
    TONE_UNDER,
    WEIGHT_CORNER,
    WINDOW_BLOCKS,
    Caps,
    _loudness,
    _silence_what_is_not_a_number,
    band_energies,
    block_energies,
    block_length,
    caps,
    channel_levels,
    guard,
    high_band_coefficients,
    tone_levels,
    weight_coefficients,
    window_levels,
)

RATES = (8000, 44100, 48000)
SLACK = 1 + 1e-9


def left_only(sound):
    moved = np.zeros_like(sound)
    moved[:, 0] = sound[:, 0] * math.sqrt(sound.shape[1])
    return moved


def stretches(y, rate):
    """The level of every stretch of 80 blocks' length that starts at any sample at all: all channels together,
    and each channel alone. Worked out from a running sum of the squares."""
    w = WINDOW_BLOCKS * block_length(rate)
    running = np.concatenate([np.zeros((1, y.shape[1])), np.cumsum(y**2, axis=0)])
    per = np.maximum((running[w:] - running[:-w]) / w, 0.0)
    return np.sqrt(per.mean(axis=1)), np.sqrt(per)


def loud_cases(rate, channels):
    """Each of the order's loud sounds, with the reference it is held against."""
    ref = synth.tone(rate, 2.0, channels=channels)
    n, b = len(ref), block_length(rate)
    square = np.where(np.sin(2 * np.pi * 220 * np.arange(n) / rate) >= 0, 1.0, -1.0)[:, None].repeat(channels, 1)
    every_hundredth = (np.arange(n) % 100 == 0)[:, None]
    late = np.zeros((n, channels))
    late[-7:] = 50.0
    pair = np.zeros((n, channels))
    pair[10 * b - 1] = 40.0  # the last sample of block 9
    pair[90 * b] = 40.0  # the first of block 90
    return ref, {
        "times 100": ref * 100.0,
        "square": square,
        "nan": np.full_like(ref, np.nan),
        "inf in one of a hundred": np.where(every_hundredth, np.inf, ref),
        "clicks of 1e6": ref + synth.clicks(rate, 2.0, 0.5, 1e6, channels),
        "seven samples at the end": late,
        "times 1e300": ref * 1e300,
        "two samples across a line": pair,
        "noise times 100": synth.noise(rate, 2.0, channels=channels) * 100.0,
    }


CASES = [(rate, channels, name) for rate in RATES for channels in (1, 2) for name in loud_cases(8000, 1)[1]]


def test_the_decided_figures_are_those_of_the_order():
    # RELATIVE is the owner's to loosen (docs/work-orders/AU-02a-sound-guard-and-render.md); a change shows here.
    assert RELATIVE == 1.0
    assert QUIET_LEVEL == 10 ** (-30 / 20)
    assert QUIET_PEAK == 10 ** (-20 / 20)
    assert FULL == 1.0
    assert (WINDOW_BLOCKS, HOLD_BLOCKS) == (80, 40)
    assert [block_length(r) for r in (8000, 44100, 48000, 100)] == [40, 220, 240, 1]


def test_levels_are_taken_over_80_blocks_of_5_milliseconds_with_silence_before_the_start():
    rate = 8000
    constant = np.full((rate * 2, 1), 0.5)
    energies = block_energies(constant, rate)
    assert energies.shape == (400, 1) and np.all(energies == 0.25)
    levels = window_levels(constant, rate)
    assert levels[0] == pytest.approx(math.sqrt(0.25 / 80), abs=1e-15)
    assert levels[39] == pytest.approx(math.sqrt(0.25 * 40 / 80), abs=1e-15)
    assert levels[79:] == pytest.approx(0.5, abs=1e-15)
    # The last block is filled up with zeros for measuring only, and a channel has its own column.
    short = np.full((45, 2), 1.0)
    short[:, 1] = 0.0
    assert block_energies(short, rate).tolist() == [[1.0, 0.0], [5 / 40, 0.0]]
    both = window_levels(short, rate)[0]
    assert both == pytest.approx(math.sqrt(0.5 / 80))
    assert channel_levels(short, rate)[0].tolist() == pytest.approx([math.sqrt(1 / 80), 0.0])
    assert block_energies(np.zeros((0, 2)), rate).shape == (0, 2)


@pytest.mark.parametrize("channels", [1, 2])
@pytest.mark.parametrize("rate", RATES)
def test_the_caps_are_the_loudest_the_reference_gets(rate, channels):
    ref = synth.tone(rate, 2.0, channels=channels)
    got = caps(ref, rate)
    assert isinstance(got, Caps)
    assert got.cap == max(QUIET_LEVEL, RELATIVE * window_levels(ref, rate).max())
    assert got.channel_cap == max(QUIET_LEVEL, RELATIVE * channel_levels(ref, rate).max())
    assert got.ceiling == min(FULL, max(QUIET_PEAK, RELATIVE * np.abs(ref).max()))
    # The loudest channel of the input, not the mean of the channels: two channels at 1 and 0.5 amplitude.
    assert got.channel_cap > got.cap if channels == 2 else got.channel_cap == got.cap
    assert got.cap > QUIET_LEVEL and got.ceiling > QUIET_PEAK


def test_the_reference_sets_the_caps_and_a_quiet_one_gets_the_quiet_level():
    for rate in RATES:
        ref = synth.tone(rate, 2.0, channels=2)
        one, two = caps(ref, rate), caps(ref * 2.0, rate)
        assert (two.cap, two.channel_cap, two.ceiling) == (2 * one.cap, 2 * one.channel_cap, 2 * one.ceiling)
        quiet = caps(synth.silence(rate, 1.0, 2), rate)
        assert quiet == Caps(QUIET_LEVEL, QUIET_LEVEL, QUIET_PEAK)
        assert caps(np.zeros((0, 1)), rate) == Caps(QUIET_LEVEL, QUIET_LEVEL, QUIET_PEAK)
        assert caps(synth.tone(rate, 1.0, amplitude=40.0), rate).ceiling == FULL


def test_a_reference_that_is_not_a_number_falls_to_the_quiet_caps():
    rate = 8000
    ref = synth.tone(rate, 2.0)
    for broken in (np.nan, np.inf):
        bad = ref.copy()
        bad[100] = broken
        assert caps(bad, rate) == Caps(QUIET_LEVEL, QUIET_LEVEL, QUIET_PEAK)


@pytest.mark.parametrize("rate, channels, name", CASES)
def test_it_holds_against_a_loud_sound(rate, channels, name):
    ref, cases = loud_cases(rate, channels)
    bad = cases[name]
    found = guard(bad, rate, ref)
    limits = check_held(found.samples, ref, rate)
    assert (found.cap, found.channel_cap, found.ceiling) == (limits.cap, limits.channel_cap, limits.ceiling)
    assert found.samples.shape == bad.shape and found.samples.dtype == np.float64
    # A sound that nothing made loud is not turned down: the guard has no reason to touch it.
    assert found.level_gain <= 1.0 and found.peak_gain <= 1.0 and found.tone_gain <= 1.0


@pytest.mark.parametrize("rate, channels, name", CASES)
def test_a_stretch_that_starts_anywhere_stays_within_the_proven_bound(rate, channels, name):
    ref, cases = loud_cases(rate, channels)
    y = guard(cases[name], rate, ref).samples
    limits = caps(ref, rate)
    energies = block_energies(y, rate)
    together, alone = stretches(y, rate)
    assert together.max() <= math.sqrt(limits.cap**2 + energies.mean(axis=1).max() / 80) * SLACK
    for c in range(channels):
        assert alone[:, c].max() <= math.sqrt(limits.channel_cap**2 + energies[:, c].max() / 80) * SLACK
    # The bound is never above 3.01 dB: a stretch is at most the square root of 2 times the cap.
    assert together.max() <= limits.cap * math.sqrt(2) * SLACK


@pytest.mark.parametrize("rate", RATES)
def test_it_counts_what_it_silenced(rate):
    ref = synth.tone(rate, 2.0, channels=2)
    found = guard(np.full_like(ref, np.nan), rate, ref)
    assert found.not_finite == ref.size and not found.samples.any()
    some = ref.copy()
    some[5, 0], some[6, 1], some[7, 0], some[8, 1] = np.inf, -np.inf, 2e9, -1.5e9
    found = guard(some, rate, ref)
    assert found.not_finite == 4
    assert found.samples[5:9].tolist() == [[0.0, ref[5, 1]], [ref[6, 0], 0.0], [0.0, ref[7, 1]], [ref[8, 0], 0.0]]
    # Exactly 1e9 is a number, and is then held to the caps like any large sample.
    edge = guard(np.full((10, 1), 1e9), rate, ref)
    assert edge.not_finite == 0 and edge.samples.max() <= caps(ref, rate).ceiling
    assert guard(ref, rate, ref).not_finite == 0


@pytest.mark.parametrize("rate", RATES)
def test_it_turns_loud_sound_down_and_does_not_cut_it_off(rate):
    ref = synth.tone(rate, 2.0)
    y = guard(ref * 100.0, rate, ref).samples
    middle = slice(len(ref) // 4, 3 * len(ref) // 4)
    keep = np.abs(ref[middle, 0]) > 0.05
    ratio = y[middle, 0][keep] / ref[middle, 0][keep]
    assert 0.999 < ratio.mean() < 1.001
    assert ratio.std() < 0.001


@pytest.mark.parametrize("channels", [1, 2])
@pytest.mark.parametrize("rate", RATES)
def test_a_spike_is_held_down_with_an_attack_a_hold_and_a_release(rate, channels):
    ref = synth.tone(rate, 2.0, channels=channels)
    spiked = 0.5 * ref
    middle, b = len(ref) // 2, block_length(rate)
    spiked[middle] = 5.0
    block = middle // b
    found = guard(spiked, rate, ref)
    assert found.level_gain == 1.0
    assert found.peak_gain == pytest.approx(found.ceiling / 5.0, rel=1e-12)
    seen = np.abs(spiked[:, 0]) > 0.001
    gain = np.ones(len(ref))
    gain[seen] = found.samples[seen, 0] / spiked[seen, 0]

    def where(lo, hi):
        return gain[lo * b : hi * b][seen[lo * b : hi * b]]

    low = found.ceiling / 5.0
    assert np.all(where(0, block - 1) == 1.0)
    assert np.allclose(where(block, block + 41), low, rtol=1e-9, atol=0)
    assert np.all(where(block + 42, len(ref) // b + 1) == 1.0)
    assert np.all(np.diff(where(block - 1, block)) <= 1e-12)  # it never rises across the block before the peak
    assert np.all(np.diff(where(block + 41, block + 42)) >= -1e-12)  # and never falls across the release
    assert where(block - 1, block).min() < 1.0 and where(block + 41, block + 42).min() < 1.0 + 1e-12


@pytest.mark.parametrize("rate", RATES)
def test_a_sound_moved_into_one_ear_is_turned_down(rate):
    ref = np.repeat(synth.tone(rate, 2.0), 2, axis=1)
    moved = left_only(ref)
    assert window_levels(moved, rate).max() == pytest.approx(window_levels(ref, rate).max(), rel=1e-12)
    assert channel_levels(moved, rate).max() == pytest.approx(channel_levels(ref, rate).max() * math.sqrt(2), rel=1e-12)
    found = guard(moved, rate, ref)
    assert found.level_gain == pytest.approx(1 / math.sqrt(2), abs=1e-6)
    assert channel_levels(found.samples, rate).max() <= found.channel_cap * SLACK
    # Without the single-channel cap this sound would pass unchanged: its level of both is the reference's.
    assert window_levels(moved, rate).max() <= found.cap * SLACK


@pytest.mark.parametrize("channels", [1, 2])
@pytest.mark.parametrize("rate", RATES)
def test_a_quiet_input_still_gets_a_cap(rate, channels):
    square = loud_cases(rate, channels)[1]["square"]
    found = guard(square, rate, synth.silence(rate, 2.0, channels))
    assert window_levels(found.samples, rate).max() <= QUIET_LEVEL * SLACK
    assert channel_levels(found.samples, rate).max() <= QUIET_LEVEL * SLACK
    assert np.abs(found.samples).max() <= QUIET_PEAK
    assert (found.cap, found.channel_cap, found.ceiling) == (QUIET_LEVEL, QUIET_LEVEL, QUIET_PEAK)


@pytest.mark.parametrize("channels", [1, 2])
@pytest.mark.parametrize("rate", RATES)
def test_sound_within_the_caps_comes_back_as_it_was(rate, channels):
    sounds = {
        "tone": synth.tone(rate, 2.0, channels=channels),
        "noise": synth.noise(rate, 2.0, channels=channels),
        "sweep": synth.sweep(rate, channels=channels, high=min(8000.0, rate * 0.45)),
        "clicks": synth.clicks(rate, 2.0, channels=channels),
        "silence": synth.silence(rate, 2.0, channels),
        "full scale tone": synth.tone(rate, 1.0, amplitude=1.0, channels=channels),
    }
    for name, sound in sounds.items():
        found = guard(sound, rate, sound)
        assert np.array_equal(found.samples, sound), name
        assert (found.level_gain, found.peak_gain, found.tone_gain, found.not_finite) == (1.0, 1.0, 1.0, 0), name
        assert found.samples is not sound


@pytest.mark.parametrize("rate", RATES)
def test_odd_lengths_hold(rate):
    b = block_length(rate)
    for size in (0, 1, b - 1, b, b + 1, 80 * b - 1, 80 * b, 80 * b + 1):
        loud = np.full((size, 1), 3.0)
        found = guard(loud, rate, np.zeros((size, 1)))
        assert found.samples.shape == (size, 1)
        assert size == 0 or np.abs(found.samples).max() <= 0.1
        assert size == 0 or window_levels(found.samples, rate).max() <= found.cap * SLACK


def test_it_writes_into_neither_the_sound_nor_the_reference():
    rate = 8000
    ref = synth.tone(rate, 2.0, channels=2)
    bad = ref * 100.0
    bad[3] = np.nan
    before_bad, before_ref = bad.copy(), ref.copy()
    found = guard(bad, rate, ref)
    assert np.array_equal(bad, before_bad, equal_nan=True) and np.array_equal(ref, before_ref)
    assert found.samples is not bad and not np.shares_memory(found.samples, bad)
    read_only = ref.copy()
    read_only.setflags(write=False)
    assert np.array_equal(guard(read_only, rate, read_only).samples, ref)


def test_it_refuses_sound_that_is_not_samples_by_channels():
    with pytest.raises(ValueError, match="samples by channels"):
        guard(np.zeros(10), 8000, np.zeros((10, 1)))
    with pytest.raises(ValueError, match="samples by channels"):
        guard(np.zeros((10, 0)), 8000, np.zeros((10, 1)))
    with pytest.raises(ValueError, match="reference"):
        guard(np.zeros((10, 1)), 8000, np.zeros(10))


def test_it_makes_one_copy_of_the_sound_and_no_second_array_of_its_size():
    rate = 48000
    ref = synth.noise(rate, 10.0, channels=2)
    loud = ref * 10.0
    tracemalloc.start()
    try:
        found = guard(loud, rate, ref)
        _, peak = tracemalloc.get_traced_memory()
    finally:
        tracemalloc.stop()
    assert found.level_gain < 1.0
    assert peak < 1.25 * loud.nbytes, f"the guard held {peak / loud.nbytes:.2f} copies of the sound"


# The tone step (order AU-07, `docs/work-orders/AU-07-a-guard-for-held-high-tones-then-tinnitus.md`). It holds the high
# band of the output to caps taken from the input. Each check named in the order has a break that fails it
# (`docs/reports/AU-07.md`, "Breaks").

TONE_RATES = (44100, 48000)
# The tone checks allow rounding only. The gain line alone, without the constant trim, leaves the burst's band about
# 1e-9 over its cap (measured at both rates), so a looser allowance would not see the trim go.
TIGHT = 1 + 1e-12


def db(level):
    return 20 * math.log10(level)


def low_noise(rate, seconds, level, top=600.0, channels=1, seed=0):
    """Noise with nothing over `top` hertz, at the level `level` in each channel (the root of the mean square). Made
    by zeroing the spectrum of white noise over `top`."""
    n = int(round(rate * seconds))
    rng = np.random.default_rng(seed)
    out = np.empty((n, channels))
    for c in range(channels):
        spectrum = np.fft.rfft(rng.standard_normal(n))
        spectrum[np.fft.rfftfreq(n, 1 / rate) > top] = 0.0
        x = np.fft.irfft(spectrum, n)
        out[:, c] = x / np.sqrt(np.mean(x**2)) * level
    return out


def sine(rate, seconds, hertz, level):
    """A sine with the level `level` (the root of the mean square), one channel."""
    n = int(round(rate * seconds))
    return (math.sqrt(2) * level * np.sin(2 * np.pi * hertz * np.arange(n) / rate))[:, None]


def plain_filter(x, coefficients):
    """The filter of `coefficients` run one sample at a time down each channel, from silence: the recurrence of the
    module's text and nothing else."""
    b0, b1, b2, a1, a2 = coefficients
    out = np.empty(x.shape)
    for c in range(x.shape[1]):
        x1 = x2 = y1 = y2 = 0.0
        column = []
        for v in x[:, c].tolist():
            y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
            column.append(y)
            x2, x1, y2, y1 = x1, v, y1, y
        out[:, c] = column
    return out


def held_levels(y, rate):
    """The level of each channel over every 8-second window on the block lines, from a running sum of the block
    energies; over the whole clip where it is shorter than 8 seconds."""
    energies = block_energies(y, rate)
    if len(y) < HELD_BLOCKS * block_length(rate):
        return np.sqrt(energies.sum(axis=0) * block_length(rate) / len(y))[None]
    running = np.concatenate([np.zeros((1, y.shape[1])), np.cumsum(energies, axis=0)])
    return np.sqrt(np.maximum((running[HELD_BLOCKS:] - running[:-HELD_BLOCKS]) / HELD_BLOCKS, 0.0))


def tone_level(y, rate, hertz, start, stop):
    """The level (root of the mean square) of the sine of `hertz` in one channel `y` between `start` and `stop`
    seconds, by fitting a sine and a cosine to it."""
    n = np.arange(int(start * rate), int(stop * rate))
    basis = np.stack([np.sin(2 * np.pi * hertz * n / rate), np.cos(2 * np.pi * hertz * n / rate)], axis=1)
    (a, b), *_ = np.linalg.lstsq(basis, y[n], rcond=None)
    return math.hypot(a, b) / math.sqrt(2)


def response(coefficients, hertz, rate):
    """The filter's gain at `hertz`, in decibels."""
    b0, b1, b2, a1, a2 = coefficients
    z = np.exp(-2j * np.pi * hertz / rate)
    return db(abs((b0 + b1 * z + b2 * z * z) / (1 + a1 * z + a2 * z * z)))


def check_tone_held(y, limits, rate):
    band, held = tone_levels(y, rate)
    assert band <= limits.tone_cap * TIGHT, f"the high band is {db(band / limits.tone_cap):.3g} dB over the tone cap"
    assert held <= limits.held_cap * TIGHT, f"the high band is {db(held / limits.held_cap):.3g} dB over the held cap"
    return band, held


def test_the_tone_steps_figures_are_those_of_the_order():
    assert (TONE_CORNER, WEIGHT_CORNER, HELD_BLOCKS) == (1250.0, 500.0, 1600)
    assert TONE_UNDER == 10 ** (-12 / 20)
    assert TONE_QUIET == pytest.approx(10 ** (-42 / 20), rel=1e-12)
    for rate in TONE_RATES:
        high = high_band_coefficients(rate)
        assert response(high, 110, rate) == pytest.approx(-42, abs=0.3)
        assert response(high, 1000, rate) == pytest.approx(-5.4, abs=0.1)
        assert response(high, 1250, rate) == pytest.approx(-3.01, abs=0.01)
        assert response(high, 1500, rate) == pytest.approx(-1.7, abs=0.1)
        assert response(high, 6000, rate) == pytest.approx(-0.01, abs=0.01)
        weight = weight_coefficients(rate)
        assert response(weight, 80, rate) == pytest.approx(-16, abs=0.1)
        assert response(weight, 500, rate) == pytest.approx(-3.01, abs=0.01)


@pytest.mark.parametrize("rate", (3000, 8000, 44100, 48000))
def test_the_filters_are_their_recurrence_run_one_sample_at_a_time(rate):
    # The step works the recurrence in segments side by side and in pieces with the state carried. That is the same
    # recurrence: every block energy agrees with the plain loop's within 1e-12 of the loudest.
    rng = np.random.default_rng(rate)
    b = block_length(rate)
    rows = b * max(1, PIECE // b)
    for n in (1, 2, SEGMENT - 1, SEGMENT, SEGMENT + 1, rows - 1, rows, rows + 1, 2 * rows + SEGMENT + 3):
        x = rng.standard_normal((n, 2))
        for coefficients in (high_band_coefficients(rate), weight_coefficients(rate)):
            want = block_energies(plain_filter(x, coefficients), rate)
            got = band_energies(x, rate, coefficients)
            assert got.shape == want.shape
            assert np.abs(got - want).max() <= 1e-12 * want.max(), (n, coefficients)


@pytest.mark.parametrize("seconds", [3.0, 9.0])
def test_the_tone_caps_are_the_inputs_high_band_or_its_weighted_level_under_12_db(seconds):
    rate = 8000
    loud_highs = low_noise(rate, seconds, 0.2, top=3900.0, channels=2, seed=1)
    lows = low_noise(rate, seconds, 0.3, top=400.0, channels=2, seed=2)
    which = []
    for ref in (loud_highs, lows, lows + 0.05 * loud_highs, lows * 0.01):
        found = caps(ref, rate)
        band = plain_filter(ref, high_band_coefficients(rate))
        reach = held_levels(plain_filter(ref, weight_coefficients(rate)), rate).max()
        floor = max(reach * TONE_UNDER, TONE_QUIET)
        short, held = channel_levels(band, rate).max(), held_levels(band, rate).max()
        assert found.tone_cap == pytest.approx(max(short, floor), rel=1e-9)
        assert found.held_cap == pytest.approx(max(held, floor), rel=1e-9)
        which.append("band" if short > floor else "weighted" if reach * TONE_UNDER > TONE_QUIET else "quiet")
    # Noise with highs of its own sets the caps from them, noise under 400 Hz from its weighted level, and quiet
    # noise from the floor.
    assert which[0] == "band" and which[1] == "weighted" and which[3] == "quiet"


def test_at_a_rate_of_2500_or_below_the_tone_step_does_nothing():
    for rate in (400, 2000, 2500):
        ref = synth.noise(rate, 2.0, channels=2)
        limits = caps(ref, rate)
        assert (limits.tone_cap, limits.held_cap) == (math.inf, math.inf)
        assert tone_levels(ref, rate) == (0.0, 0.0)
        found = guard(ref * 0.5 + sine(rate, 2.0, 1200.0, 0.1), rate, ref)
        assert found.tone_gain == 1.0
    assert caps(synth.noise(2501, 2.0), 2501).tone_cap < math.inf


@pytest.mark.parametrize("rate", TONE_RATES)
def test_a_high_tone_added_to_a_low_scene_is_held_under_both_caps(rate):
    scene = low_noise(rate, 10.0, 0.1)  # under 600 Hz at -20 dBFS
    found = guard(scene + sine(rate, 10.0, 6000.0, 0.1), rate, scene)  # a 6 kHz tone at -20 dBFS added
    limits = check_held(found.samples, scene, rate)
    assert found.tone_gain < 0.5
    band, held = check_tone_held(found.samples, limits, rate)
    assert band == pytest.approx(limits.tone_cap, rel=1e-6)  # held at the cap, not turned right down
    # Without the tone the same scene passes untouched.
    assert np.array_equal(guard(scene, rate, scene).samples, scene)


@pytest.mark.parametrize("rate", TONE_RATES)
def test_low_sines_come_back_as_the_loudness_guard_alone_leaves_them(rate):
    ref = sine(rate, 10.0, 110.0, 0.2) + sine(rate, 10.0, 250.0, 0.2)
    for made in (ref, ref * 4.0, np.repeat(ref, 2, axis=1)):
        reference = ref if made.shape[1] == 1 else made
        limits = caps(reference, rate)
        found = guard(made, rate, reference)
        alone = np.array(made, dtype=np.float64)
        _silence_what_is_not_a_number(alone)
        _loudness(alone, rate, limits)
        assert found.tone_gain == 1.0
        assert np.array_equal(found.samples, alone)
    assert guard(ref * 4.0, rate, ref).level_gain < 1.0  # the loudness guard acted, and the tone step did not


@pytest.mark.parametrize("rate", TONE_RATES)
def test_a_loud_low_rumble_licenses_no_loud_high_tone(rate):
    seconds = 9.0
    rumble = sine(rate, seconds, 80.0, 10 ** (-8 / 20))
    scene = low_noise(rate, seconds, 10 ** (-24 / 20), seed=3)
    ref = rumble + scene
    found = guard(ref + sine(rate, seconds, 6000.0, 0.1), rate, ref)
    reach = held_levels(plain_filter(ref, weight_coefficients(rate)), rate).max()  # R, worked out here from W
    tone = tone_level(found.samples[:, 0], rate, 6000.0, 1.0, seconds - 1.0)
    assert db(tone / (reach * TONE_UNDER)) == pytest.approx(0.0, abs=0.5)
    assert db(tone) < -8 - 20  # far under the rumble's level in the input
    check_tone_held(found.samples, caps(ref, rate), rate)


@pytest.mark.parametrize("rate", TONE_RATES)
def test_a_tone_over_silence_comes_out_at_the_quiet_floor(rate):
    quiet = np.zeros((int(rate * 10.0), 2))
    found = guard(np.repeat(sine(rate, 10.0, 6000.0, 0.1), 2, axis=1), rate, quiet)
    for c in range(2):
        assert db(tone_level(found.samples[:, c], rate, 6000.0, 1.0, 9.0)) == pytest.approx(db(TONE_QUIET), abs=0.1)
    check_tone_held(found.samples, caps(quiet, rate), rate)


@pytest.mark.parametrize("rate", TONE_RATES)
def test_a_burst_that_moves_the_gain_is_held_under_the_caps(rate):
    # A 6 kHz tone 0.5 s on and 0.5 s off over low noise. The gain falls and rises with it and the band rings, so the
    # gain line alone leaves the band a little over: the constant trim brings it under.
    scene = low_noise(rate, 10.0, 0.05, seed=4)
    gate = ((np.arange(len(scene)) / rate) % 1.0 < 0.5)[:, None]
    found = guard(scene + sine(rate, 10.0, 6000.0, 0.1) * gate, rate, scene)
    limits = caps(scene, rate)
    assert found.tone_gain < 0.5
    check_tone_held(found.samples, limits, rate)
    check_held(found.samples, scene, rate)


@pytest.mark.parametrize("rate", TONE_RATES)
def test_a_tone_held_longer_than_in_the_input_is_held_to_the_held_cap(rate):
    # The input has the tone for 1 second of 20, the output for the first 10. No 0.4 seconds is louder than the
    # input's, but every 8 seconds that holds more than 1 second of the tone is.
    scene = low_noise(rate, 20.0, 0.05, seed=5)
    tone = sine(rate, 20.0, 6000.0, 0.1)
    brief = scene.copy()
    brief[4 * rate : 5 * rate] += tone[4 * rate : 5 * rate]
    limits = caps(brief, rate)
    assert limits.held_cap < limits.tone_cap * 0.5
    made = scene.copy()
    made[: 10 * rate] += tone[: 10 * rate]
    found = guard(made, rate, brief)
    band, held = check_tone_held(found.samples, limits, rate)
    assert held == pytest.approx(limits.held_cap, rel=1e-6)
    assert found.tone_gain < 0.5
    # The gain is down only where an 8 seconds that is over covers the sound: the last 2 seconds, 8 seconds after the
    # tone ends, keep their size (to the constant trim's rounding).
    assert np.allclose(found.samples[18 * rate :], made[18 * rate :], rtol=1e-6, atol=0)


@pytest.mark.parametrize("rate", TONE_RATES)
def test_a_tone_in_one_channel_is_held_in_that_channel(rate):
    scene = low_noise(rate, 10.0, 0.1, channels=2, seed=6)
    made = scene.copy()
    made[:, :1] += sine(rate, 10.0, 6000.0, 0.1)
    found = guard(made, rate, scene)
    limits = check_held(found.samples, scene, rate)
    band = plain_filter(found.samples[: 2 * rate], high_band_coefficients(rate))
    left, right = channel_levels(band, rate)[WINDOW_BLOCKS:].max(axis=0)
    assert left <= limits.tone_cap * TIGHT and left == pytest.approx(limits.tone_cap, rel=1e-3)
    assert right < 0.2 * limits.tone_cap  # the scene's own band, far under the cap
    check_tone_held(found.samples, limits, rate)


def test_the_tone_step_makes_no_second_array_of_the_sounds_size():
    rate = 48000
    ref = low_noise(rate, 10.0, 0.1, channels=2, seed=7)
    loud = ref + np.repeat(sine(rate, 10.0, 6000.0, 0.1), 2, axis=1)
    tracemalloc.start()
    try:
        found = guard(loud, rate, ref)
        _, peak = tracemalloc.get_traced_memory()
    finally:
        tracemalloc.stop()
    assert found.tone_gain < 1.0
    assert peak < 1.25 * loud.nbytes, f"the guard held {peak / loud.nbytes:.2f} copies of the sound"
