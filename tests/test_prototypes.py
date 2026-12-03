"""The page's prototypes (HK-02): effects the page draws and the Python does not build yet.

`web/prototypes.json` lists their names, a module in `web/effects/` that is one says `export const prototype = true;`,
the Python loader takes a profile that names one (and says "page only"), and `render` refuses such a profile in one line.
Nothing here needs a real prototype: the tests make a list of their own.
"""

import json
import re

import pytest

from conftest import ROOT, profile_data, substance_profiles
from sensorium import profile as profile_module
from sensorium import synth
from sensorium.cli import main
from sensorium.effects import all_effects
from sensorium.profile import ProfileError, load_profile, parse_profile
from sensorium.render import PagePrototype, render

FLAG = re.compile(r"^export const prototype = true;\s*$", re.MULTILINE)


@pytest.fixture
def prototypes(tmp_path, monkeypatch):
    """A list of prototypes made for the test: `test-glow` and `test-warp`."""
    path = tmp_path / "prototypes.json"
    path.write_text(json.dumps(["test-glow", "test-warp"]), encoding="utf8")
    monkeypatch.setattr(profile_module, "PROTOTYPES_FILE", path)


def entry(name, **params):
    return {"effect": name, "standing": "guessed", "source": "a made-up prototype", "params": params}


def with_prototype(*entries):
    data = profile_data()
    data["effects"] = list(entries)
    return data


# --- the list on record ----------------------------------------------------------------------------------------------


def test_the_list_holds_exactly_the_modules_that_export_the_flag_and_none_is_built_in_python():
    listed = json.loads((ROOT / "web/prototypes.json").read_text(encoding="utf8"))
    flagged = sorted(p.stem for p in (ROOT / "web/effects").glob("*.js") if FLAG.search(p.read_text(encoding="utf8")))
    assert listed == sorted(listed) and len(listed) == len(set(listed))
    assert listed == flagged, "web/prototypes.json and the modules that export `prototype = true` differ"
    assert not set(listed) & set(all_effects()), "a prototype that has a Python effect is ported: take it off the list and out of its module"


# --- the loader ------------------------------------------------------------------------------------------------------


def test_a_profile_may_name_a_prototype_and_the_loader_keeps_it_apart_from_the_effects(prototypes):
    profile = parse_profile(with_prototype(entry("test-glow", amount=[[0, 0], [1, 5]]), entry("colour-enhancement"), entry("test-warp")))
    assert profile.prototypes == ("test-glow", "test-warp")
    assert [use.effect.name for use in profile.effects] == ["colour-enhancement"]


def test_a_prototype_entry_is_checked_for_its_shape_but_not_for_its_ranges(prototypes):
    # Any number is a prototype's value: its range is in the page's module. The shape of the entry is still held.
    parse_profile(with_prototype(entry("test-glow", amount={"curve": [[0, -3], [1, 900]], "waves": [{"period": 4, "depth": [[0, 0], [1, 2]]}]})))
    bad = with_prototype(
        {"effect": "test-glow", "standing": "sure", "source": " ", "params": {"amount": [[0, 0], [0.5, 1], [0.4, 2]], "Bad Name": [[0, 0]]}, "extra": 1}
    )
    with pytest.raises(ProfileError) as error:
        parse_profile(bad)
    text = str(error.value)
    for part in ["effects[0]: unknown key 'extra'", "standing must be", "source must say", "intensities must rise", "lower-case words"]:
        assert part in text


def test_a_name_that_is_neither_built_nor_a_prototype_is_still_refused(prototypes):
    with pytest.raises(ProfileError, match=r"effects\[1\]: no effect named 'test-sparkle'"):
        parse_profile(with_prototype(entry("test-glow"), entry("test-sparkle")))


def test_the_name_of_a_prototype_is_refused_in_the_sound_list_and_when_the_list_is_empty(prototypes, monkeypatch):
    data = with_prototype(entry("colour-enhancement"))
    data["sound"] = [entry("test-glow")]
    with pytest.raises(ProfileError, match=r"sound\[0\]: no sound effect named 'test-glow'"):
        parse_profile(data)
    monkeypatch.setattr(profile_module, "PROTOTYPES_FILE", ROOT / "no-such-file.json")
    with pytest.raises(ProfileError, match="no effect named 'test-glow'"):
        parse_profile(with_prototype(entry("test-glow")))


def test_a_built_effect_wins_over_a_stale_prototype_name(tmp_path, monkeypatch):
    path = tmp_path / "prototypes.json"
    path.write_text(json.dumps(["colour-enhancement"]), encoding="utf8")
    monkeypatch.setattr(profile_module, "PROTOTYPES_FILE", path)
    assert profile_module.prototype_names() == ()
    assert parse_profile(with_prototype(entry("colour-enhancement"))).prototypes == ()


# --- check and render ------------------------------------------------------------------------------------------------


def write(tmp_path, data):
    path = tmp_path / "page-only.json"
    data = dict(data, name="page-only")
    path.write_text(json.dumps(data), encoding="utf8")
    return path


def test_check_says_page_only_and_names_the_prototype(prototypes, tmp_path, capsys):
    path = write(tmp_path, with_prototype(entry("colour-enhancement"), entry("test-glow"), entry("test-glow")))
    assert main(["check", str(path)]) == 0
    line = capsys.readouterr().out
    assert "ok (" in line and "1 effects" in line and line.count("page only: test-glow") == 1


def test_render_refuses_a_profile_with_a_prototype_in_one_line_and_writes_nothing(prototypes, tmp_path, capsys):
    path = write(tmp_path, with_prototype(entry("test-warp")))
    source, target = tmp_path / "in.png", tmp_path / "out.png"
    assert main(["synth", "scene", str(source)]) == 0
    capsys.readouterr()
    assert main(["render", str(source), "-p", str(path), "-i", "0.5", "-o", str(target)]) == 2
    out, err = capsys.readouterr()
    assert out == "" and len(err.strip().splitlines()) == 1 and "test-warp" in err and "page" in err
    assert not target.exists()


def test_the_library_refuses_it_too_before_it_draws_a_frame(prototypes):
    profile = parse_profile(with_prototype(entry("colour-enhancement"), entry("test-glow")))
    with pytest.raises(PagePrototype, match="test-glow"):
        render([synth.scene()], profile, 0.5)
    with pytest.raises(PagePrototype):
        render([synth.scene()], profile, 0)


# --- the profiles of the repository ----------------------------------------------------------------------------------


@pytest.mark.parametrize("path", substance_profiles(), ids=lambda p: p.stem)
def test_a_page_profile_that_uses_a_prototype_is_listed_in_the_list_and_loads(path):
    listed = set(json.loads((ROOT / "web/prototypes.json").read_text(encoding="utf8")))
    used = {use["effect"] for use in json.loads(path.read_text(encoding="utf8"))["effects"]} & listed
    assert set(load_profile(path).prototypes) == used


def test_the_command_refuses_before_it_reads_the_input(prototypes, tmp_path, capsys):
    path = write(tmp_path, with_prototype(entry("test-warp")))
    assert main(["render", str(tmp_path / "no-such-picture.png"), "-p", str(path), "-i", "0.5", "-o", str(tmp_path / "out.png")]) == 2
    err = capsys.readouterr().err
    assert "test-warp" in err and "no-such-picture" not in err
