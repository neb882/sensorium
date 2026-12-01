"""The render loop."""

import numpy as np
import pytest

from conftest import ROOT, profile_data, substance_profiles, use
from sensorium import synth
from sensorium.profile import load_profile, parse_profile
from sensorium.render import FlickerNotAllowed, render


def test_intensity_0_gives_the_input_back_for_every_profile_in_the_repository():
    paths = substance_profiles() + sorted((ROOT / "tests/profiles").glob("*.json"))
    assert paths
    for path in paths:
        profile = load_profile(path)
        for picture in (synth.chart(), synth.scene()):
            (out,) = render([picture], profile, 0, allow_flicker=True)
            assert np.array_equal(out, picture), path
        clip = synth.disc(5)
        assert all(np.array_equal(a, b) for a, b in zip(render(clip, profile, 0, fps=24, allow_flicker=True), clip)), path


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


def test_a_profile_whose_effects_can_flash_renders_only_by_opting_in(stand_ins):
    profile = parse_profile(profile_data(use("test-flash", depth=[[0, 0], [1, 1]])))
    with pytest.raises(FlickerNotAllowed, match="seizures"):
        render(synth.disc(2), profile, 0.5, fps=24)
    assert len(list(render(synth.disc(2), profile, 0.5, fps=24, allow_flicker=True))) == 2


def test_each_effect_is_told_the_time_in_seconds_and_draws_from_its_own_seeded_stream(stand_ins):
    from conftest import Flash

    profile = parse_profile(profile_data(use("test-flash"), use("test-flash")))

    def draws(seed, fps):
        Flash.seen = []
        list(render(synth.disc(3), profile, 1, seed=seed, fps=fps, allow_flicker=True))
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


def test_exactly_two_parameters_are_steady_the_period_of_a_swell_and_the_rate_of_the_grain():
    # Each effect multiplies the frame's time by these two, so a value that moved during a render would make the
    # effect jump. No other parameter of any effect is steady.
    from sensorium.effects import all_effects

    steady = {(name, p.name) for name, effect in all_effects().items() for p in effect.params if p.steady}
    assert steady == {("brightness-alteration", "period"), ("visual-noise", "rate")}
