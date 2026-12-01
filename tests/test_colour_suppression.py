"""Colour suppression: the numbers behind its one-line summary."""

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.colour import LUMINANCE, srgb_to_linear
from sensorium.effects import get_effect

EFFECT = get_effect("colour-suppression")
PICTURES = [synth.chart(), synth.scene()]
IDS = ["chart", "scene"]


def run(picture, greyness=0.0, darkening=0.0):
    frame = picture.astype(np.float64) / 255.0
    out = make(EFFECT).apply(frame, {"greyness": greyness, "darkening": darkening}, INFO)
    return srgb_to_linear(frame), srgb_to_linear(out)


def luminance(linear):
    return linear @ LUMINANCE


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
@pytest.mark.parametrize("greyness", [0.3, 0.7, 1.0])
def test_greyness_keeps_the_luminance_of_every_pixel(picture, greyness):
    before, after = run(picture, greyness)
    assert np.allclose(luminance(after), luminance(before), atol=1e-9)


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
@pytest.mark.parametrize("greyness", [0.3, 0.7, 1.0])
def test_each_pixel_keeps_its_share_of_the_distance_from_its_grey(picture, greyness):
    before, after = run(picture, greyness)
    grey = luminance(before)[..., None]
    assert np.allclose(after - grey, (before - grey) * (1 - greyness), atol=1e-9)
    # The test is only worth something if the pictures have colour to lose.
    assert np.abs(before - grey).max() > 0.5


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
def test_at_full_greyness_the_three_channels_are_equal(picture):
    _, after = run(picture, 1.0)
    assert np.allclose(after[..., 0], after[..., 1], atol=1e-9)
    assert np.allclose(after[..., 1], after[..., 2], atol=1e-9)


@pytest.mark.parametrize("greyness", [0.0, 0.4, 1.0])
def test_grey_stays_the_same_grey(greyness):
    greys = np.repeat(np.linspace(0, 255, 64).astype(np.uint8)[None, :, None], 3, axis=2)
    frame = greys.astype(np.float64) / 255.0
    out = make(EFFECT).apply(frame, {"greyness": greyness, "darkening": 0.0}, INFO)
    assert np.allclose(out, frame, atol=1e-12)


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
@pytest.mark.parametrize("darkening", [0.2, 0.8])
def test_darkening_scales_luminance_and_keeps_the_ratio_between_channels(picture, darkening):
    before, after = run(picture, 0.0, darkening)
    assert np.allclose(luminance(after), luminance(before) * (1 - darkening), atol=1e-9)
    # Every channel is scaled by the same number, so the ratio between channels is unchanged.
    assert np.allclose(after, before * (1 - darkening), atol=1e-9)


def test_with_both_at_zero_the_frame_comes_back_as_the_input_itself():
    frame = synth.scene().astype(np.float64) / 255.0
    assert make(EFFECT).apply(frame, {"greyness": 0.0, "darkening": 0.0}, INFO) is frame


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
def test_more_greyness_never_leaves_a_pixel_further_from_its_grey(picture):
    _, low = run(picture, 0.4, 0.2)
    _, high = run(picture, 0.7, 0.2)
    # Distance from grey is taken against each output's own grey, since darkening moves the grey too.
    far_low = np.abs(low - luminance(low)[..., None]).max(axis=-1)
    far_high = np.abs(high - luminance(high)[..., None]).max(axis=-1)
    assert (far_high <= far_low + 1e-9).all()
    assert far_high.sum() < far_low.sum()


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
def test_more_darkening_never_leaves_a_pixel_brighter(picture):
    _, low = run(picture, 0.5, 0.2)
    _, high = run(picture, 0.5, 0.5)
    assert (high <= low + 1e-9).all()
    assert (high < low - 1e-6).any()
