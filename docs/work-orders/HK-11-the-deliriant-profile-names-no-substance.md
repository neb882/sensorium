# HK-11: the deliriant profile is "Deliriants" and names no substance

> **Status 2026-12-05:** written by the main session. Read by a reader, whose findings are written in. Done 2026-12-06: parts A and B by two
> builders (`docs/reports/HK-11a.md`, `docs/reports/HK-11b.md`), part C by the main session.
> **2026-12-05:** for two builders at once, part A and part B, on files that do not overlap. The main session does
> part C after both are merged.

**Branches:** `hk-11a` and `hk-11b`, each from the commit this order is on.

**Why.** The owner's word of 2026-12-05: take the second name out of the project and call the profile "deliriants", because
naming actual substances seems harmful for this class. Asked how far, the owner chose: name neither of the two
substances the profile was named for, and change everything in the tree, dated records and file names included, so
that a search of the repository finds neither name. Git's history keeps the old names and is not rewritten.

The main session's reading, which the owner may overrule: the reason holds for every deliriant, so no deliriant
substance, plant or brand is named in the tree. The other four profiles keep their substances' names.

Today 149 tracked text files hold one of the two names or the short form of the first (counted with the search under
"The check"), and file names hold them too (a search of the file names for the two names and the short form): 21 numbered drafts, the page's
draft, a rating set and its folder, a test file, pictures in four report folders and two exchange files. Seven files
hold one of the other names.

## The words

| Today | After |
|---|---|
| the old id in an id or a file name (the draft, the numbered drafts, the rating set, the page's test file) | `deliriants` in the same place (`deliriants-draft`, `deliriants-31`, `deliriants-1`, `draft-deliriants.test.mjs`) |
| the old variable names (in `web/tests/sound-page.test.mjs` and in paths of `docs/reports/AU-13.md`) | `deliriants8`, `deliriants16` |
| the two names joined ("the first name and the second name", "the first name or the second name", the short form with the second name, and the like), as the profile's or the class's name | "deliriants" |
| either name alone, or the short form, where a sentence speaks of the profile | "the deliriant profile", "the deliriant draft" |
| either name alone where a sentence reports what a source says of that one substance | "one deliriant" or "another deliriant", or the sentence rewritten for the class |
| the page's button `Deliriant` (`web/app.js`, `LABELS`) | `Deliriants` |
| the rating set's `substance`, the two names joined | "deliriants", in lower case as the other four are |

The other names that go, wherever they stand: the other names, which are held in `tests/test_rules.py` (nine more: three alkaloids, a brand, a plant family and its plural, a tree, and two medicines). Class words stay:
deliriant, anticholinergic, delirium.

A sentence must still read as a sentence after the change, and a record must still say what happened. Replace ids
and paths by rule. Read every changed line of prose: do not run one blind replacement over it.

**The check** (both parts use it on their own files). The words are held in `tests/test_rules.py` (part C), which
reads every tracked path and text file. Until it is merged, the search is the two names, the short form and the other
names, case-blind, over the files (`git grep -I -i -n -E`) and over the file names (`git ls-files | grep -i -E`). The
short form counts only where no letter stands on either side of it, so `headphones`, `readPhoto` and `dphi` are not
names, and an old variable name that began with it is one.

## Part A: the live files (branch `hk-11a`)

A's files: everything under `web/`, `tests/`, `.github/`, `docs/drafts/`, `docs/images/`, and `README.md`,
`docs/RATING.md`, `docs/TESTS.md`, `docs/SOUND.md`, `docs/reports/WB-44.md` and `docs/reports/WB-44/`. Nothing else.

1. **The profile and its files, first.** `web/profiles/deliriants-draft.json` becomes
   `web/profiles/deliriants-draft.json` with `name` `deliriants-draft` (`web/lib/profile.js` line 265 holds a
   profile's name to its file's name). Its `about` opens "Deliriants, a working draft, built on ..." and is otherwise
   unchanged. `web/profiles/index.json`. `LABELS` in `web/app.js`. The 21 numbered drafts under `docs/drafts/`: file
   names, each file's `name` and `about`, and `docs/drafts/README.md` (five lines and the names in its table). Every
   test and tool that reads one by path or by name: `tests/test_auditory_hallucination.py`,
   `test_auditory_misinterpretation.py`, `test_auditory_suppression.py`, `tests/test_ci.py`, and under `web/tests/`
   `draft-deliriants.test.mjs` (renamed), `sound.test.mjs`, `sound-page.test.mjs`, `sound-recorded.test.mjs`,
   `sound-misinterpretation.test.mjs`, `acuity.test.mjs`, `come-up.test.mjs`, `save-video.test.mjs`, `savetools.mjs`,
   `test-clip.test.mjs`, `transformations.test.mjs`, `measure_test_clip.mjs`, `rate-frames.test.mjs`, `make_set.py`;
   the comment in `web/lib/save-video.js`. `.github/workflows/test.yml` line 247 (the set's name in the `rate-count`
   matrix: this one line of the workflow, nothing else).
   No figure of the profile changes. A render seeds from effect names, not from the profile's name
   (`sensorium/render.py` line 172), so every frame is the same: show it with one frame of the page at 0.5 and at 1
   before and after, equal by bytes or within 1 level.
2. **A link or a memory made before today: no change to the page.** A link that names a profile the page does not
   have opens with the one-line message "The settings in this page's address were not used: this page has no profile
   named ..." (`web/app.js` line 1214; held by `web/tests/keep-settings.test.mjs` lines 185 to 206). A remembered
   name it does not have goes to the first listed profile, with no message (`applyRemembered`; held by
   `web/tests/comfort.test.mjs` lines 403 to 430). Both are enough, and the old id is not kept in the page's code to
   map it. Say in the report that you saw both tests pass, and write no new one.
3. **The rating set, after step 1** (the set's second side is read from `docs/drafts/deliriants-1.json`,
   `make_set.py` line 173). The old set's id becomes `deliriants-1`: the row of `SETS` in `web/tests/make_set.py`, the
   set file, its folder and the profile copies in it, `web/rate/sets/index.json`, the table in `docs/RATING.md`. The
   copies' bytes change with the names, so the set is made again as `docs/RATING.md` and `docs/reports/WB-44.md` say
   (`uv run web/tests/make_set.py --set deliriants-1`, `node web/tests/page_figures.mjs deliriants-1 FIGURES.json
   --sheet docs/reports/WB-44/deliriants-1-sheet.jpg`, `uv run web/tests/make_set.py --set deliriants-1 --page
   FIGURES.json`). The figures should equal the old set's within the agreement the tools already hold: give each old
   and new figure in the report.
4. **The rating page's sentences.** The row's legend is the set's `substance` as written (`web/rate.js` line 531),
   so it reads "deliriants". It also goes into "Which of the two is closer to what you remember or know of
   deliriants?" (`rate.html` line 60), "Your comments on deliriants" (`rate.js` line 290) and "Next: deliriants"
   (line 322), which read well. One does not: "deliriants could not be prepared and is left out." (line 581). Reword
   that sentence for every set so that it reads with a plural too ("The clips for NAME could not be prepared and are
   left out."), and change the test that holds its words. Change nothing else of the rating page.
   `web/tests/rate-page.test.mjs` holds none of the names and another builder (HK-10) is splitting it: do not touch
   it unless that sentence's test is in it, and then say exactly which lines, before and after.
5. **Pictures.** Take again the rating page's first screens (`node web/tests/shoot_rate.mjs docs/reports/WB-44
   real`; `first-390x844.jpg` shows the old legend) and the README's two pictures (`docs/images/page.jpg` and
   `phone.jpg`, with `tools/readme_screenshots.mjs`; `page.jpg` shows the button). Mend the README's alt text (lines
   25 and 34) and line 30. Rename `docs/reports/WB-44/deliriants-1-sheet.jpg` by making it again in step 3, and mend
   `docs/reports/WB-44.md`'s words and links. Look at every picture you take and say what it shows.
6. **Checks.** "The check" over A's files and the file names under them finds nothing. The quick tests of
   `CLAUDE.md`, `tests/test_ci.py`, `tests/test_make_set.py`, `tests/test_count_ratings.py`,
   `tests/test_file_sizes.py`, the three sound tests of step 1, and every browser test file you touched, here. CI on
   your head, the whole run, with the `rate-count` jobs for `deliriants-1`: read its conclusion and head SHA
   yourself. A failed job is not run again. `docs/reports/HK-11a.md` (it names nothing): what changed by kind and
   count, the frames of step 1, the set's figures before and after, the pictures, anything undone or uncertain.

## Part B: the records and the sources (branch `hk-11b`)

B's files: `docs/reports/` but `WB-44.md` and `WB-44/`, `docs/work-orders/`, `docs/exchange/`, `docs/research/`,
`docs/references/`, `docs/LOG.md`, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/SUBSTANCES.md`, `docs/REFERENCES.md`,
`docs/EXCHANGE.md` and any other document under `docs/` that part A does not name. Nothing else. Where a record
names a file that part A moves, write the new path by the table's rule: the file will be there when both are merged.

1. **The sources (`docs/SUBSTANCES.md`, line 5 and lines 148 to 216).** The section becomes "Deliriants". It reports
   what the sources say of the class:
   - the table's two substance columns become one, "as the sources name it", which keeps an effect that either
     column held; the "Deliriant page" and "Built here" columns stay;
   - the bullet on the differences between the two (lines 195 to 200) goes, or is kept as differences inside the
     class with no name;
   - a claim sourced to a page or paper on one substance keeps its standing word (described) and says its source in
     words that name nothing: "a PsychonautWiki page on one deliriant, read 2026-12-02", "a review of one deliriant's
     alkaloids on Europe PMC". An identifier that holds no name (PMC12574776) stays, so a reader can still find the
     paper. The section says once, near its top, that since 2026-12-05 the sources on single substances are
     described and not named or linked, by the owner's word, and that the class's own pages are still linked;
   - **the named dose ranges (lines 203 to 206).** With no substance named, the deliriant profile's slider is tied
     to no dose range: say that its slider is the come-up, as the profile's `about` says, and that the standing of
     every figure is guessed. Keep no amount, as before. Nothing outside this section ties the profile to a range.
2. **Addresses and titles that hold a name.** A web address or a quoted title that holds one of the names is not
   kept. Eleven address lines in six files hold one, over five addresses: `docs/REFERENCES.md` line 821 (video 15,
   whose only address it is), `docs/references/more-references.md`, `docs/exchange/013-*` (request and reply),
   `docs/exchange/031-find-more-reference-videos.reply.md`, `docs/research/sound/report.md`, and
   `docs/SUBSTANCES.md` line 152 (step 1). `docs/references/batch-2-descriptions-part-1-2026-12-01.txt` and the
   research notes hold names in their words. An entry keeps its maker's credit, its length, what it shows, and where
   it is found in words ("on the Effect Index's replications pages, under the maker's name"). A title becomes a
   description in our words. This is a decided exception to `CLAUDE.md`'s "Videos are linked": the main session
   writes it into the rule (part C). **List every address and title taken out in the report,** by the file and line
   it stood on and by a short hash of the address (`printf %s ADDRESS | sha256sum | cut -c1-12`), not by its text,
   so the main session can find it in git's history and the owner can overrule. An address that holds no name stays.
3. **The records.** Every other mention in B's files, by the table: `docs/LOG.md`, `docs/PLAN.md`,
   `docs/PROGRESS.json` (keep its shape: `indent=2`, `ensure_ascii=False`, a final newline; `tests/test_progress.py`
   must pass), the reports, the old orders, the exchange files (requests, and replies written by another model:
   change the words all the same), the research notes. File names change with `git mv` (the two exchange files, the
   pictures below), and every mention of a moved file changes with it.
4. **Pictures.** A picture cannot be searched.
   - Rename, since only the file name holds a name: `docs/reports/AU-12/deliriants-14-at-*.jpg` (three plain
     frames), `docs/reports/lane-drafts/deliriants-10-and-11.jpg`. Check each one's links.
   - Remove the picture of the page in `docs/reports/WB-24/`, whose file name held the old id, (an old interface with the profile's old `about` on
     screen) and put where the report showed it: "A picture stood here until 2026-12-05; it showed a name the
     project no longer uses."
   - Look for the rest: among the reports that mention the profile, open every picture the report links that shows
     the page with a profile chosen or its Tune list open, or a sheet or strip with a label (`docs/reports/WB-36/`,
     `WB-33`, `WB-26`, `WB-27`, `HK-05`, `DR-05`, `DR-07`, `FX-38a`, `FX-38b`, `look-room`, `WB-37` are the likely
     ones; the reader did not open them). List each picture you opened with what words it shows. One that shows a
     name is removed with the line above. Keep `tests/large_files.json` true.
5. **This order,** as the last step: change its own mentions as the table says (paths to the new paths, the words to
   "the first name", "the second name", "the short form" and "the other names"), and the search of "The check" to
   say that the words are held in `tests/test_rules.py`.
6. **Checks.** "The check" over B's files and the file names under them finds nothing. `tests/test_readme.py`,
   `tests/test_rules.py`, `tests/test_progress.py`, `tests/test_file_sizes.py` pass. CI on your head: read its
   conclusion and head SHA yourself (a branch of documents only runs the document tests; a moved picture under
   `docs/reports/` is a document). `docs/reports/HK-11b.md` (it names nothing): what changed by kind and count, the
   addresses and titles taken out, the pictures opened, renamed and removed, anything undone or uncertain.

## Part C: the main session, after both are merged

- **The test that holds it (`tests/test_rules.py`).** No file's path and no text file's content holds one of the
  names, in any case, over the listing and the text files that the file's other tests already read (lines 10 to 43,
  untracked files included). The short form is matched with no letter on either side of it. The test builds each word from
  pieces, so that the test file does not hold them, with a comment that says why. Seen to fail with a name put back
  in a document and in a file name. `docs/TESTS.md` line 138.
- **`CLAUDE.md`:** lines 12 and 53, and a rule after "No dosing or usage content": the deliriant profile is
  "Deliriants"; no file and no file name holds the name of a deliriant substance, plant or brand; a source or a
  reference on a single one, or whose address or title holds a name, is described and credited in words and not named
  or linked, which is the one exception to "Videos are linked"; the owner's word of 2026-12-05 and its reason; git's
  history keeps the names used before that day.
- **`docs/PROGRESS.json`,** `decisions_in_force`: the owner's decision and the main session's wider reading.
  **`docs/LOG.md`:** a dated line.

## Not in this order

- Any figure of any profile, any effect, any sound.
- The other four profiles' names.
- Git's history: no rebase, no force-push, no rewriting.
- `CLAUDE.md`, for either builder.
