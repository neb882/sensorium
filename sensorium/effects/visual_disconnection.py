"""Visual disconnection: the whole picture is drawn back into a smaller window in the middle of the frame, as if it
were watched on a screen further off, and what it leaves round it is a void.

Built to https://effectindex.com/effects/visual-disconnection (group Hallucinatory States). In our own words, the
entry says that sight feels distant or cut off: at low levels the world seems further away, as if seen through a
screen or someone else's eyes, often with blur and double vision; at middle levels the person feels detached from
their senses as a whole; and at high levels sight can seem gone altogether, replaced by a dark, mostly empty void in
which large shifting shapes may appear, in four levels of complexity. It names ketamine among the substances that
commonly bring it on. The ketamine end of the first reference video is a dark tunnel nested toward the centre
(docs/REFERENCES.md, the table of the four states).

What this effect shows of the entry: the picture as a far screen, a smaller window with a plain void round it, and
that far picture flatter (`dim`). What it cannot show: the felt distance itself, which is not a picture; sight cut off
so that a person cannot tell whether their eyes are open; the void's structures (out of scope here, `docs/EFFECTS.md`);
and the blur and double vision, which are other effects (`visual-acuity-suppression`, `double-vision`). Standing of
every range and default: guessed. Nobody has rated it.

How it works. With s = 1 - 0.6 * `distance`, the pixel at (x, y) of the output reads the picture at
cx + (x - cx) / s across and cy + (y - cy) / s down, where (cx, cy) = ((width - 1) / 2, (height - 1) / 2) is the
frame's centre: the whole picture is made s times its size about the centre. The read is an area average in linear
light: each output pixel covers 1 / s pixels of the picture each way, and takes the mean of the picture's pixels over
that square, each pixel counted by the part of it inside (the picture's edge pixels repeated past its border). A
square of one pixel is the read of `sensorium/warp.py`'s `sample` (the mix of the four pixels round the point); at
s = 0.4 it is 2.5 pixels, so a shrink of fine detail does not alias into moire. The mean is separable: it is taken down each
column, then across each row, each as a sum of five reads of the picture with their weights (`area_weights`).

The window is the frame's own rectangle made s times its size about the centre: half s * width / 2 across and
s * height / 2 down. `round` r rounds its corners: in parts of the window's half-size (p, q), the corners are quarter
circles of radius r, so in pixels quarter ellipses, and at r = 1 the window is the ellipse inscribed in its rectangle.
How far a pixel is inside the window's edge is the distance of that rounded shape in parts of the half-size, turned
into pixels by the length of the edge's normal in pixels (exact on the straight sides, close on the corners). The
picture fades into the void inside the edge, along a smooth step over `soft` times the fitted height (`span` in
`sensorium/effects/nystagmus.py`) plus one pixel, which is laid half a pixel outside the edge to half a pixel plus that
length inside it. So at `soft` 0 the edge is drawn over one pixel, and a pixel more than half a pixel outside the
window is the void and nothing else.

`dim` d: the read picture keeps 1 - d * `distance` of its contrast about its mean grey: each channel of each pixel, in
linear light, goes to g + (1 - d * distance) * (value - g), where g is the mean relative luminance of the whole input
frame in linear light. The void is the grey `void`, given sRGB-encoded, mixed in linear light. The effect holds no
state; a profile's waves can make it breathe. At `distance` 0 it returns the very array.

The window's shape grows out of the whole frame. Below `distance` `GROW` (0.25) the roundness is its set value times a
smooth step of `distance` from 0 to `GROW` (`grown`), so that as `distance` leaves 0 the corners come in gradually.
Below `distance` `RIM` (0.1) the rim is its set width times `distance / RIM` (`rim_grown`): it grows in step with the
void's border, which is 0.3 of `distance` of the height, so that the frame's edge is a soft dark rim from its first
appearance and never a hard line (docs/work-orders/FX-46-the-windows-rim-is-soft-from-the-first.md). The picture
changes by little more than its own slight shrink as `distance` leaves 0.

A window's corner is at least as round as its rim is wide: the roundness handed to `inside` is the larger of `round`
times `grown` and `least_round`, the rim's width plus half a pixel as a part of the window's smaller half-size. `inside`
breaks along lines that lie at least the roundness times that half-size inside the edge, so at this roundness each break
lies where the picture is shown whole and no seam shows in the fade. With a rim and `round` 0 the rim's inner edge is a
rectangle with square corners and its outer edge has corners rounded by the rim's own width (FX-46, round 2). The one-pixel edge is
not scaled: at `distance` 0 every pixel is wholly inside the window, and as the picture shrinks the outer pixels lose
the part of them that the window leaves, which is the shrink itself (docs/reports/FX-33.md, "Round 2").
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.nystagmus import span

# How much of the frame's size the picture loses at `distance` 1: there it is 0.4 of the frame across. From the order
# (docs/work-orders/FX-33-visual-disconnection-for-ketamine.md). Guessed.
SHRINK = 0.6

# The most picture pixels one output pixel's square can touch along one side: the square is at most 1 / 0.4 = 2.5
# pixels long, which spans at most 4 pixels.
CELLS = 5

# The `distance` by which the window's shape has grown out of the whole frame: below it the window's roundness is its
# set value times a smooth step from 0 at `distance` 0 to 1 here (`grown`), so that the corners do not turn to the void
# at once as `distance` leaves 0. Guessed. The one-pixel edge is not scaled: it stands for the part of a pixel the
# window covers, which is whole at `distance` 0 and falls with the shrink by itself.
GROW = 0.25

# The `distance` by which the rim has its set width: below it the rim is its set width times `distance / RIM`
# (`rim_grown`), growing in step with the void's border (0.3 of `distance` of the height), so that at a `soft` of 0.18
# the rim is six times as wide as the border. Guessed (FX-46).
RIM = 0.1


def scale(distance: float) -> float:
    """The size of the far picture, as a part of the frame's, at a `distance` from 0 to 1."""
    return 1.0 - SHRINK * distance


def area_weights(length: int, s: float) -> list[tuple[np.ndarray, np.ndarray]]:
    """The weights of the area average along one side: for each of `CELLS` steps, the picture pixel each of the
    `length` output pixels reads at that step and the weight it reads it with.

    Output pixel x is the mean of the picture over [X - h, X + h], with X = c + (x - c) / s, c = (length - 1) / 2 and
    h = 1 / (2 * s), where picture pixel i covers [i - 1/2, i + 1/2]. Step k reads pixel floor(X - h + 1/2) + k. A pixel
    past the picture's ends counts as the end pixel. The weights of an output pixel sum to 1."""
    c = (length - 1) / 2.0
    x = np.arange(length, dtype=np.float64)
    centre = c + (x - c) / s
    half = 0.5 / s
    a, b = centre - half, centre + half
    first = np.floor(a + 0.5)
    steps = []
    for k in range(CELLS):
        i = first + k
        part = np.maximum(np.minimum(b, i + 0.5) - np.maximum(a, i - 0.5), 0.0) / (2.0 * half)
        steps.append((np.clip(i, 0, length - 1).astype(np.intp), part))
    return steps


def area_read(linear: np.ndarray, s: float) -> np.ndarray:
    """The picture made s times its size about its centre, each output pixel the area average of the picture under it:
    first down each column, then across each row, the steps added in order (additions and multiplications only, so
    the same numbers on every machine)."""
    height, width = linear.shape[:2]
    down = sum(part[:, None, None] * linear[rows] for rows, part in area_weights(height, s))
    return sum(part[None, :, None] * down[:, columns] for columns, part in area_weights(width, s))


def inside(height: int, width: int, s: float, roundness: float) -> np.ndarray:
    """How far each pixel is inside the window's edge, in pixels: above 0 inside, below 0 outside."""
    cx, cy = (width - 1) / 2.0, (height - 1) / 2.0
    ax, ay = s * width / 2.0, s * height / 2.0
    y, x = np.mgrid[0:height, 0:width].astype(np.float64)
    p, q = np.abs(x - cx) / ax, np.abs(y - cy) / ay
    corner = 1.0 - roundness
    dp, dq = p - corner, q - corner
    in_corner = (dp > 0.0) & (dq > 0.0)
    reach = np.sqrt(np.where(in_corner, dp * dp + dq * dq, 1.0))
    # In parts of the half-size: past the edge (above 0) or short of it (below 0), and the edge's normal there.
    across_is_nearer = dp >= dq
    beyond = np.where(in_corner, reach - roundness, np.where(across_is_nearer, p - 1.0, q - 1.0))
    nx = np.where(in_corner, dp / reach, np.where(across_is_nearer, 1.0, 0.0))
    ny = np.where(in_corner, dq / reach, np.where(across_is_nearer, 0.0, 1.0))
    return -beyond / np.sqrt((nx / ax) ** 2 + (ny / ay) ** 2)


def grown(distance: float) -> float:
    """How far the window's shape has grown out of the whole frame, from 0 at `distance` 0 to 1 at `GROW` and above,
    along a smooth step. The window's roundness is its set value times this."""
    t = min(distance / GROW, 1.0)
    return t * t * (3.0 - 2.0 * t)


def rim_grown(distance: float) -> float:
    """How far the rim has grown, from 0 at `distance` 0 to 1 at `RIM` and above, in step with the distance. The rim's
    width is its set value times this."""
    return min(distance / RIM, 1.0)


def least_round(height: int, width: int, s: float, fade: float) -> float:
    """The least roundness of the window's corners for a rim `fade` pixels wide: the rim's width plus the half pixel of
    `window`, as a part of the window's smaller half-size, and 0 when there is no rim. `inside` breaks along lines at
    least the roundness times the smaller half-size inside the edge (the diagonal where the nearer edge changes, the
    middle of a corner's round part, the band beside it); at this roundness or more each break lies where the picture
    is shown whole, so no line shows in the fade (FX-46, round 2)."""
    if fade <= 0.0:
        return 0.0
    return min((fade + 0.5) / min(s * width / 2.0, s * height / 2.0), 1.0)


def window(depth: np.ndarray, fade: float) -> np.ndarray:
    """How much of the picture each pixel shows, from how far it is inside the edge (`inside`): 0 from half a pixel
    outside the edge, rising along a smooth step to 1 at `fade` plus half a pixel inside it."""
    t = np.clip((depth + 0.5) / (fade + 1.0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


@register
class VisualDisconnection(Effect):
    name = "visual-disconnection"
    title = "Sight far away"
    summary = "The whole picture shrinks toward the middle of the frame, as if seen on a screen further off, and a void fills what it leaves."
    params = (
        Param(
            "distance",
            0.0,
            1.0,
            0.0,
            "How far off the picture seems: it is drawn 1 - 0.6 * distance times its size about the frame's centre, "
            "so at 1 it is 0.4 of the frame across, and the void fills the rest. At 0 the picture is left as it is.",
            strength=True,
        ),
        Param(
            "void",
            0.0,
            0.5,
            0.0,
            "The grey of the void round the far picture, sRGB-encoded: 0 is black, 0.5 a middle grey. It changes "
            "nothing while distance is 0.",
        ),
        Param(
            "soft",
            0.0,
            0.2,
            0.03,
            "How far in from its edge the far picture fades into the void, as a part of the frame's fitted height "
            "(the height of the largest 16 by 9 frame that fits inside it). At 0 the edge is sharp, drawn over one "
            "pixel. Below a distance of 0.1 the fade is narrower, growing from none at distance 0 in step with the "
            "distance. The window's corners are always at least as round as the fade is wide. It changes nothing while "
            "distance is 0.",
        ),
        Param(
            "round",
            0.0,
            1.0,
            0.0,
            "How round the far picture's window is: at 0 it is the frame's own rectangle, and raising it rounds the "
            "corners until at 1 the window is the ellipse inscribed in that rectangle, the mouth of a tunnel. Below a "
            "distance of 0.25 the window is less round, growing from the rectangle at distance 0. The corners are never "
            "less round than the soft fade is wide, so the fade has no seam. It changes nothing while distance is 0.",
        ),
        Param(
            "dim",
            0.0,
            1.0,
            0.0,
            "How much flatter the far picture is: it loses dim times distance of its contrast toward its mean grey, "
            "in linear light. At 1 and distance 1 it is one flat grey. It changes nothing while distance is 0.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        distance = values["distance"]
        if distance == 0.0:
            return frame
        height, width = frame.shape[:2]
        s = scale(distance)
        linear = srgb_to_linear(frame)
        far = area_read(linear, s)
        keep = 1.0 - values["dim"] * distance
        if keep != 1.0:
            grey = float((linear[..., 0] * LUMINANCE[0] + linear[..., 1] * LUMINANCE[1] + linear[..., 2] * LUMINANCE[2]).mean())
            far = grey + keep * (far - grey)
        fade = values["soft"] * span(height, width) * rim_grown(distance)
        roundness = max(values["round"] * grown(distance), least_round(height, width, s, fade))
        depth = inside(height, width, s, roundness)
        shown = window(depth, fade)[..., None]
        void = float(srgb_to_linear(np.array(values["void"])))
        return np.clip(linear_to_srgb(shown * far + (1.0 - shown) * void), 0.0, 1.0)
