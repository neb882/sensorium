"""Slow blinks: now and then the view closes to black and opens again.

Built to the slow blinks of two reference videos (`docs/REFERENCES.md`): in video 1's alcohol state a lid closes in
under half a second, stays shut, and opens, with blinks 2 to 5.5 seconds apart, and in its deliriant state an eyelid
closes from the top and the bottom. Reply 032 (`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part A,
gap 10) lists slow blinks to black as a deliriant staple. The Effect Index has no entry for a blink, so the effect
takes a plain name, `index_entry` is False, and `built_to` says what it is built to. Standing of every range and
default: guessed (FX-30). Nobody has rated it.

How it works. A blink is one dark swing and back: the view closes over `close` seconds along a smooth step, stays
closed for `shut` seconds, and opens over `close` seconds. How closed the view is at a moment, from 0 (open) to 1
(closed), is `closedness`. The blinks are laid on the clip's seconds:

- The first blink is placed so that at 0 seconds it is at the end of its shut: a clip opens from closed, and only that
  blink's opening half is seen. Its start, when it would have begun to close, is `-(close + shut)`.
- With `first` above 0 (FX-91) the first blink begins to close at `first` seconds instead, so that a clip opens on its
  scene. At 0 nothing differs from the line above.
- Blink n + 1 starts `gap(n)` seconds after blink n starts. A gap is `every * (1 + uneven * (2 * r - 1))`, where r,
  from 0 up to 1, is the whole-number hash of `sensorium/lattice.py` of the gap's number and the effect's own seed,
  over 2 ** 32, as `frame-rate-suppression` lays its holds. So the gaps are up to `uneven` of `every` longer or
  shorter.
- **The floor.** No gap is shorter than `floor_gap(close, shut)`: `2 * close + shut + OPEN_AFTER` seconds, so that the
  view is open for at least OPEN_AFTER seconds between one blink and the next, and never shorter than MIN_GAP, 1
  second, whatever the other values. So no point of the picture swings dark and back more than once a second from
  blinks, and the effect does not set `flicker`. `tests/test_blinks.py` holds the gaps to it and counts the flashing.

The view darkens in linear light: each pixel's light is multiplied by `1 - closed * shade`. With `lids` at 0 the
shade is the closedness everywhere. With `lids` at 1 it is two lids that close from the top and the bottom edges
toward the middle row with a soft rim RIM of the height: at a closedness c each lid reaches `c * (0.5 + RIM)` of the
height from its edge, so that at c = 1 they meet over the middle row. Between, the two shades are mixed. A pixel the
blink does not touch, every pixel while the view is open, keeps the input's own numbers.

Everything is a function of the frame's seconds and the seed. The effect remembers the starts it has worked out
(`Schedule`), so that a long clip does not lay its blinks again from the first at every frame, but what it draws does
not depend on the frames that came before. A still picture, which has no frame rate, is open and comes back as the
very array. `every`, `uneven`, `close`, `shut` and `first` set where the blinks fall, so each is steady: one value for a render.

What it leaves out (`docs/REFERENCES.md`): a picture that comes back soft after a blink and takes a second to clear,
doubling that widens after a blink, and anything seen behind the closed lids (the page draws a profile's `closed` list
there, FX-47; the Python render ignores it).
"""

from __future__ import annotations

import bisect

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Context, Effect, FrameInfo, Param, register
from sensorium.lattice import grain_hash

# The shortest time from one blink's start to the next, in seconds, whatever the other values: one blink is one dark
# swing and back, so no point of the picture can flash more than once a second from blinks.
MIN_GAP = 1.0

# The least time, in seconds, the view stays open between one blink's opening and the next blink's closing.
OPEN_AFTER = 0.5

# The soft rim of a lid, as a part of the frame's height.
RIM = 0.05

# The small allowance that puts a frame meant to start a blink into that blink, since frame times are fractions that
# do not come out exactly (docs/PIPELINE.md, "A moment in time becomes a step with a small allowance").
ALLOWANCE = 1e-6


def floor_gap(close: float, shut: float) -> float:
    """The shortest gap from one blink's start to the next: the blink itself and OPEN_AFTER seconds open after it,
    and never under MIN_GAP."""
    return max(MIN_GAP, 2.0 * close + shut + OPEN_AFTER)


def first_start(close: float, shut: float, first: float) -> float:
    """When the first blink begins to close, in seconds: at `first` where that is above 0, and otherwise so long before 0
    that the clip opens from closed eyes."""
    return first if first > 0.0 else -(close + shut)


def gap(number: int, every: float, uneven: float, least: float, seed: int, k: int = 0) -> float:
    """The seconds from the start of event `number` to the next: `every`, made up to `uneven` of itself longer or
    shorter by the hash of the event's number and the seed, and never under `least`."""
    r = float(grain_hash(0, 0, number, seed, k)) / 2.0**32
    return max(least, every * (1.0 + uneven * (2.0 * r - 1.0)))


class Schedule:
    """The starts of a render's events, from `first` on, each `gap` after the one before. It keeps the starts it has
    worked out, and works them out again from the first if it is asked with other values."""

    def __init__(self, seed: int, k: int = 0):
        self.seed, self.k = seed, k
        self.key: tuple | None = None
        self.starts: list[float] = []

    def event(self, seconds: float, every: float, uneven: float, least: float, first: float) -> tuple[int, float]:
        """The number of the last event that started at or before `seconds` (with ALLOWANCE), and its start. A time
        before the first event gives the first."""
        key = (every, uneven, least, first)
        if key != self.key:
            self.key, self.starts = key, [first]
        while self.starts[-1] <= seconds + ALLOWANCE:
            n = len(self.starts) - 1
            self.starts.append(self.starts[-1] + gap(n, every, uneven, least, self.seed, self.k))
        n = max(bisect.bisect_right(self.starts, seconds + ALLOWANCE) - 1, 0)
        return n, self.starts[n]


def smooth(x: float) -> float:
    """The smooth step from 0 to 1 over x from 0 to 1, held at its ends."""
    x = min(max(x, 0.0), 1.0)
    return x * x * (3.0 - 2.0 * x)


def closedness(since: float, close: float, shut: float) -> float:
    """How closed the view is, 0 to 1, `since` seconds after a blink started: closing over `close`, closed for
    `shut`, opening over `close`, and open after."""
    if since < 0.0 or since >= 2.0 * close + shut:
        return 0.0
    if since < close:
        return smooth(since / close)
    if since <= close + shut:
        return 1.0
    return 1.0 - smooth((since - close - shut) / close)


def closedness_many(since: np.ndarray, close: float, shut: float) -> np.ndarray:
    """`closedness` at many moments at once, with the same arithmetic, so that each number is the one `closedness`
    gives for it."""
    since = np.asarray(since, dtype=np.float64)
    out = np.zeros_like(since)
    closing = (since >= 0.0) & (since < close)
    x = np.clip(since / close, 0.0, 1.0)
    out[closing] = (x * x * (3.0 - 2.0 * x))[closing]
    out[(since >= close) & (since <= close + shut) & (since < 2.0 * close + shut)] = 1.0
    opening = (since > close + shut) & (since < 2.0 * close + shut)
    y = np.clip((since - close - shut) / close, 0.0, 1.0)
    out[opening] = (1.0 - y * y * (3.0 - 2.0 * y))[opening]
    return out


def view_closed(profile, intensity: float, seconds, *, seed: int = 0, rise: float = 0.0, fall: float = 0.0, length: float = 0.0) -> np.ndarray | None:
    """How closed the picture's blinks hold the view at each of `seconds`: the closedness of the profile's first
    `blinks` effect times its `closed` value, from 0 (open) to 1 (black). None when the profile has no `blinks` effect.

    The blinks are the picture's own: the effect is made from the stream `render` gives the effect at that place
    (`sensorium.render.effect_stream`), so that its first draw, its seed, is the picture's. The closedness is exact at
    every moment. `closed` follows the rise, the fall (counted back from `length` seconds, WB-38) and its waves as the picture's does, worked out at points 0.01 seconds
    apart and run in straight lines between, as every sound value is (`sensorium.sound.render`): at a moment on a
    point, or with a `closed` that does not change, it is the picture's own number. The sound effects read it
    (`auditory-suppression`'s `blinks` and `dip`, order AU-13)."""
    from sensorium.render import course_dark, effect_stream

    found = [(place, use) for place, use in enumerate(profile.effects) if use.effect.name == Blinks.name]
    if not found:
        return None
    place, use = found[0]
    seconds = np.asarray(seconds, dtype=np.float64)
    instance = Blinks(Context(1, 1, 1.0, np.random.default_rng(effect_stream(seed, place, Blinks.name))))
    steady = use.values(intensity, 0.0, intensity)  # every, uneven, close, shut and first are steady: one value a render
    close, shut = steady["close"], steady["shut"]
    least = floor_gap(close, shut)
    last = float(seconds.max()) if seconds.size else 0.0
    instance.schedule.event(last, steady["every"], steady["uneven"], least, first_start(close, shut, steady["first"]))
    starts = np.array(instance.schedule.starts)
    which = np.maximum(np.searchsorted(starts, seconds + ALLOWANCE, side="right") - 1, 0)
    shut_now = closedness_many(seconds - starts[which], close, shut)
    points = np.arange(int(np.ceil(last * 100)) + 1) / 100.0
    closed = np.empty(len(points))
    for k, t in enumerate(points):
        now = course_dark(intensity, float(t), rise, fall, length, profile.comedown, profile.comeup)[0]  # the picture's intensity (WB-40)
        closed[k] = use.values(now, float(t), intensity)["closed"]
    return np.interp(seconds, points, closed) * shut_now


def shade(c: float, lids: float, height: int) -> np.ndarray:
    """How much of each row's light the blink takes away at closedness `c`, before the strength: a column of
    `height` numbers from 0 to 1. With `lids` 0 it is `c` on every row; with `lids` 1, two lids from the top and the
    bottom edges with a soft rim."""
    v = np.arange(height, dtype=np.float64) / max(height - 1, 1)
    edge = np.minimum(v, 1.0 - v)  # how far each row is from the nearer of the top and the bottom edges
    reach = c * (0.5 + RIM)
    s = np.clip((reach - edge) / RIM, 0.0, 1.0)
    lid = s * s * (3.0 - 2.0 * s)
    return (1.0 - lids) * c + lids * lid


@register
class Blinks(Effect):
    name = "blinks"
    title = "Slow blinks"
    index_entry = False
    built_to = (
        "the slow blinks of reference videos 1 and 5 (docs/REFERENCES.md): a lid closes in under half a second, "
        "stays shut and opens, blinks 2 to 5.5 seconds apart in video 1's alcohol state, and an eyelid that closes "
        "from the top and the bottom in its deliriant state; reply 032, Part A, gap 10, lists slow blinks to black "
        "as a deliriant staple"
    )
    summary = "Now and then the view closes to black and opens again."
    flicker = False  # the floor on the gap between blinks keeps it to one dark swing a second (tests/test_blinks.py)
    params = (
        Param(
            "closed",
            0.0,
            1.0,
            0.0,
            "How far a blink closes the view. At 1 the picture is black at the shut; at 0.5 it keeps half its light. "
            "At 0 nothing blinks.",
            strength=True,
        ),
        Param(
            "every",
            2.0,
            20.0,
            6.0,
            "The mean time, in seconds, from the start of one blink to the start of the next. Lowering it makes "
            f"blinks come more often, but never less than {MIN_GAP:g} second apart, nor closer than the blink itself "
            f"and {OPEN_AFTER:g} second open after it.",
            steady=True,
        ),
        Param(
            "uneven",
            0.0,
            1.0,
            0.5,
            "How much each gap between blinks may be longer or shorter than `every`, as a share of it, so that the "
            "blinks do not come evenly. At 0 every gap is the same.",
            steady=True,
        ),
        Param(
            "close",
            0.1,
            1.0,
            0.3,
            "The seconds a blink takes to close, and again to open, along a smooth step.",
            steady=True,
        ),
        Param(
            "shut",
            0.0,
            12.0,
            0.3,
            "The seconds the view stays closed between closing and opening.",
            steady=True,
        ),
        Param(
            "lids",
            0.0,
            1.0,
            0.0,
            "At 0 the whole frame darkens evenly. At 1 two lids close from the top and the bottom edges toward the "
            "middle with a soft rim, and the middle is the last to go dark. Between, a mix of the two.",
        ),
        Param(
            "first",
            0.0,
            20.0,
            0.0,
            "The seconds before the first blink begins to close, so that a clip opens on its scene. At 0 a clip opens "
            "from closed eyes, at the end of a blink.",
            steady=True,
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))
        self.schedule = Schedule(self.seed)

    def closedness_at(self, seconds: float, values: dict[str, float]) -> float:
        """How closed the view is at a moment of the clip, 0 to 1."""
        close, shut = values["close"], values["shut"]
        least = floor_gap(close, shut)
        _, start = self.schedule.event(seconds, values["every"], values["uneven"], least, first_start(close, shut, values["first"]))
        return closedness(seconds - start, close, shut)

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        closed = values["closed"]
        if self.context.fps is None or closed == 0.0:
            return frame
        c = self.closedness_at(info.seconds, values)
        if c == 0.0:
            return frame
        take = closed * shade(c, values["lids"], frame.shape[0])  # a column: how much light each row loses
        if not (take > 0.0).any():
            return frame
        darker = np.clip(linear_to_srgb(srgb_to_linear(frame) * (1.0 - take)[:, None, None]), 0.0, 1.0)
        return np.where((take > 0.0)[:, None, None], darker, frame)

