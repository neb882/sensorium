"""Counts the rating files that raters have handed in (WB-43, `docs/RATING.md`, "Putting files together").

Run from the repository's root: `uv run python tools/count_ratings.py [FOLDER] [--sets FOLDER ...] [--comments] [--json FILE]`.
FOLDER (`out/ratings/` when none is given, a folder git ignores) holds the files raters saved in the rating page. Every
`.json` file directly in it is read, in the order of the names. Other files and folders are passed over.

What the tool prints is counts, set by set. It never prints or writes a label, a comment (except under `--comments`), a
`sitting` string or a file's name or path. Sittings are counted and not people: one rater's two sittings count twice.

One vote a comparison a sitting (`web/rate.js`, `trialsFor`: each comparison is shown twice for each scene, the sides
swapped, so a comparison has four trials over two scenes):

1. A trial's choice is its `chosen` (a side's id), or no difference when its `answer` is "none" and `chosen` is null. A
   trial whose answer is "left" and whose `chosen` is not its `left` (the same for "right"), or whose answer is none of
   the three words, makes the file one to set aside.
2. A scene's two showings with the same side chosen both times is that side; no difference both times is no difference;
   anything else is a scene that disagrees with itself.
3. A scene with fewer than two showings is passed over. A scene with more than two, or two with the same side on the
   left, makes the file one to set aside. (Kept to the smallest reading: two showings must also show the same two sides.)
4. The sitting's vote for the comparison: no vote if any scene disagrees with itself (`docs/RATING.md`, "Blinding");
   else, if every scene left gives the same side, that side; if every scene left gives no difference, no difference;
   if the scenes differ from one another, or none is left, no vote.

`a` and `b` are the set's, where the set's own file is on hand (its `name` is the entry's `set` and the sha256 of its
bytes is the entry's `set_sha256`). Without it the lower number comes first (`s2` before `s10`).

A set of the drafts together (`format` 2, WB-74) asks for a pick and not for pairs. Its first question, `which`, shows the five
drafts: a sitting's pick is the side of the clip its `answer` names, or none of them. Its second, `strength`, shows the clip
chosen at three levels, and is counted where that clip was the substance's own draft (`s1`). Two kinds of question are counted apart
and enter nothing else. In one a clip was drawn at under half its frames (`SLOW`, guessed): nobody can judge a slide show against a
smooth clip. In the other the sitting's parity frame was over half a level from the Python's on average (`WRONG`), or the file does
not say: the device draws the draft otherwise. It sees only the draft's effects that the Python draws, in one frame.

The first questions of every such set are then put together, by substance and not by set, since sets are made again under new
names. They make two groups that are never added up: raters who said they had not used the main page, and the others. The bars
were fixed before any file was read (`verdict`):

- told apart: so many picks of the own draft that luck gives as many less than 5 times in 100 (`told_from`);
- not told apart: fewer, and so few that someone right 6 times in 10 gives as few less than 5 times in 100 (`not_told_to`);
- inconclusive: anything between.

Luck is 1 in 4 and not 1 in 5, because a rater asked about a second substance may pass over a clip already given to the first.
Where one substance holds more of the questions than that, its share is the luck: a rater who picks the same striking clip
whatever is asked is right that often. So one substance alone can never be told apart. The verdict is for every rated sitting,
whatever its `basis`. A second line gives it for "my own memory" alone. Every verdict says from how many files it is, and under
`FILES_FROM` no word is given. Where most of the misses said "none", the word says so. Where the files of a substance were drawn by
different states of the page's code or hold different sets, the output says so and names the files by their place alone.

What is printed is for the owner's eyes. **What may be committed is `--json`,** since a count is there for anyone to read and the raters
are a few people who can be guessed. It is worked out from some of the entries alone (`committed`): one goes in where its first question
counts and `SPLIT_FROM` files or more of the same group had such an entry of the same set. A split by `basis`, and the line for memory,
are in it only where two bases or more were given, each in `SPLIT_FROM` files or more. Files with one label are one, here and for the
word. Each printed line whose figures are not those of `--json` says that it is not to be committed.
"""

import argparse
import hashlib
import json
import math
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RATED = ("memory", "read-or-watched", "rather-not-say")
UNRATED = ("skipped", "withdrawn", "not-reached")  # withdrawn: the rater began and found that they do not know it
SPLIT_FROM = 5  # a split by basis is shown only where every cell of it is of this many files or more, and nothing of fewer files is in --json
ALPHA = 0.05
SITTINGS_NOT_PEOPLE = "Sittings are counted and not people: one rater's two sittings count twice."


class SetAside(Exception):
    """A file that is not counted; the text says why and never holds anything the file says."""


def natural(side):
    return [int(p) if p.isdigit() else p for p in re.split(r"(\d+)", side)]


def sign_test_p(k, n):
    """The exact two-sided sign test: k of n on the larger side, at an even chance."""
    if n == 0 or 2 * k <= n:
        return 1.0
    tail = sum(_choose(n, i) for i in range(k, n + 1))
    return min(1.0, 2 * tail / 2**n)


def _choose(n, i):
    out = 1
    for j in range(1, i + 1):
        out = out * (n - i + j) // j
    return out


PICK_CHANCE = 0.25  # docs/RATING.md: see the head of this file
PICK_TRUE = 0.6
SLOW = 0.5  # guessed: a question with a clip drawn at under this share of its frames is counted apart
WRONG = 0.5  # of a level, the mean of the parity frame: over it the device draws the draft otherwise than the Python (docs/RATING.md)
FILES_FROM = 3  # under so many files no word is given: one person's picks would make a verdict
TOO_FEW = "too few files for a word"
MOSTLY_NONE = "not told apart: most said that none is close"
NOT_COMMITTED = "[not to be committed]"
WRONG_WORDS = f"since what the Python draws of the draft was over {WRONG} of a level from it on average in the one frame that is compared, or the file does not say"
GROUPS = ((True, "raters new to the main page"), (False, "the others"))


def _above(k, n, p):
    return sum(_choose(n, i) * p**i * (1 - p) ** (n - i) for i in range(k, n + 1))


def chance(asked):
    """The chance a pick is right by luck: 1 in 4, or the share of the questions that one substance holds, whichever is greater."""
    return max(PICK_CHANCE, max(asked) / sum(asked))


def told_from(asked):
    """The fewest picks of the own draft that say the drafts are told apart, of the questions `asked` counts, one number a substance, or None."""
    n = sum(asked)
    return next((k for k in range(1, n + 1) if _above(k, n, chance(asked)) < ALPHA), None)


def not_told_to(asked):
    """The most picks of the own draft that say they are not told apart, below `told_from`, or None."""
    n, high = sum(asked), told_from(asked)
    return max((k for k in range(high if high is not None else n) if 1 - _above(k + 1, n, PICK_TRUE) < ALPHA), default=None)


def verdict(own, asked):
    """What the picks of a group say: `own` picks of the draft asked about, of the questions `asked` counts, one number a substance."""
    high, low = told_from(asked), not_told_to(asked)
    if high is not None and own >= high:
        return "told apart"
    if low is not None and own <= low:
        return "not told apart"
    return "inconclusive"


class Picks:
    """What a set of the drafts together holds: its substance, each side's profile, and the second question's levels."""

    def __init__(self, data):
        self.substance = str(data["substance"])
        self.sides = {side: str(entry["profile"]) for side, entry in data["sides"].items()}
        self.levels = [float(level) for level in data["levels"]]


def number(value):
    """A number of a rating file as a float, or None: a word, a truth value, a number no float can hold, not a number at all."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    try:
        value = float(value)
    except OverflowError:
        return None
    return value if math.isfinite(value) else None


def _is_slow(clips):
    """Whether a clip was drawn at under SLOW of its frames, or does not say it was not: a share is a number above 0 and at most 1."""
    return not all((rate := number(c.get("rate"))) is not None and SLOW <= rate <= 1 for c in clips)


def _drawn_wrongly(parity):
    """Whether the sitting's parity frame is over WRONG from the Python's on average, or does not say that it is not."""
    mean = number(parity.get("mean")) if isinstance(parity, dict) else None
    return mean is None or not 0 <= mean <= WRONG


def shown(text):
    """A name as a rating file has it, where it is one the page could have written: anything else is not printed."""
    return text if isinstance(text, str) and re.fullmatch(r"[a-z0-9-]+", text) else "(a name that is not printed)"


def _picks_of(picks, made, wrong=False):
    """A pick set's one sitting: {"which": (side or "none", apart, softened), "strength": (side, level or "none", apart)}, the second only
    where it was answered. `apart` is None, "slow" or "wrong" (the device drew the parity frame wrongly): such a question enters no
    figure. Raises SetAside where a pick does not fit the set `made`."""
    def apart(clips):
        return "wrong" if wrong else "slow" if _is_slow(clips) else None

    found = {}
    for pick in picks:
        if not isinstance(pick, dict) or pick.get("question") not in ("which", "strength") or pick["question"] in found:
            raise SetAside("a pick is not one of the two questions, or a question comes twice")
        clips, answer = pick.get("clips"), pick.get("answer")
        if not isinstance(clips, list) or not all(isinstance(c, dict) for c in clips):
            raise SetAside("a pick with no clips")
        if answer != "none" and answer not in list("ABCDE"[: len(clips)]):
            raise SetAside("a pick's answer names no clip")
        found[pick["question"]] = (clips, None if answer == "none" else clips["ABCDE".index(answer)])
    if "which" not in found:
        raise SetAside("a rated entry without its first question")
    clips, chosen = found["which"]
    if sorted(str(c.get("side")) for c in clips) != sorted(made.sides):
        raise SetAside("a pick shows other sides than the set's")
    out = {"which": ("none" if chosen is None else chosen["side"], apart(clips), any(c.get("damped") is True for c in clips))}
    if "strength" in found:
        clips, at = found["strength"]
        if chosen is None or any(c.get("side") != chosen["side"] for c in clips):
            raise SetAside("the second question is not about the clip chosen")
        if sorted(-1.0 if (level := number(c.get("intensity"))) is None else level for c in clips) != sorted(made.levels):
            raise SetAside("the second question shows other strengths than the set's")
        out["strength"] = (chosen["side"], "none" if at is None else float(at["intensity"]), apart(clips))
    return out


def load_sets(*folders):
    """{(name, sha256): [(comparison, a, b), ...]} for the set files in some folders, or a `Picks` for a set of the drafts together."""
    found = {}
    for path in (path for folder in folders if folder.is_dir() for path in sorted(folder.glob("*.json"))):
        try:
            raw = path.read_bytes()
            data = json.loads(raw)
            name = data["name"]
            if data.get("format") == 2:
                comps = Picks(data)
            else:
                comps = [(str(c["id"]), str(c["a"]), str(c["b"])) for c in data["comparisons"]]
        except (OSError, ValueError, KeyError, TypeError, AttributeError, RecursionError):
            continue
        if isinstance(name, str):
            found[(name, hashlib.sha256(raw).hexdigest())] = comps
    return found


def _text(value, what):
    if not isinstance(value, str) or not value:
        raise SetAside(f"{what} missing")
    return value


def _vote_of(trials, set_comps):
    """The sitting's votes from one rated entry's trials: ({comparison: 'a'|'b'|'none'|None}, {comparison: (a, b)})."""
    seen = {}  # comparison -> scene -> [trial, ...]
    sides = {}
    for t in trials:
        if not isinstance(t, dict):
            raise SetAside("a trial is not an object")
        comp, scene = _text(t.get("comparison"), "a trial's comparison"), _text(t.get("scene"), "a trial's scene")
        left, right = _text(t.get("left"), "a trial's left"), _text(t.get("right"), "a trial's right")
        if left == right:
            raise SetAside("a trial shows one side twice")
        answer, chosen = t.get("answer"), t.get("chosen")
        if answer == "left" and chosen == left:
            pick = left
        elif answer == "right" and chosen == right:
            pick = right
        elif answer == "none" and chosen is None:
            pick = None
        else:
            raise SetAside("a trial's answer and its chosen side do not agree, or the answer is not one of three")
        sides.setdefault(comp, set()).update((left, right))
        seen.setdefault(comp, {}).setdefault(scene, []).append((left, right, pick))
    pairs = {}
    for comp, found in sides.items():
        if set_comps is not None:
            if comp not in set_comps or found != set(set_comps[comp]):
                raise SetAside("a trial names a comparison or a side that the set does not have")
            pairs[comp] = set_comps[comp]
        else:
            if len(found) != 2:
                raise SetAside("a comparison shows other than two sides")
            lo, hi = sorted(found, key=natural)
            pairs[comp] = (lo, hi)
    votes = {}
    for comp, scenes in seen.items():
        results = []
        disagree = False
        for showings in scenes.values():
            if len(showings) < 2:
                continue
            if len(showings) > 2 or showings[0][0] == showings[1][0] or {showings[0][0], showings[0][1]} != {showings[1][0], showings[1][1]}:
                raise SetAside("a scene is shown other than twice with the sides swapped")
            first, second = showings[0][2], showings[1][2]
            if first != second:
                disagree = True
            else:
                results.append(first)
        a, b = pairs[comp]
        if disagree or not results or len(set(results)) > 1:
            votes[comp] = None
        elif results[0] is None:
            votes[comp] = "none"
        else:
            votes[comp] = "a" if results[0] == a else "b"
    return votes, pairs


def entries_of(top, sets_index):
    """The entries of one accepted file: dicts with key, basis, comment, votes, pairs. Raises SetAside."""
    fmt = top.get("format")
    if fmt == 1:
        raw_entries = [top]
    elif fmt in (2, 3):
        raw_entries = top.get("sets")
        if not isinstance(raw_entries, list):
            raise SetAside(f"format {fmt} with no list of sets")
    else:
        raise SetAside("a format this tool does not know")
    out, keys = [], set()
    for raw in raw_entries:
        if not isinstance(raw, dict):
            raise SetAside("an entry is not an object")
        key = (_text(raw.get("set"), "an entry's set"), _text(raw.get("set_sha256"), "an entry's set_sha256"))
        if key in keys:
            raise SetAside("one set twice in a file")
        keys.add(key)
        basis = raw.get("basis")
        if basis not in RATED + UNRATED or (fmt == 1 and basis in UNRATED):
            raise SetAside("a basis this tool does not know")
        entry = {"key": key, "basis": basis, "comment": None, "votes": {}, "pairs": {}}
        if basis in RATED:
            held = sets_index.get(key)
            if isinstance(raw.get("picks"), list):
                if not isinstance(held, Picks):
                    raise SetAside("picks of a set whose own file is not on hand: take that set's file from git, as it was then, and give its folder with --sets")
                entry["picks"] = _picks_of(raw["picks"], held, _drawn_wrongly(raw.get("parity")))
                trials = []
            elif isinstance(held, Picks):
                raise SetAside("no picks for a set that asks for them")
            else:
                trials = raw.get("trials")
            if not isinstance(trials, list):
                raise SetAside("a rated entry with no trials")
            set_comps = None
            if held is not None and "picks" not in entry:
                set_comps = {c: (a, b) for c, a, b in held}
            entry["votes"], entry["pairs"] = _vote_of(trials, set_comps)
            comment = raw.get("comment") if fmt != 1 else None
            if isinstance(comment, str) and comment.strip():
                entry["comment"] = comment.strip()
        out.append(entry)
    return out


class Of:
    """What is counted of the file an entry is from: its place in the folder, which names nobody, whose it is (files with one label are
    one person's), its group, whether flashing was reduced, and the state of the page's code."""

    def __init__(self, top, place):
        label, code = top.get("label"), top.get("code")
        self.place = place
        self.label = label.strip().casefold() if isinstance(label, str) and label.strip() else None
        self.who = place if self.label is None else self.label
        self.new = top.get("seen_page") == "no"
        self.reduced = top.get("flashing") == "reduced"
        self.code = code.get("sha256") if isinstance(code, dict) and re.fullmatch(r"[0-9a-f]{64}", str(code.get("sha256"))) else None


class Tally:
    def __init__(self, key, comps):
        self.key = key
        self.comps = comps
        self.on_hand = comps is not None
        self.made = comps if isinstance(comps, Picks) else None  # of a set of the drafts together
        self.picks, self.levels, self.apart = Counter(), Counter(), Counter()
        self.pairs = {c: (a, b) for c, a, b in comps} if comps and not self.made else {}
        self.after_slow = 0  # strengths whose first question was counted apart
        self.entries = []  # every rated entry, with the file it is from
        self.asked = []  # its first questions, for the bars, which are worked out by substance over every set
        self.sittings = 0
        self.basis = Counter()
        self.unrated = Counter()
        self.counts = {}  # comparison -> {"a": n, "b": n, "none": n} then per basis
        self.by_basis = {}  # (comparison, outcome) -> basis -> whose files
        self.comments = []

    def conflicts(self, entry):
        if self.on_hand:
            return False
        return any(c in self.pairs and self.pairs[c] != p for c, p in entry["pairs"].items())

    def add(self, entry, of):
        if entry["basis"] in UNRATED:
            self.unrated[entry["basis"]] += 1
            return
        self.entries.append((entry, of))
        self.sittings += 1
        self.basis[entry["basis"]] += 1
        if "picks" in entry:
            self.asked.append(Asked(entry, self.made, of))
            side, apart, _ = entry["picks"]["which"]
            if apart:
                self.apart["which", apart] += 1
            else:
                self.picks[side] += 1
            if "strength" in entry["picks"]:
                side, level, late = entry["picks"]["strength"]
                if late:
                    self.apart["strength", late] += 1
                elif side == "s1":
                    self.levels[level] += 1
                    self.after_slow += apart is not None
        for comp, pair in entry["pairs"].items():
            self.pairs.setdefault(comp, pair)
        for comp, vote in entry["votes"].items():
            if vote is not None:
                self.counts.setdefault(comp, Counter())[vote] += 1
                self.by_basis.setdefault((comp, vote), {}).setdefault(entry["basis"], []).append(of.who)
        if entry["comment"]:
            self.comments.append(entry["comment"])


class Asked:
    """One first question that was answered, for the bars: which substance, by whom and whether the own draft was picked."""

    def __init__(self, entry, made, of):
        side, self.apart, self.softened = entry["picks"]["which"]
        self.substance, self.own, self.none, self.set, self.basis = made.substance, side == "s1", side == "none", entry["key"], entry["basis"]
        self.place, self.who, self.new, self.code, self.reduced = of.place, of.who, of.new, of.code, of.reduced


def committed(tallies):
    """The tallies `--json` is worked out from: an entry goes in where its first question counts and SPLIT_FROM files or more of the same
    group had such an entry of the same set, by name and sha256 (files with one label are one). A count is there for anyone to read and
    the raters are a few people who can be guessed: a set, or a group, of fewer would say what one of them answered. Returns the tallies
    and how many rated entries were left out."""
    kept, left_out = {}, 0
    for key, tally in tallies.items():
        good = [(entry, of) for entry, of in tally.entries if "picks" not in entry or entry["picks"]["which"][1] is None]
        whose = {new: len({of.who for _, of in good if of.new == new}) for new, _ in GROUPS}
        go_in = [(entry, of) for entry, of in good if whose[of.new] >= SPLIT_FROM]
        left_out += len(tally.entries) - len(go_in)
        if go_in:
            kept[key] = Tally(key, tally.comps)
            for entry, of in go_in:
                kept[key].add(entry, of)
    return kept, left_out


def asked_of(tallies):
    return [q for t in tallies.values() for q in t.asked]


def bars_of(asked):
    """The verdict of some questions: from how many files, how many questions, by substance, how many picked the own draft and how many
    none, the two bars and the word."""
    counts = Counter(q.substance for q in asked)
    own, none, files, whose = sum(q.own for q in asked), sum(q.none for q in asked), len({q.place for q in asked}), len({q.who for q in asked})
    numbers = list(counts.values())
    word = verdict(own, numbers)
    if whose < FILES_FROM:
        word = TOO_FEW
    elif word == "not told apart" and 2 * none > len(asked) - own:
        word = MOSTLY_NONE
    return {"files": files, "files_by_label": whose, "questions": len(asked), "own": own, "none": none,
            "by_substance": {name: [sum(q.own for q in asked if q.substance == name), counts[name]] for name in sorted(counts)},
            "told_apart_from": told_from(numbers), "not_told_apart_to": not_told_to(numbers), "verdict": word}


def may_be_split(asked):
    """Whether these questions may be told apart by `basis` in what is committed: two bases or more were given, each in SPLIT_FROM files or
    more (files with one label are one). Where one basis alone was given, the figure would say of each of them what they remember."""
    cells = Counter(basis for basis, _ in {(q.basis, q.who) for q in asked})
    return len(cells) > 1 and all(n >= SPLIT_FROM for n in cells.values())


def groups_of(asked):
    """The two groups of the questions no clip of which was slow, each with its verdict and that of memory alone. The second gives its
    figures by substance only for those that `may_be_split`, and may be committed only where every substance of the group may: from the
    figures of the group and of the other substances the last one's could be worked out."""
    out = []
    for new, who in GROUPS:
        mine = [q for q in asked if q.new == new and not q.apart]
        if not mine:
            continue
        memory = bars_of([q for q in mine if q.basis == "memory"]) if any(q.basis == "memory" for q in mine) else None
        may = {name: may_be_split([q for q in mine if q.substance == name]) for name in {q.substance for q in mine}}
        if memory:
            memory["by_substance"] = {name: figures for name, figures in memory["by_substance"].items() if may[name]}
        out.append({"new": new, "who": who, "all": bars_of(mine), "memory": memory, "commit_memory": all(may.values())})
    return out


def split_of(tally, asked):
    """The split of a set's sittings by `basis` and whether it may be committed, or (None, False) where a cell is small. For a set of drafts
    it is withheld where that of any part of the same substance's files has a small cell: a group's, another set's, or that of the
    questions counted apart. A small one could be had by subtraction."""
    whose = {}
    for entry, of in tally.entries:
        whose.setdefault(entry["basis"], []).append(of.who)
    if tally.made:
        parts = {}
        for q in asked:
            if q.substance == tally.made.substance:
                parts.setdefault((q.set, q.new, q.apart), {}).setdefault(q.basis, []).append(q.who)
        if not all(split_text(cells)[0] for cells in parts.values()) or any(
            not split_text(_cells(asked, group["new"], name))[0] for group in groups_of(asked) if tally.made.substance in group["all"]["by_substance"]
            for name in group["all"]["by_substance"]
        ):
            return None, False
        # What is committed of the whole less what is committed of a part must not say of the rest that all of them gave one basis.
        if not all(len(cells) > 1 for cells in parts.values()) or any(not g["commit_memory"] for g in groups_of(asked) if tally.made.substance in g["all"]["by_substance"]):
            return split_text(whose)[0], False
    return split_text(whose)


def outcomes_split(tally, comp):
    """The split by `basis` of each outcome of a pair, and whether they may be committed: all of them or none, since the one withheld could be
    had from the split of the sittings."""
    found = {word: split_text(tally.by_basis.get((comp, word), {})) for word in ("a", "b", "none")}
    return {word: split for word, (split, _) in found.items()}, all(may for word, (_, may) in found.items() if tally.by_basis.get((comp, word)))


def _cells(asked, new, substance):
    cells = {}
    for q in asked:
        if q.new == new and not q.apart and q.substance == substance:
            cells.setdefault(q.basis, []).append(q.who)
    return cells


def alike_of(tallies):
    """A line for each label that two files or more have, without the label: one person may have sat twice."""
    places = {}
    for tally in tallies.values():
        for _, of in tally.entries:
            if of.label is not None:
                places.setdefault(of.label, set()).add(of.place)
    return [f"files {', '.join(map(str, sorted(found)))} have the same label, so they may be one person's {NOT_COMMITTED}" for found in sorted(places.values(), key=min) if len(found) > 1]


def differences_of(asked):
    """A line for each substance whose sittings hold different sets, or were drawn by different states of the page's code."""
    lines = []
    for name in sorted({q.substance for q in asked}):
        mine = [q for q in asked if q.substance == name]
        for what, of in (("sets", lambda q: f"{shown(q.set[0])} (sha256 {q.set[1][:12]})"), ("states of the page's code", lambda q: (q.code or "not said")[:12])):
            found = {}
            for q in mine:
                found.setdefault(of(q), []).append(q.place)
            if len(found) > 1:
                lines.append(f"{name}: {len(found)} {what} among its sittings: " + "; ".join(f"{one} in file {', '.join(map(str, sorted(set(places))))}" for one, places in sorted(found.items())) + f" {NOT_COMMITTED}")
    return lines


def split_text(whose):
    """({basis: files}, whether it may be committed) of {basis: whose files}, where every basis was given in SPLIT_FROM files or more (files
    with one label are one), else (None, False). It may be committed where two bases or more were given."""
    if whose and all(len(set(found)) >= SPLIT_FROM for found in whose.values()):
        return {b: len(whose[b]) for b in RATED if b in whose}, len(whose) > 1
    return None, False


def _read(path, sets_index):
    """One file: (its sitting, all it holds, its entries). Raises SetAside."""
    try:
        top = json.loads(path.read_bytes())
    except (ValueError, OSError, RecursionError):
        raise SetAside("not JSON") from None
    if not isinstance(top, dict) or top.get("kind") != "sensorium-rating":
        raise SetAside("not a sensorium rating file")
    if top.get("format") not in (1, 2, 3):
        raise SetAside("a format this tool does not know")
    sitting = top.get("sitting")
    if not isinstance(sitting, str) or not sitting:
        raise SetAside("no sitting string")
    return sitting, top, entries_of(top, sets_index)


def count(folder, *sets_folders):
    """Reads a folder, with the sets of some folders. Returns (set-aside lines, files total, tallies)."""
    sets_index = load_sets(*sets_folders)
    files = sorted(p for p in folder.glob("*.json") if p.is_file())
    aside, tallies, read, best = [], {}, {}, {}
    # A sitting saved between two substances and again at its end is two files of one sitting: the fullest is counted.
    for number, path in enumerate(files, 1):
        try:
            read[number] = _read(path, sets_index)
        except SetAside as why:
            read[number] = why
            continue
        sitting, _, entries = read[number]
        full = (sum(entry["basis"] in RATED for entry in entries), sum(len(entry.get("picks", ())) for entry in entries), -number)
        best[sitting] = max(best.get(sitting, full), full)
    for number in range(1, len(files) + 1):
        where = f"file {number} of {len(files)}"
        try:
            if isinstance(read[number], SetAside):
                raise read[number]
            sitting, top, entries = read[number]
            if -best[sitting][-1] != number:
                raise SetAside("handed in twice, a sitting already read")
            for entry in entries:
                tally = tallies.get(entry["key"])
                if tally and tally.conflicts(entry):
                    raise SetAside("the sides of a comparison differ from an earlier file's")
        except SetAside as why:
            aside.append(f"{where} set aside: {why}")
            continue
        of = Of(top, number)
        for entry in entries:
            tally = tallies.get(entry["key"])
            if tally is None:
                tally = tallies[entry["key"]] = Tally(entry["key"], sets_index.get(entry["key"]))
            tally.add(entry, of)
    return aside, len(files), tallies


def render(aside, total, tallies, with_comments=False):
    """What is printed: everything, for the owner's eyes. Each line whose figures are not those of `--json` says that it is not to be
    committed (`committed`)."""
    kept, left_out = committed(tallies)

    def mark(line, out_of_it=True):
        return f"{line} {NOT_COMMITTED}" if out_of_it else line

    lines = [mark(line) for line in aside]
    lines.append(f"files: {total} .json, {total - len(aside)} counted, {len(aside)} set aside")
    if tallies:
        lines.append(f"{left_out} rated entries are not in --json: of a set and a group with fewer than {SPLIT_FROM} files whose first question counts, or counted apart")
    for name in sorted({k[0] for k in tallies}):
        mine = [k for k in tallies if k[0] == name]
        if len(mine) > 1:
            lines.append(mark(f"set {shown(name)} is handed in under {len(mine)} different sha256 and each is counted apart", any(k not in kept for k in mine)))
    asked, held = asked_of(tallies), asked_of(kept)
    for key in sorted(tallies):
        t = tallies[key]
        less = key not in kept or kept[key].sittings != t.sittings
        lines.append("")
        lines.append(mark(f"set {shown(key[0])} (sha256 {shown(key[1])[:12]})", key not in kept))
        if not t.on_hand:
            lines.append("  the set's own file is not on hand: sides are as the trials have them, the lower number first, unchecked")
        head = f"  sittings: {t.sittings}"
        split, may = split_of(t, asked)
        if split:
            head += " (" + ", ".join(f"{b} {n}" for b, n in split.items()) + ")"
        lines.append(mark(head, less or (split and not may)))
        if t.unrated:
            lines.append(mark("  not counted as sittings: " + ", ".join(f"{b.replace('-', ' ')} {t.unrated[b]}" for b in UNRATED if t.unrated[b])))
        if t.made and t.sittings:
            others = [s for s in sorted(t.made.sides, key=natural) if s != "s1"]
            lines.append(mark(f"  picked its own draft {t.picks['s1']} of {t.picks.total()}; " + ", ".join(f"{t.made.sides[s]} {t.picks[s]}" for s in others) + f", none of them {t.picks['none']}", less))
            if t.levels:
                lines.append(mark("  its own draft is closest at: " + ", ".join(f"{'cannot tell' if v == 'none' else v} {t.levels[v]}" for v in sorted(t.levels, key=str))
                                  + (f" ({t.after_slow} of them after a first question that was counted apart)" if t.after_slow else ""), less))
            for apart, why in (("slow", "with a clip drawn at under half its frames"), ("wrong", WRONG_WORDS)):
                if t.apart["which", apart] or t.apart["strength", apart]:
                    lines.append(mark(f"  counted apart, {why}: the first question {t.apart['which', apart]}, the strengths {t.apart['strength', apart]}"))
        for comp in sorted(t.pairs, key=natural):
            a, b = t.pairs[comp]
            c = t.counts.get(comp, Counter())
            novote = t.sittings - c["a"] - c["b"] - c["none"]
            splits, may = outcomes_split(t, comp)
            parts = []
            for word, label in (("a", f"chose a ({shown(a)})"), ("b", f"chose b ({shown(b)})"), ("none", "saw no difference")):
                text = f"{label} {c[word]}"
                if splits[word]:
                    text += " [" + ", ".join(f"{x} {y}" for x, y in splits[word].items()) + "]"
                parts.append(text)
            lines.append(mark(f"  {shown(comp)}: " + ", ".join(parts) + f", no vote {novote}", less or (any(splits.values()) and not may)))
            win = preferred(a, b, c)
            if win:
                lines.append(mark(f"    preferred: {shown(win[0])}, {win[1]} of {win[2]}, p = {win[3]}", less))
        if with_comments and t.comments:
            lines.append("  comments (read on your own screen; not to be committed):")
            for text in sorted(t.comments):
                lines.append("    - " + text.replace("\n", "\n      "))
    alike = alike_of(tallies)
    if asked or alike:
        lines.append("")
        lines += alike
    if asked:
        lines += differences_of(asked)
        for apart, why in (("slow", "had a clip drawn at under half its frames"), ("wrong", f"are counted apart, {WRONG_WORDS}")):
            mine = [q for q in asked if q.apart == apart]
            lines.append(mark(f"all substances together: {len(mine)} of {len(asked)} first questions, in {len({q.place for q in mine})} files, {why}, and are in no line below"))
        lines.append(mark(f"in {len({q.place for q in asked if q.reduced})} files flashing was reduced, and {sum(q.softened for q in asked)} first questions held a softened clip"))
    for group in groups_of(asked):
        less = sum(q.new == group["new"] for q in held) != group["all"]["questions"]
        lines.append(mark(f"{group['who']}: {bars_text(group['all'])}", less))
        if group["memory"]:
            keep = "" if group["commit_memory"] and not less else (
                f" [for the owner's eyes: not to be committed, since for a substance only one basis was given, or some basis in fewer than {SPLIT_FROM} files]" if not group["commit_memory"] else f" {NOT_COMMITTED}")
            lines.append(f"  from their own memory alone: {bars_text(group['memory'])}{keep}")
    lines.append("")
    lines.append(SITTINGS_NOT_PEOPLE)
    return lines


def bars_text(bars):
    high, low = bars["told_apart_from"], bars["not_told_apart_to"]
    said = f"told apart from {high}" if high is not None else "no number says told apart"
    said += f", not told apart at {low} or fewer" if low is not None else ", no number says not told apart"
    files = f"{bars['files']} files" + (f", {bars['files_by_label']} where those with one label are one" if bars["files_by_label"] < bars["files"] else "")
    each = "; by substance: " + ", ".join(f"{name} {own} of {n}" for name, (own, n) in bars["by_substance"].items()) if bars["by_substance"] else ""
    return f"the draft of the substance asked about was picked {bars['own']} of {bars['questions']} times, none of them {bars['none']}, from {files} ({said}): {bars['verdict']}{each}"


def preferred(a, b, c):
    n = c["a"] + c["b"]
    k = max(c["a"], c["b"])
    p = sign_test_p(k, n)
    if p >= ALPHA:
        return None
    side = a if c["a"] > c["b"] else b
    return side, k, n, f"{p:.4f}" if p >= 0.0001 else "< 0.0001"


def as_json(aside, total, tallies):
    """The count that may be committed, worked out from the entries of `committed` alone: every figure, total and verdict in it."""
    kept, left_out = committed(tallies)
    if not kept:
        return {"files": total, "entries_left_out": left_out}
    sets, asked = [], asked_of(kept)
    for key in sorted(kept):
        t = kept[key]
        comps = []
        for comp in sorted(t.pairs, key=natural):
            a, b = t.pairs[comp]
            c = t.counts.get(comp, Counter())
            row = {"comparison": shown(comp), "a": shown(a), "b": shown(b), "chose_a": c["a"], "chose_b": c["b"], "no_difference": c["none"],
                   "no_vote": t.sittings - c["a"] - c["b"] - c["none"]}
            win = preferred(a, b, c)
            row["preferred"] = None if not win else {"side": shown(win[0]), "k": win[1], "n": win[2], "p": sign_test_p(win[1], win[2])}
            splits, may = outcomes_split(t, comp)
            for word, field in (("a", "chose_a"), ("b", "chose_b"), ("none", "no_difference")):
                row[field + "_by_basis"] = splits[word] if may else None
            comps.append(row)
        split, may = split_of(t, asked)
        sets.append({"set": shown(key[0]), "set_sha256": shown(key[1]), "set_file_on_hand": t.on_hand, "sittings": t.sittings,
                     "sittings_by_basis": split if may else None, "comparisons": comps})
        if t.made:
            sets[-1].update(substance=t.made.substance, picked={t.made.sides.get(s, s): t.picks[s] for s in [*sorted(t.made.sides, key=natural), "none"]},
                            own_draft=t.made.sides["s1"], closest_at={str(v): n for v, n in sorted(t.levels.items(), key=str)})
    together = [{"who": g["who"], "all": g["all"], "memory": g["memory"] if g["commit_memory"] else None} for g in groups_of(asked)]
    return {"files": total, "set_aside": len(aside), "entries_left_out": left_out, "note": SITTINGS_NOT_PEOPLE, "sets": sets, "together": together}


def main(argv=None):
    ap = argparse.ArgumentParser(description="Counts the rating files handed in. Prints counts only.")
    ap.add_argument("folder", nargs="?", default=str(ROOT / "out" / "ratings"), help="the folder of rating files (out/ratings/)")
    ap.add_argument("--sets", action="append", default=[], metavar="FOLDER", help="a folder of set files as they were, beside web/rate/sets/, which is always read; may be given more than once")
    ap.add_argument("--comments", action="store_true", help="also print the raters' comments, for reading on your own screen; they are never to be committed")
    ap.add_argument("--json", metavar="FILE", help="write as JSON the counts that may be committed: of 5 files or more alike (`committed`)")
    args = ap.parse_args(argv)
    folder = Path(args.folder)
    if not folder.is_dir():
        print("the folder of rating files does not exist", file=sys.stderr)
        return 2
    for given in args.sets:
        if not Path(given).is_dir():
            print("a folder given with --sets does not exist", file=sys.stderr)
            return 2
    aside, total, tallies = count(folder, ROOT / "web" / "rate" / "sets", *map(Path, args.sets))
    coding = sys.stdout.encoding or "utf-8"
    print("\n".join(render(aside, total, tallies, args.comments)).encode(coding, "backslashreplace").decode(coding))
    others = sum(1 for p in folder.iterdir() if not (p.is_file() and p.suffix == ".json"))
    if others:
        print(f"{others} other files passed over")
    if args.json:
        Path(args.json).write_text(json.dumps(as_json(aside, total, tallies), indent=2) + "\n", encoding="utf8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
