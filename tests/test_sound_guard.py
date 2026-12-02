"""The loudness guard (`sensorium/sound/guard.py`): changed sound is never louder than the input's own loudest,
by level, by the loudest single channel, or by sample. This is the safety item of the sound work, so each check
here has a break that fails it (`docs/reports/AU-02a.md`, "Breaks").

No sound is played or written. The sounds are made in code (`sensorium/sound/synth.py`).
"""

import math
import tracemalloc

import numpy as np
import pytest

from sensorium.sound import synth
from sensorium.sound.guard import (
    FULL,
    HOLD_BLOCKS,
    QUIET_LEVEL,
    QUIET_PEAK,
    RELATIVE,
    WINDOW_BLOCKS,
    Caps,
    block_energies,
    block_length,
    caps,
    channel_levels,
    guard,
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


def check_held(y, reference, rate, found):
    """Every sample finite and at most `ceiling`, and every window on the lines at most the caps, with rounding
    only. Returns the caps."""
    limits = caps(reference, rate)
    assert found.samples is not None and np.isfinite(y).all()
    assert np.abs(y).max() <= limits.ceiling
    assert window_levels(y, rate).max() <= limits.cap * SLACK
    assert channel_levels(y, rate).max() <= limits.channel_cap * SLACK
    return limits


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
    limits = check_held(found.samples, ref, rate, found)
    assert (found.cap, found.channel_cap, found.ceiling) == (limits.cap, limits.channel_cap, limits.ceiling)
    assert found.samples.shape == bad.shape and found.samples.dtype == np.float64
    # A sound that nothing made loud is not turned down: the guard has no reason to touch it.
    assert found.level_gain <= 1.0 and found.peak_gain <= 1.0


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
        assert (found.level_gain, found.peak_gain, found.not_finite) == (1.0, 1.0, 0), name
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
