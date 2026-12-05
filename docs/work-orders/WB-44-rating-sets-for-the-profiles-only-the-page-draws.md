# WB-44: rating sets for DMT and for diphenhydramine and datura, whose drafts only the page draws

> **Status 2026-12-05:** written by the main session. Read by a reader, whose findings are written in. Not started.
> **2026-12-05:** the owner's ask: "can we make rating sets for all the profiles?" WB-42 made three. For a builder.

**Branch:** `wb-44`, from the commit this order is on, which must hold WB-42 (`web/rate/sets/index.json` lists
`ketamine-2`, `psilocybin-1` and `lsd-1`).

**Why.** `dmt-draft` names `transformations` and `geometry`, and `dph-datura-draft` names `projections` and
`apparitions`. Those four are prototypes: only the page draws them (`web/prototypes.json`; `uv run sensorium check`
says "page only"). The profile loader takes such a file and sets the prototypes aside (`sensorium/profile.py`, line
165); `render()` is what refuses it (`sensorium/render.py`, lines 23 to 27 and 66). A set as WB-42 makes it rests on
the Python's render in four places of `make_set.py`, and each fails for such a draft: `noise_seed.run` (the seeds),
`python_count` (the figures on record), `parity_frame`, and `write_profile`, which hands the profile's own file to the
other three. In the page, `countClip` leaves out a clip that has no Python figure (`web/lib/sitting.js`, line 155).

Read `docs/RATING.md` whole, `web/README.md` ("The rating page"), `docs/reports/WB-42.md` and
`docs/work-orders/WB-42-rating-sets-for-every-profile.md` first.

## The two sets

Every set has the five sides and four comparisons of `docs/RATING.md`, "What is compared first".

| Set | `substance` (shown to the rater) | `s1` and `s4` | `s2` | `s5` |
|---|---|---|---|---|
| `dmt-1` | DMT | `dmt-draft` | `docs/drafts/dmt-1.json` | `lsd-draft` |
| `dph-datura-1` | diphenhydramine or datura | `dph-datura-draft` | `docs/drafts/dph-datura-1.json` | `ketamine-draft` |

`docs/drafts/dmt-1.json` and `docs/drafts/dph-datura-1.json` pass `check` with no prototype, so `s2`, `s3` and `s5`
are drawn by the Python as in WB-42. Only `s1` and `s4` are page only.

The reader found that the rating page's counting context can draw all four prototypes: they need no texture file,
depth or sound, each has `flicker: false`, and each takes its random numbers only from its seed (`grainHash`). No test
has yet drawn them through `createCounting` for 288 frames: your step 2 is the first proof.

## What to build

### 1. A side only the page draws

A side is **page only** when its profile, after its `without` list, names an effect of `web/prototypes.json`.

- **In the set file.** `python[scene][side]` holds a figure only for a side the Python draws. A new top-level
  `page[scene][side]` holds `{ "output": ..., "input": ... }` for each page-only side: the count of the clip as the test
  browser drew it when the set was made (step 3). Every side of every scene of a listed set has one of the two, and
  never both. A set with no page-only side has no `page`, and the three sets on record do not change by a byte.
- **Seeds are by position in the side's whole profile.** `seeds[side]` has one entry for each effect of the profile
  as its file has it, in the file's order, whatever is taken out. For a side with effects taken out (prototypes, or
  its `without` list), `make_set.py` gets the seeds from `noise_seed` on the reduced profile and puts `null` back at
  the place of each effect taken out. `make_set.py` does the same for a side's `without` (today it leaves that list
  short; no set has used `without`, and the three sets on record, all with `without` empty, do not change).
  - The seeds are those the reduced profile gets. They are not what a Python render of the whole profile would
    give, since the renderer's stream is keyed by an effect's position (`sensorium/render.py`, lines 90 to 94), and
    no such render exists. The reader ran it: reduced `dmt-draft` gives
    `[null, null, null, null, 1451572927, 1212405350, null, null, 337590164, null, 1529799115, null, null]`, and with
    `null` put back at 10 (`transformations`) and 14 (`geometry`) the seed 1529799115 sits at 11, `visual-noise`. In
    `dph-datura-draft`, `projections` is at 1 and `apparitions` at 7.
  - A `null` at a prototype's place gives the page's own seed for that place (`defaultSeed`, `web/lib/render.js`,
    line 79), the same on every run. Show in the report that a page-only clip counted twice gives the same figures.
- **One list of what is taken out, used for the profile and the seeds alike.** Give `sideProfile` a fourth
  argument, a list of further effect names to take out beside the side's own `without`, and add `sideSeeds(set, side,
  profiles, without = [])`, which gives the side's seeds with the entries at the same places taken out. Use the pair
  wherever a side is drawn: `countClip`, `parityOf`, and `play` in `web/rate.js`. A seeds list that is not of the
  profile's whole length is refused with a `SittingError`.
- **The parity frame.** `parity` may hold `without`, a list of effect names taken out of the side for this frame
  only, in the profile's order. For the two sets it is the profile's prototypes: the frame is the Python's render of
  `rise` at 6 seconds through `s1` with the prototypes out (rendered from the reduced file), and `parityOf` draws the
  same through `sideProfile` and `sideSeeds` with `parity.without`. The frame is `web/rate/sets/NAME/parity.png` as in
  WB-42 and must be under 400,000 bytes (an earlier reader measured about 236,000 and 150,000).

### 2. What a sitting does with a page-only clip

`countClip` returns `refused` and three new fields: `record` (`'python'`, `'page'` or `null`), `recorded` (the set's
`output` figure for the clip, or `null`) and `differs`. Only `output` is compared, as today, and in today's form, which
a count that is not a number fails: `!(Math.abs(output - recorded) <= AGREE)`.

| The set holds for the clip | `record` | `refused` | `differs` |
|---|---|---|---|
| a Python figure | `'python'` | `'disagrees'` when the count is not within `AGREE` of it, as today | `false` |
| no Python figure, a `page` figure | `'page'` | never | `true` when the count is not within `AGREE` of it |
| neither | `null` | `'disagrees'` | `false` |

A page-only clip is shown whatever its count. [There is no Python render to hold it to: the page is the only drawing
of it. A count far from the record says the rater's device draws the clip otherwise than the test browser did, which
the file should say and the sitting should not hide.]

**The saved file.** A rated entry gains `differs`, a list, after `refused`: one `{ "scene", "side", "counted",
"record" }` for each clip whose `differs` is true (`counted` the device's `output`, `record` the set's), empty when
there is none. It is in every rated entry and in no skipped or not-reached one. In `web/rate.js` it is kept as
`refused` is (reset where a part starts, about line 455; copied where a part ends, about line 299; written after
`refused`, about line 412). `RATED_FIELDS` in `rate-page.test.mjs` (line 18) takes `'differs'` after `'refused'`.
`format` stays 2: no file of format 2 has reached anyone but the tests. `tools/count_ratings.py` reads only `set`,
`set_sha256`, `basis`, `trials` and `comment` of an entry: add a case to `tests/test_count_ratings.py` with a
`differs` list that is not empty.

The page's words do not change, and the end screen says nothing of `differs`.

### 3. Making a set with a page-only side

Two steps, both written in `web/README.md` and at the top of `make_set.py`:

1. `uv run web/tests/make_set.py --set NAME` writes the set, its copies and its parity frame. For a page-only side it
   writes the reduced profile to its work folder (as `write_profile` does for `without`), runs `noise_seed` on that,
   puts the `null`s back, makes no Python count, and writes no `python` figure and no `page`.
2. A new tool of the tests (`web/tests/page_figures.mjs`, or a name you choose) opens the test browser, reads the set
   through `loadSet` (so step 1's copies and parity frame must be there), counts each page-only side in both scenes
   with `countClip`, prints each clip's time, and writes the figures to a JSON file. Then
   `uv run web/tests/make_set.py --set NAME --page FILE` reads the set's file as step 1 left it, adds `page` from the
   figures, and writes it through the same writer step 1 uses. It runs no Python render. It refuses figures that do
   not cover exactly the set's page-only sides in both scenes. It writes each figure as a number with a decimal
   point, as the `python` figures are written.

`SETS` in `make_set.py` gets the two rows. Make and commit both sets, and add them to `web/rate/sets/index.json` after
the three, in the table's order.

A set made twice has the same bytes: show it for one of the two at 24 frames, both steps.

### 4. The tests and CI

- **`sceneTests`** (`web/tests/ratetools.mjs`). Its `before` queues `rate_frames.py render` for every side (lines 122
  to 126), which fails for a prototype: queue none for a page-only side. For such a side the test holds the page's
  `output` and `input` to `set.page[scene][side]` within `AGREE`, `record` to `'page'`, `differs` to `false` and
  `refused` to `null`, and compares no frame with the Python. For the other sides nothing changes. The `slow` order
  (line 120) names profiles of the first sets: key it on what is slow in the Python (an effect with memory), not on
  names.
- **`rate-frames.test.mjs`**, line 90, reads `set.python[scene][side].output` for every side of every listed set and
  would throw: it must hold that every side of every scene has a figure in `python` or in `page`, and not in both.
  Its parity test must pass for the two new sets through `parity.without`.
- **The real-first-screen test** (`rate-page.test.mjs`, about lines 826 to 851) builds its banned words from
  `web/effects.json`, which has no prototype: add each prototype's name (`web/prototypes.json`) and title (its
  module's `title`, as `web/lib/prototypes.js` reads it) for the sets that use it.
- **CI: one job a set and a scene.** A reader's estimate for a DMT set is 8 to 12 minutes a scene, with both scenes
  on one runner today, and the step has 20 minutes. So `rate-count` gets a second axis for every set:

  ```yaml
      matrix:
        set: [ketamine-2, psilocybin-1, lsd-1, dmt-1, dph-datura-1]
        scene: [rise, across]
  ```

  and its step runs `node --test web/tests/rate-count-${{ matrix.scene }}.test.mjs`. `tests/test_ci.py` holds the
  `set` line to `index.json` as today, and also the `scene` line and the step's file name. Change nothing else in the
  workflow, no time limit and no action's version. Before the first push, read the time step 2 printed for each
  page-only clip: if one clip took over 5 minutes on the shared machine, say so in your first report line and go on.
- **Where a check fails, a set is left out, and nothing is loosened:**
  - CI's runner counts a page-only clip more than `AGREE` from the figure made on the shared machine;
  - a parity frame is over 2 levels in the test browser;
  - a Python-drawn side's frames are over 2 levels from the Python's (`dmt-1` and `dph-datura-1` as `s2` have not
    been through that check). Such a side may take the `CHAINED` allowance (`ratetools.mjs`, line 31) only as
    `psilocybin-draft` does: a long chain, each difference measured, the share over 2 levels under 0.001 and the mean
    under 0.5, with the figures in the report;
  - the page cannot draw the draft in the rating page at all.

  Leave that set out of `index.json` and the matrix, give the figures in the report, and go on with the other.

## Words

- The page shows no profile's name, draft number, effect name or intensity, as today. The substance words are the
  rows' legends and need nothing added to `SUBSTANCE_WORDS`.
- No amount of anything, on the page or in a document.
- Every figure of every profile is a guess that nobody has rated: say so where a document lists the sets.
- `docs/RATING.md`, "Flashing", says no clip of the three sets flashes more than 3 times a second by the count: write
  it again for five sets from your figures (FX-42 measured the DMT draft at 6.5 on the test video). Where it and
  `web/README.md` say a clip is left out only when its count differs from the Python's, add the second case: a clip
  only the page draws is never left out, and the file lists it in `differs` when its count is far from the record.
  "What is compared first" says that `s1` and `s4` of these two sets are held only to the test browser's own count,
  and that their `parity` covers the profile with the prototypes out.

## Not in this order

- Any change to a profile, to an effect, or to what a trial asks.
- A Python version of a prototype.
- A link to the rating page from the main page.

## Files

`web/lib/sitting.js`, `web/rate.js`; `web/rate/sets/` (the two sets, their folders, `index.json`);
`web/tests/make_set.py`, the new tool, `ratetools.mjs`, `rate_frames.py` only if it must know a page-only side,
`rate-page.test.mjs`, `rate-frames.test.mjs`, `rate-refuse.test.mjs`, `rate-count-rise.test.mjs`,
`rate-count-across.test.mjs`, `shoot_rate.mjs` (it takes the first-screen pictures and writes them to `docs/reports/WB-41`: give it the folder as
an argument);
`.github/workflows/test.yml` (the `rate-count` job only), `tests/test_ci.py`, `tests/test_count_ratings.py`;
`tests/large_files.json` only if a file over 400,000 bytes cannot be avoided (say why); `docs/RATING.md` ("What is
compared first", "The file a sitting saves", "A set keeps its own profiles", "Flashing", "What waits"),
`web/README.md` ("The rating page"), `docs/TESTS.md`'s rows; `docs/reports/WB-44.md`. Do not edit a profile, a file of
`docs/drafts/`, the three sets on record, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.

## Checks

- Page tests on short sets made in the tests, each failing without what it tests:
  - a set with a page-only side (a made-up effect registered in the page, as `flashingSet` in `rate-page.test.mjs`
    does, with a `page` figure and no `python` figure): its clip is shown, `refused` is empty and `differs` is empty
    when the count is the record; with the record changed by 1 the clip is still shown and `differs` lists it with
    both figures;
  - a side with neither figure is left out as `'disagrees'`;
  - a side with `without`: the seeds reach the effects they belong to (a profile of two effects that take seeds, the
    first taken out: the frame's bytes are those of the same profile written without the first effect and given the
    second's seed alone); a seeds list of the wrong length is refused;
  - `parity.without`: the frame the page draws leaves those effects out;
  - `differs` is in every rated entry of a saved file, after `refused`.
- A Python test of `make_set.py`'s `--page`: it adds `page` and changes nothing else of a small set file made in the
  test, and refuses figures that miss a side or name one the Python draws.
- `rate-count` passes for every listed set and scene in CI. Say in the report how long each job took.
- The existing rating tests pass, changed only where this order changed what they test, each change with a sentence
  in the report.
- The quick tests of `CLAUDE.md`, and CI on your head, the whole run: read its conclusion and its head SHA yourself.
  A failed job is not run again.
- Pictures for the main session to look at, in `docs/reports/WB-44/`, JPEG under 400,000 bytes each: the first screen
  with five substances at 1280 by 800 and at 390 by 844; and for each of the two sets one sheet of all five sides at
  6 seconds of `rise`, each tile labelled with its side, **drawn by the page** (the Python cannot draw `s1` and `s4`;
  a mode of the step-2 tool or a small script under `web/tests/`, said in the report), beside the set's parity frame.
- `docs/reports/WB-44.md`: what was built, each set's figures on record in a table (`python` and `page`, and the
  page's as CI counted it), the flash count of each clip (say which are over 3 a second), each test and what fails
  it, how long each step of making a set took, and anything left undone or uncertain.
