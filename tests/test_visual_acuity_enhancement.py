"""Visual acuity enhancement: the numbers behind its one-line summary. Every figure is in linear light
(`srgb_to_linear` of the output) unless it says otherwise."""

import math

import numpy as np
import pytest

from conftest import INFO, ROOT, make
from sensorium import synth
from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import get_effect
from sensorium.effects.stepped_copies import place_weight
from sensorium.effects.visual_acuity_suppression import blur_axis, gaussian_kernel
from sensorium.flash import measure
from sensorium.io import read_image
from sensorium.profile import parse_profile
from sensorium.render import render

EFFECT = get_effect("visual-acuity-enhancement")
DEFAULTS = {"radius": 0.002, "place": 0.0}


def sharpened(frame, amount, **params):
    height, width = frame.shape[:2]
    return make(EFFECT, width, height).apply(frame, {"amount": amount, **DEFAULTS, **params}, INFO)


def soft(linear, radius):
    """The module's own blur: a pass down and then a pass across, at `radius` times the height."""
    weights = gaussian_kernel(radius * linear.shape[0])
    return blur_axis(blur_axis(linear, weights, 0), weights, 1)


def floats(picture):
    return picture.astype(np.float64) / 255.0


def roughness(frame):
    """The mean absolute difference between neighbouring pixels, sideways and downward."""
    return (np.abs(np.diff(frame, axis=1)).mean() + np.abs(np.diff(frame, axis=0)).mean()) / 2


def step(height):
    """A step from 0.25 to 0.75 in linear light, dark on the left half and light on the right, twice as wide as
    it is high."""
    linear = np.full((height, 2 * height, 3), 0.25)
    linear[:, height:] = 0.75
    return linear_to_srgb(linear)


def tenth(height, amount=0.5, radius=0.01):
    """How far from the edge, in pixels, the first pixel on the light side lies whose overshoot is at most a
    tenth of the first pixel's. A pixel's distance is that of its centre, half a pixel for the first."""
    row = srgb_to_linear(sharpened(step(height), amount, radius=radius))[height // 2, height:, 0]
    over = row - 0.75
    first = int(np.argmax(over <= over[0] / 10))
    return first + 0.5


def test_amount_0_returns_the_very_array():
    frame = floats(synth.scene())
    assert sharpened(frame, 0.0, radius=0.01, place=0.5) is frame


@pytest.mark.parametrize("grey", [0, 1, 128, 254, 255])
def test_a_flat_frame_comes_back_flat(grey):
    frame = np.full((60, 80, 3), grey / 255.0)
    out = sharpened(frame, 2.0, radius=0.01)
    assert np.array_equal(np.rint(np.clip(out, 0, 1) * 255.0).astype(np.uint8), np.full((60, 80, 3), grey, np.uint8))


def test_it_keeps_the_light_when_the_border_is_one_colour():
    # A flat band of 0.5 wider than the kernel's reach lets the repeated edge add nothing of its own, and at
    # amount 0.3 nothing is cut, so the detail added sums to 0 over the frame.
    height, width, radius = 108, 192, 0.005
    reach = math.ceil(4 * radius * height)
    band = reach + 10
    linear = np.full((height, width, 3), 0.5)
    linear[band:-band, band:-band] = np.random.default_rng(7).uniform(0.2, 0.8, (height - 2 * band, width - 2 * band, 3))
    raw = linear + 0.3 * (linear - soft(linear, radius))
    assert raw.min() > 0.0 and raw.max() < 1.0, "the sum was cut, so the light need not be kept"
    out = srgb_to_linear(sharpened(linear_to_srgb(linear), 0.3, radius=radius))
    assert np.abs(out.mean(axis=(0, 1)) - linear.mean(axis=(0, 1))).max() <= 1e-12
    assert not np.allclose(out, linear, atol=1e-3), "the frame was not sharpened at all"


def test_an_edge_gets_steeper():
    height, radius = 360, 0.01
    frame = step(height)
    linear = srgb_to_linear(frame)
    out = srgb_to_linear(sharpened(frame, 0.5, radius=radius))
    row = out[height // 2, :, 0]
    assert row[height] > 0.75 and row[height - 1] < 0.25, "no overshoot on the light side or undershoot on the dark"
    assert row[height:].min() >= 0.75 - 1e-12 and row[:height].max() <= 0.25 + 1e-12
    assert np.abs(out - (linear + 0.5 * (linear - soft(linear, radius)))).max() <= 1e-9
    assert abs(tenth(height) - 1.65 * radius * height) <= 1.0, tenth(height)


def test_the_sum_is_cut_before_it_is_encoded():
    height = 360
    out = srgb_to_linear(sharpened(step(height), 2.0, radius=0.01))
    assert np.all(out[:, height] == 1.0), "the pixel beside the edge on the light side is not exactly 1"
    assert np.all(out[:, height - 1] == 0.0), "the pixel beside the edge on the dark side is not exactly 0"


def test_the_rim_is_a_part_of_the_height():
    small, large = tenth(180) / 180, tenth(360) / 360
    assert abs(small - large) <= 1 / 180, (small, large)


def test_more_amount_leaves_more_difference_between_neighbours():
    frame = floats(read_image(ROOT / "docs/images/source.png"))
    outs = [sharpened(frame, amount, radius=0.002) for amount in (0.0, 0.5, 1.0, 2.0)]
    levels = [roughness(srgb_to_linear(out)) for out in outs]
    print("roughness in linear light at amount 0, 0.5, 1 and 2:", levels)
    assert all(a < b for a, b in zip(levels, levels[1:])), levels
    # The order's reader measured the encoded numbers, as the sum of the two means: 0.1318, 0.1796, 0.2204, 0.2806.
    encoded = [2 * roughness(out) for out in outs]
    assert np.abs(np.array(encoded) - [0.1318, 0.1796, 0.2204, 0.2806]).max() <= 1e-4, encoded


def test_place_puts_the_sharpening_where_it_says():
    frame = floats(np.random.default_rng(11).integers(0, 256, (61, 101, 3), dtype=np.uint8))
    settings = {"radius": 0.01}
    outer = sharpened(frame, 1.0, place=-1.0, **settings)
    assert np.array_equal(outer[30, 50], frame[30, 50]), "the centre pixel was sharpened at place -1"
    assert not np.allclose(outer[0], frame[0], atol=1e-3), "the edge was not sharpened at place -1"
    middle = sharpened(frame, 1.0, place=1.0, **settings)
    assert np.array_equal(middle[0], frame[0]) and np.array_equal(middle[-1], frame[-1])
    assert np.array_equal(middle[:, 0], frame[:, 0]) and np.array_equal(middle[:, -1], frame[:, -1])
    assert not np.allclose(middle[20:40, 35:65], frame[20:40, 35:65], atol=1e-3), "the middle was not sharpened"
    linear = srgb_to_linear(frame)
    sharp = np.clip(linear + (linear - soft(linear, 0.01)), 0.0, 1.0)
    weight = place_weight(61, 101, 0.5)[..., None]
    half = srgb_to_linear(sharpened(frame, 1.0, place=0.5, **settings))
    assert np.abs(half - (linear + weight * (sharp - linear))).max() <= 1e-9


@pytest.mark.parametrize("place", [-1.0, 0.0, 0.5, 1.0])
@pytest.mark.parametrize("radius", [0.0005, 0.002, 0.01])
@pytest.mark.parametrize("shape", [(1, 1), (1, 17), (17, 1), (3, 5)])
def test_odd_shapes_come_back_finite(shape, radius, place):
    frame = np.random.default_rng(5).random((*shape, 3))
    out = sharpened(frame, 2.0, radius=radius, place=place)
    assert out.shape == frame.shape and np.isfinite(out).all() and out.min() >= 0 and out.max() <= 1


def _profile(radius):
    return parse_profile({
        "format": 1, "name": "sharpest", "class": "test", "about": "For this test.",
        "effects": [{
            "effect": "visual-acuity-enhancement", "standing": "guessed", "source": "Chosen to exercise the effect.",
            "params": {"amount": [[0, 0], [1, 2]], "radius": [[0, radius], [1, radius]]},
        }],
    })


def pan():
    """The photograph, a window of 480 by 270 at row 40, moved 160 pixels sideways over 288 frames."""
    photo = read_image(ROOT / "docs/images/source.png")
    return [photo[40:310, x : x + 480] for x in (int(160 * i / 287) for i in range(288))]


@pytest.mark.parametrize("clip", ["pan", "disc"])
def test_sharpening_a_clip_does_not_make_it_flash(clip):
    fps = 24.0
    inputs = pan() if clip == "pan" else synth.disc()
    outputs = list(render(inputs, _profile(0.01), 1.0, fps=fps))
    assert any(not np.array_equal(a, b) for a, b in zip(inputs, outputs)), "the clip was not sharpened"
    before, after = measure(inputs, fps), measure(outputs, fps)
    print(clip, "worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after")
    assert after.worst_block <= before.worst_block and after.worst_block <= 3, (before, after)

