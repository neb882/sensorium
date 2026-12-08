# WB-53: a chosen video plays its whole course

> **Status 2026-12-08:** built and on `main` at ee89934 (CI green on 4d68a30); seen on the published page. Written by the main session from a worker's diagnosis of the owner's report, and written again with its reader's nine findings.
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
- **The way is decided: `video.loop = true`.** Set it in `openVideo` after its own seeks: the seek to 1e9 for a WebM
  with no length (`video.js` near 178) would wrap with `loop` on. The sound's timeline reads it: `videoTimeline`'s
  `loop` becomes a getter of `video.loop`, because `follow(video)` is also used for elements that do not loop
  (`sound-page.test.mjs` near 433). The `ended` listener stays, and does no harm.
- **The sound follows.** With the timeline's `loop` true the track goes round with no gap and wraps at the course's
  end, as `lapAt` does. Nothing new is started at a wrap beyond what the test video's sound starts.
- **A paused video stays paused.** A video the visitor paused does not start by itself. With `loop` on, `ended` no
  longer fires and `video.ended` stays false, so "at the end" is `paused` with `currentTime` at or past `duration`.
  A video dragged there while paused stays there, and the picture drawn is labelled with the video's length, not
  the time of the last frame presented (`frameTime` is up to a frame short). At any other moment the label is
  unchanged: the `repeat` test (`app.js` near 2010) and `renderClipFrame` (near 392) compare it.
- **A drag is a jump, not a loop.** A drag to the end while playing wraps at once and counts no loop (`startJump`
  clears `lapLast`): the course stays in the loop it was in. That is the test video's behaviour, and it is accepted.
- **Reduced motion.** `onAnswered` (`app.js` near 692) starts only the test video. A chosen video is not started by
  the page, so it loops from the visitor's first press of Play. Keep that.
- **The camera and a picture are untouched,** and so is saving: the Save panel makes its own video element and a
  saved video is one pass (`passSpan`, `loops: 1`).

**Accepted, and to say in your last message if you see them.**

- A change of settings near the end of the course waits for the wrap (`bringIn`, `player.js` near 428), as it does
  for the test video. That is new for a chosen video.
- The sound's length can differ from the video's by tens of milliseconds, so the track may be restarted once a
  loop by the drift check (`DRIFT` 0.03).
- The join is a hard cut in the clip's own sound, as it is for the test video. No test can hear it, and none is
  asked for.

**Bounds.**

- Intensity 0 is the input unchanged. Nothing is added to the sound path: the guard is the one the test video's
  loop already goes through.
- No new random number. (Passes need not be the same pixels: the softening's memory and frames skipped on a slow
  device differ from pass to pass, as they do for the test video.)
- Nothing changes for a visitor who watches the test video.

**Tests that lean on a chosen video stopping, to rewrite and not to weaken.** All in `web/tests/`.

- `video.test.mjs` near 229 to 248 ("a page that cannot keep up..."): it waits for "Play" after the end. Pause the
  clip after some frames instead and keep what it proves: the last frame drawn is near the video's own time, and
  nothing is drawn after the pause.
- `video.test.mjs` near 565 to 569: it asks for a live `ended` listener. The listener stays, so it should pass;
  say so if it does not.
- `guard-page.test.mjs` near 135 to 143 (`playUntilSoftened`): its fallback on `v.ended` can never be true now. Give
  it an end of its own (a count of frames or a time) and mend its comment.
- `sound-page.test.mjs` near 207 to 223: its comment says the clip plays once, and `changeWhilePlaying` compares
  `position` with `videoTime`, which a wrap breaks. Keep the change away from the wrap or compare within the length.

**Checks.** Page tests; a new file gets a row in `docs/TESTS.md`. To keep them short a test may jump to a few
seconds before an end (`startJump` keeps the loop), as long as each wrap itself is played through with no press.

1. A chosen 8-second clip (`web/tests/videotools.mjs` makes clips) with the default course set by the test (the
   tests' memory holds `course: none`: pass `{ course: null }` or use `chooseRise`): `courseState().loops` is 4, and
   with no press after the first the loop goes 0, 1, 2, 3 and then 0. Read a trace every frame or so, not a poll
   every 50 ms. In the last half second of loop 3 `now` is below 0.01 of the set intensity, and in loop 0 it climbs
   again.
2. A chosen clip of 30 seconds or more (made in the test, small, never committed) reaches the last half second of
   its come-down with `now` below 0.01 and starts again in loop 0.
3. Break check: with `video.loop` left unset, check 1 stays in loop 0.
4. A clip paused by the visitor part-way, and one paused and dragged to its end, does not start by itself over 3
   seconds, and the second is drawn with the video's length as its time.
5. The sound, over a wrap of a clip with sound: after the wrap `soundState().playing` is true and `position` is
   within 0.05 seconds of `videoTime`, and `AudioBufferSourceNode.prototype.start`, wrapped by the test, is called
   at most once across the wrap.
6. `web/README.md`: near 267 to 269 says a chosen video loops; near 684 (the `ended` listener) and near 781 ("stops
   on pause and at the end") are made true. The comments at `app.js` near 2021 ("the test video never ends") and
   `player.js` near 18 are made true too.

**To report in your last message.** What else in the page leaned on a chosen video stopping at its end, and how long
checks 1 and 2 take on your machine.
