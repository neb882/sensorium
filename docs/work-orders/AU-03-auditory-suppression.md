# AU-03: auditory suppression, the first sound effect

> **Status 2026-12-01:** written, not started. It waits for AU-02 to be merged and to pass on CI.

**Branch:** `au-03-auditory-suppression`, from `main` after AU-02 is merged. **Worktree:** given in the brief.
**For:** builder. **Budget:** a short sitting. No download. No new package.

## Decides

Whether one real effect can go the whole way: from a profile, through the sound of a video, under the guard,
into a file. The effect is the Effect Index's
[auditory suppression](https://effectindex.com/effects/auditory-suppression): sounds seem farther off,
quieter and muffled. Its entry names dissociatives first. The first reference video is described with
muffling in three of its states: ketamine, deliriants and alcohol (`docs/REFERENCES.md`, "The sound of the
four videos", described and not measured).

It is the first effect because it is the simplest and the safest. It only takes sound away: a filter that
averages and a gain below 1 cannot make any sample larger than the input's largest.

**Nobody listens to anything this order makes.** Do not play a rendered sound, and do not send one to any
person. The order's pictures of the spectrum and its numbers are what the orchestrator checks.

## Files

May touch: a new `sensorium/sound/effects/auditory_suppression.py`, a new `tests/test_auditory_suppression.py`,
a new `tests/test_sound_golden.py`, a new `tests/profiles/muffled.json` with its `tests/golden/muffled.json`
and a new `tests/golden/sound-muffled.json`, a new `tools/spectrum.py` with its line in `tools/README.md`,
`docs/PROFILES.md` (only the sentence that says no sound effect is built), `CLAUDE.md` (the table of what the
tests prove, and the count of effects if it gives one), `docs/reports/AU-03.md` and `docs/reports/AU-03/`.

May not touch: anything else in `sensorium/` (the guard, `render_sound`, `io.py`, the profile loader and the
command line are AU-02's and stay as they are), anything under `web/`, any existing file in `tests/golden/`
or `tests/profiles/`, any existing test, `docs/EFFECTS.md`, `docs/PROGRESS.json`.

If the foundation seems wrong or lacking, stop and report. Do not change it here.

## Do

1. The effect is named `auditory-suppression`, with `index_entry` left true. Its summary: "Takes out the high
   notes and turns the sound down."
2. Its parameters:

   | Name | Range | Default | Kind | Raising it |
   |---|---|---|---|---|
   | `muffling` | 0 to 1 | 0 | strength | Replaces more of the sound by a copy with its high notes taken out. At 1 only that copy is left. |
   | `quieting` | 0 to 1 | 0 | strength | Turns the sound down: it is multiplied by `1 - quieting`. At 1 it is silence. |
   | `cutoff` | 200 to 8000, in Hz | 1500 | character, not steady | Lets more high notes through the muffled copy. Above this frequency the copy fades by 12 dB for each doubling. |

   Standing of the ranges and of the default 1500: guessed. The description of the first reference video
   puts the ketamine state's cut at about 1.5 to 3 kHz and the alcohol state's between about 600 Hz and
   3 to 5 kHz, with the level 6 to 12 dB lower in the blinks. Those are estimates by ear.
   `cutoff` is not multiplied by time, so it is not steady and may take waves.
3. The arithmetic, for each channel on its own, with every value read at its own sample `n`:

       a[n]  = 1 - exp(-2 * pi * cutoff[n] / rate)
       s1[n] = s1[n-1] + a[n] * (x[n]  - s1[n-1])        with s1[-1] = 0
       s2[n] = s2[n-1] + a[n] * (s1[n] - s2[n-1])        with s2[-1] = 0
       y[n]  = (1 - quieting[n]) * ((1 - muffling[n]) * x[n] + muffling[n] * s2[n])

   Work it sample by sample in float64, in this order. `a` is worked out for the whole clip with
   `numpy.exp`, and the two running sums in a plain loop over Python floats. [The page's version will be a
   worklet that runs the same four lines for each sample, so the lines are the definition. The trial ran ten
   seconds of stereo at 48000 in 0.2 seconds this way.]
4. With `muffling` and `quieting` both 0 at every sample, `apply` returns `samples` itself.
5. Say in the effect's own text what it is built to and what it leaves out. The entry also speaks of sound
   seeming far away: a room's echo that would give that distance is not built yet. The muffled copy is a
   gentle filter, two averaging steps in a row. A steeper cut is not built yet.
6. `tests/profiles/muffled.json`, class `test`, with one picture entry and one sound entry, so that it goes
   through both paths: under `effects`, `colour-suppression` with `greyness` on `[[0, 0], [1, 0.4]]`; under
   `sound`, `auditory-suppression` with `muffling` on `[[0, 0], [1, 0.9]]`, `quieting` on `[[0, 0], [1, 0.5]]`
   and `cutoff` on `[[0, 3000], [1, 800]]`. Standing `guessed`, source "Chosen to exercise the renderer."
   Its picture hashes go in `tests/golden/muffled.json`, written as `tests/test_golden.py` says.
7. `tools/spectrum.py FILE OUT.png [SECONDS]`: a picture of a file's sound, for the report. Time runs left to
   right and frequency bottom to top, from 0 to half the sample rate, with louder as lighter, over a range of
   90 dB. Use `io.read_sound`, the first channel, stretches of 1024 samples taken every 256 under a Hann
   window, `numpy.fft.rfft`, and Pillow. Mark 1, 2, 4 and 8 kHz at the side.

## Measure

- Seconds for `render_sound` through `muffled.json` at intensity 1 on 60 seconds of two-channel `noise` at
  48000. The trial's loop took about 1.2 seconds for that much sound. Stop and report if it takes over 30.
- For `noise` and `sweep` at 48000, at intensities 0, 0.5 and 1 through `muffled.json`: the level under
  500 Hz, from 500 to 2000 Hz and above 2000 Hz, in dB, and the largest sample. The trial measured, for
  `noise` at intensity 1, 7 dB less under 500 Hz and 26 dB less above 2000 Hz.
- What the guard did in each of those renders. It should do nothing: `level_gain` and `peak_gain` both 1.0.

## Done when

`uv run pytest` passes here and on CI, with no test skipped and every test that exists unchanged, and with
these new tests in `tests/test_auditory_suppression.py`, each checked by breaking the code it covers with
`PYTHONDONTWRITEBYTECODE=1` set. Values are handed to the effect as one array for each parameter, as
`render_sound` does.

- **A known tone in gives a known tone out.** A `tone` of 2 seconds at 250, 1000 and 4000 Hz, with `cutoff`
  1000, `quieting` 0 and `muffling` 0.5 and 1, at 44100 and 48000. The size of the tone in the second half of
  the result, over 0.25, equals `abs((1 - m) + m * h * h)` within 1 part in 10,000, with
  `h = a / (1 - (1 - a) * exp(-1j * w))`, `a = 1 - exp(-2 * pi * 1000 / rate)` and `w = 2 * pi * hertz / rate`,
  worked out in the test. Read the tone's size by multiplying with `exp(-2j * pi * hertz * n / rate)` and
  taking twice the size of the mean. At 48000 the trial measured 0.500714 for 1000 Hz and 0.060185 for
  4000 Hz at `muffling` 1, and 0.587067 for 1000 Hz at `muffling` 0.5.
- **Turning down is exact.** `muffling` 0 and `quieting` 0.5 give the input times 0.5, equal to the last bit.
- **Two sample rates agree.** For the same tone and values at 44100 and 48000, the two sizes above differ by
  at most 0.2 dB, for cutoffs of 200, 1000, 4000 and 8000 and tones of 100, 440, 1000, 4000 and 8000 Hz. The
  trial's formula gave at most 0.15 dB. [The two rates cannot agree exactly: the filter's steps are one
  sample long, and a sample is a different length at each rate.]
- **It never makes a sample larger.** For `noise`, `clicks` and `sweep`, over `muffling` 0.25, 0.5 and 1,
  `cutoff` 200, 1500 and 8000 and `quieting` 0 and 0.5: the largest sample of the result is at most the
  largest of the input.
- **Silence stays silence:** zeros in give zeros out, at any values.
- **The values are read at each sample.** With `muffling` 0 for the first half of a `noise` and 1 for the
  second, the first half of the result equals the input and the second does not.
- **One and two channels.** Each channel of a two-channel result equals the result for that channel alone.
- **Under the guard.** Through `render_sound` with `muffled.json` at intensities 0.5 and 1, for every test
  sound at 44100 and 48000: `level_gain` and `peak_gain` are 1.0 and `not_finite` is 0.
- **Intensity 0** through `muffled.json` gives the input's samples back, the same object.
- **Less high than low.** `noise` at 48000 through `muffled.json` at intensity 1 loses at least 20 dB above
  2000 Hz and at most 9 dB under 500 Hz.
- The tests of `tests/test_sound_effects.py` find the effect by themselves and pass.

In `tests/test_sound_golden.py`:

- **The changed sound is the same on every machine.** For every profile in `tests/profiles/` that has a
  `sound` list: `tone`, `sweep`, `clicks` and `noise` at 44100 and 48000 with two channels, rendered at
  intensities 0.5 and 1 with seed 0, have the SHA-256 of `numpy.rint(samples * 32767).astype("<i2").tobytes()`
  on record in `tests/golden/sound-<profile>.json`. It is written with
  `SENSORIUM_UPDATE_GOLDEN=sound-<profile>`, one file a profile. The test fails if no profile has a `sound` list.

Through the command line, in `tests/test_auditory_suppression.py`:

- A clip of the `disc` frames with `sweep`, written as `.mkv`, rendered with `muffled.json` at intensity 1 to
  `.mkv`: the decoded output equals `render_sound` of the decoded input, as 24-bit numbers, exactly. The
  command prints that the sound was changed by `auditory-suppression`, and does not print the guard's line.
  `sensorium loudness OUT --against IN` ends with status 0.
- The same at intensity 0: the sound's packet hash equals the input's.
- `sensorium effects --sound` lists the effect and its three parameters, and `sensorium check` on
  `muffled.json` says `1 effects, 1 sound effects`.
- `git diff --stat main -- web/` is empty, and `npm test` passes with the count it has on `main`.

Stop and report if the hashes in `tests/golden/sound-muffled.json` differ on CI, and say by how much the
samples differ.

For the orchestrator's check, which stands where the look check stands for a picture, save under
`docs/reports/AU-03/`, made with `tools/spectrum.py`: the spectrum of `sweep` and of `noise` at 48000, each
at intensities 0, 0.5 and 1 through `muffled.json`, side by side and labelled. The clips they are made from
go in `out/`, which git ignores. Save no sound file under `docs/` or anywhere else that git tracks.

## Report

`docs/reports/AU-03.md`, on the order's branch. A table of each check with its command and last lines of
output, each break and the test it failed, the measurements, the CI run's result and head commit for both
jobs, and the pictures by path with what each shows. Verified and not verified are kept apart. Say in the
report that no rendered sound was played or sent. What the orchestrator compares the pictures with is the
entry's description: the high notes go, and the level falls. Whether it sounds like the effect is for the
owner, after the checks of AU-02's step 13.
