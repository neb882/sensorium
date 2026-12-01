"""Reading a picture at shifted points, which every effect that moves pixels is built on."""

import numpy as np

from sensorium import synth
from sensorium.warp import grid, sample

SCENE = synth.scene().astype(np.float64) / 255.0


def test_reading_a_picture_at_its_own_grid_gives_it_back_exactly():
    x, y = grid(*SCENE.shape[:2])
    assert x.shape == y.shape == SCENE.shape[:2]
    assert (x[5, 7], y[5, 7]) == (7.0, 5.0)
    assert np.array_equal(sample(SCENE, x, y), SCENE)


def test_a_shift_by_whole_pixels_moves_the_picture_and_repeats_the_edge():
    x, y = grid(*SCENE.shape[:2])
    out = sample(SCENE, x - 3, y + 2)  # each pixel reads 3 to its left and 2 below
    assert np.array_equal(out[:-2, 3:], SCENE[2:, :-3])
    assert np.array_equal(out[10, :3], np.repeat(SCENE[12, :1], 3, axis=0)), "the left edge is repeated"
    assert np.array_equal(out[-2:, 20], np.repeat(SCENE[-1:, 17], 2, axis=0)), "the bottom edge is repeated"


def test_a_point_between_pixels_is_the_mix_of_the_four_around_it_by_closeness():
    picture = np.array([[[0.0], [1.0]], [[2.0], [4.0]]])
    read = lambda x, y: float(sample(picture, np.array([[x]]), np.array([[y]]))[0, 0, 0])
    assert read(0.5, 0.0) == 0.5
    assert read(0.0, 0.5) == 1.0
    assert read(0.5, 0.5) == 1.75
    assert read(0.25, 0.0) == 0.25
    assert read(1.0, 0.75) == 1.0 * 0.25 + 4.0 * 0.75


def test_a_smooth_ramp_stays_the_same_ramp_under_any_shift_inside_the_picture():
    x, y = grid(40, 60)
    ramp = (0.01 * x + 0.02 * y)[..., None]
    out = sample(ramp, x[5:30, 5:50] + 0.37, y[5:30, 5:50] - 2.6)
    assert np.allclose(out[..., 0], 0.01 * (x[5:30, 5:50] + 0.37) + 0.02 * (y[5:30, 5:50] - 2.6), atol=1e-12)


def test_points_far_outside_read_the_nearest_edge_and_never_fail():
    x = np.array([[-50.0, 1e9], [3.0, 3.0]])
    y = np.array([[4.0, 4.0], [-1e9, 1e9]])
    out = sample(SCENE, x, y)
    assert np.array_equal(out[0, 0], SCENE[4, 0]) and np.array_equal(out[0, 1], SCENE[4, -1])
    assert np.array_equal(out[1, 0], SCENE[0, 3]) and np.array_equal(out[1, 1], SCENE[-1, 3])


def test_the_output_has_the_shape_of_the_points_and_the_picture_is_not_written_into():
    before = SCENE.copy()
    x, y = grid(10, 16)
    out = sample(SCENE, x * 4.5, y * 3.25)
    assert out.shape == (10, 16, 3) and out.dtype == np.float64
    assert np.array_equal(SCENE, before)
    assert out.min() >= SCENE.min() and out.max() <= SCENE.max(), "a mix cannot leave the range of what it mixes"
