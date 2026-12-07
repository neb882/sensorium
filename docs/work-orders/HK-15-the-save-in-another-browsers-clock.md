# HK-15: the save does not lean on a clock it has not checked, and holds on a clip with one very short step

> **Status 2026-12-07:** written by the main session after its review of HK-13 and HK-14. Branch `hk-15`, from the session
> branch (the main session names the commit when it starts the builder). For a builder on the page. Page tests only. A
> report file is not needed: the last message is the record.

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

1. **The clock is checked once, on a frame the save knows.** The first frame the save gives is read while the video
   is paused on it, so no later frame can be on show. There the save also makes a `VideoFrame` and compares its time
   with the frame's. Where they differ by more than `WITHIN`, or no `VideoFrame` can be made, the save takes no
   `VideoFrame` time for the rest of that save: `read` gives `showing: null`, as it does today where no `VideoFrame`
   can be made. Where they agree, nothing changes from HK-14. If the first frame is not read while paused in some
   path, say so and check on the first frame that is.
2. **A test of the short step, and a fix only if it fails.** A clip of the disc made frame by frame, as the uneven
   clip of `save-video.test.mjs` is (`encodeClip` with `times`), 48 frames, every step 41 or 42 ms but one of 2 ms
   near the middle. The save writes all 48 frames, each its own (as the uneven clip's test checks), and the test
   prints the moves. Run it 5 times. If it passes 5 of 5, keep the test and change nothing in the search. If a frame
   is lost or wrong, mend the search so that, with one side known and its tries of `half` spent, it goes on in moves
   that double up to the mean step and then halves between the two sides, and say what failed.

## Checks

1. With `VideoFrame` wrapped in the test so that every time it reports is 5 ms late, the even disc clip saves with 48
   frames, each its own at its own time, and with no more moves of the save's video than the same save with no
   wrapper (count them as HK-14's test does, `window.saveMoves`).
2. HK-14's test (`a frame read after the next one is on show`) passes unchanged.
3. The short-step clip's test of change 2.
4. `node --test web/tests/save-video.test.mjs` passes, and the push's whole CI run passes.

Break: with the check of change 1 removed, check 1 fails (every frame is gone back for).

## Rules

- No change to what a save writes on the clips the tests have today.
- Stop and say so in the last message on anything this order does not settle. Do not improvise a design.
- Update the rows of `docs/TESTS.md` and `web/README.md`, "Saving a video".
