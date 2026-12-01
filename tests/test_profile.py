"""The shape of a profile file, and how a parameter follows intensity."""

import copy
import json

import pytest

from conftest import ROOT, profile_data, substance_profiles, use
from sensorium.profile import ProfileError, load_profile, parse_profile

GOOD = json.loads((ROOT / "tests/profiles/example.json").read_text(encoding="utf8"))


def test_the_example_loads():
    profile = load_profile(ROOT / "tests/profiles/example.json")
    assert (profile.name, profile.drug_class, len(profile.effects)) == ("example", "test", 1)
    assert profile.effects[0].standing == "guessed"


def test_a_parameter_runs_in_straight_lines_between_its_points_and_holds_level_outside_them():
    curve = [[0.2, 0], [0.6, 0.4], [1, 2]]
    one = parse_profile(profile_data(use("colour-enhancement", vividness=curve))).effects[0]
    at = lambda intensity: one.values(intensity)["vividness"]
    assert [at(0), at(0.2), at(0.4), at(0.6), at(0.8), at(1)] == pytest.approx([0, 0, 0.2, 0.4, 1.2, 2])


def test_a_parameter_the_profile_leaves_out_is_at_its_default():
    one = parse_profile(profile_data(use("colour-enhancement"))).effects[0]
    assert one.values(1.0) == {"vividness": 0.0}


def broken(change):
    data = copy.deepcopy(GOOD)
    change(data)
    return data


def set_curve(curve):
    return lambda d: d["effects"][0]["params"].update(vividness=curve)


@pytest.mark.parametrize(
    "change, says",
    [
        (lambda d: d.update(dose="high"), "unknown key 'dose'"),
        (lambda d: d.pop("about"), "missing key 'about'"),
        (lambda d: d.update(format=2), "reads format 1"),
        (lambda d: d.update(format=True), "reads format 1"),
        (lambda d: d.update(format=1.0), "reads format 1"),
        (lambda d: d.update(name="example\n"), "lower-case words"),
        (lambda d: d["effects"][0].update(effect=["colour-enhancement"]), "no effect named"),
        (lambda d: d["effects"][0].update(effect={"name": "colour-enhancement"}), "no effect named"),
        (lambda d: d.update(name="Example One"), "lower-case words"),
        (lambda d: d.update(name="other"), "does not match the file's name"),
        (lambda d: d.update({"class": "stimulant"}), "class must be one of"),
        (lambda d: d.update(about=" "), "about must say"),
        (lambda d: d.update(effects={}), "effects must be a list"),
        (lambda d: d["effects"][0].update(effect="sparkles"), "no effect named 'sparkles'"),
        (lambda d: d["effects"][0].update(standing="measured"), "standing must be one of"),
        (lambda d: d["effects"][0].pop("standing"), "standing must be one of"),
        (lambda d: d["effects"][0].update(source=""), "source must say"),
        (lambda d: d["effects"][0].update(note="x"), "unknown key 'note'"),
        (lambda d: d["effects"][0].pop("params"), "params must be an object"),
        (lambda d: d["effects"][0]["params"].update(sparkle=[[0, 0]]), "no parameter named 'sparkle'"),
        (set_curve(0.5), "a curve is a list"),
        (set_curve([]), "a curve is a list"),
        (set_curve([[0, 0], [1]]), "not an [intensity, value] pair"),
        (set_curve([[0, 0], [1, "1"]]), "not an [intensity, value] pair"),
        (set_curve([[0, 0], [1, True]]), "not an [intensity, value] pair"),
        (set_curve([[0, 0], [1.5, 1]]), "intensities run from 0 to 1"),
        (set_curve([[0, 0], [0.5, 1], [0.5, 2]]), "must rise"),
        (set_curve([[0, 0], [1, 2.5]]), "outside 0.0 to 2.0"),
        (set_curve([[0, 0.1], [1, 1]]), "starts at its default"),
    ],
)
def test_a_profile_that_does_not_hold_its_shape_is_refused_with_the_reason(change, says):
    with pytest.raises(ProfileError) as error:
        parse_profile(broken(change), "example")
    assert says in str(error.value)


def test_every_problem_is_listed_at_once():
    def change(d):
        d.update(format=3)
        d["effects"][0].update(standing="sure")
        d["effects"][0]["params"].update(vividness=[[0, 1]])

    with pytest.raises(ProfileError) as error:
        parse_profile(broken(change), "example")
    assert all(part in str(error.value) for part in ["reads format 1", "standing must be", "starts at its default"])


def test_a_file_that_is_not_json_is_refused_by_name(tmp_path):
    path = tmp_path / "bad.json"
    path.write_text("{", encoding="utf8")
    with pytest.raises(ProfileError, match="bad.json: not JSON"):
        load_profile(path)


def test_every_profile_in_the_repository_loads():
    paths = substance_profiles() + sorted((ROOT / "tests/profiles").glob("*.json"))
    assert paths
    for path in paths:
        profile = load_profile(path)
        # A substance profile is never of the class kept for the tests' own profiles, and the reverse.
        assert (profile.drug_class == "test") == (path.parent != ROOT / "web/profiles"), path


def test_the_list_the_page_reads_names_every_substance_profile_and_nothing_else():
    # A static site cannot list a folder, so web/profiles/index.json is the list. It holds the names in order.
    listed = json.loads((ROOT / "web/profiles/index.json").read_text(encoding="utf8"))
    assert listed == sorted(path.stem for path in substance_profiles())
