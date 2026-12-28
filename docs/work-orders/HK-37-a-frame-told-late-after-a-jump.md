# HK-37: a frame told of late after a jump, and a look that comes too late

> **Status 2026-12-27:** being built by the main session on the session branch.

**Branch:** the session branch.

## Why

The whole run on DR-29's commit (52183309188) failed in two browser tests that DR-29 does not touch. A failed job is not run again for a
pass, so each has its cause here.

1. **`tracers-video`, "a jump in the moment of a pause": a fault of the page.** A visitor moves the position slider while the video plays. The page
   then draws nothing until the move has finished and the browser has told it of a frame. A busy browser can tell of the last frame from
   before the move after the move has begun. The page took that one for the new frame, and as the move finished it drew the first
   frame of the new session with the old place's time. The picture itself was the new one, since it is read from the video after the move. The effects, the
   course and the intensity were those of the old time, for one draw (about 80 ms), and then stepped to the new. The run read a first frame at 0.445 seconds
   where the slider stood at 1.8. The new test brings it about every time (0.444, 0.442 and 0.439 in three tries).
2. **`still-clip`, "softened as the flash guard left it": a weak test.** After a change to a paused photo the page draws it small, and
   half a second later sharp. The test looked for the small picture from outside the page. A look that came after the half second
   found the sharp one, and then waited for good. The same test with 0.9 seconds of sleep put before the look fails in the same way.

## What

1. `web/app.js` and `web/lib/video.js`: a jump remembers the time of the last frame the page was told of as it began (`from`). A frame the browser tells of
   is not the jump's own while it is nearer to that time than to the time moved to (`fromBefore`). It always is within 0.1 seconds of the time moved to,
   and when it is not later than `from`: a video moved to its end goes on from its start. A frame refused
   wrongly is drawn 300 ms after the move has finished, by the timer that is there already. That timer now draws while the video plays too, if a frame was refused or was told of
   before the move had ended.

   Three forms came before this one. Two held the old picture in a video with seconds between two frames, as a recording of a still screen can have. The first waited for the next
   frame (4 seconds in the case tried). The second drew nothing during a drag over such a gap until 0.3 seconds after it, because the gap's frame has the time of `from` from the second
   step on. The third drew a frame told of before the move had ended at once. In a drag while the video plays that is the last step's frame, so most pictures were drawn with the
   effects of 0.13 seconds before. Reviewers found all three, and each has its test. The page before HK-37 had one such wait of its own, 4 seconds where the frame is told of
   before the move has ended. It is 0.3 seconds now.

   What it costs: one jump forward into such a frame is drawn after 0.3 seconds, where it was 0.02. In 34 drags of a real mouse over a video of 30 frames a second, with effects of
   0, 150 and 400 ms, this form drew as many pictures as the page before it, as soon, and each at its own time.
2. `web/tests/still-clip.test.mjs`: `changes` moves the slider and looks for the small picture inside the page, and does what comes next in the same step. It takes the
   place of the look from outside in five places. The real mouse drag keeps `becomes`.
3. The next whole run (52190686462) failed in one test of the same kind: `video.test.mjs`, "an error while a frame is read". The next drawn frame takes the message away, and the
   look came after it. The message is now noted inside the page. All 194 test files were then searched for looks of this kind. The three with the least time are mended here:
   the climb of `d` in `guard-page.test.mjs`, and two waits in `video.test.mjs` for a time past the end of a clip that loops. The others are order HK-38.

## Checks

- In `tracers-video` the old frame is told of before the end of the move and after it. Both tests fail on the page as it was. The rule used only
  before the end of the move, or only after it, fails one of them.
- A jump into a frame that stands for seconds is drawn before the next frame comes. A jump to the end is drawn from the first frames of the new loop.
  A drag over such a frame is drawn as it goes. A jump of which no frame is told for 300 ms, and a step of a drag while the
  video plays, are first drawn with the new place's time.
  Each fails without its part of the mend.
- `still-clip` still fails where the page draws the sharp picture with the box unticked, during Compare, or with the eyes shut.
- Every browser test that moves the position passes.
