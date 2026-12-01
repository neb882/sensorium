"""What every effect in sensorium/effects/ must hold to, whatever it does to the picture."""

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.effects import SLUG, all_effects, effect_index

EFFECTS = all_effects()
INDEX = {entry["slug"]: entry for entry in effect_index()["visual"]}


def floats(picture):
    return picture.astype(np.float64) / 255.0


def at_default(effect):
    return {p.name: p.default for p in effect.params}


def switched_on(effect):
    """Every strength parameter halfway from its default to its top."""
    return {p.name: (p.default + p.high) / 2 if p.strength else p.default for p in effect.params}


def test_the_effect_index_list_holds_its_shape():
    assert len(INDEX) == len(effect_index()["visual"]) > 40
    assert all(SLUG.match(slug) and entry["name"] and entry["group"] for slug, entry in INDEX.items())


def test_there_is_at_least_one_effect():
    assert EFFECTS


@pytest.mark.parametrize("name", EFFECTS)
def test_an_effect_is_named_after_an_effect_index_entry_and_documents_itself(name):
    effect = EFFECTS[name]
    assert name in INDEX, f"{name} is not a visual entry of the Effect Index (sensorium/effects/effect_index.json)"
    assert effect.__module__ == f"sensorium.effects.{name.replace('-', '_')}", "the file is named after the effect"
    assert effect.summary.strip().endswith(".")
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
