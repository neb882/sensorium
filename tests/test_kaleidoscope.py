"""The kaleidoscope of scene mirroring (FX-29): the frame cut into equal wedges about a centre point, one kept and shown
again, mirrored, in every other.

That the kept wedge is the input and its mirror images across two wedge lines show the same input pixel, that the
picture is the same turned by 720 / segments degrees, how `segments` is read, that `spin` turns the pattern clockwise
and repeats it, that `core` leaves the centre alone, that it reads the upright fold's result, odd shapes, and that it
adds no flashing to a pan of the photograph or to the disc at the top of its ranges.
"""

import numpy as np
import pytest

from conftest import make, profile_data, use
from sensorium import synth
from sensorium.colour import srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.effects.scene_mirroring import wedges
from sensorium.flash import measure
from sensorium.profile import parse_profile
from sensorium.render import render
from test_visual_acuity_enhancement import pan

EFFECT = get_effect("scene-mirroring")
DEFAULTS = {p.name: p.default for p in EFFECT.params}
# A frame of 201 by 101 puts the centre point on a pixel, (100, 50).
WIDTH, HEIGHT = 201, 101
CX, CY = 100, 50


def drawn(frame, fps=None, seconds=0.0, **values):
    """The frame through the effect: a still picture unless `fps` is given."""
    height, width = frame.shape[:2]
    return make(EFFECT, width, height, fps=fps).apply(frame, {**DEFAULTS, **values}, FrameInfo(0, seconds))


def noise(width=WIDTH, height=HEIGHT, seed=1):
    return np.random.default_rng(seed).random((height, width, 3))


def square(frame, half=45):
    """The square of the frame about the centre point, 2 * half + 1 pixels a side."""
    return frame[CY - half : CY + half + 1, CX - half : CX + half + 1]


def test_the_kept_wedge_is_the_input_and_its_mirror_images_show_the_same_pixel():
    picture = noise()
    # Eight wedges with the kept one from -90 to -45 degrees: its lines are the upright line above the centre and the
    # diagonal up and to the right, so both mirror images of a pixel are pixels.
    out = drawn(picture, kaleido=1.0, segments=8.0, angle=-67.5)
    for dx, dy in [(3, -40), (10, -30), (20, -45), (1, -2)]:
        want = picture[CY + dy, CX + dx]
        assert np.array_equal(out[CY + dy, CX + dx], want), (dx, dy)
        # Across the upright line, and across the diagonal.
        assert np.abs(out[CY + dy, CX - dx] - want).max() < 1e-9, (dx, dy)
        assert np.abs(out[CY - dx, CX - dy] - want).max() < 1e-9, (dx, dy)
    # A pixel in no kept wedge is not the input's.
    assert np.abs(out[CY + 30, CX - 10] - picture[CY + 30, CX - 10]).max() > 1e-3


@pytest.mark.parametrize("segments, quarters", [(4.0, 2), (8.0, 1), (16.0, 1)])
def test_the_picture_is_the_same_turned_by_720_over_segments_degrees(segments, quarters):
    # 180 degrees for 4 wedges, 90 for 8; 16 repeat every 45 degrees, so also every 90. Turned by whole quarters,
    # pixels land on pixels. The square about the centre stays inside the frame.
    picture = noise()
    out = drawn(picture, kaleido=1.0, segments=segments, angle=-90.0)
    assert np.abs(np.rot90(square(out), quarters) - square(out)).max() < 1e-9
    assert np.abs(np.rot90(square(picture), quarters) - square(picture)).max() > 0.5
    if segments == 4.0:
        # Four wedges are not the same turned by a quarter, half their repeat.
        assert np.abs(np.rot90(square(out), 1) - square(out)).max() > 0.1


def test_segments_is_read_as_the_nearest_even_whole_number():
    assert [wedges(s) for s in (4.0, 4.9, 5.0, 6.4, 7.0, 8.9, 9.0, 16.0)] == [4, 4, 6, 6, 8, 8, 10, 16]
    picture = noise()
    assert np.array_equal(drawn(picture, kaleido=1.0, segments=7.2), drawn(picture, kaleido=1.0, segments=8.0))


def test_spin_turns_the_pattern_clockwise_and_repeats_it():
    picture = noise()
    values = {"kaleido": 1.0, "segments": 4.0, "spin": 30.0}
    start = drawn(picture, fps=24.0, seconds=0.0, **values)
    # Four wedges repeat every 180 degrees; at 30 degrees a second that is 6 seconds.
    for seconds in (1.3, 2.0):
        a = drawn(picture, fps=24.0, seconds=seconds, **values)
        b = drawn(picture, fps=24.0, seconds=seconds + 720.0 / (4 * 30.0), **values)
        assert np.abs(a - b).max() < 1e-9, seconds
    # After 3 seconds it has turned 90 degrees clockwise on the screen: what stood at (dx, dy) from the centre now
    # stands at (-dy, dx).
    turned = drawn(picture, fps=24.0, seconds=3.0, **values)
    assert np.abs(np.rot90(square(start), -1) - square(turned)).max() < 1e-9
    assert np.abs(square(start) - square(turned)).max() > 0.5
    # A still picture is the pattern at 0 seconds.
    assert np.array_equal(drawn(picture, seconds=3.0, **values), start)


def test_core_leaves_the_centre_to_the_scene():
    picture = noise()
    whole = drawn(picture, kaleido=1.0)
    out = drawn(picture, kaleido=1.0, core=0.2)        # 0.2 of the fitted height, 101 pixels: 20.2 pixels
    # Between, the kaleidoscope is mixed in, in linear light, by a smooth step of the distance over 20.2 pixels.
    for dx, dy in [(-1, 1), (-1, 10), (7, -12)]:
        s = np.hypot(dx, dy) / 20.2
        weight = s * s * (3 - 2 * s)
        here = (CY + dy, CX + dx)
        mixed = srgb_to_linear(picture[here]) * (1 - weight) + srgb_to_linear(whole[here]) * weight
        assert np.abs(srgb_to_linear(out[here]) - mixed).max() < 1e-9, (dx, dy)
        assert np.abs(whole[here] - picture[here]).max() > 1e-3, (dx, dy)
    # From 20.2 pixels out it is the kaleidoscope alone.
    assert np.array_equal(out[CY + 30, CX - 10], whole[CY + 30, CX - 10])


def test_it_reads_the_upright_folds_result():
    picture = noise()
    folded = drawn(picture, amount=1.0, reach=2.0, four=1.0)
    both = drawn(picture, amount=1.0, reach=2.0, four=1.0, kaleido=1.0, angle=-67.5)
    alone = drawn(folded, kaleido=1.0, angle=-67.5)
    assert np.abs(both - alone).max() < 1e-6
    assert np.abs(both - drawn(picture, kaleido=1.0, angle=-67.5)).max() > 0.1


def test_odd_and_thin_shapes_come_back_finite():
    for shape in [(1, 1), (1, 17), (17, 1), (3, 5)]:
        frame = noise(shape[1], shape[0], seed=5)
        for kx in (0.0, 0.5, 1.0):
            out = drawn(frame, fps=24.0, seconds=0.3, kaleido=1.0, segments=16.0, spin=30.0, kx=kx, core=0.5)
            assert out.shape == frame.shape and np.isfinite(out).all() and out.min() >= 0 and out.max() <= 1


def test_off_it_returns_the_very_array():
    frame = noise()
    assert drawn(frame, kaleido=0.0, spin=30.0, segments=16.0) is frame


@pytest.mark.parametrize("clip", ["pan", "disc"])
def test_the_kaleidoscope_at_the_top_of_its_ranges_adds_no_flashing(clip):
    fps = 24.0
    inputs = pan()[:96] if clip == "pan" else synth.disc()
    profile = parse_profile(profile_data(use("scene-mirroring", kaleido=[[0, 0], [1, 1]], segments=[[0, 16], [1, 16]],
                                             spin=[[0, 30], [1, 30]])))
    outputs = list(render(inputs, profile, 1.0, fps=fps))
    assert any(not np.array_equal(a, b) for a, b in zip(inputs, outputs)), "the clip was not changed"
    before, after = measure(inputs, fps), measure(outputs, fps)
    print(clip, "worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after")
    assert after.worst_block <= before.worst_block + 1 and after.worst_block < 2.5, (before, after)
