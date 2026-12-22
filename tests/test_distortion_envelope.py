"""Auditory distortion starts over when a sound changes (AU-11): the envelope of
`sensorium/sound/effects/auditory_distortion.py` that its four parts follow.

The tests check that at `follow` 0 no bit changes; that over steady noise that steps up 12 dB the envelope falls to 0
within 35 ms of the step, in a straight line and never by a step, and is back to 63 percent `build` seconds later; that
over steady noise with no step it reaches 1 and stays; that the parts' strengths are scaled by it as the module's text
says; and that under the loudness guard, with `follow` 1, the guard's three gains stay 1.0 over the test sounds and over
noise that steps every second. **Nobody listens to anything here.** The page's version is held to this one in
`web/tests/sound.test.mjs`.

From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Every fall is by at most
1 in 30 ms a sample (proven by a break: the fall made a step fails it at both rates).
"""

import json

import numpy as np
import pytest

from conftest import ROOT
from sensorium.profile import load_profile, parse_profile
from sensorium.sound import SoundContext, get_sound_effect
from sensorium.sound import synth as sounds
from sensorium.sound.effects import auditory_distortion as module
from sensorium.sound.guard import block_length
from sensorium.sound.render import render_sound

EFFECT = get_sound_effect("auditory-distortion")
DISTORTION = ROOT / "tests/profiles/distortion.json"
RATES = (44100, 48000)


def full(value, size):
    return np.broadcast_to(np.asarray(value, dtype=np.float64), (size,)).copy()


def given(size, **values):
    """Every parameter at its default, or at the number (or array) given."""
    return {p.name: full(values.get(p.name, p.default), size) for p in EFFECT.params}


def make(samples, rate, /, **values):
    return EFFECT(SoundContext(rate, samples.shape[1], np.random.default_rng(0))).apply(samples, given(len(samples), **values))


def stepped_up(rate, seconds=10.0, at=5.0, by=12.0):
    """Steady noise that steps up `by` dB at `at` seconds."""
    x = sounds.noise(rate, seconds, 0.05, channels=2, seed=1)
    x[round(at * rate) :] *= 10.0 ** (by / 20.0)
    return x


# --- follow 0 -----------------------------------------------------------------------------------------------------------


def test_at_follow_0_no_bit_changes_whatever_build_and_jump_are():
    rate = 44100
    x = stepped_up(rate, 3.0, 1.5)
    on = {"mix": 0.6, "waver": 40.0, "echo": 0.5, "room": 0.5}
    plain = make(x, rate, **on)
    assert np.array_equal(plain, make(x, rate, **on, build=0.5, jump=3.0))
    # A follow that is 0 at some samples leaves those strengths exactly as they are.
    values = given(len(x), **on, follow=np.where(np.arange(len(x)) < rate, 0.0, 1.0))
    scaled = module.followed(x, values, rate)
    for name in module.FOLLOWING:
        assert np.array_equal(scaled[name][:rate], values[name][:rate])
    unchanged = given(len(x), **on)
    assert module.followed(x, unchanged, rate) is unchanged


def test_follow_build_and_jump_are_not_strengths_and_switch_nothing_on():
    x = sounds.noise(48000, 0.5, 0.25, 2)
    assert make(x, 48000, follow=1.0, build=0.5, jump=3.0) is x
    params = {p.name: p for p in EFFECT.params}
    assert [(params[n].low, params[n].high, params[n].default, params[n].strength) for n in ("follow", "build", "jump")] == [
        (0.0, 1.0, 0.0, False),
        (0.5, 10.0, 3.0, False),
        (3.0, 20.0, 8.0, False),
    ]


# --- the envelope -------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("build", [3.0, 10.0])
def test_a_step_of_12_db_brings_the_envelope_to_0_within_35_ms_and_back_to_63_percent_build_seconds_later(rate, build):
    # After the step the blocks keep counting as changes until the slow average has risen to within `jump` dB of the new
    # level (measured, 0.15 to 0.21 seconds), and the envelope is held at 0 meanwhile: at `build` 1 it is back to 0.54 to
    # 0.57 after a second, not 0.63. At the default `build` of 3 and above it is within 5 percent.
    x = stepped_up(rate, 5.0 + build + 0.5)
    e = module.envelope(x, given(len(x), follow=1.0, build=build), rate)
    step = 5 * rate
    assert e[step - 1] == pytest.approx(1.0 - np.exp(-5.0 / build), rel=1e-3)  # it had built over the five seconds before
    assert np.any(e[step : step + round(0.035 * rate) + 1] == 0.0), "not at 0 within 35 ms of the step"
    back = e[step + round(build * rate)]
    assert abs(back / (1.0 - np.exp(-1.0)) - 1.0) <= 0.05, back


@pytest.mark.parametrize("rate", RATES)
def test_over_steady_noise_with_no_step_the_envelope_reaches_1_and_stays(rate):
    x = sounds.noise(rate, 12.0, 0.05, channels=2, seed=2)
    e = module.envelope(x, given(len(x), follow=1.0, build=0.5), rate)
    assert not module.changes(x, full(8.0, len(x)), rate).any()
    assert np.all(np.diff(e) >= 0.0), "it fell somewhere"
    assert e[-1] > 1.0 - 1e-9
    assert e[0] > 0.0 and e[round(0.5 * rate)] == pytest.approx(1.0 - np.exp(-1.0), rel=1e-3)


@pytest.mark.parametrize("rate", RATES)
def test_on_a_change_the_envelope_falls_in_a_straight_line_over_30_ms_and_never_by_a_step(rate):
    """Noise that steps up and down every second: every fall is by `1 / (0.03 * rate)` a sample at most, and the first
    fall after the first step takes at least 30 ms from where it was at 1 or near it."""
    x = sounds.noise(rate, 6.0, 0.05, channels=2, seed=3)
    n = np.arange(len(x))
    x = x * np.where((n // rate) % 2 == 0, 1.0, 10.0 ** (12.0 / 20.0))[:, None]
    e = module.envelope(x, given(len(x), follow=1.0, build=0.5), rate)
    drops = -np.diff(e)
    most = 1.0 / (module.FALL * rate)
    assert drops.max() <= most * (1.0 + 1e-9), drops.max()
    assert drops.max() >= most * (1.0 - 1e-9), "it never fell"
    # From the first step (at 1 second, after a second's build to 0.86) it takes 0.86 * 30 ms to reach 0.
    start = rate + block_length(rate)
    first_zero = start + int(np.argmax(e[start:] == 0.0))
    assert e[rate - 1] > 0.85
    assert (first_zero - rate) / rate >= 0.85 * module.FALL


def test_the_parts_strengths_are_scaled_by_1_minus_follow_plus_follow_times_the_envelope():
    rate = 48000
    x = stepped_up(rate, 6.0, 3.0)
    along = np.linspace(0.0, 1.0, len(x))
    values = given(len(x), mix=0.6, waver=40.0, echo=0.5, room=0.3, feedback=0.7, follow=along)
    e = module.envelope(x, values, rate)
    scaled = module.followed(x, values, rate)
    for name in module.FOLLOWING:
        assert np.array_equal(scaled[name], values[name] * (1.0 - along + along * e)), name
    for name in set(values) - set(module.FOLLOWING):
        assert scaled[name] is values[name], name
    # The effect runs its parts on the scaled strengths.
    plain = EFFECT(SoundContext(rate, 2, np.random.default_rng(0)))
    assert np.array_equal(plain.apply(x, values), plain.apply(x, {**scaled, "follow": full(0.0, len(x))}))


def test_a_change_is_a_band_rising_jump_db_over_its_average_or_the_whole_falling_as_far_under_it():
    rate = 48000
    quiet = sounds.noise(rate, 4.0, 0.05, channels=1, seed=4)
    # A high tone over the noise from 2 seconds: the high band rises, the whole level by much less.
    t = np.arange(len(quiet)) / rate
    tone = np.where(t >= 2.0, 0.2 * np.sin(2 * np.pi * 6000.0 * t), 0.0)[:, None]
    found = module.changes(quiet + tone, full(8.0, len(quiet)), rate)
    first = int(np.argmax(found))
    assert found.any() and abs(first * block_length(rate) / rate - 2.0) <= 0.006
    # The sound stops at 2 seconds: the whole level falls under its average.
    stops = quiet * (t < 2.0)[:, None]
    found = module.changes(stops, full(8.0, len(quiet)), rate)
    assert abs(int(np.argmax(found)) * block_length(rate) / rate - 2.0) <= 0.006
    # A rise of 4 dB is no change at `jump` 8; one of 12 dB is a change at 8 and none at 20.
    up = quiet * np.where(t >= 2.0, 10.0 ** (4.0 / 20.0), 1.0)[:, None]
    assert not module.changes(up, full(8.0, len(quiet)), rate).any()
    up = quiet * np.where(t >= 2.0, 10.0 ** (12.0 / 20.0), 1.0)[:, None]
    assert module.changes(up, full(8.0, len(quiet)), rate).any()
    assert not module.changes(up, full(20.0, len(quiet)), rate).any()


# --- loudness -------------------------------------------------------------------------------------------------------------


def following(build, top):
    data = json.loads(DISTORTION.read_text(encoding="utf8"))
    params = data["sound"][0]["params"]
    if top:
        params.update({"mix": [[0, 0], [1, 1]], "waver": [[0, 0], [1, 60]], "echo": [[0, 0], [1, 1]], "room": [[0, 0], [1, 1]], "pace": [[0, 0.1], [1, 0.1]]})
    params.update({"follow": [[0, 0], [1, 1]], "build": [[0, build], [1, build]], "jump": [[0, 8], [1, 8]]})
    return parse_profile(data)


def stepping(rate, seconds=6.0):
    """Noise that steps between two levels 12 dB apart every second."""
    x = sounds.noise(rate, seconds, 0.25, channels=2, seed=7)
    n = np.arange(len(x))
    return x * np.where((n // rate) % 2 == 0, 1.0, 10.0 ** (-12.0 / 20.0))[:, None]


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("settings", ["distortion.json, build 0.5", "every part at its top, build 0.5", "every part at its top, build 3"])
def test_with_follow_1_the_guards_three_gains_stay_1_over_the_test_sounds_and_noise_that_steps_every_second(settings, rate):
    profile = following(0.5 if "0.5" in settings else 3.0, "top" in settings)
    cases = {name: make_sound(rate, seconds=3.0, channels=2) for name, make_sound in sounds.SOUNDS.items()}
    cases["stepping"] = stepping(rate)
    for name, x in cases.items():
        for intensity in (0.5, 1.0):
            result = render_sound(x, rate, profile, intensity)
            said = (settings, name, rate, intensity, result.level_gain, result.peak_gain, result.tone_gain)
            assert (result.level_gain, result.peak_gain, result.tone_gain) == (1.0, 1.0, 1.0), said
            assert result.not_finite == 0, said


# --- the drafts ---------------------------------------------------------------------------------------------------------


def test_the_drafts_change_only_follow_build_and_jump_and_give_the_input_at_intensity_0():
    for new, old in {"psilocybin-21": "psilocybin-20", "dmt-22": "dmt-21"}.items():
        a = json.loads((ROOT / f"docs/drafts/{new}.json").read_text(encoding="utf8"))
        b = json.loads((ROOT / f"docs/drafts/{old}.json").read_text(encoding="utf8"))
        assert a["effects"] == b["effects"], new
        assert len(a["sound"]) == len(b["sound"]), new
        for mine, theirs in zip(a["sound"], b["sound"]):
            if mine["effect"] != "auditory-distortion":
                assert mine == theirs, new
                continue
            extra = {k: v for k, v in mine["params"].items() if k not in theirs["params"]}
            assert {k: v for k, v in mine["params"].items() if k in theirs["params"]} == theirs["params"], new
            assert extra == {"follow": [[0, 0], [0.3, 0], [1, 0.8]], "build": [[0, 3], [1, 3]], "jump": [[0, 8], [1, 8]]}, new
        x = sounds.noise(48000, 1.0, 0.2, channels=2)
        assert render_sound(x, 48000, load_profile(ROOT / f"docs/drafts/{new}.json"), 0.0).samples is x


def test_the_waver_does_not_follow_the_envelope():
    # Its delay is proportional to its depth, so a depth that falls over 30 ms would race the read through the input
    # (about 540 cents up for a few milliseconds at 30 cents, docs/reports/AU-11.md). The lane left it out, 2026-12-03.
    rate = 44100
    x = stepped_up(rate, 3.0, 1.5)
    values = given(len(x), mix=0.6, waver=40.0, echo=0.5, room=0.5, follow=1.0)
    scaled = module.followed(x, values, rate)
    assert "waver" not in module.FOLLOWING
    assert np.array_equal(scaled["waver"], values["waver"])
    assert not np.array_equal(scaled["mix"], values["mix"])
