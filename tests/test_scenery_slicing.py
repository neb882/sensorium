"""Scenery slicing (FX-32): the view is cut into clean slices that slide apart slowly and come back together.

At the height of a cycle every row inside a level slice is the input's row moved sideways by that slice's slide, and
at an angle of 90 every column is moved up or down; at a cycle's start and end the frame is the input; no slice snaps;
with a lag, slices show earlier frames than their neighbours, and a time that goes back starts again; and at the top
of every range the slicing adds no flashing to a pan of the photograph past one flash a second over the pan's own.
"""

import math

import numpy as np
import pytest

from conftest import make, profile_data, use
from sensorium import synth
from sensorium.colour import srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.effects.scenery_slicing import shares
from sensorium.flash import measure
from sensorium.profile import parse_profile
from sensorium.render import render
from sensorium.warp import sample
from test_visual_acuity_enhancement import pan

EFFECT = get_effect("scenery-slicing")
PARAMS = {p.name: p for p in EFFECT.params}
DEFAULTS = {p.name: p.default for p in EFFECT.params}


def values(**given):
    return {**DEFAULTS, **given}


def floats(picture):
    return picture.astype(np.float64) / 255.0


def moved(picture, dx, dy):
    """The picture moved by (dx, dy) pixels, read in linear light with the mirrored edge, back in sRGB."""
    from sensorium.colour import linear_to_srgb

    height, width = picture.shape[:2]
    y, x = np.mgrid[0:height, 0:width].astype(np.float64)
    return np.clip(linear_to_srgb(sample(srgb_to_linear(picture), x - dx, y - dy, edge="mirror")), 0.0, 1.0)


def inner(count, length, slices):
    """The rows (or columns) of slice `count` of `slices` even slices along `length` pixels, one pixel clear of its cuts.
    Cut k lies at k * length / slices - 0.5, written out here and not read from the effect."""
    low, high = count * length / slices - 0.5, (count + 1) * length / slices - 0.5
    return [i for i in range(length) if low + 1.0 <= i <= high - 1.0]


@pytest.mark.parametrize("angle", [0.0, 90.0], ids=["level cuts", "upright cuts"])
def test_at_the_height_of_a_cycle_each_slice_is_the_input_moved_along_the_cuts_by_its_own_slide(angle):
    chart = floats(synth.chart())
    height, width = chart.shape[:2]
    fitted = min(height, 9 * width / 16)
    slices = 6
    given = values(shift=0.1, slices=slices, uneven=0.0, angle=angle)
    effect = make(EFFECT, width, height)  # a still picture is the height of the first cycle
    out = effect.apply(chart, given, FrameInfo(0, 0.0))
    share = shares(0, effect.seed)
    length = height if angle == 0.0 else width
    slides = []
    for j in range(slices):
        # Cut 0 lies on the frame's first edge at `uneven` 0, so the j-th slice seen is the effect's slice j + 1.
        slide = 0.1 * share[j + 1] * fitted
        slides.append(slide)
        want = moved(chart, slide, 0.0) if angle == 0.0 else moved(chart, 0.0, slide)
        lines = inner(j, length, slices)
        if angle == 90.0:
            # Upright cuts are counted across the frame from its right edge: the way across them is (-1, 0).
            lines = [width - 1 - i for i in lines]
        assert len(lines) > 10
        got, wanted = (out[lines], want[lines]) if angle == 0.0 else (out[:, lines], want[:, lines])
        assert np.abs(got - wanted).max() < 1e-6, (j, slide)
        # The match says something: where the slide is a pixel or more, the slice is not the chart as it was.
        if abs(slide) >= 1.0:
            still = chart[lines] if angle == 0.0 else chart[:, lines]
            assert np.abs(got - still).max() > 0.01, (j, slide)
    assert max(slides) - min(slides) > 2.0, slides


def test_at_a_cycles_start_and_end_the_frame_is_the_input_and_at_its_middle_it_differs():
    frame = floats(synth.scene())
    height, width = frame.shape[:2]
    given = values(shift=0.1, lag=0.5, cycle=4.0)
    effect = make(EFFECT, width, height, fps=24.0)
    for n in range(0, 24 * 10 + 1):
        seconds = n / 24.0
        out = effect.apply(frame, given, FrameInfo(n, seconds))
        u = (seconds / 4.0 + 0.5) % 1.0  # cycles start at 2, 6, 10 seconds: written out here
        if n in (48, 144, 240):
            assert out is frame, seconds
        if abs(u - 0.5) < 1e-9:
            assert np.abs(out - frame).max() > 0.1, seconds


def test_no_slice_snaps_its_slide_moves_by_at_most_the_raised_cosines_steepest_step_a_frame():
    """The slide of one slice of the chart, measured from the pixels on every frame of two cycles at 24 frames a
    second: it starts and ends each cycle at 0, and from one frame to the next it moves by no more than the steepest
    step of a raised cosine, pi / cycle of the largest slide a second, and a tenth of a pixel."""
    chart = floats(synth.chart())
    height, width = chart.shape[:2]
    fitted = min(height, 9 * width / 16)
    fps, cycle, shift = 24.0, 2.0, 0.1
    given = values(shift=shift, slices=4, uneven=0.0, cycle=cycle)
    row = inner(1, height, 4)[len(inner(1, height, 4)) // 2]
    candidates = np.arange(-0.11 * fitted, 0.11 * fitted, 0.05)
    rows = np.stack([moved(chart[row : row + 1], s, 0.0)[0] for s in candidates])
    effect = make(EFFECT, width, height, fps=fps)
    found = []
    for n in range(int(2 * cycle * fps) + 1):
        seconds = n / fps + cycle / 2  # from the start of the second cycle, through two
        out = effect.apply(chart, given, FrameInfo(n, seconds))
        found.append(candidates[np.argmin(np.abs(rows - out[row]).sum(axis=(1, 2)))])
    found = np.array(found)
    steepest = shift * fitted * math.pi / cycle / fps
    assert abs(found[0]) < 0.1 and abs(found[48]) < 0.1 and abs(found[-1]) < 0.1, found
    assert np.abs(found).max() > 3.0, "nothing slid"
    assert np.abs(np.diff(found)).max() <= steepest + 0.1, (np.abs(np.diff(found)).max(), steepest)


def disc_clip():
    return [floats(f) for f in synth.disc()]


def which_frames(out, clip, slices):
    """For each slice, the frames of the clip that its inner rows show exactly. A slice the disc is not in matches
    every frame that leaves those rows alike."""
    height = clip[0].shape[0]
    return [
        {n for n, frame in enumerate(clip) if np.abs(out[inner(j, height, slices)] - frame[inner(j, height, slices)]).max() < 1e-6}
        for j in range(slices)
    ]


def test_with_a_lag_some_slice_shows_an_earlier_frame_than_its_neighbour_and_a_time_that_goes_back_starts_again():
    clip = disc_clip()
    height, width = clip[0].shape[:2]
    given = values(lag=0.25, slices=4, uneven=0.0)
    effect = make(EFFECT, width, height, fps=24.0)
    behind = 0
    for n, frame in enumerate(clip[:20]):
        shown = which_frames(effect.apply(frame, given, FrameInfo(n, n / 24.0)), clip, 4)
        assert all(shown) and all(min(s) <= n for s in shown), (n, shown)  # every slice shows a frame, none to come
        for j in range(3):
            for a, b in ((j, j + 1), (j + 1, j)):
                # Slice a shows only frames before n, and its neighbour b shows frame n.
                behind += n not in shown[a] and n in shown[b]
    assert behind >= 3, behind
    # Frame 20 handed in at 0.1 seconds, a time that goes back: the memory starts again from it, so every slice
    # shows it, as a fresh render handed only that frame at that time would.
    back = effect.apply(clip[20], given, FrameInfo(20, 0.1))
    fresh = make(EFFECT, width, height, fps=24.0).apply(clip[20], given, FrameInfo(0, 0.1))
    assert np.array_equal(back, fresh)
    assert np.abs(back - clip[20]).max() < 1e-9


def test_a_still_picture_and_the_effect_off_come_back_as_the_very_array():
    frame = floats(synth.scene())
    assert make(EFFECT, 256, 192).apply(frame, values(lag=0.5), FrameInfo(0, 0.0)) is frame
    assert make(EFFECT, 256, 192, fps=24.0).apply(frame, values(), FrameInfo(0, 0.0)) is frame
    assert make(EFFECT, 256, 192).apply(frame, values(shift=0.05), FrameInfo(0, 0.0)) is not frame


def slicing(**params):
    held = {name: [[0, value], [1, value]] for name, value in params.items() if name not in ("shift", "lag")}
    return parse_profile(
        profile_data(use("scenery-slicing", shift=[[0, 0], [1, params["shift"]]], lag=[[0, 0], [1, params["lag"]]], **held))
    )


TOP = {p.name: p.high for p in EFFECT.params}
CASES = {
    "the top of every range, cycles of 2 seconds": {**TOP, "cycle": PARAMS["cycle"].low},
    "the same with upright cuts": {**TOP, "cycle": PARAMS["cycle"].low, "angle": 90.0},
}


@pytest.mark.parametrize("case", CASES)
def test_slicing_a_pan_adds_no_flashing_past_one_a_second(case):
    fps = 24.0
    inputs = pan()
    outputs = list(render(inputs, slicing(**CASES[case]), 1.0, fps=fps))
    assert sum(not np.array_equal(a, b) for a, b in zip(inputs, outputs)) > len(inputs) // 4, "nothing was sliced"
    before, after = measure(inputs, fps), measure(outputs, fps)
    print(case, "worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after; whole frame", after.whole_frame)
    assert after.worst_block <= 2.5 and not after.over_area, after
    assert after.worst_block <= before.worst_block + 1, (before, after)
