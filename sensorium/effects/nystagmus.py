"""Nystagmus: the whole picture slides slowly one way and snaps back, again and again, as through an eye that drifts
and jerks.

Built to the nystagmus that clinical sources record under phencyclidine and ketamine: the eye drifts slowly one way
and jumps back, mostly sideways. In 184 emergency cases of phencyclidine intoxication it was seen sideways in 64.1
percent and up and down in 48.9 percent (https://pmc.ncbi.nlm.nih.gov/articles/PMC4547967/, confirmed from the
paper). In healthy men a sub-anaesthetic ketamine infusion brought "lateral gaze nystagmus"
(https://pubmed.ncbi.nlm.nih.gov/9778665/, read from an abstract only), and two later papers say it came late in
that infusion and not at a brief low exposure. The Effect Index has no entry for it, so the name is the word every
source uses, `index_entry` is False, and what it is built to is `built_to`.

Standing of every figure in this file: guessed. Nobody has rated it. What no source gives: nobody has published how
large or how fast the nystagmus of either drug is, in people. The one human figure for size and rate is from
healthy eyes held far to one side (0.5 to 1 degree at one beat a second, borrowed from another cause, read from an
abstract only, https://pubmed.ncbi.nlm.nih.gov/659075/). So this effect is an approximation of how the picture would
slide for an eye that drifts. Two limits. The nystagmus recorded under ketamine comes when the eyes look sideways,
and a person watching a screen looks straight at it, so the effect cannot say how often an eye drifts while it
looks straight ahead. And a drift under 2 degrees a second costs healthy eyes no sharpness (borrowed, abstracts
only, https://pubmed.ncbi.nlm.nih.gov/1142031/ and https://pubmed.ncbi.nlm.nih.gov/8491542/), so at this effect's
speeds the blur along the slide is meant to be very short.

Not built yet (`docs/EFFECTS.md`, "Nystagmus"): moving things that smear because the eye lags them, a gaze that will
not hold still, nystagmus that turns the picture about its centre, a slow phase that starts fast and slows, and
beats that come at uneven times (beats may differ in how far they travel: `unevenness`).

How it works. A beat is one slow slide and one snap. `beat` says which beat a moment is in and how far through the
slow phase it is. `place` is where the picture stands along the direction, in parts of the frame's fitted height
(`span`): it runs in a straight line through the beat and returns to the start at the next. The snap takes no time, so no frame shows
the picture part of the way back, at any frame rate, and nothing is blurred along the snap (vision is damped while
the eye jumps: recalled, not checked against a source, guessed). The blur is the mean of the picture at the places
the slow phase carries it through during `exposure` seconds. Everything is additions, multiplications, one `floor`,
one `ceil` and the hash of `sensorium/lattice.py`, so that a shader can make the same numbers.

At the frame's edge (FX-38, fault 4). Where the slide would read beyond the frame there is no picture to show, so that
read drops out and the input's own pixel takes its place: each read of the blur counts in full inside the frame and less
the further beyond it it lies (`inside` in `sensorium/warp.py`, to nothing at `FEATHER` of the fitted height), and what it lacks is made up from
the pixel as it stands. So a strip as wide as the slide along the trailing edge shows the picture unmoved, fading into
the slid picture over the feather. Until FX-38 the read was mirrored at the edge, which showed a folded strip 0.03 of
the height wide there before each snap. Enlarging the picture by just what the slide needs was tried and not kept: it
softened the whole picture on every frame, a still included, to hide a strip at one edge (`docs/reports/FX-38a.md`).

Photosensitivity. The slide brightens and darkens nothing by itself, but the project's count of flashes cannot
tell a slide from a flash: it counts a swing of 0.1 in the mean luminance of a block of a 32 by 18 grid. A block
that holds a strong edge fills with the other side of the edge as the picture slides and empties at the snap, one
flash a beat, and fine stripes that slide across a block's border swing it by a little for each pair that passes.
`MAX_RATE` and `MAX_SPEED` are capped for that.

What the travel is a part of, and why. The grid is 32 by 18 whatever the frame's shape, so on a tall frame a block
is narrow, and a slide measured against the height crossed the blocks' borders too fast: at a speed of 0.03 a
frame of 9 by 16 counted 6.5 flashes a second and one of 9 by 21 counted 8.5. Against the shorter side a frame that
is square or taller still counted 4.5. So the travel and the blur are parts of the fitted height (`span`): the height
of the largest 16 by 9 frame that fits inside the picture, `min(height, 9 * width / 16)`. For a frame of 16 by 9 or
wider that is its height. Why that length: its blocks a second can never pass those of a 16 by 9 frame, along either
side. A block of the fitted frame is a thirty-second of its width and an eighteenth of its height, and the picture's
own blocks are that size or larger each way.

What was counted (`docs/reports/FX-12.md`, "Round 3"): frames of 16 by 9, 4 by 3, 1 by 1, 4 by 5, 9 by 16, 9 by 21
and 21 by 9, a slide sideways and a slide down, black and white stripes of 1 to 10, 12, 15 and 20 pixels where a
block is 20, every rate, with and without unevenness, at seven frame rates, at a speed of 0.03. The most any block
made in a second was 2.5, against a limit of more than three. What was not counted: other shapes, pictures other
than stripes, and a slide at a slant. Nobody has measured what sliding stripes do to a person who is sensitive to
patterns. So `flicker` stays False, as it does for `visual-noise` under its own cap, and a finished render's
flashing is still counted before a person sees it.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.lattice import grain_hash
from sensorium.warp import FEATHER, grid, inside, sample

# The fastest slide, in parts of the frame's fitted height (`span`) a second. Guessed. It is set by the flash count
# and by no source: past it, fine stripes sliding across a block's border swing the block's mean often enough to
# pass three flashes a second. Counted with `sensorium.flash` on a frame of 16 by 9: 2.5 at 0.03, 3.0 at 0.04 and 4.0 at
# 0.05, at no margin from 0.04 up.
MAX_SPEED = 0.03

# The fewest and most beats a second. Guessed. `MAX_RATE` is set by the flash count (the snap is one flash a beat
# in a block that holds a strong edge). `MIN_RATE` keeps one beat's travel, `speed / rate`, at or under 0.06 of the
# fitted height.
MIN_RATE, MAX_RATE = 0.5, 2.0

# How tall the picture looks to the person watching, in degrees. Guessed. It turns the sources' degrees into
# parts of the height: 1 degree is 0.033 of the height. Nobody knows it for a file on a screen. 30 is about a desk
# monitor filled by the picture. For a picture narrower than 16 by 9 the travel is a part of the fitted height, and
# the same figure is read as how tall the fitted frame looks.
PICTURE_HEIGHT_DEGREES = 30.0

# The small allowance that puts a frame meant to start a beat into that beat, since frame times are fractions that
# do not come out exactly (docs/PIPELINE.md, "A moment in time becomes a step with a small allowance").
ALLOWANCE = 1e-6


def span(height: int, width: int) -> float:
    """The length, in pixels, that the travel and the blur are parts of: the fitted height, which is the height of
    the largest 16 by 9 frame that fits inside the picture. For a frame of 16 by 9 or wider that is its height; for a
    narrower one it is nine sixteenths of its width. The count of flashes divides every frame into 32 by 18 blocks,
    so the blocks a second of a slide measured this way can never pass those of a 16 by 9 frame, along either side."""
    return min(float(height), 9.0 * width / 16.0)


def beat(seconds: float, rate: float) -> tuple[int, float]:
    """Which beat a moment is in, `n` (0 for the first), and how far through its slow phase it is, `u`, from 0 up
    to but not reaching 1. The half puts a still picture, at 0 seconds, in the middle of a beat with the picture
    in its own place."""
    s = seconds * rate + 0.5
    n = math.floor(s + ALLOWANCE)
    return n, max(s - n, 0.0)


def place(seconds: float, speed: float, rate: float, unevenness: float, seed: int) -> tuple[float, float]:
    """Where the picture stands along the direction, as a part of `span`, and this beat's own speed. Through
    one beat the place runs in a straight line from `-own / (2 * rate)` to just under `+own / (2 * rate)`; at the
    next beat's start it is back at `-own / (2 * rate)` with that beat's own speed. That is the snap."""
    n, u = beat(seconds, rate)
    own = speed * (1.0 - unevenness * float(grain_hash(0, 0, n, seed, 0)) / 2.0**32)
    return own / rate * (u - 0.5), own


def reads(length_in_pixels: float) -> int:
    """How many reads make the blur: always odd, and never more than a pixel apart. 1 for a length of 0."""
    return 2 * math.ceil(length_in_pixels / 2.0 - ALLOWANCE) + 1


@register
class Nystagmus(Effect):
    name = "nystagmus"
    title = "Slide and snap back"
    index_entry = False
    built_to = (
        "the nystagmus that clinical sources record under phencyclidine and ketamine: the eye drifts slowly one "
        "way and jumps back, mostly sideways (https://pmc.ncbi.nlm.nih.gov/articles/PMC4547967/, "
        "https://pubmed.ncbi.nlm.nih.gov/9778665/), drawn as what that does to the picture"
    )
    summary = "The whole picture slides slowly one way and snaps back, again and again, as through an eye that drifts and jerks."
    flicker = False  # only while the cap measured in docs/reports/FX-12.md holds
    params = (
        Param(
            "speed",
            0.0,
            MAX_SPEED,
            0.0,
            "How fast the picture slides in its slow travel, as a fraction of the picture's fitted height a "
            "second. The fitted height is the height of the largest 16 by 9 frame that fits inside the picture: "
            "the picture's own height if it is 16 by 9 or wider, and nine sixteenths of its width if it is "
            "narrower. It is used so that a picture of any shape slides no faster across the blocks that "
            "flashes are counted in than a 16 by 9 picture does. Raising it makes the slide quicker and each "
            "beat travel further: one beat's travel is the speed divided by the rate. At the top of the range "
            f"the slide is {MAX_SPEED * PICTURE_HEIGHT_DEGREES:.1f} degrees a second for a 16 by 9 picture that "
            f"looks {PICTURE_HEIGHT_DEGREES:.0f} degrees tall. At 0 the picture is not moved.",
            strength=True,
        ),
        Param(
            "rate",
            MIN_RATE,
            MAX_RATE,
            1.0,
            "How many beats there are each second. Raising it makes the picture snap back more often and "
            "travel less far each time. It changes nothing while speed is 0.",
            steady=True,
        ),
        Param(
            "direction",
            -180.0,
            180.0,
            0.0,
            "The way the picture slides, in degrees. At 0 it slides to the right and snaps back to the left. At "
            "90 it slides down. It changes nothing while speed is 0.",
        ),
        Param(
            "exposure",
            0.0,
            0.2,
            0.05,
            "The seconds of the slide that are gathered into one frame. The blur along the slide is the speed "
            "times this long, as a part of the fitted height. At 0 there is no blur. It changes nothing while speed "
            "is 0.",
        ),
        Param(
            "unevenness",
            0.0,
            0.5,
            0.0,
            "Some beats travel less far than others. At 0.5 a beat travels between half and all of the speed "
            "divided by the rate. At 0 every beat is the same. It changes nothing while speed is 0.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        speed = values["speed"]
        if speed == 0.0:
            return frame
        height, width = frame.shape[:2]
        where, own = place(info.seconds, speed, values["rate"], values["unevenness"], self.seed)
        side = span(height, width)  # the travel and the blur are parts of the fitted height, in pixels
        length = own * values["exposure"]  # the blur, a part of the fitted height
        count = reads(length * side)
        angle = math.radians(values["direction"])
        ux, uy = math.cos(angle), math.sin(angle)
        x, y = grid(height, width)
        linear = srgb_to_linear(frame)
        total = np.zeros_like(linear)
        kept = np.zeros(linear.shape[:2])
        feather = max(FEATHER * side, 1.0)
        for k in range(count):
            offset = (k / (count - 1) - 0.5) * length if count > 1 else 0.0
            along = (where + offset) * side
            # The picture moved by `along` along the direction: each pixel reads the picture from behind its move.
            # A read beyond the frame drops out, softly over the feather, and the pixel's own light makes it up.
            px, py = x - along * ux, y - along * uy
            w = inside(px, py, height, width, feather)
            total += w[..., None] * sample(linear, px, py, edge="mirror")
            kept += w
        total += (count - kept)[..., None] * linear
        return np.clip(linear_to_srgb(total / count), 0.0, 1.0)
