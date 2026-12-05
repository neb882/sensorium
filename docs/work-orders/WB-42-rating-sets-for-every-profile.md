# WB-42: rating sets for ketamine, psilocybin and LSD, and the rating page follows the rule that flashing is warned of and not capped

> **Status 2026-12-05:** written by the main session. Read by a reader, whose findings are written in: the order is
> cut to the three profiles the Python draws whole, and the DMT and deliriant sets are the next order (WB-44). Not
> started. It starts after WB-41 is merged.
> **2026-12-05:** the owner's ask: "can we make rating sets for all the profiles?" For a builder.

**Branch:** `wb-42`, from the commit this order is on, which must hold WB-41 (`web/rate/sets/index.json` exists).

**Why.** The rating page has one set, `ketamine-1`, made on 2026-12-03. The owner wants a set for every profile.

- `uv run sensorium check` passes `ketamine-draft`, `psilocybin-draft` and `lsd-draft` clean: the Python draws all
  three whole, so `web/tests/make_set.py` can make their sets as it made the first. `dmt-draft` and
  `dph-datura-draft` name effects only the page draws (`web/prototypes.json`); their sets need figures made by the
  page and are WB-44.
- The page leaves out a clip whose count is over 3 flashes a second (`countClip` in `web/lib/sitting.js`, line 155).
  Since 2026-12-04 the rule is that flashing is warned of and not capped (`CLAUDE.md`, "Flashing is warned of, not
  capped"); the rating page was built before it, and it would leave out much of a DMT set.
- Every set names one parity frame, `web/rate/parity.png`, the Python's render through the ketamine draft as it was.

Read `docs/RATING.md` whole, `web/README.md` ("The rating page"), `docs/reports/WB-17.md`, `docs/reports/WB-35.md` and
`docs/reports/WB-41.md` first.

## What to build

### 1. The flash rule on the rating page

- **No clip is left out for flashing.** `countClip` no longer gives `'over-limit'`. The count is still made before a
  substance's first trial and saved with each trial (`counted`). A clip whose count differs from the Python's by more
  than `AGREE` is still left out (`'disagrees'`), as today.
- **The warning offers the two choices of the main page,** in place of today's tick box (`#flash-ok`): two radio
  buttons of one group, `#flash-as-made` ("Show the clips as made") and `#flash-reduced` ("Reduce flashing"). Neither
  is chosen at first, and the start button is off, with a line that says why, until one is. Where the device asks
  for reduced motion (`prefers-reduced-motion: reduce`), "Reduce flashing" is chosen at first and the rater may
  change it.
  - As made: the clips play with the live guard off (`guard: false` to `api.clip`; `damped` stays false).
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

### 2. A parity frame for each set

`parity` measures how far the rater's device draws from the Python. Each set gets its own frame, written beside its
profile copies: `web/rate/sets/NAME/parity.png`, the Python's render of `rise` at 6 seconds through the set's first
side, as today. `loadSet` reads `rate/${set.parity.file}` (`web/lib/sitting.js`, line 92), so the set's `parity.file`
is `sets/NAME/parity.png`.

`web/rate/parity.png` moves, bytes unchanged, to `web/tests/rate-set-24/parity.png` (`git mv`): the short test sets
(`web/tests/rate-set-24.json` and WB-41's second test set) name `parity.png` and hold copies of the profiles it was
drawn through. The tests' routes serve it at the address those sets name (`rate-page.test.mjs` about lines 66 to 69,
`shoot_rate.mjs` line 19). The short sets' own files do not change.

### 3. The sets

`make_set.py` gets a table of sets and `--set NAME`, which picks a row. `profile_path` (lines 141 to 147) also looks
in `docs/drafts/`. Every set: intensity 1.0, seed 0, the two scenes, and the five sides and four comparisons of
`docs/RATING.md`, "What is compared first", which becomes a rule for every profile:

| Side | What it is |
|---|---|
| `s1` | the profile's draft, as `web/profiles/` has it when the set is made |
| `s2` | the oldest version of the same profile that is kept |
| `s3` | the unaltered clip |
| `s4` | the draft at 0.5 (the same profile as `s1`, on purpose) |
| `s5` | another profile's draft, asked about this one |

| Set | `substance` (shown to the rater) | `s1` | `s2` | `s5` |
|---|---|---|---|---|
| `ketamine-2` | ketamine | `ketamine-draft` | `tests/profiles/ketamine.json` | `psilocybin-draft` |
| `psilocybin-1` | psilocybin | `psilocybin-draft` | `docs/drafts/psilocybin-1.json` | `lsd-draft` |
| `lsd-1` | LSD | `lsd-draft` | `docs/drafts/lsd-1.json` | `psilocybin-draft` |

- **Make and commit all three.** `web/rate/sets/index.json` lists them in that order. Take `ketamine-1.json` and its
  folder out of the repository (no file rated on it has been handed in), and move every test that reads it to
  `ketamine-2` (`rate-frames.test.mjs` loads it by name; `ratetools.mjs` has `SET_FILE` and `'rate/sets/ketamine-1.json'`).
- **A side the page and the Python do not draw alike.** `rate-count` holds every clip's count to the Python's within
  `AGREE` and its frames to the Python's within 2 levels, with the `CHAINED` allowance for a long chain
  (`ratetools.mjs` lines 17 to 21, made for `psilocybin-draft`). `lsd-draft`, `lsd-1` and `psilocybin-1` have not been
  through that check. Where one misses it, give the figures in the report. A long chain may take the `CHAINED`
  allowance as `psilocybin-draft` does, said in the report. Where a count disagrees, or a set's parity frame is over 2
  levels in the test browser, leave that set out of `index.json`, say so, and go on with the others: loosen nothing.
- Say in the report the command that makes a set and how long one took.

### 4. CI

Today's job `rate-count` (`.github/workflows/test.yml`, lines 237 to 270) counts one set in about 7 minutes. Make it a
matrix with one job a set: the workflow names the sets, and gives each job its set in the environment variable
`SENSORIUM_RATE_SET`, which `sceneTests` in `ratetools.mjs` reads (the first set of `index.json` when it is not
set). A test in `tests/test_ci.py`, which reads the workflow as text, holds the workflow's names to
`web/rate/sets/index.json`. Change nothing else in the workflow, and no action's version.

## Words

- The page shows no profile's name, draft number, effect name or intensity, as today. `forbidden()` in
  `web/tests/rate-page.test.mjs` (lines 22 to 36) is built from the short set alone and bans bare "psilocybin": build
  it for each listed set from that set's profiles, and ban a bare substance word only where it is not the set's own
  `substance`.
- No amount of anything, on the page or in a document.
- Plain words. The two choices work with the keyboard and a screen reader, at 390 by 844, and pass the 40-pixel check.

## Not in this order

- Sets for DMT and for diphenhydramine and datura, whose drafts the Python cannot draw (WB-44).
- The tool that counts the files handed in (WB-43).
- A link to the rating page from the main page.
- Sound in a sitting, and any change to what a trial asks.

## Files

`web/rate.html`, `web/rate.js`, `web/rate.css`, `web/lib/sitting.js`, `web/rate/sets/` (the three sets, `index.json`,
`ketamine-1` removed), `web/rate/parity.png` (moved); `web/tests/make_set.py`, `ratetools.mjs`, `rate_frames.py` only if
it names the set, `rate-page.test.mjs`, `rate-refuse.test.mjs`, `rate-frames.test.mjs`, `rate-count-rise.test.mjs`,
`rate-count-across.test.mjs`, `shoot_rate.mjs`; `.github/workflows/test.yml` (the `rate-count` job only),
`tests/test_ci.py`; `tests/large_files.json` only if a file over 400,000 bytes cannot be avoided (say why);
`docs/RATING.md` ("What is compared first", "Flashing", "The file a sitting saves", "A set keeps its own profiles",
"What waits"), `web/README.md` ("The rating page"), `docs/TESTS.md`'s rows; `docs/reports/WB-42.md`. Do not edit a
profile, a file of `docs/drafts/`, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.

## Checks

- Page tests, each failing without what it tests:
  - a clip over the limit is shown and its trial is in the file (today's refusal test in `rate-refuse.test.mjs`,
    turned round; its clip that disagrees with the Python is still left out);
  - the start button is off until one of the two choices is made; under reduced motion (give `openRating` an option
    for it) "Reduce flashing" is chosen at first; the file's `flashing` is as chosen;
  - as made: a clip that flashes plays with no softening and `damped` false; reduced: the same clip is softened and
    `damped` true. Use the flashing side the refusal test has today; if 24 frames are too few for the guard to act,
    make a longer short set for this test and say so;
  - each listed set's parity frame: the page's frame is within 2 levels of it at its largest difference in the test
    browser, as today's parity test holds for the one set.
- `rate-count` passes for every listed set in CI. Say in the report how long each job took.
- A set made twice has the same bytes (the tool is repeatable): show it for one set.
- The existing rating tests pass, changed only where this order changed what they test, each change with a sentence
  in the report.
- The quick tests of `CLAUDE.md`, and CI on your head, the whole run: read its conclusion and its head SHA yourself.
  A failed job is not run again.
- Pictures for the main session to look at, in `docs/reports/WB-42/`, JPEG under 400,000 bytes each: the first screen
  with the three substances and the two flash choices at 1280 by 800 and at 390 by 844; and for each set one sheet of
  all five sides at 6 seconds of `rise`, each tile labelled with its side.
- `docs/reports/WB-42.md`: what was built, each set's figures on record in a table (the Python's worst block for
  every side and scene, and the page's as CI counted it), each test and what fails it, and anything left undone or
  uncertain.
