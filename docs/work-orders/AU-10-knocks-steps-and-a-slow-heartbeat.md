# AU-10: knocks, steps and a slow heartbeat, made in code (deliriant)

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast", by the deliriant and ketamine lane, at the
> main session's word of 2026-12-03 (the id is reserved for this lane). It touches loudness: the lane orchestrator
> read it against the loudness rules before sending it. Not read by `sn-reader`.

**Branch:** `au-10-knocks-and-heartbeat`, from `lane-deliriant-ketamine`. **For:** builder (the larger builder model
at high effort). **Python only, part 1.** The page's version is part 2 of this order, sent once WB-28 (sound in the
page) is merged into the lane; do not start it.

**Why.** The owner said yes on 2026-12-03 to sound that is not in the video ("Whatever we need to do in order to make
the final outputs experientially accurate"). Video 5 has sudden knocks and a slow heartbeat (`docs/SOUND.md`, the table
beside the references), and the Effect Index's own example of `auditory-hallucination` is a knock when a visitor is
due. `docs/research/sound/report.md` (on `ccr-3336c323-o8d9o0`; read it there with `git show` if it is not in the
lane yet), the table of `auditory-hallucination`, rows "Expected sounds" and "A heartbeat, breathing", and its build 5,
give the method: modal synthesis, a short impulse into a few damped resonances, rare and placed in the room. Size it
small: no breathing, no ring, no music.

Do not touch `sensorium/sound/effects/auditory_hallucination.py`: other orders (AU-08) change it.

## Do

1. **`sensorium/sound/effects/knocks.py`,** name `knocks`, title "Knocks and steps that nobody makes",
   `index_entry = False`, `built_to` the Effect Index's example of `auditory-hallucination` (a knock) and video 5's
   knocks (`docs/SOUND.md`). Now and then a short run of knocks, or a few footsteps, sounds somewhere in the room.
   - A knock is a short impulse (a few milliseconds of shaped noise) into 3 to 8 damped resonances between about 80
     and 900 Hz, as a wooden door rings (each resonance a two-pole recurrence, as `auditory_hallucination.py` writes
     its resonators, so the page can repeat it). A run is 2 to 4 knocks about 0.15 to 0.35 seconds apart. A step is a
     duller thud (resonances lower and more damped, a softer impulse) in a run of 3 to 6, about 0.5 seconds apart.
     Each event's door or floor, its place between the ears and its distance (far is low-passed, as the voices' wall)
     come from the hash.
   - `amount`, 0 to 1, default 0, the strength: how loud, against the clip's own level over the 3 seconds before, as
     `auditory-hallucination`'s `amount` is (and the guard's quiet level over silence).
   - `every`, 4 to 60 seconds, default 15: the mean time between events, uneven by the hash, never under 4 seconds.
   - `steps`, 0 to 1, default 0.3: the share of events that are steps; the rest are knocks.
   - `near`, 0 to 1, default 0.3: 0 far off and muffled, 1 close.
2. **`sensorium/sound/effects/heartbeat.py`,** name `heartbeat`, title "A slow heartbeat", `index_entry = False`,
   `built_to` video 5's slow heartbeat (`docs/SOUND.md`). Two low thumps (lub and dub, about 0.25 seconds apart, the
   second softer), each a short impulse into one or two damped resonances between about 30 and 80 Hz, repeated at
   `rate`.
   - `amount`, 0 to 1, default 0, the strength: as above.
   - `rate`, 40 to 90 beats a minute, default 55, wavering by a few percent beat to beat from the hash.
   - Nothing above about 200 Hz: a heartbeat is felt more than heard.
3. **Both** take one number from the renderer's stream and every other number from the repository's whole-number hash
   (`sensorium/lattice.py`), drawn in seconds, so 44100 and 48000 give the same events. Neither holds a tone: every
   resonance dies away (say each resonance's time to fall by 60 dB in the module's text, all under 1 second). The
   loudness guard runs after them as after every sound effect.
4. **Test profiles** under `tests/profiles/` (as `muffled.json` and `comb.json` hold sound effects) and the sound
   hashes as the other sound effects have them. Rows in `docs/SOUND.md` (a section each, as the voices have) and
   `docs/TESTS.md`.

## Checks (few)

- At `amount` 0 each returns the very array; repeatable; `uv run sensorium effects --sound` lists both.
- `knocks`: over 120 seconds of silence at `every` 4 and `uneven` from the hash, no two events start under 4 seconds
  apart, and each knock's energy has fallen by 60 dB within 1 second; the events at 44100 and 48000 start at the same
  seconds (within a millisecond).
- `heartbeat`: at `rate` 60 over 30 seconds there are 30 lub-dub pairs (within one); nothing above 250 Hz is more than
  40 dB under the thumps' peak band.
- Loudness: through `render_sound` at `amount` 1 over the four test sounds (as `docs/reports/AU-04.md` measured), the
  guard's gains and the loudest window are reported; no window of the output is louder than the input's loudest, as
  the guard holds. Break the guard's call for one effect and see a loudness test fail; say so.
- CI runs the whole suite; run the tests of what you touched and the quick ones before a commit.

## Listen

Write `out/au10/listen.mkv`: 30 seconds of the photograph pan (`out/lack/pan.mp4` looped, or a still) with the test
sound `synth` makes for a dim room (or quiet noise), through a profile with `knocks` (`amount` 0.6, `every` 6) and
`heartbeat` (`amount` 0.4), counted with `uv run sensorium flash` and measured with `uv run sensorium loudness
out/au10/listen.mkv --against <input>`. Give both results in the report. Nobody listens to it before both pass.

## Report

`docs/reports/AU-10.md`, short. No draft: the lane orchestrator makes it.

## Part 2: the page (sent 2026-12-03, after WB-28 was merged into the lane)

**Branch:** `au-10-page`, from `lane-deliriant-ketamine`. **For:** builder (the smaller builder model; the checks are
written down). Python unchanged.

1. `web/lib/sound/knocks.js` and `web/lib/sound/heartbeat.js`, ports of `sensorium/sound/effects/knocks.py`,
   `heartbeat.py` and `sensorium/sound/modal.py`, in 64-bit numbers, as `web/lib/sound/auditory-hallucination.js`
   ports the voices (the same hash, `web/lib/hash.js`; the seed from the Python's stream as the voices' tests take it).
   Add both to `MODULES` in `web/lib/sound/render.js`. Nothing else in the page changes: the boxes come from
   `web/sound-effects.json`, which lists both already.
2. Tests in `web/tests/sound.test.mjs` (keep the rows together): `tests/profiles/knocks.json`,
   `tests/profiles/heartbeat.json` and `docs/drafts/dph-datura-30.json` through the page's `renderSound` equal the
   Python's `render_sound` within 1e-6 and stay under the caps, on the sweep, the noise and the clicks at the rates the
   file uses now and at intensities 0, 0.5 and 1 (seconds long enough that at least one knock run and two beats fall
   inside: use `every` 4 in a copy if needed). At intensity 0 the page's sound is the input's.
3. Rows in `web/README.md` ("Sound") and `docs/TESTS.md`. Do not copy any draft to `web/profiles/`: that is the main
   session's.

**Checks:** the new tests pass (`node --test web/tests/sound.test.mjs`), the module list and the quick tests pass, and
CI on the head is green. Break the port of one resonance's decay and see the 1e-6 test fail; say so.

**Report:** a section "Part 2" in `docs/reports/AU-10.md`.
