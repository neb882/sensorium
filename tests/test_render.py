"""The render loop."""

import numpy as np
import pytest

from conftest import ROOT, profile_data, substance_profiles, use
from sensorium import synth
from sensorium.flash import swings
from sensorium.profile import load_profile, parse_profile
from sensorium.render import render


ALL_PROFILES = substance_profiles() + sorted((ROOT / "tests/profiles").glob("*.json"))


@pytest.mark.parametrize("path", ALL_PROFILES, ids=lambda p: p.stem)
def test_intensity_0_gives_the_input_back_for_every_profile_in_the_repository(path):
    profile = load_profile(path)
    if profile.prototypes:
        # The page draws a prototype and the renderer cannot (HK-02): the page's tests hold intensity 0 for it.
        pytest.skip(f"{path.stem} uses the page-only prototype {', '.join(profile.prototypes)}")
    for picture in (synth.chart(), synth.scene()):
        (out,) = render([picture], profile, 0)
        assert np.array_equal(out, picture), path
    clip = synth.disc(5)
    assert all(np.array_equal(a, b) for a, b in zip(render(clip, profile, 0, fps=24), clip)), path


def test_a_render_changes_the_picture_and_two_renders_agree(example):
    picture = synth.scene()
    (first,) = render([picture], example, 0.7, seed=3)
    (second,) = render([picture], example, 0.7, seed=3)
    assert first.dtype == np.uint8 and first.shape == picture.shape
    assert np.array_equal(first, second)
    assert not np.array_equal(first, picture)


def test_more_intensity_changes_more(example):
    picture = synth.scene().astype(int)
    change = [np.abs(next(render([synth.scene()], example, i)).astype(int) - picture).sum() for i in (0.25, 0.5, 1)]
    assert 0 < change[0] < change[1] < change[2]


def test_an_effect_keeps_what_it_remembers_for_one_render_only(stand_ins):
    profile = parse_profile(profile_data(use("test-echo", mix=[[0, 0], [1, 0.5]])))
    clip = synth.disc(4)
    first = list(render(clip, profile, 1, fps=24))
    assert np.array_equal(first[0], clip[0]), "the first frame has no frame before it"
    expected = np.rint((clip[1].astype(float) + clip[0]) / 2)
    assert np.abs(first[1].astype(float) - expected).max() <= 1
    again = list(render(clip, profile, 1, fps=24))
    assert np.array_equal(again[0], clip[0]), "a second render began with the first one's last frame"


def test_a_profile_whose_effects_can_flash_renders_without_an_opt_in_and_the_flag_is_ignored(stand_ins):
    profile = parse_profile(profile_data(use("test-flash", depth=[[0, 0], [1, 1]])))
    assert len(list(render(synth.disc(2), profile, 0.5, fps=24))) == 2
    assert len(list(render(synth.disc(2), profile, 0.5, fps=24, allow_flicker=True))) == 2


def test_each_effect_is_told_the_time_in_seconds_and_draws_from_its_own_seeded_stream(stand_ins):
    from conftest import Flash

    profile = parse_profile(profile_data(use("test-flash"), use("test-flash")))

    def draws(seed, fps):
        Flash.seen = []
        list(render(synth.disc(3), profile, 1, seed=seed, fps=fps))
        return Flash.seen

    seen = draws(1, 12)
    assert [info.seconds for info, _, _ in seen[::2]] == [0, 1 / 12, 2 / 12]
    assert all(fps == 12 for _, fps, _ in seen)
    numbers = [n for _, _, n in seen]
    assert numbers[0::2] != numbers[1::2], "the two uses of the effect drew the same numbers"
    assert numbers == [n for _, _, n in draws(1, 12)], "the same seed drew different numbers"
    assert numbers != [n for _, _, n in draws(2, 12)], "another seed drew the same numbers"
    assert all(info.seconds == 0 for info, _, _ in draws(1, None)), "a still is at 0 seconds"


@pytest.mark.parametrize(
    "frames, says",
    [
        ([np.zeros((4, 4, 3), np.float64)], "expected uint8"),
        ([np.zeros((4, 4), np.uint8)], "expected uint8"),
        ([np.zeros((4, 4, 4), np.uint8)], "expected uint8"),
        ([np.zeros((4, 4, 3), np.uint8), np.zeros((4, 5, 3), np.uint8)], "differs from the first"),
    ],
)
def test_frames_of_the_wrong_kind_are_refused(example, frames, says):
    with pytest.raises(ValueError, match=says):
        list(render(frames, example, 0.5))


def test_an_intensity_or_frame_rate_out_of_range_is_refused_at_once(example):
    for intensity in (-0.1, 1.1, float("nan")):
        with pytest.raises(ValueError, match="intensity"):
            render([], example, intensity)
    with pytest.raises(ValueError, match="fps"):
        render([], example, 0.5, fps=0)


def test_the_steady_parameters_are_the_ones_their_effects_multiply_time_by_and_no_others():
    # Each effect multiplies or divides the frame's time by these, so a value that moved during a render would make
    # the effect jump. Blinks' and jolts' `uneven` sets where every later blink or jolt falls, and is steady for the
    # same reason (FX-30). No other parameter of any effect is steady.
    from sensorium.effects import all_effects

    steady = {(name, p.name) for name, effect in all_effects().items() for p in effect.params if p.steady}
    assert steady == {
        ("blinks", "every"), ("blinks", "uneven"), ("blinks", "close"), ("blinks", "shut"),
        ("jolts", "every"), ("jolts", "uneven"), ("jolts", "settle"),
        ("brightness-alteration", "period"), ("colour-shifting", "speed"), ("colour-shifting", "march"), ("drifting", "speed"), ("environmental-patterning", "speed"),
        ("dark-edge", "drift"), ("dark-edge", "loop"),
        ("external-hallucination", "every"), ("external-hallucination", "life"),
        ("nystagmus", "rate"), ("recursion", "pull"), ("scene-mirroring", "spin"),
        ("scenery-slicing", "cycle"),
        ("visual-haze", "rise"), ("visual-noise", "rate"),
    }


# --- waves and the rise --------------------------------------------------------------------------------------

WAVES = ROOT / "tests/profiles/waves.json"


def smooth(x):
    """The rise's curve, worked out here and not by the renderer: 0 at 0, 1 from 1 on, 3x squared less 2x cubed between."""
    return 1.0 if x >= 1 else 3 * x**2 - 2 * x**3


def test_intensity_0_gives_the_input_back_through_waves_on_every_frame_of_3_seconds():
    profile = load_profile(WAVES)
    clip = synth.disc(72)
    out = list(render(clip, profile, 0, fps=24))
    assert len(out) == 72
    assert all(np.array_equal(a, b) for a, b in zip(out, clip))


def test_the_values_an_effect_is_handed_on_each_frame_are_the_formula_at_that_frames_time(stand_ins):
    import math

    from conftest import Record

    swing_curve, drift_curve = [[0, 0], [1, 4]], [[0, 5], [1, 3]]
    swing_waves = [
        {"period": 5.0, "depth": [[0, 0], [1, 2]], "phase": 0.5},
        {"period": 2.0, "depth": [[0, 0], [1, 1]]},
    ]
    drift_waves = [{"period": 300.0, "depth": [[0, 3], [1, 6]], "phase": 0.9}]
    profile = parse_profile(
        profile_data(
            use(
                "test-record",
                swing={"curve": swing_curve, "waves": swing_waves},
                drift={"curve": drift_curve, "waves": drift_waves},
                pace=[[0, 1], [1, 5]],
            )
        )
    )
    intensity, fps = 0.6, 4
    frame = np.zeros((2, 2, 3), np.uint8)
    list(render([frame] * 411, profile, intensity, fps=fps))  # 102.5 seconds in the last frame
    assert len(Record.seen) == 411

    def at(points, x):
        (x0, y0), (x1, y1) = points[0], points[-1]
        return y0 + (y1 - y0) * (x - x0) / (x1 - x0)

    def worked(curve, waves, low, high, seconds):
        value = at(curve, intensity)
        for w in waves:
            value += at(w["depth"], intensity) * math.sin(2 * math.pi * (seconds / w["period"] + w.get("phase", 0)))
        return min(max(value, low), high)

    clipped = 0
    for index, seconds, values in Record.seen:
        assert seconds == index / fps
        swing, drift = worked(swing_curve, swing_waves, 0, 10, seconds), worked(drift_curve, drift_waves, 2, 8, seconds)
        assert values["swing"] == pytest.approx(swing, abs=1e-12), index
        assert values["drift"] == pytest.approx(drift, abs=1e-12), index
        assert values["pace"] == pytest.approx(1 + 4 * intensity, abs=1e-12)
        clipped += drift in (2.0, 8.0)
    assert Record.seen[-1][1] > 100
    assert len({v["swing"] for _, _, v in Record.seen}) > 300, "the values did not move from frame to frame"
    assert clipped > 0, "the case never reached the range's edge, so it did not test the clip on the render path"


def test_the_picture_moves_from_frame_to_frame_and_comes_round_after_a_whole_number_of_periods():
    profile = load_profile(WAVES)
    clip = [synth.scene()] * 28  # 7 seconds at 4 frames a second
    out = [f.astype(int) for f in render(clip, profile, 1, fps=4)]
    for index in range(1, 28):
        assert not np.array_equal(out[index], out[index - 1]), index
    # 6 seconds is 3 periods of the 2 second wave and 2 of the 3 second wave.
    for index in range(4):
        assert np.abs(out[24 + index] - out[index]).max() <= 1, index
    assert np.abs(out[2] - out[0]).max() > 1, "the frames do not differ by more than rounding, so this proves nothing"


def test_a_rise_climbs_from_the_input_to_the_intensity_over_its_seconds(example):
    clip = [synth.scene()] * 12
    fps = 4
    plain = list(render(clip, example, 1, fps=fps))
    risen = list(render(clip, example, 1, fps=fps, rise=2))
    assert np.array_equal(risen[0], clip[0])
    assert not np.array_equal(risen[1], plain[1]) and not np.array_equal(risen[1], clip[1])
    for index in range(8, 12):  # 2 seconds on
        assert np.array_equal(risen[index], plain[index]), index
    (half,) = render([synth.scene()], example, 0.5)
    assert np.array_equal(risen[4], half), "at 1 second of a 2 second rise the intensity is half"
    # Between: each frame is the render at intensity s(t / rise), worked out here.
    for index in range(8):
        (want,) = render([synth.scene()], example, smooth(index / fps / 2))
        assert np.array_equal(risen[index], want), index


def test_a_rise_that_is_a_fraction_of_the_intensity_climbs_to_that_fraction(example):
    clip = [synth.scene()] * 6
    risen = list(render(clip, example, 0.4, fps=4, rise=1))
    (to,) = render([synth.scene()], example, 0.4)
    assert np.array_equal(risen[4], to) and np.array_equal(risen[5], to)
    (mid,) = render([synth.scene()], example, 0.4 * smooth(0.5))
    assert np.array_equal(risen[2], mid)


def test_a_fall_comes_down_to_the_input_over_the_clips_last_seconds(example):
    """WB-38: over the last `fall` seconds each frame is the render at intensity s((length - t) / fall), worked out here."""
    clip = [synth.scene()] * 12  # 3 seconds at 4 frames a second
    fps = 4
    plain = list(render(clip, example, 1, fps=fps))
    fallen = list(render(clip, example, 1, fps=fps, fall=2))
    for index in range(4):  # the first second, before the fall
        assert np.array_equal(fallen[index], plain[index]), index
    for index in range(4, 12):
        (want,) = render([synth.scene()], example, smooth((3 - index / fps) / 2))
        assert np.array_equal(fallen[index], want), index
    (half,) = render([synth.scene()], example, 0.5)
    assert np.array_equal(fallen[8], half), "1 second from the end of a 2 second fall the intensity is half"
    assert not np.array_equal(fallen[11], plain[11]), "the last frame came down"


def test_where_a_rise_and_a_fall_overlap_a_frame_takes_the_lower(example):
    clip = [synth.scene()] * 12
    both = list(render(clip, example, 1, fps=4, rise=2, fall=2))
    for index in range(12):
        t = index / 4
        (want,) = render([synth.scene()], example, min(smooth(t / 2), smooth((3 - t) / 2)))
        assert np.array_equal(both[index], want), index
    # A frame that only a list of frames gives the length of, given from a generator with `length`, is the same.
    given = list(render((f for f in clip), example, 1, fps=4, rise=2, fall=2, length=3))
    assert all(np.array_equal(a, b) for a, b in zip(both, given))


def test_without_a_fall_the_render_is_what_it_was_and_intensity_0_is_the_input_under_any_course(example):
    clip = [synth.scene()] * 8
    assert all(np.array_equal(a, b) for a, b in zip(render(clip, example, 1, fps=4, rise=1), render(clip, example, 1, fps=4, rise=1, fall=0)))
    for out, inp in zip(render(clip, example, 0, fps=4, rise=1, fall=1), clip):
        assert np.array_equal(out, inp)


def test_a_fall_with_a_steady_march_comes_down_to_the_input_and_a_steady_render_keeps_the_whole_march():
    """The march of colour-shifting is steady and a strength: a fall holds its rate, and weights its turn by its share
    (its curve at the frame's intensity over its curve at the render's), so that the frame at the fall's end is the
    input. Before the share, the last frame here was turned by the whole march, 30 degrees a second for 2.75 seconds."""
    profile = parse_profile(profile_data(use("colour-shifting", march=[[0, 0], [1, 30]])))
    clip = [synth.scene()] * 12  # 3 seconds at 4 frames a second
    # `length` set to the last frame's time, so that the fall reaches 0 on that frame.
    fallen = list(render((f for f in clip), profile, 1, fps=4, fall=2, length=2.75))
    assert np.array_equal(fallen[-1], clip[-1]), "the last frame of the fall is not the input"
    # Over the fall's second half the turn shrinks to nothing, frame by frame (measured: 22.2, 21.0, 17.8, 13.1, 7.7,
    # 2.6 and 0 levels from the input, on average, from 1.25 seconds).
    away = [float(np.abs(f.astype(int) - clip[0].astype(int)).mean()) for f in fallen]
    assert away[5] > 15 and all(a > b for a, b in zip(away[5:], away[6:])), away
    # Before the fall (0.75 seconds) and without one, the share is 1 and the march turns whole: the frames are those
    # the effect drew before the share.
    plain = list(render(clip, profile, 1, fps=4))
    assert all(np.array_equal(a, b) for a, b in zip(fallen[:4], plain[:4]))
    assert float(np.abs(plain[-1].astype(int) - clip[-1].astype(int)).mean()) > 15


def test_a_fall_for_a_still_picture_below_0_or_with_no_length_is_refused(example):
    with pytest.raises(ValueError, match="fall.*frame rate"):
        render([synth.scene()], example, 1, fall=2)
    for odd in (-1, float("nan"), float("inf")):
        with pytest.raises(ValueError, match="fall"):
            render([synth.scene()], example, 1, fps=4, fall=odd)
    with pytest.raises(ValueError, match="length"):
        render((f for f in [synth.scene()]), example, 1, fps=4, fall=1)


def test_a_rise_for_a_still_picture_or_below_0_is_refused_when_render_is_called(example):
    with pytest.raises(ValueError, match="rise.*frame rate"):
        render([synth.scene()], example, 1, rise=2)
    with pytest.raises(ValueError, match="rise"):
        render([synth.scene()], example, 1, fps=4, rise=-1)
    for odd in (float("nan"), float("inf")):
        with pytest.raises(ValueError, match="rise"):
            render([synth.scene()], example, 1, fps=4, rise=odd)
    # No rise is no rise, for a still picture too.
    assert len(list(render([synth.scene()], example, 1, rise=0))) == 1


def test_a_steady_parameter_is_handed_at_the_renders_intensity_through_a_rise_and_the_others_at_the_frames(stand_ins):
    from conftest import Record

    profile = parse_profile(profile_data(use("test-record", swing=[[0, 0], [1, 4]], drift=[[0, 2], [1, 8]], pace=[[0, 1], [1, 5]])))
    intensity, fps, rise = 0.8, 4, 2
    list(render([np.zeros((2, 2, 3), np.uint8)] * 16, profile, intensity, fps=fps, rise=rise))
    assert len(Record.seen) == 16
    moved = set()
    for index, seconds, values in Record.seen:
        now = intensity * smooth(seconds / rise)
        assert values["pace"] == pytest.approx(1 + 4 * intensity, abs=1e-12), index
        assert values["swing"] == pytest.approx(4 * now, abs=1e-12), index
        assert values["drift"] == pytest.approx(2 + 6 * now, abs=1e-12), index
        moved.add(values["swing"])
    assert len(moved) > 6, "the others did not climb"


def test_a_steady_parameter_is_one_value_for_the_whole_render_with_or_without_a_rise(stand_ins):
    from conftest import Record

    profile = parse_profile(profile_data(use("test-record", pace=[[0, 1], [1, 5]])))
    for rise in (0, 3):
        Record.seen = []
        list(render([np.zeros((2, 2, 3), np.uint8)] * 16, profile, 0.5, fps=4, rise=rise))
        assert {v["pace"] for _, _, v in Record.seen} == {3.0}


def _flashes_a_second(series, threshold=0.1):
    """Flashes in one block's luminance, as many as the swings halved (sensorium.flash.swings: a swing is a rise
    or fall of the threshold or more with its darker end under 0.8, and two swings make a flash; the limit in
    WCAG 2.x, 2.3.1, is three a second)."""
    return swings(np.asarray(series, dtype=np.float64), threshold).sum() / 2


def _flat_grey_flashes_a_second(params, seconds, fps=24):
    from sensorium.colour import LUMINANCE, srgb_to_linear

    profile = parse_profile(profile_data(use("brightness-alteration", **params)))
    frame = np.full((8, 8, 3), 128, np.uint8)  # 0.5 grey, as near as 8 bits go
    out = render([frame] * (fps * seconds), profile, 1, fps=fps)
    series = [float((srgb_to_linear(f.astype(np.float64) / 255.0) @ LUMINANCE).mean()) for f in out]
    return _flashes_a_second(series) / seconds


def test_one_wave_of_the_shortest_period_and_the_deepest_swing_on_stops_flashes_under_once_a_second():
    # The deepest swing the format allows on stops is a depth of 5, the width of its range, so the value runs from
    # 2 to -3 and is held at both. The shortest period is 2 seconds. This is one measured case, not a proof.
    wave = {"period": 2, "depth": [[0, 0], [1, 5]], "phase": 0.25}
    assert _flat_grey_flashes_a_second({"stops": {"curve": [[0, 0]], "waves": [wave]}}, seconds=6) < 1.0


def test_the_same_wave_through_the_effects_own_swell_at_its_shortest_period_flashes_under_three_times_a_second():
    # The effect's swell multiplies the wave by a swell of its own, so the two together flash more than the wave
    # alone. This is one measured bad case, not a proof for all of them.
    wave = {"period": 2, "depth": [[0, 0], [1, 5]], "phase": 0.25}
    params = {"stops": {"curve": [[0, 0]], "waves": [wave]}, "swell": [[0, 1]], "period": [[0, 2]]}
    assert _flat_grey_flashes_a_second(params, seconds=30) < 3.0
