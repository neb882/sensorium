"""Visual haze: the numbers behind its one-line summary."""

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.colour import srgb_to_linear
from sensorium.effects import get_effect

EFFECT = get_effect("visual-haze")
PICTURES = [synth.chart(), synth.scene()]
IDS = ["chart", "scene"]


def run(picture, density, lightness=0.7):
    frame = picture.astype(np.float64) / 255.0
    out = make(EFFECT).apply(frame, {"density": density, "lightness": lightness, "patchy": 0.0, "rise": 0.0}, INFO)
    return srgb_to_linear(frame), srgb_to_linear(out)


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
@pytest.mark.parametrize("density", [0.15, 0.4, 0.9])
@pytest.mark.parametrize("lightness", [0.2, 0.7])
def test_every_pixel_is_the_frame_times_one_minus_density_plus_the_veil_times_density(picture, density, lightness):
    before, after = run(picture, density, lightness)
    veil = srgb_to_linear(np.float64(lightness))
    assert np.allclose(after, before * (1 - density) + veil * density, atol=1e-9, rtol=0)


@pytest.mark.parametrize("density", [0.0, 0.3, 0.9])
@pytest.mark.parametrize("lightness", [0.2, 0.7])
def test_a_flat_frame_of_the_veils_own_grey_comes_back_unchanged(density, lightness):
    frame = np.full((6, 8, 3), lightness)
    out = make(EFFECT).apply(frame, {"density": density, "lightness": lightness, "patchy": 0.0, "rise": 0.0}, INFO)
    assert np.allclose(srgb_to_linear(out), srgb_to_linear(frame), atol=1e-9, rtol=0)


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
@pytest.mark.parametrize("density", [0.15, 0.4, 0.9])
def test_the_gap_between_brightest_and_darkest_is_the_inputs_times_one_minus_density(picture, density):
    before, after = run(picture, density)
    gap_before = before.max() - before.min()
    # The test is only worth something if the picture has a gap to shrink.
    assert gap_before > 0.9
    assert abs((after.max() - after.min()) - gap_before * (1 - density)) < 1e-9


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
def test_more_density_never_leaves_a_pixel_further_from_the_veils_grey(picture):
    veil = srgb_to_linear(np.float64(0.7))
    _, low = run(picture, 0.3)
    _, high = run(picture, 0.6)
    far_low = np.abs(low - veil)
    far_high = np.abs(high - veil)
    assert (far_high <= far_low + 1e-9).all()
    assert far_high.sum() < far_low.sum()


@pytest.mark.parametrize("lightness", [0.2, 0.5, 0.7, 1.0])
def test_the_veils_grey_is_lightness_read_as_an_srgb_value(lightness):
    black = np.zeros((6, 8, 3))
    out = make(EFFECT).apply(black, {"density": 0.9, "lightness": lightness, "patchy": 0.0, "rise": 0.0}, INFO)
    # The sRGB standard's own curve, written out here and not taken from the code under test.
    veil = ((lightness + 0.055) / 1.055) ** 2.4 if lightness > 0.04045 else lightness / 12.92
    mixed = 0.9 * veil
    expected = 1.055 * mixed ** (1 / 2.4) - 0.055 if mixed > 0.0031308 else mixed * 12.92
    assert np.allclose(out, expected, atol=1e-9, rtol=0)
    # And it is not the same as mixing the encoded numbers, which would give 0.9 times lightness.
    assert abs(expected - 0.9 * lightness) > 0.005


def test_with_density_at_zero_the_frame_comes_back_as_the_input_itself():
    frame = synth.scene().astype(np.float64) / 255.0
    assert make(EFFECT).apply(frame, {"density": 0.0, "lightness": 0.2, "patchy": 0.0, "rise": 0.0}, INFO) is frame
