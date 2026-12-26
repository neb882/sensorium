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
    assert "its own draft is closest at: 0.5 1\n" in out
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
        return out, found, json.loads(file.read_text())["together"][0]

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
    assert "not to be committed" not in out and kept["together"][0]["memory"]["by_substance"] == {"substance one": [5, 5], "substance two": [5, 5]}
    assert out.count("sittings: 10 (memory 5, read-or-watched 5)") == 2
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, "three", "s1", 1)])
    out, kept = withheld(picking, capsys, tmp_path)
    memory = next(line for line in out.splitlines() if "from their own memory alone" in line)
    assert "not to be committed" in memory and "substance three" not in memory and "substance one 5 of 5" in memory
    assert kept["together"][0]["memory"] is None
    assert "(memory" not in out and all(one["sittings_by_basis"] is None for one in kept["sets"]), "no split of a set gives what the group withholds"


@pytest.mark.parametrize("alone", [{"seen_page": "yes"}, {"seen_page": "no", "slow": ("which",)}, {"seen_page": "no", "name": "set-one-again"}])
def test_a_split_that_would_give_one_person_away_by_subtraction_is_withheld(picking, capsys, tmp_path, alone):
    # In the other group, among the slow questions, or in another set of the same substance: the set's split less the group's is one person.
    five_and_five(picking, owns=DRAFTS[:1])
    add_set(picking, "one", name="set-one-again")
    top = {"seen_page": alone.pop("seen_page")}
    write(picking, fmt=3, **top, entries=[picked(picking, "one", "s1", 1, **alone)])
    out, kept = withheld(picking, capsys, tmp_path)
    assert "(memory" not in out and all(one["sittings_by_basis"] is None for one in kept["sets"])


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
    for files in (1, 2, 3):
        write(picking, fmt=3, seen_page="no", entries=[picked(picking, own, "s1", 1) for own in DRAFTS])
        out, kept = word()
        together = kept["together"][0]["all"]
        assert f"from {files} files" in out and together["files"] == files
        assert together["verdict"] == ("told apart" if files == 3 else "too few files for a word")
        assert (": told apart" in out) == (files == 3)


def test_nones_are_told_and_where_most_misses_are_nones_the_word_says_so(picking, capsys, tmp_path):
    for n in range(3):
        write(picking, fmt=3, seen_page="no", entries=[picked(picking, own, "none") for own in DRAFTS[:3]])
        write(picking, fmt=3, seen_page="yes", entries=[picked(picking, own, "none" if n == 0 else "s2") for own in DRAFTS[:3]])
    out, kept = withheld(picking, capsys, tmp_path)
    assert "picked 0 of 9 times, none of them 9, from 3 files" in out
    new, others = (group["all"] for group in kept["together"])
    assert (new["none"], new["verdict"]) == (9, "not told apart: most said that none is close")
    assert (others["none"], others["verdict"]) == (3, "not told apart"), "3 nones of 9 misses are not most"


def test_the_picks_and_the_strengths_are_in_the_json(picking, capsys, tmp_path):
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, "one", "s1", 0.5, slow=("which",)), picked(picking, "two", "s3", 1)])
    write(picking, fmt=3, seen_page="no", entries=[picked(picking, "one", "s1", 0.75), {"set": "set-two", "set_sha256": picking["pick"]["set-two"], "basis": "withdrawn"}])
    out, kept = withheld(picking, capsys, tmp_path)
    one, two = kept["sets"]
    assert one["picked"] == {"one": 1, "two": 0, "three": 0, "four": 0, "five": 0, "none": 0} and one["own_draft"] == "one"
    assert (one["closest_at"], one["closest_at_after_slow"], one["slow"]) == ({"0.5": 1, "0.75": 1}, 1, {"which": 1, "strength": 0})
    assert "closest at: 0.5 1, 0.75 1 (1 of them after a first question that was counted apart)" in out
    assert (two["picked"]["three"], two["withdrawn"], two["sittings"]) == (1, 1, 1) and "withdrawn 1" in out
    assert kept["together"][0]["all"]["questions"] == 2, "a substance withdrawn from and a slow one are in no bar"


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
    assert "told apart\nset" not in out and "Someone" not in out and "a name that is not printed" in kept["sets"][0]["set"]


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
