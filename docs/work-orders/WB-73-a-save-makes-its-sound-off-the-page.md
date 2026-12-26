# WB-73: a save makes its sound off the page's thread

> **Status 2026-12-26:** written, and mended from a second reading. It starts once the save's third round (WB-68) is on the session branch: both change `web/lib/save-video.js`.

**Branch:** `wb-73`, from `ccr-3336c323-o8d9o0`. **For:** a builder on Opus 5.6. **Budget:** two hours.

## Decides

After the last frame of a save, the profile's own sound is made in one piece on the page's thread (`soundToWrite`, called by `encodeSound` in
`web/lib/save-video.js`). WB-72's second review measured it on a clip of two minutes with the deliriants' sound, on a slow machine of four
cores: "Stop" was not heard for 16 to 28 seconds, and nothing else on the page was either. The progress stood at the last frame and said nothing new.

After this order the page goes on while the sound is made, "Stop" ends the save at once there too, and the words say that the sound is being made.

## Files

May touch: `web/lib/save-video.js`, new files under `web/lib/sound/`, `web/app.js` (the words alone), `web/first.js` (the module list alone, written by
`node tools/first_visit.mjs --modules`), a new browser test file, `web/tests/save-fails.test.mjs` (for point 4), `tools/ci_seconds.json` (the new file's line), `docs/page/saving.md`,
the page's file table in `web/README.md`, `docs/reports/WB-73.md`. May not touch: the other files of `web/lib/sound/`, any effect or profile, `tools/page_clip.mjs`, `docs/PROGRESS.json`, `docs/PLAN.md`, `docs/LOG.md`.

## Build

1. **A worker of the save's own.** A small module worker takes the decoded planes, the decoded sound's number of channels, the rate, the length, the change and the readings, runs
   `soundToWrite`, and hands back its planes, `changed` and `gain`. It is not the player's worker: that one holds the track the visitor hears.
   - It is made by a relative address, as `web/lib/sound/player.js` makes its own.
   - "Stop" ends it with `terminate()`. So does the end of the save, in every way a save can end. It never closes itself.
   - The planes go over as copies and are handed over, not copied twice (`transfer`). [The decoded buffer's own memory cannot be handed over: it belongs to
     the `AudioBuffer`.] The settings are plain data (`soundSettings()` of `app.js`; the player already posts them to its worker).
   - `soundToWrite` keeps its name, its arguments and its result, and can still be imported from `lib/save-video.js`: `tools/page_clip.mjs` and three test files
     call it there. It moves to a file of its own under `lib/sound/`, so that the worker does not load the whole of the save. `LOSSY_MARGIN` moves with it and
     `save-video.js` exports both again, so the new file imports nothing from the save.
   - No worker where the sound is handed back as it is without being read: no sound, a length of 0, more than two channels, or levelling unticked and nothing to change. With
     levelling ticked the worker finds out. [Levelling two minutes of stereo took 0.46 seconds on the page's thread.]
2. **Where no worker can be made,** or it ends in an error of its own, the sound is made on the page's thread as today, and the save goes on. A visitor
   is told nothing: the file is the same.
3. **The words.** While the sound is made the status says "Making the sound.", from a hook of its own (`onSound`), and it stays until the file is offered or the save ends: the line of frames
   does not come back. A save whose sound takes under a fifth of a second need not show it.
4. **An encoder of the picture that ends without an error and gave nothing.** `PictureFailed` is thrown only by an encoder's own error. Tried on 2026-12-26 with an encoder that gives no chunk: an MP4
   ends in words ("this file has no picture") once the sound has been made, and **a WebM is offered as ready with its sound and no picture at all**. In `drawEach`, after the flush and before any
   sound is made: where frames were drawn and there is no chunk, an MP4 starts again as a WebM, as for an encoder that fails, and a WebM ends in words: "The browser's encoder gave no picture, so no file was made."
   [Words that begin with "The browser" are shown as they are.]
5. **`docs/page/saving.md`:** the paragraph on "Stop" ("One stretch does not hear it…"), the sound's own paragraph, and the list of what "The kind of file" says of failing encoders.

Not in this order: the opening scene's sound (`sceneSound`, 10 seconds of it, made before the frames), the decoding, and anything of the frames (`VideoFrames`).

## Checks

The slowed sound of checks 2 to 4: `page.route` the module that holds `soundToWrite`, before `page.goto`, with a busy wait of 2 seconds by the clock inside the function, so that it is slow wherever it runs. [Tried: the
route reaches a module worker's own script and what it imports. The page's copy is loaded at the start, so the route is set before.] The save's worker is known by its address: the player's own worker runs before and after a save and stays.

1. **The same file.** For a clip of 10 seconds with sound, with the deliriants' sound, LSD's, a profile with `orbit` on a mono clip, one with voices, levelling
   on and off, and no change at all: the planes from the worker equal those of `soundToWrite` on the page's thread to the bit, and so does the saved file's sound. In each case that needs a worker the test
   sees the planes arrive from the save's worker. Breaks: the worker throws (the silent way back of point 2 must not pass here); the number of channels is left out for a sound of three.
2. **The page goes on.** The longest gap between two animation frames, taken inside the page while the slowed sound is made, is under half a second, and the sound took at least 2 seconds. A break: call `soundToWrite` on the page's thread again.
3. **"Stop" while the slowed sound has over a second to go:** the save has ended in the page's words within one second, no file is offered, and within one more second `page.workers()` holds no worker of the save's. [It sees the end late, by up to
   half a second.] A break: leave `terminate()` out.
4. **No worker of the save's is left** after a save that ended well, one that failed after the worker was made (a WebM with a stand-in `AudioEncoder` whose constructor throws: `new AudioEncoder` stands outside the `try`), and one given up by
   choosing another profile while the slowed sound is made. A break for the first two.
5. **A browser that makes no worker for the save,** and a worker that throws, both give the same file as check 1. The stand-in refuses the save's address alone: the player needs its own. A break for each.
6. **An encoder that gives no picture and no error:** an MP4 becomes a WebM with the words that say why; a WebM ends in the words of point 4, before any sound is made, and offers no file. A break for each.
7. **The figure that matters.** On a clip of two minutes with the deliriants' sound: the longest gap between two animation frames after the last frame, before and after, how long the sound took, and the most memory the tab held. A small
   picture at 6 frames a second is enough. State the machine. Not held by a test.
8. `web/first.js` does not list the worker's own module. The file `soundToWrite` moves to is imported by the save, so it is listed. Both module tests of `first-paint.test.mjs` pass.
9. **The tests that touch the save or the sound pass:** `save-video`, `save-fails`, `save-share`, `save-hidden`, `save-decoded`, `save-panel`, `places`, `sound-closed`, `sound-recorded`,
   `sound-recorded-page`, `sound-enhancement-orbit-pulse`, `first-paint`, and the quick ones of `CLAUDE.md`. A machine six times slower must still pass each new test: say how that was tried.
10. **CI on your branch passed,** read by you on your head commit.

## Report

As `.claude/agents/sn-builder.md` has it, in `docs/reports/WB-73.md`: the figures of check 7, each break with the test that failed and what it said, and what was not tried.
