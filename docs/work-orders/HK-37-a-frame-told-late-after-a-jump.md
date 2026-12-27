# HK-37: a frame told of late after a jump, and a look that comes too late

> **Status 2026-12-27:** being built by the main session on the session branch.

**Branch:** the session branch.

## Why

The whole run on DR-29's commit (52183309188) failed in two browser tests that DR-29 does not touch. A failed job is not run again for a
pass, so each has its cause here.

1. **`tracers-video`, "a jump in the moment of a pause": a fault of the page.** A visitor moves the position slider while the video plays. The page
   then draws nothing until the move has finished and the browser has told it of a frame. A busy browser can tell of the last frame from
   before the move after the move has begun. The page took that one for the new frame, and as the move finished it drew the old place as the first
   frame of the new session. So the old picture stood for a moment after the jump, and trails began from it. The run read a first frame at 0.445 seconds
   where the slider stood at 1.8. The new test brings it about every time (0.444, 0.442 and 0.439 in three tries).
2. **`still-clip`, "softened as the flash guard left it": a weak test.** After a change to a paused photo the page draws it small, and
   half a second later sharp. The test looked for the small picture from outside the page. A look that came after the half second
   found the sharp one, and then waited for good. The same test with 0.9 seconds of sleep put before the look fails in the same way.

## What

1. `web/app.js`: a jump remembers the time of the frame that was on show as it began (`from`). A frame the browser tells of is not the jump's own while it is nearer
   to that time than to the time moved to (`fromBefore`). Within 0.1 seconds of the time moved to it always is. A frame refused
   wrongly is drawn 300 ms after the move has finished, by the timer that is there already.
2. `web/tests/still-clip.test.mjs`: `changes` moves the slider and looks for the small picture inside the page, and does what comes next in the same step. It takes the
   place of the look from outside in the five places where nothing holds the small picture on show. The places where a finger holds it keep
   `becomes`.

## Checks

- A new test in `tracers-video` fails on the page as it was and passes with the mend.
- `still-clip` still fails where the page draws the sharp picture with the box unticked, during Compare, or with the eyes shut.
- Every browser test that moves the position passes.
