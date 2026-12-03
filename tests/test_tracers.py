"""Tracers: the numbers behind its one-line summary.

Most checks run on two clips: the `disc` clip (a bright disc on a dark ground) and the same clip with every
channel inverted (a dark disc on a bright ground).
"""

import numpy as np
import pytest

from conftest import ROOT, make
from sensorium import synth
from sensorium.colour import srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.profile import load_profile, parse_profile
from sensorium.render import render

EFFECT = get_effect("tracers")
SOFT = next(p.default for p in EFFECT.params if p.name == "soft")
SMOOTH = {"copies": 0.0, "gap": 0.1, "soft": SOFT}  # one smooth fade at the default band; the separate copies are in test_tracer_copies.py
CLIPS = {"bright disc": synth.disc(24), "dark disc": [255 - f for f in synth.disc(24)]}


@pytest.fixture(params=CLIPS)
def clip(request):
    return CLIPS[request.param]


def floats(picture):
    return picture.astype(np.float64) / 255.0


def run(frames, fps, opacity, persistence):
    """The effect's output for each frame of a clip, as floats from 0 to 1."""
    height, width = frames[0].shape[:2]
    instance = make(EFFECT, width, height, fps=fps)
    values = {"opacity": opacity, "persistence": persistence, **SMOOTH}
    return [instance.apply(floats(f), values, FrameInfo(i, i / fps)) for i, f in enumerate(frames)]


def disc_centre(index, frames=24, width=160, height=120):
    """Where `synth.disc` puts the disc's centre in a frame, as a pixel."""
    angle = 2 * np.pi * index / frames
    return round(height / 2 + 0.3 * height * np.sin(angle)), round(width / 2 + 0.3 * width * np.cos(angle))


def ground_of(frames):
    """The clip's still ground: each pixel's median over the clip, since the disc covers a pixel for a few frames."""
    return np.median(np.stack(frames), axis=0)


@pytest.mark.parametrize("fps", [12.0, 48.0])
@pytest.mark.parametrize("opacity, persistence", [(0.0, 0.5), (0.5, 0.05), (1.0, 5.0)])
def test_a_clip_of_one_frame_repeated_comes_out_unchanged(fps, opacity, persistence):
    frame = synth.scene()
    out = run([frame] * 6, fps, opacity, persistence)
    assert all(np.array_equal(o, floats(frame)) for o in out)


def test_a_still_picture_has_no_trail_whatever_the_setting(clip):
    # A frame rate of None marks a still. Even handed different frames in turn, the effect passes them on.
    frames = [floats(f) for f in clip[:6]]
    instance = make(EFFECT, frames[0].shape[1], frames[0].shape[0], fps=None)
    values = {"opacity": 1.0, "persistence": 5.0, **SMOOTH}
    assert all(np.array_equal(instance.apply(f, values, FrameInfo(i, 0.0)), f) for i, f in enumerate(frames))


def test_the_summary_says_a_still_picture_comes_back_unchanged():
    # Fault 9 of docs/EFFECTS.md ("Faults seen by a second model"): a still came back unchanged, as built, and the
    # one-line text a visitor reads did not say so.
    assert "still picture" in EFFECT.summary and "unchanged" in EFFECT.summary


def test_where_the_disc_was_three_frames_ago_the_picture_is_nearer_the_disc_than_the_ground(clip):
    out = run(clip, 24.0, 0.8, 1.0)
    row, column = disc_centre(9)
    disc = srgb_to_linear(floats(clip[9])[row, column])
    ground = srgb_to_linear(floats(clip[12])[row, column])
    assert np.abs(disc - ground).max() > 0.2, "the place is not where the disc was"
    made = srgb_to_linear(out[12][row, column])
    assert np.linalg.norm(made - disc) < np.linalg.norm(made - ground)


def test_a_place_the_disc_has_never_been_is_unchanged(clip):
    out = run(clip, 24.0, 0.8, 1.0)
    ground = ground_of(clip)
    ever = np.zeros(clip[0].shape[:2], bool)
    for index in range(13):
        ever |= (floats(clip[index]) != ground / 255.0).any(axis=-1)
    assert (~ever).sum() > 5000
    for index in range(13):
        assert np.array_equal(out[index][~ever], floats(clip[index])[~ever]), index


def test_the_disc_itself_is_not_covered_by_its_own_trail(clip):
    out = run(clip, 24.0, 1.0, 5.0)
    ground = floats(ground_of(clip).astype(np.uint8))
    for index in (3, 12, 20):
        frame = floats(clip[index])
        disc = np.abs(frame - ground).max(axis=-1) > 0.2
        assert disc.sum() > 100
        assert np.abs(out[index][disc] - frame[disc]).max() <= 2 / 255, index


@pytest.mark.parametrize(
    "ground_colour, patch",
    [
        ((0.15, 0.15, 0.15), (1.0, 0.85, 0.3)),
        ((0.85, 0.85, 0.85), (0.02, 0.1, 0.3)),
        ((0.15, 0.15, 0.15), (0.15, 0.15, 0.9)),
        ((0.5, 0.5, 0.5), (0.9, 0.5, 0.1)),
    ],
    ids=["bright on dark", "dark on bright", "blue only", "red up, blue down"],
)
@pytest.mark.parametrize("fps", [12.0, 48.0])
@pytest.mark.parametrize("persistence", [1.0, 0.3, 2.0])
def test_a_mark_halves_in_the_persistence_in_seconds_at_any_frame_rate(ground_colour, patch, fps, persistence):
    ground = np.full((6, 8, 3), ground_colour)
    flash = ground.copy()
    flash[2, 3] = patch
    half = round(persistence * fps)
    frames = [ground, ground, flash] + [ground] * (1 + half + 3)
    out = run_float(frames, fps, 0.8, persistence)
    base = srgb_to_linear(ground[2, 3])
    mark = np.array([srgb_to_linear(o[2, 3]) - base for o in out])
    away = srgb_to_linear(np.array(patch)) - base  # which way the patch stood out, channel by channel
    first = mark[3]  # the first frame after the flash
    moved = np.abs(away) > 0.05
    assert (np.sign(first[moved]) == np.sign(away[moved])).all() and (np.abs(first[moved]) > 0.02).all(), "no mark"
    assert np.allclose(mark[3 + half][moved] / first[moved], 0.5, rtol=0.10)
    assert all((np.abs(mark[3 + k + 1]) < np.abs(mark[3 + k])).any() for k in range(half))
    # Nothing else in the picture moved.
    quiet = np.ones(ground.shape[:2], bool)
    quiet[2, 3] = False
    assert all(np.array_equal(o[quiet], ground[quiet]) for o in out)


def run_float(frames, fps, opacity, persistence, soft=None):
    """Like `run`, for frames that are already floats; `soft` the band, or None for the default."""
    instance = make(EFFECT, frames[0].shape[1], frames[0].shape[0], fps=fps)
    values = {"opacity": opacity, "persistence": persistence, **SMOOTH, **({} if soft is None else {"soft": soft})}
    return [instance.apply(f, values, FrameInfo(i, i / fps)) for i, f in enumerate(frames)]


def test_higher_opacity_gives_a_mark_that_is_never_weaker(clip):
    row, column = disc_centre(9)
    marks = []
    for opacity in (0.0, 0.1, 0.3, 0.5, 0.8, 1.0):
        out = run(clip, 24.0, opacity, 1.0)
        marks.append(np.abs(srgb_to_linear(out[12][row, column]) - srgb_to_linear(floats(clip[12])[row, column])))
    assert (marks[0] == 0).all()
    for weaker, stronger in zip(marks, marks[1:]):
        assert (stronger > weaker).all()


def test_longer_persistence_gives_a_mark_that_is_never_weaker(clip):
    row, column = disc_centre(9)
    base = srgb_to_linear(floats(clip[12])[row, column])
    marks = [
        np.abs(srgb_to_linear(run(clip, 24.0, 0.8, persistence)[12][row, column]) - base)
        for persistence in (0.05, 0.2, 0.5, 1.0, 2.0, 5.0)
    ]
    for weaker, stronger in zip(marks, marks[1:]):
        assert (stronger >= weaker).all()


def test_a_thing_standing_in_the_first_frame_is_taken_for_ground_and_leaves_no_trail():
    ground = np.full((6, 8, 3), 0.15)
    standing = ground.copy()
    standing[2, 3] = (1.0, 0.85, 0.3)
    out = run_float([standing, standing, ground, ground, ground], 24.0, 1.0, 1.0)
    assert all(np.array_equal(o, f) for o, f in zip(out, [standing, standing, ground, ground, ground]))


@pytest.mark.parametrize("fps", [12.0, 48.0])
def test_the_ground_learns_in_seconds_so_a_thing_that_stays_a_while_leaves_no_trail(fps):
    ground = np.full((6, 8, 3), 0.15)
    patch = ground.copy()
    patch[2, 3] = (1.0, 0.85, 0.3)
    after = [ground] * 6

    def mark_after_standing(seconds):
        frames = [ground, ground] + [patch] * round(seconds * fps) + after
        out = run_float(frames, fps, 1.0, 5.0)
        return np.abs(out[-3][2, 3] - ground[2, 3]).max()

    assert mark_after_standing(1.0) > 0.1, "a thing that stood for a second leaves a trail"
    assert mark_after_standing(8.0) == 0.0, "a thing that stood for two ground half-lives is ground by now"


def test_the_three_channels_are_taken_together_when_choosing_between_the_trail_and_the_frame():
    # The numbers are in linear light, at 1 frame a second with persistence 1 so that the fade is one half and
    # the ground moves 16 percent of the way a frame. After a strong red arrives and leaves, a faint grey
    # arrives. The red trail stands out by 0.33 in one channel and the grey by 0.25 in each of three: the grey
    # is further away summed over the channels (0.19 against 0.11) but not in its largest channel.
    from sensorium.colour import linear_to_srgb

    black, red, grey = np.zeros((2, 2, 3)), np.zeros((2, 2, 3)), np.zeros((2, 2, 3))
    red[0, 0] = (0.8, 0.0, 0.0)
    grey[0, 0] = (0.424, 0.297, 0.297)
    frames = [linear_to_srgb(f) for f in (black, red, grey)]
    out = run_float(frames, 1.0, 1.0, 1.0, soft=0.0)
    assert np.array_equal(out[2], frames[2]), "the grey was covered by the fading red"
    # With the default band the grey, only a little further out, lets the red trail show in part (FX-39). It is still
    # the grey that is nearer: a choice channel by channel would show the red whole.
    out = run_float(frames, 1.0, 1.0, 1.0)
    step = 1.0 - 0.5 ** (1.0 / 4.0)  # the ground's move in a second: GROUND_HALF_LIFE is 4 seconds
    ground = red[0, 0] * step
    ground = ground + (grey[0, 0] - ground) * step
    faded_red = linear_to_srgb(ground + (red[0, 0] - ground) * 0.5)
    assert not np.array_equal(out[2], frames[2])
    assert np.linalg.norm(out[2][0, 0] - frames[2][0, 0]) < np.linalg.norm(out[2][0, 0] - faded_red)


def test_a_second_render_starts_with_no_trail_and_no_ground_from_the_first():
    profile = load_profile(ROOT / "tests/profiles/tracers.json")
    bright, dark = CLIPS["bright disc"], CLIPS["dark disc"]
    first = list(render(bright, profile, 1.0, fps=24))
    list(render(dark, profile, 1.0, fps=24))
    again = list(render(bright, profile, 1.0, fps=24))
    assert all(np.array_equal(a, b) for a, b in zip(first, again)), "a render began with the last one's memory"
    assert any(not np.array_equal(a, b) for a, b in zip(first, bright)), "the profile made no trail at all"
    # A render of an unchanging clip, right after a render that left a trail and a ground, is untouched.
    for still in ([bright[0]] * 4, [dark[0]] * 4):
        assert all(np.array_equal(a, b) for a, b in zip(render(still, profile, 1.0, fps=24), still))


def test_the_profile_gives_the_input_back_at_intensity_0_and_the_effect_does_not_flash():
    profile = load_profile(ROOT / "tests/profiles/tracers.json")
    assert not EFFECT.flicker
    for frames in CLIPS.values():
        assert all(np.array_equal(a, b) for a, b in zip(render(frames, profile, 0.0, fps=24), frames))


# The pan of web/tests/clips.py: the scene slid 2 pixels a frame, so that everything moves. It is the hardest case for the
# choice between the trail and the frame, since everywhere the frame stands about as far from the ground as the trail.
PAN = [np.ascontiguousarray(synth.scene(320, 120)[:, 2 * n : 2 * n + 160]) for n in range(24)]


def soft_profile(soft, copies):
    def hold(value):
        return [[0, value], [1, value]]

    params = {"opacity": [[0, 0], [1, 0.9]], "persistence": hold(1.0), "copies": hold(copies), "gap": hold(0.125), "soft": hold(soft)}
    use = {"effect": "tracers", "standing": "guessed", "source": "Chosen by a test.", "params": params}
    return parse_profile({"format": 1, "name": "test", "class": "test", "about": "For a test.", "effects": [use]})


@pytest.mark.parametrize("copies", [0.0, 3.0], ids=["one fade", "three copies"])
def test_a_change_of_one_level_in_the_input_moves_no_output_pixel_by_more_than_2_levels(copies):
    # FX-39. Every channel of every frame of the pan one level up: at the default band no pixel of any frame moves by
    # more than 2 levels, where the hard threshold (`soft` 0) flips pixels between the trail and the frame.
    raised = [np.minimum(f.astype(int) + 1, 255).astype(np.uint8) for f in PAN]

    def largest(soft):
        profile = soft_profile(soft, copies)
        pairs = zip(render(PAN, profile, 1.0, fps=24.0), render(raised, profile, 1.0, fps=24.0))
        return max(int(np.abs(a.astype(int) - b.astype(int)).max()) for a, b in pairs)

    assert largest(SOFT) <= 2
    assert largest(0.0) > 2, "the pan no longer tells the hard threshold from the band"

