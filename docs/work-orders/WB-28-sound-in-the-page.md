# WB-28: the page changes the sound

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `wb-28-sound`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at high effort).
Files under `web/`, `web/README.md`, and the lines of `CLAUDE.md` and `docs/TESTS.md` named below.

**Why.** The owner said on 2026-12-03 that the page is the primary way they mean the tool to be used, and asked for
sound in it. Today the page plays a video's sound as it is and ignores a profile's `sound` list (`web/README.md`, "A
profile's `sound` list"). The Python has a loudness guard and two sound effects (`docs/SOUND.md`), and a third, the
voices of `auditory-hallucination`, is being built (AU-05).

## Do

1. **The sound modules, pure JavaScript,** under `web/lib/sound/` (no Web Audio node in them, so that they run in
   node for the tests and in a worker in the page). Each repeats its Python sample for sample, in 64-bit numbers:
   - `guard.js`: the loudness guard of `sensorium/sound/guard.py`, its caps worked out from the input as there, its
     limiter as there. It runs after the effects, always, and nothing in the page switches it off.
   - `auditory-suppression.js` and `auditory-distortion.js`: the two built effects.
   - `render.js`: a profile's `sound` list over a clip's samples at an intensity, as `render_sound` does, with each
     value read from its curve and waves at the control times the Python uses.
   - The Python is the reference: for the same samples, profile and intensity, the page's result is within 1e-6 of
     `render_sound`'s, sample for sample, and holds the caps.
2. **Playing it.** When a video with sound is loaded and the profile has a `sound` list:
   - The page decodes the video's sound (`decodeAudioData`), makes the changed track in a worker, and plays it with
     Web Audio in step with the video: on play, pause, seek, loop and rate. The video element itself is muted.
   - When the profile, the intensity or a sound slider changes, the track is made again in the worker. The old one
     plays until the new one is ready, and the new one comes in at the same time with a short crossfade, under the
     guard's caps.
   - A tick box, on when the profile changes the sound, turns it off and plays the video's own sound, so the two can
     be compared. A line beside it says what the profile does to the sound and that it is never louder than the
     video's own loudest moment.
   - A video without sound, a picture, and the test clip: nothing changes.
   - Sliders for the sound effects' parameters, in the page's own style, beside the picture effects' sliders, with
     their titles from `uv run sensorium effects --sound --json` (written to a file the page reads, as
     `web/effects.json` is for the pictures: `web/sound-effects.json`, written only by that command).
3. **Saving.** Save video (WB-27) puts the changed track in the file where the profile changes the sound, and the
   video's own sound otherwise.
4. **The voices,** when AU-05 is merged (the orchestrator will tell you): `web/lib/sound/auditory-hallucination.js`,
   held to the Python as above, with its seed given as the picture effects' seeds are (`web/lib/seed.js`).
5. **Documents.** `web/README.md`: a section on sound, and the old sentences that say the page ignores it changed.
   `CLAUDE.md`: the sentences that say the page plays no profile sound. Change nothing else there.

Steps 2 and 3 touch the files WB-26 and WB-27 are changing on `wb-26-guard-opt-in`. Build step 1 first. The
orchestrator will tell you when WB-26 and WB-27 are merged into the session branch: merge it then, and go on.

## Checks (few)

- Node tests of each module against the Python on test sounds (`sensorium/sound/synth.py`) and a profile with a
  `sound` list: within 1e-6 and under the caps. Break the guard (skip its level step) and see a test fail.
- A browser test: a recorded clip with sound (made in the test, as `web/tests/video.test.mjs` makes its clips)
  through such a profile; the track the page made (read through a test hook) matches the Python's within 1e-5 (32-bit
  buffers); with the tick box off, the video's own sound plays; seeking keeps the track in step within 50 ms.
- Saving: the saved file's sound, decoded with `ffmpeg`, measured with `uv run sensorium loudness FILE --against
  INPUT`, ends with status 0.
- At the three phone sizes nothing scrolls sideways and the tick box is at least 40 pixels high.
- CI runs the whole suite; run the tests of what you touched before a commit.

## Report

`docs/reports/WB-28.md`, short: how the track is made and kept in step, how long making it takes for a 60-second
stereo clip in the test browser, and which browsers' features it relies on. A row in `docs/TESTS.md` for each new
test file.
