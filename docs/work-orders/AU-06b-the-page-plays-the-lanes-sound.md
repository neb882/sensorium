# AU-06b: the page plays the lane's sound (AU-06's parts, the tone step, `tinnitus`)

> **Status 2026-12-03:** written by the lane `lane-sound-dmt` at the main session's ask, after WB-28 (the page's sound)
> merged. Not read by `sn-reader`: it ports the Python to the page and changes no Python. The port of the guard's tone
> step touches the page's loudness guard, so its checks are proven by breaks.

**Branch:** `au-06b-page-port`, already made by the lane at `6c01af1`: the lane's head `cdf8a39` with the session branch
merged in (step 1 of the main session's ask, done). Work on it. **For:** builder (Opus 5.5 at high effort: it touches
the page's loudness guard).

**Why.** The page plays a profile's `sound` list since WB-28 (`web/lib/sound/`, `web/README.md`, "Sound"), held to the
Python within 1e-6 by `web/tests/sound.test.mjs` with `web/tests/sound_values.py`. The lane built in Python, after
WB-28 branched: `auditory-distortion`'s waver, echo and room (AU-06), the guard's tone step for held high tones (AU-07
part 1) and `tinnitus` (AU-07 part 2). The page has none of them, so on this branch `web/tests/sound.test.mjs` fails on
the guard and on the voices (the Python's guard now has the tone step) and the page cannot play the lane's drafts.

## Do

1. **The tone step** in `web/lib/sound/guard.js`, as `sensorium/sound/guard.py` has it: the high band `E` and the
   weighting `W` as the same recurrences, the caps `tone_cap` and `held_cap` worked out from the input, the gain line and
   the constant trim, nothing at 2500 Hz or below. Run straight through, one sample at a time (the Python's segments
   side by side are a speed-up equal to that within 1e-12). Its caps reach effects through the context, as the Python's
   `SoundContext.caps` does.
2. **The waver, echo and room** in `web/lib/sound/auditory-distortion.js`, in the Python's order (waver, comb, echo,
   room), each skipped while its strength is 0, line for line with `sensorium/sound/effects/auditory_distortion.py`.
3. **`tinnitus`** as `web/lib/sound/tinnitus.js`, line for line with `sensorium/sound/effects/tinnitus.py` (one seed
   from the renderer's stream, every other number from `web/lib/hash.js`), registered where the page lists its sound
   effects, with its title for its box.
4. **The page's words.** Anything the page still cannot play is refused with words, as `recorded` is now. After this
   order nothing of the lane's should be refused; say so if something is.
5. **Tests**, as `web/tests/sound.test.mjs` does it: through `web/tests/sound_values.py`, the page within 1e-6 of the
   Python's `render_sound` for `tests/profiles/distortion.json`, `tests/profiles/tinnitus.json` and one draft with
   each (`psilocybin-11` or `psilocybin-20`, and `dmt-21`), on the test sounds at 44100 and 48000, intensities 0.5 and
   1; and the guard within 1e-6 on a case where the tone step acts (a 6 kHz tone over low noise, and a burst so the trim
   acts). Break the trim and the caps-from-the-input in `guard.js`, one at a time with the files put back, and see a
   test fail.
6. **The page's draft copies** stay as they are (the main session chooses which drafts the page offers). If a test
   needs `web/sound-effects.json` again, write it by its command only.

## Checks

- `node --test web/tests/sound.test.mjs web/tests/sound-page.test.mjs`: every test passes, including the three that fail
  on this branch now (the list of sound effects, the guard, the voices).
- The quick Python tests and `tests/test_sound*.py`, `tests/test_tinnitus.py` still pass (no Python is changed).
- CI on the branch's head: read it and give its conclusion and SHA. The lane merges this branch into `lane-sound-dmt`
  only when it is green.

## Report

`docs/reports/AU-06b.md`, short: what was ported, the largest difference from the Python for each effect and for the
guard, the breaks and the tests that failed, and the time the tone step takes in the page's worker for a minute of
stereo at 48000. Rows in `docs/TESTS.md` and `web/README.md` ("Sound": what the page plays, and the sentence that says
the tone step is not in the page, if there is one).
