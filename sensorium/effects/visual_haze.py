"""Visual haze: the air looks filled with smoke, fog or haze.

Built to https://effectindex.com/effects/visual-haze. The entry says the surroundings look as if shrouded in
smoke, fog or haze, from barely visible to so thick that it is hard to see. A veil of a single grey is laid over
the frame, in linear light.

`patchy` and `rise` (FX-23) make the veil into banks of mist that move. Three makers of deliriant videos, and one
of a dissociative one, lay moving smoke over a dim room (`docs/exchange/032-how-the-new-references-were-made.reply.md`,
Part B, videos 9, 12 and 15, and the shared-technique list, item 7). At `patchy` 0 the veil is even, as it always
was. At `patchy` 1 the veil's share at each pixel is `density` times a smooth cloud from 0 to 1 (`cloud`), so that the
picture shows clearly between the banks. The clouds move up the frame at `rise` and change shape slowly as they go:
they slide to a new pattern each time they have risen one fitted height.

How the cloud is made. Two smooth surfaces from the whole-number lattice (`surface` in
`sensorium/effects/colour_shifting.py`) are added: one whose lattice step is `across` of the frame's fitted height
(`span` in `sensorium/effects/nystagmus.py`), and one at 0.44 of that, on lattices turned different ways so that no
edge runs along the lattice's lines. The cloud is 0 under one level of the sum, 1 over a second, and rises in a
straight line between them, so that about a third of the frame has no cloud at all and about two fifths has more
than half of it (averages over 40 seeds; one frame holds few hills, so a single seed can be well off them). Between two patterns the surfaces are
mixed with weights whose squares add to 1, which keeps the spread of the sum and so the share of the frame that is
covered. A still picture is the frame at 0 seconds.

`floor` (FX-27) lays the veil on the floor. The second model saw video 12's mist lie on the floor
(`docs/exchange/034-the-tuned-drafts-with-the-new-code.reply.md`, section 2, difference 3). At `floor` 0 the veil is
placed as before. At 1 its share is whole on the bottom row and falls by a smooth step to none at the middle of the
frame's height, and the upper half has none; at a share between it falls by that share. It multiplies what `patchy`
gives, so banks that rise fade as they reach the middle. Rows with no veil keep the input's own numbers.

How `density` is read (FX-38). The share of veil grows faster as `density` rises: it is `even_steps(density, 0.9,
HAZE_BEND)`, which is 0 at 0, 0.9 at 0.9, and in between `0.9 * (exp(3.2 * density / 0.9) - 1) / (exp(3.2) - 1)`.
Before, the share was `density` itself, and a quarter of the range already took 57 percent of the photograph's
colourfulness, where the top takes 96 percent (`docs/EFFECTS.md`, "Faults seen by a second model", fault 2). With
the bend, equal steps of `density` take near-equal steps of colourfulness from the photograph (`web/photo.png`): a
quarter, a half and three quarters of the range take 28, 50 and 73 percent of what the top takes. The bend 3.2 was
fitted to that photograph alone, and is guessed for any other picture. Nobody has rated it.

Not built yet: real fog is thicker over far things than near ones. The renderer has no depth for a frame.

The entry names psychedelics, deliriants and cannabinoids as the usual cause. In a ketamine profile the source
for this effect is the first reference video's ketamine state (docs/REFERENCES.md), not the entry.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.colour_shifting import surface
from sensorium.effects.nystagmus import span

# The cloud's two surfaces: their weights, the smaller one's lattice step as a part of the larger's, and the turn of
# each lattice about the frame's centre, in radians.
BIG, SMALL = 0.7, 0.4
SMALL_ACROSS = 0.44
BIG_TURN, SMALL_TURN = 0.6, -0.45
# The sum of the two runs from about -0.5 to 0.5 with a spread of about 0.19. Under the first of a pair of cuts
# there is no cloud, and from the second up it is whole. The haze's are further apart, for softer edges. Over 40
# seeds at 320 by 180, the haze's leave about a third of the frame with no mist and give about two fifths more than
# half of it; the grain's are a little nearer and give about the same.
HAZE_CUTS, GRAIN_CUTS = (-0.1, 0.2), (-0.08, 0.16)
# The haze's surfaces are streams 0 and 1 of its own seed.
STREAM = 0
# How much the share of veil bends up as `density` rises (`even_steps`). Fitted on the photograph, FX-38.
HAZE_BEND = 3.2


def even_steps(value: float, top: float, bend: float) -> float:
    """A strength read so that equal steps of it are near-equal steps of what is seen: 0 at 0, `top` at `top`, and
    between them `top * (exp(bend * value / top) - 1) / (exp(bend) - 1)`, which starts slowly and quickens. At the
    top the ratio is 1 to the last bit, so the top of the range is what it was."""
    return top * (math.expm1(bend * value / top) / math.expm1(bend))


def cloud(
    height: int, width: int, across: float, shift: tuple[float, float], step: float, seed: int, k: int,
    cuts: tuple[float, float],
) -> np.ndarray:
    """A smooth cloud from 0 to 1 at every pixel, height by width.

    `across` is the larger surface's lattice step as a part of the fitted height. `shift` is how far the pattern
    has moved, right and down, in fitted heights. `step` counts patterns: at a whole number it is that pattern, and
    between two it slides from one to the next. The surfaces are streams `k` and `k + 1` of `seed`. `cuts` are the
    levels of the sum where the cloud starts and where it is whole."""
    fitted = span(height, width)
    x = (np.arange(width) + 0.5 - width / 2.0)[None, :] / fitted - shift[0]
    y = (np.arange(height) + 0.5 - height / 2.0)[:, None] / fitted - shift[1]

    def layered(n):
        total = 0.0
        for weight, size, turn, stream in ((BIG, across, BIG_TURN, k), (SMALL, SMALL_ACROSS * across, SMALL_TURN, k + 1)):
            u, v = x * np.cos(turn) - y * np.sin(turn), x * np.sin(turn) + y * np.cos(turn)
            total = total + weight * surface(u / size, v / size, n, seed, stream)
        return total

    n = int(np.floor(step))
    f = step - n
    mix = f * f * (3.0 - 2.0 * f)
    s = layered(n)
    if mix > 0.0:
        s = ((1.0 - mix) * s + mix * layered(n + 1)) / np.sqrt((1.0 - mix) ** 2 + mix**2)
    return np.clip((s - cuts[0]) / (cuts[1] - cuts[0]), 0.0, 1.0)


def floored(height: int, floor: float) -> np.ndarray:
    """What part of the veil each row keeps, top to bottom: 1 at `floor` 0. At `floor` 1, 1 on the bottom row,
    falling by a smooth step to 0 at the middle of the height and 0 above it; in between, one less `floor` times
    what the ramp takes."""
    middle = (height - 1) / 2.0
    rows = np.arange(height, dtype=np.float64)
    p = np.clip((rows - middle) / middle, 0.0, 1.0) if middle > 0.0 else np.ones(height)
    ramp = p * p * (3.0 - 2.0 * p)
    return 1.0 - floor * (1.0 - ramp)


@register
class VisualHaze(Effect):
    name = "visual-haze"
    title = "Haze"
    summary = "A grey veil lies over the picture, even or in banks of mist that drift up, and what is behind it fades and loses contrast."
    params = (
        Param(
            "density",
            0.0,
            0.9,
            0.0,
            "How thick the veil is. At 0 there is none. At 0.9 every pixel is nine tenths veil, in linear light, "
            "and the picture is a tenth of what it was, with its contrast cut by the same amount. Between them "
            "the veil's share grows slowly at first and faster near the top, so that equal steps take near-equal "
            "steps of colour from a photograph.",
            strength=True,
        ),
        Param(
            "lightness",
            0.0,
            1.0,
            0.7,
            "The veil's grey, as an sRGB-encoded value. A low value is dark smoke and a high one is bright "
            "fog. It changes nothing while density is 0.",
        ),
        Param(
            "patchy",
            0.0,
            1.0,
            0.0,
            "How much the veil gathers into banks of mist. At 0 it is even. At 1 each pixel's share is density "
            "times a smooth cloud from 0 to 1, whose larger hills are half the frame's fitted height across, and "
            "the picture shows clearly between the banks. It changes nothing while density is 0.",
        ),
        Param(
            "rise",
            -0.3,
            0.3,
            0.0,
            "How fast the banks of mist move up the frame, in fitted heights a second (down if below 0). They "
            "change shape slowly as they go, to a new pattern each fitted height they travel. At 0 they stand "
            "still. It changes nothing while patchy is 0.",
            steady=True,
        ),
        Param(
            "floor",
            0.0,
            1.0,
            0.0,
            "How much the veil keeps to the bottom of the frame. At 1 it is whole on the bottom row and fades "
            "smoothly to none at the middle of the height, so mist lies on the floor. At 0 it is placed as it "
            "would be without this. It changes nothing while density is 0.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))

    def clouds(self, height: int, width: int, rise: float, seconds: float) -> np.ndarray:
        """Where the mist is, 0 to 1."""
        travel = rise * seconds
        return cloud(height, width, 0.5, (0.0, -travel), abs(travel), self.seed, STREAM, HAZE_CUTS)

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        if values["density"] == 0.0:
            return frame
        density = even_steps(values["density"], 0.9, HAZE_BEND)
        veil = srgb_to_linear(np.float64(values["lightness"]))
        patchy, floor = values["patchy"], values["floor"]
        height, width = frame.shape[:2]
        if patchy == 0.0 and floor == 0.0:
            linear = srgb_to_linear(frame) * (1.0 - density) + veil * density
        else:
            share = np.full((height, width), density)
            if patchy != 0.0:
                seconds = 0.0 if self.context.fps is None else info.seconds
                share = density * ((1.0 - patchy) + patchy * self.clouds(height, width, values["rise"], seconds))
            if floor != 0.0:
                share = share * floored(height, floor)[:, None]
            linear = srgb_to_linear(frame) * (1.0 - share[..., None]) + veil * share[..., None]
        out = np.clip(linear_to_srgb(linear), 0.0, 1.0)
        if floor != 0.0:
            # Rows the veil does not reach keep the input's own numbers: a round trip through linear light would
            # not give them back exactly.
            bare = floored(height, floor) == 0.0
            out[bare] = frame[bare]
        return out
