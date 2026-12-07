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

## Round 2

Written by the builder on 2026-12-07, after the main session's decision.

**What round 1 found.** The gap check alone met check 1. A clip of the disc with uneven times (steps of 31, 50, 19 and 66
milliseconds) then failed to save 3 times in 3 with it, and saved "done" 3 times in 3 without it. A trace of every frame
callback and every move of the save's video showed why:

- The false alarms were not what failed. Each came back to its own frame.
- Chrome shows, after a move, the first frame whose estimated end is past the time asked for, and it estimates a frame's
  length at about the clip's mean step (about 41 milliseconds here). Measured on the paused clip: a move to 1.93 or 1.9355
  showed 1.907, and a move to 1.95 showed 1.926. So a frame after a short one is not shown by a move to the middle of its own
  span, and going back for it failed with "the frame at 1.926 seconds was not shown ... showed 1.907".
- The gap check's many moves and restarts of play gave Chrome more chances to skip a short frame, so every try met one.

**The change.** The gap check is kept as round 1 built it. Where the move for a frame gone back for shows only earlier
frames, it is made again, each time later by half the smallest step given (before two frames are given, half the time from
the frame given last to the frame asked for). It stops where a later frame shows, at the video's end, or after
ceil(2 × the mean step of the frames given / that half step) moves, at most 16. The arithmetic is in two pure functions,
`laterPlan` and `laterTarget`, tested in Node. The trace showed only the back loop's moves failing this way, so the walk's
moves and `lastFrame`'s are unchanged.

## Round 3

Written by the builder on 2026-12-07, after round 2's CI run (47861602319) failed and the main session's decision.

**What CI found.** Round 2 moved again only after an earlier frame. On CI's runner the save of the grey clip of
`save-video.test.mjs` ("a save that flashes over the limit") failed with "the frame at 0.681 seconds was not shown when the
video was moved back to it (the browser showed the frames at 0.697 seconds in its place)": the move, by the span before the
frame, came to the frame after it.

**The change.** The move again is a search from both sides. `lo` is the latest move that showed an earlier frame and `hi` the
earliest that showed a later one. After an earlier frame the next move is half the smallest step given after `lo`, after a
later one half that step before `hi` (never before the frame's time less one smallest step, guessed), and once both are known
half way between them. The search stops where the frame shows, where `lo` and `hi` are less than 1 millisecond apart, at the
video's end, or at the cap of round 2 (at most 16 moves); a save that stops without the frame fails with the same words as
before. The arithmetic is in two pure functions, `searchPlan` and `searchTarget` (round 2's `laterPlan` and `laterTarget`,
extended), walked through in Node over a model of which frame a move shows.

## Left open

- **A short frame given while the video plays can be saved with the next frame's picture.** Found in round 2, and there
  before HK-13. On the uneven disc clip with the gap check off (`GAP` 1000) and the later moves on, the frames at 0.247,
  0.413, 1.077 and 1.907, each 19 milliseconds before the next, were given during play and saved with the next frame's
  picture: frame 6 was 4.51 levels off its own render and 1.05 off the next frame's (frames 10, 26 and 46 the same, 3.85 to
  4.08 off their own and 1.03 to 1.04 off the next). The decoded frames' digest differed from run to run. By the time the
  save reads the video, it shows the next frame. With the gap check on, these frames on this clip are reached by a move back
  and come out right, but a short frame that no gap follows can still be caught this way. It needs an order of its own.
