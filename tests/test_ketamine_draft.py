"""The ketamine draft's trails and doubling, which its row of the bar in docs/PLAN.md asks for (DR-13).

At half and at the top a moving thing leaves a trail. The copies of the picture come and go: seen at moments, and gone at
others, so that the level slices and the scene's own detail read between them. Neither is there at intensity 0. The values are
read as the renderer reads them, frame by frame over 28 seconds, which is two of the copies' slow swing.
"""

from pathlib import Path

import pytest

from sensorium.profile import load_profile

DRAFT = load_profile(Path(__file__).parents[1] / "web/profiles/ketamine-draft.json")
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


def test_neither_is_there_at_zero():
    assert {v["opacity"] for v in _values("tracers", 0.0)} == {0.0}
    assert {(v["reach"], v["solidity"]) for v in _values("stepped-copies", 0.0)} == {(0.0, 0.0)}
