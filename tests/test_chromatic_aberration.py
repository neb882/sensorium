"""Chromatic aberration: the numbers behind its one-line summary.

Among them, a clear middle (`clear`, FX-21): near the centre a pixel is the input's exactly, far from it the fringe is
as without `clear`, and between them the two are mixed in linear light. At the end, that a picture taken upright is fringed
as the same picture taken wide (FX-108)."""

import math

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.colour import srgb_to_linear
from sensorium.effects import get_effect
from sensorium.effects.chromatic_aberration import fade_in
from sensorium.effects.nystagmus import span
from sensorium.warp import FEATHER, grid, inside, sample

EFFECT = get_effect("chromatic-aberration")


def fringed(frame, spread, outward=1.0, angle=0.0, clear=0.0):
    height, width = frame.shape[:2]
    values = {"spread": spread, "outward": outward, "angle": angle, "clear": clear}
    return make(EFFECT, width, height).apply(frame, values, INFO)


def floats(picture):
    return picture.astype(np.float64) / 255.0


def one_pixel(height=200, width=400, x=200, y=100):
    frame = np.zeros((height, width, 3))
    frame[y, x] = 1.0
    return frame, x, y


def spot(out, channel):
    """The light and the centre (x, y) of one channel of a render of one white pixel."""
    light = srgb_to_linear(out)[..., channel]
    ys, xs = np.mgrid[0 : out.shape[0], 0 : out.shape[1]]
    total = light.sum()
    return total, np.array([(light * xs).sum() / total, (light * ys).sum() / total])


def test_the_green_channel_is_the_inputs_own_at_any_setting():
    rng = np.random.default_rng(1)
    for frame in (rng.random((60, 80, 3)), floats(synth.scene()), floats(synth.chart())):
        for spread in (0.001, 0.02, 0.05):
            for outward in (0.0, 0.4, 1.0):
                for angle in (-90.0, -30.0, 0.0, 45.0, 90.0):
                    out = fringed(frame, spread, outward, angle)
                    assert np.array_equal(out[..., 1], frame[..., 1]), (spread, outward, angle)


def test_a_flat_grey_frame_comes_back_unchanged_at_any_setting():
    for grey in (0.0, 0.2, 0.5, 1.0):
        frame = np.full((60, 80, 3), grey)
        for spread in (0.001, 0.02, 0.05):
            for outward in (0.0, 0.4, 1.0):
                for angle in (-90.0, -30.0, 0.0, 45.0, 90.0):
                    out = fringed(frame, spread, outward, angle)
                    assert np.allclose(out, frame, atol=1e-9, rtol=0), (grey, spread, outward, angle)


def test_a_spread_of_zero_gives_the_frame_itself():
    frame = floats(synth.scene())
    assert fringed(frame, 0.0, 0.3, 30.0) is frame


def test_it_does_not_flash():
    assert EFFECT.flicker is False


@pytest.mark.parametrize("angle", [0.0, 90.0, 30.0])
def test_with_no_outward_a_white_pixel_becomes_a_red_a_green_and_a_blue_spot(angle):
    # A frame wider than it is tall, so that a distance set from the width instead of the height would show.
    frame, x0, y0 = one_pixel()
    spread = 0.037
    out = fringed(frame, spread, 0.0, angle)
    wanted = spread * frame.shape[0]
    direction = np.array([math.cos(math.radians(angle)), math.sin(math.radians(angle))])
    centre = np.array([x0, y0], dtype=float)
    (red_light, red), (green_light, green), (blue_light, blue) = (spot(out, c) for c in (0, 1, 2))
    assert np.allclose([red_light, green_light, blue_light], 1.0, atol=1e-9)
    assert np.linalg.norm(green - centre) <= 0.05, "the green spot stays where the pixel was"
    for other in (red, blue):
        assert abs(np.linalg.norm(other - green) - wanted) <= 0.05, (other, green, wanted)
    # On opposite sides, on the line the angle gives: the red toward the angle, the blue away from it.
    assert np.linalg.norm((red - green) - wanted * direction) <= 0.05, (red, green)
    assert np.linalg.norm((blue - green) + wanted * direction) <= 0.05, (blue, green)


def test_with_outward_at_one_a_pixel_at_the_centre_stays_white():
    frame, x0, y0 = one_pixel(height=201, width=401, x=200, y=100)  # an odd size has a pixel at its centre
    out = fringed(frame, 0.05, 1.0, 40.0)
    assert np.allclose(out[y0, x0], 1.0, atol=1e-9)
    for channel in (0, 1, 2):
        assert np.linalg.norm(spot(out, channel)[1] - [x0, y0]) <= 0.05, channel


@pytest.mark.parametrize("angle", [0.0, 60.0], ids=["angle 0", "angle 60 (unused)"])
@pytest.mark.parametrize("where", [(360, 170), (40, 20), (330, 40), (250, 100), (200, 20)])
def test_with_outward_at_one_a_pixel_splits_by_its_share_of_the_distance_to_a_corner(angle, where):
    height, width = 201, 401
    frame, x0, y0 = one_pixel(height=height, width=width, x=where[0], y=where[1])
    spread = 0.05
    out = fringed(frame, spread, 1.0, angle)
    centre = np.array([(width - 1) / 2, (height - 1) / 2])
    pixel = np.array([x0, y0], dtype=float)
    away = pixel - centre
    corner = math.hypot(width - 1, height - 1) / 2
    share = np.linalg.norm(away) / corner
    wanted = spread * height * share
    (_, red), (_, green), (_, blue) = (spot(out, c) for c in (0, 1, 2))
    assert np.linalg.norm(green - pixel) <= 0.05
    assert abs(np.linalg.norm(red - green) - wanted) <= 0.1, (np.linalg.norm(red - green), wanted)
    assert abs(np.linalg.norm(blue - green) - wanted) <= 0.1, (np.linalg.norm(blue - green), wanted)
    # The red lies away from the centre and the blue toward it, all on one line through the centre.
    unit = away / np.linalg.norm(away)
    assert np.linalg.norm((red - green) - wanted * unit) <= 0.1, (red, green)
    assert np.linalg.norm((blue - green) + wanted * unit) <= 0.1, (blue, green)
    for other in (red, blue):
        cross = (other - centre)[0] * unit[1] - (other - centre)[1] * unit[0]
        assert abs(cross) <= 0.1


def test_with_outward_half_the_shift_is_the_mix_of_the_even_part_and_the_growing_part():
    height, width = 201, 401
    spread, outward = 0.04, 0.5
    # At the centre only the even part moves the copies, by its half of the spread.
    frame, x0, y0 = one_pixel(height=height, width=width, x=200, y=100)
    out = fringed(frame, spread, outward, 0.0)
    (_, red), (_, green), (_, blue) = (spot(out, c) for c in (0, 1, 2))
    assert np.linalg.norm((red - green) - [spread * height * (1 - outward), 0.0]) <= 0.05
    assert np.linalg.norm((blue - green) + [spread * height * (1 - outward), 0.0]) <= 0.05
    # Near a corner both parts add: the even part's share and the growing part's share of the spread.
    frame, x0, y0 = one_pixel(height=height, width=width, x=380, y=180)
    out = fringed(frame, spread, outward, 0.0)
    (_, red), (_, green), (_, blue) = (spot(out, c) for c in (0, 1, 2))
    away = np.array([x0 - 200.0, y0 - 100.0])
    share = away / (math.hypot(width - 1, height - 1) / 2)
    wanted = spread * height * (outward * share + (1 - outward) * np.array([1.0, 0.0]))
    assert np.linalg.norm((red - green) - wanted) <= 0.15, (red - green, wanted)
    assert np.linalg.norm((blue - green) + wanted) <= 0.15, (blue - green, wanted)


@pytest.mark.parametrize("angle", [0.0, 90.0, 30.0])
def test_it_keeps_the_light_of_red_and_blue_when_the_border_is_one_colour(angle):
    rng = np.random.default_rng(3)
    frame = np.empty((100, 140, 3))
    frame[:] = [0.9, 0.3, 0.1]
    frame[30:70, 40:100] = rng.random((40, 60, 3))
    for spread in (0.02, 0.05):
        out = fringed(frame, spread, 0.0, angle)
        before = srgb_to_linear(frame).mean(axis=(0, 1))
        after = srgb_to_linear(out).mean(axis=(0, 1))
        assert np.allclose(after[[0, 2]], before[[0, 2]], atol=1e-6, rtol=0), (spread, before, after)
        assert not np.allclose(out, frame, atol=1e-3), "the frame was not fringed at all"


def test_a_shift_of_half_a_pixel_moves_the_red_spot_by_half_a_pixel_and_is_not_rounded():
    frame, x0, y0 = one_pixel(height=100, width=200, x=100, y=50)
    out = fringed(frame, 0.5 / 100, 0.0, 0.0)  # the red copy half a pixel from the green
    red = srgb_to_linear(out)[..., 0]
    lit = np.argwhere(red > 1e-6)
    assert len(lit) == 2, lit
    assert red.max() < 0.99, "a rounded shift would leave all the light on one pixel"
    assert np.allclose(sorted(red[tuple(lit.T)]), [0.5, 0.5], atol=1e-9), sorted(red[tuple(lit.T)])
    assert abs(spot(out, 0)[1][0] - (x0 + 0.5)) <= 1e-9
    assert abs(spot(out, 1)[1][0] - x0) <= 1e-9


def test_the_same_spread_looks_the_same_at_two_sizes():
    # The scene drawn at two sizes already differs by 2.4 levels, with no effect at all (the same reduction,
    # measured below), so the check is on what the effect changes: the change at 384 high, reduced, against the
    # change at 192 high.
    small = floats(synth.scene())  # 192 high
    large = floats(synth.scene(512, 384))

    def reduced(picture):
        return picture.reshape(192, 2, 256, 2, 3).mean(axis=(1, 3))

    assert np.abs(small - reduced(large)).mean() * 255 > 2, "the two scenes agree by themselves; compare them plainly"
    for spread, outward in ((0.01, 1.0), (0.02, 1.0), (0.02, 0.0), (0.02, 0.5)):
        change_small = fringed(small, spread, outward, 20.0) - small
        change_large = reduced(fringed(large, spread, outward, 20.0)) - reduced(large)
        levels = np.abs(change_small - change_large).mean() * 255
        assert levels < 2, (spread, outward, levels)
        assert np.abs(change_small).mean() * 255 > 1, "the effect changed almost nothing, so the check says little"
    # Without the fraction of the height the two would differ: the same number of pixels at both sizes.
    wrong = reduced(fringed(large, 0.02 * 192 / 384, 1.0, 20.0)) - reduced(large)
    assert np.abs((fringed(small, 0.02, 1.0, 20.0) - small) - wrong).mean() * 255 > 2


def test_a_bright_line_at_the_edge_is_not_smeared_into_a_band():
    # As for double vision: a channel shifted past the edge drops back to the input's own channel there (FX-38;
    # until then it was filled from a mirror of the picture), and is not filled by repeating the edge pixel.
    frame = np.zeros((60, 120, 3))
    frame[:, 0] = 1.0
    out = make(EFFECT, 120, 60).apply(frame, {"spread": 0.05, "outward": 0.0, "angle": 0.0, "clear": 0.0}, INFO)
    shift = int(0.05 * 60)  # 3 pixels
    assert out[:, 1:shift, 0].max() < 1e-9 and out[:, 1:shift, 2].max() < 1e-9, "red or blue was smeared in from the edge"


# ---- a clear middle (FX-21) ----


def todays_fringes(frame, spread, outward, angle):
    """The effect as it was before `clear` was added, kept here to compare with, with the frame's edge of FX-38: where
    a channel's read lies beyond the frame its fringe drops out, mixed back to the input's own channel."""
    height, width = frame.shape[:2]
    reach = spread * height
    radians = math.radians(angle)
    even_x = (1.0 - outward) * reach * math.cos(radians)
    even_y = (1.0 - outward) * reach * math.sin(radians)
    cx, cy = (width - 1) / 2.0, (height - 1) / 2.0
    corner = max(math.hypot(width - 1, height - 1) / 2.0, 1.0)
    grow = outward * reach / corner
    x, y = grid(height, width)
    out = frame.copy()
    feather = max(FEATHER * span(height, width), 1.0)
    for channel, sign, scale in ((0, -1.0, 1.0 + grow), (2, 1.0, 1.0 - grow)):
        px, py = (x - cx + sign * even_x) / scale + cx, (y - cy + sign * even_y) / scale + cy
        shifted = EFFECT.read(frame[..., channel], px, py)
        out[..., channel] = fade_in(frame[..., channel], shifted, inside(px, py, height, width, feather))
    return out


def test_a_clear_of_zero_is_the_effect_as_it_was_bit_for_bit():
    frame = np.random.default_rng(4).random((90, 140, 3))
    for spread, outward, angle in ((0.02, 1.0, 0.0), (0.03, 0.4, 40.0), (0.05, 0.0, -60.0)):
        assert np.array_equal(fringed(frame, spread, outward, angle, clear=0.0), todays_fringes(frame, spread, outward, angle))
        assert not np.array_equal(fringed(frame, spread, outward, angle, clear=0.1), todays_fringes(frame, spread, outward, angle))


@pytest.mark.parametrize("shape", [(90, 140), (140, 90), (120, 120)])
@pytest.mark.parametrize("outward", [0.0, 1.0])
def test_a_clear_middle_keeps_the_input_exactly_near_the_centre_and_is_whole_far_out(shape, outward):
    height, width = shape
    frame = np.random.default_rng(6).random((height, width, 3))
    side = min(float(min(shape)), 9.0 * max(shape) / 16.0)  # the fitted height of the picture laid wide (FX-108)
    x, y = grid(height, width)
    distance = np.hypot(x - (width - 1) / 2.0, y - (height - 1) / 2.0)
    plain = fringed(frame, 0.05, outward, 20.0)
    cleared = fringed(frame, 0.05, outward, 20.0, clear=0.33)
    near = distance <= 0.3 * side
    far = distance >= 0.6 * side
    assert near.sum() > 100 and far.sum() > 100
    assert np.array_equal(cleared[near], frame[near]), "a pixel within 0.3 of the fitted height was changed"
    assert not np.array_equal(plain[near], frame[near]), "the fringes reach the middle without a clear middle, so the check says little"
    assert np.allclose(cleared[far], plain[far], atol=1e-12, rtol=0), "far from the centre the fringe is not as strong as before"
    assert np.array_equal(cleared[..., 1], frame[..., 1])
    between = ~near & ~far
    assert not np.array_equal(cleared[between], plain[between]) and not np.array_equal(cleared[between], frame[between])
    # Between them the input and the fringe are mixed in linear light by the smooth step of the distance.
    t = np.clip((distance - 0.33 * side) / (0.25 * side), 0.0, 1.0)
    weight = (t * t * (3.0 - 2.0 * t))[..., None]
    mixed = srgb_to_linear(frame) + weight * (srgb_to_linear(plain) - srgb_to_linear(frame))
    assert np.allclose(srgb_to_linear(cleared)[between][..., [0, 2]], mixed[between][..., [0, 2]], atol=1e-9, rtol=0)


# ---- either way up (FX-108) ----


def turned(picture):
    """The picture with its rows and columns changed about."""
    return picture.transpose(1, 0, 2)


@pytest.mark.parametrize("clear", [0.0, 0.33])
@pytest.mark.parametrize("outward", [0.0, 1.0])
def test_an_upright_picture_is_fringed_as_the_same_picture_taken_wide(outward, clear):
    # With rows and columns changed about, the direction `angle` becomes 90 less `angle`. The edges are compared too.
    wide = np.random.default_rng(8).random((360, 640, 3))
    for angle in (0.0, 30.0, 45.0, 70.0, 90.0):
        across = fringed(wide, 0.03, outward, angle, clear)
        upright = fringed(turned(wide), 0.03, outward, 90.0 - angle, clear)
        levels = np.abs(turned(upright) - across).max() * 255
        assert levels <= 1.0, (angle, levels)
        assert np.abs(across - wide).max() * 255 > 20, "the effect changed almost nothing, so the check says little"
