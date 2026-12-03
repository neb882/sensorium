# AU-07: a guard for held high tones, then `tinnitus`

> **Status 2026-12-03:** written by the lane `lane-sound-dmt`. Part 1 (the guard) is sent first, after `sn-reader` read it. Part 2 (`tinnitus`)
> is sent only after the main session has seen the guard's rule and agreed, and after part 1 is merged into the lane.
> The rule is the adviser's recommendation of 2026-12-03, kept in the lane's notes
> (`docs/reports/lane-sound-dmt-notes.md`). It changes the loudness guard, so `sn-reader` reads it before it is sent.

**Branch:** `au-07-tone-guard`, from `lane-sound-dmt`. **For:** builder (Opus 5.5 at high effort: it touches the
loudness guard).

**Why.** `docs/SOUND.md` and `sensorium/sound/guard.py` say that nothing tells a held high tone from any other sound,
and that no effect that adds a tone is built before a guard for it exists (`CLAUDE.md`, "Sound gets a loudness
guard": high ringing tones can hurt hearing). `tinnitus` (<https://effectindex.com/effects/tinnitus>) is wanted for the
DMT and deliriant drafts.

## Part 1: the guard

1. **The rule,** in `sensorium/sound/guard.py`, as the last step of `guard` (after the peak step), always on. Its
   gains are at most 1, so the loudness guard's proofs still stand.
   - `E`: one Butterworth high-pass biquad (two poles) per channel at 1250 Hz, written as a plain recurrence (direct
     form, coefficients by the bilinear transform with the corner pre-warped, written out in the docstring). It is the
     high band: about -5.4 dB at 1 kHz, -1.7 dB at 1.5 kHz, -42 dB at 110 Hz.
   - `W`: a one-pole high-pass at 500 Hz, on the input only, for the weighted reference level.
   - `R`: the level of `W(input)` over its loudest 8 seconds (the whole clip if shorter).
   - `tone_cap = max(loudest 0.4 s level of E(input), R * 10 ** (-12 / 20), TONE_QUIET)`.
   - `held_cap`: the same, with 8-second windows: `max(loudest 8 s level of E(input), R * 10 ** (-12 / 20), TONE_QUIET)`.
   - `TONE_QUIET = QUIET_LEVEL * 10 ** (-12 / 20)`, -42 dB of full scale. Guessed.
   - Levels are the loudest single channel's, on the 5 ms block lines, as the loudness guard measures.
   - The caps are worked out from the input in `caps()` and carried in `Caps`; what the step did is carried in
     `Guarded` (`tone_gain`, the smallest gain it used, 1.0 if it did nothing).
   - Where a 0.4 s window of `E(output)` passes `tone_cap`, or an 8 s window passes `held_cap`: one gain for all
     channels, on the level step's gain line (the same 5 ms attack and release). Then measure `E` of the result again,
     and if any window is still over (the filter has memory, so a moving gain does not lower the band exactly),
     multiply the whole clip by one constant that brings it under. `E` is linear, so that last step is exact.
2. **Nothing else moves.** On the golden sound renders the step's gain must be exactly 1.0, so no hash under
   `tests/golden/sound/` changes. If one does, stop and report.
3. **The page.** `web/lib/guard.js` is the flash guard, and the page's sound guard (WB-28) is not merged: leave the
   page alone and say so in the report. Keep the step portable (plain recurrences) for WB-28 to port.
4. **The docstring says what is not held,** each in a sentence: a tone is not told from noise (a scene with highs of
   its own lets a tone as loud as those highs through); one bright burst in the loudest 8 seconds raises the held cap;
   nothing knows the listener's volume, and under the floors the output can be louder than the input; tones from 1 to
   1.5 kHz are held only in part, and a low drone rests on the loudness guard alone; stretches between block lines
   carry the loudness guard's bound; the high band of an AAC or Opus file is not measured; repeated plays and
   listeners who already have tinnitus are not considered. Correct the sentence in `guard.py` and `docs/SOUND.md` that
   says no such guard is built.

5. **What the reader found (`sn-reader`, 2026-12-03), settled here:**
   - The new fields go last with defaults: `Caps(..., tone_cap=..., held_cap=...)` and `Guarded(..., tone_gain=1.0)`.
     Update the tests that compare a `Caps` built from three values or a 3-tuple of `vars(caps(...))`
     (`tests/test_sound_guard.py` near lines 127, 128 and 138; `tests/test_sound_render.py` near 209), and the
     positional `Guarded(...)` in `render.py`.
   - Memory: run `E` and `W` in pieces of `CHUNK` rows with the filter's state carried, so that no filtered array of
     the sound's size is kept; `test_it_makes_one_copy_of_the_sound_and_no_second_array_of_its_size` must still pass
     as it is. If it cannot, stop and say why.
   - The CLI: `tone_gain` joins the minimum `_changed_sound_lines` reports, with its own words when it is the one that
     acted. `sensorium loudness` also measures `E` of the file against the input's tone and held caps and fails (status
     1) when over them, as it does for the level; update its message and the test in `tests/test_sound_files.py`.
   - Windows over a clip shorter than 8 seconds: the 8-second window of `E` and `R` are both taken over the whole clip
     when it is shorter (the mean over its length, not padded with silence).
   - Make the step a function of its own (`_tone_step`), and the loudness guard's part `_loudness`, so a test can
     compare the result with the loudness guard's alone.
   - The trim multiplies by a constant at most 1 after the peak step, so it cannot break `ceiling`. Say so.
   - The guard needs a rate above 2500 for the 1250 Hz corner. At 2500 or below the step does nothing and says so in
     the docstring (no tone above Nyquist to hold). The tone checks run at 44100 and 48000.
   - The cost: give the time for a minute of stereo at 48000 in the report.

### Checks (each proven by a break, with `PYTHONDONTWRITEBYTECODE=1`)

- Noise under 600 Hz at -20 dBFS with a 6 kHz sine at -20 dBFS added: every 0.4 s and 8 s window of `E(result)` is at
  or under its cap (within rounding).
- Sines at 110 and 250 Hz: the result is bit for bit the loudness guard's alone (the new step's gain 1.0).
- An 80 Hz rumble at -8 dBFS over a scene of noise under 600 Hz at -24 dBFS, with a 6 kHz tone: the tone comes out at
  `R - 12 dB` within 0.5 dB (work out `R` in the test from `W` of the input), well under the rumble's level. The rumble
  licenses no loud high tone.
- Silence with a 6 kHz tone: it comes out at -42 dBFS within 0.1 dB (not just under it, so that dropping
  `TONE_QUIET` fails).
- A burst: a 6 kHz tone 0.5 s on and 0.5 s off over low noise, over its cap, so the gain moves and `E` rings: every
  window under the caps. This is the test that removing the constant trim must fail; if it does not, find an input
  that does.
- A tone in one channel only: held in that channel.
- The four test sounds through every test profile with sound (`muffled`, `comb`, and `distortion` if AU-06 is in the
  base): the step's gain is 1.0.
- Breaks: remove the constant trim; measure the caps from the output instead of the input; drop `TONE_QUIET`. Each
  must fail a test.
- The tests of what you touched and the quick ones before a commit; CI runs the whole suite. Read the run on your head
  commit and give its conclusion and SHA.

## Part 2: `tinnitus` (not sent yet)

Written when part 1 is merged and the main session has agreed. In outline: `sensorium/sound/effects/tinnitus.py`, a
tone made in code and added, which reads the caps of part 1 (through `SoundContext`) and keeps itself under them;
shapes for video 1's DMT whine (rising from about 1.5 to above 4 kHz, wavering 4 to 10 times a second), the deliriant
bursts (3 to 4 seconds at 2.5 to 6.4 kHz, 10 to 19 dB under the scene) and video 10's carrier (7.35 to 7.41 kHz with
sidebands 680 Hz either side, held); randomness from one seed and the whole-number hash of `sensorium/lattice.py`.

## Report

`docs/reports/AU-07.md`, short: the rule as built, the checks, the breaks, the time the step takes on a minute of
stereo at 48000, and what is not held.
