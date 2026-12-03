"""Dark edge: the picture darkens toward its edges and corners, and the middle stays as it was.

The Effect Index has no entry for this, so the effect takes a plain name. It is built to docs/REFERENCES.md: the
dark edge round the frame in reference videos 1, 2, 4 and 5. A tinted edge (the references' is often red-brown) and
an edge that closes from top and bottom like eyelids are not built yet.

The edge as moving smoke (FX-31). Video 4 has thick moving smoke 0.18 to 0.30 deep at the top and both sides, which
surges in and pulls back every 10.0 seconds (docs/REFERENCES.md, the table of the dark edge and smoke). Five
parameters make it, each leaving the still, smooth edge as it was at its default:

- `smoke` breaks up the edge's inner boundary with the cloud of visual haze (`cloud` in
  sensorium/effects/visual_haze.py), whose larger hills are `SMOKE_ACROSS` (0.3) of the fitted height across. At 1
  the distance at which the darkening starts moves in by up to `SMOKE_SHIFT` (0.25) of the way to the centre where
  the cloud is whole, and out by as much where there is none. The darkening inside the band is uneven by the same
  cloud: where there is none it is `UNEVEN` (half) as dark. Both figures are guessed.
- `drift` moves the smoke's pattern up the frame and changes its shape, as `rise` moves the haze.
- `surge` makes the reach grow by up to half of itself and come back, on a raised cosine, once every `loop`
  seconds: the reach is as set at 0 seconds and at each whole loop, and largest at each half.
- `spare` spares the middle of the bottom edge, so the smoke keeps to the top and the sides. At 1 the darkening is
  none on the bottom row within `SPARE_FLAT` of the half-width round the centre, and comes back by a smooth step
  toward the sides and toward the middle of the height (guessed).

The smoke and the surge are functions of the frame's seconds and the effect's seed, with no memory. A still picture
is the frame at 0 seconds. The seed is drawn when the effect is made, from its own stream, as visual haze's is.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.visual_haze import cloud

# The smoke's cloud: its larger lattice step as a part of the fitted height, its cuts (further apart than the haze's,
# so that most of the frame lies between them and the boundary moves smoothly), and its surfaces, streams 0 and 1 of
# the effect's seed. Guessed.
SMOKE_ACROSS = 0.3
SMOKE_CUTS = (-0.25, 0.25)
STREAM = 0
# At `smoke` 1: how far the start of the darkening moves in or out, as a share of the way from a corner to the
# centre, and how dark the band is where the cloud is none, as a share of where it is whole. Guessed.
SMOKE_SHIFT = 0.25
UNEVEN = 0.5
# At `surge` 1 the reach grows by this share of itself at the height of a surge.
SURGE_GROWTH = 0.5
# At `spare` 1: the part of the half-width round the centre that is wholly spared on the bottom row. Guessed.
SPARE_FLAT = 0.4


def smoothstep(s: np.ndarray) -> np.ndarray:
    return s * s * (3.0 - 2.0 * s)


def rho_of(width: int, height: int) -> np.ndarray | None:
    """Each pixel's distance from the frame's centre as a share of the centre's distance to a corner, height by
    width; None for a one-pixel frame, which has no edge."""
    y, x = np.mgrid[0:height, 0:width].astype(np.float64)
    dx, dy = x - (width - 1) / 2, y - (height - 1) / 2
    corner = np.hypot((width - 1) / 2, (height - 1) / 2)
    if corner == 0.0:
        return None
    return np.hypot(dx, dy) / corner


def weights(width: int, height: int, reach: float) -> np.ndarray:
    """How much of the darkening each pixel gets, height by width, 0 to 1.

    `rho` is a pixel's distance from the frame's centre as a share of the centre's distance to a corner: 0 at the
    centre, 1 at a corner. The weight is 0 where `rho` is at most `1 - reach` and rises smoothly to 1 at `rho` 1.
    """
    rho = rho_of(width, height)
    if rho is None:  # a one-pixel frame has no edge
        return np.zeros((height, width))
    s = np.clip((rho - (1.0 - reach)) / reach, 0.0, 1.0)
    return smoothstep(s)


def surged(reach: float, surge: float, loop: float, seconds: float) -> float:
    """The reach at this time: `reach` at 0 seconds and at each whole loop, grown by `surge` times SURGE_GROWTH of
    itself at each half loop, on a raised cosine."""
    if surge == 0.0:
        return reach
    rise = 0.5 * (1.0 - np.cos(2.0 * np.pi * seconds / loop))
    return reach * (1.0 + SURGE_GROWTH * surge * rise)


def spared(width: int, height: int, spare: float) -> np.ndarray:
    """What part of the darkening each pixel keeps, height by width: 1 everywhere at `spare` 0. At `spare` 1 it is 0
    on the bottom row within SPARE_FLAT of the half-width round the centre, and comes back by a smooth step to 1 at
    the side edges and at the middle of the height; at and above the middle row it is 1."""
    middle_row = (height - 1) / 2.0
    rows = np.arange(height, dtype=np.float64)
    down = np.clip((rows - middle_row) / middle_row, 0.0, 1.0) if middle_row > 0.0 else np.ones(height)
    middle_column = (width - 1) / 2.0
    columns = np.arange(width, dtype=np.float64)
    if middle_column > 0.0:
        out = np.abs(columns - middle_column) / middle_column
        side = np.clip((out - SPARE_FLAT) / (1.0 - SPARE_FLAT), 0.0, 1.0)
    else:
        side = np.zeros(width)
    share = smoothstep(down)[:, None] * (1.0 - smoothstep(side))[None, :]
    return 1.0 - spare * share


@register
class DarkEdge(Effect):
    name = "dark-edge"
    title = "Dark edge"
    index_entry = False
    built_to = "docs/REFERENCES.md: the dark edge round the frame in reference videos 1, 2, 4 and 5"
    summary = (
        "The picture darkens toward its edges and corners, smoothly or in banks of smoke that move and surge, and "
        "the middle stays as it was."
    )
    params = (
        Param(
            "darkness",
            0.0,
            1.0,
            0.0,
            "The share of the light taken away at the corners, in linear light. Every pixel is multiplied by 1 "
            "minus this times its weight, so colour is kept and only brightness falls.",
            strength=True,
        ),
        Param(
            "reach",
            0.1,
            1.0,
            0.5,
            "How far the darkening reaches in from the corners, as a share of the way to the centre. At 1 the "
            "darkening starts at the centre.",
        ),
        Param(
            "smoke",
            0.0,
            1.0,
            0.0,
            "How far the edge's inner boundary is broken up into banks of smoke. At 1 the place where the darkening "
            "starts moves in and out by up to a quarter of the way to the centre, by a smooth cloud whose larger "
            "hills are 0.3 of the fitted height across, and the darkening is half as dark where the cloud is thin. "
            "At 0 the edge is a smooth ring. It changes nothing while darkness is 0.",
        ),
        Param(
            "drift",
            0.0,
            0.2,
            0.03,
            "How fast the smoke moves up the frame, in fitted heights a second. It changes shape slowly as it "
            "goes, to a new pattern each fitted height it travels. It changes nothing while smoke is 0.",
            steady=True,
        ),
        Param(
            "surge",
            0.0,
            1.0,
            0.0,
            "How far the edge surges in and pulls back. At 1 the reach grows by half of itself at the height of "
            "each surge and comes back smoothly, once every loop. It changes nothing while darkness is 0.",
        ),
        Param(
            "loop",
            4.0,
            30.0,
            10.0,
            "The time of one surge, in seconds. It changes nothing while surge is 0.",
            steady=True,
        ),
        Param(
            "spare",
            0.0,
            1.0,
            0.0,
            "How much the middle of the bottom edge is spared, so the darkening keeps to the top and the sides. At "
            "1 there is none on the bottom row's middle, and it comes back smoothly toward the sides and the "
            "middle of the height. It changes nothing while darkness is 0.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))

    def clouds(self, height: int, width: int, drift: float, seconds: float) -> np.ndarray:
        """Where the smoke is, 0 to 1: the cloud of visual haze, moved up by `drift` times the seconds."""
        travel = drift * seconds
        return cloud(height, width, SMOKE_ACROSS, (0.0, -travel), abs(travel), self.seed, STREAM, SMOKE_CUTS)

    def weight(self, width: int, height: int, values: dict[str, float], seconds: float) -> np.ndarray:
        """How much of the darkening each pixel gets at this time, height by width, 0 to 1."""
        smoke, spare = values["smoke"], values["spare"]
        reach = surged(values["reach"], values["surge"], values["loop"], seconds)
        if smoke == 0.0:
            weight = weights(width, height, reach)
        else:
            rho = rho_of(width, height)
            if rho is None:  # a one-pixel frame has no edge
                return np.zeros((height, width))
            c = self.clouds(height, width, values["drift"], seconds)
            start = (1.0 - reach) - smoke * SMOKE_SHIFT * (2.0 * c - 1.0)
            weight = smoothstep(np.clip((rho - start) / reach, 0.0, 1.0))
            weight = weight * (1.0 - smoke * (1.0 - UNEVEN) * (1.0 - c))
        if spare != 0.0:
            weight = weight * spared(width, height, spare)
        return weight

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        darkness = values["darkness"]
        if darkness == 0.0:
            return frame
        height, width = frame.shape[:2]
        seconds = 0.0 if self.context.fps is None else info.seconds
        weight = self.weight(width, height, values, seconds)
        out = frame.copy()
        # Pixels with no weight keep the input's own numbers: a round trip through linear light would not give them
        # back exactly.
        edge = weight > 0.0
        linear = srgb_to_linear(frame[edge])
        linear = linear * (1.0 - darkness * weight[edge])[:, None]
        out[edge] = np.clip(linear_to_srgb(linear), 0.0, 1.0)
        return out
