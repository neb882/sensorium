"""What three drafts owe their row of the bar in docs/PLAN.md, read from their values (DR-13, DR-14).

Ketamine: at half and at the top a moving thing leaves a trail, which takes long enough to fade to be seen. The copies of the
picture, three of them, come and go: seen at moments, and gone at others, so that the level slices and the scene's own detail
read between them. Neither is there at intensity 0. The values are read as the renderer reads them, frame by frame over 28
seconds, which is two of the copies' slow swing. What the draft says of itself agrees with its notes: they tell of values
timed to one video, so it does not say that it was fitted to none.

Psilocybin: the sound swells with the picture's breathing, wherever on the slider the picture breathes. Both are at a crest at 0
seconds, and ten minutes later they are still within a hundredth of a swell of each other. Every slow wave in the draft is
that breathing. LSD's sound is held in the same way to its picture's waves of 2.4 seconds, and not to those of 2.1 (AU-26).

LSD: the ridges on surfaces and the drifting grow with the sound's level over ten seconds, and answer no sudden sound.

Psilocybin and LSD: with the eyes open nothing in either draft turns a hue, in any version (DR-15; the owner's word of
2026-12-06, "psychedelics don't really "change" colors in my experience, they make them pop a lot more"). A red armchair had
come out purple in one version and brown in another.

Psilocybin: the ridges on surfaces are of three widths, by the version, from 0.024 of the height to 0.036.

Psilocybin and DMT: colours are parted after the ridges are drawn, never before. A ridge smooths and stretches what is under it,
so a thin fringe of colour drawn first became the colour of the whole thing: dark tree trunks came out blue, red and purple.
LSD: colours are parted before the ridges, the tiles and the drifting (FX-107). Laid over them, the fringe split each line of the
pattern into a red, a green and a blue one, and the draft was sharp in the middle of the frame alone. Its straight ridges do not
spread a fringe: dark trunks 4 to 8 pixels wide come out no more coloured than they did (docs/reports/FX-107.md).
"""

import json
import math
from pathlib import Path

import pytest

from sensorium.profile import _read, load_profile

PROFILES = Path(__file__).parents[1] / "web/profiles"
DRAFT = load_profile(PROFILES / "ketamine-draft.json")
SECONDS = [n / 10 for n in range(281)]


def _values(name: str, intensity: float) -> list[dict[str, float]]:
    used = [use for use in DRAFT.effects if use.effect.name == name]
    assert len(used) == 1, f"the draft has {name} once"
    return [used[0].values(intensity, seconds) for seconds in SECONDS]


@pytest.mark.parametrize("intensity", [0.5, 1.0])
def test_moving_things_leave_a_trail(intensity):
    trails = _values("tracers", intensity)
    assert min(v["opacity"] for v in trails) >= 0.35
    # The seconds in which half of the trail is gone: at the least a profile may hold, 0.05, it lasts about a frame.
    assert min(v["persistence"] for v in trails) >= 0.3


@pytest.mark.parametrize("intensity", [0.3, 0.5, 1.0])
def test_the_copies_come_and_go(intensity):
    copies = _values("stepped-copies", intensity)
    assert min(round(v["copies"]) for v in copies) >= 3, "three copies step outward, not one"
    seen = [v["solidity"] * (v["reach"] > 0.005) for v in copies]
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


@pytest.mark.parametrize("name", ["psilocybin", "lsd"])
def test_no_hue_is_turned_with_the_eyes_open(name):
    draft = json.loads((PROFILES / f"{name}-draft.json").read_text(encoding="utf-8"))
    used = {use["effect"]: use["params"] for use in draft["effects"]}
    assert "colour-shifting" not in used, "it turns the hue of whole patches of the scene, each version its own way"
    assert "warmth" not in used["brightness-alteration"], "a warmer light turns a grey sky cyan once colours are made vivid"
    assert "dye" not in used["surface-relief"], "the ridges keep the surface's own colour; colour of their own is in thin lines"


@pytest.mark.parametrize("name", ["psilocybin", "lsd", "dmt", "ketamine", "deliriants"])
def test_colours_are_parted_after_the_ridges_and_before_lsds(name):
    draft = json.loads((PROFILES / f"{name}-draft.json").read_text(encoding="utf-8"))
    order = [use["effect"] for use in draft["effects"]]
    if name == "lsd":  # the fringe is for the scene's own edges, and would split every line of the pattern
        for pattern in ("surface-relief", "surface-geometry", "drifting"):
            assert order.index("chromatic-aberration") < order.index(pattern), f"the fringe splits the lines of {pattern}"
    elif "surface-relief" in order and "chromatic-aberration" in order:
        assert order.index("chromatic-aberration") > order.index("surface-relief"), "a ridge spreads a fringe over a thin thing"
    else:
        assert name in ("ketamine", "deliriants"), "the other three have both"


def test_psilocybins_ridges_are_of_three_widths_from_the_first_to_half_as_wide_again():
    # Under 0.02396 of the height the relief works on a larger copy, and the draft costs up to a fifth more (FX-106).
    draft = json.loads((PROFILES / "psilocybin-draft.json").read_text(encoding="utf-8"))
    [written] = [use["params"]["size"] for use in draft["effects"] if use["effect"] == "surface-relief"]
    [options] = [choice["options"] for choice in draft["choices"] if choice["name"] == "the ridges"]
    sizes = [written] + [one["value"] for option in options[1:] for one in option["set"] if one["param"] == "size"]
    ends = []
    for size in sizes:
        curve, spread = (size["curve"], size["spread"]) if isinstance(size, dict) else (size, 0)
        ends += [curve[0][1] * (1 - spread), curve[0][1] * (1 + spread)]
    assert len(sizes) == 3 and ends == sorted(ends), "each option's ridges are wider than the one's before"
    assert (ends[0], ends[-1]) == (0.024, 0.036), "from the first version's to the widest at which the eyes in the coils were seen to open"


def test_neither_is_there_at_zero():
    assert {v["opacity"] for v in _values("tracers", 0.0)} == {0.0}
    assert {(v["reach"], v["solidity"]) for v in _values("stepped-copies", 0.0)} == {(0.0, 0.0)}


def test_ketamines_own_words_agree_with_its_notes():
    notes = [use.source for use in DRAFT.effects]
    timed = [note for note in notes if "built to video 1's" in note or "Aligned to reach its deepest trough" in note]
    assert timed, "no note tells of timing to video 1 in these words any more: read the notes, and mend this test or `about`"
    assert "not fitted" not in DRAFT.about and "fitted to measurements of one of them" in DRAFT.about


@pytest.mark.parametrize("name, period, least", [("psilocybin", 4.3, 3), ("lsd", 2.4, 2)])
def test_the_sound_swells_with_the_picture(name, period, least):
    draft = load_profile(PROFILES / f"{name}-draft.json")
    [pulse] = [use for use in draft.sound if use.effect.name == "pulse"]
    paces = {pulse.values(i / 4)["pace"] for i in range(5)}
    assert len(paces) == 1, "one pace at every intensity, so that the slider does not move the sound off the picture"
    [pace] = paces
    breaths = [wave for use in draft.effects for waves in use.waves.values() for wave in waves]
    if name == "lsd":  # its light and its colours swell in 2.1 seconds, on their own
        breaths = [wave for wave in breaths if wave.period != 2.1]
    assert len(breaths) >= least and {wave.period for wave in breaths} == {period}, "the breathing is in several effects"
    for step in range(1, 21):
        if any(_read(wave.depth, step / 20) > 0 for wave in breaths):
            assert pulse.values(step / 20)["pulse"] > 0, f"the picture breathes at {step / 20}, and the sound does not swell"
    assert pulse.values(0.5)["pulse"] >= 0.1 and pulse.values(1.0)["pulse"] >= 0.1, "a swell of at least a tenth from half up"
    for wave in breaths:
        for seconds in (0.0, 30.0, 600.0):
            picture = seconds / wave.period + wave.phase  # a sine: its crest is a quarter of a swing in
            sound = seconds * pace + 0.25  # the pulse starts at a crest
            apart = (picture - sound + 0.5) % 1.0 - 0.5
            assert math.isclose(apart, 0.0, abs_tol=0.01), f"{apart:.3f} of a swell apart at {seconds} s"
