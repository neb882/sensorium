# HK-28: the browser tests run in six shards, two files at a time

> **Status 2026-12-09:** written by the main session at 00:30, from three failures in two hours, each a timing test on
> a crowded runner. For a builder. CI only, and one test tool if step 4 finds a plain cause. One round. A short
> report: `docs/reports/HK-28.md`.

## Why

The session branch passed 16 of its last 22 finished runs (cancelled runs left out); the six failures were page tests
that time something on a crowded runner. Tonight alone:

| Run | Test | What failed |
| --- | --- | --- |
| 48188515714 (deploy of `main` 47b8c58) | `video-loop.test.mjs` | a stale frame counted as a loop back (a fault of the page, HK-26) |
| 48190643184 (session branch, e4b9016) | `live-sound.test.mjs` line 946 | `check()` on a box waited past 15 seconds (HK-27) |
| 48192130780 (`fx-72`, 18368bc) | `frame-seek.test.mjs` line 84 | three reading videos never presented the frame at 0.028 seconds |

Each shard of the `browser` job (`.github/workflows/test.yml` near line 167) runs its files with node's default
concurrency, which is the runner's processors less one: three files side by side, each with its own Chromium drawing in
software WebGL, on four processors. `draw-size.test.mjs` (lines 18 to 25) and the job `auto` (HK-20) already record that
one heavy draw beside two others held a 15-second wait. Node's `--test-shard` also splits the files by their place in
the sorted list, not by their length: the last passing run (48183468427) took 29, 9 and 21 minutes for the three
shards. The deploy workflow (`.github/workflows/pages.yml` near line 23) calls the same workflow, so one change covers both.

Orders HK-18 to HK-27 each mended one test for a crowded runner. This order makes the runner less crowded.

## What to build

1. **Six shards, two files at a time.** `matrix.shard: [1, 2, 3, 4, 5, 6]`, `--test-shard=${{ matrix.shard }}/6` and
   `--test-concurrency=2` on the "Browser tests" step. Keep everything else in the job as it is. Rewrite the job's
   comment to say why, with the figures of step 3.
2. **A check that it stays so.** `tests/test_ci.py` reads the workflow and holds the shards (`docs/TESTS.md` line 37).
   Keep it passing with six, and add a check that the browser step runs at most two files at a time. Break: the
   concurrency taken out of the step; the check fails.
3. **Measure it on your branch.** Push and read the run on your head: for each shard, the minutes of the "Browser
   tests" step and of the whole job, and every failure, against run 48183468427 (29, 9 and 21 minutes for the job).
   The bound: no shard's job longer than 25 minutes. If one is, say which files it holds and their minutes (node's
   output gives each file's `duration_ms`), and propose a split; do not hand-pick files in this round.
4. **Read the `frame-seek` failure** (job 147922515139 of run 48192130780, `gh api
   repos/neb882/sensorium/actions/jobs/147922515139/logs`, "not ok 110"). The scan of the clip recorded a presented
   frame at 0.028 seconds; three reading videos seeking to 0.028 to 0.048 were shown only the frame at 0, and after a
   seek to 1.028 the frame at 1.003. Find the clip's frame times (`ffprobe -show_frames` on the clip the test makes) and
   say whether 0.028 is one of them. If it is not (the scan kept a time no frame has), the plain mend is in the scan or
   in `presentedFrameOf` (`web/tests/videotools.mjs`), with a check that fails without it; make it only if it is that
   plain and small. Otherwise report what you found and leave it.
5. **Nothing else.** No test's bound or wait changes in this order.

## Bounds

`.github/workflows/test.yml` (the `browser` job), the check of step 2, `web/tests/frame-seek.test.mjs` or
`web/tests/videotools.mjs` only for step 4's plain mend, `tests/test_ci.py`, the lines of `docs/PIPELINE.md`, `docs/TESTS.md` and
`web/README.md` that say the browser tests run in three shards, and the report. List in the report every line of
`CLAUDE.md` that says three shards; the main session changes `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` and
`docs/LOG.md`. Run the quick Python tests before each commit, push to `hk-28`, and read the CI run on your head.
