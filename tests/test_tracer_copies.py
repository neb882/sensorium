"""Tracers as separate copies (`copies` 1 or more, FX-20): the few checks its order names.

The trail as one smooth fade (`copies` 0) is in test_tracers.py, and `tests/golden/tracers.json` holds its pixels
on the disc clip as they were before `copies` was added.
"""

import numpy as np
import pytest

from conftest import ROOT, make
from sensorium import synth
from sensorium.colour import srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.flash import measure
from sensorium.io import read_image
from sensorium.profile import load_profile, parse_profile
from sensorium.render import render

EFFECT = get_effect("tracers")
SOFT = next(p.default for p in EFFECT.params if p.name == "soft")
PROFILE = ROOT / "tests/profiles/trail-copies.json"  # three copies, an eighth of a second apart: three frames at 24 a second
CLIPS = {"bright disc": synth.disc(24), "dark disc": [255 - f for f in synth.disc(24)]}
FPS = 24.0


def linear(picture):
    return srgb_to_linear(picture.astype(np.float64) / 255.0)


def disc_centre(index, frames=24, width=160, height=120):
    """Where `synth.disc` puts the disc's centre in a frame, as a pixel."""
    angle = 2 * np.pi * index / frames
    return round(height / 2 + 0.3 * height * np.sin(angle)), round(width / 2 + 0.3 * width * np.cos(angle))


def between(a, b):
    return (a[0] + b[0]) // 2, (a[1] + b[1]) // 2


def tracers(copies, gap=0.1, opacity=1.0, persistence=0.5):
    def hold(value):
        return [[0, value], [1, value]]

    params = {"opacity": [[0, 0], [1, opacity]], "persistence": hold(persistence), "copies": hold(copies), "gap": hold(gap)}
    use = {"effect": "tracers", "standing": "guessed", "source": "Chosen by a test.", "params": params}
    return parse_profile({"format": 1, "name": "test", "class": "test", "about": "For a test.", "effects": [use]})


def test_at_copies_0_the_gap_changes_nothing():
    frames = CLIPS["bright disc"]
    plain = list(render(frames, load_profile(ROOT / "tests/profiles/tracers.json"), 1.0, fps=FPS))
    assert all(np.array_equal(a, b) for a, b in zip(render(frames, tracers(0, gap=0.5, opacity=0.9, persistence=2), 1.0, fps=FPS), plain))


@pytest.mark.parametrize("clip", CLIPS)
def test_the_frame_holds_the_disc_and_three_fainter_discs_with_the_ground_between_them(clip):
    frames = CLIPS[clip]
    out = list(render(frames, load_profile(PROFILE), 1.0, fps=FPS))
    # Moments are kept at frames 0, 3, 6 and 9. Frame 11 is two frames after the newest, so three copies show.
    here, places = disc_centre(11), [disc_centre(9), disc_centre(6), disc_centre(3)]
    disc, frame = linear(frames[11])[here], linear(frames[11])
    assert np.array_equal(out[11][here], frames[11][here]), "the disc itself is changed"
    shares = []
    for place in places:
        assert np.abs(disc - frame[place]).max() > 0.2, "the place is not ground in frame 11"
        mark = linear(out[11])[place] - frame[place]
        shares.append(float(mark @ (disc - frame[place]) / ((disc - frame[place]) ** 2).sum()))
    # The part of the way from the ground to the disc's colour: opacity 0.9 times the strength at 2, 5 and 8 frames.
    wanted = [0.9 * (1 - age / 0.375) * 0.5**age for age in (2 / 24, 5 / 24, 8 / 24)]
    assert np.allclose(shares, wanted, atol=0.02), (shares, wanted)
    assert shares[0] > shares[1] > shares[2] > 0.05
    # Between the disc and the newest copy, and between one copy and the next, the ground is the ground's own.
    # The disc is 19 pixels across and moves 11 a frame, so half way between two of these places is ground.
    for gap in (between(here, places[0]), between(places[0], places[1]), between(places[1], places[2])):
        assert np.abs(out[11][gap].astype(int) - frames[11][gap].astype(int)).max() <= 3, gap


def test_a_copy_fades_in_small_steps_and_is_gone_after_three_gaps_with_no_pop():
    frames = [f.astype(np.float64) / 255.0 for f in CLIPS["bright disc"]]
    instance = make(EFFECT, 160, 120, fps=FPS)
    values = {"opacity": 1.0, "persistence": 1.0, "copies": 3.0, "gap": 0.125, "soft": SOFT}
    out = [instance.apply(f, values, FrameInfo(i, i / FPS)) for i, f in enumerate(frames)]
    place = disc_centre(3)  # the disc's place at a kept moment
    full = np.linalg.norm(srgb_to_linear(frames[3][place]) - srgb_to_linear(frames[4][place]))
    left = [np.linalg.norm(srgb_to_linear(out[n][place]) - srgb_to_linear(frames[n][place])) / full for n in range(4, 16)]
    series = [1.0, *left]  # at frame 3 the place holds the disc itself
    steps = -np.diff(series)
    # A straight fall over nine frames, and the halving in a second on top of it.
    assert steps.max() <= 1 / 9 + 0.03, steps
    assert (steps[:8] > 0.05).all(), steps
    assert all(np.array_equal(out[n][place], frames[n][place]) for n in range(12, 16)), "the copy outlives three gaps"
    assert left[7] < 0.12, "the copy's last frame is not faint: it would pop out"


@pytest.mark.parametrize("fps", [24.0, 30.0, 60.0])
def test_a_moment_is_kept_from_the_first_frame_at_or_after_it_at_any_frame_rate_and_the_memory_holds_three(fps):
    # Each frame is one flat grey of its own, so a kept copy says which frame it was kept from.
    count = int(2 * fps)
    greys = [np.full((2, 2, 3), (20 + n) / 255.0) for n in range(count)]
    instance = make(EFFECT, 2, 2, fps=fps)
    values = {"opacity": 1.0, "persistence": 0.5, "copies": 3.0, "gap": 0.1, "soft": SOFT}
    kept = {}
    for n, grey in enumerate(greys):
        instance.apply(grey, values, FrameInfo(n, n / fps))
        assert len(instance.kept) <= 3
        moment, copy = instance.kept[-1]
        kept.setdefault(round(moment / 0.1), (moment, int(np.argmin([np.abs(srgb_to_linear(g) - copy).max() for g in greys]))))
    assert sorted(kept) == list(range(20)), "a moment every tenth of a second"
    for k, (moment, frame) in kept.items():
        assert abs(moment - k * 0.1) < 1e-9
        assert -1e-9 <= frame / fps - k * 0.1 < 1 / fps - 1e-9, (k, frame)


def test_the_profile_is_repeatable_and_gives_the_input_back_at_intensity_0():
    profile = load_profile(PROFILE)
    bright, dark = CLIPS["bright disc"], CLIPS["dark disc"]
    first = list(render(bright, profile, 1.0, fps=FPS))
    assert any(not np.array_equal(a, b) for a, b in zip(first, bright)), "no copy was drawn"
    # A render after a render of another clip, and one after a render of the same clip: neither starts with copies.
    list(render(dark, profile, 1.0, fps=FPS))
    for again in range(2):
        assert all(np.array_equal(a, b) for a, b in zip(render(bright, profile, 1.0, fps=FPS), first)), again
    for frames in (bright, dark):
        assert all(np.array_equal(a, b) for a, b in zip(render(frames, profile, 0.0, fps=FPS), frames))


def pan():
    """The photograph, a window of 480 by 270 at row 40, moved 160 pixels sideways over 288 frames (FX-18, Do 4)."""
    photo = read_image(ROOT / "docs/images/source.png")
    return [photo[40:310, x : x + 480] for x in (int(160 * i / 287) for i in range(288))]


# The order's eight cases are the two clips at 3 and 6 copies, at 24 and 60 frames a second, at opacity 1. All eight
# were measured (docs/reports/FX-20.md). The pan takes a quarter of a minute to render, so two of its four run here.
FLASH_CASES = [("disc", 3, 24.0), ("disc", 3, 60.0), ("disc", 6, 24.0), ("disc", 6, 60.0), ("pan", 3, 24.0), ("pan", 6, 60.0)]


@pytest.mark.parametrize("clip, copies, fps", FLASH_CASES)
def test_separate_copies_do_not_make_a_clip_flash(clip, copies, fps):
    inputs = synth.disc() if clip == "disc" else pan()
    outputs = list(render(inputs, tracers(copies), 1.0, fps=fps))
    assert any(not np.array_equal(a, b) for a, b in zip(inputs, outputs)), "no copy was drawn"
    before, after = measure(inputs, fps), measure(outputs, fps)
    print(clip, copies, fps, "worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after")
    assert after.worst_block <= 3 and after.worst_block <= before.worst_block + 1, (before, after)
