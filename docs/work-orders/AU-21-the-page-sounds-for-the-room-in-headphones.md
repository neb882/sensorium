# AU-21: the page's sounds for the room, in headphones

> **Status 2026-12-07:** Written by the main session from an adviser's design (its figures were tried in a model, not in
> a browser) and waiting for `sn-reader`. Branch `au-21`, from the session branch (the main session names the commit when
> it starts the builder). For a builder on the page. Page tests. A report file is not needed: the last message is the
> record.

## Why

The owner's pick 4 (`docs/PLAN.md`, "The owner's picks of 2026-12-06") is the microphone with the camera, for
headphones. AU-20 built its first half: in camera mode a tick box lets the microphone's sound move the picture, and
nothing is played (`web/lib/camera.js`, `web/lib/sound/live.js`). This order builds the next part: the sounds the page
makes itself (knocks, a heartbeat, a ringing, static and voices with no words) play in headphones while the camera
shows the room, at levels that follow the room as the microphone hears it.

The room's own sound is not played in this order. Played back, it can howl through speakers, and a cap taken from "the
loudest so far" climbs with the howl, since the microphone hears it (an adviser's model of one delay and one gain:
a coupling of 1.2 or more took the output to full scale). The muffled room waits for AU-21b, after a measurement on a
real device. So the microphone's sound is still never played, kept or sent, and the page's line saying so stays true.

## What to build

1. **The box.** In camera mode, while "Let the picture hear the room" is ticked, a second tick box: "Play the page's
   sounds in headphones". Under it, one line: "Only with headphones on. Through speakers the microphone would hear
   them." Ticking it is the visitor's statement that they wear headphones; nothing plays without it. It is unticked at
   the start, when the microphone box is unticked, when the camera stops, and when the device's audio devices change
   (`navigator.mediaDevices`' `devicechange`): then the sound stops at once and the box is unticked. The camera's notice
   (`MICROPHONE_HEARD`, camera.js) stays as it is: no sample of the microphone is played.
2. **What plays.** The profile's `sound` list's made sounds only: `knocks`, `heartbeat`, `tinnitus`, `static` and
   `auditory-hallucination`, each as it makes its sound in a clip, summed, at the profile's values at the camera's
   intensity at that moment (the camera's come-up as the picture's). The other effects of the list (`auditory-suppression`,
   `auditory-distortion`, `auditory-enhancement`, `orbit`, `pulse`, `auditory-misinterpretation`) change a clip's own sound
   and are left out here; say so in `web/README.md`. Where a made sound reads the clip's sound (its level or largest
   sample over the last 3 seconds), it reads the microphone's instead, from the block measures below. A profile with
   none of the five plays nothing and the box says "This profile makes no sound of its own" in place of its line.
3. **The effects cut in place.** Each of the five gets a function for "the added sound of samples a to b", given the
   room's block measures up to b, and state that carries events, phrases and filters across calls. Its `apply` calls
   it once over the whole clip, so the clip and the stream run one code. `web/tests/sound.test.mjs` already holds
   `apply` to the Python: it must pass unchanged. A new test: for each of the five over a test sound and a seed, pieces
   of 128 samples, of 1 sample and of odd sizes give the whole call's samples within 1e-12 (`heartbeat` 1e-9, its beats
   being summed one by one). An event or a phrase is made whole at its start, as today, and its samples are handed out
   over the calls it spans. `schedule`, `beats` and `bursts` run open-ended: the events that start before b, in order,
   the same as a clip's schedule over any length that covers them.
4. **Where it is made.** The sound worker (`web/lib/sound/worker.js`, which already holds the four readings for the
   voices) makes it; an AudioWorklet plays it from a ring and posts the microphone's measures; an empty ring is silence.
   (One knock took 4.9 ms on average and 28.7 ms at worst to make in node, against a quantum of 2.67 ms: the worklet
   cannot make them.) The measures each 5 ms block: the energies by channel, the largest sample, and what
   `guard.js`'s `caps`, `windowLevels`, `channelLevels` and `toneLevels` need (its high band at 1250 Hz and its weight at
   500 Hz), worked out in the worklet from the past only. They go to the worker, which makes sound up to the latest
   measured block and runs the guard below on it.
5. **The guard, on a stream.** What can be held and tested: counting 8 seconds of silence before the start, what the
   page has played so far is at or under `caps()` of what the microphone has heard so far, never under the quiet floors
   and never over a top. Concretely:
   - the caps are guard.js's own (`caps`, from the microphone's measures so far, with 1600 blocks of silence before the
     start), raised to the floors (`QUIET_LEVEL`, `QUIET_PEAK`, `TONE_QUIET`) and lowered to a top: a level of -20 dB of
     full scale, a sample of -6 dB, a high band of -32 dB (guessed). They go back to the floors at each tick of the box
     and after each stop;
   - the guard's level and peak steps run over the made sound as a sliding computation, with 82 blocks (0.41 seconds)
     of look-ahead: a block is played only once the 82 blocks after it are made. So the made sound answers the room and
     the slider about 0.41 seconds late, which is the price of holding a 0.4 second level without pumping (an adviser's
     trial: a cap met with 10 ms of look-ahead turned a steady tone into bursts, 7 dB over the cap at their tops);
   - the tone step: each 0.4 second window of the high band of what is played is held 0.1 dB under the 8 second cap so
     far (guessed). An 8 second window is a mean of 20 such windows, so it follows with no 8 second budget;
   - `tinnitus`'s own hold of its whine and crackle to half of `heldCap` reads the cap so far.
6. **The start.** After a tick the first second is heard only (as `live.js` does), then the made sound fades in over 2
   seconds (guessed). Nothing plays before the first second's measures.
7. **Intensity 0.** At intensity 0 the page plays exact zeros, whatever the box.
8. **Off.** Unticking the box, the microphone box or the camera stops the sound within 0.1 seconds, ends the worklet's
   node and drops what was made. Nothing heard or made is kept.

## The tests, sized to what a person would hear

In node, in a new `web/tests/live-sound.test.mjs`:

1. The in-place cut of item 3, for each of the five effects.
2. The guard's statement of item 5 over four test sounds (a quiet room, speech-like bursts, a steady loud tone, a room
   that grows 20 dB louder halfway), each with the deliriant draft's made sounds at intensity 1: for every prefix on the
   block line, what is played is at or under the caps of what was heard so far (by guard.js's own `windowLevels`,
   `channelLevels`, `toneLevels` and largest sample, with 1600 blocks of silence before both), never under the floors and
   never over the top; and over the steady tone no block is silenced for longer than the guard's hold.
3. At intensity 0 every played sample is 0.
4. The same measures, seed and intensities give the same samples, made in pieces of any size.

In a browser (Chromium's fake microphone, as `web/tests/hear-room.test.mjs` uses):

5. With the box unticked, the graph is AU-20's (the test at hear-room.test.mjs:220 holds). With it ticked, the only paths
   to the speakers are AU-20's gain of 0 and the player's node, which has no input: no node fed by the microphone's source
   reaches the speakers. `hear-room.test.mjs`'s check changes to say this, and only this.
6. With the deliriant draft at 1, sound is played within 4 seconds of the tick; it stops within 0.1 seconds of each way
   out in item 8; `devicechange` unticks the box.

## What not to do

- Do not play, keep or send a sample of the microphone. Do not turn on echo cancellation (AU-20's features rely on the
  room's level as it is).
- Do not edit a profile, the Python or the clip's path except as item 3 says.
- Do not change `guard.js`'s arithmetic for clips. The stream's guard is new code beside it, using its functions.

## Files

- May change: `web/lib/camera.js`, `web/lib/sound/live.js`, the five effects' files under `web/lib/sound/`, `worker.js`,
  a new worklet file, a new `web/lib/sound/stream.js` (or a name of your choice) for the stream's guard and making, the
  page's markup and app code for the box, `web/tests/hear-room.test.mjs` (item 5 only), the new test file,
  `web/README.md` ("The camera", "Sound"), `docs/SOUND.md`, `docs/TESTS.md`.
- Every figure above is guessed unless it says otherwise. Write it so in each place it appears.

## Done when

The tests above pass, the quick Python tests and the page's sound tests pass, and the last message says: what a visitor
hears with the deliriant draft at 1 in a quiet room and while talking (from the node test's figures), the delay
measured in the browser test from a tick to the first sound, and anything left undone.
