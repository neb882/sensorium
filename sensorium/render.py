"""The render loop: frames in, a profile at an intensity applied, frames out.

The same frames, profile, intensity, seed and frame rate give the same pixels. This is the reference path:
plain NumPy on the processor, float64 between effects, rounded to 8 bits at the end.
"""

from __future__ import annotations

import zlib
from collections.abc import Iterable, Iterator

import numpy as np

from sensorium.effects import Context, FrameInfo
from sensorium.profile import Profile
from sensorium.sound.features import Hearing


class FlickerNotAllowed(RuntimeError):
    """The profile uses an effect that can make the picture flash, and the caller has not opted in."""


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
    allow_flicker: bool = False,
    rise: float = 0.0,
    hearing: Hearing | None = None,
) -> Iterator[np.ndarray]:
    """Yield each frame with the profile applied.

    `frames` are uint8 arrays, height by width by 3, sRGB. `intensity` runs from 0 (the input unchanged) to 1
    (the profile's strongest). `fps` is None for a still picture; with it, frame n is at n / fps seconds.

    With `rise` above 0 (seconds, and a frame rate) the render climbs from intensity 0: the frame at `t` seconds
    is at `intensity * s(t / rise)`, where s(x) = x * x * (3 - 2 * x) from 0 to 1, and 1 above. The values of a
    steady parameter are read at `intensity` all the same.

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
    flashing = [use.effect.name for use in profile.effects if use.effect.flicker]
    if flashing and not allow_flicker:
        raise FlickerNotAllowed(
            f"profile {profile.name!r} uses {', '.join(flashing)}, which can make the picture flash. "
            "Flashing pictures can trigger seizures in people with photosensitive epilepsy. "
            "Render it only by opting in (allow_flicker=True, or --allow-flicker)."
        )
    return _render(frames, profile, float(intensity), seed, fps, float(rise), hearing if profile.hears else None)


def effect_stream(seed: int, position: int, name: str) -> np.random.SeedSequence:
    """The stream of the picture effect at `position` in a profile: set by the render's seed, its place and its name,
    so that adding an effect to a profile does not change what the others draw. The sound reads the picture's blinks
    from the same stream (`sensorium.effects.blinks.view_closed`), so that the two cannot drift apart."""
    return np.random.SeedSequence([seed, position, zlib.crc32(name.encode())])


def _smoothstep(x: float) -> float:
    return x * x * (3.0 - 2.0 * x)


def _render(frames, profile, intensity, seed, fps, rise, hearing) -> Iterator[np.ndarray]:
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
        # The values are worked out for each frame, at its time (waves) and, in a rise, its intensity.
        now = intensity * _smoothstep(min(info.seconds / rise, 1.0)) if rise > 0 else intensity
        heard = hearing.at(info.seconds) if hearing is not None and fps else None
        for use, instance in zip(profile.effects, instances):
            effect_values = use.values(now, info.seconds, intensity, heard)
            # An effect that is off is still given every frame: one that keeps earlier frames must see them all.
            changed = instance.apply(picture, effect_values, info)
            if changed.shape != picture.shape:
                raise ValueError(f"{use.effect.name} changed the frame's size")
            picture = changed
        yield np.rint(np.clip(picture, 0.0, 1.0) * 255.0).astype(np.uint8)
