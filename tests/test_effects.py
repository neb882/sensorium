"""What every effect in sensorium/effects/ must hold to, whatever it does to the picture.

Every effect is named after an Effect Index entry or says it is not one, documents its parameters, has a plain title
no other effect shares, returns the picture unchanged at its defaults, renders repeatably and does not write into its
input.

From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): It finds new effects by
itself."""

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.effects import SLUG, Effect, all_effects, effect_index

EFFECTS = all_effects()
INDEX = {entry["slug"]: entry for entry in effect_index()["visual"]}


def floats(picture):
    return picture.astype(np.float64) / 255.0


def at_default(effect):
    return {p.name: p.default for p in effect.params}


def switched_on(effect):
    """Every strength parameter halfway from its default to its top."""
    return {p.name: (p.default + p.high) / 2 if p.strength else p.default for p in effect.params}


def naming_problem(effect):
    """Why an effect's name does not stand, or None. A name is an Effect Index entry's, unless the effect says
    the Index has no entry for it and names what it is built to instead (CLAUDE.md, "Effect names")."""
    if effect.index_entry:
        if effect.name not in INDEX:
            return f"{effect.name} is not a visual entry of the Effect Index (sensorium/effects/effect_index.json)"
        return None
    if effect.name in INDEX:
        return f"{effect.name} is an entry of the Effect Index, so it cannot be marked as having none"
    if not effect.built_to.strip():
        return f"{effect.name} has no Effect Index entry and does not say what it is built to"
    return None


def test_a_name_outside_the_effect_index_must_say_so_and_say_what_it_is_built_to():
    def made_up(name, index_entry=True, built_to=""):
        return type("MadeUp", (Effect,), {"name": name, "index_entry": index_entry, "built_to": built_to})

    assert naming_problem(made_up("tracers")) is None
    assert "not a visual entry" in naming_problem(made_up("film-grain"))
    assert "does not say what it is built to" in naming_problem(made_up("film-grain", index_entry=False))
    assert naming_problem(made_up("film-grain", index_entry=False, built_to="docs/REFERENCES.md, video 5")) is None
    assert "cannot be marked" in naming_problem(made_up("tracers", index_entry=False, built_to="x"))
    assert made_up("tracers").describes() == "https://effectindex.com/effects/tracers"
    assert made_up("film-grain", index_entry=False, built_to="docs/REFERENCES.md, video 5").describes() == "docs/REFERENCES.md, video 5"


def test_the_effect_index_list_holds_its_shape():
    assert len(INDEX) == len(effect_index()["visual"]) > 40
    assert all(SLUG.fullmatch(slug) and entry["name"] and entry["group"] for slug, entry in INDEX.items())


def test_there_is_at_least_one_effect():
    assert EFFECTS


@pytest.mark.parametrize("name", EFFECTS)
def test_an_effect_is_named_after_an_effect_index_entry_and_documents_itself(name):
    effect = EFFECTS[name]
    assert naming_problem(effect) is None, naming_problem(effect)
    assert effect.__module__ == f"sensorium.effects.{name.replace('-', '_')}", "the file is named after the effect"
    assert effect.summary.strip().endswith(".")
    # A plain title for a visitor (the page shows it in place of the name): a few words, a capital first letter, no
    # full stop and no backticks, and no two effects share one.
    assert effect.title and effect.title == effect.title.strip() and effect.title[0].isupper(), effect.title
    assert len(effect.title.split()) <= 4 and not effect.title.endswith(".") and "`" not in effect.title, effect.title
    assert [other for other in EFFECTS.values() if other.title == effect.title] == [effect]
    assert isinstance(effect.flicker, bool)
    names = [p.name for p in effect.params]
    assert len(set(names)) == len(names)
    assert any(p.strength for p in effect.params), "an effect needs a strength parameter to be switched on by"
    for p in effect.params:
        assert p.low <= p.default <= p.high and p.low < p.high, p.name
        assert p.does.strip().endswith("."), p.name


@pytest.mark.parametrize("name", EFFECTS)
@pytest.mark.parametrize("picture", [synth.chart(), synth.scene()], ids=["chart", "scene"])
def test_an_effect_at_its_defaults_leaves_the_picture_unchanged(name, picture):
    effect = EFFECTS[name]
    frame = floats(picture)
    instance = make(effect, picture.shape[1], picture.shape[0])
    for _ in range(3):
        assert np.array_equal(instance.apply(frame, at_default(effect), INFO), frame)


@pytest.mark.parametrize("name", EFFECTS)
def test_an_effect_changes_the_picture_repeatably_and_does_not_write_into_it(name):
    effect = EFFECTS[name]
    frames = [floats(f) for f in synth.disc(4)]
    copies = [f.copy() for f in frames]
    height, width = frames[0].shape[:2]

    def run():
        instance = make(effect, width, height, fps=12.0, seed=7)
        return [instance.apply(f, switched_on(effect), INFO) for f in frames]

    first, second = run(), run()
    assert all(np.array_equal(a, b) for a, b in zip(frames, copies)), "the input frames were written into"
    assert all(np.array_equal(a, b) for a, b in zip(first, second)), "two runs gave different pixels"
    assert any(not np.array_equal(a, b) for a, b in zip(first, frames)), "switched on, it changed nothing"
    for out in first:
        assert out.shape == frames[0].shape and out.dtype == np.float64
        assert np.isfinite(out).all() and out.min() >= 0 and out.max() <= 1
