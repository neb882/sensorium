# HK-06: two page tests that fail now and then on CI, and whether a save can lose or gain a frame

> **Status 2026-12-04:** written and read by a reader, whose findings are written in. Not started.
> **2026-12-04:** written by the main session. For a builder. HK-04 mended two tests of the same kind
> (`docs/work-orders/HK-04-two-browser-tests-on-a-slow-runner.md`, `docs/reports/HK-04.md`): read both first.

**Branch:** `hk-06`, from the commit this order is on.

**Why.** On 2026-12-04 one job failed two page tests on a branch whose change did not touch what they test (WB-40's
round 2 added tests only). The same tests passed on the commit before it and on the commit after it, which differ
only in tests and a report. Each has failed before. The rule stands: a failed job is not run again to get a pass, so a
test that fails now and then is mended, and where the page is at fault the page is.

| Test | Run, job | What it said |
|---|---|---|
| `web/tests/guard-page.test.mjs:362`, "a video that flashes by itself through the flashing effect: the guard still acts, and its words do not say the effects made it" (the wait at line 369) | 47436495164 (wb-40 at 0625eb0), browser (3), job 145402958267 | `page.waitForFunction: Timeout 15000ms exceeded`. The test's own trace, printed in the job's log by `waitFor` (FL-05, lines 73 to 90), shows the video paused at its end, 2.98 s, with the guard's `damp` at 1 on the last ten draws: the clip played to its end and the guard never acted |
| `web/tests/save-panel.test.mjs:127`, "a video of 640 by 480 saved at 360 pixels high as a smaller file ..." (the check at line 159) | the same job | `the smaller save has 6 frames, the full one 5`. Two saves of one clip, a minute apart, gave files of different lengths |

The log is read with `gh api repos/neb882/sensorium/actions/jobs/145402958267/logs`.

**Seen before.**

- The save check failed on run 47390058750 as "the smaller save has 15 frames, the full one 16"
  (`docs/reports/FX-43.md`, "Left undone or uncertain"). There the smaller save was the short one, and here it was the
  long one, so neither size is the cause.
- The guard test timed out the same way on two heads (`docs/reports/lane-deliriant-ketamine-notes.md`, line 27).
  FL-05 guessed that the clip ends before the guard acts and did not make it happen (`docs/reports/FL-05.md`).
- `docs/reports/WB-15.md` (line 130 on) throttled other tests of `guard-page.test.mjs` through CDP at rates 12 and 20.

The second is more than a test's trouble. A visitor's saved video that has a frame fewer or a frame more than the
video they chose is a fault of the page, and the owner saves videos with it. `web/lib/save-video.js` says in its
header (lines 16 to 26) how a save reaches each frame: a second video plays, is paused in the
`requestVideoFrameCallback` that presents a frame, and a frame the browser skips is gone back for. Which of the two
saves was right is not known: the test never counts the clip's own frames.

**What a slow machine changes, and what it does not.**

- Both clips are recorded at real time on their own pages in `before()`: `makeClip` (`web/tests/videotools.mjs:11`,
  a `MediaRecorder` on a canvas at 30 a second for one second) and `flashingClip` (`web/tests/guardtools.mjs`). A
  loaded runner records fewer frames: the "one second" clip had 5 or 6 in one sighting and 15 or 16 in the other. So
  the clip itself differs from run to run, and a throttle set on the test's page does not slow the recording.
- Load the whole machine (other work on every core) to slow the recording, and throttle the page
  (`Emulation.setCPUThrottlingRate`, as `web/tests/frame-seek.test.mjs:102` does at rate 8) to slow the save or the
  draws. Try each alone and both.

## Do

For each of the two:

1. **Make it fail here.** Say how often it fails at each load, out of how many runs.
2. **Find the cause,** and say whether the page is wrong or the test is.
   - The save: count the clip's own frames. Write the clip's bytes to a file and decode it with `decodeWebm`
     (`web/tests/savetools.mjs:34`), and say in the report whether ffmpeg's count is the count the browser presents
     (a clip recorded under load may hold frames the browser never shows, or a last frame of no length). Find which
     save was short or long, and which frame: the first, the last, or one between. The place a save chooses its last
     frame is `next()` in `web/lib/save-video.js` (about lines 401 to 445: the `this.ended` branch, the move to
     `duration`, and `skipped`), with `SETTLE` (line 41), `STALL` (line 43) and `play()`'s handler of `ended` (about
     lines 371 to 392). If a save can end before the last frame is given, give a frame twice, or miss the first, the
     fix goes in `web/lib/save-video.js`, with a test that fails without it: in `web/tests/save-video.test.mjs` if it
     fits there. The save-panel test then holds each save to the clip's own count, not only to the other save's.
   - The guard: the test plays a clip of about 3 seconds once and waits for the guard to act on it. Find why no draw
     was softened before the clip ended: too few draws for the guard's window on a slow runner, a clip that ends
     before a window of flashing fills, a clip recorded with too few frames to flash, or a fault in the guard
     (`web/lib/guard.js`, `web/app.js`). If the page is right and the test asks for more than a slow runner gives,
     mend the test (a longer clip, a clip that loops, a clip made frame by frame and not recorded at real time, or a
     wait tied to what is drawn and not to the clock), and say why in a comment.
3. **Do not loosen what a test proves.** A check taken out or widened needs a sentence in the report on why what it
   held still holds.

**If a test cannot be made to fail** after a fair try, this governs over the first check below: write the loads tried
and the runs at each, add what would say more the next time it fails (for the save, the clip's own count and each
save's frame times in the failure's words), and stop there for that test. A guard added without a found cause is named
as that.

## Files

`web/tests/guard-page.test.mjs`, `web/tests/guardtools.mjs`, `web/tests/save-panel.test.mjs`,
`web/tests/save-video.test.mjs`, `web/tests/savetools.mjs`, `web/tests/videotools.mjs`; `web/lib/save-video.js`,
`web/lib/guard.js` or `web/app.js` only where the page is at fault; `docs/TESTS.md`'s rows for the test files touched;
`docs/reports/HK-06.md`. Do not edit a profile, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.

No other order is running. If the page's save changes, nothing a saved file holds may change for a clip saved on a
machine that skips no frame: say in the report how that was checked.

## Checks

- Each test that was made to fail: it fails here under the load found before the fix and passes under it after, ten
  runs each.
- The page tests of the files touched, the quick tests of `CLAUDE.md`, and CI on your head, the whole run: read its
  conclusion and its head SHA yourself.
- `docs/reports/HK-06.md`: for each test the cause, the load, the counts before and after, and the fix; and for the
  save, which frame went missing or came twice and whether a visitor's file could show it.
