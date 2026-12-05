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
"""

import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RATED = ("memory", "read-or-watched", "rather-not-say")
UNRATED = ("skipped", "not-reached")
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


def load_sets(folder):
    """{(name, sha256): [(comparison, a, b), ...]} for the set files in a folder."""
    found = {}
    if not folder.is_dir():
        return found
    for path in sorted(folder.glob("*.json")):
        try:
            raw = path.read_bytes()
            data = json.loads(raw)
            name = data["name"]
            comps = [(str(c["id"]), str(c["a"]), str(c["b"])) for c in data["comparisons"]]
        except (OSError, ValueError, KeyError, TypeError):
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
    elif fmt == 2:
        raw_entries = top.get("sets")
        if not isinstance(raw_entries, list):
            raise SetAside("format 2 with no list of sets")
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
            trials = raw.get("trials")
            if not isinstance(trials, list):
                raise SetAside("a rated entry with no trials")
            set_comps = None
            if key in sets_index:
                set_comps = {c: (a, b) for c, a, b in sets_index[key]}
            entry["votes"], entry["pairs"] = _vote_of(trials, set_comps)
            comment = raw.get("comment") if fmt == 2 else None
            if isinstance(comment, str) and comment.strip():
                entry["comment"] = comment.strip()
        out.append(entry)
    return out


class Tally:
    def __init__(self, key, comps):
        self.key = key
        self.on_hand = comps is not None
        self.pairs = {c: (a, b) for c, a, b in comps} if comps else {}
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
        for comp, pair in entry["pairs"].items():
            self.pairs.setdefault(comp, pair)
        for comp, vote in entry["votes"].items():
            if vote is not None:
                self.counts.setdefault(comp, Counter())[vote] += 1
                self.by_basis.setdefault((comp, vote), Counter())[entry["basis"]] += 1
        if entry["comment"]:
            self.comments.append(entry["comment"])


def split_text(cells):
    """'memory 5, read-or-watched 6' where every non-empty cell holds SPLIT_FROM or more, else None."""
    shown = {b: n for b, n in cells.items() if n}
    if shown and all(n >= SPLIT_FROM for n in shown.values()):
        return {b: shown[b] for b in RATED if b in shown}
    return None


def count(folder, sets_folder):
    """Reads a folder. Returns (set-aside lines, files total, tallies)."""
    sets_index = load_sets(sets_folder)
    files = sorted(p for p in folder.glob("*.json") if p.is_file())
    aside, tallies, sittings = [], {}, set()
    for number, path in enumerate(files, 1):
        where = f"file {number} of {len(files)}"
        try:
            try:
                top = json.loads(path.read_bytes())
            except (ValueError, OSError):
                raise SetAside("not JSON")
            if not isinstance(top, dict) or top.get("kind") != "sensorium-rating":
                raise SetAside("not a sensorium rating file")
            if top.get("format") not in (1, 2):
                raise SetAside("a format this tool does not know")
            sitting = top.get("sitting")
            if not isinstance(sitting, str) or not sitting:
                raise SetAside("no sitting string")
            if sitting in sittings:
                raise SetAside("handed in twice, a sitting already read")
            entries = entries_of(top, sets_index)
            for entry in entries:
                tally = tallies.get(entry["key"])
                if tally and tally.conflicts(entry):
                    raise SetAside("the sides of a comparison differ from an earlier file's")
        except SetAside as why:
            aside.append(f"{where} set aside: {why}")
            continue
        sittings.add(sitting)
        for entry in entries:
            tally = tallies.get(entry["key"])
            if tally is None:
                tally = tallies[entry["key"]] = Tally(entry["key"], sets_index.get(entry["key"]))
            tally.add(entry)
    return aside, len(files), tallies


def render(aside, total, tallies, with_comments=False):
    lines = list(aside)
    lines.append(f"files: {total} .json, {total - len(aside)} counted, {len(aside)} set aside")
    for name in sorted({k[0] for k in tallies}):
        n = sum(1 for k in tallies if k[0] == name)
        if n > 1:
            lines.append(f"set {name} is handed in under {n} different sha256 and each is counted apart")
    for key in sorted(tallies):
        t = tallies[key]
        lines.append("")
        lines.append(f"set {key[0]} (sha256 {key[1][:12]})")
        if not t.on_hand:
            lines.append("  the set's own file is not on hand: sides are as the trials have them, the lower number first, unchecked")
        head = f"  sittings: {t.sittings}"
        split = split_text(t.basis)
        if split:
            head += " (" + ", ".join(f"{b} {n}" for b, n in split.items()) + ")"
        lines.append(head)
        if t.unrated:
            lines.append("  not counted as sittings: " + ", ".join(f"{b.replace('-', ' ')} {t.unrated[b]}" for b in UNRATED if t.unrated[b]))
        for comp in sorted(t.pairs, key=natural):
            a, b = t.pairs[comp]
            c = t.counts.get(comp, Counter())
            novote = t.sittings - c["a"] - c["b"] - c["none"]
            parts = []
            for word, label in (("a", f"chose a ({a})"), ("b", f"chose b ({b})"), ("none", "saw no difference")):
                text = f"{label} {c[word]}"
                s = split_text(t.by_basis.get((comp, word), Counter()))
                if s:
                    text += " [" + ", ".join(f"{x} {y}" for x, y in s.items()) + "]"
                parts.append(text)
            lines.append(f"  {comp}: " + ", ".join(parts) + f", no vote {novote}")
            win = preferred(a, b, c)
            if win:
                lines.append(f"    preferred: {win[0]}, {win[1]} of {win[2]}, p = {win[3]}")
        if with_comments and t.comments:
            lines.append("  comments (read on your own screen; not to be committed):")
            for text in sorted(t.comments):
                lines.append("    - " + text.replace("\n", "\n      "))
    lines.append("")
    lines.append(SITTINGS_NOT_PEOPLE)
    return lines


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
    for key in sorted(tallies):
        t = tallies[key]
        comps = []
        for comp in sorted(t.pairs, key=natural):
            a, b = t.pairs[comp]
            c = t.counts.get(comp, Counter())
            row = {"comparison": comp, "a": a, "b": b, "chose_a": c["a"], "chose_b": c["b"], "no_difference": c["none"],
                   "no_vote": t.sittings - c["a"] - c["b"] - c["none"]}
            win = preferred(a, b, c)
            row["preferred"] = None if not win else {"side": win[0], "k": win[1], "n": win[2], "p": sign_test_p(win[1], win[2])}
            for word, field in (("a", "chose_a"), ("b", "chose_b"), ("none", "no_difference")):
                row[field + "_by_basis"] = split_text(t.by_basis.get((comp, word), Counter()))
            comps.append(row)
        sets.append({"set": key[0], "set_sha256": key[1], "set_file_on_hand": t.on_hand, "sittings": t.sittings,
                     "sittings_by_basis": split_text(t.basis), "skipped": t.unrated["skipped"],
                     "not_reached": t.unrated["not-reached"], "comparisons": comps})
    return {"files": total, "set_aside": len(aside), "note": SITTINGS_NOT_PEOPLE, "sets": sets}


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
    if args.json:
        Path(args.json).write_text(json.dumps(as_json(aside, total, tallies), indent=2) + "\n", encoding="utf8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
