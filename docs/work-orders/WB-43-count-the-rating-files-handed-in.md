# WB-43: a tool that counts the rating files handed in, and a test that keeps them out of the repository

> **Status 2026-12-05:** written by the main session. Not read by a reader yet. Not started.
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

1. **`tools/count_ratings.py`**, run as `uv run tools/count_ratings.py [FOLDER]` (`out/ratings/` when none is given).
   It reads every `.json` file of the folder and prints, for each set (by `set` and `set_sha256`; two files with one
   name and different sha256 are different sets and are counted apart, with a line that says so):
   - how many sittings, and how many of each `basis`, with `skipped` and `not-reached` counted apart from sittings;
   - for each comparison: sittings that chose `a`, that chose `b`, that saw no difference, and that gave no vote.
   **One vote a comparison a sitting,** worked out as `docs/RATING.md` says and stated at the top of the tool:
   - a comparison is shown twice for each scene with the sides swapped. A scene's pair answered with the same side
     both times is that side; "none" both times is no difference; anything else is no vote for that scene;
   - the sitting's vote for the comparison is the side its scenes agree on. Scenes that disagree (one side each, or a
     side and no difference) give no vote; scenes with no vote are passed over; all scenes "no difference" is no
     difference. If this reading of `docs/RATING.md` is not the only one, keep to it and say so in the report;
   - a trial that is missing (a clip left out, `refused`) leaves its scene with no vote.
   - `a` and `b` are the set's comparison's sides by id (`s1`, `s2`): the tool reads the set's own file from
     `web/rate/sets/` when it is there, to say which id is `a`; when it is not, it prints the ids as the trials have
     them, lower id first.
   - `basis` is split only where a cell has 5 or more sittings (`docs/RATING.md`); else the split is left out.
   - where a comparison's counts reach `docs/RATING.md`'s bar ("Preferred": a two-sided sign test under 0.05 across
     sittings that voted for a side), the tool says so; it says nothing else about what a count means.
2. **What it never prints or writes:** a `label`, a `comment`, a `sitting` string, a file's name or path, or anything
   else a rater typed. With `--comments` it prints the comments alone, in no order that follows the files, under
   each set, for the main session to read on its own screen: the tool's help says they are not to be committed.
3. **Files it sets aside,** with one line each that names no file (by position: "file 3 of 7"): not JSON, not
   `kind` `sensorium-rating`, a `format` it does not know, a second file with a `sitting` already read (handed in
   twice), and a rated entry whose trials name a comparison or side the set does not have.
4. **`--json FILE`** writes the same counts as JSON, with no label, comment, sitting string or file name, for
   committing under `docs/ratings/` later. Do not create that folder.
5. **A test that refuses a ratings file in the repository:** in `tests/test_rules.py`, every tracked `.json` file is
   read and none may have `kind` `sensorium-rating`. It must fail when such a file is added to the index (show it,
   then take the file out). The rating page's own tests make such files only in memory or under a temporary folder:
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

- Tests, with files of both formats built in the test from the short test set `web/tests/rate-set-24.json`'s own comparisons and
  scenes, each failing without what it tests:
  - a sitting that chose `a` in both showings of both scenes counts one for `a`; swapped answers count no vote; the
    cases of rule 1 one by one;
  - a format 2 file with one rated, one skipped and one not-reached substance;
  - a file handed in twice is counted once;
  - the split by `basis` shows at 5 sittings in a cell and not at 4;
  - no label, comment, sitting string or file name is in what the tool prints or in its `--json` file, for a file
    that holds a label and a comment made of words found nowhere else; `--comments` prints the comment and still no
    label;
  - a file of a format not known is set aside with its line.
- The quick tests of `CLAUDE.md`, and CI on your head, the whole run: read its conclusion and its head SHA yourself.
  A failed job is not run again.
- `docs/reports/WB-43.md`: what was built, the tool's whole output for a made-up folder of six files, each test and
  what fails it, the reading of "one vote a comparison" you kept to, and anything left undone or uncertain.
