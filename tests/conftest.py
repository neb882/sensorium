from pathlib import Path

import numpy as np
import pytest

from sensorium.effects import Context, Effect, FrameInfo, Param, register, unregister
from sensorium.profile import load_profile

ROOT = Path(__file__).parent.parent


def substance_profiles():
    """The substance profiles: every JSON file in web/profiles/ but the list of them that the page reads."""
    return sorted(p for p in (ROOT / "web/profiles").glob("*.json") if p.name != "index.json")


@pytest.fixture
def example():
    return load_profile(ROOT / "tests/profiles/example.json")


def make(effect, width=8, height=6, fps=None, seed=0):
    """One instance of an effect, as the renderer would make it."""
    return effect(Context(width, height, fps, np.random.default_rng(seed)))


INFO = FrameInfo(0, 0.0)


class Echo(Effect):
    """A stand-in for an effect that keeps earlier frames: it mixes in the frame before."""

    name = "test-echo"
    summary = "Mixes each frame with the one before it."
    params = (Param("mix", 0.0, 1.0, 0.0, "How much of the frame before shows.", strength=True),)

    def __init__(self, context):
        super().__init__(context)
        self.before = None

    def apply(self, frame, values, info):
        out = frame if self.before is None else frame * (1 - values["mix"]) + self.before * values["mix"]
        self.before = frame
        return out


class Flash(Effect):
    """A stand-in for an effect that can flash. It also records what the renderer hands it."""

    name = "test-flash"
    summary = "Darkens every other frame."
    params = (Param("depth", 0.0, 1.0, 0.0, "How dark the dark frames are.", strength=True),)
    flicker = True
    seen = []

    def apply(self, frame, values, info):
        Flash.seen.append((info, self.context.fps, self.context.rng.integers(1 << 30)))
        return frame * (1 - values["depth"] * (info.index % 2))


@pytest.fixture
def stand_ins():
    """Registers the two stand-in effects for one test."""
    Flash.seen = []
    register(Echo)
    register(Flash)
    yield
    unregister(Echo.name)
    unregister(Flash.name)


def profile_data(*uses):
    return {"format": 1, "name": "made-up", "class": "test", "about": "For a test.", "effects": list(uses)}


def use(effect, **params):
    return {"effect": effect, "standing": "guessed", "source": "For a test.", "params": params}
