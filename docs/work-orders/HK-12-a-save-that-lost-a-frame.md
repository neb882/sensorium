# HK-12: a save that lost a frame on a loaded runner

> **Status 2026-12-06:** written by the main session from one CI failure, then read by a reader the same day: its
> findings are written in. Not started.
> **2026-12-06:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `hk-12`, from the head of `ccr-3336c323-o8d9o0` you were started on.

**Why.** CI run 47600601059 (2026-12-06, the head of the branch `wb-47`, 0310eba) failed in one test and passed every
other: `web/tests/save-panel.test.mjs`, "a video of 640 by 480 saved at 360 pixels high as a smaller file", at its last
count (about line 165): "the smaller save has 27 frames, the clip itself 28 (the full one 28)". The full-size save
before it in the same test had all 28. The change on that head could not have lost a frame: it hands one more argument
to `courseDark`, and the test's profile has no `comeup`. So a saved video can come out one frame short. A visitor on a
slow computer would get the same file. HK-06 (2026-12-05, `docs/LOG.md`) mended one such cause, a first frame told
late, and made this test hold each save to the clip's own count. That count has now caught a second cause. Which frame
was lost, the log does not say.

## What to do

1. **Find which frame can be lost, and where.** Read the save's frame walk (`web/lib/save-video.js`: `open`, `next`,
   `play`, `seek`, `find`, `skipped`, `walk`, and the end, about lines 300 to 500) and what follows it (the drawing,
   the encoder and the writing of the file). The second save of the test differs from the first in three ways: it is
   at a smaller size, in the smaller file, and the panel is closed while it saves. It is also the second save of one
   page. List the ways a frame could be lost with no error, and try each by injecting a delay or a late or missing
   call in a page test, as `web/tests/save-video.test.mjs` does for the first frame (about lines 180 to 190). Places to
   try first:
   - **The last frame** (the reader's lead, a guess). The end is looked at with one `this.seek(duration, ...)` (about
     lines 458 to 468), not `find`: it has no move away first and no second try, unlike every other move of the walk.
     `seek` gives up with null a `SETTLE` (1000 ms) after `seeked` where no new frame is presented, and the walk then
     ends. A loaded runner can take longer than that, and the browser presents no new frame where the frame wanted is
     already on show. The test to try: delay the frame callback or the `seeked` event of the end's move past `SETTLE`.
   - A frame the browser skips with no count of it (`droppedNow`, `presentedFrames`).
   - **The clip's own count.** `own.count` is what ffmpeg decodes from a clip recorded in the page, a file with no
     length written in it. If the browser itself presents one frame fewer than ffmpeg decodes, on some runs, the fault
     is the test's and not the page's: find out before mending the page.
   - Not a late frame of the first save arriving in the second: each save makes its own `VideoFrames` and its own
     video element, and `close()` clears the source.
2. **Mend the cause in the page,** with a page test that fails without the mend and passes with it. Run that test 20
   times with the mend and say how many passed.
3. **If no cause is found** after the ways you listed are tried: do not guess at a mend. Make the two counts of
   `save-panel.test.mjs` (about lines 147 and 165) say which frames are missing, by their times and not their pixels
   (the save's frames have been through a profile, and the clip's times are uneven): read each file's frame times
   (ffprobe's packet times, in `web/tests/savetools.mjs`) and name the clip's times that have no match in the save.
   Then the next sighting says where to look. Say plainly in your last message that the cause is not found.
4. Do not loosen any count, raise any allowance or wait, or mark a test to be skipped or tried again. Do not run a
   failed CI job again.

## Checks

1. The new test fails without the mend (say what you ran and what it printed) and passes with it, 20 times of 20.
2. `web/tests/save-video.test.mjs`, `web/tests/save-panel.test.mjs` and `web/tests/video.test.mjs` pass, three times
   each, run one after another.
3. The quick tests of `CLAUDE.md`; CI on your head, the whole run, read by you.

## Files

`web/lib/save-video.js`, `web/tests/save-video.test.mjs`, `web/tests/save-panel.test.mjs`, `web/tests/savetools.mjs`,
`web/README.md` (a sentence where it describes the save's walk, if the walk changes), `docs/TESTS.md` (the rows of the
tests you change). Do not edit `web/app.js` beyond what the mend needs, a profile, `CLAUDE.md`, `docs/PLAN.md`,
`docs/PROGRESS.json` or `docs/LOG.md`. Two other builders' work (`wb-47`: the course's arguments, one line of
`web/lib/save-video.js` about line 661; `fx-48`: `web/effects/`) is being merged: keep your change to
`web/lib/save-video.js` away from that line.
