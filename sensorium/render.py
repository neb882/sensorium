"""The render loop: frames in, a profile at an intensity applied, frames out.

The same frames, profile, intensity, seed and frame rate give the same pixels. This is the reference path:
plain NumPy on the processor, float64 between effects, rounded to 8 bits at the end.
"""

from __future__ import annotations

import zlib
from collections.abc import Iterable, Iterator

import numpy as np

from sensorium.effects import Context, FrameInfo
from sensorium.profile import Comedown, Comeup, Profile
from sensorium.sound.features import Hearing


class PagePrototype(ValueError):
    """The profile names an effect that only the page draws (a prototype, `web/prototypes.json`)."""


def refuse_prototypes(profile: Profile) -> None:
    """Raise `PagePrototype`, in one line naming the prototypes, if the profile uses any. The renderer cannot draw them."""
    if profile.prototypes:
        names = ", ".join(dict.fromkeys(profile.prototypes))
        raise PagePrototype(
            f"profile {profile.name!r} uses {names}, a prototype that only the page draws (it is not built in Python yet); "
            "render it in the page"
        )


def render(
    frames: Iterable[np.ndarray],
    profile: Profile,
    intensity: float,
    *,
    seed: int = 0,
    fps: float | None = None,
    allow_flicker: bool = False,  # accepted and ignored since FL-07: nothing is refused for flashing
    rise: float = 0.0,
    fall: float = 0.0,
    length: float | None = None,
    hearing: Hearing | None = None,
) -> Iterator[np.ndarray]:
    """Yield each frame with the profile applied.

    `frames` are uint8 arrays, height by width by 3, sRGB. `intensity` runs from 0 (the input unchanged) to 1
    (the profile's strongest). `fps` is None for a still picture; with it, frame n is at n / fps seconds.

    With `rise` above 0 (seconds, and a frame rate) the render climbs from intensity 0: the frame at `t` seconds
    is at `intensity * s(t / rise)`, where s(x) = x * x * (3 - 2 * x) from 0 to 1, and 1 above. The values of a
    steady parameter are read at `intensity` all the same.

    With `fall` above 0 (seconds, and a frame rate) the render comes down to 0 over the clip's last `fall` seconds by
    the same curve run backwards: the frame at `t` is at `intensity * s((length - t) / fall)`, where `length` is the
    clip's length in seconds, its number of frames over `fps` (WB-38). Where the climb and the fall overlap, a frame
    takes the lower of the two (`course`). `length` is worked out from `frames` where it has a length (a list);
    otherwise it must be given. A profile with a `comedown` (WB-40) comes down by way of black instead (`course_dark`):
    the finished frame is darkened, and the effects come back at the profile's own intensity.

    `hearing` is the features of the input's sound (`sensorium.sound.features.hearing`), which a parameter with `hears`
    follows (FX-35): each frame takes them at its own seconds. `None` is a clip with no sound, and a still: every feature
    is 0. A profile that hears nothing ignores it.
    """
    refuse_prototypes(profile)
    if not 0 <= intensity <= 1:
        raise ValueError(f"intensity runs from 0 to 1, not {intensity}")
    if fps is not None and not fps > 0:
        raise ValueError(f"fps must be above 0, not {fps}")
    if not 0 <= rise < float("inf"):
        raise ValueError(f"rise is a number of seconds from 0 up, not {rise}")
    if rise > 0 and fps is None:
        raise ValueError("a rise is over seconds, so it needs a frame rate; a still picture has none")
    if not 0 <= fall < float("inf"):
        raise ValueError(f"fall is a number of seconds from 0 up, not {fall}")
    if fall > 0:
        if fps is None:
            raise ValueError("a fall is over seconds, so it needs a frame rate; a still picture has none")
        if length is None:
            if not hasattr(frames, "__len__"):
                raise ValueError("a fall is counted back from the clip's end, so it needs the clip's length: give `length` in seconds")
            length = len(frames) / fps
        if not 0 <= length < float("inf"):
            raise ValueError(f"length is a number of seconds from 0 up, not {length}")
    span = (float(rise), float(fall), float(length or 0.0))
    return _render(frames, profile, float(intensity), seed, fps, span, hearing if profile.hears else None)


def effect_stream(seed: int, position: int, name: str) -> np.random.SeedSequence:
    """The stream of the picture effect at `position` in a profile: set by the render's seed, its place and its name,
    so that adding an effect to a profile does not change what the others draw. The sound reads the picture's blinks
    from the same stream (`sensorium.effects.blinks.view_closed`), so that the two cannot drift apart."""
    return np.random.SeedSequence([seed, position, zlib.crc32(name.encode())])


def _smoothstep(x: float) -> float:
    return x * x * (3.0 - 2.0 * x)


def _sinv(y: float) -> float:
    """The inverse of the smoothstep, by halving (WB-47): 60 steps from the range 0 to 1. Only `+ - * /` and a compare, so
    that the page's `sinv` gives the same bit."""
    lo, hi = 0.0, 1.0
    for _ in range(60):
        mid = (lo + hi) / 2.0
        if _smoothstep(mid) < y:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2.0


def comeup_points(intensity: float, comeup: Comeup) -> tuple[float, float, float, float] | None:
    """`ua`, `ub`, `Ua` and `Ub` of a profile's `comeup` (WB-47) at the intensity set, or None where the key changes nothing:
    the intensity set is under `comeup.end`, or the stretch already takes its share of the come-up. `ua` and `ub` are the
    parts of the plain climb at which the slider reaches `from` and `to`; `Ua` and `Ub` the parts at which it is to."""
    if not intensity >= comeup.end:
        return None
    ua = _sinv(comeup.start / intensity)
    ub = 1.0 if comeup.end == intensity else _sinv(comeup.end / intensity)
    if ub - ua >= comeup.share:
        return None
    rest = 1.0 - comeup.share
    big_a = rest * ua / (ua + (1.0 - ub))
    return ua, ub, big_a, big_a + comeup.share


def climb(u: float, intensity: float, comeup: Comeup | None = None) -> float:
    """The come-up's side at the part `u` (0 to 1) of the come-up gone by: `s(u)`, or with a `comeup` (WB-47) and an
    intensity set at or over its `to`, `s(g(u))`, where `g` re-times the climb in three straight pieces so that the stretch
    of the slider from `from` to `to` takes `share` of the come-up. `climb` of web/lib/profile.js is this, to the last bit."""
    points = comeup_points(intensity, comeup) if comeup is not None else None
    if points is None:
        return _smoothstep(u)
    ua, ub, big_a, big_b = points
    if u <= 0:
        g = 0.0
    elif u >= 1:
        g = 1.0
    elif u < big_a:
        g = ua * u / big_a
    elif u < big_b:
        g = ua + (ub - ua) * (u - big_a) / comeup.share
    else:
        g = ub + (1.0 - ub) * (u - big_b) / (1.0 - big_b)
    return _smoothstep(g)


def course(
    intensity: float, seconds: float, rise: float = 0.0, fall: float = 0.0, length: float = 0.0, comeup: Comeup | None = None
) -> float:
    """The intensity at `seconds` of a course (WB-38): a climb from 0 over the first `rise` seconds, the intensity set
    held, and a fall to 0 over the last `fall` seconds of a clip `length` seconds long, each by s(x) = x * x * (3 - 2 *
    x). Where the climb and the fall overlap, the lower of the two. With no rise and no fall, `intensity` itself; with
    no fall, what the climb alone gave before WB-38, to the last bit. A `comeup` (WB-47) re-times the climb (`climb`)."""
    up = climb(min(seconds / rise, 1.0), intensity, comeup) if rise > 0 else 1.0
    down = _smoothstep(min(max(length - seconds, 0.0) / fall, 1.0)) if fall > 0 else 1.0
    return intensity * min(up, down) if rise > 0 or fall > 0 else intensity


def _down(intensity: float, seconds: float, fall: float, length: float, comedown: Comedown | None) -> float | None:
    """The part of the come-down gone by at `seconds` (`u`, from 0 to 1), or None where the course is `course`'s: no
    `comedown`, no come-down, or an intensity set at or under the intensity the come-down comes back at (WB-40)."""
    if comedown is None or not fall > 0 or intensity <= comedown.start:
        return None
    return 1.0 - min(max(length - seconds, 0.0) / fall, 1.0)


def course_dark(
    intensity: float, seconds: float, rise: float = 0.0, fall: float = 0.0, length: float = 0.0, comedown: Comedown | None = None,
    comeup: Comeup | None = None,
) -> tuple[float, float]:
    """The intensity and the darkness at `seconds` of a course whose come-down goes by way of black (WB-40, the profile's
    `comedown`). With `u` the part of the come-down gone by, `s(x) = x * x * (3 - 2 * x)` and `dip` the share of the
    come-down spent going to black and back: under `dip / 2` the intensity set, darkening by s(u / (dip / 2)); to `dip`,
    the intensity `comedown.start`, lightening by s; after it, that intensity coming down to 0 by s over the rest, with no
    darkness. The frame takes the lower of that and the come-up's side. Where `course` holds (no `comedown`, no come-down,
    or an intensity set at or under `comedown.start`) it is `course` and a darkness of 0, to the last bit.
    `courseDark` of web/lib/profile.js is this, to the last bit."""
    u = _down(intensity, seconds, fall, length, comedown)
    if u is None:
        return course(intensity, seconds, rise, fall, length, comeup), 0.0
    up = climb(min(seconds / rise, 1.0), intensity, comeup) if rise > 0 else 1.0
    half = comedown.dip / 2.0
    if u < half:
        down, dark = intensity, _smoothstep(u / half)
    elif u < comedown.dip:
        down, dark = comedown.start, 1.0 - _smoothstep((u - half) / half)
    else:
        down, dark = comedown.start * _smoothstep(1.0 - (u - comedown.dip) / (1.0 - comedown.dip)), 0.0
    return min(down, intensity * up), dark


def course_heard(
    intensity: float, seconds: float, rise: float = 0.0, fall: float = 0.0, length: float = 0.0, comedown: Comedown | None = None,
    comeup: Comeup | None = None,
) -> float:
    """The intensity the sound's values are read at, at `seconds` of a course (WB-40). Where `course_dark` is `course`, it is
    `course`. Otherwise the sound is not dipped: over the dip it slides in a straight line from the intensity set to
    `comedown.start`, and after it follows the picture's intensity; the lower of that and the come-up's side.
    `courseHeard` of web/lib/profile.js is this, to the last bit."""
    u = _down(intensity, seconds, fall, length, comedown)
    if u is None:
        return course(intensity, seconds, rise, fall, length, comeup)
    up = climb(min(seconds / rise, 1.0), intensity, comeup) if rise > 0 else 1.0
    if u < comedown.dip:
        down = intensity + (comedown.start - intensity) * min(u / comedown.dip, 1.0)
    else:
        down = comedown.start * _smoothstep(1.0 - (u - comedown.dip) / (1.0 - comedown.dip))
    return min(down, intensity * up)


def _render(frames, profile, intensity, seed, fps, span, hearing) -> Iterator[np.ndarray]:
    instances = None
    shape = None
    for index, frame in enumerate(frames):
        frame = np.asarray(frame)
        if frame.dtype != np.uint8 or frame.ndim != 3 or frame.shape[2] != 3:
            raise ValueError(f"frame {index}: expected uint8, height by width by 3, got {frame.dtype} {frame.shape}")
        if shape is None:
            shape = frame.shape
            instances = []
            for position, use in enumerate(profile.effects):
                stream = effect_stream(seed, position, use.effect.name)
                context = Context(shape[1], shape[0], fps, np.random.default_rng(stream))
                instances.append(use.effect(context))
        elif frame.shape != shape:
            raise ValueError(f"frame {index}: its size {frame.shape} differs from the first frame's {shape}")
        info = FrameInfo(index, index / fps if fps else 0.0)
        picture = frame.astype(np.float64) / 255.0
        # The values are worked out for each frame, at its time (waves) and, in a rise or a fall, its intensity. A profile
        # whose come-down goes by way of black (WB-40) gives a darkness as well.
        now, dark = course_dark(intensity, info.seconds, *span, profile.comedown, profile.comeup)
        heard = hearing.at(info.seconds, profile) if hearing is not None and fps else None
        for use, instance in zip(profile.effects, instances):
            effect_values = use.values(now, info.seconds, intensity, heard)
            # An effect that is off is still given every frame: one that keeps earlier frames must see them all.
            changed = instance.apply(picture, effect_values, info)
            if changed.shape != picture.shape:
                raise ValueError(f"{use.effect.name} changed the frame's size")
            picture = changed
        picture = np.clip(picture, 0.0, 1.0)
        if dark > 0:
            # The darkness of a come-down by way of black (WB-40), on the finished frame. Only where it is above 0, so
            # that every other frame is to the bit what it was.
            picture = picture * (1.0 - dark)
        yield np.rint(picture * 255.0).astype(np.uint8)
