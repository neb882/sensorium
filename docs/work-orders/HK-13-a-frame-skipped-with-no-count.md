# HK-13: a saved video keeps a frame the browser skipped with no count of it

> **Status 2026-12-07:** written by the main session after the session branch's CI failed on it (run 47835748388).
> Not read by `sn-reader`: it is one check in one function, and the builder stops on anything it cannot build. Branch
> `hk-13`, from the session branch (the main session names the commit when it starts the builder). For a builder on the
> page. Page tests only. A report file is not needed: the last message is the record.

## Why

A saved video must hold every frame of the clip. On 2026-12-07 the session branch's CI failed in
`web/tests/save-panel.test.mjs` (about line 148): "the full save has 12 frames, the clip itself 13 (the clip's frames at
0.381 seconds have none in the save ...)". The same code had passed CI twice on its own branch. HK-12 found this case
and left it for a decision (`docs/LOG.md`, 2026-12-06, 04:16): the browser skips a frame, but neither
`droppedVideoFrames` nor `presentedFrames` counts it, so the save ends "done" without it. HK-12's builder showed it
(43 frames of 48). The one objection to a check of gaps was that it would mistake a clip with uneven times for skips.

**The decision, by the main session:** check gaps. A false alarm costs only time. Going back finds nothing between the
two frames, so nothing is added and nothing is lost. A lost frame is a fault in what the visitor keeps. Extra time on a
clip with uneven times is not.

## What the code does today

`VideoFrames.next` in `web/lib/save-video.js` (about lines 452 to 512) plays the clip and takes each frame the browser
presents. It goes back for skipped frames (`skipped`, about line 379, which walks back from the frame on show to the last
frame given) only where one of three things holds:
- the first frame was missed;
- `droppedVideoFrames` rose;
- `presentedFrames` stepped by more than 1.

The header comment (about lines 16 to 24) describes this.

## The change

In `next`, a frame is also taken as following a skip when its time is later than the last frame given by more than
`GAP` times the smallest step between two frames given so far. `GAP` is 1.5 (guessed). With fewer than two frames
given, there is no step yet and no check. The frames are then gone back for by `skipped`, as any skip is. The walk ends
at once where nothing lies between, and the frame on show is then given as it would have been.

Write it into the header comment, with the reason in brackets: a skip the browser does not count.

## Checks

1. **A frame hidden from the save, with no count.** A new page test hides one frame of the test clip from the save. In
   the test, wrap `requestVideoFrameCallback` so that the callback for the frame at one chosen time is swallowed. Later
   callbacks then get a `presentedFrames` lowered by one, so the count shows no skip. `droppedVideoFrames` stays as the
   browser gives it.
   - Without the change the save lacks that frame.
   - With it the save holds every frame of the clip, in order, each read at its own time.
   - Show both, and say how the test makes sure that the swallowed frame was one the save would otherwise have taken.
2. **Uneven times cost time and nothing else.** On a clip whose frame times are uneven, with no frame hidden, the save
   has the same frames and the same pixels as before the change. The test clip of `save-panel.test.mjs` is such a clip:
   0.000, 0.031, 0.081, 0.100 and so on. Say how many extra moves the gap check made on it.
3. **Nothing else moves:** `save-panel.test.mjs`, `save-video.test.mjs` and the other save tests pass. Run check 1's
   test 10 times in a row with the change, and say how many passed.

Break to try: `GAP` set to 1000 (check 1 must fail).

## Documents

- `web/README.md`, where it describes how a save reaches each frame: one sentence on the gap check.
- `docs/TESTS.md`: the rows of the test files you change or add.
