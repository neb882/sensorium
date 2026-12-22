"""What two drafts owe their row of the bar in docs/PLAN.md, read from their values (DR-13).

Ketamine: at half and at the top a moving thing leaves a trail. The copies of the picture come and go: seen at moments, and
gone at others, so that the level slices and the scene's own detail read between them. Neither is there at intensity 0. The
values are read as the renderer reads them, frame by frame over 28 seconds, which is two of the copies' slow swing.

Psilocybin: the sound swells with the picture's breathing. Both are at a crest at 0 seconds, and ten minutes later they are
still within a hundredth of a swell of each other.

LSD: the ridges on surfaces and the drifting grow with the sound's level over ten seconds, and answer no sudden sound.
"""

import json
import math
from pathlib import Path

import pytest

from sensorium.profile import load_profile

PROFILES = Path(__file__).parents[1] / "web/profiles"
DRAFT = load_profile(PROFILES / "ketamine-draft.json")
SECONDS = [n / 10 for n in range(281)]


def _values(name: str, intensity: float) -> list[dict[str, float]]:
    used = [use for use in DRAFT.effects if use.effect.name == name]
    assert len(used) == 1, f"the draft has {name} once"
    return [used[0].values(intensity, seconds) for seconds in SECONDS]


@pytest.mark.parametrize("intensity", [0.5, 1.0])
def test_moving_things_leave_a_trail(intensity):
    assert min(v["opacity"] for v in _values("tracers", intensity)) >= 0.35


@pytest.mark.parametrize("intensity", [0.3, 0.5, 1.0])
def test_the_copies_come_and_go(intensity):
    seen = [v["solidity"] * (v["reach"] > 0.005) for v in _values("stepped-copies", intensity)]
    assert max(seen) >= 0.3, "at moments the picture is plainly doubled"
    assert sum(value < 0.02 for value in seen) >= 0.15 * len(seen), "and for part of the time it is not doubled at all"


def test_lsds_surfaces_swell_slowly_with_the_sound():
    # Read from the file: the loader leaves out an effect that only the page draws, as the ridges are.
    draft = json.loads((PROFILES / "lsd-draft.json").read_text(encoding="utf-8"))
    heard = {
        (use["effect"], name): entry["hears"]
        for use in draft["effects"]
        for name, entry in use["params"].items()
        if isinstance(entry, dict) and "hears" in entry
    }
    assert {("surface-relief", "amount"), ("drifting", "amount")} <= heard.keys()
    for where, hears in heard.items():
        assert {one["feature"] for one in hears} == {"slow"}, f"{where} follows the slow level and nothing else"
        for one in hears:
            depths = dict(one["depth"])
            assert depths[0] == 0 and depths[1] > 0, f"{where} grows with the sound at the top, and not at 0"


def test_neither_is_there_at_zero():
    assert {v["opacity"] for v in _values("tracers", 0.0)} == {0.0}
    assert {(v["reach"], v["solidity"]) for v in _values("stepped-copies", 0.0)} == {(0.0, 0.0)}


def test_psilocybins_sound_swells_with_the_picture():
    draft = load_profile(PROFILES / "psilocybin-draft.json")
    [pulse] = [use for use in draft.sound if use.effect.name == "pulse"]
    paces = {pulse.values(i / 4)["pace"] for i in range(5)}
    assert len(paces) == 1, "one pace at every intensity, so that the slider does not move the sound off the picture"
    [pace] = paces
    breaths = [
        wave
        for use in draft.effects
        if use.effect.name in ("surface-relief", "drifting", "stepped-copies", "colour-enhancement")
        for waves in use.waves.values()
        for wave in waves
    ]
    assert len(breaths) >= 3, "the breathing is in several effects"
    for wave in breaths:
        for seconds in (0.0, 30.0, 600.0):
            picture = seconds / wave.period + wave.phase  # a sine: its crest is a quarter of a swing in
            sound = seconds * pace + 0.25  # the pulse starts at a crest
            apart = (picture - sound + 0.5) % 1.0 - 0.5
            assert math.isclose(apart, 0.0, abs_tol=0.01), f"{apart:.3f} of a swell apart at {seconds} s"
