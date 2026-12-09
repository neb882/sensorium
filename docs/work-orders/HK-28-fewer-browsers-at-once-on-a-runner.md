# HK-28: the browser tests run in six shards, two files at a time

> **Status 2026-12-09:** written by the main session at 00:30, from three failures in two hours, each a timing test on
> a crowded runner; read by `sn-reader` and revised at 00:36 (the shards' minutes in order, the regex of
> `tests/test_ci.py` named, step 4 made a read only, the bounds cut to the files that say three shards). For a builder.
> CI only. One round. A short report: `docs/reports/HK-28.md`. Built on `hk-28` (bd2fd4b), CI passed (run 48197809511;
> the six browser jobs 6.9 to 19.6 minutes), merged into the session branch at 01:09 (a05b911); the report to follow.

## Why

The session branch passed 16 of its last 22 finished runs (cancelled runs left out). Tonight three runs failed on page
tests that time something on a crowded runner, one on the session branch, one a deploy of `main`, one a builder's branch
(the older failures were not read for this order):

| Run | Test | What failed |
| --- | --- | --- |
| 48188515714 (deploy of `main` 47b8c58) | `video-loop.test.mjs` | a stale frame counted as a loop back (a fault of the page, HK-26) |
| 48190643184 (session branch, e4b9016) | `live-sound.test.mjs` line 946 | `check()` on a box waited past 15 seconds (HK-27) |
| 48192130780 (`fx-72`, 18368bc) | `frame-seek.test.mjs` line 84 | three reading videos never presented the frame at 0.028 seconds |

Each shard of the `browser` job (`.github/workflows/test.yml` near line 167) runs its files with node's default
concurrency, which is the runner's processors less one: three files side by side, each with its own Chromium drawing in
software WebGL, on four processors. `draw-size.test.mjs` (lines 18 to 25) and the job `auto` (HK-20) already record that
one heavy draw beside two others held a 15-second wait. Node's `--test-shard` also splits the files by their place in
the sorted list (index modulo the count), not by their length: the last passing run (48183468427) took 10, 21 and 30
minutes for shards 1, 2 and 3. The deploy workflow (`.github/workflows/pages.yml` near line 23) calls the same workflow, so one change covers both.

Orders HK-18 to HK-27 each mended one test for a crowded runner. This order makes the runner less crowded.

## What to build

1. **Six shards, two files at a time.** `matrix.shard: [1, 2, 3, 4, 5, 6]`, `--test-shard=${{ matrix.shard }}/6` and
   `--test-concurrency=2` on the "Browser tests" step. Keep everything else in the job as it is. Rewrite the job's
   comment to say why, with the figures of step 3.
2. **A check that it stays so.** `tests/test_ci.py` reads the workflow and holds the shards (`docs/TESTS.md` line 37).
   Its regex for the run line (lines 35 to 37, `run: node --test --test-shard=${{ matrix.shard }}/(\d+)
   "web/tests/*.test.mjs"$`) is anchored at the line's end and has no room for another flag, so the change breaks it as
   it stands. Put `--test-concurrency=2` before the glob, widen the regex to capture it, and assert it is present and at
   most 2: a run line with no `--test-concurrency` fails the check. Six shards otherwise pass its other checks. Break:
   the flag taken out of the step; the check fails.
3. **Measure it on your branch.** Push and read the run on your head: for each shard, the minutes of the "Browser
   tests" step and of the whole job, and every failure, against run 48183468427 (10, 21 and 30 minutes for the jobs of
   shards 1, 2 and 3). The bound: no shard's job longer than 25 minutes from its start to its end; the wait before it
   starts does not count. Other branches' runs share the account's limit on jobs at once, and a run of about 19 jobs will
   queue behind them: that is expected. `timeout-minutes: 35` stays. If a shard is over 25 minutes, say which files it
   holds and their minutes (node's output gives each file's `duration_ms`), and propose a split; do not hand-pick files
   in this round.
4. **Read the `frame-seek` failure, and change nothing for it** (job 147922515139 of run 48192130780, `gh api
   repos/neb882/sensorium/actions/jobs/147922515139/logs`, "not ok 110"). The order's reader found that the clip is
   recorded in the browser by `makeClip` (`web/tests/videotools.mjs` lines 10 to 53, VP8 from a canvas), so its frame
   times differ from run to run, and that the scan's 0.028 was a frame the browser presented. Confirm from the log that
   every reading video's seek near 0.028 presented the frame at 0, and say whether it matches the stall HK-04 recorded
   (the comment in `videotools.mjs` near line 213). Report it as a stall and leave the files alone; a mend, if one is
   wanted, is another order.
5. **Nothing else.** No test's bound or wait changes in this order.

## Bounds

`.github/workflows/test.yml` (the `browser` job: its comment near lines 172 to 175, the matrix near line 179, the step's
comment near line 234 and its run line near line 238), `tests/test_ci.py`, the row of `docs/TESTS.md` for
`tests/test_ci.py` (line 37), and the report. `CLAUDE.md` line 151 also says three shards: the main session changes it,
with `docs/PLAN.md`, `docs/PROGRESS.json` and `docs/LOG.md`. Run the quick Python tests before each commit, push to `hk-28`, and read the CI run on your head.
