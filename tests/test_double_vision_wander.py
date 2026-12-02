"""Double vision: the two copies can already wander apart and together, through a profile's waves alone.

No code of the effect was changed for this. `docs/PROFILES.md`, "Waves", lets a profile put up to four slow waves on
`separation` and on `angle`, and this test works out the copies' distance and tilt from that file's formula.
"""

import math

import numpy as np

from conftest import make, profile_data, use
from sensorium.colour import srgb_to_linear
from sensorium.effects import FrameInfo
from sensorium.profile import parse_profile
from sensorium.render import render

HEIGHT, WIDTH = 200, 400


def wander_profile():
    return parse_profile(
        profile_data(
            use(
                "double-vision",
                separation={
                    "curve": [[0, 0], [1, 0.06]],
                    "waves": [
                        {"period": 7.0, "depth": [[0, 0], [1, 0.04]]},
                        {"period": 3.1, "depth": [[0, 0], [1, 0.02]], "phase": 0.4},
                    ],
                },
                angle={"curve": [[0, 0]], "waves": [{"period": 5.3, "depth": [[0, 0], [1, 20.0]], "phase": 0.2}]},
            )
        )
    )


def wanted(t):
    """The separation and the angle at intensity 1 and `t` seconds, from the formula in docs/PROFILES.md:
    clip(curve(i) + sum over the waves of depth(i) * sin(2 * pi * (t / period + phase)), low, high)."""
    separation = 0.06 + 0.04 * math.sin(2 * math.pi * (t / 7.0)) + 0.02 * math.sin(2 * math.pi * (t / 3.1 + 0.4))
    angle = 20.0 * math.sin(2 * math.pi * (t / 5.3 + 0.2))
    return min(max(separation, 0.0), 0.15), min(max(angle, -90.0), 90.0)


def two_copies(out, x0, y0):
    """The centres of light of the two copies of a white pixel: the one on each side of the pixel along x."""
    weight = srgb_to_linear(out)[..., 1]
    ys, xs = np.mgrid[0 : out.shape[0], 0 : out.shape[1]]
    centres = []
    for side in (xs > x0, xs < x0):
        w = np.where(side, weight, 0.0)
        centres.append(np.array([(w * xs).sum() / w.sum(), (w * ys).sum() / w.sum()]))
    return centres


def test_a_profile_with_waves_alone_makes_the_two_copies_wander_apart_and_together():
    use_of = wander_profile().effects[0]
    effect = make(use_of.effect, WIDTH, HEIGHT)
    frame = np.zeros((HEIGHT, WIDTH, 3))
    frame[100, 200] = 1.0
    gaps = []
    for second in range(8):
        # What the renderer does for a frame at this time: the profile's values at intensity 1, then the effect.
        out = effect.apply(frame, use_of.values(1.0, float(second), 1.0), FrameInfo(second, float(second)))
        separation, angle = wanted(float(second))
        first, other = two_copies(out, 200, 100)
        gap = first - other
        gaps.append(np.linalg.norm(gap))
        assert abs(np.linalg.norm(gap) - separation * HEIGHT) <= 0.05, (second, np.linalg.norm(gap), separation * HEIGHT)
        tilt = math.degrees(math.atan2(gap[1], gap[0]))
        assert abs(tilt - angle) <= 0.5, (second, tilt, angle)
    assert min(gaps) < 5.0 and max(gaps) > 20.0, gaps


def test_at_intensity_0_the_wandering_profile_gives_the_frames_back():
    profile = wander_profile()
    frame = np.zeros((HEIGHT, WIDTH, 3), np.uint8)
    frame[100, 200] = 255
    clip = [frame] * 8
    out = list(render(clip, profile, 0.0, fps=1.0))
    assert all(np.array_equal(a, b) for a, b in zip(out, clip))
