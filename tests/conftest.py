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


class Record(Effect):
    """A stand-in that writes down the values it is handed on each frame, and returns the frame unchanged.

    `swing` is a strength parameter and `drift` a character parameter, so both may take waves. `pace` is steady.
    """

    name = "test-record"
    summary = "Writes down the values it is handed."
    params = (
        Param("swing", 0.0, 10.0, 0.0, "A strength parameter that may take waves.", strength=True),
        Param("drift", 2.0, 8.0, 5.0, "A character parameter that may take waves."),
        Param("pace", 1.0, 10.0, 1.0, "A steady parameter: one value for a whole render.", steady=True),
    )
    seen = []

    def apply(self, frame, values, info):
        Record.seen.append((info.index, info.seconds, dict(values)))
        return frame


@pytest.fixture
def stand_ins():
    """Registers the three stand-in effects for one test."""
    Flash.seen = []
    Record.seen = []
    register(Echo)
    register(Flash)
    register(Record)
    yield
    unregister(Echo.name)
    unregister(Flash.name)
    unregister(Record.name)


def profile_data(*uses):
    return {"format": 1, "name": "made-up", "class": "test", "about": "For a test.", "effects": list(uses)}


def use(effect, **params):
    return {"effect": effect, "standing": "guessed", "source": "For a test.", "params": params}


def short_clip(frames, step=1, count=48):
    """A clip cut to the size the flash tests use (HK-03): every `step`th frame, at most `count` of them (2 seconds
    at 24 a second), and no more than 160 by 90 pixels (the mean of each 3 by 3 block of the 480 by 270 pan, so that
    the small clip is the same picture and does not alias; the top rows of a taller clip). The flash grid is 18 by 32
    blocks whatever the size."""
    clip = list(frames)[::step][:count]
    k = max(1, -(-clip[0].shape[1] // 160))
    out = []
    for frame in clip:
        h, w = frame.shape[0] // k * k, frame.shape[1] // k * k
        small = frame[:h, :w].reshape(h // k, k, w // k, k, 3).mean(axis=(1, 3)) if k > 1 else frame
        out.append(np.rint(small).astype(np.uint8)[:90, :160])
    return out
