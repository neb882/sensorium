# HK-10: one browser shard takes most of its time limit

> **Status 2026-12-05:** written by the main session. Read by a reader, whose findings are written in. Not started.
> **2026-12-05:** for a builder.

**Branch:** `hk-10`, from the commit this order is on.

**Why.** CI runs the browser tests in three shards by node's own `--test-shard`, which deals out whole files
(`.github/workflows/test.yml`, job `browser`, 35 minutes a job). After WB-41, WB-42 and WB-44 one file,
`web/tests/rate-page.test.mjs` (905 lines; 19 `test(` calls, two of them in loops of two, so 21 tests), takes about
27 minutes by itself: its tests run whole sittings, and a sitting counts its clips and plays them at their own speed.
On run 47576158276 `browser (1)` took 28 minutes 43 seconds, where the other two shards took about 5. The file ran
from the shard's start to its end: its last result is the job's last. A slow runner, or one more sitting test, fails
the job on time.

Node runs the files of one shard side by side (CI's runner has four cores), and a file's tests one after another. So
a shard takes about as long as its longest file, and somewhat more where files slow one another.

The tests of that file by the time between one result and the next in that job's log (`gh api
repos/neb882/sensorium/actions/jobs/ID/logs`, the job `browser (1)` of that run). The times are rough. The first two
results, "the page stands alone" and "a whole sitting", print together 235 seconds after the result before them, which
belongs to another file: "the page stands alone" waits on nothing, so the slow one is "a whole sitting", and it may
take up to about 450 seconds (from the shard's start). The tests come to about 1,500 to 1,600 seconds in all.

| Seconds | Test |
|---|---|
| 285 | two sets both rated |
| 235 to 450 | a whole sitting (see above) |
| 146 | the flashing choice is in the saved file as chosen |
| 144 | two sets, the first skipped on the first screen |
| 143 | two sets, the first rated: "Stop here and save" |
| 143 | a set that fails its check is left out |
| 143 | two sets, the first rated: "Skip it" |
| 134 | a refused side leaves out both showings |

## Do

1. **Split `rate-page.test.mjs` into files that each take under about 8 minutes on CI.** By the sum above that is
   four files, not three. Group the tests by what they hold: for example one sitting whole and the page's own words;
   sittings over two sets; the flash choices and the clips only the page draws. Choose the groups by the times you
   measure, each file run alone and all of them together.
2. **Move what the files share to one module of helpers that is not a test file.** Its name must not end
   `.test.mjs`; `ratetools.mjs` and `guardtools.mjs` are the pattern (`ratepagetools.mjs`, say). What moves:
   - the helpers: `openRating`, `beginSitting`, `trialShown`, `answerAll`, `comment`, `saveFile`, `checkTop`,
     `checkRated`, `checkFile`, `checkSeen`, `choose`, `waitForAnswers`, `storage`, `originalIsFrame`,
     `originalShown`, `checkPhone`, `forbidden` and the rest that more than one file uses;
   - what is read when the file loads (lines 21 to 43): `shortBytes`, `shortSet`, `secondBytes`, `secondSet`,
     `KETAMINE`, `SECOND`, `FORBIDDEN`. A module with such reads at its top works here: each test file is its own
     process and loads the module once;
   - **`site` and `browser`.** They are `let`s that `before()` sets (lines 52 to 59), and the helpers read them
     (`openRating` at lines 69 and 91, `checkSeen` at line 227, the last test at lines 874 and 878). A file that
     imports a module cannot set that module's `let`. Either the helper module calls `before()` and `after()` itself
     at its top (the hooks then belong to whichever file loaded it), or it exports a start and a stop that each file's
     own `before` and `after` call, with the two values read through the module. Say which in the report. One site
     and one browser a file is safe: `serve()` takes any free port and the folders are made by `mkdtemp`.
   What only one group uses may stay with its group or move: `TWO` and `asked` (lines 449 to 452), `FLASH_TOTAL`,
   `flashingSet`, `agreeing`, `openFlashing` and `pageOnlyFlashing` (lines 652 to 809), `SUBSTANCE_WORDS` (line 905).
3. **Change no test.** Every test keeps its name and its body, apart from a name that must now be read through the
   helper module (`site`, `browser`): say each such change. The count of tests (21) and the list of their names over
   the new files equal the old file's: show both lists in the report (`node --test --test-reporter=tap`).
4. **Place the files in the shards.** How node deals them (the reader tried it on node 22): it sorts the files by
   byte order (`-` before `.`; `LC_ALL=C sort`, and a plain `ls` may differ) and gives the file at place i to shard
   ((i - 1) mod 3) + 1, turn by turn. Today, of 92 files:

   | Place | File | Shard |
   |---|---|---|
   | 51 | `rate-count-across` | 3 |
   | 52 | `rate-count-rise` | 1 |
   | 53 | `rate-frames` | 2 |
   | 54 | `rate-page-only` | 3 |
   | 55 | `rate-page` | 1 |
   | 56 | `rate-refuse` | 2 |

   - Names that sort next to each other land in different shards in turn. `rate-page-only.test.mjs` is already
     there and sorts among names that begin `rate-page-`: `rate-page-flash`, `-only`, `-sittings`, `-two-sets` would
     put `flash` and `two-sets` in one shard. Four files over three shards put two in one: let them be the two
     shortest.
   - New names move every file after them (`recursion`, `reference`, `save-*` and on, about 37 files), and some of
     those change shard. So read the real layout after naming (`node --test --test-shard=N/3 --test-reporter=tap
     "web/tests/*.test.mjs"` lists it, or the sort and the rule above) and give all three shards' times on CI before
     and after, not only the first's.
   - Say in the report which shard each rating file lands in (`rate-count-*`, `rate-frames`, `rate-page*`,
     `rate-refuse`). No shard should take over about 15 minutes.
5. If the slowest shard is still over 15 minutes after the split, say what holds it and stop: do not change the
   number of shards, a time limit or the workflow without the main session's word. `tests/test_ci.py` (line 35)
   holds the glob `web/tests/*.test.mjs` and the shard count, so the workflow stays as it is.

## Not in this order

- Any change to what a test holds, to the page, or to a sitting's speed.
- The workflow, unless step 4 cannot be met by names alone: then say so and stop.

## Files

`web/tests/rate-page.test.mjs` and the new files beside it; `docs/TESTS.md` (line 112 is the file's row: a row for
each new file, and the helper module where the document names such modules); `web/README.md` (line 1197 names the
file, as "tests/" with no `web/`: mend that too); `docs/reports/HK-10.md`. Nothing imports from the file
(`shoot_rate.mjs`, `page_figures.mjs` and `rate-page-only.test.mjs` take what they need from `support.mjs`,
`ratetools.mjs`, `pagetools.mjs` and `guardtools.mjs`), and no Python test names it.
Do not edit a profile, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.

## Checks

- The new files pass here, each run alone and all together (`node --test "web/tests/rate-page*.test.mjs"`, which
  runs `rate-page-only.test.mjs` as well: no harm).
- The lists of test names before and after are equal.
- The quick tests of `CLAUDE.md`, and CI on your head, the whole run: read its conclusion and its head SHA yourself,
  and each browser shard's time. A failed job is not run again.
- `docs/reports/HK-10.md`: the groups and why, each file's time here and on CI, each shard's time before and after,
  and anything left undone or uncertain.
