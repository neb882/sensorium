# HK-15: the save does not lean on a clock it has not checked, and holds on a clip with one very short step

> **Status 2026-12-07:** written by the main session after its review of HK-13 and HK-14, then read by `sn-reader`, whose
> findings are written in. Ready. Branch `hk-15`, from the session branch (the main session names the commit when it
> starts the builder). For a builder on the page. Page tests only. A report file is not needed: the last message is
> the record.

## Why

Two cases the review found that no test holds. Neither has been seen to fail. Both are cheap to hold.

1. **A browser whose `VideoFrame` times are not the presenting callback's.** HK-14 reads each frame given during play
   through a `VideoFrame` made from the video and goes back for the frame when that frame's time is not the time the
   save was told (`web/lib/save-video.js`, `read` and its use in `next`). In Chrome the two are equal to the
   microsecond. No other browser has been checked. In a browser where they differ for every frame, every frame would
   be gone back for with a move: the file would be right and the save many times slower.
2. **A clip with one very short step.** HK-13's search for a frame whose move showed another frame steps by half the
   smallest step given, at most 16 times (`searchPlan`, `searchTarget`). After one step of a millisecond or two the
   search covers only a few milliseconds, where the frame's own span may be 40. Whether Chrome then fails to find a
   frame is not known.

## The changes

1. **The clock is checked once, on a frame read while the video is paused.** Until that check has passed in a save,
   the save takes no `VideoFrame` time: `read` gives `showing: null`, as it does today where no `VideoFrame` can be
   made, and no frame is gone back for as read late.
   - Where the first frame is given from `this.first` (`next`, through `grab()`, the video never played): make a
     `VideoFrame` from the video there and compare its time with `this.first.mediaTime`.
   - Where the first frame was missed or told late, the first frames given come from `this.back`, read by `grab()`
     while paused after a move: check there instead, on the first of them, against the `mediaTime` of the presenting
     callback that showed the frame.
   - Where the two are within `WITHIN`, the clock is trusted for the rest of the save and nothing else changes from
     HK-14. Where they differ, or no `VideoFrame` can be made, it is not trusted for the rest of the save.
2. **A test of a clip with one very short step.** A clip of the disc made as the uneven clip of
   `save-video.test.mjs` is (`encodeClip` with `times`): 48 frames at `msOf(i)`, but frame 24 at 2 ms after frame 23.
   The other times do not move, so the step after frame 24 is about 81 ms. The input frames come from ffmpeg's
   decoding of the clip, as in the uneven clip's test. The save writes all 48 frames, each its own at its own time.
   The test prints the moves of the save's video and holds no limit on them: after the 2 ms step the smallest step is
   2 ms, so the gap check takes every later frame for a skip and goes back for it. That is slow and right, and
   `web/README.md` says so. Run the test 5 times. If a frame is lost or wrong in any run, stop and say what failed
   and the words of the save: the main session decides the search's change.

## Checks

1. A new `init` for the test, complete in itself as `holdOneFrame` is: it counts the moves of the save's video
   (`window.saveMoves`) and, while `window.lateClock` is true, wraps `VideoFrame` so that one made from an
   `HTMLVideoElement` reports a time 5 ms late; any other source passes through. On one page the even disc clip is
   saved with `window.lateClock` false and then true. Both files have 48 frames, each its own at its own time, and
   the second save makes at most 2 moves more than the first (a frame the browser drops adds a move in either).
2. HK-14's test (`a frame read after the next one is on show`) passes unchanged.
3. The short-step clip's test of change 2.
4. `node --test web/tests/save-video.test.mjs` passes, and the push's whole CI run passes.

Break: with change 1's check taken out, so that the clock is trusted from the start, check 1 fails: the save with the
late clock goes back for every frame.

## Rules

- No change to what a save writes on the clips the tests have today.
- Stop and say so in the last message on anything this order does not settle. Do not improvise a design.
- Update the rows of `docs/TESTS.md` and `web/README.md`, "Saving a video".
