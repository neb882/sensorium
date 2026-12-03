"""Tracers: moving objects leave trails behind them, as in a long-exposure photograph.

Built to https://effectindex.com/effects/tracers. The trails take the colour of the object that made them. The
entry has four levels: nearly transparent and quickly gone, distinct and partly transparent, nearly opaque and
lasting seconds, and a whole view that smears at any movement. The first three come from the two parameters
here, and how the levels map to them is a guess. Not built yet: trails in a colour of their own (the entry
says they can have one), and the fourth level's smear when the eye moves.

How it works. The effect keeps two pictures in linear light. The ground is what each place usually looks like:
it moves toward each frame, halving its distance every GROUND_HALF_LIFE seconds. The trail holds what stood
out from the ground a moment ago, and its distance from the ground halves every `persistence` seconds. For each
pixel, with its three channels taken together, the trail keeps its faded value if that is further from the
ground than the frame is, and otherwise becomes the frame. An object that arrives stands out from the ground
more than the old trail does, so it shows as it is. An object that leaves stays in the trail and fades back to
the ground, whether it was brighter or darker than the ground. Where the trail kept its faded value, the output
is the frame with the trail laid over it at the chosen opacity. Everywhere else the output is the input frame
itself, so a pixel that has been still is never touched.

Known limits, neither of them covered in this build. A thing that stands in the first frame is taken for the
ground, so it leaves no trail from that first place. When the camera moves, everything stands out from the
ground and everything trails.

Separate copies (`copies` 1 or more, FX-20). The entry's second level, and a description of one of the
reference videos (`docs/REFERENCES.md`, "The second batch of videos"), give a few separate copies of a moving
thing and not a band. In this mode the effect keeps whole frames and no running trail:

- A moment is kept every `gap` seconds, counted from the first frame. The frame kept for a moment is the first
  frame at or after it, so the frame rate moves what is kept by less than one frame. The memory is the newest
  `copies` kept frames, in linear light, and the ground.
- A copy's age is the frame's time less the copy's moment (the moment, not the time of the frame that was
  kept). Its strength is `(1 - age / (copies * gap)) * 0.5 ** (age / persistence)`: a straight fall that
  reaches nothing `copies` gaps after the moment, times the trail's own halving. The oldest copy is at nothing
  when a new one is kept, so no copy leaves the memory while it still shows.
- A copy is laid over the picture by the trail's rule. The copy's distance from the ground is multiplied by its
  strength. For each pixel, with its three channels taken together, the copy that then stands furthest from the
  ground is taken, and it shows only if it stands further from the ground than the frame does. There the output
  is the frame with that faded copy laid over it at `opacity`. Everywhere else it is the input frame itself.
- A copy does not pop in. The frame it was kept from is the picture itself, so it shows nothing then, and one
  frame later it lies where the thing just was. It does not pop out, because its strength falls to nothing.
- `opacity` is what it is for the trail. `persistence` is the seconds a copy takes to lose half of the strength
  the straight fall leaves it: long, and the copies fade in equal steps; short, and the older copies are fainter
  still. The ground is the trail's ground.

A change of the whole number `copies` during a render changes every copy's strength in one step, so a profile
holds it at one value. `gap` may change: the next moment is then one new gap after the last. How many copies,
how far apart and how they fade are guesses.

The band (`soft`, FX-39). The choice above between the trail and the frame is a hard threshold: where the two stand
nearly as far from the ground, a change of one level in the input can switch a pixel from the trail to the frame, and
the switch is carried in the trail from frame to frame. Measured before FX-39, a rounding of tracers' input to 16-bit
floats after visual haze moved the Python's render of the pan by up to 29 levels, and a one-level rise of every
frame of the pan by up to 83. With `soft` above 0 the choice is smooth:

- Distances are taken in sRGB, where one level of the input is one level of distance.
- The faded trail gives way to the frame only where the frame stands further from the ground than the faded trail.
  It gives way all the way once the frame stands further out by `soft` times the distance between the two, and in
  part before that, on a smooth step (3 x x - 2 x x x). The trail is kept as that mix.
- The picture shows the kept trail wherever it is not the frame, at `opacity`, as before.

So wherever the hard threshold showed the trail, the band shows it whole, and a trail lasts as long as it did. The
band adds a fading part of the trail only where the frame stands a little further out than the trail. At `soft` 0
the effect is the hard threshold, bit for bit. In the separate copies, each copy in turn is taken where it stands
further out than the trail so far, and gives way to it over the same band.

The default, 0.5, is a guess chosen by measurement (`docs/reports/FX-39.md`): with it a one-level rise of every frame
of the pan moves no output pixel by more than 2 levels (`tests/test_tracers.py`). It does not make the render robust
to every small change: a different change of one level in each pixel, or the page's 16-bit floats between effects,
still moves a moving camera's trails by more than 2 levels.

A still picture has no movement, so with no frame rate the frame comes back unchanged.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register

# The seconds the ground takes to move halfway to what the frames show. A guess: long enough that a moving
# object is not taken for ground, short enough that a changed scene settles within a few seconds.
GROUND_HALF_LIFE = 4.0

# A frame this part of a gap before a moment is taken to be at it. Frame times are divisions (9 / 30 is a hair
# under 0.3), and without this a frame that lies on a moment would be kept one frame late at some frame rates.
EDGE = 1e-9


# The default of `soft` (FX-39), guessed and chosen by measurement: the module's docstring says how.
SOFT = 0.5


def weight(here: np.ndarray, there: np.ndarray, ground: np.ndarray, soft: float) -> np.ndarray:
    """How far a pixel moves from `here` toward `there`, from 0 to 1, all three given in linear light; `soft` above 0.

    The distances are taken in sRGB, where one level of the input is one level of distance. `there` must stand
    further from the ground than `here` by `soft` times the distance between them before the pixel moves all the
    way, on a smooth step (3 x x - 2 x x x). Where `there` stands no further out than `here`, it does not move."""
    here, there, ground = linear_to_srgb(here), linear_to_srgb(there), linear_to_srgb(ground)
    far = np.sqrt(((there - ground) ** 2).sum(axis=-1))
    near = np.sqrt(((here - ground) ** 2).sum(axis=-1))
    band = np.sqrt(((there - here) ** 2).sum(axis=-1)) * soft
    # Where `there` stands further out, it is not `here`, so the band is above 0.
    further = far > near
    x = np.zeros_like(far)
    x[further] = np.minimum((far[further] - near[further]) / band[further], 1.0)
    return x * x * (3.0 - 2.0 * x)


def copy_count(copies: float) -> int:
    """The nearest whole number of copies (a half rounds up)."""
    return int(math.floor(copies + 0.5))


def strength(age: float, count: int, gap: float, persistence: float) -> float:
    """The part of its distance from the ground that a copy keeps, `age` seconds after its moment."""
    return max(0.0, 1.0 - age / (count * gap)) * 0.5 ** (age / persistence)


@register
class Tracers(Effect):
    name = "tracers"
    title = "Trails"
    summary = (
        "Things that move leave a fading trail of their own colour behind them. Only movement makes a trail: a still "
        "picture, and anything that stands still in a clip, comes back unchanged."
    )
    params = (
        Param(
            "opacity",
            0.0,
            1.0,
            0.0,
            "How solid the trail looks over the picture: at 0 there is none, at 1 the trail shows at its full strength.",
            strength=True,
        ),
        Param(
            "persistence",
            0.05,
            5.0,
            0.5,
            "The seconds a trail takes to fade halfway back to the ground.",
        ),
        Param(
            "copies",
            0.0,
            6.0,
            0.0,
            "How many separate copies follow a moving thing, read as the nearest whole number. At 0 the trail is "
            "one smooth fade. From 1 up it is that many copies, the newest the strongest.",
        ),
        Param(
            "gap",
            0.03,
            0.5,
            0.1,
            "The seconds between one copy and the next. Raising it puts the copies further apart and lets them "
            "last longer. It does nothing while `copies` is 0.",
        ),
        Param(
            "soft",
            0.0,
            1.0,
            SOFT,
            "How gently a trail gives way to the frame. At 0 a pixel shows the trail while the trail stands further "
            "from the ground than the frame does, and not at all otherwise, so a change of one level can switch it. "
            "Above 0 the trail still shows whole there, and where the frame stands a little further out it fades "
            "out over this share of the distance between the two (in sRGB), so a small change moves it a little.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.ground: np.ndarray | None = None  # linear light, the size of the frame
        self.trail: np.ndarray | None = None
        self.kept: list[tuple[float, np.ndarray]] = []  # separate copies: (moment in seconds, linear light), oldest first
        self.fresh = False  # the newest copy was kept from the frame in hand

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        fps = self.context.fps
        if fps is None:
            return frame
        count = copy_count(values["copies"])
        linear = srgb_to_linear(frame)
        if self.ground is None:
            self.ground, self.trail = linear, linear
            if count:
                self.kept, self.fresh = [(info.seconds, linear)], True
            return frame
        seconds = 1.0 / fps
        ground = self.ground + (linear - self.ground) * (1.0 - 0.5 ** (seconds / GROUND_HALF_LIFE))
        if count:
            return self._copies(frame, linear, ground, count, values, info)
        self.kept = []
        faded = ground + (self.trail - ground) * 0.5 ** (seconds / values["persistence"])
        self.ground = ground
        if values["soft"] > 0.0:
            # The faded trail gives way to the frame only where the frame stands further out, over the band, and the
            # picture shows the trail wherever it is not the frame.
            back = weight(faded, linear, ground, values["soft"])[..., None]
            self.trail = (1.0 - back) * faded + back * linear  # the frame itself where `back` is 1
            kept = (self.trail != linear).any(axis=-1)
        else:
            # Per pixel, all three channels together: is the faded trail further from the ground than the frame?
            kept = ((faded - ground) ** 2).sum(axis=-1) > ((linear - ground) ** 2).sum(axis=-1)
            self.trail = np.where(kept[..., None], faded, linear)
        if values["opacity"] == 0.0 or not kept.any():
            return frame
        shown = np.clip(linear + values["opacity"] * (self.trail - linear), 0.0, 1.0)
        return np.where(kept[..., None], linear_to_srgb(shown), frame)

    def _copies(self, frame, linear, ground, count, values, info) -> np.ndarray:
        """The trail as separate copies: the module's docstring says how."""
        # The smooth trail is not kept in this mode. If `copies` goes back to 0 it starts from the frame.
        self.ground, self.trail = ground, linear
        gap = values["gap"]
        self.fresh = not self.kept
        if self.kept:
            moments = math.floor((info.seconds - self.kept[-1][0]) / gap + EDGE)
            if moments >= 1:
                self.kept.append((self.kept[-1][0] + moments * gap, linear))
                self.fresh = True
        else:
            self.kept.append((info.seconds, linear))
        del self.kept[:-count]
        if values["opacity"] == 0.0:
            return frame
        stands = ((linear - ground) ** 2).sum(axis=-1)
        far, trail = stands, linear
        soft = values["soft"]
        # The copy kept from this very frame is the frame, so it is left out: it could never stand further out.
        for moment, copy in self.kept[:-1] if self.fresh else self.kept:
            left = strength(max(info.seconds - moment, 0.0), count, gap, values["persistence"])
            if left <= 0.0:
                continue
            out = copy - ground
            if soft > 0.0:
                # The copy is taken where it stands further out, and gives way to the trail so far over the band.
                there = ground + out * left
                stay = weight(there, trail, ground, soft)[..., None]
                trail = (1.0 - stay) * there + stay * trail
                continue
            away = left * left * (out**2).sum(axis=-1)
            further = away > far
            far = np.where(further, away, far)
            trail = np.where(further[..., None], ground + out * left, trail)
        kept = (trail != linear).any(axis=-1) if soft > 0.0 else far > stands
        if not kept.any():
            return frame
        shown = np.clip(linear + values["opacity"] * (trail - linear), 0.0, 1.0)
        return np.where(kept[..., None], linear_to_srgb(shown), frame)
