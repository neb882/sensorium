# FX-56: how a value follows the sound: a lag, a slow fall, a floor, a middle band and a slow level

> **Status 2026-12-07:** written by the main session from the second model's reply 042, then read by `sn-reader` and
> its ten findings written in (it ran the Python features on the sounds the checks name). Ready. Branch `fx-56`, from
> the session branch once FX-51 is merged into it (the main session names the commit when it starts the builder).
> Python and page. A report file is not needed: the last message is the record.

## Why

The owner's pick of 2026-12-06 includes effects that follow the sound (`docs/PLAN.md`, step 2). The means is built
(FX-35): a picture parameter may hear the sound's `level`, `onset`, `low` or `high` (`docs/PROFILES.md`, "Hearing the
sound"). The second model watched and listened to seven references (reply 042, `docs/REFERENCES.md`, "How the
references' pictures follow their sound"). Its figures are its own readings, and nobody here has checked them. Where a
picture follows the sound, it does so in ways a profile cannot say today:

- **Late, and falling slower than it rose.** In video 23 a blur and a small zoom peak 0.33 to 0.42 s after a bird call,
  rise in 0.3 to 0.7 s and fall over 0.6 to 1.8 s. In the DMT replications the answers are 0.10 to 0.37 s late and fall
  over 0.4 to 1.5 s. Today a value moves with its feature at once and falls as fast as the feature does.
- **A middle band.** The second DMT replication's palette snaps on voice-like swoops between 0.6 and 1.5 kHz, and video
  23 answers sound between 0.6 and 4.5 kHz. Today there is only under 300 Hz (`low`) and over 2.5 kHz (`high`).
- **A slow level.** Video 8 and video 12 share only a slow swell with their sound, over 10 to 25 s and 12 to 20 s.
- **A floor.** Quiet sound should move nothing. Today a little sound moves a value a little.

The main session will set the drafts' `hears` after this order, from reply 042. This order changes no profile.

## What the code does today

- The features are worked out once a clip, at one sample every `step` seconds (two of the guard's 5 ms blocks; 0.01 s
  where the rate is a multiple of 200, 0.009977 s at 44100), by `sensorium/sound/features.py` (`hearing`) and
  `web/lib/sound/features.js` (in the sound worker), equal within 1e-9 (`web/tests/hears.test.mjs`). Each feature is
  scaled on its own, from the clip's 10th to its 99th percentile.
- The band filters are `low_coefficients` and `high_coefficients` (and their page twins), with their corners fixed at
  `LOW_CORNER` and `HIGH_CORNER`, run by the guard's `band_energies` (`sensorium/sound/guard.py`) and `bandEnergies`
  (`web/lib/sound/guard.js`), one coefficient set a call.
- `heardAt(features, seconds)` (page) and `Hearing.at` (Python) give the four at a time, by the straight line between
  two samples. The page's features travel from the worker (`web/lib/sound/worker.js`, about lines 101 to 103, which
  names the four in its transfer list) through `web/lib/sound/player.js` (about line 268, which copies the four by name)
  to the draw.
- A parameter's value is `clip(curve(i) + waves + sum over hears of depth(i) * feature(t), low, high)`: `valuesOf` in
  `web/lib/profile.js` (about lines 457 to 459) and `EffectUse.values` in `sensorium/profile.py` (about line 112), each
  reading `heard[one.feature]`. The closed list's values hear the sound too (`web/app.js`, `web/lib/save-video.js`).
- A `hears` entry is `{ feature, depth }`. Both loaders refuse any other key (`_hears` and `checkHears`).

## The changes

1. **Two new features**, appended after `high` in `FEATURES` (`features.py`, `features.js`) and in `HEARD`
   (`sensorium/profile.py`, `web/lib/profile.js`), worked out in the same steps and order in both languages, equal within
   1e-9:
   - `middle`: as `level`, of the sound between 600 Hz and 2.5 kHz: a two-pole Butterworth high-pass at 600 Hz, then a
     two-pole Butterworth low-pass at 2.5 kHz, each of the existing filters' form, run one after the other on each
     channel from silence. It is 0 where `rate <= 2 * HIGH_CORNER`, as `high` is.
   - `slow`: the mean of `level` over the `round(10 / step)` samples that end at the sample, the sample included (fewer
     at the start of a clip: the mean of what there is). It is worked out from what came before only, so that a live
     microphone can use it later.
   - **The guard is not changed.** Give the coefficient functions a corner argument whose default is today's corner, and
     add a function that runs two coefficient sets in a row, beside `band_energies` and `bandEnergies` and not in place
     of them. The guard's own tests pass unchanged.
   - The worker's transfer list and the player's copy carry the two new features. An empty sound gives them as it gives
     the four today.
2. **Three new keys of a `hears` entry**, each optional, each a number, worked out by one function in each language,
   `shaped(series, floor, fall, lag, step)`, which returns a new series of the same length:

   | Key | Range | What it does | Absent |
   | --- | --- | --- | --- |
   | `floor` | 0 to 0.9 | each sample less `floor`, over `1 - floor`, never under 0: sound under the floor moves nothing | 0 |
   | `fall` | 0 to 3 seconds | sample `k` is the larger of itself and sample `k - 1` of the result times `exp(-step / fall)` | 0: no hold |
   | `lag` | 0 to 0.5 seconds | sample `k` is the straight line of the series before it at index `k - lag / step`, held at sample 0 below it | 0 |

   They apply in that order: the floor, then the fall, then the lag.
3. **How a value reads its shaped series.** `heardAt(features, seconds)` and `Hearing.at(seconds)` keep their
   signatures and what they return today. Add a third, optional argument, the profile: then the result also holds,
   under a key made from the entry (its feature, floor, fall and lag, for example `onset|0|1|0.3`), the shaped series
   at that time, for every entry of the profile's `effects` and of its `closed` list that has any of the new keys. Work
   each shaped series out once for a features object and a profile and keep it: a `WeakMap` on the features object in
   the page (a new features object comes with each new sound), a dictionary on the `Hearing` in Python. `valuesOf` and
   `EffectUse.values` read an entry with none of the new keys under its feature's name, as today, and an entry with any
   of them under its key. Every caller that passes a profile's values a `heard` (the live page, the save, `clip`, the
   closed list, `sensorium render`) passes the profile.
4. **Checks of the shape** in both loaders, with the same words: a key out of its range, a key that is not a number,
   and an unknown key are refused. `sensorium check` and the page's parse agree, as they do for `feature` and `depth`
   today.

Not in this order: an answer kept to one part of the frame, any profile's values, the microphone, and the sound list
(a parameter of the `sound` list still hears nothing).

## The rules

- A `hears` entry with none of the new keys, and a parameter with no `hears`, give the value they gave before, to the
  last bit.
- A clip with no sound has every feature at 0, the new two included, and every shaped series at 0.
- Intensity 0 is the input unchanged. The same sound gives the same features and values on every run.
- Every figure (the band's corners, the 10 seconds, the ranges) is guessed from reply 042. Mark it so in the code's
  comments and in `docs/PROFILES.md`.

## Checks

Each test that guards intensity 0 or repeatability must fail when the code it covers is broken: break it, see it fail,
restore it, and run with `PYTHONDONTWRITEBYTECODE=1`.

1. **The two features, page against Python,** within 1e-9, at 48000 and at 44100, on the test sounds
   `web/tests/hears.test.mjs` uses and on one made as `tests/test_hears.py` makes its bands (about lines 46 to 52):
   stretches of 100 Hz, 1 kHz and 6 kHz at equal level, one after another. In the 1 kHz stretch `middle` is at least
   0.9 and `low` and `high` are under 0.1. On a 14-second sound with a tone from 2 to 6 seconds, `slow` rises while the
   tone plays and is under its peak by 10 seconds, and at every sample it equals the mean of `level` over the samples
   the rule names.
2. **`shaped` on given series,** in both languages and equal within 1e-9, on arrays written in the test (not on
   sound), at `step` 0.01 and at 0.009977:
   - `lag` 0.3 moves a single peak 30 samples later at `step` 0.01; at 0.009977 the result is the straight line the
     rule names.
   - `fall` 1.0: 100 samples after a single peak of 1 (at `step` 0.01), the value is `exp(-1)` within 1e-9.
   - `floor` 0.5: a series that never passes 0.5 gives 0 throughout; a sample of 1 gives 1.
   - All three: the order floor, fall, lag, checked against the same series shaped by hand.
3. **Nothing else moves:** the existing tests of `hears` (`tests/test_profile.py`, `tests/test_hears.py`,
   `web/tests/hears.test.mjs`, `web/tests/hears-page.test.mjs`, and the drafts' tests) pass. The one assertion that
   lists the four features (`web/tests/hears.test.mjs`, about line 105) is made to read `FEATURES`. A profile whose
   entries have none of the new keys gives the same values, to the last bit, with and without the profile passed to
   `heardAt`.
4. **The loaders refuse alike:** `lag` 0.6, `fall` -1, `floor` 1 and an unknown key `attack`, each with the same words
   from `sensorium check` and the page's parse.
5. **The page's values from shaped series:** `tests/profiles/hears.json`, changed in the test so that the `onset` entry
   of `vividness` has `lag` 0.3 and `fall` 1.0, drawn by the page over the test clip with sound. At three times, the
   page's value of `vividness` equals `valuesOf` with `heard` worked out in Node from the same samples (as
   `web/tests/hears-page.test.mjs` does), within 1e-9.
6. **Intensity 0:** `tests/test_hears.py`'s intensity-0 test also runs with `lag`, `fall` and `floor` set.

Breaks to try, each of which must fail a test: the shaping applied in another order (check 2); `slow` worked out over a
window centred on the sample (check 1); the floor left out of the Python only (check 2); the profile not passed to
`heardAt` in the save path (check 5, or a test you add for the save).

## Documents

- `docs/PROFILES.md`, "Hearing the sound": the two features in the table of features, the three keys in the table of
  keys, the order they apply in, and their standing.
- `docs/TESTS.md`: the rows of the test files you change or add.
