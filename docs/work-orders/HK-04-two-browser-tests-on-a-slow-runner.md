# HK-04: two browser tests that fail on a slow runner

> **Status 2026-12-04:** done. Merged into the session branch from `hk-04` at c1db995 (`docs/reports/HK-04.md`). The seek stall was not made to fail here: the third video is a guard, not a found cause.

> **2026-12-04:** written by the main session during the night of 2026-12-04. For a builder.

**Branch:** `hk-04`, from `ccr-3336c323-o8d9o0` at dcd0a61 or later.

**Why.** On the night of 2026-12-04 two browser tests failed on branches whose changes did not touch what they test,
and passed on other runs of the same code. Each failure cost a branch a round of CI. The rule stands: a failed job is
not run again to get a pass, so a test that fails on a slow runner must be mended.

| Test | Run, job | What it said |
|---|---|---|
| `web/tests/camera.test.mjs`, "the camera is drawn: its first seconds ...", line 111 | 47250445682 (dr-06 at 9281e57), browser (3) | `nothing flashes, so nothing is softened`: `damp` was 0, not 1 |
| `web/tests/frame-seek.test.mjs`, "every frame a seek presents is read as the frame of its own time ...", line 84 | 47250496864 (wb-36 at fc58062), browser (2) | `no frame of the clip presented at {"presented":0.066,"soughtTo":0.072}, in two videos`; every seek near 0.066 s presented `mediaTime` 0 |

## Do

For each test:

1. Find the cause. Make it fail here first: load the machine (the test's own CDP slowing, `Emulation.setCPUThrottlingRate`,
   or other work on every core) until it fails, and say how often it fails at each load.
2. Decide whether the page is wrong or the test is. The camera test's damper fell to 0 on the fake camera: if the guard
   softens a picture that does not flash because frames came late or few, that is a fault in the page's guard
   (`web/lib/guard.js`, `web/app.js`), and the fix goes there, with a test that fails without it. If the test reads too
   early or assumes a frame rate a slow runner does not give, mend the test, and say why in a comment.
3. The seek test's tools (`web/tests/videotools.mjs`) read a frame by seeking a second video and waiting for the
   `requestVideoFrameCallback` whose `mediaTime` is the frame asked for. Find why a seek to 0.066 to 0.072 s presented
   frame 0 in two videos, and mend the reader or the test so that it reads the right frame or says plainly that the
   browser presented none.

Do not loosen what a test proves: a check that is taken out or widened needs a sentence in the report on why what it
held still holds.

## Files

`web/tests/camera.test.mjs`, `web/tests/frame-seek.test.mjs`, `web/tests/videotools.mjs`, and `web/lib/guard.js` or
`web/app.js` only if the page is at fault. Another builder (WB-36) is rewriting `web/index.html`, `web/app.js` and
`web/style.css` and has changed `camera.test.mjs`: keep any change to those small, and say in the report what it is.

## Checks

- Each test fails here under the load you found before the fix, and passes under it after, ten runs each.
- The page's quick checks and the files you touched pass, and CI passes on your head.
- The report, `docs/reports/HK-04.md`, gives the cause of each failure, the load, the counts and the fix.
