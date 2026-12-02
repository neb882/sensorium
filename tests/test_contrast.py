"""Contrast: the numbers behind its one-line summary (FX-16)."""

import warnings

import numpy as np
import pytest

from conftest import INFO, ROOT, make
from sensorium.effects import get_effect
from sensorium.effects.contrast import curve
from sensorium.io import read_image
from sensorium.profile import load_profile
from sensorium.render import render

EFFECT = get_effect("contrast")
VALUES = np.linspace(0.0, 1.0, 4096)
WEIGHTS = np.array([0.2126, 0.7152, 0.0722])  # luminance of the sRGB-encoded values


def contrasted(frame, amount, pivot=0.5):
    height, width = frame.shape[:2]
    return make(EFFECT, width, height).apply(frame, {"amount": amount, "pivot": pivot}, INFO)


def photograph():
    return read_image(ROOT / "docs/images/source.png").astype(np.float64) / 255.0


def test_it_has_one_strength_parameter_a_pivot_and_nothing_steady():
    assert [(p.name, p.low, p.high, p.default) for p in EFFECT.params] == [
        ("amount", -1.0, 1.0, 0.0),
        ("pivot", 0.2, 0.8, 0.5),
    ]
    assert [p.name for p in EFFECT.params if p.strength] == ["amount"]
    assert not any(p.steady for p in EFFECT.params)
    assert EFFECT.flicker is False and EFFECT.index_entry is False


# ---------------------------------------------------------------------------------------------------------------
# The curve


@pytest.mark.parametrize("pivot", [0.2, 0.45, 0.5, 0.8])
def test_at_amount_zero_the_curve_is_the_values_themselves(pivot):
    assert np.array_equal(curve(VALUES, 0.0, pivot), VALUES)


def test_at_amount_zero_the_effect_returns_the_very_array_it_was_handed():
    frame = photograph()
    for pivot in (0.2, 0.5, 0.8):
        assert contrasted(frame, 0.0, pivot) is frame


@pytest.mark.parametrize("amount", [-1.0, -0.5, 0.5, 1.0])
@pytest.mark.parametrize("pivot", [0.2, 0.5, 0.8])
def test_the_curve_keeps_black_white_and_the_pivot(amount, pivot):
    got = curve(np.array([0.0, pivot, 1.0]), amount, pivot)
    assert np.abs(got - [0.0, pivot, 1.0]).max() <= 1e-12, got


@pytest.mark.parametrize("amount", [-1.0, -0.5, 0.5, 1.0])
@pytest.mark.parametrize("pivot", [0.2, 0.5, 0.8])
def test_the_slope_at_the_pivot_is_two_to_the_amount_from_each_side(amount, pivot):
    step = 1e-6
    at = float(curve(np.array(pivot), amount, pivot))
    left = (at - float(curve(np.array(pivot - step), amount, pivot))) / step
    right = (float(curve(np.array(pivot + step), amount, pivot)) - at) / step
    assert left == pytest.approx(2.0**amount, abs=1e-4)
    assert right == pytest.approx(2.0**amount, abs=1e-4)


@pytest.mark.parametrize("amount", [-1.0, -0.5, 0.5, 1.0])
@pytest.mark.parametrize("pivot", [0.2, 0.45, 0.5, 0.8])
def test_the_curve_rises_everywhere_and_stays_in_zero_to_one(amount, pivot):
    got = curve(VALUES, amount, pivot)
    assert (np.diff(got) > 0).all()
    assert got.min() >= 0.0 and got.max() <= 1.0


@pytest.mark.parametrize("amount", [-1.0, 1.0])
@pytest.mark.parametrize("pivot", [0.2, 0.5, 0.8])
def test_no_warning_is_raised_at_the_ends_of_the_range(amount, pivot):
    with warnings.catch_warnings():
        warnings.simplefilter("error")
        curve(VALUES, amount, pivot)
        contrasted(photograph(), amount, pivot)


# ---------------------------------------------------------------------------------------------------------------
# On a picture


def spread(frame):
    return float((frame @ WEIGHTS).std())


def test_the_spread_of_luminance_of_the_photograph_rises_with_amount_and_falls_below_zero():
    frame = photograph()
    before = spread(frame)
    seen = {amount: spread(contrasted(frame, amount)) for amount in (-1.0, -0.5, 0.5, 1.0)}
    assert seen[1.0] > seen[0.5] > before > seen[-0.5] > seen[-1.0], (before, seen)


@pytest.mark.parametrize("pivot", [0.2, 0.45, 0.5, 0.8])
def test_a_flat_frame_at_the_pivot_comes_back_unchanged(pivot):
    frame = np.full((9, 13, 3), pivot)
    for amount in (-1.0, -0.5, 0.5, 1.0):
        assert np.abs(contrasted(frame, amount, pivot) - frame).max() <= 1e-12


@pytest.mark.parametrize("shape", [(1, 1), (1, 7), (7, 1), (41, 53), (53, 41)])
def test_odd_and_thin_shapes_come_back_finite_and_in_range(shape):
    frame = np.random.default_rng(13).random((*shape, 3))
    for amount in (-1.0, 1.0):
        out = contrasted(frame, amount, 0.45)
        assert out.shape == frame.shape and np.isfinite(out).all()
        assert out.min() >= 0.0 and out.max() <= 1.0


def test_the_test_profile_renders_the_effect_at_its_curve():
    profile = load_profile(ROOT / "tests/profiles/contrast.json")
    picture = read_image(ROOT / "docs/images/source.png")
    assert np.array_equal(list(render([picture], profile, 0.0))[0], picture)
    got = list(render([picture], profile, 1.0))[0]
    want = np.round(np.clip(contrasted(picture.astype(np.float64) / 255.0, 1.0, 0.45), 0.0, 1.0) * 255).astype(np.uint8)
    assert np.abs(got.astype(int) - want.astype(int)).max() <= 1
    assert not np.array_equal(got, picture)
