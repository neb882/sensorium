# HK-19: the save with a late clock, on a busy runner

> **Status 2026-12-08:** written by the main session after CI run 48078838847 failed on `hk-18` (35396a6) in a test HK-18 does not touch; not read by a reader yet, not started.
> **2026-12-08:** for a builder on the page. Page tests. One round. A short report: `docs/reports/HK-19.md`.

**Branch:** `hk-19`, from the commit this order is on.

## Why

CI run 48078838847 on `hk-18`'s 35396a6 failed in browser shard 1, in a test of saving that HK-18 does not touch (HK-18
changes how the first sound in headphones is timed):

```
not ok 413 - a browser whose VideoFrame times are 5 ms later than the presenting callback's (HK-15): the save checks the
  clock once on a paused frame and does not trust it, so it goes back for no frame as read late; both saves of the disc
  have all 48 frames, each its own at its own time, and the late clock costs at most 2 moves more
  location: web/tests/save-video.test.mjs:47:3
  error: 'the save with the late clock made 5 moves, the save with its own 1'
# moves of the save's video and VideoFrames made late: {"disc-clock-own":{"moves":1,"late":0},"disc-clock-late":{"moves":5,"late":1}}
```

Both saves had all 48 frames, each at its own time and its own picture. Only the count of moves failed. The test counts
every move of the save's video (each set of `currentTime` on a video not in the page, near line 500) and holds the
late-clock save to at most 2 moves more than the save with its own clock. A move is made for more than one reason: the
first seek, a frame gone back for after a skip, a settle, a stall. The test cannot tell a move the late clock caused
(what HK-15 guards: the save must not go back for a frame it read as late) from a move that load caused in either save.
`main` takes only a commit whose whole suite passed. A failure is mended, never run again.

## What to do

1. **Find why the late-clock save moved 4 more times**, at rest and under load (a CPU-bound process beside the
   browser, for example node busy loops on all but one core; HK-17 found that test files run beside it did not show
   its failures). For each move say what it was for. If the save does not record why it moves, record it (a list of
   reasons a test can read, for example on the object the test already reads, or a counter by reason), in the page's
   save code, at no cost to a visitor.
2. **Make the test hold what HK-15 guards:** that no move is made for a frame read as late because of the clock, and
   that the late clock costs no more than that. Moves made for load (a skip the browser made, a stall) are counted and
   printed, not held to the other save's count, unless step 1 shows that the late clock causes them.
3. **Mend the page if it is the page's fault:** if step 1 shows the save does go back for a frame because the clock is
   late, mend that, with a test that fails without the mend.

No bound is loosened without step 1's figures. The checks that both saves have all 48 frames, each at its own time and
its own picture, stay as they are.

## Checks

1. The cause shown: each move of both saves with its reason, at rest and under load, three runs each.
2. Break check: make the save go back for a frame read late (the fault HK-15 mended, put back for the check and taken
   out after). The test fails. Paste the line.
3. If the page changed: a test that fails without the change, and its break check.
4. `web/tests/save-video.test.mjs` passes at rest and under load, three runs each.
5. The quick Python tests of CLAUDE.md, "Checks", pass. Read your own CI run on your pushed commit, its conclusion and
   its head SHA. Never run a failed job again.

## Bounds

`web/lib/save-video.js` (a record of why the save moves its video, and a mend if step 3 needs one),
`web/tests/save-video.test.mjs`, `docs/TESTS.md` (its row) and the report. No change to how a save picks or keeps
frames unless step 3 needs it. No personal details, session identifiers or model names in any file. `docs/LOG.md`,
`docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.
