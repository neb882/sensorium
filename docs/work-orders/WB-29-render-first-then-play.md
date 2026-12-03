# WB-29: a video is rendered first, then played

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `wb-29-render-first`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at high effort).
Files under `web/`, `web/README.md`, and the lines of `CLAUDE.md` and `docs/TESTS.md` named below.

**Why.** The owner said on 2026-12-03 that a real video plays in the live page at about 5 to 10 frames a second, and
asked for the whole clip to be rendered before the page shows it. Save video (WB-27, `web/lib/save-video.js`) already
goes through a video frame by frame at each frame's own time, draws each through the render with the effects' memory
carried, counts the whole clip for flashing and encodes it. Played back, that file runs at the video's own rate. It
also brings the page under the hard rule that a clip is counted whole before anyone sees it, which today it is not
(`CLAUDE.md`, "No render reaches a person...", "Not held").

## Do

1. **Play renders first.** For a video the visitor loaded, Play runs Save video's pass into memory, not into a
   download. A bar shows frames done out of all frames and the time left, with a Stop button. When the pass ends, the
   page plays the encoded result in a `<video>` element where the canvas was. It plays at full rate, loops, and
   carries the sound the file carries. Pause, the position slider and seeking act on that video.
2. **Flashing.** The result is played only on Save video's terms: under the command line's rule, or with the opt-in
   box ticked (WB-26), with the same words. When a result is over the limit and the box is not ticked, the page does not
   play it and says why and what the box does. The live guard's softening is not applied to the rendered result, which
   was counted whole.
3. **Changes.** A change of profile, intensity, slider, effect list or video marks the result out of date. The paused
   frame shows the change at once, drawn live as now. The next Play renders again. With nothing changed, Play plays the
   kept result at once, with no second pass.
4. **Save video** writes the kept result when it is up to date, with no second pass.
5. **Play live.** A tick box, off by default, keeps today's live play for quick looks, with the guard's softening as
   now. The test clip may stay live.
6. **Speed.** Measure where a frame's time goes, in the live play and in the pass, for a 1280 by 720 and a 1920 by 1080
   clip in the test browser: the draw, the read-back for the count, the encode and the video's own decoding. If the
   count reads back whole frames to work out its 576 block means, and that is the largest cost, make the block means on
   the card and read back only them. The counter's tests must still hold. Do nothing more for speed in this order.
7. **Sound.** WB-28 (`wb-28-sound`) is bringing sound to the page and touches `app.js` and `save-video.js` too. The
   orchestrator will tell you when it is merged into the session branch: merge it then. The rendered result carries
   whatever Save video puts in its file, so WB-28's changed track comes with it.
8. **Documents.** `web/README.md`: a section on render-first play, and the sentences on what the guard does in play.
   `CLAUDE.md`: in the hard rule "No render reaches a person...", the part of the "Not held" sentence that says the page
   does not count a clip whole before it is shown. Change nothing else there.

## Checks (few)

- A browser test with a recorded clip (made in the test, as `web/tests/video.test.mjs` makes its clips): Play renders,
  then plays. Over 2 seconds the frames presented are within 10% of the clip's own rate (`requestVideoFrameCallback`).
  The rendered file's decoded frames equal Save video's for the same settings.
- A flashing clip with the box not ticked is not played and the words show. With the box ticked it plays.
- A slider change marks the result out of date and Play renders again. With no change Play makes no second pass (a
  test hook counts passes).
- At the three phone sizes nothing scrolls sideways, and the bar, Stop and the tick box are at least 40 pixels high.
- CI runs the whole suite; run the tests of what you touched before a commit.

## Report

`docs/reports/WB-29.md`, short: the timings of step 6 before and after, how long the pass takes for a 10-second 1280
by 720 clip in the test browser, which browsers' features it relies on, and what a browser without WebCodecs gets. A
row in `docs/TESTS.md` for each new test file.

## Added 2026-12-03, the owner's timing

The owner tried Save video on the live page. It works, and the file plays at full frame rate, but a 9-second clip takes
about 1 to 2 minutes to save, depending on the profile: the pass runs at about a tenth of real time. The orchestrator added
these to the order on 2026-12-03.

a. **A smaller render for play.** Play renders at half the video's width and height by default: about a quarter of the
   pixels, so it should be several times faster. Save video stays at full size. A choice beside Play (Full, Half, Quarter)
   changes it. Report the time for the 10-second 1280 by 720 clip at each size.
b. **Start early.** The pass starts by itself once a video is loaded and the settings have stood still for about 1.5
   seconds, so part of the work is done before Play is pressed. A change stops it and starts it again from the settled
   settings. On a phone (a coarse pointer or a narrow screen), it waits for Play instead.
c. **Time left on the bar,** from the rate so far.
d. **Keep a few results:** the last three renders, keyed by video, profile, intensity, every slider and the size, so going
   back to earlier settings plays at once. Free the oldest.
e. Step 6 matters more now. Measure the pass's own cost per frame: the play-pause-draw dance of
   `requestVideoFrameCallback`, the draw, the read-back for the flash count, and the encode. Cut the largest cost if the
   change is small and the counter's tests still hold. Report before and after.

The rest of the order stands: counted whole before it plays, the opt-in box, Play live, and Save video reusing a result at
full size when one is kept.
