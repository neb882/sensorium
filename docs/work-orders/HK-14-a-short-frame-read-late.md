# HK-14: a short frame is saved with its own picture, not the next one's

> **Status 2026-12-07:** written by the main session from HK-13's "Left open". Not read by `sn-reader`: it is one check in
> one function, as HK-13 was, and the builder stops on anything it cannot build. Branch `hk-14`, from the session branch (the
> main session names the commit when it starts the builder). For a builder on the page. Page tests only. A report file is
> not needed: the last message is the record.

## Why

A saved video must hold each frame of the clip with that frame's own picture. HK-13's builder found a case where it does
not (`docs/work-orders/HK-13-a-frame-skipped-with-no-count.md`, "Left open"). On a clip with uneven frame times, a frame
that lasts only 19 ms can be given to the save while the video plays and then read after the browser has already put the
next frame on show. The save then writes the next frame's picture at the short frame's time. On the uneven disc clip with
the gap check off, four such frames (0.247, 0.413, 1.077 and 1.907 s) came out 3.85 to 4.51 levels off their own render and
about 1.04 off the next frame's, and the digest of the decoded file differed from run to run. With HK-13's gap check on,
those four frames are reached by a move back and come out right on that clip. A short frame that no gap follows can still
be read late. Phone videos often have uneven frame times, and visitors save their own videos.

## What the code does today

`web/lib/save-video.js`, the header comment (about lines 16 to 30) and `VideoFrames`:
- the save plays a second, muted `<video>` of the file. In the `requestVideoFrameCallback` that presents a frame it pauses
  the video at once and keeps `metadata.mediaTime` as the time on show (`onShow`), about line 480;
- it then reads the picture with `grab()` (about line 368), which draws the `<video>` element to a canvas;
- nothing checks that the picture drawn is the frame of `metadata.mediaTime`. When the callback runs after the next frame
  has been presented, `pause()` stops on the next frame and `grab()` draws it.

## The change

1. **Know which frame was read.** Where the save reads a frame given during play, it also learns which frame the
   `<video>` element is showing at that moment, from the browser itself. In Chrome, `new VideoFrame(video)` has a
   `timestamp` in microseconds that is the frame on show's own time; close it at once after reading the timestamp (or read
   the picture from it, if that is simpler and gives the same pixels). First check that this holds: on the test clip and the
   uneven disc clip, with nothing changed, the timestamp equals `metadata.mediaTime` within 1 ms for every frame read during
   play. If it does not hold, or `VideoFrame` cannot be made from the element, stop and report what you found.
2. **A frame read late is gone back for.** Where the frame on show is not the frame given (more than `WITHIN` apart), the
   picture is not used. The save moves the paused video back to the frame given, as it moves back for a skipped frame
   (`find`, and HK-13's search from both sides where the move shows another frame), reads it there, and then plays on from
   the frame that was on show, which is given next in its turn and not lost.
3. Write it into the header comment with the reason in brackets: a short frame can be read after the next one is on show.

Do not change `GAP`, the search, or how a skip is found.

## Checks

1. **A frame read late.** A new page test makes the save read one chosen frame late. In the test, wrap
   `requestVideoFrameCallback` so that for the chosen frame the callback is held back: the wrapper does not call the save's
   callback when that frame is presented, but registers its own callback and, when the next frame is presented, calls the
   save's callback with the chosen frame's metadata. The save then pauses on the next frame while it believes it is on the
   chosen one. Use a clip where the gap check does not send the save back over the chosen frame: say which clip and why.
   - Without the change, the chosen frame's picture in the saved file is the next frame's: give its distance in levels
     from its own render and from the next frame's.
   - With the change, every frame of the saved file is within 3 levels of its own render (the measure of HK-13's uneven
     clip test), in order, each at its own time.
   - Say how the test makes sure the chosen frame was the one held back (for example, that the wrapper saw it presented
     and that the save's callback was called with its metadata once).
2. **Nothing read late, nothing changed.** On the test clip and the uneven disc clip with no wrapper, the saved files have
   the same frames and the same pixels as before the change, and the check of change 1 finds no frame read late. Say how
   many moves back the change added on each (it should be none).
3. **Nothing else moves:** `save-panel.test.mjs`, `save-video.test.mjs` and the other save tests pass. Run check 1's test
   10 times in a row with the change and say how many passed.

Break to try: the check of change 2 made never to find a frame read late (check 1 must fail).

## Documents

- `web/README.md`, "Saving a video", where it says how a save reaches each frame: one sentence on a frame read late.
- `docs/TESTS.md`, the `save-video.test.mjs` row (or the row of the file the new test goes in).

## Builder notes

- Read `docs/work-orders/HK-13-a-frame-skipped-with-no-count.md` whole first, its rounds included: it explains the search
  from both sides and the uneven disc clip.
- Push to `hk-14` only, and read the CI run on your head yourself. If CI fails in a save test, stop and report; do not run
  the job again.
