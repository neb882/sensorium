"""External hallucination, its lowest level (FX-22): soft dark blobs that bloom in bursts and drift.

`tests/test_effects.py` finds the effect by itself and holds it unchanged at its defaults, repeatable and in range.
This file holds what the order asks for: a blob's middle loses `darkness` of its light at the height of its life and
the far corner is untouched, two sizes of frame show the same blobs, a blob never comes in at one frame, nothing
is remembered from frame to frame, a still picture is the middle of the first burst, and at the top of the ranges
no block of a flat grey or of a slow pan of the photograph flashes more than 2.5 times a second.
"""

import math

import numpy as np
import pytest
from PIL import Image

from conftest import ROOT
from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Context, FrameInfo
from sensorium.effects.external_hallucination import ExternalHallucination, blobs, envelope, keeps
from sensorium.effects.nystagmus import span
from sensorium.flash import measure
from sensorium.io import read_image
from sensorium.profile import load_profile, parse_profile
from sensorium.render import render

DEFAULTS = {p.name: p.default for p in ExternalHallucination.params}
TOP = {"darkness": 0.85, "count": 8, "size": 0.2, "every": 2.0, "life": 1.0, "drift": 0.3, "spread": 0.6, "feather": 1.0}


def effect(seed=0, fps=24.0, width=640, height=360):
    return ExternalHallucination(Context(width, height, fps, np.random.default_rng(seed)))


def values(**changes):
    return {**DEFAULTS, **changes}


def profile(setting):
    params = {k: ([[0, 0], [1, v]] if k == "darkness" else [[0, v], [1, v]]) for k, v in setting.items()}
    return parse_profile({
        "format": 1,
        "name": "dark-shapes-at-the-top",
        "class": "test",
        "about": "A profile for the tests: external hallucination at the top of its ranges. It stands for no substance.",
        "effects": [{"effect": "external-hallucination", "standing": "guessed", "source": "Chosen by a test.",
                     "params": params}],
    })


def grey(level=0.8, width=640, height=360):
    return np.full((height, width, 3), level)


def test_a_blob_middle_loses_darkness_of_its_light_and_the_far_corner_is_untouched():
    made = effect(seed=3)
    setting = values(darkness=0.6, count=1, drift=0.0)
    frame = grey()
    out = made.apply(frame, setting, FrameInfo(0, 0.0))  # 0 seconds: the middle of the first burst
    (blob,) = blobs(made.seed, 0.0, setting, 640, 360)
    assert blob["cover"] == 1.0
    unit = span(360, 640)
    px, py = blob["x"] * unit + 319.5, blob["y"] * unit + 179.5
    x, y = int(round(px)), int(round(py))
    assert 0 <= x < 640 and 0 <= y < 360, "the blob starts inside the frame"
    wanted = linear_to_srgb(srgb_to_linear(np.array([0.8])) * (1.0 - 0.6))[0]
    assert out[y, x] == pytest.approx([wanted] * 3, abs=1e-12)
    # The corner farthest from the blob keeps the input's own numbers.
    cx, cy = (0 if px > 319.5 else 639), (0 if py > 179.5 else 359)
    assert np.array_equal(out[cy, cx], frame[cy, cx])
    assert (out <= frame).all() and (out >= 0.0).all()


def test_two_sizes_of_frame_show_the_same_blobs():
    setting = values(darkness=0.8, count=8, size=0.12)
    small = effect(seed=5, width=320, height=180).apply(grey(width=320, height=180), setting, FrameInfo(0, 0.3))
    large = effect(seed=5, width=1280, height=720).apply(grey(width=1280, height=720), setting, FrameInfo(0, 0.3))
    assert (small < 0.8).mean() > 0.02, "the blobs are drawn"
    shrunk = srgb_to_linear(large).reshape(180, 4, 320, 4, 3).mean(axis=(1, 3))
    difference = np.abs(linear_to_srgb(shrunk) - small).mean()
    print("mean difference after resizing:", difference)
    assert difference < 0.01


def test_a_blob_comes_in_and_goes_slowly_at_the_defaults():
    """At 24 frames a second and the defaults no blob's middle darkens by more than a tenth of `darkness` between
    two frames: what a blob takes is `darkness` times its strength, so its strength moves by at most 0.1."""
    seed = effect(seed=1).seed
    strengths = {}
    last = int(3 * DEFAULTS["every"] * 24) - 1
    for frame in range(last + 1):
        for blob in blobs(seed, frame / 24.0, values(darkness=0.5), 640, 360):
            strengths.setdefault((blob["n"], blob["j"]), []).append((frame, blob["cover"]))
    assert len(strengths) >= 10
    largest = 0.0
    for series in strengths.values():
        frames = [f for f, _ in series]
        assert frames == list(range(frames[0], frames[-1] + 1)), "a blob is alive in one run of frames"
        # Before a blob's first frame and after its last it takes nothing, but for the clip's own first and last
        # frames: the clip opens in the middle of the first burst, and that is no step between two frames.
        covers = [c for _, c in series]
        covers = ([0.0] if frames[0] > 0 else []) + covers + ([0.0] if frames[-1] < last else [])
        largest = max(largest, max(abs(b - a) for a, b in zip(covers, covers[1:])))
    print("largest step of a blob's strength between frames:", largest)
    assert 0.05 < largest <= 0.1


def test_the_envelope_rises_over_a_fifth_holds_and_falls_over_two_fifths():
    assert envelope(0.0) == 0.0 and envelope(1.0) == 0.0
    assert envelope(0.2) == 1.0 and envelope(0.5) == 1.0 and envelope(0.6) == 1.0
    assert envelope(0.1) == pytest.approx(0.5) and envelope(0.8) == pytest.approx(0.5)
    parts = np.linspace(0.0, 1.0, 2001)
    rising = [envelope(p) for p in parts if p <= 0.2]
    assert all(b >= a for a, b in zip(rising, rising[1:]))


def test_nothing_is_remembered_from_frame_to_frame():
    """A frame drawn alone, as a seek draws it, is the frame of a render."""
    setting = values(darkness=0.7, count=6, every=3.0, life=2.0, drift=0.2)
    frame = grey(0.6, 320, 180)
    first = effect(seed=2, width=320, height=180)
    drawn = [first.apply(frame, setting, FrameInfo(i, i / 24.0)) for i in range(0, 90, 7)]
    for k, i in enumerate(range(0, 90, 7)):
        alone = effect(seed=2, width=320, height=180).apply(frame, setting, FrameInfo(0, i / 24.0))
        assert np.array_equal(alone, drawn[k])


def test_a_still_picture_is_the_middle_of_the_first_burst():
    made = load_profile(ROOT / "tests/profiles/dark-shapes.json")
    picture = (grey(0.7, 320, 180) * 255).round().astype(np.uint8)
    still = next(render([picture], made, 1.0, fps=None))
    first = next(render([picture], made, 1.0, fps=24.0))
    assert np.array_equal(still, first)
    assert not np.array_equal(still, picture), "the first burst shows in a still"
    seed = effect(seed=0).seed
    assert {b["cover"] for b in blobs(seed, 0.0, values(darkness=0.5), 320, 180)} == {1.0}


def test_the_keep_is_one_where_no_blob_is_and_never_below_zero():
    setting = values(darkness=0.85, **{k: v for k, v in TOP.items() if k != "darkness"})
    keep = keeps(123, 0.2, setting, 320, 180)
    assert keep.max() == 1.0 and keep.min() >= 0.0 and (keep < 1.0).any()


def pan(frames=240):
    """The photograph, a window of 480 by 270 at row 40, moved sideways slowly (the pan of
    tests/test_visual_acuity_enhancement.py), its first `frames` frames: 10 seconds at 24 a second."""
    photo = read_image(ROOT / "docs/images/source.png")
    return [photo[40:310, x : x + 480] for x in (int(160 * i / 287) for i in range(288))][:frames]


@pytest.mark.parametrize("clip", ["grey", "pan"])
def test_the_top_of_the_ranges_does_not_flash(clip):
    """10 seconds at 24 frames a second, at the top of every range, of a flat grey of 0.8 and of a slow pan of the
    photograph: no block flashes more than 2.5 times a second."""
    fps = 24.0
    if clip == "grey":
        inputs = [np.full((180, 320, 3), round(0.8 * 255), np.uint8)] * 240
    else:
        inputs = pan()
    outputs = list(render(inputs, profile(TOP), 1.0, fps=fps))
    changed = sum(not np.array_equal(a, b) for a, b in zip(inputs, outputs))
    assert changed > 60, "the blobs are drawn"
    before, after = measure(inputs, fps), measure(outputs, fps)
    print(clip, "worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after")
    assert after.worst_block <= 2.5, after


def test_the_photograph_is_darkened_where_the_blobs_are(tmp_path):
    """Renders the photograph at the middle of the first burst and checks the change is a darkening of a part of it."""
    photo = read_image(ROOT / "docs/images/source.png")
    out = next(render([photo], profile({"darkness": 0.8, "count": 8, "size": 0.12}), 1.0))
    darker = out.astype(int).sum(-1) < photo.astype(int).sum(-1)
    lighter = out.astype(int).sum(-1) > photo.astype(int).sum(-1)
    assert 0.01 < darker.mean() < 0.3 and not lighter.any()
    Image.fromarray(out).save(tmp_path / "photograph.png")
    assert math.isfinite(float(out.mean()))


# --- FX-27: `feather` softens a blob's rim into a smoky halo ------------------------------------------------------


def test_feather_spreads_a_halo_past_the_rim_and_keeps_the_core():
    """One blob at the middle of the first burst: at `feather` 1 some of its darkness reaches 1.4 times its radius
    in every direction, where at `feather` 0 none does, and its centre is as dark as at `feather` 0."""
    seed = effect(seed=4).seed
    setting = values(darkness=0.8, count=1, drift=0.0, size=0.15)
    (blob,) = blobs(seed, 0.0, setting, 640, 360)
    unit = span(360, 640)
    px, py = blob["x"] * unit + 319.5, blob["y"] * unit + 179.5
    plain = keeps(seed, 0.0, setting, 640, 360)
    feathered = keeps(seed, 0.0, values(darkness=0.8, count=1, drift=0.0, size=0.15, feather=1.0), 640, 360)
    middle = int(round(py)), int(round(px))
    assert feathered[middle] == plain[middle] == 0.0
    inside = 0
    for angle in np.linspace(0.0, 2.0 * np.pi, 16, endpoint=False):
        x = int(round(px + 1.4 * blob["radius"] * unit * np.cos(angle)))
        y = int(round(py + 1.4 * blob["radius"] * unit * np.sin(angle)))
        if not (0 <= x < 640 and 0 <= y < 360):
            continue
        inside += 1
        assert feathered[y, x] < 1.0 and plain[y, x] == 1.0, angle
    assert inside >= 8, "most of the ring is inside the frame"
    # The halo only adds darkness: nowhere is a pixel lighter than at feather 0.
    assert (feathered <= plain).all()
