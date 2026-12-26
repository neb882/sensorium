"""`tools/count_ratings.py` (WB-43): the counts of the rating files handed in. Every file here is made in a test, from
the short test set `web/tests/rate-set-24.json` or a made-up set; no real rating exists."""

import hashlib
import importlib.util
import json
import os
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
    text = "\n".join(tool.render(aside, total, tallies))
    assert "sittings: 5 (memory 5) [not to be committed]" in text and "[memory 5], chose b (s2) 0, saw no difference 0, no vote 0 [not to be committed]" in text
    held = tool.as_json(aside, total, tallies)["sets"][0]
    assert held["sittings"] == 5 and held["sittings_by_basis"] is held["comparisons"][0]["chose_a_by_basis"] is None, "one basis alone says of each of the five what they remember"
    _sittings(world, 5, "read-or-watched")
    aside, total, tallies = tool.count(world["ratings"], world["sets"])
    assert "sittings: 10 (memory 5, read-or-watched 5)\n" in "\n".join(tool.render(aside, total, tallies))
    held = tool.as_json(aside, total, tallies)["sets"][0]
    assert held["sittings_by_basis"] == held["comparisons"][0]["chose_a_by_basis"] == {"memory": 5, "read-or-watched": 5}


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
    for n in range(4):  # so that --json holds figures
        write(world, entries=entries, sitting=f"{words['sitting']}{n}", label=f"{words['label']}{n}")
    (world["ratings"] / "namedsilvertrout.json").write_bytes(next(world["ratings"].glob("r*.json")).read_bytes())
    out_json = tmp_path / "counts.json"
    code = tool.main([str(world["ratings"]), "--sets", str(world["sets"]), "--json", str(out_json)])
    printed = capsys.readouterr().out
    assert code == 0
    for text in (printed, out_json.read_text()):
        for word in (*words.values(), "namedsilvertrout", "r01"):
            assert word not in text
    assert "chose a (s1) 5" in printed and json.loads(out_json.read_text())["sets"][0]["sittings"] == 5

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
    for _ in range(5):
        write(world, entries=[entry(world, trials=comparison_trials("c1", "s1", "s2", ("a", "a"), ("a", "a")))])
    out_json = tmp_path / "c.json"
    done = subprocess.run([sys.executable, str(ROOT / "tools" / "count_ratings.py"), str(world["ratings"]),
                           "--sets", str(world["sets"]), "--json", str(out_json)], capture_output=True, text=True)
    assert done.returncode == 0, done.stderr
    assert "sittings: 5" in done.stdout and "c1: chose a (s1) 5" in done.stdout
    assert json.loads(out_json.read_text())["sets"][0]["sittings"] == 5
    missing = subprocess.run([sys.executable, str(ROOT / "tools" / "count_ratings.py"), str(tmp_path / "nope")],
                             capture_output=True, text=True)
    assert missing.returncode == 2


# ---- a set of the drafts together (format 2, WB-74): picks, and what they say ----

DRAFTS = ("one", "two", "three", "four", "five")


def add_set(world, own, name=None):
    """A set of five drafts that asks about the substance `own`, whose draft has the same name."""
    order = [own, *(d for d in DRAFTS if d != own)]
    name = name or f"set-{own}"
    raw = json.dumps({"format": 2, "name": name, "substance": f"substance {own}", "levels": [0.5, 0.75, 1.0],
                      "sides": {f"s{k}": {"profile": d} for k, d in enumerate(order, 1)}}).encode()
    (world["sets"] / f"{name}.json").write_bytes(raw)
    world["pick"][name] = sha(raw)


@pytest.fixture
def picking(world):
    """`world` with five sets of five drafts, each asking about its own."""
    world["pick"] = {}
    for own in DRAFTS:
        add_set(world, own)
    return world


def picked(world, own, side, level=None, slow=(), basis="memory", name=None):
    """A rated entry: the clips shown in the order s5 to s1, `side` chosen (or "none"), then `level` chosen of the three. The
    first clip of each question that `slow` names was drawn at 0.4 of its frames."""
    def clips(question, shown):
        shown = [{"side": s, "version": k, "intensity": v, "plays": 1, "rate": 1.0, "damped": False, "counted": 0.5} for k, (s, v) in enumerate(shown)]
        if question in slow:
            shown[0]["rate"] = 0.4
        return shown

    name = name or f"set-{own}"
    answer = "none" if side == "none" else "ABCDE"[5 - int(side[1])]
    picks = [{"question": "which", "place": "room", "clips": clips("which", [(f"s{k}", 0.7) for k in (5, 4, 3, 2, 1)]), "answer": answer, "ms": 1}]
    if side != "none":
        levels = [1, 0.5, 0.75]
        picks.append({"question": "strength", "place": "room", "clips": clips("strength", [(side, v) for v in levels]),
                      "answer": "none" if level is None else "ABC"[levels.index(level)], "ms": 1})
    return {"set": name, "set_sha256": world["pick"][name], "basis": basis, "order_seed": 1, "parity": {"max": 1, "mean": 0.0}, "picks": picks, "comment": None}


def lines_of(world, capsys, *more):
    assert tool.main([str(world["ratings"]), "--sets", str(world["sets"]), *more]) == 0
    return capsys.readouterr().out


def test_picks_are_counted_by_the_side_the_letter_stands_for_and_the_strengths_of_the_own_draft_alone(picking, capsys):
    write(picking, fmt=3, entries=[picked(picking, "one", "s1", 0.5), picked(picking, "two", "s3", 1)], seen_page="yes")
    write(picking, fmt=3, entries=[picked(picking, "one", "none")], seen_page="yes")
    out = lines_of(picking, capsys)
    assert "picked its own draft 1 of 2; two 0, three 0, four 0, five 0, none of them 1" in out
    assert "its own draft is closest at: 0.5 1 [not to be committed]\n" in out
    assert "picked its own draft 0 of 1; one 0, three 1, four 0, five 0, none of them 0" in out, "s3 of the second set is `three`"
    assert out.count("closest at") == 1, "a strength of another draft says nothing of this one"


@pytest.mark.parametrize("asked, least, most", [([3, 3, 3], 6, 2), ([3, 3], 6, 1), ([1, 1, 1, 1, 1], 4, 0), ([2, 2, 2, 2, 2], 6, 2), ([9], None, 2), ([5, 2], None, 1)])
def test_the_bars(asked, least, most):
    assert (tool.told_from(asked), tool.not_told_to(asked)) == (least, most)


def test_one_striking_clip_picked_whatever_is_asked_never_reaches_the_bar():
    for substances in range(1, 6):
        for each in range(1, 30):
            assert tool.verdict(each, [each] * substances) != "told apart", (substances, each)


def test_the_verdict_is_for_raters_new_to_the_main_page_apart_from_the_others(picking, capsys):
    for _ in range(3):
        write(picking, fmt=3, seen_page="no", entries=[picked(picking, own, "s1", 1) for own in DRAFTS[:3]])
    write(picking, fmt=3, seen_page=None, entries=[picked(picking, own, "s2", 1) for own in DRAFTS[:3]])
    out = lines_of(picking, capsys)
    assert "raters new to the main page: the draft of the substance asked about was picked 9 of 9 times, none of them 0, from 3 files (told apart from 6, not told apart at 2 or fewer): told apart; by substance: substance one 3 of 3" in out
    assert "the others: the draft of the substance asked about was picked 0 of 3 times" in out


def test_two_sets_of_one_substance_are_one_substance_for_the_bars(picking, capsys):
    # Keyed by set this is 6 of 6 with half the questions each: "told apart", from one substance.
    add_set(picking, "one", name="set-one-again")
    for n in range(3):
        write(picking, fmt=3, seen_page="no", code={"files": 80, "sha256": "ab" * 32 if n else "cd" * 32},
              entries=[picked(picking, "one", "s1", 1), picked(picking, "one", "s1", 1, name="set-one-again")])
    out = lines_of(picking, capsys)
    assert "picked 6 of 6 times, none of them 0, from 3 files (no number says told apart, not told apart at 1 or fewer): inconclusive; by substance: substance one 6 of 6" in out
    assert ": told apart" not in out
    assert f"substance one: 2 sets among its sittings: set-one (sha256 {picking['pick']['set-one'][:12]}) in file 1, 2, 3; set-one-again" in out
    assert "substance one: 2 states of the page's code among its sittings: abababababab in file 2, 3; cdcdcdcdcdcd in file 1" in out


def test_a_question_with_a_slow_clip_enters_no_bar_and_is_counted_apart(picking, capsys):
    for _ in range(2):
        write(picking, fmt=3, seen_page="no", entries=[picked(picking, own, "s1", 1) for own in DRAFTS[:3]])
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, own, "s2", 1, slow=("which",)) for own in DRAFTS[:3]])
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, "four", "s1", 0.5, slow=("strength",))])
    out = lines_of(picking, capsys)
    assert "3 of 10 first questions, in 1 files, had a clip drawn at under half its frames" in out
    assert "picked 7 of 7 times" in out
    assert "picked its own draft 2 of 2; two 0" in out
    assert "drawn at under half its frames: the first question 1, the strengths 0" in out
    assert "drawn at under half its frames: the first question 0, the strengths 1" in out
    assert "0.5 1" not in out, "a slow second question gives no strength"


def test_memory_alone_has_a_line_of_its_own_that_is_not_to_be_committed_where_a_cell_is_small(picking, capsys, tmp_path):
    def sittings(n, basis):
        for _ in range(n):
            write(picking, fmt=3, seen_page="no", entries=[picked(picking, own, "s1" if basis == "memory" else "s2", 1, basis=basis) for own in DRAFTS])

    def line():
        file = tmp_path / "counts.json"
        out = lines_of(picking, capsys, "--json", str(file))
        found = [text for text in out.splitlines() if "from their own memory alone" in text]
        return out, found, json.loads(file.read_text()).get("together", [None])[0]

    sittings(4, "read-or-watched")
    assert line()[1] == [], "nobody answered from memory"
    sittings(5, "memory")
    out, (memory,), kept = line()
    assert "picked 25 of 45 times" in out, "the verdict is for every basis"
    assert "picked 25 of 25 times" in memory
    assert "not to be committed" in memory, "4 sittings from reading could be told by taking one line from the other"
    assert kept["memory"] is None and kept["all"]["own"] == 25
    sittings(1, "read-or-watched")
    _, (memory,), kept = line()
    assert "not to be committed" not in memory and kept["memory"]["own"] == 25


def test_a_basis_is_counted_by_files_and_not_by_substances(picking, capsys):
    # One person's five substances from memory are five rated sittings of one person: the line stays with the owner.
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, own, "s1", 1) for own in DRAFTS])
    assert "not to be committed" in lines_of(picking, capsys)


def _fits_no_set(e):
    e.pop("picks")
    e["trials"] = []


@pytest.mark.parametrize("change", [
    lambda e: e["picks"][0].update(answer="F"),
    lambda e: e["picks"][0]["clips"].pop(),
    lambda e: e["picks"][1]["clips"][0].update(side="s4"),
    lambda e: e["picks"][1]["clips"][0].update(intensity=0.6),
    lambda e: e["picks"].pop(0),
    lambda e: e.update(set_sha256="0" * 64),
    _fits_no_set,
])
def test_a_pick_that_does_not_fit_its_set_sets_the_file_aside(picking, change):
    made = picked(picking, "one", "s1", 1)
    write(picking, fmt=3, entries=[made])
    assert tool.count(picking["ratings"], picking["sets"])[0] == []
    change(made)
    write(picking, fmt=3, entries=[made])
    aside, _, _ = tool.count(picking["ratings"], picking["sets"])
    assert len(aside) == 1


@pytest.mark.parametrize("code", [None, "a word", {"files": 3}, {"sha256": 4}])
def test_a_file_that_does_not_say_which_code_drew_it_is_still_counted(picking, capsys, code):
    write(picking, fmt=3, entries=[picked(picking, "one", "s1", 1)], code=code)
    assert "picked its own draft 1 of 1" in lines_of(picking, capsys)


# ---- round 2: what the count could give away, or say on too little ----

def withheld(picking, capsys, tmp_path):
    file = tmp_path / "counts.json"
    out = lines_of(picking, capsys, "--json", str(file))
    return out, json.loads(file.read_text())


def five_and_five(picking, new="no", owns=DRAFTS[:2]):
    for basis in ("memory", "read-or-watched"):
        for _ in range(5):
            write(picking, fmt=3, seen_page=new, entries=[picked(picking, own, "s1", 1, basis=basis) for own in owns])


def test_one_person_alone_on_a_substance_beside_five_and_five_is_not_given_away(picking, capsys, tmp_path):
    five_and_five(picking)
    out, kept = withheld(picking, capsys, tmp_path)
    figures = [line for line in out.splitlines() if "picked" in line or "sittings: " in line or "from their own memory" in line]
    assert len(figures) == 6 and not any("not to be committed" in line for line in figures) and kept["together"][0]["memory"]["by_substance"] == {"substance one": [5, 5], "substance two": [5, 5]}
    assert out.count("sittings: 10 (memory 5, read-or-watched 5)") == 2
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, "three", "s1", 1)])
    out, kept = withheld(picking, capsys, tmp_path)
    memory = next(line for line in out.splitlines() if "from their own memory alone" in line)
    assert "not to be committed" in memory and "substance three" not in memory and "substance one 5 of 5" in memory
    assert "(memory" not in out, "no split of a set gives what the group withholds"
    assert [one["substance"] for one in kept["sets"]] == ["substance one", "substance two"] and "substance three" not in json.dumps(kept)
    assert kept["entries_left_out"] == 1 and kept["together"][0]["all"]["questions"] == 20
    assert all(one["sittings_by_basis"] == {"memory": 5, "read-or-watched": 5} for one in kept["sets"]), "the split of the files it holds"


@pytest.mark.parametrize("alone", [{"seen_page": "yes"}, {"seen_page": "no", "slow": ("which",)}, {"seen_page": "no", "name": "set-one-again"}])
def test_a_split_that_would_give_one_person_away_by_subtraction_is_withheld(picking, capsys, tmp_path, alone):
    # In the other group, among the slow questions, or in another set of the same substance: the set's split less the group's is one person.
    five_and_five(picking, owns=DRAFTS[:1])
    add_set(picking, "one", name="set-one-again")
    top = {"seen_page": alone.pop("seen_page")}
    write(picking, fmt=3, **top, entries=[picked(picking, "one", "s1", 1, **alone)])
    out, kept = withheld(picking, capsys, tmp_path)
    assert "(memory" not in out
    assert [(one["set"], one["sittings"], one["sittings_by_basis"]) for one in kept["sets"]] == [("set-one", 10, {"memory": 5, "read-or-watched": 5})]
    assert kept["entries_left_out"] == 1 and [group["all"]["questions"] for group in kept["together"]] == [10]
    assert next(line for line in out.splitlines() if "raters new to the main page" in line).endswith("[not to be committed]") is ("name" in alone)


def test_lines_that_name_files_by_place_say_that_they_are_not_to_be_committed(picking, capsys):
    (picking["ratings"] / "a-broken.json").write_text("{")
    for n in range(2):
        write(picking, fmt=3, label="  A Label ".upper() if n else "a label", code={"files": 9, "sha256": f"{n}" * 64}, entries=[picked(picking, "one", "s1", 1)])
    out = lines_of(picking, capsys)
    named = [line for line in out.splitlines() if "file 1" in line or "file 2" in line or "files 2, 3" in line]
    assert len(named) == 3 and all(line.endswith("[not to be committed]") for line in named), named
    assert "files 2, 3 have the same label" in out and "a label" not in out.casefold().replace("the same label", "")


def test_under_three_files_no_word_is_given(picking, capsys, tmp_path):
    word = lambda: withheld(picking, capsys, tmp_path)  # noqa: E731
    for files in range(1, 6):
        write(picking, fmt=3, seen_page="no", entries=[picked(picking, own, "s1", 1) for own in DRAFTS])
        out, kept = word()
        assert f"from {files} files" in out
        assert (": told apart" in out, ": too few files for a word" in out) == (files > 2, files < 3)
        if files < 5:
            assert kept == {"files": files, "entries_left_out": 5 * files}, "fewer than 5 files say nothing that may be committed"
    assert (kept["together"][0]["all"]["files"], kept["together"][0]["all"]["verdict"]) == (5, "told apart")


def test_nones_are_told_and_where_most_misses_are_nones_the_word_says_so(picking, capsys, tmp_path):
    for n in range(5):
        write(picking, fmt=3, seen_page="no", entries=[picked(picking, own, "none") for own in DRAFTS[:3]])
        write(picking, fmt=3, seen_page="yes", entries=[picked(picking, own, "none" if n == 0 else "s2") for own in DRAFTS[:3]])
    out, kept = withheld(picking, capsys, tmp_path)
    assert "picked 0 of 15 times, none of them 15, from 5 files" in out
    new, others = (group["all"] for group in kept["together"])
    assert (new["none"], new["verdict"]) == (15, "not told apart: most said that none is close")
    assert (others["none"], others["verdict"]) == (3, "not told apart"), "3 nones of 15 misses are not most"


def test_two_own_and_four_none_of_nine_says_that_most_said_none(picking, capsys):
    # 4 of the 7 misses: more than half of the misses, and less than half of the questions.
    for sides in (("s1", "s1", "none"), ("none", "none", "none"), ("s2", "s2", "s2")):
        write(picking, fmt=3, seen_page="no", entries=[picked(picking, own, side, 1) for own, side in zip(DRAFTS, sides, strict=False)])
    assert "picked 2 of 9 times, none of them 4, from 3 files (told apart from 6, not told apart at 2 or fewer): not told apart: most said that none is close" in lines_of(picking, capsys)


def test_the_picks_and_the_strengths_are_in_the_json(picking, capsys, tmp_path):
    left = {"set": "set-two", "set_sha256": picking["pick"]["set-two"], "basis": "withdrawn"}
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, "one", "s1", 0.5, slow=("which",)), picked(picking, "two", "s3", 1)])
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, "one", "s1", 0.75), left])
    for level in (0.5, 0.5, 0.75, None):
        write(picking, fmt=3, seen_page="no", entries=[picked(picking, "one", "s1", level), picked(picking, "two", "s2", 1)])
    out, kept = withheld(picking, capsys, tmp_path)
    one, two = kept["sets"]
    assert one["picked"] == {"one": 5, "two": 0, "three": 0, "four": 0, "five": 0, "none": 0} and one["own_draft"] == "one"
    assert (one["sittings"], one["closest_at"]) == (5, {"0.5": 2, "0.75": 2, "none": 1}), "the strength after a slow first question is not in it"
    assert "closest at: 0.5 3, 0.75 2, cannot tell 1 (1 of them after a first question that was counted apart) [not to be committed]" in out
    assert (two["picked"]["three"], two["picked"]["one"], two["sittings"]) == (1, 4, 5) and "withdrawn 1 [not to be committed]" in out
    assert kept["together"][0]["all"]["questions"] == 10, "a substance withdrawn from and a slow one are in no bar"
    said = json.dumps(kept)
    assert not any(word in said for word in ("slow", "withdrawn", "skipped", "not_reached", "reduced", "softened")), "each says something of one person"


@pytest.mark.parametrize("rate", ["missing", None, "1", True, 0, -1, 5, float("nan"), float("inf")])
@pytest.mark.parametrize("place", [0, 2])
def test_a_rate_that_is_no_share_of_the_frames_does_not_count_as_smooth(picking, capsys, rate, place):
    made = picked(picking, "one", "s1", 1)
    clip = made["picks"][0]["clips"][place]
    clip["rate"] = rate
    if rate == "missing":
        del clip["rate"]
    write(picking, fmt=3, entries=[made])
    assert "1 of 1 first questions, in 1 files, had a clip" in lines_of(picking, capsys)


def test_a_file_that_would_end_the_tool_or_write_into_its_lines_does_not(picking, capsys, tmp_path):
    (picking["ratings"] / "deep.json").write_text("[" * 200_000)
    (picking["ratings"] / "note.txt").write_text("a note")
    write(picking, entries=[{"set": "told apart\nset", "set_sha256": "Someone's name", "basis": "skipped"}])
    out, kept = withheld(picking, capsys, tmp_path)
    assert "set aside: not JSON" in out and "1 other files passed over" in out
    assert "told apart\nset" not in out and "Someone" not in out and "set (a name that is not printed)" in out
    assert kept == {"files": 2, "entries_left_out": 0}


@pytest.mark.parametrize("order", [("a", "b"), ("b", "a")])
def test_of_a_sitting_saved_between_two_substances_and_again_at_its_end_the_fuller_file_is_counted(picking, order):
    waits = {"set": "set-two", "set_sha256": picking["pick"]["set-two"], "basis": "not-reached"}
    for name, second in zip(order, (waits, picked(picking, "two", "s1", 1)), strict=True):
        made = {"kind": "sensorium-rating", "format": 3, "sitting": "one", "sets": [picked(picking, "one", "s1", 1), second]}
        (picking["ratings"] / f"{name}.json").write_text(json.dumps(made))
    aside, _, tallies = tool.count(picking["ratings"], picking["sets"])
    assert len(aside) == 1 and "handed in twice" in aside[0]
    assert sum(t.sittings for t in tallies.values()) == 2


def test_a_file_whose_set_is_not_on_hand_is_told_the_way_back(picking):
    write(picking, fmt=3, entries=[{**picked(picking, "one", "s1", 1), "set_sha256": "0" * 64}])
    assert "take that set's file from git" in tool.count(picking["ratings"], picking["sets"])[0][0]


# ---- round 3: a count is there for anyone to read, and the raters can be guessed ----

@pytest.mark.parametrize("case", ["one of five who alone rated a second substance", "five under one sha256 and one under another", "one slow rater", "one who knows the main page", "one whose device drew it wrongly"])
def test_the_json_never_holds_what_one_person_answered(picking, capsys, tmp_path, case):
    # The one picks `four`, which nobody else does.
    alone = picked(picking, "one", "s4", 1)
    top = {"seen_page": "no"}
    others = [[picked(picking, "one", "s1", 1)] for _ in range(5)]
    if case.startswith("one of five"):
        others[0].append(picked(picking, "two", "s4", 1))
        alone = None
    elif case.startswith("five under"):
        add_set(picking, "one", name="set-one-again")
        alone = picked(picking, "one", "s4", 1, name="set-one-again")
    elif case == "one slow rater":
        alone = picked(picking, "one", "s4", 1, slow=("which",))
    elif case.startswith("one who knows"):
        top = {"seen_page": "yes"}
    else:
        alone["parity"] = {"max": 40, "mean": 0.6}
    for entries in others:
        write(picking, fmt=3, seen_page="no", entries=entries)
    if alone:
        write(picking, fmt=3, **top, entries=[alone])
    out, kept = withheld(picking, capsys, tmp_path)
    assert kept["entries_left_out"] == 1 and len(kept["sets"]) == 1 and len(kept["together"]) == 1
    assert kept["sets"][0]["picked"] == {"one": 5, "two": 0, "three": 0, "four": 0, "five": 0, "none": 0}
    assert kept["together"][0]["all"]["by_substance"] == {"substance one": [5, 5]} and kept["together"][0]["all"]["own"] == 5
    marked = [line for line in out.splitlines() if ("four 1" in line or "three 1" in line)]
    assert all(line.endswith("[not to be committed]") for line in marked) and len(marked) == (0 if "slow" in case or "wrongly" in case else 1)


def test_five_who_all_answer_from_memory_are_not_said_to_remember(picking, capsys, tmp_path):
    for _ in range(5):
        write(picking, fmt=3, seen_page="no", entries=[picked(picking, "one", "s1", 1)])
    out, kept = withheld(picking, capsys, tmp_path)
    memory = next(line for line in out.splitlines() if "from their own memory alone" in line)
    assert "picked 5 of 5 times" in memory and "not to be committed" in memory
    assert kept["together"][0]["memory"] is kept["sets"][0]["sittings_by_basis"] is None and "memory" not in json.dumps(kept["sets"]).replace("sittings_by_basis", "")


def test_a_split_does_not_say_of_the_other_group_that_all_of_it_remembers(picking, capsys, tmp_path):
    five_and_five(picking, owns=DRAFTS[:1])
    for _ in range(5):
        write(picking, fmt=3, seen_page="yes", entries=[picked(picking, "one", "s1", 1)])
    _, kept = withheld(picking, capsys, tmp_path)
    assert kept["sets"][0]["sittings"] == 15 and kept["sets"][0]["sittings_by_basis"] is None, "memory 10 less the first group's 5 are all of the second"
    assert [group["memory"] is None for group in kept["together"]] == [False, True]


def test_memory_is_withheld_for_all_where_of_one_substance_everyone_remembers(picking, capsys, tmp_path):
    # Two substances, one split five and five and one answered by five from memory alone: the line for memory less the first substance is
    # those five, and with it each of them is said to remember.
    five_and_five(picking, owns=DRAFTS[:1])
    for _ in range(5):
        write(picking, fmt=3, seen_page="no", entries=[picked(picking, "two", "s1", 1)])
    _, kept = withheld(picking, capsys, tmp_path)
    assert kept["together"][0]["all"]["by_substance"] == {"substance one": [10, 10], "substance two": [5, 5]}
    assert kept["together"][0]["memory"] is None
    assert [one["sittings_by_basis"] for one in kept["sets"]] == [None, None], "nor the first one's split, while the group's line is withheld"


def test_pairs_of_fewer_than_five_files_are_not_in_the_json(world):
    _sittings(world, 4, "memory")
    aside, total, tallies = tool.count(world["ratings"], world["sets"])
    assert tool.as_json(aside, total, tallies) == {"files": 4, "entries_left_out": 4}


def test_the_split_of_a_pairs_outcomes_is_given_whole_or_not_at_all(world):
    # Ten chose a, five on each basis, and five who all remember chose b: with a's split alone the sittings' own split gives b's.
    _sittings(world, 5, "memory")
    _sittings(world, 5, "read-or-watched")
    for _ in range(5):
        write(world, entries=[entry(world, trials=comparison_trials("c1", "s1", "s2", ("b", "b"), ("b", "b")))])
    aside, total, tallies = tool.count(world["ratings"], world["sets"])
    held = tool.as_json(aside, total, tallies)["sets"][0]
    row = held["comparisons"][0]
    assert (row["chose_a"], row["chose_b"]) == (10, 5) and held["sittings_by_basis"] == {"memory": 10, "read-or-watched": 5}
    assert row["chose_a_by_basis"] is row["chose_b_by_basis"] is row["no_difference_by_basis"] is None


def test_may_be_split_counts_files_and_not_answers(picking):
    # One file with two sets of one substance beside three others is four files, whatever the five answers; and a second basis in five.
    add_set(picking, "one", name="set-one-again")
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, "one", "s1", 1), picked(picking, "one", "s1", 1, name="set-one-again")])
    for _ in range(3):
        write(picking, fmt=3, seen_page="no", entries=[picked(picking, "one", "s1", 1)])
    for _ in range(5):
        write(picking, fmt=3, seen_page="no", entries=[picked(picking, "one", "s1", 1, basis="read-or-watched")])
    asked = lambda: tool.asked_of(tool.count(picking["ratings"], picking["sets"])[2])  # noqa: E731
    assert [sum(q.basis == basis for q in asked()) for basis in ("memory", "read-or-watched")] == [5, 5] and not tool.may_be_split(asked())
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, "one", "s1", 1)])
    assert tool.may_be_split(asked())


def test_files_with_one_label_are_one_for_a_word_and_for_what_may_be_committed(picking, capsys, tmp_path):
    for n in range(4):
        write(picking, fmt=3, seen_page="no", label="Same " if n % 2 else "same", entries=[picked(picking, own, "s1", 1, basis="memory" if n < 2 else "read-or-watched") for own in DRAFTS])
    out, kept = withheld(picking, capsys, tmp_path)
    assert "from 4 files, 1 where those with one label are one" in out and ": too few files for a word" in out and ": told apart" not in out
    for n in range(3):
        write(picking, fmt=3, seen_page="no", label=f"other {n}", entries=[picked(picking, own, "s1", 1) for own in DRAFTS])
    out, kept = withheld(picking, capsys, tmp_path)
    assert ": told apart" in out and set(kept) == {"files", "entries_left_out"}, "seven files of four people"
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, own, "s1", 1) for own in DRAFTS])
    _, kept = withheld(picking, capsys, tmp_path)
    assert kept["together"][0]["all"]["files_by_label"] == 5


@pytest.mark.parametrize("parity, apart", [({"max": 2, "mean": 0.5}, False), ({"max": 90, "mean": 0.51}, True), ({"max": 1}, True), (None, True), ({"mean": "0"}, True), ({"mean": float("nan")}, True), ({"mean": -1}, True), ({"mean": True}, True)])
def test_a_device_that_draws_the_parity_frame_wrongly_is_counted_apart(picking, capsys, parity, apart):
    made = picked(picking, "one", "s1", 0.5)
    made["parity"] = parity
    write(picking, fmt=3, seen_page="no", entries=[made])
    out = lines_of(picking, capsys)
    assert (f"{int(apart)} of 1 first questions, in {int(apart)} files, are counted apart, since what the Python draws of the draft was over 0.5 of a level") in out
    assert ("raters new to the main page" in out) is not apart and ("closest at" in out) is not apart
    assert ("the first question 1, the strengths 1" in out) is apart


def test_softened_clips_stay_in_the_bars_and_are_told(picking, capsys):
    made = picked(picking, "one", "s1", 1)
    made["picks"][0]["clips"][3]["damped"] = True
    write(picking, fmt=3, seen_page="no", flashing="reduced", entries=[made, picked(picking, "two", "s1", 1)])
    write(picking, fmt=3, seen_page="no", flashing="as-made", entries=[picked(picking, "one", "s1", 1)])
    out = lines_of(picking, capsys)
    assert "in 1 files flashing was reduced, and 1 first questions held a softened clip [not to be committed]" in out
    assert "picked 3 of 3 times" in out


def test_files_from_before_and_after_a_remake_are_counted_together(picking, capsys, tmp_path):
    first = picking["pick"]["set-one"]
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, "one", "s1", 1)])
    old = tmp_path / "old"
    old.mkdir()
    (picking["sets"] / "set-one.json").rename(old / "set-one.json")
    raw = (old / "set-one.json").read_bytes() + b"\n"  # the same set, made again: other bytes
    (picking["sets"] / "set-one.json").write_bytes(raw)
    picking["pick"]["set-one"] = sha(raw)
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, "one", "s1", 1)])
    usual = json.loads((ROOT / "web/rate/sets/lsd-2.json").read_text())  # always read, with --sets or without
    clips = [{"side": side, "version": 1, "intensity": of["intensity"], "plays": 1, "rate": 1, "damped": False, "counted": 0} for side, of in usual["sides"].items()]
    write(picking, fmt=3, seen_page="no", entries=[{"set": "lsd-2", "set_sha256": tool.hashlib.sha256((ROOT / "web/rate/sets/lsd-2.json").read_bytes()).hexdigest(), "basis": "memory",
                                                    "parity": {"max": 1, "mean": 0}, "picks": [{"question": "which", "clips": clips, "answer": "none"}]}])
    assert "2 counted, 1 set aside" in lines_of(picking, capsys)
    out = lines_of(picking, capsys, "--sets", str(old))
    assert "3 counted, 0 set aside" in out and "set set-one is handed in under 2 different sha256" in out
    assert f"set set-one (sha256 {first[:12]})" in out and f"set set-one (sha256 {sha(raw)[:12]})" in out and "substance one 2 of 2" in out
    assert tool.main([str(picking["ratings"]), "--sets", str(tmp_path / "nope")]) == 2


def test_a_number_no_float_holds_and_words_the_output_cannot_write_do_not_end_the_tool(picking):
    huge = picked(picking, "one", "s1", 1)
    huge["picks"][0]["clips"][0]["rate"] = 10**400
    huge["comment"] = "half \ud83d and whole \U0001F600"
    write(picking, fmt=3, seen_page="no", entries=[huge])
    level = picked(picking, "one", "s1", 1)
    level["picks"][1]["clips"][0]["intensity"] = 10**400
    write(picking, fmt=3, seen_page="no", entries=[level])
    for coding in ("utf-8", "ascii"):
        done = subprocess.run([sys.executable, str(ROOT / "tools/count_ratings.py"), str(picking["ratings"]), "--sets", str(picking["sets"]), "--comments"],
                              capture_output=True, env={**os.environ, "PYTHONIOENCODING": coding})
        out = done.stdout.decode("utf-8")
        assert done.returncode == 0, done.stderr
        assert "1 of 1 first questions, in 1 files, had a clip" in out and "file 2 of 2 set aside: the second question shows other strengths" in out
        assert "half \\ud83d and whole" in out


@pytest.mark.parametrize("order", [("a", "b"), ("b", "a")])
def test_of_two_saves_that_differ_only_by_the_second_question_the_later_is_counted(picking, order):
    later = picked(picking, "one", "s1", 0.5)
    for name, picks in zip(order, (later["picks"][:1], later["picks"]), strict=True):
        made = {"kind": "sensorium-rating", "format": 3, "sitting": "one", "sets": [{**later, "picks": picks}]}
        (picking["ratings"] / f"{name}.json").write_text(json.dumps(made))
    aside, _, tallies = tool.count(picking["ratings"], picking["sets"])
    assert len(aside) == 1 and next(iter(tallies.values())).levels == {0.5: 1}
