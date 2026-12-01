"""The lattice: the heights at whole numbers and the slope of the smooth surface that runs through them.

The hash itself is pinned in tests/test_visual_noise.py, where it began.
"""

import numpy as np
import pytest

from sensorium import lattice
from sensorium.effects import visual_noise
from sensorium.lattice import height, slope

# Worked out in plain Python whole numbers and floats, the hash with every product cut by & 0xFFFFFFFF, and not
# with the module's code. The inputs are (u, v, n, seed, k).
PINNED = [
    ((0.5, 0.5, 0, 0, 0), (-0.13259743253001943, 0.5068605640553869)),
    ((2.25, 3.75, 0, 5, 0), (-0.09668212121725972, 0.02466563155978818)),
    ((-1.5, -0.25, 3, 7, 1), (-0.6158515793953256, -0.33712107485371234)),
    ((12.3, -4.6, 2, 123456789, 1), (-0.16561109165457877, -0.12354718802957637)),
    ((-100.75, 2000.5, 9, 2**31 - 1, 0), (0.20850946928476333, 1.1395662099255333)),
]


def weight(f):
    return f * f * f * (f * (f * 6 - 15) + 10)


def surface(u, v, n, seed, k):
    """The surface the slopes belong to, written out from `height`: the mix of the four heights around (u, v)."""
    iu, iv = np.floor(u).astype(np.int64), np.floor(v).astype(np.int64)
    fu, fv = u - iu, v - iv
    a, b = height(iu, iv, n, seed, k), height(iu + 1, iv, n, seed, k)
    c, d = height(iu, iv + 1, n, seed, k), height(iu + 1, iv + 1, n, seed, k)
    wu, wv = weight(fu), weight(fv)
    return (a * (1 - wu) + b * wu) * (1 - wv) + (c * (1 - wu) + d * wu) * wv


def test_the_hash_lives_in_the_lattice_and_the_noise_takes_it_from_there():
    assert visual_noise.grain_hash is lattice.grain_hash


def test_a_height_is_the_hash_from_minus_a_half_up_to_a_half():
    ix, iy = np.arange(-20, 20)[None, :], np.arange(-20, 20)[:, None]
    made = height(ix % 2**32, iy % 2**32, 3, 11, 1)
    assert made.shape == (40, 40) and made.dtype == np.float64
    assert made.min() >= -0.5 and made.max() < 0.5
    assert made.min() < -0.4 and made.max() > 0.4 and abs(made.mean()) < 0.05
    assert height(5, 7, 3, 11, 1) == int(lattice.grain_hash(5, 7, 3, 11, 1)) / 2**32 - 0.5


def test_the_surface_passes_through_the_height_at_every_whole_number():
    iu, iv = np.mgrid[-6:7, -6:7]
    for n, seed, k in [(0, 0, 0), (4, 99, 1)]:
        assert np.array_equal(surface(iu.astype(float), iv.astype(float), n, seed, k), height(iu, iv, n, seed, k))


@pytest.mark.parametrize("n, seed, k", [(0, 0, 0), (7, 12345, 1)])
def test_the_slope_agrees_with_the_difference_of_the_surfaces_heights_a_small_step_apart(n, seed, k):
    rng = np.random.default_rng(5)
    u, v = rng.uniform(-9, 9, 50), rng.uniform(-9, 9, 50)
    step = 1e-5
    du, dv = slope(u, v, n, seed, k)
    along_u = (surface(u + step, v, n, seed, k) - surface(u - step, v, n, seed, k)) / (2 * step)
    along_v = (surface(u, v + step, n, seed, k) - surface(u, v - step, n, seed, k)) / (2 * step)
    assert np.abs(du - along_u).max() < 5e-7, np.abs(du - along_u).max()
    assert np.abs(dv - along_v).max() < 5e-7, np.abs(dv - along_v).max()
    assert np.abs(du).max() > 0.1 and np.abs(dv).max() > 0.1, "the slopes are not all nothing"


def test_the_slope_is_nothing_at_every_whole_number_and_the_surface_is_smooth_across_one():
    iu, iv = np.mgrid[-4:5, -4:5].astype(float)
    du, dv = slope(iu, iv, 0, 3, 0)
    assert np.abs(du).max() == 0 and np.abs(dv).max() == 0
    # Just either side of a lattice line the slope is the same to within what a step of 1e-6 can change.
    for line in (-2.0, 0.0, 3.0):
        v = np.linspace(-3, 3, 31)
        below, above = slope(np.full(31, line - 1e-6), v, 0, 3, 0), slope(np.full(31, line + 1e-6), v, 0, 3, 0)
        assert np.abs(below[0] - above[0]).max() < 1e-4 and np.abs(below[1] - above[1]).max() < 1e-4


@pytest.mark.parametrize("inputs, expected", PINNED)
def test_five_slopes_are_pinned(inputs, expected):
    u, v, n, seed, k = inputs
    du, dv = slope(u, v, n, seed, k)
    assert float(du) == pytest.approx(expected[0], abs=1e-12)
    assert float(dv) == pytest.approx(expected[1], abs=1e-12)


def test_a_grid_of_points_gives_what_one_point_at_a_time_gives():
    u, v = np.arange(-3, 4, 0.5)[None, :], np.arange(-2, 3, 0.5)[:, None]
    du, dv = slope(u, v, 2, 9, 1)
    assert du.shape == dv.shape == (10, 14)
    for y in range(10):
        for x in range(14):
            one = slope(float(u[0, x]), float(v[y, 0]), 2, 9, 1)
            assert (float(du[y, x]), float(dv[y, x])) == (float(one[0]), float(one[1]))


def test_points_left_of_and_above_the_origin_take_the_same_heights_as_the_rest():
    # The slope at (-1.5, -0.25) is the one pinned above, and it is not the slope at the mirrored point.
    left = slope(np.array([-1.5]), np.array([-0.25]), 3, 7, 1)
    right = slope(np.array([1.5]), np.array([0.25]), 3, 7, 1)
    assert float(left[0][0]) == pytest.approx(PINNED[2][1][0], abs=1e-12)
    assert abs(float(left[0][0]) - float(right[0][0])) > 1e-3
