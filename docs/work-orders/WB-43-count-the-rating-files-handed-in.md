# WB-43: a tool that counts the rating files handed in, and a test that keeps them out of the repository

> **Status 2026-12-05:** written by the main session. Read by a reader, whose findings are written in. Not started.
> **2026-12-05:** the owner's word: "any rating system would be someone sending the ratings to me, to give to you".
> For a builder. Python only; it touches no file of the page.

**Branch:** `wb-43`, from the commit this order is on.

**Why.** A rater saves a file from the rating page and sends it to the owner, who gives it to the main session.
`docs/RATING.md`, "Putting files together", says what happens next and ends "None of this is built yet": the files go
under `out/ratings/`, which git ignores; a tool reduces each sitting to one vote a comparison and prints the counts;
only the counts are committed; a test refuses a ratings file in the repository. Read `docs/RATING.md` whole first, and
`docs/work-orders/WB-41-a-rater-skips-a-substance-they-do-not-know.md`, "The saved file", for format 2.

## The two formats

- **Format 1** (what the page saves today, `sittingFile()` in `web/rate.js` about line 327): one substance. Top:
  `kind` (`"sensorium-rating"`), `format` 1, `set`, `set_sha256`, `sitting`, `order_seed`, `basis`, `label`, `parity`,
  `shown_size`, `refused`, `trials`. Each trial: `comparison`, `scene`, `left`, `right`, `answer` (`"left"`, `"right"`
  or `"none"`), `chosen` (the side's id, or `null`), `close` (1 to 4 or `null`), `ms`, `plays`, `rate`, `damped`,
  `counted`.
- **Format 2** (WB-41, being built): top `kind`, `format` 2, `sitting`, `label`, `shown_size`, and `sets`, a list.
  Each entry has `set`, `set_sha256` and `basis`. A rated one (`basis` `memory`, `read-or-watched` or
  `rather-not-say`) also has `order_seed`, `parity`, `refused`, `trials` as above and `comment` (text or `null`). One
  with `basis` `skipped` or `not-reached` has nothing else. WB-42 may add `flashing` (`"as-made"` or `"reduced"`) at
  the top and a list `differs` in a rated entry: read both where they are and do not fail where they are not.

A format 1 file is read as one rated substance with no comment. A rated substance of a file is one **sitting** for
the counts.

## What to build

1. **`tools/count_ratings.py`**, run from the repository's root as `uv run python tools/count_ratings.py [FOLDER]`
   (`out/ratings/` when none is given; `tools/README.md` writes its commands so). It reads every `.json` file directly
   in the folder, in the order of their names, and passes over other files and folders inside it. It prints, for each
   set (by `set` and `set_sha256`; two files with one name and different sha256 are different sets and are counted
   apart, with a line that says so):
   - how many sittings, and how many of each `basis`, with `skipped` and `not-reached` counted apart from sittings;
   - for each comparison: sittings that chose `a`, that chose `b`, that saw no difference, and that gave no vote;
   - one line that says sittings are counted and not people: one rater's two sittings count twice.
2. **One vote a comparison a sitting.** `trialsFor` (`web/rate.js` lines 60 to 75) shows each comparison twice for
   each scene, the sides swapped, so a comparison has four trials over two scenes. State the rule at the top of the
   tool:
   - A trial's choice is its `chosen` (a side's id), or no difference when `answer` is `"none"` and `chosen` is
     `null`. A trial whose `answer` is `"left"` and `chosen` is not its `left` (or the same for right), or whose
     `answer` is none of the three words, makes the file one to set aside.
   - A scene's two showings with the same side chosen both times is that side. No difference both times is no
     difference. Anything else is a scene that disagrees with itself.
   - A scene with fewer than two showings in the file (a clip left out, `refused`) is passed over. A scene with more
     than two showings, or two with the same side on the left, makes the file one to set aside.
   - The sitting's vote for the comparison: if any scene disagrees with itself, no vote (`docs/RATING.md`,
     "Blinding": answered differently gives no vote). Else if every scene left gives the same side, that side; if
     every scene left gives no difference, no difference; if the scenes differ from one another, no vote; if no scene
     is left, no vote.
3. **Which side is `a`.** `--sets FOLDER` (`web/rate/sets/` when not given) says where set files are. A set file is
   used only when its `name` is the entry's `set` and the sha256 of its bytes is the entry's `set_sha256`
   (`web/lib/sitting.js` line 74 takes it so). With the set's file, `a` and `b` are its comparison's, and a rated
   entry whose trials name a comparison or a side the set does not have makes the file one to set aside. Without it,
   the tool prints one line that says the set's own file is not on hand, takes the ids as the trials have them, the
   lower number first (`s2` before `s10`), and makes no such check.
4. **The bar.** For each comparison the tool works out the exact two-sided sign test over the sittings that voted
   for a side (no difference and no vote are left out of n), over all sittings and not by `basis`. Where p is under
   0.05 it prints "preferred: SIDE, k of n, p = ..." (`docs/RATING.md`, "What a result lets a document say"); else
   nothing. It works p out, and holds no table. It says nothing else about what a count means: whether an effect is
   "rated" needs people counted, which the tool cannot do.
5. **`basis` is split** only where a cell has 5 or more sittings (`docs/RATING.md`); else the split is left out.
6. **What it never prints or writes:** a `label`, a `comment`, a `sitting` string, a file's name or path, or anything
   else a rater typed. With `--comments` it prints the comments alone under each set, in the order of their own text
   and not of the files, for the main session to read on its own screen: the tool's help says they are not to be
   committed.
7. **Files it sets aside,** with one line each that names no file ("file 3 of 7", by the order of the names, counting
   every `.json` file of the folder): not JSON; not `kind` `sensorium-rating`; a `format` it does not know; no
   `sitting` string; a second file with a `sitting` already read (handed in twice: in format 2 one `sitting` covers
   every entry of the file); and the cases of rules 2 and 3. An entry of `skipped` or `not-reached` needs no `trials`,
   and `comment`, `flashing` and `differs` may be absent.
8. **`--json FILE`** writes the same counts as JSON, with no label, comment, sitting string or file name, for
   committing under `docs/ratings/` later. Do not create that folder.
9. **A test that refuses a ratings file in the repository:** in `tests/test_rules.py`, every `.json` file that git
   tracks or would track (`git ls-files --cached --others --exclude-standard`, as the file's other tests list files,
   lines 40 and 87) is read, and none may have `kind` `sensorium-rating` at its top. A file that is not JSON or whose
   top is not an object is passed over. Put the check in a function that takes a folder, and show it fails on a
   made-up folder under `tmp_path`: write no such file into the repository, even for a moment. The rating page's own tests make such files only in memory or under a temporary folder:
   check, and say.

## Not in this order

- Any change to the page, to a set, or to `docs/RATING.md` (WB-41 is rewriting its "Putting files together"; the main
  session brings that section up to date when this merges). Write how the tool is used in `tools/README.md`.
- Any real rating: none has been handed in. Test with files made in the tests.

## Files

`tools/count_ratings.py`, `tests/test_count_ratings.py` (new), `tests/test_rules.py`, `tools/README.md`,
`docs/TESTS.md`'s rows, `docs/reports/WB-43.md`. Do not edit `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json`,
`docs/LOG.md` or `docs/RATING.md`.

## Checks

- Tests in `tests/test_count_ratings.py`, which loads the tool by its path as `tests/test_dream_mix.py` line 15 loads
  one, and runs it once as a command. Files of both formats are built in the tests from the short test set
  `web/tests/rate-set-24.json` (given to the tool with `--sets`) and from one made-up set in which a comparison's `b`
  has the lower id. Each test fails without what it tests:
  - rule 2 case by case: the same side in all four trials; one scene that disagrees with itself; scenes that
    differ; no difference throughout; a side and no difference; one scene left out; no scene left;
  - `a` is the set's `a` where `b` has the lower id; without the set's file the lower number comes first and the
    line says so; a set file of another sha256 is not used;
  - a format 2 file with one rated, one skipped and one not-reached substance;
  - a file handed in twice is counted once; a file with no `sitting` is set aside;
  - the split by `basis` shows at 5 sittings in a cell and not at 4;
  - the bar: 6 of 6 prints "preferred", 5 of 6 does not, 8 of 9 does, 5 of 5 does not;
  - no label, comment, sitting string or file name is in what the tool prints or in its `--json` file, for a file
    that holds a label and a comment made of words found nowhere else; `--comments` prints the comment and still no
    label;
  - each kind of file of rule 7 is set aside with its line.
  Made-up labels and comments hold no name, address or path that could be a real one.
- The quick tests of `CLAUDE.md`, and CI on your head, the whole run: read its conclusion and its head SHA yourself.
  A failed job is not run again.
- `docs/reports/WB-43.md`: what was built, the tool's whole output for a made-up folder of six files, each test and
  what fails it, the reading of "one vote a comparison" you kept to, and anything left undone or uncertain.
