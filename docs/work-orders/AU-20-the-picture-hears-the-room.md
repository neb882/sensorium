# AU-20: the picture hears the room: the microphone with the camera, heard and never played

> **Status 2026-12-07:** built on `au-20` from 41c9c75 (head 30a2d4d, its whole CI run passed) and merged into the
> session branch at e0bdccc. One departure, accepted: the filter step is written in `live.js`, since FX-56's
> `chainEnergies` starts each call from silence and cannot carry a filter from one piece of sound to the next; check 1
> holds it to `bandEnergies` and `chainEnergies`. Written by the main session from a fact-finder's read of the camera and
> sound code, then read by `sn-reader` (it ran four trials in the tests' Chromium) and its ten findings written in. For
> a builder on the page. Page tests only. A report file is not needed: the last message is the record.

## Why

The owner's pick of 2026-12-06, step 4, is the microphone with the camera (`docs/PLAN.md`, "The owner's picks of
2026-12-06"). Effects that follow the sound are built for a chosen video: a picture parameter may hear the sound's
features (FX-35, and FX-56's two new features and three keys). In camera mode the page hears nothing, so a profile's
`hears` reads 0 there.

The step comes in two orders. This order is the first: the microphone's sound is heard, and the picture follows it as it
follows a video's sound. **Nothing is played.** With no sound out, no howl through the speakers is possible, and no
loudness guard is needed, because no sound reaches anyone. The second order (AU-21, not written yet) plays changed
sound, for headphones. It needs a guard that works live, a stop for howl and the sound effects on a stream.

## What the code does today

- **The camera asks for the picture only.** `web/lib/camera.js` line 105:
  `getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 } } })`. The header comment
  (lines 1 to 4) gives the reason: changed sound from the speakers would go back into the microphone.
  `web/tests/camera.test.mjs` (about line 166) asserts that the tracks are the picture only. `web/README.md` (about line
  1184) says the same.
- **No sound in camera mode.** `show()` calls `sound.attach(clip)` (`web/app.js`, about line 1674). A `CameraClip` has
  no `file` and no `makeSound`, so `SoundPlayer.attach` (`web/lib/sound/player.js`, about lines 159 to 176) returns. The
  player stays at `'none'`, and the sound boxes stay hidden.
- **Hearing reads 0 in camera mode.** `heardNow` (`web/app.js` line 257) is
  `heardAt(state.clip ? sound.features : null, seconds)`. `sound.features` is null for the camera, so every feature is
  0. `heardNow` feeds the open view (`profileValues`, `settledValues`, about lines 305 and 399) and the closed list
  (about line 411).
- **The camera's hooks.** `window.sensorium.cameraState()` (`web/app.js`, about line 2102) lists `tracks` from
  `state.cameraTracks`, which is `clip.stream.getTracks()` (about line 1691). `show()` (about line 1660) is the one place
  that lets go of a clip. `CameraClip.dispose()` stops only the camera's own stream.
- **The features need the whole clip** (`web/lib/sound/features.js`, run in the sound worker):
  - Energies come from 5 ms blocks (`blockLength` in `web/lib/sound/guard.js`), channels mixed by `meanOverChannels`
    (`guard.js`), in bands filtered by `bandEnergies` (`guard.js`) with `lowCoefficients` and `highCoefficients`
    (`features.js`, lines 22 to 33). `guard.js`'s `highBandCoefficients` is the tone step's 1250 Hz filter and is not
    a feature's.
  - `windows` (`features.js`, about line 36): sample `k` is the mean of blocks `2k - 5` to `2k + 4`, those outside
    counting as 0, divided by 10. That looks 20 ms ahead.
  - `levelOf` (about line 59): the window in decibels, `10 log10(w + FLOOR)`, scaled from the clip's 10th to its 99th
    percentile of those decibels (`percentile`, about line 50), at least 3 dB apart, clamped to 0 to 1. Then smoothed
    over the samples `k - 5` to `k + 4` that exist, divided by their count. That looks 40 ms ahead. `level`, `low`,
    `high` and FX-56's `middle` each keep their own percentiles.
  - `onsetOf` (about line 82): the mean of the 50 window samples that end 5 before `k`, those before sample 0 counting
    as 0, divided by 50. The floor is `max(the clip's 10th percentile of the linear window, FLOOR)`. The fall is
    `step / 0.3` a sample, from `last = 0` at sample 0.
  - FX-56's `slow` reads only the past, but of a `level` scaled over the whole clip. FX-56's `shaped` (floor, fall, lag)
    reads only the past. Its cache is a `WeakMap` on a finished features object.
- **No AudioWorklet, `MediaStreamAudioSourceNode` or `ScriptProcessor`** is used anywhere under `web/`. The page's
  `AudioContext` is made in `SoundPlayer.attach` for a chosen video only. The Content-Security-Policy (`web/index.html`
  line 6) allows scripts from `'self'` only. A module worklet from the page's own folder meets it, and `import` works
  inside it (`sn-reader` tried it). `guard.js` imports nothing and `features.js` imports only `guard.js`, so both can
  be imported into the worklet.
- **The tests' fake camera and microphone** (tried by `sn-reader` in the tests' Chromium):
  - `web/tests/camera.test.mjs` launches Chromium with `--use-fake-device-for-media-stream` and
    `--use-fake-ui-for-media-stream`. Its default picture moves every frame.
  - `--use-file-for-fake-video-capture=<file.y4m>` with a one-frame Y4M gives the same picture every frame, at 320 by
    240 (the `ideal` size is ignored).
  - `--use-file-for-fake-audio-capture=<file.wav>` plays a chosen WAV in a loop from the stream's start. A 48 kHz mono
    16-bit WAV arrived as two channels at 44100 Hz, with the three settings of change 1 honoured as off.
  - An AudioWorklet processed with no node connected to `destination` in Chromium, at about 200 messages a second. A
    path through a gain of 0 also worked. Nothing was tried in Firefox or Safari.
  - Flags are per browser process, so a test that needs these files launches a browser of its own.

FX-56 is in flight while this is written. Read its merged code before you start. Where its code differs from what this
order says of it, follow the code and say so in your last message.

## The changes

1. **A tick box in camera mode,** "Let the picture hear the room", shown only while the camera runs.
   - **Where it goes:** in `web/index.html` beside `#camera-note`, styled in `web/style.css` as the page's other tick
     boxes are. Keep the words that `index.html`'s existing tests read (the camera note's "never leaves it", and the
     Content-Security-Policy) as they are.
   - **When it is on:** it is off at each start of the camera and is not remembered. Ticking it is a press. In its
     handler, make the `AudioContext` first, before any `await`. Then ask the browser for the microphone alone, as a
     second `getUserMedia` call: `audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }`,
     with no video. The three settings are off so that the room's level reaches the features as it is. The camera is not
     restarted.
   - **Every way the microphone stops:** unticking, stopping the camera, choosing another input (in `show()`, where the
     clip is let go) and a microphone track that ends by itself (unplugged, or its permission taken back). Each one
     disconnects the nodes, closes the context and ends the track. If the track ended by itself, the box also unticks
     and the camera's note says so: "The microphone stopped, so the picture no longer hears the room."
   - **Ticking again** starts afresh: an empty history and a new first second.
   - **Refused or missing:** the box unticks, the camera runs on as before, and the camera's note says why, as
     `cameraWords` does. For example: "The microphone was not allowed, so the picture does not hear the room."
   - **While it is ticked,** the camera's note adds one sentence: "The microphone's sound is heard on this device to
     move the picture. It is never played, kept or sent."
2. **Listening, with nothing played.**
   - **The graph** is always the microphone's `MediaStreamAudioSourceNode`, then an `AudioWorkletNode` from a new module
     `web/lib/sound/listen-worklet.js`, then one `GainNode` whose gain is 0 and never changes, then `destination`. The
     worklet writes nothing to its output. The path to `destination` keeps the worklet pulled in browsers that might not
     pull it without one, and costs nothing.
   - **The worklet** mixes the channels as `meanOverChannels` does. It sends the main thread each 5 ms block's
     energies, in the four bands the features use: the whole sound, `low`, `high` and FX-56's `middle`. A render
     quantum with no input channels counts as silence.
   - **Its arithmetic** lives in a plain module, `web/lib/sound/live.js`, so that Node can test it. Name the class
     `BlockEnergies`. It is fed samples in pieces of any length and gives whole blocks, with filters that start from
     silence.
   - **Imports, not copies:** it takes `lowCoefficients`, `highCoefficients` and FX-56's middle-band pair of
     coefficients from `features.js`, and `blockLength`, `meanOverChannels` and FX-56's function that runs two
     coefficient sets in a row from `guard.js`. It does not use `highBandCoefficients`. `high` and `middle` are 0 where
     `rate <= 2 * HIGH_CORNER`, as in the clip's features.
   - **The rate** is the context's own (`ctx.sampleRate`, 44100 in the tests), and every count below is worked out from
     it.
3. **Live features, from the past only** (`LiveHearing`, in `live.js`). It is fed the block energies and gives a sample
   `k` for every two blocks, from `k = 0`, with the same names and the same 0-to-1 range as the clip's features. `step`
   is `2 * blockLength(rate) / rate`, as the clip's. Write `S` for `round(1 / step)`, the samples in a second, and `W`
   for `round(30 / step)`, the samples in 30 seconds. Each rule is the clip's, imported where it is a function
   (`percentile`, `FLOOR` and the other constants, by export from `features.js` where they are not exported yet), with
   these differences only:
   - **The window** of sample `k` is the mean of blocks `2k - 8` to `2k + 1`, those before block 0 counting as 0,
     divided by 10. It ends with sample `k`'s second block.
   - **The percentiles** are worked out at each sample `k` with `(k + 1)` a multiple of `S`, over the windows of the
     last `W` samples up to and including `k` (all of them when there are fewer). They are taken from the window's
     decibels (`10 log10(w + FLOOR)`) for `level`, `low`, `high` and `middle`, each of its own. `onset`'s floor is
     `max(10th percentile of the linear window over the same samples, FLOOR)`. New percentiles apply from the sample
     that worked them out. Samples before it are not worked out again.
   - **Before the first percentiles** (samples `0` to `S - 2`), every feature is 0. `onset`'s `last` starts at 0 at
     sample `S - 1`.
   - **The smoothing** of `level`, `low`, `high` and `middle` is the mean of the scaled values of samples `k - 9` to `k`
     that exist (the zeros of the first second included), divided by their count.
   - **`onset`** is the clip's rule from sample `S - 1` on: the mean of the 50 windows that end 5 before `k`, those
     before sample 0 counting as 0, divided by 50, with the fall of `step / 0.3` a sample.
   - **`slow`** is FX-56's rule over the live `level`, the zeros of the first second included.
   - **The history kept** is bounded: the last `W + S` samples of each feature and of each window, however long the
     camera runs.
4. **Live shaping.** For each `hears` entry with any of FX-56's keys (floor, fall, lag), keep an incremental shaper. Fed
   the live series sample by sample, it gives the same samples as `shaped(series, floor, fall, lag, step)` over the same
   series.
   - The live series of all six features are kept (change 3's history), whether or not any entry shapes them.
   - When the profile or the version changes while the box is ticked, the new shapers are fed the kept history from its
     start, in order, before they are first read.
   - An entry's key is made by the function FX-56 uses to make it (for example `onset|0|1|0.3`). Import it. Write no
     second one.
5. **What the draw reads.** `heardNow` takes the current profile as well (it is called at about lines 305, 399 and 411
   of `web/app.js`). While the box is ticked, in camera mode it returns the latest live sample of each feature and of
   each shaped entry, under the names and keys `heardAt` uses. It does not reach for a sample in the future. While the
   box is unticked, and for every input but the camera, `heardNow` gives what `heardAt` gives today. The open view, the
   settled values and the closed list all read it, as they do today.
6. **Hooks for the tests,** on `window.sensorium`:
   - `cameraState().tracks` lists the microphone's track after the camera's, as `{ kind: 'audio', state }`. Its entry
     stays in the list, with state `'ended'`, after it ends, until the camera stops or the box is ticked again.
   - `cameraState().heard` gives the latest live sample of each feature and the latest block's whole-sound energy, or
     null while the box is unticked.
   - `cameraState().listening` gives the context's `state`, or null.

Not in this order: any sound out in camera mode, the `sound` list in camera mode, levelling the microphone, a change to
the clip path's features, and any profile's values.

## The rules

- Nothing reaches the speakers. The only path to `destination` is through a gain of 0, and the page's `SoundPlayer` is
  not attached for the camera.
- The microphone's sound stays on the device. Nothing is recorded, kept past change 3's history, saved or sent. With the
  box unticked, the page asks for no microphone, and the existing "picture only" test passes unchanged.
- The clip path is unchanged to the last bit: a chosen video's features, values and pixels are as before.
- Intensity 0 is the input unchanged, with the microphone heard or not.
- The page's flash guard is unchanged. It counts the frames that the room's sound moves, as it counts every camera
  frame now. The notice and its two buttons stand.
- Every figure (the 30 seconds, once a second, the first second at 0) is guessed. Mark it so in the code's comments
  and in `docs/PROFILES.md`.

## Checks

Each test that guards intensity 0 or repeatability must fail when the code it covers is broken: break it, see it fail
and restore it.

1. **Block energies** (Node): a test sound fed to `BlockEnergies` in pieces of 128 samples, and in pieces of 1000,
   gives the same blocks as `bandEnergies` over the whole sound, within 1e-12, for each of the four bands, at 48000 and
   44100.
2. **Live features by their rules** (Node), on block energies written in the test at rate 48000 (so `step` is 0.01, `S`
   is 100 and 10 seconds is sample 1000):
   - Each feature at every sample equals a plain-loop computation written in the test from change 3's rules, within
     1e-9.
   - **Causality:** changing the energies after sample `k` changes no feature at or before `k`.
   - **The last 30 seconds:** a sound 45 seconds long whose first 10 seconds are loud and whose rest is a steady quiet
     base, with a bump 6 dB over the base from 41 to 42 seconds. At 41.5 seconds the bump's `level` is at least 0.9:
     the percentiles worked out at 41 seconds cover 11 to 41 seconds, all of it the base. (Scaled over all the history,
     the loud stretch would set the top and the bump would be about 0.)
3. **Live shaping** (Node):
   - The incremental shaper fed a series written in the test equals `shaped()` over it, within 1e-12, with `lag` 0.3,
     `fall` 1.0 and `floor` 0.5 together and each alone.
   - A shaper made part-way and fed the kept history first equals one fed from the start.
4. **The page with a fake microphone,** in a new test file with its own browser launch: the camera flags, plus a
   one-frame Y4M picture (320 by 240) and a WAV, both made by the test with ffmpeg. The WAV is 48 kHz mono: 2 seconds of
   silence, then 2 seconds of a 1 kHz tone at about a quarter of full scale.
   - With the box ticked, `cameraState().tracks` lists the camera's picture and the microphone's sound, both
     `'live'`, and `cameraState().listening` is `'running'`.
   - **Following the tone.** The tone's edges are found from `cameraState().heard`'s whole-sound energy. Only edges
     more than 4 seconds after the tick count. From 0.5 to 1.5 seconds after a rising edge the live `level` is above
     0.5. From 0.5 to 1.5 seconds after the falling edge that follows it, the level is under 0.2.
   - **The picture follows it.** A test profile with one effect, `vividness` with `curve [[0,0],[1,0.5]]` and
     `hears [{ "feature": "level", "depth": [[0,0],[1,0.5]] }]`, is drawn at intensity 1. In the tone, the box ticked
     draws different pixels from the box unticked. With `depth [[0,0],[1,0]]` they are the same. Each compared frame
     has `canvas.dataset.damp === '1'` and `warm === 'done'`, so the flash guard has softened neither side.
   - **No sound plays.** The page's sound player stays at `'none'`. A spy on `AudioNode.prototype.connect`, put in place
     with `addInitScript` before the page loads, finds the only path to `destination` running through a `GainNode`
     whose gain is 0.
   - **Unticking** ends the microphone's track (its entry reads `'ended'`), `heard` reads null, and the values are those
     of the box unticked from the next frame on.
   - **Stopping the camera** ends both tracks and closes the context.
   - **A refused microphone** (the test makes `getUserMedia` for audio reject with `NotAllowedError`) unticks the box
     and shows the note, and the camera runs on.
   - **Intensity 0** with the box ticked draws the input unchanged, checked as `camera.test.mjs` does it: `cameraFrame()`
     and the canvas read in one task.
5. **Nothing else moves:** `camera.test.mjs`, the `hears` tests and the drafts' tests pass.

Breaks to try, each of which must fail a test:
- the window centred, as the clip's is (check 2, causality);
- the percentiles over all history and not the last 30 seconds (check 2);
- the shaper's fall applied after its lag (check 3);
- the gain toward `destination` set to 1 (check 4);
- the microphone left running when the camera stops (check 4);
- `highBandCoefficients` used for `high` (check 1).

## Documents

- `web/README.md`, "The camera": rewrite the bullet that says the camera never asks for the microphone. Say instead:
  the camera asks for the picture only, and the box asks for the microphone, separately, heard and never played, kept
  or sent. Give the note's words. In the table of files, the `lib/sound/` row names `live.js` and `listen-worklet.js`
  (the one that runs in a worklet), and its count of the files that use no Web Audio node is made right.
- `docs/PROFILES.md`, "Hearing the sound": in camera mode with the box ticked the features are worked out live, from
  the past only, with the differences of change 3 and their standing.
- `docs/TESTS.md`: the rows of the test files you change or add.
- The header comment of `web/lib/camera.js`: the camera still asks for the picture only. The microphone is a second,
  separate request, heard and never played.
