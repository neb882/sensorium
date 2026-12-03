"""Visual acuity suppression: the numbers behind its one-line summary."""

import json
import math

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import get_effect
from sensorium.effects.stepped_copies import place_weight
from sensorium.effects.visual_acuity_suppression import blur_axis, blur_line, gaussian_kernel
from sensorium.flash import measure
from sensorium.profile import load_profile
from sensorium.render import render

EFFECT = get_effect("visual-acuity-suppression")
DEFAULTS = {"across": 1.0, "angle": 90.0, "place": 0.0}


def size(blur):
    """The standard deviation, as a part of the height, that the parameter `blur` asks for: written out here from
    the effect's text (FX-38) and not taken from the code under test."""
    return 0.05 * (math.expm1(3.5 * blur / 0.05) / math.expm1(3.5))


def setting(part):
    """The parameter `blur` that asks for a standard deviation of `part` of the height: `size` turned round."""
    return 0.05 / 3.5 * math.log1p(part / 0.05 * math.expm1(3.5))


def blurred(frame, part, **params):
    """The frame blurred with a standard deviation of `part` of its height (to within a rounding: the parameter
    that asks for it is `setting(part)`)."""
    height, width = frame.shape[:2]
    return make(EFFECT, width, height).apply(frame, {"blur": setting(part), **DEFAULTS, **params}, INFO)


def floats(picture):
    return picture.astype(np.float64) / 255.0


def roughness(frame):
    """The mean absolute difference between neighbouring pixels, sideways and downward."""
    return (np.abs(np.diff(frame, axis=1)).mean() + np.abs(np.diff(frame, axis=0)).mean()) / 2


@pytest.mark.parametrize("blur", [0.001, 0.005, 0.02, 0.05])
@pytest.mark.parametrize("grey", [0.0, 0.2, 0.5, 1.0])
def test_a_flat_grey_frame_comes_back_unchanged(blur, grey):
    frame = np.full((60, 80, 3), grey)
    assert np.allclose(blurred(frame, blur), frame, atol=1e-9, rtol=0)


def test_it_keeps_the_light_when_the_border_is_one_colour():
    # The mean is kept to the extent that the weights sum to 1 and the edge pixels are repeated outward. A
    # border wider than the blur's reach lets the repeated edge add nothing of its own.
    rng = np.random.default_rng(3)
    frame = np.empty((100, 140, 3))
    frame[:] = [0.9, 0.3, 0.1]
    frame[30:70, 40:100] = rng.random((40, 60, 3))
    for blur in (0.005, 0.02, 0.05):
        out = blurred(frame, blur)
        before = srgb_to_linear(frame).mean(axis=(0, 1))
        after = srgb_to_linear(out).mean(axis=(0, 1))
        assert np.allclose(after, before, atol=1e-6, rtol=0), blur
        assert not np.allclose(out, frame, atol=1e-3), "the frame was not blurred at all"


def test_the_blur_mixes_light_and_not_the_encoded_numbers():
    # Half black, half white: where the two meet, mixing light gives a brighter middle than mixing the numbers.
    frame = np.zeros((40, 80, 3))
    frame[:, 40:] = 1.0
    middle = blurred(frame, 0.05)[20, 39:41].mean()
    assert middle > 0.7, "the middle of an edge between black and white is the mean of the encoded numbers"


def test_the_edges_of_the_frame_do_not_darken():
    frame = np.full((50, 70, 3), 0.8)
    out = blurred(frame, 0.05)
    assert np.allclose(out, 0.8, atol=1e-9)
    ramp = np.repeat(np.linspace(0.2, 0.9, 70)[None, :, None], 50, axis=0).repeat(3, axis=2)
    out = blurred(ramp, 0.02)
    # Repeating the edge pulls the first and last columns toward the inside, and no darker than the ramp's ends.
    assert out[:, 0].min() >= 0.2 - 1e-9 and out[:, -1].max() <= 0.9 + 1e-9
    assert out[:, 0].min() > 0.2 and out[:, -1].max() < 0.9


def test_more_blur_leaves_less_difference_between_neighbours():
    frame = floats(synth.scene())
    levels = [roughness(frame)] + [roughness(blurred(frame, blur)) for blur in (0.005, 0.01, 0.02, 0.04)]
    assert all(later < earlier for earlier, later in zip(levels, levels[1:])), levels
    assert levels[-1] < levels[0] / 4, levels


@pytest.mark.parametrize("blur", [0.01, 0.02, 0.04])
def test_a_white_pixel_on_black_spreads_to_a_spot_of_the_set_width(blur):
    # A wide frame, so that a blur set from the width instead of the height would show.
    height, width = 241, 401
    frame = np.zeros((height, width, 3))
    frame[height // 2, width // 2] = 1.0
    spot = srgb_to_linear(blurred(frame, blur))[..., 1]
    spot = spot / spot.sum()
    wanted = blur * height
    for along, centre, name in ((spot.sum(axis=0), width // 2, "across"), (spot.sum(axis=1), height // 2, "down")):
        where = np.arange(len(along)) - centre
        mean = (along * where).sum()
        spread = np.sqrt((along * (where - mean) ** 2).sum())
        assert abs(spread - wanted) <= 0.05 * wanted, (name, spread, wanted)


def test_the_same_blur_looks_the_same_at_two_sizes():
    small = floats(synth.scene())  # 192 high
    large = floats(synth.scene(512, 384))
    for blur in (0.02, 0.03):
        a = blurred(small, blur)
        b = blurred(large, blur)
        b = b.reshape(192, 2, 256, 2, 3).mean(axis=(1, 3))
        levels = np.abs(a - b).mean() * 255
        assert levels < 2, (blur, levels)
    # Without the fraction of the height the two would differ: blur by the same number of pixels at both sizes.
    wrong = blurred(large, 0.03 * 192 / 384).reshape(192, 2, 256, 2, 3).mean(axis=(1, 3))
    assert np.abs(blurred(small, 0.03) - wrong).mean() * 255 > 2


def test_a_blur_too_small_to_reach_a_neighbour_changes_almost_nothing():
    frame = floats(synth.scene())
    out = blurred(frame, 0.0001)
    assert np.abs(out - frame).max() < 1e-6


# The blur stretched along an angle (`across`, `angle`) and kept to a part of the frame (`place`), FX-17.


def _old_kernel(sigma):
    """gaussian_kernel as it was before FX-17, kept here so that a change to the module cannot change both sides."""
    radius = max(1, math.ceil(4.0 * sigma))
    offsets = np.arange(radius + 1, dtype=np.float64)
    weights = np.exp(-0.5 * (offsets / sigma) ** 2)
    return weights / (weights[0] + 2.0 * weights[1:].sum())


def _old_axis(linear, weights, axis):
    """blur_axis as it was before FX-17."""
    radius = len(weights) - 1
    pad = [(0, 0), (0, 0), (0, 0)]
    pad[axis] = (radius, radius)
    padded = np.pad(linear, pad, mode="edge")
    height, width, _ = linear.shape
    step = (width * 3, 3)[axis]
    flat = padded.reshape(-1) if axis == 0 else padded.reshape(height, -1)
    span = linear.size if axis == 0 else width * 3

    def window(start):
        if axis == 0:
            return flat[start * step : start * step + span]
        return flat[:, start * step : start * step + span]

    out = weights[0] * window(radius)
    both = np.empty_like(out)
    for offset in range(1, radius + 1):
        np.add(window(radius - offset), window(radius + offset), out=both)
        both *= weights[offset]
        out += both
    return out.reshape(linear.shape)


def _old_apply(frame, blur):
    """The effect's apply as it was before FX-17, when `blur` was its one parameter."""
    if blur == 0.0:
        return frame
    weights = _old_kernel(blur * frame.shape[0])
    linear = _old_axis(_old_axis(srgb_to_linear(frame), weights, 0), weights, 1)
    return np.clip(linear_to_srgb(linear), 0.0, 1.0)


@pytest.mark.parametrize("picture", [synth.chart(), synth.scene()], ids=["chart", "scene"])
@pytest.mark.parametrize("blur", [0.004, 0.02])
@pytest.mark.parametrize("angle", [0.0, 37.0, 90.0])
def test_a_round_blur_over_the_whole_frame_is_the_effect_as_it_was_to_the_last_bit(picture, blur, angle):
    frame = floats(picture)
    height, width = frame.shape[:2]
    out = make(EFFECT, width, height).apply(frame, {"blur": blur, "across": 1.0, "angle": angle, "place": 0.0}, INFO)
    assert np.array_equal(out, _old_apply(frame, size(blur)))


@pytest.mark.parametrize("across", [0.3, 0.0])
def test_the_line_passes_give_the_axis_passes_at_0_and_90_degrees(across):
    linear = srgb_to_linear(floats(synth.scene()))
    sigma = 0.02 * linear.shape[0]
    along = gaussian_kernel(sigma)
    sideways = gaussian_kernel(across * sigma) if across > 0 else None
    # At 90 the long axis is down (axis 0), at 0 it is sideways (axis 1).
    for angle, long_axis, short_axis in ((90.0, 0, 1), (0.0, 1, 0)):
        lines = blur_line(linear, along, angle)
        axes = blur_axis(linear, along, long_axis)
        if sideways is not None:
            lines = blur_line(lines, sideways, angle + 90.0)
            axes = blur_axis(axes, sideways, short_axis)
        assert np.abs(lines - axes).max() <= 1e-9, (angle, np.abs(lines - axes).max())
        assert not np.allclose(lines, linear, atol=1e-3), "the passes did not blur"


def test_0_and_180_degrees_give_the_same_line_passes():
    # Through apply both angles take the axis passes, which would prove nothing: blur_line is called itself.
    linear = srgb_to_linear(floats(synth.scene()))
    sigma = 0.02 * linear.shape[0]
    along, sideways = gaussian_kernel(sigma), gaussian_kernel(0.3 * sigma)
    at_0 = blur_line(blur_line(linear, along, 0.0), sideways, 90.0)
    at_180 = blur_line(blur_line(linear, along, 180.0), sideways, 270.0)
    assert np.abs(at_0 - at_180).max() <= 1e-9
    assert not np.allclose(at_0, linear, atol=1e-3), "the passes did not blur"


DOT = 201  # the frame's side; the dot is at its middle


def _dot():
    frame = np.zeros((DOT, DOT, 3))
    frame[DOT // 2, DOT // 2] = 1.0
    return frame


def _light(out):
    """The light of a picture in linear light, one channel, as a part of the whole."""
    spot = srgb_to_linear(out)[..., 1]
    return spot / spot.sum()


def _spread(spot, ux, uy):
    """The mean place of the light along the unit vector (ux, uy), from the dot, and its spread about that mean
    (the square root of its second moment)."""
    y, x = np.mgrid[0:DOT, 0:DOT].astype(np.float64) - DOT // 2
    t = x * ux + y * uy
    mean = (spot * t).sum()
    return mean, math.sqrt((spot * (t - mean) ** 2).sum())


def test_a_dot_becomes_a_line_straight_down_at_90_degrees():
    spot = _light(blurred(_dot(), 0.03, across=0.0, angle=90.0))
    columns = spot.sum(axis=0)
    assert np.delete(columns, DOT // 2).max() <= 1e-6
    mean, spread = _spread(spot, 0.0, 1.0)
    assert abs(mean) < 1e-9 and abs(spread - 0.03 * DOT) <= 0.05 * 0.03 * DOT, (mean, spread)


@pytest.mark.parametrize("angle, ux, uy", [(45.0, 1.0, 1.0), (135.0, -1.0, 1.0)])
def test_a_dot_becomes_a_line_along_a_diagonal(angle, ux, uy):
    spot = _light(blurred(_dot(), 0.03, across=0.0, angle=angle))
    root = math.sqrt(2.0)
    along_mean, along = _spread(spot, ux / root, uy / root)
    across_mean, across = _spread(spot, -uy / root, ux / root)
    assert abs(along_mean) < 1e-9 and abs(across_mean) < 1e-9, "the light's centre is not on the dot"
    assert abs(along - 0.03 * DOT) <= 0.05 * 0.03 * DOT, along
    assert across < 1.0, across


def test_across_sets_the_shape_of_the_spot():
    spot = _light(blurred(_dot(), 0.03, across=0.5, angle=30.0))
    cos, sin = math.cos(math.radians(30.0)), math.sin(math.radians(30.0))
    _, along = _spread(spot, cos, sin)
    _, across = _spread(spot, -sin, cos)
    assert abs(across / along - 0.5) <= 0.05 * 0.5, (across, along)


@pytest.mark.parametrize("angle", [30.0, 90.0, 150.0])
@pytest.mark.parametrize("across", [0.0, 0.5])
def test_the_stretched_blur_keeps_the_light(angle, across):
    # The dot is 100 pixels from every edge, and the blur reaches 4 standard deviations, 25 pixels.
    out = srgb_to_linear(blurred(_dot(), 0.03, across=across, angle=angle))
    assert np.abs(out.sum(axis=(0, 1)) - 1.0).max() <= 1e-9, out.sum(axis=(0, 1))
    assert out[DOT // 2, DOT // 2, 1] < 0.2, "the dot was not spread"


def test_place_puts_the_blur_where_it_says():
    frame = floats(synth.scene(201, 151))
    settings = {"across": 0.2, "angle": 30.0}
    outer = blurred(frame, 0.03, place=-1.0, **settings)
    assert np.array_equal(outer[75, 100], frame[75, 100]), "the centre pixel was blurred at place -1"
    assert not np.allclose(outer[0], frame[0], atol=1e-3), "the edge was not blurred at place -1"
    middle = blurred(frame, 0.03, place=1.0, **settings)
    assert np.array_equal(middle[0], frame[0]) and np.array_equal(middle[-1], frame[-1])
    assert np.array_equal(middle[:, 0], frame[:, 0]) and np.array_equal(middle[:, -1], frame[:, -1])
    assert not np.allclose(middle[60:90, 85:115], frame[60:90, 85:115], atol=1e-3), "the middle was not blurred"
    linear = srgb_to_linear(frame)
    full = srgb_to_linear(blurred(frame, 0.03, place=0.0, **settings))
    weight = place_weight(151, 201, 0.5)[..., None]
    half = srgb_to_linear(blurred(frame, 0.03, place=0.5, **settings))
    assert np.abs(half - (linear + weight * (full - linear))).max() <= 1e-12


@pytest.mark.parametrize("place", [-1.0, 0.0, 1.0])
@pytest.mark.parametrize("grey", [0.0, 0.2, 0.5, 1.0])
def test_a_flat_frame_stays_flat_under_the_stretched_blur(place, grey):
    frame = np.full((60, 80, 3), grey)
    out = blurred(frame, 0.05, across=0.2, angle=30.0, place=place)
    assert np.abs(out - frame).max() <= 1e-12


def _steps(picture):
    """The mean absolute step between neighbours up and down and sideways, each times the picture's height."""
    height = picture.shape[0]
    return np.abs(np.diff(picture, axis=0)).mean() * height, np.abs(np.diff(picture, axis=1)).mean() * height


def test_the_stretched_blur_is_a_part_of_the_height():
    settings = {"across": 0.2, "angle": 60.0}
    small = _steps(blurred(floats(synth.scene(640, 360)), 0.02, **settings))
    large = _steps(blurred(floats(synth.scene(1280, 720)), 0.02, **settings))
    for a, b in zip(small, large):
        assert abs(a - b) <= 0.05 * a, (small, large)
    assert abs(small[0] / small[1] - large[0] / large[1]) <= 0.05 * small[0] / small[1], (small, large)


@pytest.mark.parametrize("shape", [(1, 1), (1, 7), (7, 1), (3, 5)])
def test_odd_shapes_come_back_finite_under_the_line_blur(shape):
    frame = np.random.default_rng(5).random((*shape, 3))
    out = blurred(frame, 0.05, across=0.0, angle=30.0)
    assert out.shape == frame.shape and np.isfinite(out).all() and out.min() >= 0 and out.max() <= 1


def test_a_turning_blur_does_not_flash(tmp_path):
    # The angle swings over the whole range once in 2 seconds, cut off at 0 and 180.
    path = tmp_path / "turning.json"
    path.write_text(json.dumps({
        "format": 1, "name": "turning", "class": "test", "about": "For this test.",
        "effects": [{
            "effect": "visual-acuity-suppression", "standing": "guessed", "source": "Chosen to exercise the effect.",
            "params": {
                "blur": [[0, 0], [1, 0.02]],
                "across": [[0, 0.15], [1, 0.15]],
                "angle": {"curve": [[0, 90], [1, 90]], "waves": [{"period": 2.0, "depth": [[0, 90], [1, 90]]}]},
            },
        }],
    }), encoding="utf8")
    fps = 24.0
    inputs = [synth.scene()] * 48
    outputs = list(render(inputs, load_profile(path), 1.0, fps=fps))
    assert len({out.tobytes() for out in outputs}) > 10, "the blur did not turn"
    before, after = measure(inputs, fps), measure(outputs, fps)
    print("worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after")
    assert after.worst_block <= before.worst_block and after.worst_block < 3, (before, after)


# --- FX-38: equal steps of blur are near-equal steps of what is seen ------------------------------------------------


def test_equal_steps_of_blur_make_near_equal_changes_to_the_photograph():
    # Fault 6 of "Faults seen by a second model": a quarter of the range made 69 percent of the change the top makes.
    from PIL import Image

    from conftest import ROOT

    photo = np.asarray(Image.open(ROOT / "web/photo.png").convert("RGB"), dtype=np.float64) / 255.0
    height, width = photo.shape[:2]

    def change(blur):
        out = make(EFFECT, width, height).apply(photo, {"blur": blur, **DEFAULTS}, INFO)
        return float(np.abs(out - photo).mean())

    top = change(0.05)
    # The top of the range is where it was: a standard deviation of 0.05 of the height.
    assert np.array_equal(
        make(EFFECT, width, height).apply(photo, {"blur": 0.05, **DEFAULTS}, INFO), _old_apply(photo, 0.05)
    )
    for step in (1, 2, 3):
        part = change(0.05 * step / 4) / top
        assert abs(part - step / 4) <= 0.1, (step, part)
