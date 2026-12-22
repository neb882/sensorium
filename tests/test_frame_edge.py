"""The frame's edge in the four effects that read past it (FX-38, fault 4 of docs/EFFECTS.md, "Faults seen by a
second model"): `double-vision`, `stepped-copies`, `chromatic-aberration` and `nystagmus`. Until FX-38 each read the
picture as a mirror on the edge shows it where a shift took a read beyond the frame, which drew a folded strip along
the border at large strengths. Now a read beyond the frame drops out (`sensorium.warp.inside`).

The check: a flat grey frame with a white line 4 pixels in from the left edge (and one 4 in from the right), at each
effect's top. A mirrored read would show a copy of the line where the shift reaches 4 pixels beyond the edge; there the
frame must stay grey.

From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Each of the four fails on
the code before FX-38.
"""

import numpy as np
import pytest

from conftest import make
from sensorium.colour import srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.effects.nystagmus import place, span
from sensorium.warp import FEATHER, inside

HEIGHT, WIDTH, IN = 180, 320, 4


def lined():
    frame = np.full((HEIGHT, WIDTH, 3), 0.5)
    frame[:, IN] = 1.0
    frame[:, WIDTH - 1 - IN] = 1.0
    return frame


def grey(out, columns, channel=None):
    """The largest step from grey 0.5 in the columns, in one channel or all."""
    part = out[:, columns] if channel is None else out[:, columns, channel]
    return np.abs(part - 0.5).max()


def test_a_read_counts_whole_inside_the_frame_and_falls_to_nothing_over_the_feather_beyond_it():
    feather = 2.0
    x = np.array([-3.0, -2.0, -1.0, 0.0, 5.0, 9.0, 10.0, 11.0])
    w = inside(x, np.full_like(x, 3.0), 7, 10, feather)
    assert list(w) == [0.0, 0.0, 0.5, 1.0, 1.0, 1.0, 0.5, 0.0]
    w = inside(np.full(3, 4.0), np.array([-1.0, 6.0, 7.0]), 7, 10, feather)
    assert list(w) == [0.5, 1.0, 0.5]
    assert max(FEATHER * span(HEIGHT, WIDTH), 1.0) < IN, "the line lies further in than the feather"


def test_double_vision_at_its_top_shows_no_mirrored_line():
    effect = get_effect("double-vision")
    out = make(effect, WIDTH, HEIGHT).apply(lined(), {"separation": 0.15, "angle": 0.0, "balance": 0.5}, FrameInfo(0, 0.0))
    half = 0.5 * 0.15 * HEIGHT  # 13.5: the first copy reads 13.5 to the left, the second 13.5 to the right
    mirrored = [int(half - IN), int(half - IN) + 1, WIDTH - 1 - int(half - IN) - 1, WIDTH - 1 - int(half - IN)]
    assert grey(out, mirrored) < 1e-9, mirrored
    # The copies of the lines that lie inside the frame are there.
    assert grey(out, [int(half + IN), WIDTH - 1 - int(half + IN)]) > 0.1


def test_stepped_copies_at_their_top_show_no_mirrored_line():
    effect = get_effect("stepped-copies")
    values = {"reach": 0.2, "copies": 4.0, "angle": 0.0, "solidity": 0.8, "fade": 0.0, "place": 0.0, "rays": 0.0, "clear": 0.0}
    out = make(effect, WIDTH, HEIGHT).apply(lined(), values, FrameInfo(0, 0.0))
    steps = [k / 4 * 0.2 * HEIGHT for k in range(1, 5)]  # 9, 18, 27 and 36 pixels to the right
    assert grey(out, [int(d - IN) for d in steps]) < 1e-9
    assert grey(out, [int(d + IN) for d in steps]) > 0.05


def test_colour_fringes_at_their_top_show_no_mirrored_line():
    effect = get_effect("chromatic-aberration")
    values = {"spread": 0.05, "outward": 0.0, "clear": 0.0, "angle": 0.0}
    out = make(effect, WIDTH, HEIGHT).apply(lined(), values, FrameInfo(0, 0.0))
    shift = 0.05 * HEIGHT  # 9: the red reads 9 pixels to the left, the blue 9 to the right
    assert grey(out, [int(shift - IN)], channel=0) < 1e-9
    assert grey(out, [WIDTH - 1 - int(shift - IN)], channel=2) < 1e-9
    assert grey(out, [int(shift + IN)], channel=0) > 0.1 and grey(out, [WIDTH - 1 - int(shift + IN)], channel=2) > 0.1


def test_nystagmus_at_its_top_shows_no_mirrored_line_before_the_snap():
    effect = get_effect("nystagmus")
    values = {"speed": 0.03, "rate": 0.5, "direction": 0.0, "exposure": 0.0, "unevenness": 0.0}
    # Just before the snap the picture stands 0.03 of the fitted height (5.4 pixels) to the right.
    out = make(effect, WIDTH, HEIGHT, fps=24.0).apply(lined(), values, FrameInfo(0, 0.999))
    travel = place(0.999, 0.03, 0.5, 0.0, 0)[0] * span(HEIGHT, WIDTH)
    assert 5.3 < travel < 5.4
    assert grey(out, [int(travel - IN), int(travel - IN) + 1]) < 1e-9
    assert grey(out, [int(travel + IN), int(travel + IN) + 1]) > 0.1


@pytest.mark.parametrize("name, values", [
    ("double-vision", {"separation": 0.15, "angle": 25.0, "balance": 0.3}),
    ("stepped-copies", {"reach": 0.2, "copies": 6.0, "angle": 140.0, "solidity": 0.8, "fade": 0.3, "place": 0.0, "rays": 0.4, "clear": 0.0}),
    ("chromatic-aberration", {"spread": 0.05, "outward": 0.5, "clear": 0.0, "angle": -60.0}),
])
def test_a_flat_frame_stays_flat_at_the_edges(name, values):
    # Where a copy drops out its light goes to what is inside, so a flat picture keeps its light to the last pixel.
    frame = np.full((HEIGHT, WIDTH, 3), 0.3)
    out = make(get_effect(name), WIDTH, HEIGHT).apply(frame, values, FrameInfo(0, 0.0))
    assert np.abs(srgb_to_linear(out) - srgb_to_linear(frame)).max() < 1e-12
