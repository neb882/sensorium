# HK-06: two page tests that failed once on a slow runner, and a save that came a frame short

> **Status 2026-12-04:** written, not read by a reader yet, not started.
> **2026-12-04:** written by the main session. For a builder. HK-04 mended two tests of the same kind
> (`docs/work-orders/HK-04-two-browser-tests-on-a-slow-runner.md`, `docs/reports/HK-04.md`): read both first.

**Branch:** `hk-06`, from the commit this order is on.

**Why.** On 2026-12-04 one job failed two page tests on a branch whose change did not touch what they test (WB-40's
round 2 added tests only). The same tests passed on the commit before it and on the commit after it, which differ
only in tests and a report. The rule stands: a failed job is not run again to get a pass, so a test that fails on a
slow runner is mended, and where the page is at fault the page is.

| Test | Run, job | What it said |
|---|---|---|
| `web/tests/guard-page.test.mjs`, "a video that flashes by itself through the flashing effect: the guard still acts, and its words do not say the effects made it", line 35 (the wait at line 369) | 47436495164 (wb-40 at 0625eb0), browser (3), job 145402958267 | `page.waitForFunction: Timeout 15000ms exceeded`. The test's own trace, printed in the job's log, shows the video paused at its end, 2.98 s, with the guard's `damp` at 1 on the last ten draws: the clip played to its end and the guard never acted |
| `web/tests/save-panel.test.mjs`, "a video of 640 by 480 saved at 360 pixels high as a smaller file ...", line 53 (the check at line 159) | the same job | `the smaller save has 6 frames, the full one 5`. Two saves of one clip, a minute apart, gave files of different lengths |

The log is read with `gh api repos/neb882/sensorium/actions/jobs/145402958267/logs`.

The second is more than a test's trouble. A visitor's saved video that is a frame short of the video they chose is a
fault of the page, and the owner saves videos with it. `web/lib/save-video.js` says in its header how a save reaches
each frame: a second video plays, is paused in the `requestVideoFrameCallback` that presents a frame, and a frame the
browser skips is gone back for. Which of the two saves was right is not known: the clip is made in the test browser
(`makeClip`, one second), and the test never counts its frames.

## Do

For each of the two:

1. **Make it fail here first.** Load the machine until it fails: `Emulation.setCPUThrottlingRate` through CDP, or
   other work on every core, as HK-04 did. Say how often it fails at each load, out of how many runs.
2. **Find the cause,** and say whether the page is wrong or the test is.
   - The save: count the clip's own frames (decode the clip the test loads with ffmpeg, as `decodeWebm` does). Find
     which save was short or long, and which frame: the first, the last, or one between. If a save can end before the
     last frame is given, or give a frame twice, or miss the first, the fix goes in `web/lib/save-video.js`, with a test
     that fails without it. The test then holds each save to the clip's own count, not only to the other save's.
   - The guard: the test plays a clip of about 3 seconds once and waits for the guard to act on it. Find why no draw
     was softened before the clip ended: too few draws for the guard's window on a slow runner, a clip that ends
     before a window of flashing fills, or a fault in the guard (`web/lib/guard.js`, `web/app.js`). If the page is
     right and the test asks for more than a slow runner gives, mend the test (a longer clip, a clip that loops, or
     a wait tied to what is drawn and not to the clock), and say why in a comment.
3. **Do not loosen what a test proves.** A check taken out or widened needs a sentence in the report on why what it
   held still holds.

If one of the two cannot be made to fail after a fair try (say so: the loads tried and the runs at each), write what
was tried, add what would say more the next time it fails (as HK-04's `waitFor` prints the trace), and stop there for
that test. A guard added without a found cause is named as that.

## Files

`web/tests/guard-page.test.mjs`, `web/tests/save-panel.test.mjs`, `web/tests/savetools.mjs`, `web/tests/videotools.mjs`,
and `web/lib/save-video.js`, `web/lib/guard.js` or `web/app.js` only where the page is at fault. `docs/TESTS.md`'s rows
for the test files touched. Do not edit a profile, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.

No other order is running. If the page's save changes, nothing a saved file holds may change for a clip saved on a
machine that skips no frame: say in the report how that was checked.

## Checks

- Each test fails here under the load found before the fix and passes under it after, ten runs each.
- The page tests of the files touched, the quick tests of `CLAUDE.md`, and CI on your head, the whole run: read its
  conclusion and its head SHA yourself.
- `docs/reports/HK-06.md`: for each test the cause, the load, the counts before and after, and the fix; and for the
  save, which frame went missing or came twice and whether a visitor's file could show it.
