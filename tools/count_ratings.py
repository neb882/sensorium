"""Counts the rating files that raters have handed in (WB-43, `docs/RATING.md`, "Putting files together").

Run from the repository's root: `uv run python tools/count_ratings.py [FOLDER] [--sets FOLDER] [--comments] [--json FILE]`.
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
chosen at three levels, and is counted where that clip was the substance's own draft (`s1`). A question in which any clip was
drawn at under half its frames (`SLOW`, guessed) is counted apart and enters nothing else: nobody can judge a slide show against
a smooth clip.

The first questions of every such set are then put together, by substance and not by set, since sets are made again under new
names. They make two groups that are never added up: raters who said they had not used the main page, and the others. The bars
were fixed before any file was read (`verdict`):

- told apart: so many picks of the own draft that luck gives as many less than 5 times in 100 (`told_from`);
- not told apart: fewer, and so few that someone right 6 times in 10 gives as few less than 5 times in 100 (`not_told_to`);
- inconclusive: anything between.

Luck is 1 in 4 and not 1 in 5, because a rater asked about a second substance may pass over a clip already given to the first.
Where one substance holds more of the questions than that, its share is the luck: a rater who picks the same striking clip
whatever is asked is right that often. So one substance alone can never be told apart. The verdict is for every rated sitting,
whatever its `basis`. A second line gives it for "my own memory" alone, and says that it is not to be committed where some basis
was given for a substance of the group in fewer than `SPLIT_FROM` files (a file, and not a rated substance, is what is counted
there: one person's five substances are one person's). Every verdict says from how many files it is, and under `FILES_FROM` no word
is given. Where most of the misses said "none", the word says so. Where the files of a substance were drawn by different states of the page's code
or hold different sets, the output says so and names the files by their place alone. Lines that do are not to be committed.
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
SPLIT_FROM = 5  # a split by basis is shown only where every cell of its row holds this many sittings or more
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
FILES_FROM = 3  # under so many files no word is given: one person's picks would make a verdict
TOO_FEW = "too few files for a word"
MOSTLY_NONE = "not told apart: most said that none is close"
NOT_COMMITTED = "[not to be committed]"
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


def _is_slow(clips):
    """Whether a clip was drawn at under SLOW of its frames, or does not say it was not: a share is a number above 0 and at most 1."""
    def smooth(rate):
        return isinstance(rate, (int, float)) and not isinstance(rate, bool) and math.isfinite(rate) and SLOW <= rate <= 1

    return not all(smooth(c.get("rate")) for c in clips)


def shown(text):
    """A name as a rating file has it, where it is one the page could have written: anything else is not printed."""
    return text if isinstance(text, str) and re.fullmatch(r"[a-z0-9-]+", text) else "(a name that is not printed)"


def _picks_of(picks, made):
    """A pick set's one sitting: {"which": (side or "none", slow), "strength": (side, level or "none", slow)}, the second only
    where it was answered. Raises SetAside where a pick does not fit the set `made`."""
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
    out = {"which": ("none" if chosen is None else chosen["side"], _is_slow(clips))}
    if "strength" in found:
        clips, at = found["strength"]
        if chosen is None or any(c.get("side") != chosen["side"] for c in clips):
            raise SetAside("the second question is not about the clip chosen")
        if sorted(float(c["intensity"]) if isinstance(c.get("intensity"), (int, float)) else -1.0 for c in clips) != sorted(made.levels):
            raise SetAside("the second question shows other strengths than the set's")
        out["strength"] = (chosen["side"], "none" if at is None else float(at["intensity"]), _is_slow(clips))
    return out


def load_sets(folder):
    """{(name, sha256): [(comparison, a, b), ...]} for the set files in a folder, or a `Picks` for a set of the drafts together."""
    found = {}
    if not folder.is_dir():
        return found
    for path in sorted(folder.glob("*.json")):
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
                entry["picks"] = _picks_of(raw["picks"], held)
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


class Tally:
    def __init__(self, key, comps):
        self.key = key
        self.on_hand = comps is not None
        self.made = comps if isinstance(comps, Picks) else None  # of a set of the drafts together
        self.picks, self.levels, self.slow = Counter(), Counter(), Counter()
        self.labels = {}  # the file's place in the folder -> its label, only to say that two are alike
        self.after_slow = 0  # strengths whose first question was counted apart
        self.asked = []  # its first questions, for the bars, which are worked out by substance over every set
        self.pairs = {c: (a, b) for c, a, b in comps} if comps and not self.made else {}
        self.sittings = 0
        self.basis = Counter()
        self.unrated = Counter()
        self.counts = {}  # comparison -> {"a": n, "b": n, "none": n} then per basis
        self.by_basis = {}  # (comparison, outcome) -> Counter(basis)
        self.comments = []

    def conflicts(self, entry):
        if self.on_hand:
            return False
        return any(c in self.pairs and self.pairs[c] != p for c, p in entry["pairs"].items())

    def add(self, entry):
        if entry["basis"] in UNRATED:
            self.unrated[entry["basis"]] += 1
            return
        self.sittings += 1
        self.basis[entry["basis"]] += 1
        if "picks" in entry:
            side, slow = entry["picks"]["which"]
            if slow:
                self.slow["which"] += 1
            else:
                self.picks[side] += 1
            if "strength" in entry["picks"]:
                side, level, slow = entry["picks"]["strength"]
                if slow:
                    self.slow["strength"] += 1
                elif side == "s1":
                    self.levels[level] += 1
                    self.after_slow += entry["picks"]["which"][1]
        for comp, pair in entry["pairs"].items():
            self.pairs.setdefault(comp, pair)
        for comp, vote in entry["votes"].items():
            if vote is not None:
                self.counts.setdefault(comp, Counter())[vote] += 1
                self.by_basis.setdefault((comp, vote), Counter())[entry["basis"]] += 1
        if entry["comment"]:
            self.comments.append(entry["comment"])


class Asked:
    """One first question that was answered, for the bars: which substance, by whom and whether the own draft was picked."""

    def __init__(self, entry, made, top, place):
        side, self.slow = entry["picks"]["which"]
        self.substance, self.own, self.set, self.basis = made.substance, side == "s1", entry["key"], entry["basis"]
        self.none = side == "none"
        self.new = top.get("seen_page") == "no"
        code = top.get("code")
        self.code = code.get("sha256") if isinstance(code, dict) and re.fullmatch(r"[0-9a-f]{64}", str(code.get("sha256"))) else None
        self.place = place  # the file's place in the folder: it names nobody


def bars_of(asked):
    """The verdict of some questions: from how many files, how many questions, by substance, how many picked the own draft and how many
    none, the two bars and the word."""
    counts = Counter(q.substance for q in asked)
    own, none, files = sum(q.own for q in asked), sum(q.none for q in asked), len({q.place for q in asked})
    numbers = list(counts.values())
    word = verdict(own, numbers)
    if files < FILES_FROM:
        word = TOO_FEW
    elif word == "not told apart" and 2 * none > len(asked) - own:
        word = MOSTLY_NONE
    return {"files": files, "questions": len(asked), "own": own, "none": none,
            "by_substance": {name: [sum(q.own for q in asked if q.substance == name), counts[name]] for name in sorted(counts)},
            "told_apart_from": told_from(numbers), "not_told_apart_to": not_told_to(numbers), "verdict": word}


def may_be_split(asked):
    """Whether these questions may be told apart by `basis` in what is committed: every basis given was given in SPLIT_FROM files or more."""
    return all(n >= SPLIT_FROM for n in Counter(basis for basis, _ in {(q.basis, q.place) for q in asked}).values())


def groups_of(asked):
    """The two groups of the questions no clip of which was slow, each with its verdict and that of memory alone. The second gives its
    figures by substance only for those that `may_be_split`, and may be committed only where every substance of the group may: from the
    figures of the group and of the other substances the last one's could be worked out."""
    out = []
    for new, who in GROUPS:
        mine = [q for q in asked if q.new == new and not q.slow]
        if not mine:
            continue
        memory = bars_of([q for q in mine if q.basis == "memory"]) if any(q.basis == "memory" for q in mine) else None
        may = {name: may_be_split([q for q in mine if q.substance == name]) for name in {q.substance for q in mine}}
        if memory:
            memory["by_substance"] = {name: figures for name, figures in memory["by_substance"].items() if may[name]}
        out.append({"who": who, "all": bars_of(mine), "memory": memory, "commit_memory": all(may.values())})
    return out


def split_of(tally, asked):
    """The split of a set's sittings by `basis`, or None. For a set of drafts it is withheld where that of any part of the same substance's
    files would be: a group's, another set's, or that of the questions counted apart as slow. A small one could be had by subtraction."""
    if tally.made:
        parts = {}
        for q in asked:
            if q.substance == tally.made.substance:
                parts.setdefault((q.set, q.new, q.slow), []).append(q)
        if not all(may_be_split(part) for part in parts.values()) or any(not g["commit_memory"] for g in groups_of(asked) if tally.made.substance in g["all"]["by_substance"]):
            return None
    return split_text(tally.basis)


def alike_of(tallies):
    """A line for each label that two files or more have, without the label: one person may have sat twice."""
    places = {}
    for tally in tallies.values():
        for place, label in tally.labels.items():
            places.setdefault(label, set()).add(place)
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


def split_text(cells):
    """'memory 5, read-or-watched 6' where every non-empty cell holds SPLIT_FROM or more, else None."""
    shown = {b: n for b, n in cells.items() if n}
    if shown and all(n >= SPLIT_FROM for n in shown.values()):
        return {b: shown[b] for b in RATED if b in shown}
    return None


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


def count(folder, sets_folder):
    """Reads a folder. Returns (set-aside lines, files total, tallies)."""
    sets_index = load_sets(sets_folder)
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
        label = top.get("label")
        for entry in entries:
            tally = tallies.get(entry["key"])
            if tally is None:
                tally = tallies[entry["key"]] = Tally(entry["key"], sets_index.get(entry["key"]))
            tally.add(entry)
            if "picks" in entry:
                tally.asked.append(Asked(entry, tally.made, top, number))
            if isinstance(label, str) and label.strip():
                tally.labels[number] = label.strip().casefold()
    return aside, len(files), tallies


def render(aside, total, tallies, with_comments=False):
    lines = [f"{line} {NOT_COMMITTED}" for line in aside]
    lines.append(f"files: {total} .json, {total - len(aside)} counted, {len(aside)} set aside")
    for name in sorted({k[0] for k in tallies}):
        n = sum(1 for k in tallies if k[0] == name)
        if n > 1:
            lines.append(f"set {shown(name)} is handed in under {n} different sha256 and each is counted apart")
    asked = [q for t in tallies.values() for q in t.asked]
    for key in sorted(tallies):
        t = tallies[key]
        lines.append("")
        lines.append(f"set {shown(key[0])} (sha256 {shown(key[1])[:12]})")
        if not t.on_hand:
            lines.append("  the set's own file is not on hand: sides are as the trials have them, the lower number first, unchecked")
        head = f"  sittings: {t.sittings}"
        split = split_of(t, asked)
        if split:
            head += " (" + ", ".join(f"{b} {n}" for b, n in split.items()) + ")"
        lines.append(head)
        if t.unrated:
            lines.append("  not counted as sittings: " + ", ".join(f"{b.replace('-', ' ')} {t.unrated[b]}" for b in UNRATED if t.unrated[b]))
        if t.made and t.sittings:
            others = [s for s in sorted(t.made.sides, key=natural) if s != "s1"]
            lines.append(f"  picked its own draft {t.picks['s1']} of {t.picks.total()}; " + ", ".join(f"{t.made.sides[s]} {t.picks[s]}" for s in others) + f", none of them {t.picks['none']}")
            if t.levels:
                lines.append("  its own draft is closest at: " + ", ".join(f"{'cannot tell' if v == 'none' else v} {t.levels[v]}" for v in sorted(t.levels, key=str)) + (f" ({t.after_slow} of them after a first question that was counted apart)" if t.after_slow else ""))
            if t.slow:
                lines.append(f"  counted apart, with a clip drawn at under half its frames: the first question {t.slow['which']}, the strengths {t.slow['strength']}")
        for comp in sorted(t.pairs, key=natural):
            a, b = t.pairs[comp]
            c = t.counts.get(comp, Counter())
            novote = t.sittings - c["a"] - c["b"] - c["none"]
            parts = []
            for word, label in (("a", f"chose a ({shown(a)})"), ("b", f"chose b ({shown(b)})"), ("none", "saw no difference")):
                text = f"{label} {c[word]}"
                s = split_text(t.by_basis.get((comp, word), Counter()))
                if s:
                    text += " [" + ", ".join(f"{x} {y}" for x, y in s.items()) + "]"
                parts.append(text)
            lines.append(f"  {shown(comp)}: " + ", ".join(parts) + f", no vote {novote}")
            win = preferred(a, b, c)
            if win:
                lines.append(f"    preferred: {shown(win[0])}, {win[1]} of {win[2]}, p = {win[3]}")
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
        slow = [q for q in asked if q.slow]
        lines.append(f"all substances together: {len(slow)} of {len(asked)} first questions, in {len({q.place for q in slow})} files, had a clip drawn at under half its frames and are in no line below")
    for group in groups_of(asked):
        lines.append(f"{group['who']}: {bars_text(group['all'])}")
        if group["memory"]:
            keep = "" if group["commit_memory"] else f" [for the owner's eyes: not to be committed, since some basis was given for a substance in fewer than {SPLIT_FROM} files]"
            lines.append(f"  from their own memory alone: {bars_text(group['memory'])}{keep}")
    lines.append("")
    lines.append(SITTINGS_NOT_PEOPLE)
    return lines


def bars_text(bars):
    high, low = bars["told_apart_from"], bars["not_told_apart_to"]
    said = f"told apart from {high}" if high is not None else "no number says told apart"
    said += f", not told apart at {low} or fewer" if low is not None else ", no number says not told apart"
    each = "; by substance: " + ", ".join(f"{name} {own} of {n}" for name, (own, n) in bars["by_substance"].items()) if bars["by_substance"] else ""
    return f"the draft of the substance asked about was picked {bars['own']} of {bars['questions']} times, none of them {bars['none']}, from {bars['files']} files ({said}): {bars['verdict']}{each}"


def preferred(a, b, c):
    n = c["a"] + c["b"]
    k = max(c["a"], c["b"])
    p = sign_test_p(k, n)
    if p >= ALPHA:
        return None
    side = a if c["a"] > c["b"] else b
    return side, k, n, f"{p:.4f}" if p >= 0.0001 else "< 0.0001"


def as_json(aside, total, tallies):
    sets = []
    asked = [q for t in tallies.values() for q in t.asked]
    for key in sorted(tallies):
        t = tallies[key]
        comps = []
        for comp in sorted(t.pairs, key=natural):
            a, b = t.pairs[comp]
            c = t.counts.get(comp, Counter())
            row = {"comparison": shown(comp), "a": shown(a), "b": shown(b), "chose_a": c["a"], "chose_b": c["b"], "no_difference": c["none"],
                   "no_vote": t.sittings - c["a"] - c["b"] - c["none"]}
            win = preferred(a, b, c)
            row["preferred"] = None if not win else {"side": shown(win[0]), "k": win[1], "n": win[2], "p": sign_test_p(win[1], win[2])}
            for word, field in (("a", "chose_a"), ("b", "chose_b"), ("none", "no_difference")):
                row[field + "_by_basis"] = split_text(t.by_basis.get((comp, word), Counter()))
            comps.append(row)
        sets.append({"set": shown(key[0]), "set_sha256": shown(key[1]), "set_file_on_hand": t.on_hand, "sittings": t.sittings,
                     "sittings_by_basis": split_of(t, asked), "skipped": t.unrated["skipped"], "withdrawn": t.unrated["withdrawn"],
                     "not_reached": t.unrated["not-reached"], "comparisons": comps})
        if t.made:
            sets[-1].update(substance=t.made.substance, picked={t.made.sides.get(s, s): t.picks[s] for s in [*sorted(t.made.sides, key=natural), "none"]},
                            own_draft=t.made.sides["s1"], closest_at={str(v): n for v, n in sorted(t.levels.items(), key=str)}, slow={q: t.slow[q] for q in ("which", "strength")}, closest_at_after_slow=t.after_slow)
    # The line for memory alone is left out where it is not to be committed: this file is the one that may be.
    together = [{"who": g["who"], "all": g["all"], "memory": g["memory"] if g["commit_memory"] else None} for g in groups_of(asked)]
    return {"files": total, "set_aside": len(aside), "note": SITTINGS_NOT_PEOPLE, "sets": sets, "together": together}


def main(argv=None):
    ap = argparse.ArgumentParser(description="Counts the rating files handed in. Prints counts only.")
    ap.add_argument("folder", nargs="?", default=str(ROOT / "out" / "ratings"), help="the folder of rating files (out/ratings/)")
    ap.add_argument("--sets", default=str(ROOT / "web" / "rate" / "sets"), help="the folder of set files (web/rate/sets/)")
    ap.add_argument("--comments", action="store_true", help="also print the raters' comments, for reading on your own screen; they are never to be committed")
    ap.add_argument("--json", metavar="FILE", help="write the counts as JSON (no label, comment, sitting string or file name)")
    args = ap.parse_args(argv)
    folder = Path(args.folder)
    if not folder.is_dir():
        print("the folder of rating files does not exist", file=sys.stderr)
        return 2
    aside, total, tallies = count(folder, Path(args.sets))
    print("\n".join(render(aside, total, tallies, args.comments)))
    others = sum(1 for p in folder.iterdir() if not (p.is_file() and p.suffix == ".json"))
    if others:
        print(f"{others} other files passed over")
    if args.json:
        Path(args.json).write_text(json.dumps(as_json(aside, total, tallies), indent=2) + "\n", encoding="utf8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
