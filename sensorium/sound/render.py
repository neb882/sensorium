"""A profile's `sound` list over the sound of a clip, under the loudness guard.

Nothing here reads or writes a sound file: `sensorium.io` reads a file's sound (`read_sound`) and writes changed sound
(`write_video(..., sound_samples=...)`), and `sensorium render` joins them to this. Nobody listens to what this makes.

A sound effect needs each parameter at every sample. The values are worked out at control points, 0.01 seconds
apart, and run in straight lines between them. That is the arithmetic of `_render` in `sensorium/render.py`, so
waves and the rise move the sound as they move the picture, and a steady parameter holds one value.
"""

from __future__ import annotations

import math
import zlib

import numpy as np

from sensorium.effects.blinks import view_closed
from sensorium.profile import EffectUse, Profile
from sensorium.render import course_heard
from sensorium.sound import SoundContext
from sensorium.sound.guard import Guarded, caps, guard

# Seconds between control points. Guessed. The fastest wave a profile may hold takes 2 seconds, so it gets 200
# points.
CONTROL = 0.01


def control_times(seconds: float) -> np.ndarray:
    """Point `k` is at `k / 100` seconds, and there are `ceil(seconds * 100) + 1` points."""
    return np.arange(math.ceil(seconds * 100) + 1) / 100.0


def _at_points(
    use: EffectUse, intensity: float, times: np.ndarray, rise: float, fall: float = 0.0, length: float = 0.0, comedown=None, comeup=None
) -> dict[str, np.ndarray]:
    """One entry's values at each control point: `use.values(now, t, intensity)`, with `now` the intensity
    that the rise and the fall give at `t` seconds: `sensorium.render.course_heard`, which is `course` unless the profile
    comes down by way of black (`comedown`, WB-40)."""
    names = [p.name for p in use.effect.params]
    out = {name: np.empty(len(times)) for name in names}
    for k, t in enumerate(times):
        now = course_heard(intensity, float(t), rise, fall, length, comedown, comeup)
        got = use.values(now, float(t), intensity)
        for name in names:
            out[name][k] = got[name]
    return out


def sound_values(profile: Profile, intensity: float, samples: int, rate: int, rise: float = 0.0, fall: float = 0.0) -> list[dict[str, np.ndarray]]:
    """For each entry of `profile.sound`, one float64 array of `samples` values for each parameter. `samples`
    is the number of samples in the clip. The value at sample `n` is `numpy.interp(n / rate, times, values at
    the points)`. A `fall` is counted back from the clip's end, `samples / rate` seconds."""
    times = control_times(samples / rate)
    at = np.arange(samples) / rate
    return [
        {name: np.interp(at, times, points) for name, points in _at_points(use, intensity, times, rise, fall, samples / rate, profile.comedown, profile.comeup).items()}
        for use in profile.sound
    ]


def changes_sound(profile: Profile, intensity: float, seconds: float, rise: float = 0.0, fall: float = 0.0) -> bool:
    """False when the profile has no `sound` entries, or when every one of them is off at every control point of
    `control_times(seconds)`. It needs no samples. [A caller can ask it before it decodes anything.]"""
    times = control_times(seconds)
    return any(not use.effect.off(_at_points(use, intensity, times, rise, fall, seconds, profile.comedown, profile.comeup)) for use in profile.sound)


def _checked(samples, rate: int, intensity: float, rise: float, fall: float = 0.0) -> np.ndarray:
    if not 0 <= intensity <= 1:
        raise ValueError(f"intensity runs from 0 to 1, not {intensity}")
    if not 0 <= rise < float("inf"):
        raise ValueError(f"rise is a number of seconds from 0 up, not {rise}")
    if not 0 <= fall < float("inf"):
        raise ValueError(f"fall is a number of seconds from 0 up, not {fall}")
    if isinstance(rate, bool) or not isinstance(rate, (int, np.integer)) or rate < 1:
        raise ValueError(f"the sample rate is a whole number of hertz from 1 up, not {rate!r}")
    samples = np.asarray(samples)
    if samples.dtype != np.float64 or samples.ndim != 2 or samples.shape[1] < 1:
        raise ValueError(
            f"samples must be float64, samples by channels, with at least one channel; got {samples.dtype} {samples.shape}"
        )
    return samples


def _hand_over(array: np.ndarray) -> np.ndarray:
    """A view of `array` that cannot be written into. The array itself keeps its own flag."""
    view = array.view()
    view.flags.writeable = False
    return view


def _checked_result(name: str, changed, before: np.ndarray, widens: bool = False) -> np.ndarray:
    """An effect's result must be a float64 NumPy array of the shape of what it was given. An effect that `widens` may
    return two channels where it was given one (AU-17, `orbit`)."""
    if not isinstance(changed, np.ndarray):
        raise ValueError(f"{name} did not return a NumPy array, but {type(changed).__name__}")
    if changed.dtype != np.float64:
        raise ValueError(f"{name} returned {changed.dtype}, not float64")
    if widens and before.shape[1] == 1 and changed.shape == (before.shape[0], 2):
        return changed
    if changed.shape != before.shape:
        raise ValueError(f"{name} changed the sound's shape from {before.shape} to {changed.shape}")
    return changed


def render_sound(samples, rate: int, profile: Profile, intensity: float, *, seed: int = 0, rise: float = 0.0, fall: float = 0.0) -> Guarded:
    """The sound with the profile's `sound` list applied, and held to the loudness guard.

    `samples` is a whole clip: float64, samples by channels, full scale at 1.0. `intensity` runs from 0 (the
    input unchanged) to 1. With `rise` above 0 the intensity climbs from 0 as `render`'s does, and with `fall` above 0
    it comes down to 0 over the clip's last `fall` seconds as `render`'s does (WB-38), the clip being `len(samples) /
    rate` seconds long.

    When `changes_sound` is false the result's `samples` is the array it was given, the same object, and the
    guard is not run: its `cap`, `channel_cap` and `ceiling` are still worked out, its gains are 1.0 and
    `not_finite` is 0. A caller learns whether the sound was changed from the result, `result.samples is
    samples`, and from nothing else.

    Otherwise the caps are worked out from `samples` before the first effect runs. Then the effects run in the
    order listed, each on the result of the one before, and the last result goes through `guard(result, rate,
    limits=those caps)`, always. No argument switches the guard off. [The caps are not worked out after the
    effects, because an effect that wrote into its input would raise them.]

    Every effect is handed the caps in its `SoundContext` (`caps`), so that an effect that adds sound can stay under
    them by itself (`tinnitus` holds its high parts to half of `held_cap`). The guard holds the result all the same.
    Every effect is handed the input too (`source` in its `SoundContext`, a view of `samples` that cannot be written
    into), so that an effect that sets its level by the scene reads the scene before the profile's effects changed it
    (`tinnitus`, the main session's choice of 2026-12-03). Every effect is handed how closed the picture's blinks hold
    the view at each sample (`view`, `sensorium.effects.blinks.view_closed`, order AU-13), or `None` where the profile
    has no `blinks` effect, so that the sound can dull and dip while the view is closed (`auditory-suppression`).

    An effect never writes into what it is given, and none can: each is handed a view that cannot be written
    into (and `values` that cannot be), so that a write raises a `ValueError` that names the effect. The
    caller's own array keeps its flag. An effect that is off returns what it was given, a view that cannot be
    written into, and the guard copies it. A result that is not a float64 NumPy array of the shape of its input
    is a `ValueError` that names the effect. The one exception is an effect that `widens` (`orbit`, AU-17): given one
    channel it returns two, and every effect after it, and the guard, work on two. The caps are still the input's: the
    level of all channels together is held to the one channel's, and so is each of the two (`channel_cap`), so a sound
    moved into one ear is held there to the level the one channel had.
    """
    samples = _checked(samples, rate, intensity, rise, fall)
    intensity, rise, fall = float(intensity), float(rise), float(fall)
    size = samples.shape[0]
    limits = caps(samples, rate)
    if not changes_sound(profile, intensity, size / rate, rise, fall):
        return Guarded(samples, 0, limits.cap, limits.channel_cap, limits.ceiling, 1.0, 1.0, tone_gain=1.0)
    result = samples
    source = _hand_over(samples)
    # How closed the picture's blinks hold the view at each sample (AU-13): the picture's own blinks, from its stream.
    view = view_closed(profile, intensity, np.arange(size) / rate, seed=seed, rise=rise, fall=fall, length=size / rate)
    view = None if view is None else _hand_over(view)
    for position, (use, values) in enumerate(zip(profile.sound, sound_values(profile, intensity, size, rate, rise, fall))):
        name = use.effect.name
        # Each effect has its own stream, set by the seed, its place in the profile and its name. The last 1 marks
        # the sound's streams, so that a sound effect never shares one with the picture effect at the same place.
        stream = np.random.SeedSequence([seed, position, zlib.crc32(name.encode()), 1])
        instance = use.effect(SoundContext(rate, result.shape[1], np.random.default_rng(stream), caps=limits, source=source, view=view))
        values = {key: _hand_over(array) for key, array in values.items()}
        # An effect that is off is still called.
        try:
            changed = instance.apply(_hand_over(result), values)
        except ValueError as error:
            if "read-only" in str(error):
                raise ValueError(f"{name} tried to write into the sound or the values it was given: {error}") from error
            raise
        result = _checked_result(name, changed, result, use.effect.widens)
    return guard(result, rate, limits=limits)
