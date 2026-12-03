"""Recursion: the scene repeats inside itself, as a tunnel of nested copies of the frame, each smaller, turned and darker.

Built to https://effectindex.com/effects/recursion (parts of the scene are seen again inside themselves, like a
fractal) and to reference video 10 as reply 032 described it (`docs/exchange/032-how-the-new-references-were-made.
reply.md`, Part B, effect 10.2): the forest is pulled into a spiralling tunnel of 12 to 20 nested copies of the frame,
each scaled by 0.92 to 0.95 and turned 5 to 8 degrees against the one outside it and darkened by 0.85 to 0.92 a step,
the frame edges of the copies plainly visible as they turn and shrink inward. Those steps were estimated by eye from
one video. Standing of the ranges and the defaults: guessed.

How it works. Copy j (a real number) is the frame made `scale ** j` as large and turned by `j * turn` degrees about
the centre point (`x`, `y`, parts of the width and height), clockwise on the screen for a turn above 0, and darkened
by `fade ** j` (no darkening while j is under 0). The copies drawn are j = phase - 1, phase, phase + 1, and so on
while j is under `copies`. They are laid outermost first, each over the ones before, so the smaller copies lie on top
and the frame edges of the copies show as stepped rings. A pixel shows the copy with the largest j whose frame holds
it. A pixel no copy holds shows the frame itself.

- Each copy is laid with a weight of `copies - j`, held to 0 to 1. Every copy but the deepest is whole. The deepest
  is laid by its part: a `copies` of 15.4 lays copy 15 (at phase 0) by 0.4. This is how a fractional `copies` is
  read, and it is what makes the tunnel loop: as the phase runs from 0 to 1 the deepest copy shrinks and fades out,
  and at phase 1 the copies laid are the copies of phase 0 again: the copy in the first place at phase 1 is copy 0,
  the one in the second place at phase 0, and copy -1, first at phase 0 and one step larger than the frame, lies
  under copy 0, which covers the whole frame. Laid every one whole, as the order (FX-28) first put it, the deepest
  copy would vanish at each step and the tunnel would jump.
- A copy's frame is the frame's own rectangle, from the centre of its first pixel to the centre of its last. Its
  edge is drawn over one pixel of the output just outside that rectangle, smoothly, so that a ring has no jagged
  stair of pixels and a sum done in single precision (the page) gives the same picture. The read just outside the
  rectangle is of the picture as a mirror standing on its edge shows it.
- `feather` above 0 fades each copy to nothing at its edge (FX-34, built to reply 038, which saw the copies' frame
  edges step round the frame as hard rectangles). Measured from the centre point, a pixel of the copy lies a part
  of the way from the centre to the copy's edge, along the width and along the height (1 on the edge). Over the
  last `feather` of that way the copy fades out: its weight is a smooth step of the depth inside a rectangle with
  corners rounded by `feather` of the way, so the copy's outline is a rounded rectangle that fades to nothing.
  With a feather the outermost copy, j = phase - 1, is also laid by its part, `phase` (j + 1): a feathered copy
  does not cover the frame, so without this the copy one step outside the frame would show at phase 0 and be gone
  at the end of the step, and the tunnel would jump. A pixel no copy covers whole shows the frame itself, so the
  frame's border stands still while the copies fade in inside it. At `feather` 0 nothing of this applies, and the
  tunnel is the one built before FX-34.
- The phase is `(pull * t) mod 1` at `t` seconds, so the copies flow inward without end. A still picture is the
  frame at phase 0.
- The tunnel is mixed into the frame by `amount`, in linear light.

What it leaves out. The tunnel is the same for every picture and nothing in it knows what is in the scene. The
centre point does not move by itself. Video 10's hole swallows nearly all the light (its scene falls to 0.038 of
its light, measured); here the darkness at the centre is the deepest copy's darkening, fade ** (copies - 1).
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.warp import grid, sample


def phase_at(seconds: float, pull: float) -> float:
    """How far the copies have flowed inward at `seconds`, as a part of one step: 0 to under 1."""
    return math.fmod(pull * seconds, 1.0)


def depths(copies: float, phase: float, feathered: bool = False) -> list[tuple[float, float]]:
    """The copies laid, outermost first: (j, weight) for j = phase - 1, phase, ... while j is under `copies`.

    The deepest is laid by its part, `copies - j`. Feathered, the outermost is laid by its part too, `phase`."""
    out = []
    k = 0
    while True:
        j = phase - 1.0 + k
        if j >= copies:
            return out
        weight = min(copies - j, 1.0)
        if feathered and k == 0:
            weight *= phase
        out.append((j, weight))
        k += 1


def feathering(px: np.ndarray, py: np.ndarray, cx: float, cy: float, last_x: float, last_y: float,
               feather: float) -> np.ndarray:
    """How much of a copy shows at the points (px, py) of the frame it reads: 1 deep inside, 0 at its edge and out.

    Each point's part of the way from the centre point (cx, cy) to the frame's edge, along the width and along the
    height, is set in a rectangle of half-size 1 whose corners are rounded by `feather`; the weight is a smooth step
    of the depth inside it over `feather`."""
    tiny = 1e-9
    across = np.abs(px - cx) / np.where(px >= cx, max(last_x - cx, tiny), max(cx, tiny))
    down = np.abs(py - cy) / np.where(py >= cy, max(last_y - cy, tiny), max(cy, tiny))
    qx, qy = across - (1.0 - feather), down - (1.0 - feather)
    # The signed distance to the rounded rectangle, under 0 inside it.
    edge = np.hypot(np.maximum(qx, 0.0), np.maximum(qy, 0.0)) + np.minimum(np.maximum(qx, qy), 0.0) - feather
    t = np.clip(-edge / feather, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def tunnel(linear: np.ndarray, copies: float, scale: float, turn: float, fade: float, phase: float, x: float,
           y: float, feather: float = 0.0) -> np.ndarray:
    """The nested copies of `linear` (linear light), before the mix by `amount`."""
    height, width = linear.shape[:2]
    last_x, last_y = width - 1.0, height - 1.0
    cx, cy = x * last_x, y * last_y
    gx, gy = grid(height, width)
    dx, dy = gx - cx, gy - cy
    out = linear.copy()
    for j, weight in depths(copies, phase, feather > 0.0):
        if weight <= 0.0:
            continue
        angle = math.radians(j * turn)
        cos, sin = math.cos(angle), math.sin(angle)
        grow = scale ** (-j)  # from the copy back to the frame
        # The point of the frame that copy j puts at each pixel: the copy's turn and size undone.
        px = cx + grow * (cos * dx + sin * dy)
        py = cy + grow * (cos * dy - sin * dx)
        # How far inside the copy's frame the pixel lies, in pixels of the output; under 0 outside it.
        inside = np.minimum(np.minimum(px, last_x - px), np.minimum(py, last_y - py)) / grow
        cover = np.clip(1.0 + inside, 0.0, 1.0) * weight
        if feather > 0.0:
            cover = cover * feathering(px, py, cx, cy, last_x, last_y, feather)
        held = cover > 0.0
        if not held.any():
            continue
        light = sample(linear, px[held], py[held], edge="mirror") * fade ** max(j, 0.0)
        w = cover[held][:, None]
        out[held] = out[held] * (1.0 - w) + light * w
    return out


@register
class Recursion(Effect):
    name = "recursion"
    title = "Scene repeats inside itself"
    summary = (
        "The frame is shown again inside itself as a tunnel of nested copies, each smaller, turned and darker than "
        "the one outside it, flowing inward."
    )
    params = (
        Param(
            "amount",
            0.0,
            1.0,
            0.0,
            "The share of the tunnel in the picture, mixed in linear light. At 0 nothing changes. At 1 the picture "
            "is the tunnel alone.",
            strength=True,
        ),
        Param(
            "copies",
            2.0,
            24.0,
            16.0,
            "How many copies nest inside the frame. A fractional value lays the deepest copy by its part. More "
            "copies make the tunnel deeper and its far end darker.",
        ),
        Param(
            "scale",
            0.80,
            0.98,
            0.93,
            "The size of each copy against the one outside it. Lower makes the copies shrink faster, so the rings "
            "lie further apart and the tunnel ends sooner.",
        ),
        Param(
            "turn",
            -15.0,
            15.0,
            6.0,
            "How far each copy is turned against the one outside it, in degrees: clockwise above 0, the other way "
            "below it. Further makes the tunnel spiral more.",
        ),
        Param(
            "fade",
            0.6,
            1.0,
            0.88,
            "The light of each copy against the one outside it. Lower makes the tunnel fall into the dark faster. "
            "At 1 every copy is as bright as the frame.",
        ),
        Param(
            "pull",
            0.0,
            1.5,
            0.4,
            "How fast the copies flow inward, in steps a second: at 1 each copy takes the place of the one inside it "
            "every second. At 0 the tunnel stands still.",
            steady=True,
        ),
        Param(
            "feather",
            0.0,
            1.0,
            0.0,
            "How far each copy fades out from its edge inward, as a part of the way from its edge to the centre "
            "point, with corners rounded as far: no copy's rectangle shows. At 0 the copies are whole to their "
            "edges, which show as stepped rings.",
        ),
        Param(
            "x",
            0.0,
            1.0,
            0.5,
            "Where the centre of the tunnel is, as a part of the width from the left.",
        ),
        Param(
            "y",
            0.0,
            1.0,
            0.5,
            "Where the centre of the tunnel is, as a part of the height from the top.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        amount = values["amount"]
        if amount == 0.0:
            return frame
        # A still picture is the frame at phase 0.
        phase = 0.0 if self.context.fps is None else phase_at(info.seconds, values["pull"])
        linear = srgb_to_linear(frame)
        drawn = tunnel(linear, values["copies"], values["scale"], values["turn"], values["fade"], phase, values["x"],
                       values["y"], values["feather"])
        mixed = linear * (1.0 - amount) + drawn * amount
        return np.clip(linear_to_srgb(mixed), 0.0, 1.0)
