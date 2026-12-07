# FX-56: how a value follows the sound: a lag, a slow fall, a floor, a middle band and a slow level

> **Status 2026-12-07:** written by the main session from the second model's reply 042. Not yet read. Branch `fx-56`,
> from the session branch once FX-51 is merged into it (the main session names the commit when it starts the builder).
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

- The features are worked out once a clip, 100 times a second, by `sensorium/sound/features.py` (`hearing`) and
  `web/lib/sound/features.js` (in the sound worker), equal within 1e-9 (`web/tests/hears.test.mjs`).
- `heardAt(features, seconds)` (page) and `Hearing.at` (Python) give the four at a time, by the straight line between
  two samples.
- A parameter's value is `clip(curve(i) + waves + sum over hears of depth(i) * feature(t), low, high)`: `valuesOf` in
  `web/lib/profile.js` and the matching code in `sensorium/profile.py` (`_read(one.depth, intensity) * heard[...]`).
- A `hears` entry is `{ feature, depth }`. Both loaders refuse any other key (`_hears` and `checkHears`).

## The changes

1. **Two new features**, in both languages, in the same steps and order, equal within 1e-9:
   - `middle`: as `level`, of the sound between 600 Hz and 2.5 kHz. Use a two-pole Butterworth high-pass at 600 Hz
     followed by the existing low-pass's form at 2.5 kHz, written as the existing filters are. It is 0 at a rate of 5000
     or under, as `high` is.
   - `slow`: the mean of `level` over the 10 seconds before the sample, the sample included (fewer at the start of a
     clip: the mean of what there is). It is worked out from what came before only, so that a live microphone can use it
     later.
2. **Three new keys of a `hears` entry**, each optional, each a number:

   | Key | Range | What it does | Absent |
   | --- | --- | --- | --- |
   | `floor` | 0 to 0.9 | the feature less `floor`, over `1 - floor`, and never under 0: sound under the floor moves nothing | 0 |
   | `fall` | 0 to 3 seconds | the entry's feature falls no faster than an exponential of this time: at each sample, the larger of the feature and the sample before times `exp(-0.01 / fall)` | 0: no hold |
   | `lag` | 0 to 0.5 seconds | the entry reads its feature `lag` seconds earlier: at `t - lag`, held at the first sample before the clip's start | 0 |

   They apply in that order: the floor, then the fall, then the lag. Work each entry's shaped series out once a clip
   from the 100-a-second series, not on each frame. A frame between two samples takes the straight line between them,
   as today.
3. **Checks of the shape** in both loaders, with the same words: a key out of its range, a key that is not a number,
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

1. **The two features, page against Python:** on the test sounds `web/tests/hears.test.mjs` uses (and one made in code
   with a tone at 1 kHz that starts at 2 s and stops at 6 s), `middle` and `slow` agree within 1e-9. The 1 kHz tone
   lifts `middle` to at least 0.9 and leaves `low` and `high` under 0.1. `slow` rises over the 10 seconds after the
   tone starts and is the same at every sample as the mean of `level` before it.
2. **The shaped series,** in both languages and equal within 1e-9, on a sound made in code with one click at 1.0 s:
   - `lag` 0.3: the entry's peak is at 1.3 s, within one sample, and its value is the unshaped feature's at 1.0 s.
   - `fall` 1.0: one second after the peak the value is `exp(-1)` times the peak, within 0.01. Without `fall` it is 0 by
     then.
   - `floor` 0.5: a feature that never passes 0.5 gives 0 throughout. A feature of 1 gives 1.
3. **Nothing else moves:** the existing tests of `hears` (`tests/test_profile.py`, `web/tests/hears.test.mjs`,
   `web/tests/hears-page.test.mjs`, and the drafts' tests) pass unchanged, and a profile whose entries have none of the
   new keys gives the same values, to the last bit, on a sound with clicks and tones.
4. **The loaders refuse alike:** `lag` 0.6, `fall` -1, `floor` 1 and an unknown key `attack`, each with the same words
   from `sensorium check` and the page's parse.
5. **A draw that hears:** one page test draws `tests/profiles/hears.json`, changed in the test to add `lag` 0.3 and
   `fall` 1.0 to one entry, over a clip with sound, and its parameter at 1.3 s after a click is larger than at 1.0 s.

Breaks to try, each of which must fail a test: the shaping applied in another order; `slow` worked out over a window
centred on the sample; the floor left out of the Python only.

## Documents

- `docs/PROFILES.md`, "Hearing the sound": the two features in the table of features, the three keys in the table of
  keys, the order they apply in, and their standing.
- `docs/SOUND.md`: one line under what the picture hears, if it has such a place.
- `docs/TESTS.md`: the rows of the test files you change or add.
