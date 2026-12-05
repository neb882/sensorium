# HK-11: the deliriant profile is "Deliriants" and names no substance

> **Status 2026-12-05:** written by the main session. Not read by a reader yet. Not started.
> **2026-12-05:** for a builder.

**Branch:** `hk-11`, from the commit this order is on.

**Why.** The owner's word of 2026-12-05: take datura out of the project and call the profile "deliriants", because
naming actual substances seems harmful for this class. Asked how far, the owner chose: name neither of the two
substances the profile was named for, and change everything in the tree, dated records and file names included, so
that a search of the repository finds neither name. Git's history keeps the old names and is not rewritten.

The main session's reading, which the owner may overrule: the reason holds for every deliriant, so no deliriant
substance, plant or brand is named in the tree. The other four profiles keep their substances' names.

Today the two names and the short form of the first are in about 190 tracked files and about 820 lines
(`git grep -i -c -e datura -e diphenhydramine -e dph`, where `dph` also matches `readPhoto` and one sound file's
bytes, which are not names). About 125 of the files are dated records: `docs/reports/` 73, `docs/work-orders/` 30,
`docs/exchange/` 22. File names hold them too (`git ls-files | grep -i -e datura -e dph`): 21 numbered drafts, the
page's draft, a rating set and its folder, a test file, pictures in three report folders and two exchange files.

## The words

| Today | After |
|---|---|
| `dph-datura` in an id or a file name (`dph-datura-draft`, `dph-datura-31`, `dph-datura-1`, `draft-dph-datura.test.mjs`) | `deliriants` (`deliriants-draft`, `deliriants-31`, `deliriants-1`, `draft-deliriants.test.mjs`) |
| "diphenhydramine and datura", "diphenhydramine or datura", "DPH / Datura" and the like, as the profile's or the class's name | "deliriants" |
| either name alone, or DPH, where a sentence speaks of the profile | "the deliriant profile", "the deliriant draft" |
| either name alone where a sentence reports what a source says of that one substance | "one deliriant" or "another deliriant", or the sentence rewritten for the class (see "The sources") |
| the page's button `Deliriant` (`web/app.js`, `LABELS`) | `Deliriants` |
| the rating set's `substance`, "diphenhydramine or datura" (`web/tests/make_set.py`, the set file) | "deliriants" |

The other names that go, wherever they stand (13 files hold one or more today): scopolamine, atropine, hyoscyamine,
Benadryl, belladonna, nightshade, brugmansia, dimenhydrinate, benzydamine, and jimsonweed if it turns up. Class words
stay: deliriant, anticholinergic, delirium.

A sentence must still read as a sentence after the change, and a record must still say what happened. Do not run one
blind replacement over prose: replace ids and paths by rule, and read every changed line of prose.

## Do

1. **The profile and its files.** `web/profiles/dph-datura-draft.json` becomes `web/profiles/deliriants-draft.json`
   with `name` `deliriants-draft`; its `about` opens "Deliriants, a working draft, built on ..." and is otherwise
   unchanged. No figure of the profile changes: the render of every frame is the same before and after (show it: one
   frame of the page at 0.5 and at 1 before and after, equal by bytes or within 1 level, with the seed held).
   `web/profiles/index.json`, `LABELS` in `web/app.js`, the 21 numbered drafts under `docs/drafts/` (file names and
   each file's `name` and `about`), every test that reads one by path (`tests/test_auditory_hallucination.py`,
   `test_auditory_misinterpretation.py`, `test_auditory_suppression.py`, `tests/test_ci.py`, the files under
   `web/tests/`), `.github/workflows/test.yml` line 247 (the set's name in the `rate-count` matrix: this one line of
   the workflow, nothing else).
2. **A link or a memory made before today.** Find what the page does with a link, or with what it remembers
   (`MEMORY` in `web/app.js`), that names the old profile. The old id is not kept in the page's code to map it. If the
   page already falls back to its first profile for a name it does not know, that is enough: say so, and hold it with
   a test that opens such a link under a made-up unknown name. If it shows an error or breaks, stop and report.
3. **The rating set.** `dph-datura-1` becomes `deliriants-1`: the row of `SETS` in `web/tests/make_set.py`, the set
   file, its folder and the profile copies in it, `web/rate/sets/index.json`. The copies' bytes change with the names,
   so the set is made again as `docs/RATING.md` and `docs/reports/WB-44.md` say (`uv run web/tests/make_set.py --set
   deliriants-1`, `node web/tests/page_figures.mjs deliriants-1 FIGURES.json --sheet SHEET.jpg`, `uv run
   web/tests/make_set.py --set deliriants-1 --page FIGURES.json`). The figures should equal the old set's within the
   agreement the tools already hold: say each old and new figure in the report. The rating page's row for the set
   reads "Deliriants" (or as the other rows are cased), and its skip line still reads as a sentence: say what it
   reads, with a picture of the first screen at 390 by 844.
4. **The sources (`docs/SUBSTANCES.md`, lines 5 and 148 to about 210).** The section becomes "Deliriants". It reports
   what the sources say of the class:
   - the table's two substance columns become one, "as the sources name it", which keeps an effect that either
     column held; the "Deliriant page" and "Built here" columns stay;
   - the paragraph on the differences between the two goes, or is kept as differences inside the class with no name;
   - a claim sourced to a page or paper on one substance keeps its standing word (described) and says its source in
     words that name nothing: "a PsychonautWiki page on one deliriant, read 2026-12-02", "a review of one deliriant's
     alkaloids on Europe PMC". The section says once, near its top, that since 2026-12-05 the sources on single
     substances are described and not named or linked, by the owner's word, and that the class's own pages are still
     linked;
   - **the named dose ranges.** The section ties the slider to the five named ranges of one substance's page (about
     line 205). With no substance named, the deliriant profile's slider is tied to no dose range: say that its
     slider is the come-up, as the profile's `about` says, and that the standing of every figure is guessed. Keep no
     amount, as before.
5. **Addresses and titles that hold a name.** A web address or a quoted title that holds one of the names is not kept
   (`docs/REFERENCES.md` line 821, `docs/references/more-references.md` lines 52 to 58 and 102,
   `docs/references/batch-2-descriptions-part-1-2026-12-01.txt`, the research notes, `docs/exchange/013-*`). The entry
   keeps its maker's credit, its length, what it shows, and where it is found in words ("on the Effect Index's
   replications pages, under the maker's name"). A title becomes a description in our words. **List every address
   and title taken out in the report,** by the file and line it stood on and by a short hash of the address (`printf
   %s ADDRESS | sha256sum | cut -c1-12`), not by its text, so the main session can find it in git's history and the
   owner can overrule. An address that holds no name stays as it is.
6. **The records.** `docs/LOG.md`, `docs/PLAN.md`, `docs/PROGRESS.json` (keep its shape: `indent=2`,
   `ensure_ascii=False`, a final newline), `docs/reports/`, `docs/work-orders/`, `docs/exchange/` (requests, and
   replies written by another model: change the words all the same), `docs/research/`, `docs/SOUND.md`,
   `docs/RATING.md`, `docs/TESTS.md`, `web/README.md`, `README.md` line 30, `CLAUDE.md` lines 12 and 53, comments in
   `web/lib/save-video.js` and the tests. File names change with `git mv`, and every mention of a moved file changes
   with it (the pictures a report shows must still be shown: check each moved picture's links).
7. **Pictures that show a name.** A picture cannot be searched. Look at every tracked picture that could show the
   words: screenshots of the page with the deliriant profile chosen (its `about` is on screen), the rating page's
   first screens (`docs/reports/WB-44/` and any other that shows the five rows), sheets and strips with a label that
   names a draft (`uv run sensorium inspect --label`), the README's grid if it is labelled. List each in the report
   with what it shows. Take again the ones that are cheap to take again (the rating page's first screens, a page
   screenshot). Remove a picture that cannot be taken again, and put in its place in the report that showed it one
   line: "A picture stood here until 2026-12-05; it showed a name the project no longer uses." Keep
   `tests/large_files.json` true.
8. **This order.** As the last step, change this order's own mentions as the table says (paths to the new paths, the
   words to "the first name", "the second name" and "the short form"), so that it passes the test of step 9.
9. **The test that holds it (`tests/test_rules.py`).** No tracked file's path and no tracked text file's content
   holds one of the names, in any case: the two the profile was named for, the short form as a word of its own or
   before a hyphen (not inside `readPhoto`), and the others of "The words". The test builds each word from pieces, so
   that the test file does not hold them, with a comment that says why. Files that are not text (pictures, sound) are
   skipped for content and held for their path. See it fail with a name put back in one document and in one file
   name, and pass without.
10. **`CLAUDE.md`'s rule.** After the rule "No dosing or usage content", add:
    "- **No deliriant is named.** The deliriant profile is "Deliriants". No file and no file name holds the name of a
    deliriant substance, plant or brand, and a source on a single one is described in words and not named or linked
    (`tests/test_rules.py`). [The owner's word of 2026-12-05: naming actual substances seems harmful for this class.
    Git's history keeps the names used before that day.]"
    Change lines 12 and 53 to say "deliriants". Change nothing else in `CLAUDE.md`.
11. **`docs/PROGRESS.json`.** Add to `decisions_in_force`, in the shape of its neighbours: the owner's decision of
    2026-12-05 as the rule above words it, and the main session's reading that it covers every deliriant name, which
    the owner may overrule. Add one dated line to `docs/LOG.md` under "## 2026-12-05, the day (the main session)",
    with the time read from `date -u +%H:%M`, that says the names were replaced through the tree, records included,
    on the owner's word.

## Not in this order

- Any figure of any profile, any effect, any sound.
- The other four profiles' names.
- Git's history: no rebase, no force-push, no rewriting.
- `web/tests/rate-page.test.mjs` beyond the lines that hold a name: another builder (HK-10) is splitting that file
  into several on its own branch, and the main session will carry your lines over when it merges. Say in the report
  exactly which lines of that file you changed, before and after.

## Files

Named in "Do". `web/effects.json` is not touched (it holds no name; if `tests/test_web_manifest.py` says otherwise,
write it with its command and say so).

## Checks

- `git grep -i -e NAME` for each name of "The words" and `git ls-files | grep -i` for each: nothing, apart from
  `readPhoto` and the bytes of `web/sounds/voices/poe-alone.flac` for the short form.
- The page draws the deliriant draft as before (step 1), a link under an unknown name opens (step 2), the rating
  page shows five rows and the set passes its own checks (step 3; `RATE_COUNT` jobs in CI for `deliriants-1`).
- The quick tests of `CLAUDE.md`, `tests/test_ci.py`, `tests/test_make_set.py`, `tests/test_count_ratings.py`,
  `tests/test_file_sizes.py`, and every browser test file you touched, here. CI on your head, the whole run: read its
  conclusion and its head SHA yourself. A failed job is not run again.
- `docs/reports/HK-11.md`: what changed by kind and count, the addresses and titles taken out (step 5), the pictures
  looked at, taken again and removed (step 7), the set's figures before and after, what an old link does, the lines of
  `rate-page.test.mjs`, and anything left undone or uncertain. The report itself names nothing.
