"""`tools/count_ratings.py` (WB-43): the counts of the rating files handed in. Every file here is made in a test, from
the short test set `web/tests/rate-set-24.json` or a made-up set; no real rating exists."""

import hashlib
import importlib.util
import json
import subprocess
import sys

import pytest

from conftest import ROOT


def _load():
    spec = importlib.util.spec_from_file_location("count_ratings", ROOT / "tools" / "count_ratings.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


tool = _load()
TEST_SET = ROOT / "web/tests/rate-set-24.json"
MADE_UP = {
    "format": 1,
    "name": "made-up-set",
    "comparisons": [{"id": "c1", "a": "s9", "b": "s2"}, {"id": "c2", "a": "s3", "b": "s10"}],
}


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


@pytest.fixture
def world(tmp_path):
    """A folder of set files (the test set and the made-up one) and an empty folder for ratings."""
    sets = tmp_path / "sets"
    sets.mkdir()
    (sets / "test.json").write_bytes(TEST_SET.read_bytes())
    made = json.dumps(MADE_UP).encode()
    (sets / "made.json").write_bytes(made)
    ratings = tmp_path / "ratings"
    ratings.mkdir()
    return {"sets": sets, "ratings": ratings, "test_sha": sha(TEST_SET.read_bytes()), "made_sha": sha(made), "n": 0}


def showing(comp, scene, left, right, pick):
    """One trial. `pick` is "left", "right" or "none"."""
    chosen = {"left": left, "right": right, "none": None}[pick]
    return {"comparison": comp, "scene": scene, "left": left, "right": right, "answer": pick, "chosen": chosen,
            "close": None, "ms": 1, "plays": 1, "rate": 1.0, "damped": False, "counted": True}


def scene(comp, name, a, b, first, second):
    """A scene's two showings, the second with the sides swapped. `first` and `second` say "a", "b" or "none"."""
    def pick(word, left):
        return "none" if word == "none" else ("left" if (word == "a") == (left == a) else "right")
    return [showing(comp, name, a, b, pick(first, a)), showing(comp, name, b, a, pick(second, b))]


def comparison_trials(comp, a, b, rise, across):
    return scene(comp, "rise", a, b, *rise) + scene(comp, "across", a, b, *across)


def entry(world, which="test", basis="memory", trials=None, **extra):
    name, digest = ("ketamine-1-short", world["test_sha"]) if which == "test" else ("made-up-set", world["made_sha"])
    out = {"set": name, "set_sha256": digest, "basis": basis}
    if basis in tool.RATED:
        out.update({"order_seed": 1, "parity": 0, "refused": [], "differs": [], "trials": trials or []})
    out.update(extra)
    return out


def write(world, fmt=2, entries=None, sitting=None, **top):
    world["n"] += 1
    sitting = sitting or f"sit-{world['n']}"
    data = {"kind": "sensorium-rating", "format": fmt, "sitting": sitting, "label": None, "shown_size": [480, 270]}
    if fmt == 1:
        data.update(entries[0])
    else:
        data["sets"] = entries
    data.update(top)
    (world["ratings"] / f"r{world['n']:02d}.json").write_text(json.dumps(data), encoding="utf8")
    return sitting


def vote_of(world, rise, across, which="test"):
    """The one comparison c1's counts after one sitting whose c1 trials are given."""
    a, b = ("s1", "s2") if which == "test" else ("s9", "s2")
    write(world, entries=[entry(world, which, trials=comparison_trials("c1", a, b, rise, across))])
    aside, _, tallies = tool.count(world["ratings"], world["sets"])
    assert aside == []
    (t,) = tallies.values()
    c = t.counts.get("c1", {})
    return {k: c.get(k, 0) for k in ("a", "b", "none")}


# ---- rule 2, case by case ----

def test_the_same_side_in_all_four_trials_is_that_side(world):
    assert vote_of(world, ("a", "a"), ("a", "a")) == {"a": 1, "b": 0, "none": 0}


def test_a_scene_that_disagrees_with_itself_gives_no_vote(world):
    assert vote_of(world, ("a", "b"), ("a", "a")) == {"a": 0, "b": 0, "none": 0}


def test_scenes_that_differ_give_no_vote(world):
    assert vote_of(world, ("a", "a"), ("b", "b")) == {"a": 0, "b": 0, "none": 0}


def test_no_difference_throughout_is_no_difference(world):
    assert vote_of(world, ("none", "none"), ("none", "none")) == {"a": 0, "b": 0, "none": 1}


def test_a_side_and_no_difference_give_no_vote(world):
    assert vote_of(world, ("a", "a"), ("none", "none")) == {"a": 0, "b": 0, "none": 0}


def test_a_scene_left_out_leaves_the_other_to_vote(world):
    trials = scene("c1", "rise", "s1", "s2", "b", "b")
    write(world, entries=[entry(world, trials=trials)])
    _, _, tallies = tool.count(world["ratings"], world["sets"])
    (t,) = tallies.values()
    assert dict(t.counts["c1"]) == {"b": 1}


def test_a_scene_with_one_showing_is_passed_over(world):
    trials = scene("c1", "rise", "s1", "s2", "b", "b") + scene("c1", "across", "s1", "s2", "a", "a")[:1]
    write(world, entries=[entry(world, trials=trials)])
    _, _, tallies = tool.count(world["ratings"], world["sets"])
    (t,) = tallies.values()
    assert dict(t.counts["c1"]) == {"b": 1}


def test_no_scene_left_gives_no_vote(world):
    write(world, entries=[entry(world, trials=scene("c1", "rise", "s1", "s2", "a", "a")[:1])])
    _, _, tallies = tool.count(world["ratings"], world["sets"])
    (t,) = tallies.values()
    assert t.sittings == 1 and not t.counts.get("c1")


# ---- which side is a ----

def test_a_is_the_sets_a_where_b_has_the_lower_id(world):
    write(world, entries=[entry(world, "made", trials=comparison_trials("c1", "s9", "s2", ("a", "a"), ("a", "a")))])
    _, _, tallies = tool.count(world["ratings"], world["sets"])
    (t,) = tallies.values()
    assert t.pairs["c1"] == ("s9", "s2") and t.counts["c1"]["a"] == 1


def test_without_the_sets_file_the_lower_number_comes_first_and_the_line_says_so(world):
    trials = comparison_trials("c1", "s10", "s2", ("a", "a"), ("a", "a"))
    write(world, entries=[entry(world, "made", trials=trials)])
    empty = world["sets"].parent / "nosets"
    empty.mkdir()
    aside, total, tallies = tool.count(world["ratings"], empty)
    (t,) = tallies.values()
    assert t.pairs["c1"] == ("s2", "s10")  # s2 before s10, not by text
    text = "\n".join(tool.render(aside, total, tallies))
    assert "set's own file is not on hand" in text


def test_a_set_file_of_another_sha256_is_not_used(world):
    trials = comparison_trials("c1", "s9", "s2", ("a", "a"), ("a", "a"))
    write(world, entries=[entry(world, "made", trials=trials, set_sha256="0" * 64)])
    aside, total, tallies = tool.count(world["ratings"], world["sets"])
    (t,) = tallies.values()
    assert not t.on_hand and t.pairs["c1"] == ("s2", "s9")
    assert "set's own file is not on hand" in "\n".join(tool.render(aside, total, tallies))


def test_trials_the_set_does_not_have_set_the_file_aside(world):
    write(world, entries=[entry(world, trials=comparison_trials("c9", "s1", "s2", ("a", "a"), ("a", "a")))])
    write(world, entries=[entry(world, trials=comparison_trials("c1", "s1", "s5", ("a", "a"), ("a", "a")))])
    aside, _, tallies = tool.count(world["ratings"], world["sets"])
    assert len(aside) == 2 and tallies == {}


def test_two_sha256_of_one_name_are_counted_apart_and_say_so(world):
    write(world, entries=[entry(world, trials=[])])
    write(world, entries=[entry(world, trials=[], set_sha256="1" * 64)])
    aside, total, tallies = tool.count(world["ratings"], world["sets"])
    assert len(tallies) == 2
    assert "counted apart" in "\n".join(tool.render(aside, total, tallies))


# ---- the formats and the files ----

def test_a_format_2_file_with_one_rated_one_skipped_one_not_reached(world):
    entries = [
        entry(world, trials=comparison_trials("c1", "s1", "s2", ("a", "a"), ("a", "a")), comment="x"),
        entry(world, "made", basis="skipped"),
        {"set": "third-set", "set_sha256": "2" * 64, "basis": "not-reached"},
    ]
    write(world, entries=entries)
    aside, _, tallies = tool.count(world["ratings"], world["sets"])
    assert aside == []
    by_name = {k[0]: t for k, t in tallies.items()}
    assert by_name["ketamine-1-short"].sittings == 1
    assert by_name["made-up-set"].sittings == 0 and by_name["made-up-set"].unrated["skipped"] == 1
    assert by_name["third-set"].sittings == 0 and by_name["third-set"].unrated["not-reached"] == 1


def test_a_rated_entry_with_clips_that_differ_from_the_record_is_counted_as_one_without(world):
    # WB-44: `differs` lists the clips only the page draws whose count was far from the set's record; the count ignores it.
    trials = comparison_trials("c1", "s1", "s2", ("a", "a"), ("a", "a"))
    differs = [{"scene": "rise", "side": "s1", "counted": 6.5, "record": 3.0}]
    write(world, entries=[entry(world, trials=trials, differs=differs, comment="the same")])
    aside, _, tallies = tool.count(world["ratings"], world["sets"])
    assert aside == []
    (t,) = tallies.values()
    assert t.sittings == 1
    assert {k: t.counts["c1"].get(k, 0) for k in ("a", "b", "none")} == {"a": 1, "b": 0, "none": 0}
    assert "the same" in "\n".join(tool.render(aside, 1, tallies, with_comments=True))


def test_a_format_1_file_is_one_rated_substance_with_no_comment(world):
    write(world, fmt=1, entries=[entry(world, trials=comparison_trials("c1", "s1", "s2", ("b", "b"), ("b", "b")),
                                       label="whatever")])
    _, _, tallies = tool.count(world["ratings"], world["sets"])
    (t,) = tallies.values()
    assert t.sittings == 1 and t.counts["c1"]["b"] == 1 and t.comments == []


def test_a_file_handed_in_twice_is_counted_once(world):
    sitting = write(world, entries=[entry(world, trials=[])])
    write(world, entries=[entry(world, trials=[])], sitting=sitting)
    aside, _, tallies = tool.count(world["ratings"], world["sets"])
    (t,) = tallies.values()
    assert t.sittings == 1 and aside == ["file 2 of 2 set aside: handed in twice, a sitting already read"]


def test_a_file_with_no_sitting_is_set_aside(world):
    write(world, entries=[entry(world, trials=[])], sitting="x")
    path = next(world["ratings"].glob("*.json"))
    data = json.loads(path.read_text())
    del data["sitting"]
    path.write_text(json.dumps(data))
    aside, _, tallies = tool.count(world["ratings"], world["sets"])
    assert aside == ["file 1 of 1 set aside: no sitting string"] and tallies == {}


# ---- the split by basis ----

def _sittings(world, n, basis):
    for _ in range(n):
        write(world, entries=[entry(world, basis=basis, trials=comparison_trials("c1", "s1", "s2", ("a", "a"), ("a", "a")))])


def test_the_split_by_basis_shows_at_5_in_a_cell_and_not_at_4(world):
    _sittings(world, 4, "memory")
    aside, total, tallies = tool.count(world["ratings"], world["sets"])
    assert "memory" not in "\n".join(tool.render(aside, total, tallies))
    _sittings(world, 1, "memory")
    aside, total, tallies = tool.count(world["ratings"], world["sets"])
    assert "sittings: 5 (memory 5)" in "\n".join(tool.render(aside, total, tallies))
    doc = tool.as_json(aside, total, tallies)
    assert doc["sets"][0]["sittings_by_basis"] == {"memory": 5}


# ---- the bar ----

@pytest.mark.parametrize("a,b,shown", [(6, 0, True), (5, 1, False), (8, 1, True), (5, 0, False), (0, 6, True)])
def test_the_bar(world, a, b, shown):
    for side, n in (("a", a), ("b", b)):
        for _ in range(n):
            write(world, entries=[entry(world, trials=comparison_trials("c1", "s1", "s2", (side, side), (side, side)))])
    aside, total, tallies = tool.count(world["ratings"], world["sets"])
    text = "\n".join(tool.render(aside, total, tallies))
    assert ("preferred: " in text) is shown
    if shown:
        assert f"preferred: {'s1' if a > b else 's2'}, {max(a, b)} of {a + b}, p = " in text


def test_the_sign_test_is_exact():
    assert tool.sign_test_p(6, 6) == pytest.approx(2 / 64)
    assert tool.sign_test_p(5, 6) == pytest.approx(14 / 64)
    assert tool.sign_test_p(8, 9) == pytest.approx(20 / 512)
    assert tool.sign_test_p(3, 6) == 1.0


# ---- what it never prints ----

def test_no_label_comment_sitting_or_file_name_is_printed_or_written(world, tmp_path, capsys):
    words = {"label": "quokkawarble", "comment": "zephyrmuffin", "sitting": "plinkgrommet"}
    entries = [entry(world, trials=comparison_trials("c1", "s1", "s2", ("a", "a"), ("a", "a")), comment=words["comment"])]
    write(world, entries=entries, sitting=words["sitting"], label=words["label"])
    (world["ratings"] / "namedsilvertrout.json").write_bytes(next(world["ratings"].glob("r*.json")).read_bytes())
    out_json = tmp_path / "counts.json"
    code = tool.main([str(world["ratings"]), "--sets", str(world["sets"]), "--json", str(out_json)])
    printed = capsys.readouterr().out
    assert code == 0
    for text in (printed, out_json.read_text()):
        for word in (*words.values(), "namedsilvertrout", "r01"):
            assert word not in text
    assert "chose a (s1) 1" in printed

    tool.main([str(world["ratings"]), "--sets", str(world["sets"]), "--comments"])
    with_comments = capsys.readouterr().out
    assert words["comment"] in with_comments
    assert words["label"] not in with_comments and words["sitting"] not in with_comments


def test_comments_are_in_the_order_of_their_text_not_of_the_files(world, capsys):
    for text in ("bravo", "alpha", "charlie"):
        write(world, entries=[entry(world, trials=[], comment=text)])
    tool.main([str(world["ratings"]), "--sets", str(world["sets"]), "--comments"])
    out = capsys.readouterr().out
    assert out.index("alpha") < out.index("bravo") < out.index("charlie")


def test_the_line_about_sittings_and_people_is_printed(world, capsys):
    tool.main([str(world["ratings"]), "--sets", str(world["sets"])])
    assert tool.SITTINGS_NOT_PEOPLE in capsys.readouterr().out


# ---- files set aside ----

def test_each_kind_of_file_is_set_aside_with_its_line(world):
    r = world["ratings"]
    (r / "a-not-json.json").write_text("{ nope")
    (r / "b-other-kind.json").write_text(json.dumps({"kind": "something", "format": 1}))
    (r / "c-format.json").write_text(json.dumps({"kind": "sensorium-rating", "format": 9, "sitting": "s"}))
    (r / "d-nosit.json").write_text(json.dumps({"kind": "sensorium-rating", "format": 2, "sets": []}))
    (r / "e-list.json").write_text("[1, 2]")
    (r / "f-answer.json").write_text(json.dumps({"kind": "sensorium-rating", "format": 2, "sitting": "q1", "sets": [
        entry(world, trials=[showing("c1", "rise", "s1", "s2", "left") | {"chosen": "s2"}])]}))
    bad = comparison_trials("c1", "s1", "s2", ("a", "a"), ("a", "a"))[:2] + [showing("c1", "rise", "s1", "s2", "left")]
    (r / "g-three.json").write_text(json.dumps({"kind": "sensorium-rating", "format": 2, "sitting": "q2", "sets": [
        entry(world, trials=bad)]}))
    same_left = [showing("c1", "rise", "s1", "s2", "left"), showing("c1", "rise", "s1", "s2", "left")]
    (r / "h-sameleft.json").write_text(json.dumps({"kind": "sensorium-rating", "format": 2, "sitting": "q3", "sets": [
        entry(world, trials=same_left)]}))
    (r / "i-word.json").write_text(json.dumps({"kind": "sensorium-rating", "format": 2, "sitting": "q4", "sets": [
        entry(world, trials=[showing("c1", "rise", "s1", "s2", "left") | {"answer": "up"}])]}))
    (r / "readme.txt").write_text("ignored")
    (r / "folder.json").mkdir()
    aside, _, tallies = tool.count(r, world["sets"])
    # a folder named like a file is passed over; the nine files are counted by their order
    assert [line.split(" set aside: ")[1] for line in aside] == [
        "not JSON",
        "not a sensorium rating file",
        "a format this tool does not know",
        "no sitting string",
        "not a sensorium rating file",
        "a trial's answer and its chosen side do not agree, or the answer is not one of three",
        "a scene is shown other than twice with the sides swapped",
        "a scene is shown other than twice with the sides swapped",
        "a trial's answer and its chosen side do not agree, or the answer is not one of three",
    ]
    assert aside[0].startswith("file 1 of 9") and aside[-1].startswith("file 9 of 9")
    assert tallies == {}


# ---- run as a command ----

def test_it_runs_as_a_command(world, tmp_path):
    write(world, entries=[entry(world, trials=comparison_trials("c1", "s1", "s2", ("a", "a"), ("a", "a")))])
    out_json = tmp_path / "c.json"
    done = subprocess.run([sys.executable, str(ROOT / "tools" / "count_ratings.py"), str(world["ratings"]),
                           "--sets", str(world["sets"]), "--json", str(out_json)], capture_output=True, text=True)
    assert done.returncode == 0, done.stderr
    assert "sittings: 1" in done.stdout and "c1: chose a (s1) 1" in done.stdout
    assert json.loads(out_json.read_text())["sets"][0]["sittings"] == 1
    missing = subprocess.run([sys.executable, str(ROOT / "tools" / "count_ratings.py"), str(tmp_path / "nope")],
                             capture_output=True, text=True)
    assert missing.returncode == 2
