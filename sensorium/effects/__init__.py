"""The effect library: one module per effect, each named after its Effect Index entry.

An effect is a class. The renderer makes one instance per render, so an effect that needs earlier frames keeps
them on itself. `docs/EFFECTS.md` says how to add one.
"""

from __future__ import annotations

import importlib
import json
import pkgutil
import re
from dataclasses import dataclass
from pathlib import Path

import numpy as np

# Lower-case words joined by hyphens. Used with fullmatch: `$` alone would let a name end in a newline.
SLUG = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")


@dataclass(frozen=True)
class Param:
    """One number an effect takes.

    A strength parameter is one that switches the effect on: with every strength parameter at its default the
    effect returns the picture unchanged. The other parameters set the effect's character (a speed, a size) and
    change nothing on their own.

    A steady parameter is one the effect multiplies by time, such as a period or a rate. It has one value for a
    whole render: a profile may put no wave on it, and a render that rises reads it at the render's own intensity.
    """

    name: str
    low: float
    high: float
    default: float
    does: str  # what raising it does to the picture
    strength: bool = False
    steady: bool = False


@dataclass(frozen=True)
class Context:
    """What an effect knows about the render it is part of."""

    width: int
    height: int
    fps: float | None  # None for a still picture
    rng: np.random.Generator  # this effect's own seeded stream


@dataclass(frozen=True)
class FrameInfo:
    index: int
    seconds: float  # time since the first frame; effects that move are written in seconds, never in frames


class Effect:
    """Base class. A frame is a float64 array, height by width by 3, sRGB-encoded, 0 to 1."""

    name: str = ""  # the Effect Index entry's slug, or a plain name where the Index has no entry
    title: str = ""  # a plain name for a visitor, a few words; the page shows it where it would show `name`
    index_entry: bool = True  # False for an effect the Effect Index has no entry for
    built_to: str = ""  # for such an effect: the written description or reference it is built to
    summary: str = ""  # what it does to the picture, in one sentence
    params: tuple[Param, ...] = ()
    flicker: bool = False  # True if it can make the picture flash; it marks the effect for a reader; the renderer asks for nothing (FL-07)

    def __init__(self, context: Context):
        self.context = context

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        """Return the changed frame. Never write into `frame`."""
        raise NotImplementedError

    @classmethod
    def describes(cls) -> str:
        """The written description the effect is built to: its Effect Index entry, or `built_to` where the
        Index has no entry for it."""
        return f"https://effectindex.com/effects/{cls.name}" if cls.index_entry else cls.built_to

    @classmethod
    def off(cls, values: dict[str, float]) -> bool:
        """True if these values leave the picture unchanged."""
        return all(values[p.name] == p.default for p in cls.params if p.strength)


_REGISTRY: dict[str, type[Effect]] = {}


def register(cls: type[Effect]) -> type[Effect]:
    if not SLUG.fullmatch(cls.name):
        raise ValueError(f"effect name {cls.name!r} is not a slug")
    if cls.name in _REGISTRY and _REGISTRY[cls.name] is not cls:
        raise ValueError(f"effect {cls.name!r} is registered twice")
    _REGISTRY[cls.name] = cls
    return cls


def unregister(name: str) -> None:
    """For tests that register an effect of their own."""
    _REGISTRY.pop(name, None)


def _load() -> None:
    for module in pkgutil.iter_modules(__path__):
        importlib.import_module(f"{__name__}.{module.name}")


def all_effects() -> dict[str, type[Effect]]:
    _load()
    return dict(sorted(_REGISTRY.items()))


def get_effect(name: str) -> type[Effect]:
    _load()
    return _REGISTRY[name]


def effect_index() -> dict:
    """The Effect Index's visual and auditory entries as read on the date the file gives."""
    return json.loads((Path(__file__).parent / "effect_index.json").read_text(encoding="utf8"))
