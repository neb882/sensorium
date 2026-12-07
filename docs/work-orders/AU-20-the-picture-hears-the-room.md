# AU-20: the picture hears the room: the microphone with the camera, heard and never played

> **Status 2026-12-07:** written by the main session from a fact-finder's read of the camera and sound code. Not read
> yet. Branch `au-20`, from the session branch once FX-56 is merged into it (the main session names the commit when it
> starts the builder). For a builder on the page. Page tests only. A report file is not needed: the last message is
> the record.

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
  `web/tests/camera.test.mjs` (about line 166) asserts that the tracks are the picture only.
- **No sound in camera mode.** `show()` calls `sound.attach(clip)` (`web/app.js`, about line 1674). A `CameraClip` has
  no `file` and no `makeSound`, so `SoundPlayer.attach` (`web/lib/sound/player.js`, about lines 159 to 176) returns. The
  player stays at `'none'`, and the sound boxes stay hidden.
- **Hearing reads 0 in camera mode.** `heardNow` (`web/app.js` line 257) is
  `heardAt(state.clip ? sound.features : null, seconds)`. `sound.features` is null for the camera, so every feature is
  0. `heardNow` feeds the open view (`profileValues`, `settledValues`, about lines 305 and 399) and the closed list
  (about line 411).
- **The features need the whole clip** (`web/lib/sound/features.js`, run in the sound worker):
  - Energies come from 5 ms blocks (`blockLength`), in bands from the guard's filters (`bandEnergies`,
    `web/lib/sound/guard.js`).
  - A feature sample every two blocks is the mean of the 10 blocks centred on it, `2k - 5` to `2k + 4`. That looks
    20 ms ahead.
  - `level`, `low` and `high` (and FX-56's `middle`) are scaled from the whole clip's 10th to its 99th percentile, at
    least 3 dB apart. They are then smoothed over 10 samples centred, `j` from -5 to +4, which looks 40 ms ahead.
  - `onset` compares the window with a mean of 50 samples that ends 5 samples back. Its floor is the whole clip's 10th
    percentile. Its fall is `step / 0.3` a sample.
  - FX-56's `slow` reads only the past, but of a `level` scaled over the whole clip. FX-56's `shaped` (floor, fall,
    lag) reads only the past. Its cache is a `WeakMap` on a finished features object.
- **No AudioWorklet, `MediaStreamAudioSourceNode` or `ScriptProcessor`** is used anywhere under `web/`. The page's
  `AudioContext` is made in `SoundPlayer.attach` for a chosen video only. The Content-Security-Policy (`web/index.html`
  line 6) allows scripts from `'self'` only, which a worklet module from the page's own folder meets.
- **The tests' fake camera:** `web/tests/camera.test.mjs` launches Chromium with `--use-fake-device-for-media-stream`
  and `--use-fake-ui-for-media-stream`. Chromium's fake device can give a microphone too. Its default sound is a short
  beep about twice a second. The flag `--use-file-for-fake-audio-capture=<path.wav>` plays a chosen WAV file in a loop.
  No test uses either yet.

FX-56 is in flight while this is written. Read its merged code before you start. Where its code differs from what this
order says of it, follow the code and say so in your last message.

## The changes

1. **A tick box in camera mode,** "Let the picture hear the room", shown only while the camera runs. It is off at each
   start of the camera and is not remembered. Ticking it asks the browser for the microphone alone, as a second
   `getUserMedia` call: `audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }`, with no
   video. The camera is not restarted. The three settings are off so that the room's level reaches the features as it
   is. Unticking ends the microphone's track. Stopping the camera, or choosing another input, unticks it.
   - **Refused or missing:** the box unticks, the camera runs on as before, and the camera's note says why, in the
     manner of `cameraWords`. For example: "The microphone was not allowed, so the picture does not hear the room."
   - **While it is ticked,** the camera's note adds one sentence: "The microphone's sound is heard on this device to
     move the picture. It is never played, kept or sent."
2. **Listening, with nothing played.**
   - Make an `AudioContext` of its own on the tick, which is a press. Do not use the `SoundPlayer`'s.
   - The graph is the microphone's `MediaStreamAudioSourceNode`, then an `AudioWorkletNode` from a new module
     `web/lib/sound/listen-worklet.js`.
   - Connect nothing to `destination` if the worklet is processed without it in Chromium. Otherwise go through one
     `GainNode` whose gain is 0 and never changes. Say in your last message which you found.
   - The worklet mixes the channels as `bandEnergies` does. It sends the main thread each 5 ms block's energies in the
     bands the features use: the whole sound, `low`, `high` and FX-56's `middle`.
   - Its arithmetic lives in a plain module, `web/lib/sound/live.js`, so that Node can test it. Name the module's class
     `BlockEnergies`: it is fed samples in pieces of any length and gives whole blocks, with filters that start from
     silence.
   - It reuses the guard's coefficient functions, imported and not copied. If the worklet's scope cannot import them,
     stop and say so.
3. **Live features, from the past only** (`LiveHearing`, in `live.js`). It is fed block energies and gives a feature
   sample every two blocks, with the same names and the same 0-to-1 range as the clip's features. Each rule is the
   clip's own, but for these differences:
   - The window of a sample is the mean of the 10 blocks that end with its second block, not the 10 centred on it.
   - The 10th and 99th percentiles that scale `level`, `low`, `high` and `middle` come from that feature's own decibels
     over the last 30 seconds, or all there is when less. They are worked out again once a second, not each sample.
     The span is still at least 3 dB.
   - The smoothing is the mean of the 10 samples that end at the sample.
   - `onset`'s floor is the 10th percentile of the window's energies over the last 30 seconds, worked out again once a
     second. The rest of `onset` is as the clip's.
   - `slow` is FX-56's rule, read from the live `level`.
   - Every feature is 0 until one second of sound has been heard.
   - The history kept is bounded: at most 31 seconds of blocks and samples, however long the camera runs.
4. **Live shaping.** For each `hears` entry with any of FX-56's keys, keep an incremental shaper. Fed the live series
   sample by sample, it gives the same samples as `shaped(series, floor, fall, lag, step)` over the same series.
5. **What the draw reads.** While the box is ticked, `heardNow` in camera mode returns the latest live sample of each
   feature and of each shaped entry, under the names and keys `heardAt` uses. It does not reach for a sample in the
   future. While the box is unticked, and for every input but the camera, `heardNow` is as today. The open view, the
   settled values and the closed list all read it, as they do today.

Not in this order: any sound out in camera mode, the `sound` list in camera mode, levelling the microphone, a change to
the clip path's features, and any profile's values.

## The rules

- Nothing reaches the speakers. No node reaches `destination` but through a gain of 0, and the page's `SoundPlayer` is
  not attached for the camera.
- The microphone's sound stays on the device. Nothing is recorded, kept after its 31 seconds, saved or sent. With the
  box unticked, the page asks for no microphone, and the existing "picture only" test passes unchanged.
- The clip path is unchanged to the last bit: a chosen video's features, values and pixels are as before.
- Intensity 0 is the input unchanged, with the microphone heard or not.
- Every figure (the 30 seconds, once a second, the first second at 0) is guessed. Mark it so in the code's comments
  and in `docs/PROFILES.md`.

## Checks

Each test that guards intensity 0 or repeatability must fail when the code it covers is broken: break it, see it fail
and restore it.

1. **Block energies** (Node): a test sound fed to `BlockEnergies` in pieces of 128 samples, and in pieces of 1000,
   gives the same blocks as `bandEnergies` over the whole sound, within 1e-12, for each band, at 48000 and 44100.
2. **Live features by their rules** (Node), on block energies written in the test:
   - Each feature equals a plain-loop computation written in the test from the rules of change 3, within 1e-9.
   - **Causality:** changing the energies after sample `k` changes no feature at or before `k`.
   - A sound 40 seconds long whose first 10 seconds are loud and whose rest is quiet is scaled, after 40 seconds, from
     the quiet stretch only.
3. **Live shaping** (Node): the incremental shaper fed a series written in the test equals `shaped()` over it, within
   1e-12, with `lag` 0.3, `fall` 1.0 and `floor` 0.5 together and each alone.
4. **The page with a fake microphone** (Chromium with the camera flags and a WAV made by the test: 2 seconds of
   silence, then 2 seconds of a 1 kHz tone, in a loop; or the default beep if the file flag does not work, said so):
   - With the box ticked, the tracks are the camera's picture and the microphone's sound, both live.
   - Within 6 seconds the live `level` is above 0.5 during the tone and under 0.2 in the silence.
   - A test profile whose `vividness` hears `level` at depth 0.5 draws different pixels during the tone with the box
     ticked than with it unticked. With depth 0 the pixels are the same.
   - No sound plays: the page's sound player stays at `'none'`. A test spy on `AudioNode.prototype.connect` finds no
     path to `destination` but through a gain of 0.
   - Unticking ends the microphone's track (`readyState` `'ended'`), and the values are those of the box unticked from
     the next frame on.
   - Stopping the camera ends both tracks.
   - A refused microphone (`getUserMedia` for audio rejected with `NotAllowedError` by the test) unticks the box and
     shows the note, and the camera runs on.
   - Intensity 0 with the box ticked draws the input unchanged.
5. **Nothing else moves:** `camera.test.mjs`, the `hears` tests and the drafts' tests pass.

Breaks to try, each of which must fail a test:
- the window centred, as the clip's is (check 2, causality);
- the percentiles over all history and not the last 30 seconds (check 2);
- the shaper's fall applied after its lag (check 3);
- the gain toward `destination` set to 1 (check 4);
- the microphone left running when the camera stops (check 4).

## Documents

- `web/README.md`, "The camera": the box, what it asks for, that the sound is heard and never played, kept or sent,
  and the note's words. The row of `lib/` names `live.js` and `listen-worklet.js`.
- `docs/PROFILES.md`, "Hearing the sound": in camera mode with the box ticked the features are worked out live, from
  the past only, with the differences of change 3 and their standing.
- `docs/TESTS.md`: the rows of the test files you change or add.
- The header comment of `web/lib/camera.js`: the camera still asks for the picture only. The microphone is a second,
  separate request, heard and never played.
