# WB-44: rating sets for DMT and for diphenhydramine and datura, whose drafts only the page draws

> **Status 2026-12-05:** written by the main session. Not read by a reader yet. Not started.
> **2026-12-05:** the owner's ask: "can we make rating sets for all the profiles?" WB-42 made three. For a builder.

**Branch:** `wb-44`, from the commit this order is on, which must hold WB-42 (`web/rate/sets/index.json` lists
`ketamine-2`, `psilocybin-1` and `lsd-1`).

**Why.** `dmt-draft` names `transformations` and `geometry`, and `dph-datura-draft` names `projections` and
`apparitions`. Those four are prototypes: only the page draws them (`web/prototypes.json`; `uv run sensorium check`
says "page only"). A set as WB-42 makes it rests on the Python three times, and each fails for such a draft:

- **The figures on record.** `make_set.py` counts every side with the Python (`python_count`), and the page leaves out
  a clip whose count has no Python figure (`countClip`, `web/lib/sitting.js`: `!python` gives `'disagrees'`).
- **The seeds.** `make_set.py` calls `noise_seed.run` on each side's profile, and the profile loader refuses a
  prototype there.
- **The parity frame.** It is the Python's render through the set's first side.

Read `docs/RATING.md` whole, `web/README.md` ("The rating page"), `docs/reports/WB-42.md` and
`docs/work-orders/WB-42-rating-sets-for-every-profile.md` first.

## The two sets

Every set has the five sides and four comparisons of `docs/RATING.md`, "What is compared first".

| Set | `substance` (shown to the rater) | `s1` and `s4` | `s2` | `s5` |
|---|---|---|---|---|
| `dmt-1` | DMT | `dmt-draft` | `docs/drafts/dmt-1.json` | `lsd-draft` |
| `dph-datura-1` | diphenhydramine or datura | `dph-datura-draft` | `docs/drafts/dph-datura-1.json` | `ketamine-draft` |

`docs/drafts/dmt-1.json` and `docs/drafts/dph-datura-1.json` pass `check` with no prototype (looked at on 2026-12-05),
so `s2`, `s3` and `s5` are drawn by the Python as in WB-42. Only `s1` and `s4` are page only.

## What to build

### 1. A side only the page draws

A side is **page only** when its profile, after its `without` list, names an effect of `web/prototypes.json`.

- **In the set file.** `python[scene][side]` holds a figure only for a side the Python draws. A new top-level
  `page[scene][side]` holds `{ "output": ..., "input": ... }` for each page-only side: the count of the clip as the test
  browser drew it when the set was made (step 3). A set with no page-only side has no `page`, and the three sets on
  record do not change by a byte.
- **Seeds.** `seeds[side]` stays one entry for each effect of the side's profile, in the profile's order. For a
  page-only profile, get the seeds from the Python on the profile with the prototypes taken out, and put `null` back
  at each prototype's place. (In `dmt-draft`, `transformations` is at 10 and `visual-noise` at 11, so a list with no
  `null` put back would give the noise's seed to the wrong effect.) Say in the report how each of the four prototypes
  takes its random numbers in the page when its entry is `null`, and show that a page-only clip counted twice gives
  the same figures.
- **`without` and seeds.** `sideProfile` filters a profile's effects by `without`, and nothing filters the seeds with
  them (no set has used `without` yet). Add one function in `web/lib/sitting.js` that gives a side's seeds filtered by
  the same list, by position, and use it wherever a side's seeds are read (`countClip`, `parityOf`, and `play` in
  `web/rate.js`).
- **The parity frame.** `parity` may hold `without`, a list of effect names taken out of the side for this frame
  only. For the two sets it is the profile's prototypes, so the frame is the Python's render of `rise` at 6 seconds
  through `s1` with the prototypes out, and `parityOf` draws the same (the profile and its seeds filtered alike).
  The frame is `web/rate/sets/NAME/parity.png` as in WB-42. A reader measured the two at 235,542 and 149,708 bytes:
  each must be under 400,000.

### 2. What a sitting does with a page-only clip

`countClip` returns `refused` and two new fields, `record` (`'python'`, `'page'` or `null`) and `differs`:

| The set holds for the clip | `record` | `refused` | `differs` |
|---|---|---|---|
| a Python figure | `'python'` | `'disagrees'` when the count is more than `AGREE` from it, as today | `false` |
| no Python figure, a `page` figure | `'page'` | never | `true` when the count is more than `AGREE` from it |
| neither | `null` | `'disagrees'` | `false` |

A page-only clip is shown whatever its count. [There is no Python render to hold it to: the page is the only drawing
of it. A count far from the record says the rater's device draws the clip otherwise than the test browser did, which
the file should say and the sitting should not hide.]

**The saved file.** A rated entry gains `differs`, a list, after `refused`: one `{ "scene", "side", "counted",
"record" }` for each clip whose `differs` is true (`counted` the device's figure, `record` the set's), empty when
there is none. It is in every rated entry. `format` stays 2: no file of format 2 has reached anyone but the tests.
`tools/count_ratings.py` already passes over `differs` (WB-43): check that it does with a list that is not empty, and
add that case to `tests/test_count_ratings.py`.

The page's words do not change. The end screen says nothing of `differs`.

### 3. Making a set with a page-only side

`make_set.py` cannot count a page-only side. Build the second step as a tool of the tests, and write both steps in
`web/README.md` and at the top of `make_set.py`:

1. `uv run web/tests/make_set.py --set NAME` writes the set, its copies and its parity frame, with `python` figures
   for the sides the Python draws, and no `page`.
2. A new tool (`web/tests/page_figures.mjs`, or a name you choose) opens the test browser, counts each page-only side
   of the set in both scenes with `countClip`, and gives the figures to `make_set.py`, which writes them into the set
   as `page`. The set's file is always written by `make_set.py`'s own writer, so that its bytes do not depend on which
   tool wrote last. Step 2 must not run the Python renders of step 1 again.

`SETS` in `make_set.py` gets the two rows. Make and commit both sets, and add them to `web/rate/sets/index.json` after
the three, in the table's order.

A set made twice has the same bytes: show it for one of the two at 24 frames, both steps.

### 4. The tests and CI

- `sceneTests` (`web/tests/ratetools.mjs`) runs `rate_frames.py render` for every side, which refuses a prototype.
  For a page-only side it holds the page's count to `set.page[scene][side]` within `AGREE` and its `refused` to
  `null`, and compares no frame with the Python. For the other sides nothing changes. The `slow` order (line 120)
  names profiles of the first sets: make it right for these.
- `rate-frames.test.mjs` loops over the listed sets and holds each parity frame within 2 levels: it must pass for
  the two new sets, through `parity.without`.
- `rate-count` (`.github/workflows/test.yml`) gets the two sets in its matrix, and `tests/test_ci.py` holds the list
  as today. The step has 20 minutes and the job 30. `lsd-1` took 15 minutes 49 seconds. If a new set's job does not
  end in its time, split that set's two scenes into two jobs (the two scenes are two test files already) and say so;
  do not raise a time limit and do not thin what is counted. Change nothing else in the workflow, and no action's
  version.
- **If CI's runner counts a page-only clip more than `AGREE` from the figure made on the shared machine,** give both
  figures in the report, leave that set out of `index.json` and the matrix, and go on with the other: loosen nothing.
- **If the page cannot draw a draft in the rating page at all** (a prototype that needs something the counting
  context does not have): say what, leave that set out, and go on with the other.

## Words

- The page shows no profile's name, draft number, effect name or intensity, as today. The real-first-screen test of
  `rate-page.test.mjs` must pass with five sets; the substance words are the rows' legends.
- No amount of anything, on the page or in a document.
- Every figure of every profile is a guess that nobody has rated: say so where a document lists the sets.

## Not in this order

- Any change to a profile, to an effect, or to what a trial asks.
- A Python version of a prototype.
- A link to the rating page from the main page.

## Files

`web/lib/sitting.js`, `web/rate.js`; `web/rate/sets/` (the two sets, their folders, `index.json`);
`web/tests/make_set.py`, the new tool, `ratetools.mjs`, `rate_frames.py` only if it must know a page-only side,
`rate-page.test.mjs`, `rate-frames.test.mjs`, `rate-refuse.test.mjs`, `rate-count-rise.test.mjs`,
`rate-count-across.test.mjs`; `.github/workflows/test.yml` (the `rate-count` job only), `tests/test_ci.py`,
`tests/test_count_ratings.py`; `tests/large_files.json` only if a file over 400,000 bytes cannot be avoided (say why);
`docs/RATING.md` ("What is compared first", "The file a sitting saves", "A set keeps its own profiles", "Flashing",
"What waits"), `web/README.md` ("The rating page"), `tools/README.md` if the tool's words on `differs` change,
`docs/TESTS.md`'s rows; `docs/reports/WB-44.md`. Do not edit a profile, a file of `docs/drafts/`, the three sets on
record, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.

## Checks

- Page tests on short sets made in the tests, each failing without what it tests:
  - a set with a page-only side (a made-up effect registered in the page, as `flashingSet` in `rate-page.test.mjs`
    does, with a `page` figure and no `python` figure): its clip is shown, `refused` is empty and `differs` is empty
    when the count is the record; with the record changed by 1 the clip is still shown and `differs` lists it with
    both figures;
  - a side with neither figure is left out as `'disagrees'`;
  - a side with `without`: the seeds reach the effects they belong to (a profile of two effects that take seeds, the
    first taken out: the second draws with its own seed, shown by the frame's bytes against the same profile written
    without the first effect);
  - `parity.without`: the frame the page draws leaves those effects out;
  - `differs` is in every rated entry of a saved file, after `refused`.
- `rate-count` passes for every listed set in CI. Say in the report how long each job took.
- The existing rating tests pass, changed only where this order changed what they test, each change with a sentence
  in the report.
- The quick tests of `CLAUDE.md`, and CI on your head, the whole run: read its conclusion and its head SHA yourself.
  A failed job is not run again.
- Pictures for the main session to look at, in `docs/reports/WB-44/`, JPEG under 400,000 bytes each: the first screen
  with five substances at 1280 by 800 and at 390 by 844; and for each of the two sets one sheet of all five sides at
  6 seconds of `rise`, each tile labelled with its side, **drawn by the page** (the Python cannot draw `s1` and `s4`),
  beside the set's parity frame.
- `docs/reports/WB-44.md`: what was built, each set's figures on record in a table (`python` and `page`, and the
  page's as CI counted it), the flash count of each clip (a DMT clip may be over 3 a second: say which are), each
  test and what fails it, how long each step of making a set took, and anything left undone or uncertain.
