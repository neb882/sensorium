# AU-21: the page's sounds for the room, in headphones

> **Status 2026-12-08:** built over three rounds and merged into the session branch (41b8927; CI green on c7a0a99); nobody has listened to it. Written by the main session from an adviser's design (its figures were tried in a
> model, not in a browser) and read by `sn-reader`, whose findings are written in. Branch `au-21`, from the session
> branch (the main session names the commit when it starts the builder). For a builder on the page. Page tests. A report
> file is not needed: the last message is the record.

## Why

The owner's pick 4 (`docs/PLAN.md`, "The owner's picks of 2026-12-06") is the microphone with the camera, for
headphones. AU-20 built its first half: in camera mode a tick box lets the microphone's sound move the picture, and
nothing is played (`web/lib/camera.js`, `web/lib/sound/live.js`). This order builds the next part: the sounds the page
makes itself (knocks, a heartbeat, a ringing, static and voices with no words) play in headphones while the camera
shows the room, at levels that follow the room as the microphone hears it.

The room's own sound is not played in this order. Played back, it can howl through speakers, and a cap taken from "the
loudest so far" climbs with the howl, since the microphone hears it (an adviser's model of one delay and one gain: a
coupling of 1.2 or more took the output to full scale). The muffled room waits for AU-21b, after a measurement on a
real device. So the microphone's sound is still never played, kept or sent, and the page's line saying so stays true.

## What to build

1. **The box.** In camera mode, while "Let the picture hear the room" is ticked, a second tick box: "Play the page's
   sounds in headphones". Under it, one line: "Only with headphones on. Through speakers the microphone would hear
   them." Ticking it is the visitor's statement that they wear headphones; nothing plays without it. It is unticked at
   the start, when the microphone box is unticked, when the camera stops, and when the device's audio devices change
   (`navigator.mediaDevices`' `devicechange`): then the sound stops at once and the box is unticked. The page's own
   sound box (the one that turns a profile's `sound` list off) and the sound sliders (`fixed`) apply to the stream as to
   a clip. The camera's notice (`MICROPHONE_HEARD`, camera.js) stays as it is: no sample of the microphone is played.
2. **What plays.** The profile's `sound` list's made sounds only: `knocks`, `heartbeat`, `tinnitus`, `static` and
   `auditory-hallucination`, each as it makes its sound in a clip, summed, in two channels. The other effects of the list
   (`auditory-suppression`, `auditory-distortion`, `auditory-enhancement`, `orbit`, `pulse`,
   `auditory-misinterpretation`) change a clip's own sound and are left out here; say so in `web/README.md`. A profile
   with none of the five plays nothing, and the box's line then says "This profile makes no sound of its own".
   - **Seeds and values.** Each of the five takes the seed a clip gives it: `versionSeed(version, i, name)` with `i`
     its index in the whole `sound` list (in the deliriant draft: knocks 2, heartbeat 4, tinnitus 5, the voices 6,
     static 8), not its index among the five. Its values are the profile's at the camera's intensity, through the same
     course a camera clip's picture takes (`{rise: state.rise * 60, fall: 0, length: 0}`, `app.js`, at camera time),
     with `fixed`, `version`, `comeup` and `comedown` as a clip's sound takes them. `settle`'s swell does not apply to
     the stream (say so in the README). The main thread sends the offset from the stream's seconds to the camera's
     `frameTime`. The values are made as `render.js`'s `SampleValues` makes them, at control points 0.01 seconds apart,
     the next point worked out ahead so that the samples between are interpolated as in a clip.
3. **The effects cut in place.** Each of the five gets a function for "the added sound of samples a to b", given the
   room's block measures (item 4) and state that carries events, phrases, phases and filters across calls. Its `apply`
   calls it once over the whole clip, so the clip and the stream run one code.
   - The effects are handed two channels (the microphone's, copied if it is mono). The cut functions advance every
     phase and every filter whatever the values (tinnitus's `p, q, r, w` today advance only inside `hasDrone` and
     `hasWhine`, tests on the whole clip) and always make both of static's noise channels (today only where `width` is
     above 0 somewhere). `apply` does the same; a clip's output is unchanged, since the terms it skipped were 0.
   - `schedule` (knocks), `beats` (heartbeat), `clicks` (tinnitus), `bursts`, `gate` and `gritLevel` (static) and the
     voices' `schedule` run open-ended: the events that start before b, the same as a clip's over any length that
     covers them (the voices' list is per voice, not in order of start: the same set).
   - An event or a phrase is made whole at its start, as today, and its samples are handed out over the calls it spans.
     A phrase does not depend on the room, only its gain does: it is made as soon as its start is scheduled, up to 1
     second ahead of the measures (a whispered phrase took 46 to 169 ms to make in node, up to 3.2 seconds long).
   - `web/tests/sound.test.mjs` holds `apply` to the Python at 1e-6: it must pass unchanged.
4. **What the room's measures are.** The existing listener worklet is extended to post, for each 5 ms block, by
   channel: the whole energy, the energy of `guard.js`'s high band `E` (1250 Hz) and of its weight `W` (500 Hz), and the
   largest sample; worked out from the past only, with their filters' states carried. (Today `BlockEnergies.feed`,
   `live.js`, gives only the channel mean, with a high corner of 2500 Hz for the features; keep that as it is.) From
   these, block k's measure is `{energy: mean over channels, peak, and by channel whole, E and W}`.
   - `knocks` and `heartbeat` read `peak` (as `clipPeak`, `modal.js`, over the 600 blocks before, floored at
     `QUIET_PEAK`, scaled by `SHARE`).
   - `auditory-hallucination`, `static` and `tinnitus` read `energy` (as `clipLevel`, over the 3 seconds before,
     floored at `QUIET_LEVEL`).
   - `tinnitus`'s hold of its whine and crackle to half of `heldCap` reads the held cap of item 6 at its sample's block.
5. **Where it is made.** Two worklet nodes: the listener (extended, item 4), whose output still goes only through
   AU-20's gain of 0; and a player with no input, which plays from a ring and posts its output's level. The stream has
   its own worker (or the player's `startWorker`; `Player.attach` returns early for a camera clip today, so it is not
   reached), which calls `readVoices()` when `usesRecorded(profile, fixed)`. The ring is filled by messages over a
   `MessageChannel` between the worker and the player worklet (GitHub Pages cannot send the headers a
   `SharedArrayBuffer` needs). An empty ring is silence. The worklet does not make sound: one knock took 4.9 ms on
   average and 28.7 ms at worst to make in node, against a quantum of 2.67 ms.
6. **The guard, on a stream.** What can be held and tested: counting 8 seconds of silence before the start, what the
   page has played up to any block is at or under the caps of what the microphone heard up to that block plus the
   look-ahead, and the caps are never under the quiet floors and never over a top. Concretely:
   - **The caps of block j** are `guard.js`'s own (`caps`, from the room's blocks 0 to j + 80, always that index
     whatever the pieces, with 1600 blocks of silence before block 0), raised to the floors (`QUIET_LEVEL`,
     `QUIET_PEAK`, `TONE_QUIET`) and lowered to a top: a level of -20 dB of full scale, a sample of -6 dB, a high band of
     -32 dB (guessed). They only grow. They go back to the floors at each tick of the box and after each stop.
   - **The gains.** The level, peak and tone gains are each worked out from the made sound before any gain, with
     `guard.js`'s rules and 80 blocks of look-ahead; the gain played is the smallest of the three, ramped from block to
     block as `applyGains` ramps. The tone gain holds each 0.4 second window of the high band of what is played 0.1 dB
     under the held (8 second) cap (guessed); an 8 second window is a mean of 20 such windows, so it follows with no 8
     second budget. The clip's last step, one constant over the whole clip, has no place in a stream and is left out.
   - **The delay.** A block is played once the 82 blocks after it are made: the made sound answers the room and the
     slider about 0.41 seconds late. That is the price of holding a 0.4 second level without pumping (an adviser's
     trial: a cap met with 10 ms of look-ahead turned a steady tone into bursts, 7 dB over the cap at their tops; with 80
     blocks the high band sat at the cap, 0.000 dB over).
7. **The start.** After a tick the first second is heard only (as `live.js` does), then the made sound fades in over 2
   seconds (guessed). Nothing plays before the first second's measures.
8. **Intensity 0.** After the guard, a played sample is multiplied by 0 where the intensity is 0 at its moment, so the
   page plays exact zeros at intensity 0 whatever the effects' slow fades (`tinnitus`'s slew takes up to 1 second).
9. **Off.** Unticking the box, the microphone box or the camera stops the sound within 0.1 seconds, ends the player's
   node and drops what was made. Nothing heard or made is kept.
10. **Hooks for the tests.** `cameraState().playing` gives the player's latest output level (posted by its worklet) and
    the time of its first sample that is not 0.

## The tests, sized to what a person would hear

In node, in a new `web/tests/live-sound.test.mjs` (the voices' readings as `web/tests/sound-recorded.test.mjs` gets
them, by `uv run web/tests/sound_values.py recordings`):

1. The in-place cut of item 3, for each of the five effects over a two-channel test sound and a seed: pieces of 128
   samples, of 1 sample and of odd sizes give the whole call's samples within 1e-12 (`heartbeat` 1e-9, its beats being
   summed one by one).
2. The guard's statement of item 6 over four test rooms (a quiet room, speech-like bursts, a steady loud tone, a room
   that grows 20 dB louder halfway), each with the deliriant draft's made sounds at intensity 1, made in pieces: at every
   50th block and every block where a gain changes, the played sound's 0.4 second levels by channel and over channels,
   its largest sample and its high band's 0.4 second and 8 second levels (by `guard.js`'s own `windowLevels`,
   `channelLevels` and `toneLevels`, with 1600 blocks of silence before both) are at or under block j's caps, the level
   and the sample within 1e-9 of a part, the high band within 1e-6; the caps are never under the floors nor over the
   top; and over the steady tone the gain played is under 0.1 for no more than 40 blocks in a row.
3. At intensity 0 every played sample is 0, and after a drop to 0 mid-stream every sample from that moment is 0.
4. The same measures, seed and intensities give the same samples, made in pieces of any size.

In a browser (Chromium's fake microphone, as `web/tests/hear-room.test.mjs` uses: its sound file is 2 seconds of
silence, then 2 seconds of a tone), with "Come up" at None:

5. With the box unticked, the graph is AU-20's (the check at `hear-room.test.mjs` line 220 holds). With it ticked, the
   only nodes connected to the speakers are AU-20's gain of 0 and the player, and the player has no input: no node fed
   by the microphone's source reaches the speakers. `hear-room.test.mjs`'s check changes to say this, and only this.
6. With the deliriant draft at 1, `cameraState().playing` shows a first sample that is not 0 within 4 seconds of the
   tick (it may be small: the fade-in of item 7); the level is 0 within 0.1 seconds of each way out in item 9; a
   `devicechange` dispatched by hand (`navigator.mediaDevices.dispatchEvent(new Event('devicechange'))`) unticks the box.

## What not to do

- Do not play, keep or send a sample of the microphone. Do not turn on echo cancellation (AU-20's features rely on the
  room's level as it is).
- Do not edit a profile or the Python. Change the clip's path only as item 3 says.
- Do not change `guard.js`'s arithmetic for clips. The stream's guard is new code beside it, using its functions.

## Files

- May change: `web/lib/camera.js`, `web/lib/sound/live.js`, `web/lib/sound/listen-worklet.js`, the five effects' files
  under `web/lib/sound/` and `modal.js`, `worker.js`, `render.js` (an open-ended `SampleValues`, if needed), a new
  player worklet file, a new `web/lib/sound/stream.js` (or a name of your choice) for the stream's guard and making, the
  page's markup and app code for the box and the hook, `web/tests/hear-room.test.mjs` (item 5 only), the new test file,
  `web/README.md` ("The camera", "Sound", the table of files near its top and the sentence on which files use no Web
  Audio node), `docs/SOUND.md`, `docs/TESTS.md`.
- In the README, also say: sound that leaks from headphones into the microphone raises the made sounds' levels, and
  only the top bounds that.
- Every figure above is guessed unless it says otherwise. Write it so in each place it appears.

## Done when

The tests above pass, the quick Python tests and the page's sound tests pass, and the last message says: what a visitor
hears with the deliriant draft at 1 in a quiet room and while talking (from the node test's figures), the delay measured
in the browser test from a tick to the first sound, the longest a piece took to make in the worker, and anything left
undone.
