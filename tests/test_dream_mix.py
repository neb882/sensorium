"""Mix weights, rise, swell, linear-light blend and guide sizing for `tools/dream_clip.py` (TL-03).

Imports `tools/dream_mix.py` with NumPy alone (no PyTorch or OpenCV needed) and never skips."""

import importlib.util

import numpy as np
import pytest

from conftest import ROOT
from sensorium.colour import linear_to_srgb, srgb_to_linear


def _load_dream_mix():
    spec = importlib.util.spec_from_file_location("dream_mix", ROOT / "tools" / "dream_mix.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


dream_mix = _load_dream_mix()


def test_mix_zero_is_zero_everywhere():
    for rise, swell in [(0.0, None), (4.0, None), (0.0, (6.0, 0.25)), (4.0, (6.0, 0.1))]:
        w = dream_mix.weights(120, mix=0.0, fps=24.0, rise=rise, swell=swell)
        assert w.shape == (120,)
        assert np.all(w == 0.0)


def test_rise_gives_smooth_step_figures():
    # GP-07 figures over a 12 s rise at 24 fps (frames 0, 72, 144, 216, 288, 335).
    w = dream_mix.weights(336, mix=1.0, fps=24.0, rise=12.0)
    assert w[0] == 0.0
    assert w[72] == pytest.approx(0.15625, abs=1e-12)
    assert f"{w[72]:.4f}" == "0.1562"
    assert w[144] == pytest.approx(0.5, abs=1e-12)
    assert w[216] == pytest.approx(0.84375, abs=1e-12)
    assert f"{w[216]:.4f}" == "0.8438"
    assert w[288] == 1.0
    assert w[335] == 1.0

    # Scaled by --mix 0.25 over a 4 s rise at 15 fps (quarter = frame 15, half = frame 30, full = frame 60).
    w25 = dream_mix.weights(90, mix=0.25, fps=15.0, rise=4.0)
    assert w25[0] == 0.0
    assert w25[15] == pytest.approx(0.25 * 0.15625, abs=1e-12)
    assert w25[30] == pytest.approx(0.25 * 0.5, abs=1e-12)
    assert w25[60] == pytest.approx(0.25, abs=1e-12)
    assert w25[89] == pytest.approx(0.25, abs=1e-12)


def test_swell_stays_in_unit_interval_and_repeats_every_period():
    fps = 15.0
    period = 6.0
    step = int(round(period * fps))
    # Moderate mix + depth: repeats identically one period later.
    w = dream_mix.weights(step * 3, mix=0.25, fps=fps, rise=0.0, swell=(period, 0.1))
    assert np.all((w >= 0.0) & (w <= 1.0))
    assert np.allclose(w[:step], w[step : 2 * step], atol=1e-12)
    assert np.allclose(w[:step], w[2 * step : 3 * step], atol=1e-12)
    assert w.max() == pytest.approx(0.35, abs=1e-3)
    assert w.min() == pytest.approx(0.15, abs=1e-3)

    # Clamped at both ends (0 and 1) when mix +/- depth crosses the bounds.
    w_hi = dream_mix.weights(step * 2, mix=0.9, fps=fps, rise=0.0, swell=(period, 0.3))
    w_lo = dream_mix.weights(step * 2, mix=0.1, fps=fps, rise=0.0, swell=(period, 0.3))
    assert np.all((w_hi >= 0.0) & (w_hi <= 1.0)) and w_hi.max() == 1.0
    assert np.all((w_lo >= 0.0) & (w_lo <= 1.0)) and w_lo.min() == 0.0
    assert np.allclose(w_hi[:step], w_hi[step:], atol=1e-12)
    assert np.allclose(w_lo[:step], w_lo[step:], atol=1e-12)


@pytest.mark.parametrize("bad_period", [1.99, 1.5, 1.0, 0.5, 0.0, -2.0])
def test_swell_under_two_seconds_is_refused(bad_period):
    with pytest.raises(ValueError):
        dream_mix.parse_swell(f"{bad_period},0.1")
    with pytest.raises(ValueError):
        dream_mix.weights(48, mix=0.25, fps=24.0, swell=(bad_period, 0.1))
    with pytest.raises(ValueError):
        dream_mix.weights(48, mix=0.0, fps=24.0, swell=(bad_period, 0.1))


def test_swell_of_exactly_two_seconds_is_accepted_and_bad_args_refused():
    assert dream_mix.parse_swell("2,0.1") == (2.0, 0.1)
    assert dream_mix.parse_swell("6,0.1") == (6.0, 0.1)
    assert dream_mix.parse_swell(None) is None
    w = dream_mix.weights(96, mix=0.5, fps=24.0, swell=(2.0, 0.2))
    assert np.allclose(w[:48], w[48:], atol=1e-12)

    with pytest.raises(ValueError):
        dream_mix.parse_swell("6")
    with pytest.raises(ValueError):
        dream_mix.parse_swell("6,-0.1")
    with pytest.raises(ValueError):
        dream_mix.weights(10, mix=-0.1)
    with pytest.raises(ValueError):
        dream_mix.weights(10, mix=1.1)
    with pytest.raises(ValueError):
        dream_mix.weights(10, fps=0.0)
    with pytest.raises(ValueError):
        dream_mix.weights(10, rise=-1.0)


def test_mix_linear_matches_sensorium_colour_and_endpoints():
    a = np.array([[[0.0, 0.2, 0.8]]], dtype=np.float32)
    b = np.array([[[1.0, 0.9, 0.1]]], dtype=np.float32)
    assert np.array_equal(dream_mix.mix_linear(a, b, 0.0), a)
    assert np.array_equal(dream_mix.mix_linear(a, b, 1.0), b)
    got = dream_mix.mix_linear(a, b, 0.25)
    expected = linear_to_srgb(0.75 * srgb_to_linear(a) + 0.25 * srgb_to_linear(b)).astype(np.float32)
    assert np.allclose(got, expected, atol=1e-6)


def test_guide_dimensions_scales_with_frame_height():
    assert dream_mix.guide_dimensions(360, 224, 224, 0.5) == (180, 180)
    assert dream_mix.guide_dimensions(360, 224, 224, 1.0) == (360, 360)
    assert dream_mix.guide_dimensions(360, 224, 224, 0.01) == (32, 32)
    with pytest.raises(ValueError):
        dream_mix.guide_dimensions(360, 224, 224, 0.0)
    with pytest.raises(ValueError):
        dream_mix.guide_dimensions(360, 224, 224, -0.5)
