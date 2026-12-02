# WB-21: the tests read a presented frame just past its time

> **Status 2026-12-02:** done by the lane itself (a change smaller than an order). Asked for by the orchestrator on
> 2026-12-02 after `web/tests/waves-video.test.mjs` failed in CI on lane-page at ba23598.

**Branch:** `wb-21-presented-frame-seek`, from `lane-page`. **Files:** `web/tests/videotools.mjs`,
`web/tests/waves-video.test.mjs`, a new `web/tests/frame-seek.test.mjs`, `CLAUDE.md` (the tests' table).

## Decides

Why three subtests of `waves-video.test.mjs` failed on a commit that changed only documents ("at 1.5 seconds the canvas
differs from the page's render of the frame by 67; closest in the clip: frame 1.5 at time 1.47"), and the mend.

## The cause

The page was right. The test rebuilds the frame on show by seeking a second `<video>` to the frame's presented time
(`mediaTime`, here 1.47) and rendering it. A second `<video>` sought to a presented time itself shows the frame before
now and then: measured here on a recorded clip of 90 frames played at a quarter speed, 2, 2 and 3 frames of 90 in three
runs. The test's fallback tried that time and one frame (1/30 second) either side, but a recorded clip's frames are not
1/30 apart on a slow runner, so neither neighbour was the frame on show; the frame sought at 1.5 was (its next frame lay
past 1.5). The diagnostic added in WB-07's time ("closest in the clip") is what showed it: the frame the canvas showed,
at the canvas's own time.

## The mend

`videotools.mjs` reads a presented frame 5 ms past its presented time (`INSIDE`, `presentedFrameOf`), past the
boundary and well inside a frame (frames lie about 33 ms apart), and `closestFrame` does too. `waves-video.test.mjs`
reads its frames so. `frame-seek.test.mjs` plays a recorded clip slowly and, for every presented frame, asserts that
the read 5 ms past its presented time is the frame read half way to the next presented time (far from both boundaries);
it also checks that the pixels drawn in the `requestVideoFrameCallback` that presents a frame are that frame (at most 2
off, since under the whole suite's load the first version of the test, which took those pixels as the truth, once saw
another frame), and prints how many the read at the presented time itself gets wrong.

## Evidence

- With `INSIDE` 0.005: 0 of 90 wrong in each run, alone and in the whole suite (the read at the time itself: 3, and 5
  under the whole suite). With `INSIDE` 0 the new test fails (3 of 90).
- `waves-video.test.mjs`, `tracers-video.test.mjs` and `frames.test.mjs` passed twice here after the mend.
