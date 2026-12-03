"""Scene mirroring: one side shown again on the other, fading out from the fold line. Sized to what a person would
see (docs/PIPELINE.md, "Working fast")."""

import numpy as np

from conftest import INFO, ROOT, make
from sensorium import flash
from sensorium.colour import srgb_to_linear
from sensorium.effects import get_effect
from sensorium.io import read_image
from sensorium.profile import load_profile
from sensorium.render import render
from sensorium.synth import scene

EFFECT = get_effect("scene-mirroring")
DEFAULTS = {p.name: p.default for p in EFFECT.params}


def mirrored(frame, amount, reach=0.5, centre=0.0, side=0.0, four=0.0):
    height, width = frame.shape[:2]
    values = {**DEFAULTS, "amount": amount, "reach": reach, "centre": centre, "side": side, "four": four}
    return make(EFFECT, width, height).apply(frame, values, INFO)


def photograph():
    return read_image(ROOT / "docs/images/source.png").astype(np.float64) / 255.0


def alike(frame):
    """How alike the two halves are: the correlation of the left half with the right half turned round."""
    half = frame.shape[1] // 2
    left, right = frame[:, :half].mean(axis=-1), frame[:, ::-1][:, :half].mean(axis=-1)
    return float(np.corrcoef(left.ravel(), right.ravel())[0, 1])


def test_off_it_returns_the_very_array_it_was_handed():
    frame = photograph()
    assert mirrored(frame, 0.0) is frame


def test_the_kept_side_is_the_input_and_the_other_is_its_mirror_image_near_the_line():
    frame = photograph()
    height, width = frame.shape[:2]            # 360 by 640: the line is between pixels 319 and 320
    out = mirrored(frame, 1.0, reach=0.5)      # whole for 0.25 of the height from the line: 90 pixels
    assert np.array_equal(out[:, : width // 2], frame[:, : width // 2])
    band = out[:, width // 2 : width // 2 + 88]
    assert np.abs(band - frame[:, width // 2 - 88 : width // 2][:, ::-1]).max() < 1e-9
    # Beyond `reach` (180 pixels) the far side is the input's own numbers.
    assert np.array_equal(out[:, width // 2 + 181 :], frame[:, width // 2 + 181 :])
    # Between, it is a mix: neither the input nor the mirror image.
    between = out[:, width // 2 + 135]
    assert np.abs(between - frame[:, width // 2 + 135]).max() > 0.05
    assert np.abs(between - frame[:, width // 2 - 136]).max() > 0.05


def test_the_two_halves_grow_alike_and_side_keeps_the_other_half():
    frame = photograph()
    assert alike(frame) < 0.3
    assert alike(mirrored(frame, 1.0, reach=2.0)) > 0.999
    assert alike(mirrored(frame, 0.5, reach=2.0)) > alike(frame) + 0.2
    other = mirrored(frame, 1.0, reach=2.0, side=1.0)
    half = frame.shape[1] // 2
    assert np.array_equal(other[:, half:], frame[:, half:])
    assert np.abs(other[:, :half] - frame[:, half:][:, ::-1]).max() < 1e-9


def test_four_shows_the_top_again_below_the_middle():
    frame = photograph()
    out = mirrored(frame, 1.0, reach=2.0, four=1.0)
    height = frame.shape[0]
    top, bottom = out[: height // 2], out[height // 2 :][::-1]
    assert np.abs(top - bottom).max() < 1e-9
    assert alike(out) > 0.999
    # With `four` at 0 the bottom is not the top.
    plain = mirrored(frame, 1.0, reach=2.0)
    assert np.abs(plain[: height // 2] - plain[height // 2 :][::-1]).mean() > 0.05


def test_the_mix_is_of_light():
    frame = np.zeros((36, 64, 3))
    frame[:, :32] = 1.0                         # white on the left, black on the right
    out = mirrored(frame, 0.5, reach=2.0)
    assert np.abs(srgb_to_linear(out[18, 40]) - 0.5).max() < 1e-9


def test_a_line_off_the_middle_and_odd_shapes_come_back_whole():
    frame = photograph()
    out = mirrored(frame, 1.0, reach=0.6, centre=-0.15)
    line = (640 - 1) / 2 - 0.15 * 640           # 223.5
    assert np.array_equal(out[:, :224], frame[:, :224])
    assert np.abs(out[:, 224:300] - frame[:, 148:224][:, ::-1]).max() < 1e-9
    assert line == 223.5
    for height, width in ((1, 1), (1, 9), (9, 1), (7, 13), (90, 51), (51, 90)):
        odd = scene(width, height) / 255.0
        for centre in (-0.3, 0.0, 0.3):
            got = mirrored(odd, 1.0, reach=2.0, centre=centre, four=1.0)
            assert got.shape == odd.shape and np.isfinite(got).all()
            assert got.min() >= 0.0 and got.max() <= 1.0
    flat = np.full((45, 80, 3), 0.37)
    assert np.array_equal(mirrored(flat, 1.0, reach=2.0, four=1.0), flat)


def test_two_sizes_of_frame_fold_the_same_part_of_the_picture():
    small, large = scene(160, 90) / 255.0, scene(320, 180) / 255.0
    a = mirrored(small, 1.0, reach=0.6)
    b = mirrored(large, 1.0, reach=0.6)
    for part in (0.55, 0.7, 0.8, 0.95):         # how far across: inside the whole part, the fade and beyond it
        changed_small = np.abs(a[:, int(part * 160)] - small[:, int(part * 160)]).max() > 1e-6
        changed_large = np.abs(b[:, int(part * 320)] - large[:, int(part * 320)]).max() > 1e-6
        assert changed_small == changed_large, part


def test_a_fold_that_comes_and_goes_adds_no_flashing_to_a_pan():
    wide = scene(480, 90)
    frames = [wide[:, 4 * k : 4 * k + 160] for k in range(48)]
    profile = load_profile(ROOT / "tests/profiles/mirrored.json")
    out = list(render(frames, profile, 1.0, fps=24.0))
    assert flash.measure(out, 24.0).worst_block <= max(flash.measure(frames, 24.0).worst_block, 1.0)


def test_it_is_what_the_test_profile_renders():
    frame = read_image(ROOT / "docs/images/source.png")
    profile = load_profile(ROOT / "tests/profiles/mirrored.json")
    out = next(iter(render([frame], profile, 1.0)))
    expected = mirrored(frame.astype(np.float64) / 255.0, 0.9, reach=0.6, four=0.5)
    assert np.abs(out.astype(np.float64) - expected * 255.0).max() <= 0.5 + 1e-9
    assert np.array_equal(next(iter(render([frame], profile, 0.0))), frame)
