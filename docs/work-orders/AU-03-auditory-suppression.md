# AU-03: auditory suppression, the first sound effect

> **Status 2026-12-02:** read against the code as built, mended and sent to a builder.

**Branch:** `au-03-auditory-suppression`, from `main` after AU-02b is merged. **Worktree:** given in the
brief. **For:** builder. **Budget:** a short sitting. No download. No new package.

## Changes after the read of 2026-12-02

This order was written before any sound code existed. A reader built the effect from the arithmetic below in
a scratch copy and ran it against `main` as it is now: the arithmetic gives the order's figures (0.500714,
0.060185 and 0.587067 at 48000, the same at 44100), the effect passes `tests/test_sound_effects.py`, chunk
sizes of 1000 and 65536 give identical output, and a 360-second two-channel render takes 8.5 seconds. These
things change. Where the text below differs, this section holds.

- **Four existing tests assert that no sound effect exists, and must change with it.** They may be edited,
  each to this meaning and no further:
  - `tests/test_sound_render.py::test_the_stand_ins_are_registered_for_one_test_only`: the registry holds the
    real effects and nothing else outside the stand-ins' own test.
  - `tests/test_sound_render.py::test_every_profile_in_the_repository_still_loads_and_does_nothing_to_sound`:
    every profile but `tests/profiles/muffled.json` has no `sound` entries, and no profile under
    `web/profiles/` has a `sound` key.
  - `tests/test_sound_files.py::test_effects_sound_says_so_when_none_is_built`: it becomes a test that
    `effects --sound` lists `auditory-suppression` with its three parameters.
  - `tests/test_sound_files.py::test_effects_sound_lists_the_stand_ins_as_effects_lists_the_picture_effects`:
    the list is the stand-ins and the real effects.
- **Words that become false are yours to make true,** and the two tests of `tests/test_sound_files.py` that
  pin such words (the `render --help` text and the README's sentence) change with them: "no sound effect is
  built yet" in `sensorium/cli.py`'s help, in `README.md` (twice), in the texts of
  `sensorium/sound/__init__.py` and `sensorium/sound/effects/__init__.py`, in `CLAUDE.md` (its first
  paragraph, the `sound/` line under "Start here", the line on `docs/SOUND.md`, and the rows of the tests'
  table for the sound tests), in `docs/SOUND.md` and in `docs/PROFILES.md` (both places). One effect is
  built; no profile under `web/profiles/` uses it; nobody has listened to it.
- **The effect is registered with `@register_sound`** and imports `SoundEffect` and `register_sound` from
  `sensorium.sound`, as the stand-ins in `tests/soundtools.py` do. `apply` reads the module's `CHUNK` when it
  is called, so that a test can set it.
- **What `cutoff` is, said exactly,** in the parameter's text and in `docs/SOUND.md`: it is the filter's own
  corner. The muffled copy is 6 dB down at `cutoff`, 3 dB down at about 0.64 times it, and falls by 12 dB
  for each doubling above it. [The second model's measurements give "half the energy lost above" a
  frequency (`docs/REFERENCES.md`, "The reference sound, measured by a second model"), which is the 3 dB
  point. Someone turning those into a profile needs the two told apart.]
- **`tests/profiles/muffled.json`** has `"format": 1`, `"name": "muffled"`, `"class": "test"` and an
  `about`, as every profile does, with an empty `effects` list if the loader allows one and otherwise one
  picture effect left at its defaults.
- **The check on an `.mp4`:** it is `sensorium render` that prints the line naming `aac` and the 0.25 dB, and
  since AU-02b's second round that line also says the largest single sample is not held in that type of
  file. `sensorium loudness OUT --against IN` then ends with status 0. The `.mkv` render prints the line
  that the sound was changed by the profile and encoded as `flac`.
- **A test sound beside a picture is made at the picture's length:** `disc()` is 24 frames, so a 2-second
  sweep beside it is cut to 1 second.
- **"Never makes a sample larger"** is held with a relative allowance of 1e-12 for rounding in the mix.
- **Measures that the text leaves open:** a level "under 500 Hz" (or in any band) is the summed power of the
  whole clip's spectrum in that band, in decibels against the same sum for the input. The reader got -7.0,
  -15.2 and -26.2 dB for the three bands at 48000 where the text says 7.1 and 26.2: give what you measure
  and do not pin a figure a test cannot reach. `tools/spectrum.py`'s `[SECONDS]` is how much to read from
  the start, the whole file if left out. The clips for it are written with `io.write_video` beside the
  `disc` frames, under `out/`. The hashes in `tests/golden/sound/muffled.json` are keyed by the test
  sound's name, one for each sound of `sensorium/sound/synth.py`, each at its table's own length, written
  with `-n 0`.
- **Not built here, and to be said in the effect's text:** the longer tail. The reference's ketamine state
  doubles the time a call takes to die away (the same section of `docs/REFERENCES.md`). This effect makes
  sound quieter and duller and adds no echo or room.
- **A sound or video file is never committed.** `tests/test_rules.py` now fails if one is anywhere in the
  repository, tracked or not: every clip you make goes under `out/` or a temporary folder.

## Decides

Whether one real effect can go the whole way: from a profile, through the sound of a video, under the guard,
into a file. The effect is the Effect Index's
[auditory suppression](https://effectindex.com/effects/auditory-suppression): sounds seem farther off,
quieter and muffled. Its entry names dissociatives first (`docs/SOUND.md`).

What it is built to. A second model listened to the first reference video (`docs/REFERENCES.md`, "What a
second model saw and heard in video 1"). Its account of the ketamine state's birdsong is the target, with
the standing "described by a second model":

| What the reference does to the sound | Where it comes from | This order |
|---|---|---|
| Quieter: the state's loudest moment is 4 dB under the opening's | measured from the file by the second model, and the orchestrator's own measurement agreed to a tenth of a decibel | built: `quieting` |
| Duller from 02:27, heavily muffled from 02:40 | by ear | built: `muffling` and `cutoff` |
| Hollow, as if through a tube | by ear | not built yet. It is a short swept echo, which belongs to `auditory-distortion`. |
| Far off | by ear | not built yet. It needs a room's echo. |

It is the first effect because it is the simplest and the safest. It only takes sound away: a filter that
averages and a gain below 1 cannot make any sample larger than the input's largest.

**Nobody listens to anything this order makes.** Do not play a rendered sound, and do not send one to any
person. The order's pictures of the spectrum and its numbers are what the orchestrator checks.

## Files

May touch: a new `sensorium/sound/effects/auditory_suppression.py`, a new `tests/test_auditory_suppression.py`,
a new `tests/test_sound_golden.py`, a new `tests/profiles/muffled.json` with its `tests/golden/muffled.json`
(the picture's hashes, which `tests/test_golden.py` asks of every profile), a new
`tests/golden/sound/muffled.json` (the sound's hashes), a new `tools/spectrum.py` with its line in
`tools/README.md`, `docs/PROFILES.md` (only the sentence that says no sound effect is built), `CLAUDE.md`
(the table of what the tests prove, and the first paragraph's count of what is built),
`docs/reports/AU-03.md` and `docs/reports/AU-03/`.

May not touch: anything else in `sensorium/` (the guard, `render_sound`, `io.py`, the profile loader and the
command line are AU-02a's and AU-02b's and stay as they are), anything under `web/`, any existing file in
`tests/golden/` or `tests/profiles/`, any existing test or `tests/soundtools.py`, `docs/EFFECTS.md`,
`docs/SOUND.md`, `docs/PROGRESS.json`. No file goes straight into `tests/golden/` but `muffled.json`.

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

   Standing of the ranges and of the default 1500: guessed. An earlier description of the same video puts
   the ketamine state's cut at about 1.5 to 3 kHz, by ear. A `quieting` of 0.369 is the reference's 4 dB: the
   trial measured 4.0000 dB for it. `cutoff` is not multiplied by time, so it is not steady and may take
   waves.
3. The arithmetic, for each channel on its own, with every value read at its own sample `n`:

       a[n]  = 1 - exp(-2 * pi * cutoff[n] / rate)
       s1[n] = s1[n-1] + a[n] * (x[n]  - s1[n-1])        with s1[-1] = 0
       s2[n] = s2[n-1] + a[n] * (s1[n] - s2[n-1])        with s2[-1] = 0
       y[n]  = (1 - quieting[n]) * ((1 - muffling[n]) * x[n] + muffling[n] * s2[n])

   Work it sample by sample in float64, in this order. [The page's version will be a worklet that runs the
   same four lines for each sample, so the lines are the definition.]
4. Work through the clip in pieces of `CHUNK = 65536` samples, with `s1` and `s2` carried from one piece to
   the next. In each piece, `a` comes from `numpy.exp` and the two running sums from a plain loop over Python
   floats. The size of a piece must not change any sample. [A Python list of a whole clip's samples takes
   about 32 bytes a sample, so three of them for six minutes of sound would hold over 1.5 GB. Measured in the
   trial: 60 seconds of two-channel sound at 48000 took 0.84 seconds this way, and a render of 360 seconds
   held 1156 MB at its most, 5 MB more than a stand-in that only multiplies.]
5. With `muffling` and `quieting` both 0 at every sample, `apply` returns `samples` itself.
6. Say in the effect's own text what it is built to and what it leaves out: the table under "Decides". The
   muffled copy is a gentle filter, two averaging steps in a row. A steeper cut is not built yet.
7. `tests/profiles/muffled.json`, class `test`, with one picture entry and one sound entry, so that it goes
   through both paths: under `effects`, `colour-suppression` with `greyness` on `[[0, 0], [1, 0.4]]`; under
   `sound`, `auditory-suppression` with `muffling` on `[[0, 0], [1, 0.9]]`, `quieting` on `[[0, 0], [1, 0.5]]`
   and `cutoff` on `[[0, 3000], [1, 800]]`. Standing `guessed`, source "Chosen to exercise the renderer."
   Its picture hashes go in `tests/golden/muffled.json`, written as `tests/test_golden.py` says.
8. `tools/spectrum.py FILE OUT.png [SECONDS]`: a picture of a file's sound, for the report. Time runs left to
   right and frequency bottom to top, from 0 to half the sample rate, with louder as lighter, over a range of
   90 dB. Use `io.read_sound`, the first channel, stretches of 1024 samples taken every 256 under a Hann
   window, `numpy.fft.rfft`, and Pillow. Mark 1, 2, 4 and 8 kHz at the side.

## Measure

- Seconds for `render_sound` through `muffled.json` at intensity 1 on 60 seconds of two-channel `noise` at
  48000. Stop and report if it takes over 30.
- For `noise` and `sweep` at 48000, at intensities 0, 0.5 and 1 through `muffled.json`: the level under
  500 Hz, from 500 to 2000 Hz and above 2000 Hz, in dB, and the largest sample. The trial measured, for
  `noise` at intensity 1, 7.1 dB less under 500 Hz and 26.2 dB less above 2000 Hz.
- **How near the guard's caps the effect comes.** The guard now allows nothing over the input's own loudest
  moment, so an effect that takes little away has little room. For `tone`, `sweep`, `clicks` and `noise`
  with two channels, a `sweep` played backwards, and a `tone` followed by silence, at 44100 and 48000, at
  intensities 0.01, 0.05, 0.25, 0.5 and 1, through `muffled.json` and through a profile written for the
  measurement with `muffling` on `[[0, 0], [1, 1]]`, `cutoff` flat at 8000 and no `quieting`: the loudest
  window, the loudest single channel and the largest sample, each as a part of the input's, and both of the
  guard's gains. The trial's 140 renders:

  | Profile | Intensity | Loudest window, as a part of the input's | Guard |
  |---|---|---|---|
  | `muffled.json` | 1 | at most 0.478 (6.4 dB under) | did nothing |
  | `muffled.json` | 0.5 | at most 0.745 (2.6 dB under) | did nothing |
  | `muffled.json` | 0.01 | at most 0.995 (0.04 dB under) | did nothing |
  | `muffling` alone at 8000 Hz | 0.01 to 1 | at most 0.999993 (0.00006 dB under) | did nothing |

  Report every render in which a gain is below 1, with the gain. Do not leave one out. [The trial found
  none. A filter can still move a little energy from one window into the next, so one may turn up.]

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
- **The reference's 4 dB.** `muffling` 0 and `quieting` 0.369 lower the loudest window of a `tone` by 4.0 dB,
  within 0.01.
- **Two sample rates agree.** For the same tone and values at 44100 and 48000, the two sizes above differ by
  at most 0.2 dB, for cutoffs of 200, 1000, 4000 and 8000 and tones of 100, 440, 1000, 4000 and 8000 Hz. The
  trial's formula gave at most 0.15 dB. [The two rates cannot agree exactly: the filter's steps are one
  sample long, and a sample is a different length at each rate.]
- **It never makes a sample larger.** For `noise`, `clicks` and `sweep`, over `muffling` 0.25, 0.5 and 1,
  `cutoff` 200, 1500 and 8000 and `quieting` 0 and 0.5: the largest sample of the result is at most the
  largest of the input. The trial measured at most 0.99993 of it.
- **Silence stays silence:** zeros in give zeros out, at any values.
- **The values are read at each sample.** With `muffling` 0 for the first half of a `noise` and 1 for the
  second, the first half of the result equals the input and the second does not.
- **The size of a piece changes nothing.** Three seconds of two-channel `noise` with `muffling` and `cutoff`
  that change along the clip give equal samples with `CHUNK` at 1000 and at 65536.
- **One and two channels.** Each channel of a two-channel result equals the result for that channel alone.
- **Under the guard, with room to spare.** Through `render_sound` with `muffled.json`, for `tone`, `sweep`,
  `clicks` and `noise` with two channels at 44100 and 48000: `not_finite` is 0, `level_gain` and `peak_gain`
  are 1.0, and the loudest window and the loudest single channel are at most 0.76 of the input's at
  intensity 0.5 and at most 0.49 at intensity 1. [The second half of the check is what makes the first one
  safe: the gains are 1.0 because the effect is well under the caps, measured above, and not by luck.]
- **Under the guard, with almost no room.** Through the measurement's second profile, `muffling` alone at
  8000 Hz, for the same sounds at intensities 0.01 and 1: both gains are at least 0.999. The test's failure
  message gives the gains. [The trial measured 1.0 in every case. A gain a hair under 1 would be the guard
  doing its work, so the check allows 0.01 dB and the report states what was found.]
- **Intensity 0** through `muffled.json` gives the input's samples back, the same object.
- **Less high than low.** `noise` at 48000 through `muffled.json` at intensity 1 loses at least 20 dB above
  2000 Hz and at most 9 dB under 500 Hz.
- The tests of `tests/test_sound_effects.py` find the effect by themselves and pass.

In `tests/test_sound_golden.py`:

- **The changed sound is the same on every machine.** For every profile in `tests/profiles/` that has a
  `sound` list: `tone`, `sweep`, `clicks` and `noise` at 44100 and 48000 with two channels, rendered at
  intensities 0.5 and 1 with seed 0, have their `sound_digest` on record in
  `tests/golden/sound/<profile>.json`, through `check_sound_hashes` of `tests/soundtools.py`. The file is
  written with `SENSORIUM_UPDATE_GOLDEN=sound/<profile>`, one file a profile. The test fails if no profile
  has a `sound` list.

Through the command line, in `tests/test_auditory_suppression.py`:

- A clip of the `disc` frames with `sweep`, written as `.mkv`, rendered with `muffled.json` at intensity 1 to
  `.mkv`: the decoded output equals `render_sound` of the decoded input, as 24-bit numbers, exactly. The
  command prints that the sound was changed by `auditory-suppression`, and does not print the guard's line.
  `sensorium loudness OUT --against IN` ends with status 0.
- The same to `.mp4`: `sensorium loudness OUT --against IN` ends with status 0, and the line names `aac` and
  the 0.25 dB.
- The same at intensity 0: the sound's packet hash equals the input's.
- `sensorium effects --sound` lists the effect and its three parameters, and `sensorium check` on
  `muffled.json` says `1 effects, 1 sound effects`.

By hand, and written into the report with its output, since no test on CI can run it:
`git diff --stat main -- web/` prints nothing; `npm test` passes with the count it has on `main`; and
`git status` shows `docs/reports/AU-03.md` and the pictures under `docs/reports/AU-03/` as new files before
they are committed.

Stop and report if the hashes in `tests/golden/sound/muffled.json` differ on CI, and say by how much the
samples differ.

For the orchestrator's check, which stands where the look check stands for a picture, save under
`docs/reports/AU-03/`, made with `tools/spectrum.py`: the spectrum of `sweep` and of `noise` at 48000, each
at intensities 0, 0.5 and 1 through `muffled.json`, side by side and labelled. The clips they are made from
go in `out/`, which git ignores. Save no sound file under `docs/` or anywhere else that git tracks.

## Report

`docs/reports/AU-03.md`, on the order's branch. A table of each check with its command and last lines of
output, each break and the test it failed, the measurements with the table of how near the caps the effect
comes, the CI run's result and head commit for both jobs, the checks by hand, and the pictures by path with
what each shows. Verified and not verified are kept apart. Say in the report that no rendered sound was
played or sent. What the orchestrator compares the pictures with is the described target: the high notes go,
and the level falls. Whether it sounds like the reference's ketamine state is for the owner, after the
checks of AU-02b's step 7.
