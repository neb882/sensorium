"""Tracers: the numbers behind its one-line summary."""

import numpy as np
import pytest

from conftest import ROOT, make
from sensorium import synth
from sensorium.colour import srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.profile import load_profile
from sensorium.render import render

EFFECT = get_effect("tracers")


def floats(picture):
    return picture.astype(np.float64) / 255.0


def run(clip, fps, opacity, persistence):
    """The effect's output for each frame of a clip, as floats from 0 to 1."""
    height, width = clip[0].shape[:2]
    instance = make(EFFECT, width, height, fps=fps)
    values = {"opacity": opacity, "persistence": persistence}
    return [instance.apply(floats(f), values, FrameInfo(i, i / fps)) for i, f in enumerate(clip)]


def disc_centre(index, frames=24, width=160, height=120):
    """Where `synth.disc` puts the disc's centre in a frame, as a pixel."""
    angle = 2 * np.pi * index / frames
    return round(height / 2 + 0.3 * height * np.sin(angle)), round(width / 2 + 0.3 * width * np.cos(angle))


@pytest.mark.parametrize("fps", [12.0, 48.0])
@pytest.mark.parametrize("opacity, persistence", [(0.0, 0.5), (0.5, 0.05), (1.0, 5.0)])
def test_a_clip_of_one_frame_repeated_comes_out_unchanged(fps, opacity, persistence):
    frame = synth.scene()
    out = run([frame] * 6, fps, opacity, persistence)
    assert all(np.array_equal(o, floats(frame)) for o in out)


def test_a_still_picture_has_no_trail_whatever_the_setting():
    # A frame rate of None marks a still. Even handed several different frames in turn, the effect passes them on.
    clip = [floats(f) for f in synth.disc(6)]
    instance = make(EFFECT, clip[0].shape[1], clip[0].shape[0], fps=None)
    values = {"opacity": 1.0, "persistence": 5.0}
    assert all(np.array_equal(instance.apply(f, values, FrameInfo(i, 0.0)), f) for i, f in enumerate(clip))


def test_where_the_disc_was_three_frames_ago_the_picture_is_nearer_the_disc_than_the_ground():
    clip = synth.disc(24)
    out = run(clip, 24.0, 0.8, 1.0)
    row, column = disc_centre(9)
    disc = srgb_to_linear(floats(clip[9])[row, column])
    ground = srgb_to_linear(floats(clip[12])[row, column])
    assert np.abs(disc - ground).max() > 0.2, "the place is not where the disc was"
    made = srgb_to_linear(out[12][row, column])
    assert np.linalg.norm(made - disc) < np.linalg.norm(made - ground)


def test_a_place_the_disc_has_never_been_is_unchanged():
    clip = synth.disc(24)
    out = run(clip, 24.0, 0.8, 1.0)
    ever = np.zeros(clip[0].shape[:2], bool)
    for index in range(13):
        ever |= (clip[index].astype(int) != clip[0].astype(int)).any(axis=-1)
    assert (~ever).sum() > 5000
    for index in range(13):
        assert np.array_equal(out[index][~ever], floats(clip[index])[~ever]), index


def test_the_disc_itself_is_not_covered_by_its_own_trail():
    clip = synth.disc(24)
    out = run(clip, 24.0, 1.0, 5.0)
    for index in (12, 20):
        row, column = disc_centre(index)
        # The disc's pixels are those that are brighter than twice the ground in the input.
        disc = floats(clip[index]).min(axis=-1) > 0.25
        assert disc.sum() > 100
        assert np.abs(out[index][disc] - floats(clip[index])[disc]).max() <= 2 / 255, index


@pytest.mark.parametrize("fps", [12.0, 48.0])
@pytest.mark.parametrize("persistence", [1.0, 0.3, 2.0])
def test_a_mark_halves_in_the_persistence_in_seconds_at_any_frame_rate(fps, persistence):
    ground = np.full((6, 8, 3), 0.15)
    flash = ground.copy()
    flash[2, 3] = [1.0, 0.85, 0.3]
    half = round(persistence * fps)
    clip = [ground, ground, flash] + [ground] * (1 + half + 3)
    height, width = ground.shape[:2]
    instance = make(EFFECT, width, height, fps=fps)
    values = {"opacity": 0.8, "persistence": persistence}
    out = [instance.apply(f, values, FrameInfo(i, i / fps)) for i, f in enumerate(clip)]
    base = srgb_to_linear(ground[2, 3])
    mark = [(srgb_to_linear(o[2, 3]) - base) for o in out]
    first = mark[3]  # the first frame after the flash
    fade = 0.5 ** (1 / (persistence * fps))
    assert np.allclose(first, 0.8 * fade * (srgb_to_linear(flash[2, 3]) - base), rtol=1e-6), "the mark is opacity times the trail"
    assert np.allclose(mark[3 + half] / first, 0.5, rtol=0.10)
    assert all((mark[3 + k + 1] <= mark[3 + k] + 1e-12).all() for k in range(half))
    # Nothing else in the picture moved.
    quiet = np.ones(ground.shape[:2], bool)
    quiet[2, 3] = False
    assert all(np.array_equal(o[quiet], ground[quiet]) for o in out)


def test_higher_opacity_gives_a_mark_that_is_never_weaker():
    clip = synth.disc(24)
    row, column = disc_centre(9)
    marks = []
    for opacity in (0.0, 0.1, 0.3, 0.5, 0.8, 1.0):
        out = run(clip, 24.0, opacity, 1.0)
        marks.append(srgb_to_linear(out[12][row, column]) - srgb_to_linear(floats(clip[12])[row, column]))
    assert (np.array(marks[0]) == 0).all()
    for weaker, stronger in zip(marks, marks[1:]):
        assert (stronger > weaker).all()


def test_longer_persistence_gives_a_mark_that_is_never_weaker():
    clip = synth.disc(24)
    row, column = disc_centre(9)
    marks = [
        run(clip, 24.0, 0.8, persistence)[12][row, column] for persistence in (0.05, 0.2, 0.5, 1.0, 2.0, 5.0)
    ]
    for weaker, stronger in zip(marks, marks[1:]):
        assert (stronger >= weaker).all()


def test_a_second_render_of_the_same_clip_starts_with_no_trail_from_the_first():
    profile = load_profile(ROOT / "tests/profiles/tracers.json")
    clip = synth.disc(24)
    first = list(render(clip, profile, 1.0, fps=24))
    again = list(render(clip, profile, 1.0, fps=24))
    assert all(np.array_equal(a, b) for a, b in zip(first, again)), "a render began with the last one's trail"
    # A render of a clip with nothing in it, right after a render with a trail, must be untouched.
    still = [clip[0]] * 4
    assert all(np.array_equal(a, b) for a, b in zip(render(still, profile, 1.0, fps=24), still))
    assert any(not np.array_equal(a, b) for a, b in zip(first, clip)), "the profile made no trail at all"


def test_the_profile_gives_no_trail_at_intensity_0_and_never_flashes():
    profile = load_profile(ROOT / "tests/profiles/tracers.json")
    assert not EFFECT.flicker
    clip = synth.disc(24)
    assert all(np.array_equal(a, b) for a, b in zip(render(clip, profile, 0.0, fps=24), clip))
    # A trail only lifts a pixel: no pixel of the render is darker than the input, so nothing blinks.
    out = list(render(clip, profile, 1.0, fps=24))
    assert all((o.astype(int) >= c.astype(int)).all() for o, c in zip(out, clip))
