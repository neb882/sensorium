"""Recursion (FX-28): the frame shown again inside itself as a tunnel of nested copies, each smaller, turned and darker.

Where a copy puts a pixel and a dot, how dark the centre of a flat frame is, two sizes, that the tunnel loops without a
jump, the feathered edge (FX-34), and that it adds no flashing to a pan of the photograph or to the disc at the top of
its ranges, feathered or not.
"""

import numpy as np
import pytest

from conftest import INFO, make, profile_data, use
from sensorium import synth
from sensorium.colour import srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.flash import measure
from sensorium.profile import parse_profile
from sensorium.render import render
from test_visual_acuity_enhancement import pan

EFFECT = get_effect("recursion")
DEFAULTS = {p.name: p.default for p in EFFECT.params}
# A frame of 201 by 101 puts the centre point on a pixel, (100, 50), and a fifth of the width, 40 pixels, on whole pixels.
WIDTH, HEIGHT = 201, 101
CX, CY = 100, 50
PLAIN = {"amount": 1.0, "copies": 2.0, "scale": 0.5, "turn": 0.0, "fade": 1.0}


def drawn(frame, fps=None, seconds=0.0, **values):
    """The frame through the effect: a still picture (phase 0) unless `fps` is given."""
    height, width = frame.shape[:2]
    return make(EFFECT, width, height, fps=fps).apply(frame, {**DEFAULTS, **values}, FrameInfo(0, seconds))


def dot(x, y, width=WIDTH, height=HEIGHT):
    """A black frame with one white pixel."""
    frame = np.zeros((height, width, 3))
    frame[y, x] = 1.0
    return frame


def light_centre(out, near, reach=6):
    """The centre of the light of a frame within `reach` pixels of `near`, (x, y) in pixels."""
    weight = srgb_to_linear(out)[..., 1]
    ys, xs = np.mgrid[0 : out.shape[0], 0 : out.shape[1]]
    weight = np.where((abs(xs - near[0]) <= reach) & (abs(ys - near[1]) <= reach), weight, 0.0)
    return np.array([(weight * xs).sum() / weight.sum(), (weight * ys).sum() / weight.sum()])


def test_a_pixel_a_fifth_of_the_width_from_the_centre_shows_the_frame_two_fifths_from_it():
    # At scale 0.5 the deepest copy, copy 1, is the frame at half size: the pixel 40 to the right of the centre shows
    # the frame 80 to the right of it, and so on along the row.
    picture = np.random.default_rng(2).random((HEIGHT, WIDTH, 3))
    out = drawn(picture, **PLAIN)
    assert np.allclose(out[CY, CX + 40], picture[CY, CX + 80], atol=1e-9), (out[CY, CX + 40], picture[CY, CX + 80])
    assert np.allclose(out[CY, CX - 40], picture[CY, CX - 80], atol=1e-9)
    assert np.allclose(out[CY + 20, CX], picture[CY + 40, CX], atol=1e-9)
    # A pixel outside copy 1 shows copy 0, the frame itself.
    assert np.allclose(out[CY, CX + 60], picture[CY, CX + 60], atol=1e-9)


def test_turn_90_turns_the_copy_a_quarter_clockwise():
    # A dot 40 to the right of the centre. Copy 1 is the frame at half size turned 90 degrees clockwise on the screen,
    # so it puts the dot 20 below the centre; copy 0, the frame itself, still shows it where it was.
    out = drawn(dot(CX + 40, CY), **{**PLAIN, "turn": 90.0})
    assert np.allclose(light_centre(out, (CX, CY + 20)), (CX, CY + 20), atol=0.05), light_centre(out, (CX, CY + 20))
    assert out[CY, CX + 40].max() == pytest.approx(1.0)
    assert out[CY, CX + 20].max() < 0.01, "the copy was not turned"
    # Turned the other way, the dot goes above the centre.
    out = drawn(dot(CX + 40, CY), **{**PLAIN, "turn": -90.0})
    assert np.allclose(light_centre(out, (CX, CY - 20)), (CX, CY - 20), atol=0.05)


@pytest.mark.parametrize("copies", [2, 3, 16])
def test_fade_darkens_the_centre_of_a_flat_frame_by_the_deepest_copys_factor(copies):
    grey = np.full((HEIGHT, WIDTH, 3), 0.6)
    out = drawn(grey, **{**PLAIN, "copies": float(copies), "scale": 0.93, "fade": 0.5})
    want = srgb_to_linear(grey[CY, CX]) * 0.5 ** (copies - 1)
    assert np.allclose(srgb_to_linear(out[CY, CX]), want, rtol=1e-9), (srgb_to_linear(out[CY, CX]), want)
    # A corner lies in copy 0 alone, which is not darkened.
    assert np.allclose(out[0, 0], grey[0, 0], atol=1e-9)


def test_a_fractional_count_lays_the_deepest_copy_by_its_part():
    grey = np.full((HEIGHT, WIDTH, 3), 0.6)
    out = drawn(grey, **{**PLAIN, "copies": 2.25, "scale": 0.93, "fade": 0.5})
    # Copies 0 and 1 whole and copy 2 by a quarter: 0.5 * 0.75 + 0.25 * 0.25 of the light.
    want = srgb_to_linear(grey[CY, CX]) * (0.5 * 0.75 + 0.25 * 0.25)
    assert np.allclose(srgb_to_linear(out[CY, CX]), want, rtol=1e-9)


def test_the_tunnel_loops_without_a_jump():
    picture = synth.scene()[::4, ::4] / 255.0
    values = {"amount": 1.0, "pull": 0.4}
    # A whole step later is the same picture.
    first = drawn(picture, fps=24.0, seconds=0.7, **values)
    again = drawn(picture, fps=24.0, seconds=0.7 + 1 / 0.4, **values)
    assert np.abs(first - again).max() < 1e-9
    # And the last moment of a step is the first moment of the next: the deepest copy has faded out as it shrank.
    start = drawn(picture, fps=24.0, seconds=0.0, **values)
    end = drawn(picture, fps=24.0, seconds=1 / 0.4 - 1e-7, **values)
    assert np.abs(start - end).max() < 1e-4, np.abs(start - end).max()
    # Half a step on, the copies have moved.
    middle = drawn(picture, fps=24.0, seconds=0.5 / 0.4, **values)
    assert np.abs(start - middle).max() > 0.1


def test_a_feathered_copy_is_whole_inside_and_fades_to_nothing_at_its_edge_with_rounded_corners():
    picture = np.random.default_rng(2).random((HEIGHT, WIDTH, 3))
    out = drawn(picture, **PLAIN, feather=0.1)
    # Copy 1 is whole more than a tenth of the way in from its edge: the pixel a fifth of the width from the centre
    # (four fifths of the way to copy 1's edge) shows the frame two fifths from it.
    assert np.allclose(out[CY, CX + 40], picture[CY, CX + 80], atol=1e-9)
    assert np.allclose(out[CY + 20, CX], picture[CY + 40, CX], atol=1e-9)
    # On copy 1's edge, and outside it, the pixel shows the frame itself.
    assert np.allclose(out[CY, CX + 50], picture[CY, CX + 50], atol=1e-9)
    assert np.allclose(out[CY, CX + 60], picture[CY, CX + 60], atol=1e-9)
    # A flat grey frame darkened by half in copy 1: whole copies step at their edges, feathered ones do not.
    grey = np.full((HEIGHT, WIDTH, 3), 0.6)
    hard = srgb_to_linear(drawn(grey, **{**PLAIN, "fade": 0.5}))[..., 0]
    soft = srgb_to_linear(drawn(grey, **{**PLAIN, "fade": 0.5, "feather": 0.3}))[..., 0]
    step = lambda light: max(np.abs(np.diff(light, axis=0)).max(), np.abs(np.diff(light, axis=1)).max())  # noqa: E731
    assert step(hard) > 0.1 and step(soft) < step(hard) / 5, (step(hard), step(soft))
    # The corner is rounded: at 0.97 of the way out along both the width and the height copy 1 has faded out, while
    # at 0.97 of the way out along the width alone something of it still shows.
    dark = srgb_to_linear(grey[0, 0])[0] - soft
    assert dark[CY - 24, CX - 48] == pytest.approx(0.0, abs=1e-12) and dark[CY, CX - 48] > 0.001, (
        dark[CY - 24, CX - 48], dark[CY, CX - 48])


@pytest.mark.parametrize("feather", [0.3, 1.0])
def test_a_feathered_tunnel_loops_without_a_jump(feather):
    # A feathered copy does not cover the frame, so the outermost copy is laid by its part, the phase: the copy one
    # step outside the frame is not there at the first moment of a step, as it is not at the last moment of the one
    # before it.
    picture = synth.scene()[::4, ::4] / 255.0
    values = {"amount": 1.0, "pull": 0.4, "feather": feather}
    start = drawn(picture, fps=24.0, seconds=0.0, **values)
    end = drawn(picture, fps=24.0, seconds=1 / 0.4 - 1e-7, **values)
    assert np.abs(start - end).max() < 1e-4, np.abs(start - end).max()
    middle = drawn(picture, fps=24.0, seconds=0.5 / 0.4, **values)
    assert np.abs(start - middle).max() > 0.05


def test_a_still_picture_is_the_tunnel_at_phase_0():
    picture = synth.scene()[::4, ::4] / 255.0
    assert np.array_equal(drawn(picture, seconds=3.3, amount=1.0), drawn(picture, fps=24.0, seconds=0.0, amount=1.0))


def test_two_sizes_put_a_dot_at_the_same_part_of_the_frame():
    values = {**PLAIN, "copies": 3.0, "scale": 0.7, "turn": 25.0, "x": 0.4, "y": 0.6}
    found = []
    for width, height in [(161, 91), (321, 181)]:
        across, down = width - 1, height - 1
        x, y = round(0.75 * across), round(height / 3)
        # Copy 2 is the frame at 0.7 ** 2 of its size turned 50 degrees clockwise about the centre point, (0.4, 0.6).
        cx, cy = 0.4 * across, 0.6 * down
        a = np.radians(50.0)
        ox, oy = 0.49 * (x - cx), 0.49 * (y - cy)
        want = (cx + ox * np.cos(a) - oy * np.sin(a), cy + ox * np.sin(a) + oy * np.cos(a))
        # A soft blob, not one pixel: a copy at half size reads every other pixel and could miss a single one.
        ys, xs = np.mgrid[0:height, 0:width]
        blob = np.exp(-((xs - x) ** 2 + (ys - y) ** 2) / (2 * (across / 80) ** 2))
        picture = np.repeat(blob[..., None], 3, axis=2)
        got = light_centre(drawn(picture, **values), want, reach=across // 16)
        assert np.allclose(got, want, atol=0.1), (got, want)
        found.append(got / (across, down))
    assert np.allclose(found[0], found[1], atol=0.003), found


def test_off_it_returns_the_very_array():
    frame = np.random.default_rng(1).random((20, 30, 3))
    assert drawn(frame, amount=0.0) is frame
    assert drawn(frame, amount=0.0, fps=24.0, seconds=1.3, turn=-15.0) is frame


def test_odd_and_thin_shapes_come_back_finite():
    for shape in [(1, 1), (1, 17), (17, 1), (3, 5)]:
        frame = np.random.default_rng(5).random((*shape, 3))
        out = drawn(frame, fps=24.0, seconds=0.3, amount=1.0, copies=24.0, scale=0.8, turn=15.0, fade=0.6)
        assert out.shape == frame.shape and np.isfinite(out).all() and out.min() >= 0 and out.max() <= 1


@pytest.mark.parametrize("feather", [0.0, 0.3])
@pytest.mark.parametrize("clip", ["pan", "disc"])
def test_the_tunnel_at_the_top_of_its_ranges_adds_no_flashing(clip, feather):
    fps = 24.0
    inputs = pan()[:96] if clip == "pan" else synth.disc()
    profile = parse_profile(profile_data(use("recursion", amount=[[0, 0], [1, 1]], pull=[[0, 1.5], [1, 1.5]],
                                             fade=[[0, 0.6], [1, 0.6]], feather=[[0, feather], [1, feather]])))
    outputs = list(render(inputs, profile, 1.0, fps=fps))
    assert any(not np.array_equal(a, b) for a, b in zip(inputs, outputs)), "the clip was not changed"
    before, after = measure(inputs, fps), measure(outputs, fps)
    print(clip, feather, "worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after")
    assert after.worst_block <= before.worst_block + 1 and after.worst_block < 2.5, (before, after)
