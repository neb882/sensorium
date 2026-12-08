# WB-53: a chosen video plays its whole course

> **Status 2026-12-08:** written by the main session from a worker's diagnosis of the owner's report. Not started.
> **2026-12-08:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `wb-53`, from the commit this order is on.

**Why.** The owner's word of 2026-12-08: "the live page doesn't seem to be rendering the videos with the come-down".
A worker measured it on the published page. A saved video has its come-up and come-down, for every draft. Live play
of a chosen video does not always:

- A chosen video plays once and stops at its end. `openVideo` (`web/lib/video.js`, near 167) never sets `loop`, the
  page's `ended` handler only redraws (`web/app.js`, near 2021), and the sound's timeline has `loop: false` and halts
  on `ended` (`videoTimeline`, `web/lib/sound/player.js`, near 46). `web/README.md` (near 267 to 269) says so.
- Since WB-38 the course of a video shorter than 30 seconds runs over several loops (`courseLoopCount`, `app.js`
  near 154). The video never loops by itself, so the course stays in its first loop and the come-down is never
  reached unless the visitor presses Play after each end (measured: an 8-second clip, course over 4 loops, held in
  lap 0 at the plateau).
- The page's own note already says the course is "over one pass of this video and then it starts again".
- At the end the last picture is labelled with the time of the last frame drawn (`frameTime`, `video.js` near 112
  and 126 to 133), which on a slow device is seconds short of the end, so the picture is left part-way down the
  come-down (measured: 0.033 of 0.5 left at 28.45 of 30 seconds).

**What to build.**

- **A chosen video loops,** as the test video does: when it ends it plays again from the start, by itself, until the
  visitor pauses it. `seeLap` counts the loop, the course moves to its next loop, and after the course's last loop
  the course starts again, as it does for the test video.
- **The sound follows.** The profile's sound over the video's own sound goes round with the picture: no silence
  after the first pass, no double start, and no click louder than the guard allows at the join.
- **A paused video stays paused.** A video the visitor paused does not start by itself. A video dragged to its end
  with the position slider while paused stays there.
- **The camera and a picture are untouched,** and so is saving: a saved video is one pass (`passSpan`).
- **The last frame is its own time.** If a moment is left where the video has ended and is drawn (under reduced
  motion, or while paused at the end), the picture drawn is labelled with the video's length, not the time of the
  last frame the page managed to draw.

How is yours to choose: `video.loop = true` with the timeline's `loop` told the truth, or `play()` from the `ended`
handler. Read how the test video's loop is counted and heard first (`clipTimeline`, `player.js` near 66; `seeLap`),
and take the way that leaves the fewest special cases. Under reduced motion the page already waits on the first
frame (WB-39): keep whatever it does there, and say what that is.

**Bounds.**

- Intensity 0 is the input unchanged, and the loudness guard holds over the join.
- Repeatable: the same video, profile, intensity and version give the same pictures on each pass of the same loop of
  the course.
- Nothing changes for a visitor who watches the test video.

**Checks.** Page tests; a new file gets a row in `docs/TESTS.md`.

1. A chosen 8-second clip with the default course (a third, a third) plays, with no press after the first, through
   the course's loops: the loop the page is in (`courseState()`) goes 0, 1, 2, 3 and then 0 again, and the intensity
   drawn falls to 0 at the end of the last loop before it climbs again.
2. A chosen clip of 30 seconds or more (make one in the test; do not commit a large file) reaches the end of its
   come-down and starts again.
3. Break check: with your change taken out, check 1 stays in loop 0.
4. A clip paused by the visitor at any point, and one paused and dragged to its end, does not start by itself over
   3 seconds.
5. The sound: over two passes of a clip with sound, the played sound is not silent in the second pass and its
   loudest moment is within the guard's caps (use what the sound page tests already use to hear the page).
6. `web/README.md` near 267 to 269 says a chosen video loops, and no sentence is left that says it stops at its end.

**To report in your last message.** Which way you took, and anything in the page that leaned on a chosen video
stopping at its end (a test, a label, the Save panel, the "Play" button's words).
