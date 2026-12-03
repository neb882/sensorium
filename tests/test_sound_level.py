"""Levelling (`sensorium/sound/guard.py`, `level`, order AU-16): one gain for the whole clip that brings its level to
-23 dB of full scale, no higher than puts its largest sample at -1 dB, no more than +24 dB, and never below 1. And the
loudness guard on levelled sound: what `render_sound` gives from it is under the caps of the levelled sound.

Each check that guards loudness here has a break that fails it (`docs/reports/AU-16.md`). No sound is played or
written. The sounds are made in code.
"""

import math
from pathlib import Path

import numpy as np
import pytest

from sensorium.profile import load_profile
from sensorium.sound import synth
from sensorium.sound.guard import LEVEL_MOST, caps, channel_levels, level, level_gain, window_levels
from sensorium.sound.render import render_sound

ROOT = Path(__file__).resolve().parent.parent
RATE = 48000


def measured(samples, rate=RATE):
    """The clip's level as the order defines it, worked here on its own: blocks of 0.4 s side by side, the last part
    block dropped, a block's power the mean of its squares over every channel, blocks above -70 dB kept, the mean of
    their powers in dB."""
    block = round(0.4 * rate)
    count = len(samples) // block
    powers = [float(np.mean(samples[k * block : (k + 1) * block] ** 2)) for k in range(count)]
    kept = [p for p in powers if p > 1e-7]
    return 10 * math.log10(sum(kept) / len(kept))


def clip(level_db, peak_db, seconds=3.0, channels=2):
    """Noise whose level is `level_db` and whose largest sample is `peak_db`, both of full scale."""
    x = synth.noise(RATE, seconds, 0.5, channels)
    x *= 10 ** (level_db / 20) / math.sqrt(float(np.mean(x**2)))
    x[len(x) // 2, 0] = 10 ** (peak_db / 20)
    return x


def db(gain):
    return 20 * math.log10(gain)


def test_a_clip_at_minus_45_db_with_its_peak_at_minus_30_comes_out_at_minus_23():
    x = clip(-45, -30)
    out, gain = level(x, RATE)
    assert abs(measured(out) - (-23)) <= 0.01, measured(out)
    assert np.array_equal(out, x * gain)
    assert np.abs(out).max() <= 10 ** (-1 / 20)


@pytest.mark.parametrize("peak_db", [-1.0, -0.5, 0.0])
def test_a_clip_whose_peak_is_at_minus_1_db_or_above_is_not_raised(peak_db):
    x = clip(-40, peak_db)
    out, gain = level(x, RATE)
    assert gain == 1.0
    assert out is x


def test_a_loud_clip_is_not_lowered():
    x = clip(-15, -8)
    out, gain = level(x, RATE)
    assert gain == 1.0
    assert out is x


def test_a_clip_at_minus_60_db_with_its_peak_at_minus_40_is_raised_by_exactly_24_db():
    x = clip(-60, -40)
    out, gain = level(x, RATE)
    assert gain == 10 ** (LEVEL_MOST / 20) == 10 ** (24 / 20)
    assert abs(measured(out) - (-36)) <= 0.01


def test_a_clip_silent_for_half_its_length_is_levelled_by_its_loud_half():
    loud = clip(-40, -30, seconds=2.0)
    x = np.concatenate([loud, np.zeros_like(loud)])
    out, gain = level(x, RATE)
    assert gain == level_gain(loud, RATE)
    assert abs(db(gain) - 17) <= 0.01, db(gain)
    assert abs(measured(out[: len(loud)]) - (-23)) <= 0.01


@pytest.mark.parametrize("channels", [1, 2])
def test_silence_and_a_clip_with_nothing_in_it_give_gain_1(channels):
    for x in (np.zeros((RATE, channels)), np.zeros((0, channels)), np.full((RATE, channels), 1e-6)):
        out, gain = level(x, RATE)
        assert gain == 1.0 and out is x


def test_a_clip_shorter_than_a_block_is_one_block_and_the_last_part_block_is_dropped():
    short = clip(-45, -30, seconds=0.1)
    assert abs(db(level_gain(short, RATE)) - (-23 - 10 * math.log10(float(np.mean(short**2))))) <= 1e-9
    # A loud part block at the end is not measured, but its largest sample is held.
    x = clip(-45, -30, seconds=0.8)
    tail = np.full((RATE // 10, 2), 0.05)
    with_tail = np.concatenate([x, tail])
    assert level_gain(with_tail, RATE) == min(level_gain(x, RATE), 10 ** (-1 / 20) / 0.05)


def test_samples_that_are_not_finite_count_as_0():
    x = clip(-45, -30)
    broken = x.copy()
    broken[[10, 2000, 70000], [0, 1, 0]] = [np.nan, np.inf, -np.inf]
    clean = x.copy()
    clean[[10, 2000, 70000], [0, 1, 0]] = 0.0
    assert level_gain(broken, RATE) == level_gain(clean, RATE)


def test_the_guard_holds_what_render_sound_makes_from_levelled_sound_to_the_levelled_caps():
    profiles = [ROOT / "tests/profiles/tinnitus.json", ROOT / "tests/profiles/distortion.json", ROOT / "docs/drafts/ketamine-7.json"]
    for name in ("noise", "sweep", "tone"):
        x = synth.SOUNDS[name](RATE, 3.0, channels=2) * 10 ** (-40 / 20)
        levelled, gain = level(x, RATE)
        assert gain > 3, f"{name} is quiet enough to be raised"
        limits = caps(levelled, RATE)
        assert limits.cap >= caps(x, RATE).cap and window_levels(levelled, RATE).max() > 3 * window_levels(x, RATE).max(), "the caps are the levelled sound's"
        for path in profiles:
            for intensity in (0.5, 1.0):
                result = render_sound(levelled, RATE, load_profile(path), intensity)
                out = result.samples
                assert window_levels(out, RATE).max() <= limits.cap * (1 + 1e-12), (name, path.name, intensity)
                assert channel_levels(out, RATE).max() <= limits.channel_cap * (1 + 1e-12), (name, path.name, intensity)
                assert np.abs(out).max() <= limits.ceiling * (1 + 1e-12), (name, path.name, intensity)
                assert result.cap == limits.cap
        # At intensity 0 the levelled sound itself comes back, the very array.
        assert render_sound(levelled, RATE, load_profile(profiles[0]), 0.0).samples is levelled


def test_the_page_and_the_python_share_the_figures():
    text = (ROOT / "web/lib/sound/guard.js").read_text(encoding="utf8")
    for figure in ("LEVEL_TARGET = -23", "LEVEL_PEAK = -1", "LEVEL_MOST = 24", "LEVEL_GATE = -70", "LEVEL_BLOCK = 0.4"):
        assert figure in text, figure
