"""Visual haze: the numbers behind its one-line summary."""

import math

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.colour import srgb_to_linear
from sensorium.effects import FrameInfo, get_effect

EFFECT = get_effect("visual-haze")
PICTURES = [synth.chart(), synth.scene()]
IDS = ["chart", "scene"]


def share(density):
    """The share of veil that a `density` asks for, written out here from the effect's text (FX-38) and not taken
    from the code under test."""
    return 0.9 * (math.expm1(3.2 * density / 0.9) / math.expm1(3.2))


def run(picture, density, lightness=0.7):
    frame = picture.astype(np.float64) / 255.0
    out = make(EFFECT).apply(frame, {"density": density, "lightness": lightness, "patchy": 0.0, "rise": 0.0, "floor": 0.0}, INFO)
    return srgb_to_linear(frame), srgb_to_linear(out)


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
@pytest.mark.parametrize("density", [0.15, 0.4, 0.9])
@pytest.mark.parametrize("lightness", [0.2, 0.7])
def test_every_pixel_is_the_frame_times_one_minus_density_plus_the_veil_times_density(picture, density, lightness):
    before, after = run(picture, density, lightness)
    veil = srgb_to_linear(np.float64(lightness))
    part = share(density)
    assert np.allclose(after, before * (1 - part) + veil * part, atol=1e-9, rtol=0)


@pytest.mark.parametrize("density", [0.0, 0.3, 0.9])
@pytest.mark.parametrize("lightness", [0.2, 0.7])
def test_a_flat_frame_of_the_veils_own_grey_comes_back_unchanged(density, lightness):
    frame = np.full((6, 8, 3), lightness)
    out = make(EFFECT).apply(frame, {"density": density, "lightness": lightness, "patchy": 0.0, "rise": 0.0, "floor": 0.0}, INFO)
    assert np.allclose(srgb_to_linear(out), srgb_to_linear(frame), atol=1e-9, rtol=0)


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
@pytest.mark.parametrize("density", [0.15, 0.4, 0.9])
def test_the_gap_between_brightest_and_darkest_is_the_inputs_times_one_minus_density(picture, density):
    before, after = run(picture, density)
    gap_before = before.max() - before.min()
    # The test is only worth something if the picture has a gap to shrink.
    assert gap_before > 0.9
    assert abs((after.max() - after.min()) - gap_before * (1 - share(density))) < 1e-9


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
    out = make(EFFECT).apply(black, {"density": 0.9, "lightness": lightness, "patchy": 0.0, "rise": 0.0, "floor": 0.0}, INFO)
    # The sRGB standard's own curve, written out here and not taken from the code under test.
    veil = ((lightness + 0.055) / 1.055) ** 2.4 if lightness > 0.04045 else lightness / 12.92
    mixed = 0.9 * veil
    expected = 1.055 * mixed ** (1 / 2.4) - 0.055 if mixed > 0.0031308 else mixed * 12.92
    assert np.allclose(out, expected, atol=1e-9, rtol=0)
    # And it is not the same as mixing the encoded numbers, which would give 0.9 times lightness.
    assert abs(expected - 0.9 * lightness) > 0.005


def test_with_density_at_zero_the_frame_comes_back_as_the_input_itself():
    frame = synth.scene().astype(np.float64) / 255.0
    assert make(EFFECT).apply(frame, {"density": 0.0, "lightness": 0.2, "patchy": 0.0, "rise": 0.0, "floor": 0.0}, INFO) is frame


# --- FX-27: `floor` lays the veil on the bottom of the frame ------------------------------------------------------


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
@pytest.mark.parametrize("patchy", [0.0, 1.0])
def test_with_floor_at_one_the_top_row_is_the_input_and_the_bottom_row_is_veiled_as_without_it(picture, patchy):
    frame = picture.astype(np.float64) / 255.0
    height, width = frame.shape[:2]
    setting = {"density": 0.8, "lightness": 0.4, "patchy": patchy, "rise": 0.1, "floor": 0.0}
    second = FrameInfo(24, 1.0)
    plain = make(EFFECT, width, height, fps=24.0).apply(frame, setting, second)
    floored = make(EFFECT, width, height, fps=24.0).apply(frame, dict(setting, floor=1.0), second)
    assert np.array_equal(floored[0], frame[0])
    assert np.array_equal(floored[: height // 2], frame[: height // 2]), "the upper half has no veil"
    assert np.array_equal(floored[-1], plain[-1])
    assert not np.array_equal(floored[-1], frame[-1])
    # Half way, the top row has half the veil's share, and the bottom row all of it.
    half = make(EFFECT, width, height, fps=24.0).apply(frame, dict(setting, floor=0.5), second)
    assert np.array_equal(half[-1], plain[-1])
    veil = srgb_to_linear(np.float64(0.4))
    top = srgb_to_linear(frame[0])
    usable = np.abs(veil - top) > 0.05
    gone = (srgb_to_linear(plain[0]) - top)[usable] / (veil - top)[usable]
    kept = (srgb_to_linear(half[0]) - top)[usable] / (veil - top)[usable]
    assert np.allclose(kept, 0.5 * gone, atol=1e-9)
    # Below the middle each row has more of the veil than the row above it, on a flat frame.
    flat = np.full((height, width, 3), 0.8)
    rows = make(EFFECT, width, height, fps=24.0).apply(flat, dict(setting, patchy=0.0, floor=1.0), second)
    below = rows[height // 2 :, 0, 0]
    assert (np.diff(below) < 0).all() and rows[-1, 0, 0] < 0.8


# --- FX-38: equal steps of density are near-equal steps of what is seen ---------------------------------------------


def _photo():
    from PIL import Image

    from conftest import ROOT

    return np.asarray(Image.open(ROOT / "web/photo.png").convert("RGB"), dtype=np.float64) / 255.0


def _colourfulness(frame):
    return float((frame.max(axis=-1) - frame.min(axis=-1)).mean())


def test_equal_steps_of_density_take_near_equal_steps_of_colour_from_the_photograph():
    # Fault 2 of "Faults seen by a second model": a quarter of the range took 59 percent of the fall the top makes.
    photo = _photo()
    height, width = photo.shape[:2]
    before = _colourfulness(photo)

    def lost(density):
        values = {"density": density, "lightness": 0.7, "patchy": 0.0, "rise": 0.0, "floor": 0.0}
        return before - _colourfulness(make(EFFECT, width, height).apply(photo, values, INFO))

    top = lost(0.9)
    assert top > 0.9 * before, "the top of the range is no longer a near-flat grey"
    for step in (1, 2, 3):
        part = lost(0.9 * step / 4) / top
        assert abs(part - step / 4) <= 0.06, (step, part)
