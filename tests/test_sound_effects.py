"""What every sound effect in sensorium/sound/effects/ must hold to, whatever it does to the sound.

The test finds every sound effect by itself, as `tests/test_effects.py` finds picture effects. It also tries
`test-quieter`, a stand-in from `tests/soundtools.py`, beside the effects that are built.
"""

import numpy as np
import pytest

from sensorium.effects import effect_index
from sensorium.sound import SLUG, SoundContext, SoundEffect, all_sound_effects
from sensorium.sound import synth
from soundtools import Quieter

CANDIDATES = {**all_sound_effects(), Quieter.name: Quieter}
INDEX = {entry["slug"]: entry for entry in effect_index()["auditory"]}
RATE = 8000


def at_default(effect, size):
    return {p.name: np.full(size, p.default) for p in effect.params}


def switched_on(effect, size):
    """Every strength parameter halfway from its default to its top."""
    return {p.name: np.full(size, (p.default + p.high) / 2 if p.strength else p.default) for p in effect.params}


def made(effect, channels, seed=0):
    return effect(SoundContext(RATE, channels, np.random.default_rng(seed)))


def naming_problem(effect):
    """Why a sound effect's name does not stand, or None: a name is an auditory entry's of the Effect Index,
    unless the effect says the Index has no entry for it and names what it is built to instead."""
    if effect.index_entry:
        if effect.name not in INDEX:
            return f"{effect.name} is not an auditory entry of the Effect Index (sensorium/effects/effect_index.json)"
        return None
    if effect.name in INDEX:
        return f"{effect.name} is an entry of the Effect Index, so it cannot be marked as having none"
    if not effect.built_to.strip():
        return f"{effect.name} has no Effect Index entry and does not say what it is built to"
    return None


def test_a_name_outside_the_effect_index_must_say_so_and_say_what_it_is_built_to():
    def made_up(name, index_entry=True, built_to=""):
        return type("MadeUp", (SoundEffect,), {"name": name, "index_entry": index_entry, "built_to": built_to})

    assert naming_problem(made_up("tinnitus")) is None
    assert naming_problem(made_up("auditory-suppression")) is None
    assert "not an auditory entry" in naming_problem(made_up("tracers"))
    assert "not an auditory entry" in naming_problem(made_up("film-grain"))
    assert "does not say what it is built to" in naming_problem(made_up("hiss", index_entry=False))
    assert naming_problem(made_up("hiss", index_entry=False, built_to="docs/REFERENCES.md, video 5")) is None
    assert "cannot be marked" in naming_problem(made_up("tinnitus", index_entry=False, built_to="x"))
    assert made_up("tinnitus").describes() == "https://effectindex.com/effects/tinnitus"
    assert made_up("hiss", index_entry=False, built_to="a reference").describes() == "a reference"


@pytest.mark.parametrize("name", sorted(CANDIDATES))
def test_a_sound_effect_is_named_after_an_auditory_entry_and_documents_itself(name):
    effect = CANDIDATES[name]
    assert effect.name == name and SLUG.fullmatch(name)
    assert naming_problem(effect) is None, naming_problem(effect)
    assert effect.summary.strip() and effect.describes().strip()
    assert effect.params and any(p.strength for p in effect.params)
    names = [p.name for p in effect.params]
    assert len(set(names)) == len(names)
    for p in effect.params:
        assert p.does.strip(), f"{name}.{p.name} does not say what raising it does"
        assert p.low <= p.default <= p.high
        assert not (p.strength and p.steady), f"{name}.{p.name} is both strength and steady"


@pytest.mark.parametrize("name", sorted(CANDIDATES))
def test_at_its_defaults_a_sound_effect_returns_the_same_object(name):
    effect = CANDIDATES[name]
    for sound_name, make in synth.SOUNDS.items():
        for channels in (1, 2):
            sound = make(RATE, 0.5, channels=channels)
            values = at_default(effect, len(sound))
            assert effect.off(values)
            assert made(effect, channels).apply(sound, values) is sound, (name, sound_name, channels)


@pytest.mark.parametrize("name", sorted(CANDIDATES))
def test_switched_on_a_sound_effect_is_repeatable_writes_into_nothing_and_stays_finite(name):
    effect = CANDIDATES[name]
    for sound_name, make in synth.SOUNDS.items():
        for channels in (1, 2):
            sound = make(RATE, 0.5, channels=channels)
            values = switched_on(effect, len(sound))
            assert not effect.off(values)
            sound_before = sound.copy()
            values_before = {key: array.copy() for key, array in values.items()}
            one = made(effect, channels, seed=3).apply(sound, values)
            two = made(effect, channels, seed=3).apply(sound, values)
            assert np.array_equal(one, two), (name, sound_name, channels)
            # An effect that `widens` (`orbit`, AU-17) returns two channels for one; every other keeps the shape.
            shape = (len(sound), 2) if effect.widens and channels == 1 else sound.shape
            assert one.shape == shape and np.isfinite(one).all(), (name, sound_name, channels)
            assert np.array_equal(sound, sound_before) and one is not sound
            assert all(np.array_equal(values[key], values_before[key]) for key in values)


@pytest.mark.parametrize("name", sorted(all_sound_effects()))
def test_every_built_sound_effect_has_a_plain_title_of_its_own(name):
    # The page names a sound effect's box by its title (WB-28): a few words, a capital first letter, no full stop.
    effect = all_sound_effects()[name]
    assert effect.title and effect.title == effect.title.strip() and effect.title[0].isupper(), effect.title
    assert len(effect.title.split()) <= 5 and not effect.title.endswith(".") and "`" not in effect.title, effect.title
    assert [other for other in all_sound_effects().values() if other.title == effect.title] == [effect]


def test_the_effects_found_by_this_file_include_the_stand_in_and_every_registered_sound_effect():
    assert Quieter.name in CANDIDATES
    assert set(all_sound_effects()) <= set(CANDIDATES)
    assert len(CANDIDATES) >= 1
