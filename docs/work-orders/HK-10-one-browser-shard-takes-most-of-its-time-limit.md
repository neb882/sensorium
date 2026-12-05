# HK-10: one browser shard takes most of its time limit

> **Status 2026-12-05:** written by the main session. Not read by a reader yet. Not started.
> **2026-12-05:** for a builder.

**Branch:** `hk-10`, from the commit this order is on.

**Why.** CI runs the browser tests in three shards by node's own `--test-shard`, which deals out whole files
(`.github/workflows/test.yml`, job `browser`, 35 minutes a job). After WB-41, WB-42 and WB-44 one file,
`web/tests/rate-page.test.mjs` (905 lines, 22 tests), takes about 23 minutes by itself: its tests run whole sittings,
and a sitting counts its clips and plays them at their own speed. On run 47576158276 `browser (1)` took 28 minutes 43
seconds, where the other two shards took about 5. A slow runner, or one more sitting test, fails the job on time.

The tests of that file by the time between one result and the next in that job's log (`gh api
repos/neb882/sensorium/actions/jobs/ID/logs`, the job `browser (1)` of that run; the times are rough, since node prints
a file's results together):

| Seconds | Test |
|---|---|
| 285 | two sets both rated |
| 235 | the page stands alone (the file's first test: its time holds the file's start) |
| 146 | the flashing choice is in the saved file as chosen |
| 144 | two sets, the first skipped on the first screen |
| 143 | two sets, the first rated: "Stop here and save" |
| 143 | a set that fails its check is left out |
| 143 | two sets, the first rated: "Skip it" |
| 134 | a refused side leaves out both showings |

## Do

1. **Split `rate-page.test.mjs` into files that each take under about 8 minutes on CI,** with the helpers they share
   (`openRating`, `beginSitting`, `trialShown`, `answerAll`, `comment`, `saveFile`, `checkTop`, `checkRated`,
   `checkFile`, `checkSeen`, `forbidden`, the short sets and their bytes, and the rest) moved to one module of helpers
   that is not itself a test file (its name must not end `.test.mjs`). Group the tests by what they hold: for example
   one sitting whole and the page's own words; sittings over two sets; the flash choices and the clips only the page
   draws. Choose the groups by the times you measure.
2. **Change no test.** Every test keeps its name and its body. The count of tests and the list of their names over the
   new files equal the old file's: show both lists in the report (`node --test --test-reporter=tap`, or a count of the
   `test(` calls with the two loops counted out).
3. **See where the shards put the files.** Node deals files to shards by their order. Say in the report which shard
   each rating file lands in (`rate-count-*`, `rate-frames`, `rate-page*`, `rate-refuse`), and each browser shard's
   time on CI before and after. No shard should take over about 15 minutes. If the new files land in one shard, name
   them so that they do not, and say so.
4. If the slowest shard is still over 15 minutes after the split, say what holds it and stop: do not change the
   number of shards, a time limit or the workflow without the main session's word.

## Not in this order

- Any change to what a test holds, to the page, or to a sitting's speed.
- The workflow, unless step 3 cannot be met by names alone: then say so and stop.

## Files

`web/tests/rate-page.test.mjs` and the new files beside it; `web/tests/shoot_rate.mjs` and `page_figures.mjs` only
where they import what moves; `docs/TESTS.md`'s rows; `web/README.md` where it names the file; `docs/reports/HK-10.md`.
Do not edit a profile, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.

## Checks

- The new files pass here, each run alone and all together (`node --test "web/tests/rate-page*.test.mjs"`).
- The lists of test names before and after are equal.
- The quick tests of `CLAUDE.md`, and CI on your head, the whole run: read its conclusion and its head SHA yourself,
  and each browser shard's time. A failed job is not run again.
- `docs/reports/HK-10.md`: the groups and why, each file's time here and on CI, each shard's time before and after,
  and anything left undone or uncertain.
