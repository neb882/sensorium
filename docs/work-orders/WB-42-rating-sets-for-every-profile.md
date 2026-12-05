# WB-42: rating sets for every profile, and the rating page follows the rule that flashing is warned of and not capped

> **Status 2026-12-05:** written by the main session. Not read by a reader yet. Not started. It starts after WB-41 is
> merged.
> **2026-12-05:** the owner's ask: "can we make rating sets for all the profiles?" For a builder.

**Branch:** `wb-42`, from the commit this order is on, which must hold WB-41 (`web/rate/sets/index.json` exists).

**Why.** The rating page has one set, `ketamine-1`, made on 2026-12-03. Three things stop a set for another profile:

1. `web/tests/make_set.py` draws every side with the Python renderer. Every draft now names an effect only the page
   draws (a prototype, HK-02), so the Python cannot draw a draft.
2. The page leaves out a clip whose count is over 3 flashes a second (`countClip` in `web/lib/sitting.js`, line 155).
   The DMT draft at 1.0 counts 4.5, so most of a DMT set would be left out. Since 2026-12-04 the rule is that flashing
   is warned of and not capped (`CLAUDE.md`, "Flashing is warned of, not capped"); the rating page was built before it.
3. Every set names one parity frame, `web/rate/parity.png`, the Python's render through the ketamine draft as it then
   was.

Read `docs/RATING.md` whole, `web/README.md` ("The rating page"), `docs/reports/WB-17.md`, `docs/reports/WB-35.md` and
`docs/reports/WB-41.md` first.

## What to build

### 1. The flash rule on the rating page

- **No clip is left out for flashing.** `countClip` no longer gives `'over-limit'`. The count is still made before a
  substance's first trial and saved with each trial (`counted`), as today.
- **The warning offers the two choices of the main page,** in place of today's tick box: "Show the clips as made" and
  "Reduce flashing". Neither is chosen at first, and the start button is off, with a line that says why, until one
  is. Where the device asks for reduced motion (`prefers-reduced-motion: reduce`), "Reduce flashing" is chosen at
  first and the rater may change it.
  - As made: the clips play with the live guard off.
  - Reduce flashing: the clips play with the live guard on, as every clip does today, and a trial it softened is
    marked `damped`, as today.
- **The warning's words** say: the clips move and some flash more than 3 times a second; flashing pictures can
  trigger seizures in people with photosensitive epilepsy; with "Reduce flashing" the page turns a clip down when it
  starts to flash, and a softened clip is not quite the clip that was made; the count is the project's own first try,
  has not been checked against an established flash tester and does not look for flashing saturated red. No sentence
  says a clip over the limit is left out.
- **The saved file** gains `flashing` at its top: `"as-made"` or `"reduced"`. `format` stays 2: no file of format 2
  has reached anyone but the tests.
- `#left-out`'s words no longer speak of the limit.

### 2. A set for a profile the Python cannot draw

A side is **drawn by both** when its profile, with the side's `without` taken out, names no prototype
(`web/prototypes.json`); otherwise it is **drawn by the page only**.

- **Figures on record.** A set keeps `python` as today for a side drawn by both, and gains `page`: for every side and
  scene, the page's own count of the clip (`output` and `input`), made when the set is made, in the test browser,
  through `countClip` (as `web/tests/ratetools.mjs`, `setUpCounting`, opens it). One command makes a whole set:
  `uv run web/tests/make_set.py --substance NAME` runs the page's count itself (it may call `node`), or says exactly
  which second command to run. Say in the set how each figure was made (`"page_counted_in": "the test browser, drawn in
  software"`).
- **At a sitting,** for a side drawn by both, the page holds its count to the Python's within `AGREE` and leaves the
  clip out when it differs (`'disagrees'`), as today. For a side drawn by the page only there is no Python figure:
  the page compares its count with the `page` figure on record, shows the clip whatever the difference, and where
  they differ by more than `AGREE` writes it into the file under that substance, in a list `differs`
  (`{ scene, side, counted, on_record }`). [A figure on record was made in a browser that draws in software. How far
  a graphics card's count lies from it is not known, and a rater's trial is too scarce to drop on a guess.]
- **CI** holds every clip of every listed set to its figures on record: a side drawn by both to `python`, a side
  drawn by the page only to `page`, both within `AGREE` (the same software browser made them). Today's job
  `rate-count` (`.github/workflows/test.yml`, about lines 237 to 269) counts one set in about 7 minutes: make it a
  matrix with one job a set, the sets named in the workflow, and a Python test that holds the workflow's names to
  `web/rate/sets/index.json`. Change nothing else in the workflow, and no action's version.

### 3. A parity frame for each set

`parity` measures how far the rater's device draws from the Python. Each set gets its own frame,
`web/rate/sets/NAME/parity.png`: the Python's render of `rise` at 6 seconds through the set's first side with every
prototype taken out, and the page draws its own frame through the same side with the same effects taken out. The set
says which effects were taken out (`parity.without`). `web/rate/parity.png` goes when no set names it.

### 4. The sets

`make_set.py` gets a table of sets and `--substance`. Every set: intensity 1.0, seed 0, the two scenes, the five sides
and four comparisons of `docs/RATING.md`, "What is compared first", which becomes a rule for every profile:

| Side | What it is |
|---|---|
| `s1` | the profile's draft, as `web/profiles/` has it when the set is made |
| `s2` | an older version of the same profile |
| `s3` | the unaltered clip |
| `s4` | the draft at 0.5 |
| `s5` | another profile's draft, asked about this one |

| Set | `substance` (shown to the rater) | `s1` | `s2` | `s5` |
|---|---|---|---|---|
| `ketamine-2` | ketamine | `ketamine-draft` | `tests/profiles/ketamine.json` | `psilocybin-draft` |
| `dmt-1` | DMT | `dmt-draft` | the oldest `docs/drafts/dmt-N.json` that the page draws today with no error | `lsd-draft` |
| `dph-datura-1` | diphenhydramine or datura | `dph-datura-draft` | the oldest `docs/drafts/dph-datura-N.json` that the page draws today with no error | `ketamine-draft` |
| `psilocybin-1` | psilocybin | `psilocybin-draft` | the oldest drawable `docs/drafts/psilocybin-N.json` | `lsd-draft` |
| `lsd-1` | LSD | `lsd-draft` | the oldest drawable `docs/drafts/lsd-N.json` | `psilocybin-draft` |

- **Make and commit** `ketamine-2`, `dmt-1` and `dph-datura-1`. `web/rate/sets/index.json` lists those three, in that
  order. Take `ketamine-1` and its folder out of the repository (no file rated on it has been handed in).
- **Do not make** `psilocybin-1` and `lsd-1`: the owner is choosing between each of those drafts and a trial of it.
  Their rows are in the table, so the main session makes each with one command afterwards. Say the command in the
  report, and how long a set took to make.
- "Draws with no error": `uv run sensorium check FILE` passes or says only `page only`, and the page draws the scene
  through it at 1.0 with no console error. Say in the report which snapshot each `s2` is, and which older ones were
  passed over and why. Two profiles of one set must not share a `name`.
- `web/tests/rate-set-24.json`, WB-41's second test set and their folders stay as they are unless the set's shape
  changed; if it did, make them again and say so.

## Words

- The page shows no profile's name, draft number, effect name or intensity, as today. `forbidden()` in
  `web/tests/rate-page.test.mjs` must hold for every listed set.
- No amount of anything, on the page or in a document.
- Plain words. The two choices work with the keyboard and a screen reader, at 390 by 844, and pass the 40-pixel check.

## Not in this order

- The tool that counts the files handed in (WB-43).
- A link to the rating page from the main page.
- Sound in a sitting, and any change to what a trial asks.

## Files

`web/rate.html`, `web/rate.js`, `web/rate.css`, `web/lib/sitting.js`, `web/rate/sets/` (the three sets, `index.json`,
`ketamine-1` removed), `web/rate/parity.png` (removed); `web/tests/make_set.py`, `ratetools.mjs`, `rate-page.test.mjs`,
`rate-refuse.test.mjs`, `rate-frames.test.mjs`, `rate-count-rise.test.mjs`, `rate-count-across.test.mjs`,
`shoot_rate.mjs`; `.github/workflows/test.yml` (the `rate-count` job only); a Python test for the workflow's set names;
`tests/large_files.json` only if a file over 400,000 bytes cannot be avoided (say why); `docs/RATING.md` ("What is
compared first", "Flashing", "The file a sitting saves", "A set keeps its own profiles", "What waits"), `web/README.md`
("The rating page"), `docs/TESTS.md`'s rows; `docs/reports/WB-42.md`. Do not edit a profile, a file of `docs/drafts/`,
`CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.

## Checks

- Page tests, each failing without what it tests:
  - a clip over the limit is shown and its trial is in the file (today's refusal test, turned round);
  - the start button is off until one of the two choices is made; under reduced motion "Reduce flashing" is chosen
    at first; the file's `flashing` is as chosen;
  - as made: a clip that flashes plays with no softening and `damped` false; reduced: the same clip is softened and
    `damped` true;
  - a side drawn by the page only whose count differs from its figure on record is shown, and the file's `differs`
    names it; a side drawn by both that differs from the Python is left out, as today;
  - each set's parity frame: the page's frame is within 2 levels of it at its largest difference in the test browser
    (as today's parity test holds), for the three sets.
- `rate-count` passes for the three sets in CI. Say in the report how long each job took.
- A set made twice has the same bytes (the tool is repeatable): show it for one set.
- The existing rating tests pass, changed only where this order changed what they test, each change with a sentence
  in the report.
- The quick tests of `CLAUDE.md`, and CI on your head, the whole run: read its conclusion and its head SHA yourself.
  A failed job is not run again.
- Pictures for the main session to look at, in `docs/reports/WB-42/`, JPEG under 400,000 bytes each: the first screen
  with the three substances and the two flash choices at 1280 by 800 and at 390 by 844; and for each of the three
  sets one sheet of all five sides at 6 seconds of `rise`, each tile labelled with its side.
- `docs/reports/WB-42.md`: what was built, each `s2` chosen, each set's figures on record in a table (the page's and
  the Python's worst block for every side and scene), each test and what fails it, and anything left undone or
  uncertain.
