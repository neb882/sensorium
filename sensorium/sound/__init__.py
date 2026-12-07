"""The sound effect library, beside the picture's (`sensorium/effects/`).

A sound effect is a class, as a picture effect is. It takes the samples of a whole clip and, for each parameter,
one value for each sample, and returns changed samples. `sensorium.sound.render.render_sound` runs the effects of
a profile's `sound` list and then the loudness guard (`sensorium.sound.guard`). Eleven sound effects are built:
`auditory-suppression`, `auditory-distortion` in four parts (a wavering pitch, a swept comb, echoes and a distant
room), voices with no words, a part of `auditory-hallucination`, `tinnitus` in three parts (a drone or buzz, a
wavering whine and a crackle), and two made by modal synthesis (`sensorium.sound.modal`) with no Effect Index entry of
their own: `knocks` (knocks and steps that nobody makes) and `heartbeat` (a slow heartbeat), and
`auditory-misinterpretation` (the clip's own sound now and then shaped by the band levels of the voices' speech), and three
that change the clip's own sound (AU-17): `auditory-enhancement` (clearer, warmer, wider), and two with no Effect Index entry,
`orbit` (the sound circles the head, and a mono clip comes out with two channels) and `pulse` (the sound throbs), and
`static` (a band of noise, held or in bursts, with no Effect Index entry, AU-22). The page's copies of the drafts under
`web/profiles/` use all but `auditory-misinterpretation` and `static`, and nobody has listened to them.

Sound effects have a list of their own. [A sound effect takes samples and a picture effect takes a frame. The
tests of picture effects hand every effect in `sensorium.effects` a frame, and the page builds its sliders from
that list, so one shared list would break both.] This module must not import `sensorium.profile`, which imports
it.

A sound is a float64 array of shape samples by channels, with full scale at 1.0, and a sample rate in Hz as an
`int`. Sample `n` is at `n / rate` seconds. One array holds a whole clip, and that array is the timeline:
sensorium never resamples it.
"""

from __future__ import annotations

import importlib
import pkgutil
from dataclasses import dataclass
from typing import TYPE_CHECKING

import numpy as np

from sensorium.effects import SLUG, Param, all_effects

if TYPE_CHECKING:
    from sensorium.sound.guard import Caps


@dataclass(frozen=True)
class SoundContext:
    """What a sound effect knows about the render it is part of."""

    rate: int
    channels: int
    rng: np.random.Generator  # this effect's own seeded stream
    # The loudness guard's caps on this render, worked out from the input before the first effect ran: `render_sound`
    # gives them, and they are `None` when an effect is run alone. An effect that adds sound reads them to stay under
    # them (`tinnitus` holds its high parts to half of `held_cap`).
    caps: Caps | None = None
    # The clip's sound before the profile's first sound effect ran, a view that cannot be written into: `render_sound`
    # gives it, and it is `None` when an effect is run alone, where the `samples` it is handed stand for it. An effect
    # that sets its level by the scene reads it, so that an effect before it that turns the scene down does not turn it
    # down too (`tinnitus`, the main session's choice of 2026-12-03).
    source: np.ndarray | None = None
    # How closed the picture's blinks hold the view at each sample, from 0 (open) to 1 (black): the profile's `blinks`
    # closedness times its `closed` (`sensorium.effects.blinks.view_closed`, order AU-13). `render_sound` gives it, a view
    # that cannot be written into, of one value a sample; it is `None` when the profile has no `blinks` effect or an effect
    # is run alone, and the view is then open throughout.
    view: np.ndarray | None = None


class SoundEffect:
    """Base class. A sound is a float64 array, samples by channels, with full scale at 1.0."""

    name: str = ""  # an Effect Index auditory entry's slug, or a plain name where the Index has no entry
    title: str = ""  # a plain name for a visitor, a few words; the page names the effect's box by it
    index_entry: bool = True  # False for an effect the Effect Index has no entry for
    built_to: str = ""  # for such an effect: the written description or reference it is built to
    summary: str = ""  # what it does to the sound, in one sentence
    params: tuple[Param, ...] = ()
    # True for an effect that makes a one-channel sound two-channel (`orbit`, which moves the sound between the ears). Such
    # an effect is handed a sound of one channel and returns two; every other effect returns the shape it was handed.
    widens: bool = False

    def __init__(self, context: SoundContext):
        self.context = context

    def apply(self, samples: np.ndarray, values: dict[str, np.ndarray]) -> np.ndarray:
        """Return the changed sound, of the same shape. `samples` is the whole clip. `values` maps each
        parameter's name to a float64 array with one value for each sample. Never write into `samples` or
        `values`. Take random numbers only from `self.context.rng`.

        An effect never writes into what it is given, and `render_sound` hands it views that cannot be written
        into, so that a write raises a `ValueError` naming the effect. An effect that is off returns `samples`
        itself, which is then such a view too. The result must be a float64 NumPy array of the same shape, except
        that an effect with `widens` may return two channels for one."""
        raise NotImplementedError

    @classmethod
    def describes(cls) -> str:
        """The written description the effect is built to: its Effect Index entry, or `built_to` where the
        Index has no entry for it."""
        return f"https://effectindex.com/effects/{cls.name}" if cls.index_entry else cls.built_to

    @classmethod
    def off(cls, values: dict[str, np.ndarray]) -> bool:
        """True if every strength parameter is at its default at every sample. An effect that is off returns
        `samples` itself, the same object."""
        return all(bool(np.all(np.asarray(values[p.name]) == p.default)) for p in cls.params if p.strength)


_REGISTRY: dict[str, type[SoundEffect]] = {}


def register_sound(cls: type[SoundEffect]) -> type[SoundEffect]:
    if not SLUG.fullmatch(cls.name):
        raise ValueError(f"sound effect name {cls.name!r} is not a slug")
    if cls.name in all_effects():
        raise ValueError(f"{cls.name!r} is the name of a picture effect, and no name may be in both lists")
    if cls.name in _REGISTRY and _REGISTRY[cls.name] is not cls:
        raise ValueError(f"sound effect {cls.name!r} is registered twice")
    _REGISTRY[cls.name] = cls
    return cls


def unregister_sound(name: str) -> None:
    """For tests that register a sound effect of their own."""
    _REGISTRY.pop(name, None)


def _load() -> None:
    package = importlib.import_module(f"{__name__}.effects")
    for module in pkgutil.iter_modules(package.__path__):
        importlib.import_module(f"{package.__name__}.{module.name}")


def all_sound_effects() -> dict[str, type[SoundEffect]]:
    _load()
    return dict(sorted(_REGISTRY.items()))


def get_sound_effect(name: str) -> type[SoundEffect]:
    _load()
    return _REGISTRY[name]
