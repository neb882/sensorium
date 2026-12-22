"""The test sounds, a profile's `sound` list, and the path from a profile to a changed sound (`render_sound`).

No sound is played or written. Eleven sound effects are built (`auditory-suppression`, `auditory-distortion`,
`auditory-hallucination`, `tinnitus`, `knocks`, `heartbeat`, `auditory-misinterpretation`, `auditory-enhancement`, `orbit`,
`pulse` and `static`, tested in `tests/test_auditory_suppression.py`, `tests/test_auditory_distortion.py`,
`tests/test_auditory_hallucination.py`, `tests/test_tinnitus.py`, `tests/test_knocks_and_heartbeat.py`,
`tests/test_auditory_misinterpretation.py`, `tests/test_enhancement_orbit_pulse.py` and `tests/test_static.py`); the effects here are the stand-ins of `tests/soundtools.py`. The guard's own checks are in `tests/test_sound_guard.py`.

From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it
(WB-38): the result made 4 times louder with the caps lifted fails the course's loudness test (1.075 over a ceiling of
1.0). Round 2 of WB-40: over the dip, a profile with `blinks` and a `comedown` has a view (`view_closed`) that is
`closed` read at `course_dark`'s intensity, and not at `course_heard`'s; broken to prove it, the view ignoring
`comedown` fails it.
"""

import copy
import inspect
import json
import math
import zlib

import numpy as np
import pytest

from conftest import ROOT, substance_profiles
from sensorium.effects import Effect, Param, all_effects, effect_index, register, unregister
from sensorium.profile import ProfileError, load_profile, parse_profile
from sensorium.render import _smoothstep, course, course_dark, course_heard
from sensorium.profile import Comedown
from sensorium.sound import SoundEffect, all_sound_effects, register_sound
from sensorium.sound import synth
from sensorium.sound.guard import caps, guard
from sensorium.sound.render import changes_sound, control_times, render_sound, sound_values
from soundtools import (
    Dice,
    Notes,
    STAND_INS,
    check_held,
    check_sound_hashes,
    registered,
    sound_data,
    sound_digest,
    sound_use,
    stand_ins,  # noqa: F401  (a fixture)
)

# The strength parameter of each stand-in, and the curve that switches it on.
STRENGTH = {"test-quieter": "amount", "test-louder": "on", "test-square": "on", "test-broken": "on", "test-left": "on",
            "test-dice": "on", "test-notes": "swing"}
ON = {"swing": [[0, 0], [1, 4]]}


def profile_of(*uses):
    return parse_profile(sound_data(*uses))


def switched_on(name, curve=None):
    param = STRENGTH[name]
    return sound_use(name, **{param: curve or ON.get(param, [[0, 0], [1, 1]])})


# --- the test sounds ---------------------------------------------------------------------------------------------


@pytest.mark.parametrize("rate", [8000, 44100, 48000])
def test_each_test_sound_has_the_length_the_largest_sample_and_the_channels_its_row_says(rate):
    for channels in (1, 2, 3):
        tone = synth.tone(rate, 1.0, channels=channels)
        assert tone.shape == (rate, channels) and tone.dtype == np.float64
        assert np.abs(tone[:, 0]).max() == pytest.approx(0.25, abs=1e-3) and np.abs(tone).max() <= 0.25
        # Channel c is the first channel times 0.5 ** c, so that swapped channels show.
        for c in range(channels):
            assert np.array_equal(tone[:, c], tone[:, 0] * 0.5**c)

        sweep = synth.sweep(rate, channels=channels, high=min(8000.0, rate * 0.45))
        assert sweep.shape == (2 * rate, channels) and np.abs(sweep).max() <= 0.25
        assert np.array_equal(sweep[:, channels - 1], sweep[:, 0] * 0.5 ** (channels - 1))

        clicks = synth.clicks(rate, 1.0, 0.25, 0.5, channels)
        assert clicks.shape == (rate, channels)
        assert np.flatnonzero(clicks[:, 0]).tolist() == [round(j * 0.25 * rate) for j in range(4)]
        assert np.abs(clicks[:, 0]).max() == 0.5 and np.array_equal(clicks[:, -1], clicks[:, 0] * 0.5 ** (channels - 1))

        noise = synth.noise(rate, 1.0, channels=channels)
        assert noise.shape == (rate, channels) and np.abs(noise).max() <= 0.25
        assert np.abs(noise).max() > 0.24 and abs(noise.mean()) < 0.01

        silence = synth.silence(rate, 1.0, channels)
        assert silence.shape == (rate, channels) and not silence.any()
    assert synth.tone(rate, 0.5, amplitude=0.7).shape == (round(0.5 * rate), 1)
    assert synth.tone(rate, 0.0).shape == (0, 1)
    assert set(synth.SOUNDS) == {"tone", "sweep", "clicks", "noise", "silence"}


def test_a_tone_has_its_energy_at_its_frequency_and_a_sweep_climbs():
    rate = 48000
    for hertz in (440.0, 1000.0, 5000.0):
        spectrum = np.abs(np.fft.rfft(synth.tone(rate, 1.0, hertz)[:, 0]))
        assert int(spectrum.argmax()) == round(hertz)
        assert spectrum[round(hertz)] > 100 * np.delete(spectrum, range(round(hertz) - 2, round(hertz) + 3)).max()

    sweep = synth.sweep(rate, 2.0, 100.0, 8000.0)[:, 0]
    crossings = lambda part: int(np.count_nonzero(np.diff(np.signbit(part))))
    assert crossings(sweep[: rate // 5]) < 2 * 300 * 0.2
    assert crossings(sweep[-rate // 5 :]) > 2 * 4000 * 0.2


def test_noise_repeats_for_a_seed_differs_for_another_and_each_channel_is_its_own():
    one = synth.noise(8000, 1.0, channels=2, seed=3)
    assert np.array_equal(one, synth.noise(8000, 1.0, channels=2, seed=3))
    assert not np.array_equal(one, synth.noise(8000, 1.0, channels=2, seed=4))
    assert not np.array_equal(one[:, 0], one[:, 1])
    assert abs(np.corrcoef(one[:, 0], one[:, 1])[0, 1]) < 0.05
    assert np.array_equal(synth.noise(8000, 1.0, channels=1)[:, 0], synth.noise(8000, 1.0, channels=2)[:, 0])


def test_the_test_sounds_are_the_same_on_every_machine():
    made = {}
    for rate in (44100, 48000):
        for name, make in synth.SOUNDS.items():
            made[f"{name}, {rate}, 2 channels"] = sound_digest(make(rate, channels=2), rate)
    assert len(set(made.values())) > 5
    check_sound_hashes("test-sounds", made)


def test_the_hash_of_a_sound_follows_its_rate_its_shape_and_its_samples():
    sound = synth.tone(8000, 0.1)
    assert sound_digest(sound, 8000) != sound_digest(sound, 8001)
    assert sound_digest(sound, 8000) != sound_digest(sound.reshape(-1, 2)[:, :1], 8000)
    assert sound_digest(sound, 8000) != sound_digest(sound * 1.001, 8000)
    # Rounded to 16 bits: a last-bit difference does not move it.
    assert sound_digest(sound, 8000) == sound_digest(sound * (1 + 1e-13), 8000)


# --- the lists of effects ------------------------------------------------------------------------------------------


def test_the_effect_index_lists_exactly_the_six_auditory_entries():
    index = effect_index()
    assert [e["slug"] for e in index["auditory"]] == [
        "auditory-distortion",
        "auditory-hallucination",
        "auditory-enhancement",
        "auditory-misinterpretation",
        "auditory-suppression",
        "tinnitus",
    ]
    assert {e["group"] for e in index["auditory"]} == {"Auditory"}
    assert all(e["name"] for e in index["auditory"])
    visual = {e["slug"] for e in index["visual"]}
    assert not visual & {e["slug"] for e in index["auditory"]}
    assert len(visual) == len(index["visual"])


def test_no_effect_name_is_in_both_lists(stand_ins):
    assert set(all_effects()) & set(all_sound_effects()) == set()
    assert {cls.name for cls in STAND_INS} <= set(all_sound_effects())

    class Twin(SoundEffect):
        name = "tracers"

    with pytest.raises(ValueError, match="picture effect"):
        register_sound(Twin)

    class Pic(Effect):
        name = "test-quieter"
        summary = "x"

    # The other way is not blocked at the picture's list, which this order may not touch, so the test holds it.
    register(Pic)
    try:
        assert set(all_effects()) & set(all_sound_effects()) == {"test-quieter"}
    finally:
        unregister("test-quieter")
    assert set(all_effects()) & set(all_sound_effects()) == set()


# The sound effects built so far, apart from the stand-ins of `tests/soundtools.py`.
BUILT = {"auditory-distortion", "auditory-enhancement", "auditory-hallucination", "auditory-misinterpretation", "auditory-suppression", "heartbeat", "knocks", "orbit", "pulse", "static", "tinnitus"}


def test_the_stand_ins_are_registered_for_one_test_only():
    assert set(all_sound_effects()) == BUILT
    with registered(*STAND_INS):
        assert set(all_sound_effects()) == BUILT | {cls.name for cls in STAND_INS}
    assert set(all_sound_effects()) == BUILT


def test_a_sound_effect_is_registered_once_and_under_a_slug():
    class Bad(SoundEffect):
        name = "Not A Slug"

    with pytest.raises(ValueError, match="not a slug"):
        register_sound(Bad)
    with registered(*STAND_INS):
        twin = type("Twin", (SoundEffect,), {"name": "test-quieter"})
        with pytest.raises(ValueError, match="registered twice"):
            register_sound(twin)


# --- control points and values -----------------------------------------------------------------------------------


@pytest.mark.parametrize("seconds", [0.0, 0.001, 0.01, 1.234, 2.0, 59.999])
def test_control_points_are_a_hundredth_of_a_second_apart(seconds):
    times = control_times(seconds)
    assert len(times) == math.ceil(seconds * 100) + 1
    assert times.tolist() == [k / 100 for k in range(len(times))]
    assert times[-1] >= seconds


def test_a_profile_without_sound_changes_no_sound(example):
    assert example.sound == ()
    assert sound_values(example, 1.0, 100, 8000) == []
    assert changes_sound(example, 1.0, 1.0) is False
    tone = synth.tone(8000, 1.0)
    found = render_sound(tone, 8000, example, 1.0)
    assert found.samples is tone and (found.level_gain, found.peak_gain, found.not_finite) == (1.0, 1.0, 0)
    assert found.tone_gain == 1.0
    assert (found.cap, found.channel_cap, found.ceiling) == tuple(vars(caps(tone, 8000)).values())[:3]


NOTES = dict(
    swing={"curve": [[0, 0], [1, 4]], "waves": [{"period": 2, "depth": [[0, 0], [1, 3]]}]},
    drift=[[0, 3], [1, 7]],
    pace=[[0, 2], [1, 6]],
)


def noted(rate, seconds=2.0, intensity=1.0, rise=1.0):
    with registered(*STAND_INS):
        profile = profile_of(sound_use("test-notes", **NOTES))
        tone = synth.tone(rate, seconds)
        found = render_sound(tone, rate, profile, intensity, rise=rise)
        assert found.samples is not tone
        return profile.sound[0], Notes.seen[0], len(tone)


def test_the_values_reach_an_effect_at_every_sample():
    rate = 48000
    use, seen, size = noted(rate)
    assert set(seen) == {"swing", "drift", "pace"} and all(array.shape == (size,) for array in seen.values())
    assert all(array.dtype == np.float64 for array in seen.values())
    expected = {name: [] for name in seen}
    for k in range(201):
        t = k / 100
        now = 1.0 * _smoothstep(min(t / 1.0, 1.0))
        got = use.values(now, t, 1.0)
        for name in expected:
            expected[name].append(got[name])
    for name, points in expected.items():
        array = seen[name]
        assert array[::480] == pytest.approx(points[:200], abs=1e-12, rel=0), name
        # Halfway between two points it is the mean of the two.
        halves = array[240::480][:200]
        means = [(a + b) / 2 for a, b in zip(points, points[1:])]
        assert halves == pytest.approx(means, abs=1e-12, rel=0), name
    # The swing really swings, so the check above is not over a flat line, and a steady parameter holds one value.
    assert np.ptp(seen["swing"]) > 1.0 and np.ptp(seen["drift"]) > 1.0
    assert np.all(seen["pace"] == 6.0)


def test_two_sample_rates_agree():
    low = noted(44100)[1]
    high = noted(48000)[1]
    for name in ("swing", "drift", "pace"):
        for seconds in (0.25, 0.5, 1.25):
            assert low[name][round(seconds * 44100)] == pytest.approx(high[name][round(seconds * 48000)], abs=1e-12, rel=0)
    assert not np.isclose(low["swing"][round(0.25 * 44100)], low["swing"][round(1.25 * 44100)])


def test_without_a_rise_the_intensity_is_the_clips_own_throughout():
    use, seen, _ = noted(8000, intensity=0.5, rise=0.0)
    for name in ("swing", "drift"):
        t = np.arange(0, 2 * 8000, 80) / 8000
        want = [use.values(0.5, float(x), 0.5)[name] for x in t]
        assert seen[name][::80] == pytest.approx(want, abs=1e-12, rel=0)
    assert np.all(seen["pace"] == use.values(0.5, 0.0, 0.5)["pace"])


# --- intensity 0, known sounds, and the two checks agreeing ---------------------------------------------------


SOUNDS_FOR_INPUT = [(name, make(8000, 1.0, channels=2)) for name, make in synth.SOUNDS.items()]


def test_intensity_0_gives_the_input_back_for_every_stand_in_and_every_test_sound(stand_ins):
    count = 0
    for name in STRENGTH:
        for sound_name, sound in SOUNDS_FOR_INPUT:
            profile = profile_of(switched_on(name))
            found = render_sound(sound, 8000, profile, 0.0)
            assert found.samples is sound, (name, sound_name)
            assert (found.level_gain, found.peak_gain, found.not_finite) == (1.0, 1.0, 0)
            assert changes_sound(profile, 0.0, len(sound) / 8000) is False
            count += 1
    assert count == 7 * 5


def test_a_strength_that_starts_late_leaves_the_sound_alone_below_it(stand_ins):
    late = [[0, 0], [0.4, 0], [1, 1]]
    for name in STRENGTH:
        for sound_name, sound in SOUNDS_FOR_INPUT:
            curve = [[0, 0], [0.4, 0], [1, 4]] if name == "test-notes" else late
            profile = profile_of(switched_on(name, curve))
            assert render_sound(sound, 8000, profile, 0.2).samples is sound, (name, sound_name)
            assert changes_sound(profile, 0.2, 1.0) is False
            assert changes_sound(profile, 0.8, 1.0) is True


def test_a_known_sound_in_gives_a_known_sound_out(stand_ins):
    rate = 48000
    tone = synth.tone(rate, 1.0)
    profile = profile_of(sound_use("test-quieter", amount=[[0, 0], [1, 0.5]]))
    full = render_sound(tone, rate, profile, 1.0)
    half = render_sound(tone, rate, profile, 0.5)
    assert np.array_equal(full.samples, tone * 0.5) and np.array_equal(half.samples, tone * 0.75)
    assert full.samples is not tone and half.samples is not tone
    assert (full.level_gain, full.peak_gain, half.level_gain, half.peak_gain) == (1.0,) * 4


def test_changes_sound_and_render_sound_agree(stand_ins):
    tone = synth.tone(8000, 1.5, channels=2)
    rises = (0.0, 0.5)
    for name in STRENGTH:
        for curve in ([[0, 0], [1, 1]], [[0, 0], [0.4, 0], [1, 1]]) if name != "test-notes" else ([[0, 0], [1, 4]],):
            for intensity in (0.0, 0.2, 0.5, 1.0):
                for rise in rises:
                    profile = profile_of(switched_on(name, curve))
                    says = changes_sound(profile, intensity, len(tone) / 8000, rise)
                    returned = render_sound(tone, 8000, profile, intensity, rise=rise).samples
                    assert says == (returned is not tone), (name, curve, intensity, rise)
    # A character parameter alone changes nothing; a wave on a strength parameter that rises from nothing does.
    notes = profile_of(sound_use("test-notes", drift=[[0, 3], [1, 7]]))
    assert changes_sound(notes, 1.0, 1.5) is False and render_sound(tone, 8000, notes, 1.0).samples is tone
    waved = profile_of(sound_use("test-notes", swing={"curve": [[0, 0]], "waves": [{"period": 2, "depth": [[0, 0], [1, 3]]}]}))
    assert changes_sound(waved, 0.0, 1.5) is False and changes_sound(waved, 1.0, 1.5) is True
    assert render_sound(tone, 8000, waved, 0.0).samples is tone and render_sound(tone, 8000, waved, 1.0).samples is not tone
    # Two entries, one of them on: the sound changes. Both off: it does not.
    two = profile_of(sound_use("test-quieter", amount=[[0, 0], [1, 0]]), switched_on("test-dice"))
    assert changes_sound(two, 1.0, 1.5) is True and changes_sound(two, 0.0, 1.5) is False
    # A rise holds the sound back at the start but the clip as a whole changes.
    assert changes_sound(profile_of(switched_on("test-louder")), 1.0, 1.5, rise=10.0) is True


def test_a_fall_brings_the_sound_down_to_the_input_over_its_last_seconds(stand_ins):
    """WB-38: the sound comes down over the clip's last `fall` seconds as the picture does."""
    rate = 8000
    tone = synth.tone(rate, 2.0)
    profile = profile_of(sound_use("test-quieter", amount=[[0, 0], [1, 0.5]]))
    plain = render_sound(tone, rate, profile, 1.0)
    fallen = render_sound(tone, rate, profile, 1.0, fall=1.0)
    first = slice(0, rate)  # the first second, before the fall
    assert np.array_equal(fallen.samples[first], plain.samples[first])
    # The amount at a point is 0.5 times s((2 - t) / 1); the tone is scaled by 1 less it.
    for t in (1.25, 1.5, 1.75):
        n = int(t * rate)
        amount = 0.5 * ((2 - t) ** 2 * (3 - 2 * (2 - t)))
        assert fallen.samples[n] == pytest.approx(tone[n] * (1 - amount), abs=1e-12)
    assert np.abs(fallen.samples[-1] - tone[-1]).max() < 1e-3, "it ends near the input"
    assert changes_sound(profile, 1.0, 2.0, fall=1.0) is True
    # Intensity 0 under a course is the input itself; without a fall the result is what it was.
    assert render_sound(tone, rate, profile, 0.0, rise=0.5, fall=0.5).samples is tone
    assert np.array_equal(render_sound(tone, rate, profile, 1.0, rise=0.5, fall=0.0).samples, render_sound(tone, rate, profile, 1.0, rise=0.5).samples)
    with pytest.raises(ValueError, match="fall"):
        render_sound(tone, rate, profile, 1.0, fall=-1.0)


def test_the_sound_of_a_come_down_through_black_slides_to_its_from_over_the_dip_and_then_follows_the_picture():
    """WB-40: a 3-second clip, a come-down of 2 seconds, a dip of half of it, back at 0.25. The sound is not dipped: over
    the dip it slides in a straight line from the intensity set to 0.25, and after it is the picture's intensity."""
    dip = Comedown(0.25, 0.5)
    at = {t: course_heard(1.0, t, 0.0, 2.0, 3.0, dip) for t in (1.0, 1.25, 1.5, 2.0, 3.0)}
    assert at == {1.0: 1.0, 1.25: 0.8125, 1.5: 0.625, 2.0: 0.25, 3.0: 0.0}
    for t in (2.0, 2.25, 2.5, 3.0):
        assert course_heard(1.0, t, 0.0, 2.0, 3.0, dip) == course_dark(1.0, t, 0.0, 2.0, 3.0, dip)[0]
    for t in (0.0, 1.25, 1.5, 2.75):
        assert course_heard(1.0, t, 1.0, 2.0, 3.0, None) == course(1.0, t, 1.0, 2.0, 3.0)
        assert course_heard(1.0, t, 1.0, 0.0, 3.0, dip) == course(1.0, t, 1.0, 0.0, 3.0)
        assert course_heard(0.25, t, 1.0, 2.0, 3.0, dip) == course(0.25, t, 1.0, 2.0, 3.0)


def test_a_profiles_comedown_reaches_the_sounds_values(stand_ins):
    rate = 8000
    data = sound_data(sound_use("test-quieter", amount=[[0, 0], [1, 0.5]]))
    plain, through = parse_profile(data), parse_profile({**data, "comedown": {"from": 0.25, "dip": 0.5}})
    samples = 3 * rate
    (values,) = sound_values(through, 1.0, samples, rate, fall=2.0)
    for t in (1.25, 1.5, 2.0, 2.5):
        assert values["amount"][int(t * rate)] == pytest.approx(0.5 * course_heard(1.0, t, 0.0, 2.0, 3.0, through.comedown), abs=1e-12)
    # Without a fall the come-down is not there, and the values are those of the profile without a `comedown`.
    assert all(np.array_equal(a, b) for a, b in zip(sound_values(through, 1.0, samples, rate)[0].values(), sound_values(plain, 1.0, samples, rate)[0].values()))


# WB-40 round 2: a profile with blinks that are shut most of the time (every 2, even, closing in 0.1 s, shut 3 s) and a
# `closed` that is the intensity itself, so that the view at a point is the intensity read there times the closedness.
BLINKS_DOWN = {
    "format": 1,
    "name": "blinks-down",
    "class": "test",
    "about": "For a test.",
    "effects": [
        {
            "effect": "blinks",
            "standing": "guessed",
            "source": "For a test.",
            "params": {"closed": [[0, 0], [1, 1]], "every": [[0, 2]], "uneven": [[0, 0]], "close": [[0, 0.1]], "shut": [[0, 3]]},
        }
    ],
    "comedown": {"from": 0.25, "dip": 0.5},
}


def test_the_blinks_view_follows_the_pictures_course_through_black_and_not_the_sounds():
    """WB-40 round 2: over the dip of a come-down through black, `view_closed` is `closed` read at `course_dark`'s
    intensity (the picture's), and not at `course_heard`'s (the sound's). A 12-second clip with a come-down of 8 seconds:
    the dip runs from 4 to 8 seconds."""
    from sensorium.effects.blinks import view_closed

    through = parse_profile(BLINKS_DOWN)
    plain = parse_profile({k: v for k, v in BLINKS_DOWN.items() if k != "comedown"})
    points = np.arange(400, 801) / 100.0  # control points over the dip
    seconds = np.arange(1200) / 100.0
    view = view_closed(through, 1.0, seconds, fall=8.0, length=12.0)
    shut = view_closed(plain, 1.0, seconds)  # `closed` at 1 throughout: the closedness alone, from the same schedule
    picked = [t for t in points if shut[int(round(t * 100))] > 0.5]
    assert len(picked) > 100, "the view is shut over most of the dip"
    for t in picked:
        n = int(round(t * 100))
        dark = course_dark(1.0, t, 0.0, 8.0, 12.0, through.comedown)[0]
        heard = course_heard(1.0, t, 0.0, 8.0, 12.0, through.comedown)
        assert view[n] == pytest.approx(dark * shut[n], abs=1e-12), t
        if abs(dark - heard) > 0.05:
            assert abs(view[n] - heard * shut[n]) > 0.025, t


def test_a_loud_sound_under_a_course_stays_under_the_caps(stand_ins):
    from sensorium.sound.guard import caps

    rate = 8000
    noise = np.random.default_rng(3).normal(0, 0.3, (rate * 3, 2))
    profile = profile_of(switched_on("test-louder"))
    result = render_sound(noise, rate, profile, 1.0, rise=1.0, fall=1.0)
    assert result.samples is not noise
    assert np.abs(result.samples).max() <= caps(noise, rate).ceiling * (1 + 1e-12)


def test_each_channel_of_a_render_is_the_render_of_that_channel_alone(stand_ins):
    profile = profile_of(sound_use("test-quieter", amount=[[0, 0], [1, 0.6]]))
    both = synth.noise(8000, 1.0, channels=2)
    for c in range(2):
        alone = both[:, c : c + 1].copy()
        assert np.array_equal(render_sound(both, 8000, profile, 1.0).samples[:, c : c + 1], render_sound(alone, 8000, profile, 1.0).samples)


# --- streams and seeds ------------------------------------------------------------------------------------------


def test_a_seeded_effect_repeats_and_another_seed_gives_other_samples(stand_ins):
    profile = profile_of(switched_on("test-dice"))
    quiet = synth.silence(8000, 1.0, 2)
    one = render_sound(quiet, 8000, profile, 1.0, seed=1).samples
    assert np.array_equal(one, render_sound(quiet, 8000, profile, 1.0, seed=1).samples)
    assert not np.array_equal(one, render_sound(quiet, 8000, profile, 1.0, seed=2).samples)
    assert one.any()
    # Its stream is set by the seed, its place, its name and the 1 that marks the sound's streams.
    stream = np.random.SeedSequence([1, 0, zlib.crc32(b"test-dice"), 1])
    assert np.array_equal(one, np.random.default_rng(stream).uniform(-0.01, 0.01, quiet.shape))
    picture_stream = np.random.SeedSequence([1, 0, zlib.crc32(b"test-dice")])
    assert not np.array_equal(one, np.random.default_rng(picture_stream).uniform(-0.01, 0.01, quiet.shape))


def test_a_second_entry_after_an_effect_does_not_change_what_it_adds(stand_ins):
    quiet = synth.silence(8000, 1.0, 2)
    alone = render_sound(quiet, 8000, profile_of(switched_on("test-dice")), 1.0, seed=7).samples
    after = render_sound(
        quiet, 8000, profile_of(switched_on("test-dice"), sound_use("test-quieter", amount=[[0, 0], [1, 0.5]])), 1.0, seed=7
    ).samples
    assert np.array_equal(after, alone * 0.5)
    # The place in the list is part of the stream: the same effect second draws other numbers.
    second = render_sound(
        quiet, 8000, profile_of(sound_use("test-quieter", amount=[[0, 0], [1, 0]]), switched_on("test-dice")), 1.0, seed=7
    ).samples
    assert not np.array_equal(second, alone)
    assert np.array_equal(second, np.random.default_rng(np.random.SeedSequence([7, 1, zlib.crc32(b"test-dice"), 1])).uniform(-0.01, 0.01, quiet.shape))


# --- the guard is always run ---------------------------------------------------------------------------------------


@pytest.mark.parametrize("rate", [8000, 48000])
@pytest.mark.parametrize("kind", ["tone", "noise"])
@pytest.mark.parametrize("name", ["test-louder", "test-square", "test-left", "test-broken"])
def test_the_guard_is_always_run_on_changed_sound(name, kind, rate, stand_ins):
    reference = synth.SOUNDS[kind](rate, 2.0, channels=2)
    found = render_sound(reference, rate, profile_of(switched_on(name)), 1.0)
    limits = check_held(found.samples, reference, rate)
    assert (found.cap, found.channel_cap, found.ceiling) == (limits.cap, limits.channel_cap, limits.ceiling)
    assert found.level_gain < 1.0 or found.not_finite > 0
    assert found.samples is not reference and found.samples.shape == reference.shape
    if name == "test-broken":
        assert found.not_finite == reference.size


def test_the_guard_holds_a_profile_that_turns_sound_up_at_every_intensity(stand_ins):
    reference = synth.tone(8000, 2.0, channels=2)
    profile = profile_of(switched_on("test-louder"))
    for intensity in (0.01, 0.1, 0.5, 1.0):
        for rise in (0.0, 1.0):
            check_held(render_sound(reference, 8000, profile, intensity, rise=rise).samples, reference, 8000)


def test_nothing_in_a_profile_switches_the_guard_off(stand_ins):
    data = sound_data(switched_on("test-louder"))
    for change, where in (
        (lambda d: d.update(guard=False), "unknown key 'guard'"),
        (lambda d: d["sound"][0].update(guard=False), "sound[0]: unknown key 'guard'"),
        (lambda d: d["sound"][0].update(guard=0), "sound[0]: unknown key 'guard'"),
        (lambda d: d["sound"][0]["params"].update(guard=[[0, 0], [1, 1]]), "no parameter named 'guard'"),
    ):
        broken = copy.deepcopy(data)
        change(broken)
        with pytest.raises(ProfileError, match=where.replace("[", r"\[").replace("]", r"\]")):
            parse_profile(broken)
    names = list(inspect.signature(render_sound).parameters)
    assert names == ["samples", "rate", "profile", "intensity", "seed", "rise", "fall"]


# --- refusals ------------------------------------------------------------------------------------------------------


def test_render_sound_refuses_what_render_refuses_and_what_is_not_a_sound(stand_ins):
    profile = profile_of(switched_on("test-quieter"))
    tone = synth.tone(8000, 0.5)
    for intensity in (-0.1, 1.5, float("nan")):
        with pytest.raises(ValueError, match="intensity runs from 0 to 1"):
            render_sound(tone, 8000, profile, intensity)
    for rise in (-1.0, float("nan"), float("inf")):
        with pytest.raises(ValueError, match="rise is a number of seconds from 0 up"):
            render_sound(tone, 8000, profile, 1.0, rise=rise)
    for bad in (tone.astype(np.float32), (tone * 100).astype(np.int16), tone[:, 0], np.zeros((10, 0)), tone[None]):
        with pytest.raises(ValueError, match="float64, samples by channels"):
            render_sound(bad, 8000, profile, 1.0)
    for rate in (0, -8000, 8000.5, True):
        with pytest.raises(ValueError, match="sample rate"):
            render_sound(tone, rate, profile, 1.0)


def test_an_effect_that_returns_another_shape_is_refused_by_name():
    class Wrong(SoundEffect):
        name = "test-wrong"
        index_entry = False
        built_to = "A stand-in for the tests: it returns a sound with a sample too many."
        summary = "Adds a sample."
        params = Notes.params[:1]

        def apply(self, samples, values):
            return np.concatenate([samples, samples[:1]])

    with registered(Wrong):
        profile = profile_of(sound_use("test-wrong", swing=[[0, 0], [1, 1]]))
        with pytest.raises(ValueError, match="test-wrong changed the sound's shape"):
            render_sound(synth.tone(8000, 0.5), 8000, profile, 1.0)
        assert render_sound(synth.tone(8000, 0.5), 8000, profile, 0.0).samples is not None


def test_two_renders_are_equal_and_no_input_is_written_into(stand_ins):
    rate = 8000
    for name in STRENGTH:
        reference = synth.noise(rate, 1.0, channels=2)
        before = reference.copy()
        profile = profile_of(switched_on(name))
        one = render_sound(reference, rate, profile, 0.7, seed=5)
        two = render_sound(reference, rate, profile, 0.7, seed=5)
        assert np.array_equal(one.samples, two.samples, equal_nan=True), name
        assert np.array_equal(reference, before), name
        assert one.samples is not reference
        # The values handed to an effect are its own: writing into them cannot reach the next render.
    values = sound_values(profile_of(switched_on("test-notes")), 0.7, 100, rate)
    assert len(values) == 1 and all(a.shape == (100,) and a.dtype == np.float64 for a in values[0].values())


def test_a_sound_of_no_samples_is_rendered_without_error(stand_ins):
    empty = np.zeros((0, 2))
    profile = profile_of(switched_on("test-louder"))
    found = render_sound(empty, 8000, profile, 1.0)
    assert found.samples.shape == (0, 2) and changes_sound(profile, 1.0, 0.0) is True
    assert sound_values(profile, 1.0, 0, 8000)[0]["on"].shape == (0,)


# --- the loader ----------------------------------------------------------------------------------------------------

LABELS = {
    "effects": dict(effect="brightness-alteration", param="stops", steady="period", noun="picture"),
    "sound": dict(effect="test-quieter", param="amount", steady="pace", noun="sound"),
}


def entry_of(label):
    """A good entry of each list: for effects a picture effect, for sound a stand-in, each with a strength parameter."""
    kind = LABELS[label]
    return {"effect": kind["effect"], "standing": "guessed", "source": "For a test.", "params": {kind["param"]: [[0, 0], [1, 0.5]]}}


def data_of(label, change):
    data = {"format": 1, "name": "made-up", "class": "test", "about": "For a test.", "effects": []}
    entry = entry_of(label)
    change(entry, LABELS[label])
    data[label] = [entry]
    return data


FAULTS = [
    (lambda e, k: e.update(note="x"), "{L}[0]: unknown key 'note'"),
    (lambda e, k: e.update(standing="measured"), "{w}: standing must be one of described, matched, rated, guessed"),
    (lambda e, k: e.update(source=" "), "{w}: source must say where the figures come from"),
    (lambda e, k: e.pop("params"), "{w}: params must be an object"),
    (lambda e, k: e["params"].update(sparkle=[[0, 0]]), "{w}: no parameter named 'sparkle'"),
    (lambda e, k: e["params"].update({k["param"]: 0.5}), "{w}.{p}: a curve is a list of [intensity, value] points"),
    (lambda e, k: e["params"].update({k["param"]: [[0, 0], [1]]}), "{w}.{p}: [1] is not an [intensity, value] pair of numbers"),
    (lambda e, k: e["params"].update({k["param"]: [[0, 0], [1.5, 1]]}), "{w}.{p}: intensities run from 0 to 1"),
    (lambda e, k: e["params"].update({k["param"]: [[0, 0], [0.5, 1], [0.5, 1]]}), "{w}.{p}: intensities must rise from point to point"),
    (lambda e, k: e["params"].update({k["param"]: [[0, 0], [1, 99]]}), "{w}.{p}: 99.0 is outside {lo} to {hi}"),
    (
        lambda e, k: e["params"].update({k["param"]: [[0, 0.1], [1, 0.5]]}),
        "{w}.{p}: a strength parameter starts at its default (0.0), so that intensity 0 leaves the {noun} unchanged",
    ),
    (
        lambda e, k: e["params"].update({k["param"]: {"curve": [[0, 0]], "waves": [{"period": 4, "depth": [[0, 0.1], [1, 0.2]]}]}}),
        "{w}.{p}.waves[0].depth: a strength parameter's depth starts at 0, so that intensity 0 leaves the {noun} unchanged",
    ),
    (
        lambda e, k: e["params"].update({k["param"]: {"curve": [[0, 0]], "waves": [{"period": 1, "depth": [[0, 0], [1, 0.2]]}]}}),
        "{w}.{p}.waves[0].period: 1 is outside 2.0 to 600.0 seconds",
    ),
    (lambda e, k: e["params"].update({k["param"]: {"curve": [[0, 0]], "waves": [{"period": 4}]}}), "{w}.{p}.waves[0]: missing key 'depth'"),
    (lambda e, k: e["params"].update({k["param"]: {"curve": [[0, 0]], "speed": 1}}), "{w}.{p}: unknown key 'speed'"),
    (lambda e, k: e["params"].update({k["param"]: {"waves": []}}), "{w}.{p}: missing key 'curve'"),
]


@pytest.mark.parametrize("label", ["effects", "sound"])
@pytest.mark.parametrize("index", range(len(FAULTS)))
def test_each_fault_in_either_list_has_the_same_message_with_its_own_place(label, index, stand_ins):
    change, says = FAULTS[index]
    kind = LABELS[label]
    param = next(p for p in (all_effects() if label == "effects" else all_sound_effects())[kind["effect"]].params if p.name == kind["param"])
    says = says.format(L=label, w=f"{label}[0] ({kind['effect']})", p=kind["param"], noun=kind["noun"], lo=param.low, hi=param.high)
    with pytest.raises(ProfileError) as error:
        parse_profile(data_of(label, change))
    assert says in str(error.value), (str(error.value), says)
    if label == "sound":
        assert "effects[" not in str(error.value)


def test_a_wave_on_a_steady_parameter_is_refused_in_either_list(stand_ins):
    for label in ("effects", "sound"):
        kind = {"effects": ("brightness-alteration", "period", 2.0, 30.0), "sound": ("test-notes", "pace", 1.0, 10.0)}[label]
        entry = {"effect": kind[0], "standing": "guessed", "source": "x", "params": {
            kind[1]: {"curve": [[0, kind[3]]], "waves": [{"period": 4, "depth": [[0, 0], [1, 1]]}]}}}
        data = {"format": 1, "name": "made-up", "class": "test", "about": "x", "effects": [], label: [entry]}
        with pytest.raises(ProfileError) as error:
            parse_profile(data)
        assert f"{label}[0] ({kind[0]}).{kind[1]}.waves: {kind[1]} is steady (the effect multiplies it by time), so it takes no wave" in str(error.value)


def test_the_loader_refuses_the_faults_of_the_sound_list_itself_with_these_words(stand_ins):
    def fails(change, says):
        data = sound_data(switched_on("test-quieter"))
        change(data)
        with pytest.raises(ProfileError) as error:
            parse_profile(data)
        assert says in str(error.value), str(error.value)

    fails(lambda d: d.update(sound={"effect": "test-quieter"}), "sound must be a list")
    fails(lambda d: d.update(sound="test-quieter"), "sound must be a list")
    fails(lambda d: d.update(sound=None), "sound must be a list")
    fails(lambda d: d["sound"].append("test-quieter"), "sound[1]: must be an object")
    fails(lambda d: d["sound"][0].update(effect="tracers"), "sound[0]: no sound effect named 'tracers'")
    fails(lambda d: d["sound"][0].update(effect="no-such-thing"), "sound[0]: no sound effect named 'no-such-thing'")
    fails(lambda d: d["sound"][0].update(effect=["test-quieter"]), "sound[0]: no sound effect named ['test-quieter']")
    fails(lambda d: d["sound"][0].pop("effect"), "sound[0]: no sound effect named None")
    fails(lambda d: d.update(effects=[sound_use("test-quieter")]), "effects[0]: no effect named 'test-quieter'")
    fails(lambda d: d.update(effects=[sound_use("auditory-suppression")]), "effects[0]: no effect named 'auditory-suppression'")


def test_a_strength_curve_and_a_strength_wave_that_do_not_start_quiet_say_the_sound_is_changed(stand_ins):
    def says(label, entry):
        data = {"format": 1, "name": "made-up", "class": "test", "about": "x", "effects": [], label: [entry]}
        with pytest.raises(ProfileError) as error:
            parse_profile(data)
        return str(error.value)

    late = sound_use("test-quieter", amount=[[0, 0.2], [1, 0.5]])
    deep = sound_use("test-quieter", amount={"curve": [[0, 0]], "waves": [{"period": 4, "depth": [[0, 0.3], [1, 0.5]]}]})
    assert says("sound", late).endswith("a strength parameter starts at its default (0.0), so that intensity 0 leaves the sound unchanged")
    assert says("sound", deep).endswith("a strength parameter's depth starts at 0, so that intensity 0 leaves the sound unchanged")
    picture_late = {"effect": "colour-enhancement", "standing": "guessed", "source": "x", "params": {"vividness": [[0, 0.2], [1, 1]]}}
    picture_deep = {"effect": "colour-enhancement", "standing": "guessed", "source": "x",
                    "params": {"vividness": {"curve": [[0, 0]], "waves": [{"period": 4, "depth": [[0, 0.3], [1, 0.5]]}]}}}
    assert says("effects", picture_late).endswith("so that intensity 0 leaves the picture unchanged")
    assert says("effects", picture_deep).endswith("so that intensity 0 leaves the picture unchanged")


def test_a_profile_with_sound_and_waves_loads(stand_ins):
    profile = profile_of(
        sound_use("test-quieter", amount={"curve": [[0, 0], [1, 0.4]], "waves": [{"period": 3, "depth": [[0, 0], [1, 0.2]], "phase": 0.5}]})
    )
    (use,) = profile.sound
    assert use.effect.name == "test-quieter" and use.waves["amount"][0].period == 3.0
    assert profile.effects == () and use.values(1.0, 0.0)["amount"] == pytest.approx(0.4 + 0.2 * math.sin(math.pi))
    both = parse_profile(sound_data(switched_on("test-quieter"), effects=[{"effect": "colour-enhancement", "standing": "guessed", "source": "x", "params": {}}]))
    assert len(both.effects) == 1 and len(both.sound) == 1


def test_a_profile_without_sound_loads_with_none_and_no_missing_key_message():
    data = {"format": 1, "name": "made-up", "class": "test", "about": "x", "effects": []}
    profile = parse_profile(data)
    assert profile.sound == ()
    with pytest.raises(ProfileError) as error:
        parse_profile({k: v for k, v in data.items() if k != "about"})
    assert "missing key 'about'" in str(error.value) and "sound" not in str(error.value)
    assert parse_profile({**data, "sound": []}).sound == ()


def test_every_profile_in_the_repository_still_loads_and_only_muffled_comb_distortion_tinnitus_and_the_drafts_change_sound():
    # The page's profiles in web/profiles/ are the working drafts since HK-02: they may carry a `sound` list of their own.
    tests = sorted((ROOT / "tests/profiles").glob("*.json"))
    drafts = sorted((ROOT / "docs/drafts").glob("*.json")) + substance_profiles()
    paths = substance_profiles() + tests + drafts
    assert len(paths) > 10 and drafts
    for path in paths:
        sound = load_profile(path).sound
        if path in tests and path.name == "muffled.json":
            assert [use.effect.name for use in sound] == ["auditory-suppression"], path
        elif path in tests and path.name in ("comb.json", "distortion.json", "kept.json"):
            assert [use.effect.name for use in sound] == ["auditory-distortion"], path
        elif path in tests and path.name == "tinnitus.json":
            assert [use.effect.name for use in sound] == ["tinnitus"], path
        elif path in tests and path.name in ("knocks.json", "heartbeat.json"):
            assert [use.effect.name for use in sound] == [path.stem], path
        elif path in tests and path.name == "misinterpretation.json":
            assert [use.effect.name for use in sound] == ["auditory-misinterpretation"], path
        elif path in tests and path.name in ("static-bursts.json", "static-rush.json"):
            assert [use.effect.name for use in sound] == ["static"], path
        elif path in tests and path.name in ("enhancement.json", "orbit.json", "pulse.json"):
            assert [use.effect.name for use in sound] == [{"enhancement": "auditory-enhancement"}.get(path.stem, path.stem)], path
        elif path not in drafts:
            assert sound == (), path


def test_the_first_version_of_ketamine_has_no_sound_key_and_the_page_profiles_may_have_one():
    # tests/profiles/ketamine.json is the first version and does not change (HK-02, moved by HK-07); the page's drafts are tuned in place, so
    # nothing holds their `sound` list equal to a numbered draft.
    paths = substance_profiles()
    assert "sound" not in json.loads((ROOT / "tests/profiles/ketamine.json").read_text(encoding="utf8"))
    for path in paths:
        data = json.loads(path.read_text(encoding="utf8"))
        assert isinstance(data.get("sound", []), list), path


def test_the_problems_of_both_lists_come_in_one_message_effects_first(stand_ins):
    data = sound_data(
        sound_use("test-quieter", amount=[[0, 0.5], [1, 1]]),
        effects=[{"effect": "sparkles", "standing": "guessed", "source": "x", "params": {}}],
    )
    data["sound"].append({"effect": "tracers"})
    with pytest.raises(ProfileError) as error:
        parse_profile(data)
    text = str(error.value)
    parts = ["effects[0]: no effect named 'sparkles'", "sound[0] (test-quieter).amount: a strength parameter starts", "sound[1]: no sound effect named 'tracers'"]
    assert all(part in text for part in parts)
    assert [text.index(part) for part in parts] == sorted(text.index(part) for part in parts)


# --- round 2: an effect that writes into its input, and the check on an effect's result ---------------------------

ON1 = (Param("on", 0.0, 1.0, 0.0, "Switches it on.", strength=True),)


def stand_in(name, apply):
    """A sound effect made on the spot, with one strength parameter."""
    return type(
        "StandIn",
        (SoundEffect,),
        {"name": name, "index_entry": False, "built_to": "A stand-in for the tests.", "summary": "For a test.", "params": ON1, "apply": apply},
    )


def in_place(self, samples, values):
    samples *= 100.0
    return samples


def through_a_view(self, samples, values):
    part = samples[:, :]
    part[:] = part * 100.0
    return samples


def with_name(effect, rate=8000, seconds=2.0, channels=2, intensity=1.0, reference=None):
    """Renders `reference` (by default a tone) through a profile of this one effect switched on."""
    reference = synth.tone(rate, seconds, channels=channels) if reference is None else reference
    with registered(effect):
        profile = profile_of(sound_use(effect.name, on=[[0, 0], [1, 1]]))
        return reference, render_sound(reference, rate, profile, intensity)


@pytest.mark.parametrize("how", [in_place, through_a_view])
def test_an_effect_that_writes_into_its_input_is_refused_by_name_and_the_callers_array_is_unchanged(how):
    effect = stand_in("test-writer", how)
    reference = synth.tone(8000, 2.0, channels=2)
    before = reference.copy()
    with pytest.raises(ValueError, match="test-writer tried to write into"):
        with_name(effect, reference=reference)
    assert np.array_equal(reference, before) and reference.flags.writeable


def test_an_effect_that_writes_into_its_values_is_refused_by_name():
    def into_values(self, samples, values):
        values["on"][:] = 5.0
        return samples

    with pytest.raises(ValueError, match="test-values tried to write into"):
        with_name(stand_in("test-values", into_values))


def test_the_first_effect_is_handed_a_view_that_cannot_be_written_and_the_callers_flag_is_kept():
    seen = []

    def peek(self, samples, values):
        seen.append((samples.flags.writeable, np.shares_memory(samples, reference), samples is reference))
        return samples

    reference = synth.tone(8000, 1.0)
    with registered(stand_in("test-peek", peek), Dice):
        profile = profile_of(sound_use("test-peek", on=[[0, 0], [1, 1]]), switched_on("test-dice"))
        render_sound(reference, 8000, profile, 1.0)
    assert seen == [(False, True, False)] and reference.flags.writeable


def test_an_effect_that_is_off_may_return_its_read_only_input_and_the_next_effect_and_the_guard_cope(stand_ins):
    reference = synth.silence(8000, 1.0, 2)
    # Off first, so that the second effect is handed what the first returned: a view that cannot be written into.
    profile = profile_of(sound_use("test-quieter", amount=[[0, 0], [1, 0]]), switched_on("test-dice"))
    found = render_sound(reference, 8000, profile, 1.0, seed=2)
    assert found.samples.any() and found.samples.flags.writeable and found.samples is not reference
    # Off last, so that the guard is handed a read-only view.
    profile = profile_of(switched_on("test-dice"), sound_use("test-quieter", amount=[[0, 0], [1, 0]]))
    found = render_sound(reference, 8000, profile, 1.0, seed=2)
    assert found.samples.any() and found.samples.flags.writeable and not np.shares_memory(found.samples, reference)
    # Every effect off: the sound is not changed, and comes back as the very array.
    only_off = profile_of(sound_use("test-quieter", amount=[[0, 0], [1, 0]]), sound_use("test-notes", drift=[[0, 3], [1, 7]]))
    assert render_sound(reference, 8000, only_off, 1.0).samples is reference


def test_the_output_is_held_to_the_true_inputs_caps_even_if_an_effect_could_write_into_it(monkeypatch):
    # The half of the mend that takes the caps before the first effect: the read-only view is taken out here, so
    # that the effect really writes into the caller's array, and the guard must still hold the result to the
    # caps of the sound as it was.
    import sensorium.sound.render as module

    monkeypatch.setattr(module, "_hand_over", lambda array: array)
    clean = synth.tone(8000, 2.0, channels=2)
    reference = clean.copy()
    _, found = with_name(stand_in("test-writer", in_place), reference=reference)
    assert not np.array_equal(reference, clean)  # the effect did write into the caller's array
    limits = check_held(found.samples, clean, 8000)
    assert (found.cap, found.channel_cap, found.ceiling) == (limits.cap, limits.channel_cap, limits.ceiling)
    assert found.level_gain < 1.0
    # Through a view, the same.
    reference = clean.copy()
    _, found = with_name(stand_in("test-viewer", through_a_view), reference=reference)
    assert not np.array_equal(reference, clean)
    check_held(found.samples, clean, 8000)


def test_the_guard_takes_caps_already_worked_out_and_exactly_one_of_the_two():
    clean = synth.tone(8000, 2.0, channels=2)
    mutated = clean * 100.0
    limits = caps(clean, 8000)
    held = guard(mutated, 8000, limits=limits)
    check_held(held.samples, clean, 8000)
    assert (held.cap, held.channel_cap, held.ceiling) == (limits.cap, limits.channel_cap, limits.ceiling)
    assert np.array_equal(held.samples, guard(mutated, 8000, clean).samples)
    # Caps worked out from the mutated sound would let it through.
    assert guard(mutated, 8000, mutated).level_gain == 1.0
    for kwargs in ({}, {"reference": clean, "limits": limits}):
        with pytest.raises(ValueError, match="exactly one of reference and limits"):
            guard(clean, 8000, **kwargs)
    with pytest.raises(ValueError, match="limits is the Caps"):
        guard(clean, 8000, limits=(0.1, 0.1, 0.1))


@pytest.mark.parametrize(
    "result, says",
    [
        (lambda s: np.concatenate([s, s[:1]]), "changed the sound's shape"),
        (lambda s: s[:, :1], "changed the sound's shape"),
        (lambda s: np.concatenate([s, s], axis=1), "changed the sound's shape"),
        (lambda s: s[:, 0], "changed the sound's shape"),
        (lambda s: s.reshape(-1), "changed the sound's shape"),
        (lambda s: s.T, "changed the sound's shape"),
        (lambda s: s.tolist(), "did not return a NumPy array, but list"),
        (lambda s: None, "did not return a NumPy array, but NoneType"),
        (lambda s: s.astype(np.complex128), "returned complex128, not float64"),
        (lambda s: s.astype(np.float32), "returned float32, not float64"),
        (lambda s: (s * 1000).astype(np.int16), "returned int16, not float64"),
    ],
)
def test_an_effect_whose_result_is_not_a_float64_array_of_the_same_shape_is_refused_by_name(result, says):
    def returns(self, samples, values):
        return result(samples)

    with pytest.raises(ValueError, match=f"test-result {says}"):
        with_name(stand_in("test-result", returns), seconds=0.5)


def test_when_effects_is_not_a_list_the_problems_of_both_lists_are_still_listed(stand_ins):
    data = sound_data(sound_use("test-quieter", amount=[[0, 0.5], [1, 1]]))
    data["effects"] = {}
    data["format"] = 3
    with pytest.raises(ProfileError) as error:
        parse_profile(data)
    text = str(error.value)
    parts = ["format is 3", "effects must be a list", "sound[0] (test-quieter).amount: a strength parameter starts"]
    assert all(part in text for part in parts) and [text.index(p) for p in parts] == sorted(text.index(p) for p in parts)
    # A profile with no sound key gets the message it always got.
    plain = {"format": 3, "name": "made-up", "class": "test", "about": "x", "effects": {}}
    with pytest.raises(ProfileError) as error:
        parse_profile(plain)
    assert str(error.value) == "format is 3; this renderer reads format 1; effects must be a list"
