"""web/tests/make_set.py for a side only the page draws (WB-44): the seeds one for each effect of the whole profile with
`null` at each place taken out, and `--page`, which adds the page's figures to a set's file and changes nothing else."""

import importlib.util
import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("_test_make_set", ROOT / "web/tests/make_set.py")
make_set = importlib.util.module_from_spec(spec)
spec.loader.exec_module(make_set)

PROTOTYPE_PROFILE = {
    "format": 1,
    "name": "drawn-by-page",
    "class": "test",
    "about": "A made-up profile that names a prototype.",
    "effects": [
        {"effect": "visual-noise", "standing": "guessed", "source": "test", "params": {"amount": [[0, 0], [1, 0.1]]}},
        {"effect": "projections", "standing": "guessed", "source": "test", "params": {}},
        {"effect": "visual-haze", "standing": "guessed", "source": "test", "params": {"density": [[0, 0], [1, 0.1]]}},
    ],
}
# The effects whose page module says `follows` or `dims` (FX-55).
STICKING = {"symmetrical-texture-repetition", "drifting", "environmental-patterning"}
PYTHON_PROFILE = {**PROTOTYPE_PROFILE, "name": "drawn-by-python", "effects": [PROTOTYPE_PROFILE["effects"][0], PROTOTYPE_PROFILE["effects"][2]]}


def small_set(folder):
    """A small set file in `folder`: s1 only the page draws, s2 the Python draws, s3 the unaltered clip; Python figures for s2 and s3."""
    copies = folder / "small"
    copies.mkdir()
    (copies / "drawn-by-page.json").write_text(json.dumps(PROTOTYPE_PROFILE))
    (copies / "drawn-by-python.json").write_text(json.dumps(PYTHON_PROFILE))
    figure = {"output": 1.0, "input": 0.5}
    made = {
        "format": 1,
        "name": "small",
        "scenes": ["rise", "across"],
        "sides": {
            "s1": {"profile": "drawn-by-page", "without": []},
            "s2": {"profile": "drawn-by-python", "without": []},
            "s3": {"profile": None, "without": []},
        },
        "seeds": {"s1": [None, None, None], "s2": [None, None], "s3": []},
        "python": {scene: {"s2": figure, "s3": figure} for scene in ("rise", "across")},
    }
    file = folder / "small.json"
    file.write_text(json.dumps(made, indent=2) + "\n")
    return file, made


def figures(sides=("s1",), scenes=("rise", "across"), value=4):
    return {scene: {side: {"output": value, "input": 0.5} for side in sides} for scene in scenes}


def add(tmp_path, given):
    file, before = small_set(tmp_path)
    given_file = tmp_path / "figures.json"
    given_file.write_text(json.dumps(given))
    return file, before, lambda: make_set.add_page(file, given_file)


def test_page_adds_the_figures_and_changes_nothing_else(tmp_path):
    file, before, run = add(tmp_path, figures())
    run()
    after = json.loads(file.read_text())
    assert after.pop("page") == {"rise": {"s1": {"output": 4.0, "input": 0.5}}, "across": {"s1": {"output": 4.0, "input": 0.5}}}
    assert after == before
    assert "page" not in before
    assert '"output": 4.0' in file.read_text(), "a figure is written with a decimal point, as the python figures are"


def test_page_refuses_figures_that_miss_a_page_only_side_or_a_scene(tmp_path):
    file, before, run = add(tmp_path, figures(scenes=("rise",)))
    with pytest.raises(SystemExit, match="exactly the sides"):
        run()
    assert json.loads(file.read_text()) == before


def test_page_refuses_figures_that_name_a_side_the_python_draws(tmp_path):
    file, before, run = add(tmp_path, figures(sides=("s1", "s2")))
    with pytest.raises(SystemExit, match="exactly the sides"):
        run()
    assert json.loads(file.read_text()) == before


def test_page_refuses_a_figure_that_is_not_an_output_and_an_input_of_numbers(tmp_path):
    file, before, run = add(tmp_path, {scene: {"s1": {"output": "4", "input": 0.5}} for scene in ("rise", "across")})
    with pytest.raises(SystemExit, match="both numbers"):
        run()
    assert json.loads(file.read_text()) == before


def test_page_refuses_a_set_that_holds_a_python_figure_for_a_page_only_side(tmp_path):
    file, before = small_set(tmp_path)
    before["python"]["rise"]["s1"] = {"output": 1.0, "input": 0.5}
    file.write_text(json.dumps(before))
    given = tmp_path / "figures.json"
    given.write_text(json.dumps(figures()))
    with pytest.raises(SystemExit, match="Python figure"):
        make_set.add_page(file, given)


def test_a_set_with_no_page_only_side_takes_no_page_figures(tmp_path):
    file, before = small_set(tmp_path)
    before["sides"]["s1"] = {"profile": "drawn-by-python", "without": []}
    file.write_text(json.dumps(before))
    given = tmp_path / "figures.json"
    given.write_text(json.dumps(figures()))
    with pytest.raises(SystemExit, match="no side only the page draws"):
        make_set.add_page(file, given)


def test_the_seeds_of_a_page_only_side_have_one_entry_for_each_effect_of_the_whole_profile(tmp_path):
    # The DMT draft's page-only effects: the page's prototypes; since FX-55 also the effects that stick to the scene or dim in the page.
    whole = json.loads(make_set.profile_path("dmt-draft").read_text())
    prototypes = json.loads((ROOT / "web" / "prototypes.json").read_text())
    page_only = [use["effect"] for use in whole["effects"] if use["effect"] in (*prototypes, *STICKING)]
    assert {"transformations", "tunnel", "geometry", "surface-relief"} <= set(page_only)
    noise_seed = make_set._load("noise_seed")
    side = {"profile": "dmt-draft", "without": []}
    file = make_set.write_profile(tmp_path, "s1", side)
    whole = json.loads(make_set.profile_path("dmt-draft").read_text())
    names = [use["effect"] for use in whole["effects"]]
    reduced = json.loads(file.read_text())
    assert [use["effect"] for use in reduced["effects"]] == [n for n in names if n not in page_only]
    seeds = make_set.seeds_of(noise_seed, file, side, whole)
    assert len(seeds) == len(names)
    for place in (names.index(name) for name in page_only):
        assert seeds[place] is None
    assert seeds[names.index("visual-noise")] is not None
    assert set(make_set.page_only_names(whole)) == set(page_only)


def test_taking_out_an_effect_takes_out_each_choice_entry_that_sets_it():
    # PF-02: a choice's option may set a parameter of an effect a side takes out, as the DMT draft's way in sets `tunnel`
    # and `geometry`, which only the page draws. Without the entries taken out too the reduced profile names an effect it
    # no longer has and does not load (CI on ce63009). Its first version is the profile less the effects, as before.
    from sensorium.profile import parse_profile

    whole = {**PROTOTYPE_PROFILE, "choices": [{"name": "way in", "options": [
        {"name": "as written", "share": 0.5},
        {"name": "page only", "share": 0.25, "set": [{"effect": "projections", "param": "amount", "value": [[0, 0]]}]},
        {"name": "both", "share": 0.25, "set": [
            {"effect": "projections", "param": "amount", "value": [[0, 1]]},
            {"effect": "visual-noise", "param": "amount", "value": [[0, 0], [1, 0.2]]},
        ]},
    ]}]}
    reduced = make_set.take_out(whole, ["projections"])
    assert [use["effect"] for use in reduced["effects"]] == ["visual-noise", "visual-haze"]
    options = reduced["choices"][0]["options"]
    assert options[0] == whole["choices"][0]["options"][0]
    assert options[1] == {"name": "page only", "share": 0.25}
    assert options[2]["set"] == [{"effect": "visual-noise", "param": "amount", "value": [[0, 0], [1, 0.2]]}]
    assert whole["choices"][0]["options"][1]["set"], "the whole profile is left as it was"
    profile = parse_profile(reduced, "drawn-by-page")
    plain = parse_profile({**PROTOTYPE_PROFILE, "effects": reduced["effects"]}, "drawn-by-page")
    assert [use.effect.name for use in profile.effects] == [use.effect.name for use in plain.effects]
    # A side taken out of the DMT draft itself loads: its way in sets two of the effects only the page draws.
    draft = json.loads(make_set.profile_path("dmt-draft").read_text())
    parse_profile(make_set.take_out(draft, make_set.page_only_names(draft)), "dmt-draft")


def test_the_seeds_of_a_side_with_without_have_null_at_the_places_taken_out(tmp_path):
    noise_seed = make_set._load("noise_seed")
    whole = PYTHON_PROFILE
    (tmp_path / "drawn-by-python.json").write_text(json.dumps(whole))
    side = {"profile": "drawn-by-python", "without": ["visual-noise"]}
    reduced = tmp_path / "reduced" / "drawn-by-python.json"
    reduced.parent.mkdir()
    reduced.write_text(json.dumps({**whole, "effects": [whole["effects"][1]]}))
    seeds = make_set.seeds_of(noise_seed, reduced, side, whole)
    assert len(seeds) == 2 and seeds[0] is None and seeds[1] is not None


def test_a_side_is_page_only_for_an_effect_that_sticks_or_dims_in_the_page():
    # FX-55: read from the modules' text, the effects that say `follows: true` or `dims: true` are the three, beside the
    # prototypes; a profile naming one of them is page only, and taking it out with `without` makes it the Python's again.
    assert make_set.page_drawn() - set(make_set.prototypes()) == STICKING
    profile = {**PYTHON_PROFILE, "effects": [*PYTHON_PROFILE["effects"], {"effect": "drifting", "standing": "guessed", "source": "test", "params": {}}]}
    assert make_set.page_only_names(profile) == ["drifting"]
    assert make_set.page_only_names(profile, ["drifting"]) == []
    assert make_set.page_only_names(PYTHON_PROFILE) == []


# ---- the sets of the drafts together (WB-74) ----


@pytest.fixture(scope="module")
def drafts(tmp_path_factory):
    folder = tmp_path_factory.mktemp("drafts")
    make_set.make_drafts(folder)
    return folder, {name: json.loads((folder / f"{name}.json").read_text()) for name in make_set.DRAFT_SETS}


def test_a_set_of_the_drafts_shows_every_draft_the_page_lists_its_own_first(drafts):
    listed = json.loads((ROOT / "web/profiles/index.json").read_text())
    folder, sets = drafts
    for name, made in sets.items():
        assert (made["size"], made["frames"], made["fps"]) == ([640, 360], 168, 24), name
        shown = [side["profile"] for side in made["sides"].values()]
        assert sorted(shown) == sorted(listed), name
        assert shown[0] == make_set.DRAFT_SETS[name][1]
        for draft, digest in made["profiles"].items():
            assert make_set.sha256(folder / made["copies"] / f"{draft}.json") == digest == make_set.sha256(ROOT / f"web/profiles/{draft}.json")
    assert len({made["sides"]["s1"]["profile"] for made in sets.values()}) == 5


def test_each_side_is_at_the_level_the_pages_slider_opens_at_with_the_eyes_open(drafts):
    for made in drafts[1].values():
        for side in made["sides"].values():
            profile = json.loads((ROOT / f"web/profiles/{side['profile']}.json").read_text())
            assert side["intensity"] == profile.get("opens", make_set.OPENS)
            assert side["without"] == ["blinks"]
            assert "blinks" in [use["effect"] for use in profile["effects"]], "nothing is taken out that is not there"


KEPT = {
    "deliriants-1": "1fae2c3f4b4ada7959129b0a28a6bebd2c46225aea31d293309ea9559075517b", "dmt-1": "1cc995bbf29372b195c1ef2bd0dda896f941f3f374894ab9b09c748c82afde7a", "ketamine-2": "ac2da47bed72a911d55111b45a357a8c47f98f30568c8c3206b75fdc975ae39f", "lsd-1": "08c9f545851c9e868c0c0b5f7f490381258c5bc1c213b7bd023c89d79c4a3832", "psilocybin-1": "4c68113a9d157b89a03aed343a22838e736b8a4099b0bfd3cad7633d5344f54a",
}


def test_the_sets_of_pairs_stay_byte_for_byte():
    for name, digest in KEPT.items():
        file = ROOT / f"web/rate/sets/{name}.json"
        assert make_set.sha256(file) == digest, name
        for profile, held in json.loads(file.read_text())["profiles"].items():
            assert make_set.sha256(ROOT / f"web/rate/sets/{name}/{profile}.json") == held


def test_sets_of_drafts_are_not_written_over_without_being_asked_and_the_drafts_that_changed_are_named(drafts, tmp_path):
    folder = tmp_path / "sets"
    shutil.copytree(drafts[0], folder)
    assert "wrote" in make_set.run(["--drafts", "--out", str(folder)]), "the same bytes are no change"
    assert make_set.run(["--drafts", "--check", "--out", str(folder)]) == "the sets show the drafts as they are now\n"
    copy = folder / make_set.DRAFTS_FOLDER / "lsd-draft.json"
    copy.write_bytes(copy.read_bytes() + b" ")
    (folder / "dmt-2.json").write_text("{}")
    assert make_set.run(["--drafts", "--check", "--out", str(folder)]) == "changed since the sets were made: lsd-draft\n"
    before = {path: path.read_bytes() for path in folder.rglob("*") if path.is_file()}
    with pytest.raises(SystemExit, match="--again.*raise the names"):
        make_set.run(["--drafts", "--out", str(folder)])
    assert {path: path.read_bytes() for path in folder.rglob("*") if path.is_file()} == before, "nothing was written"
    make_set.run(["--drafts", "--again", "--out", str(folder)])
    assert copy.read_bytes() == (ROOT / "web/profiles/lsd-draft.json").read_bytes() and (folder / "dmt-2.json").read_bytes() == (drafts[0] / "dmt-2.json").read_bytes()


def test_a_checkout_does_not_change_the_line_ends_of_a_set():
    files = [str(path.relative_to(ROOT)) for path in (ROOT / "web/rate/sets").rglob("*.json")]
    said = subprocess.run(["git", "check-attr", "text", *files], cwd=ROOT, capture_output=True, text=True, check=True).stdout.splitlines()
    assert len(said) == len(files) > 10 and all(line.endswith("text: unset") for line in said)
