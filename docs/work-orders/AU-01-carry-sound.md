# AU-01: carry a video's sound through unchanged

> **Status 2026-12-01:** done and merged. Report: `docs/reports/AU-01.md`.

**Branch:** `au-01-carry-sound`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether a rendered video keeps its sound. Today `sensorium render` drops it. The owner brought sound into
scope on 2026-12-01. Changing the sound comes later and is not in this order: this one only carries it.

## Files

May touch: `sensorium/io.py`, `sensorium/cli.py`, a new `tests/test_sound.py`, `tests/test_video.py` (only
where a test there states that sound is dropped), `CLAUDE.md` ("Commands" only), `docs/reports/AU-01.md`.

May not touch: `sensorium/render.py`, `sensorium/effects/`, `sensorium/profile.py`, `tests/golden/`,
`.github/workflows/`.

## Do

1. `write_video` takes one more argument, the file to take sound from, and `None` means no sound. With it, the
   written video carries that file's first sound stream beside the new picture.
2. Copy the sound stream as it is, without decoding it, wherever the output's file type can hold it. Where it
   cannot (a `.webm` file holds only Opus and Vorbis sound), encode it as Opus and report that it was encoded
   again. Decide by the stream's codec and the output's extension, and write the table of which goes with
   which into the function's first lines.
3. In `sensorium render`, a video in and a video out carries the sound by default. `--no-sound` drops it.
4. If `--fps` is given and differs from the file's own rate, the picture's length changes and the sound would
   no longer fit. Drop the sound and say why.
5. The sound in the output is never longer than the picture.
6. When the output is a folder of frames, the sound is dropped and the command says so, as it does now.
7. Replace the line `the sound of the input is dropped` by a line that says what happened to the sound in each
   case: carried unchanged, encoded again as which codec, dropped and why. Print nothing about sound when the
   input has none.
8. The frames still go through the pipe one at a time. The sound is read from the input file by the same
   `ffmpeg` process that writes the output, not through Python.

## Measure

- Seconds to render the 24-frame `disc` clip from a video with sound to a video, with and without
  `--no-sound`.

## Done when

- `uv run pytest` passes here and on CI (the runner's `ffmpeg` is a newer version than this machine's), with
  these tests in `tests/test_sound.py`, each checked by breaking the code it covers, with
  `PYTHONDONTWRITEBYTECODE=1` set:
  - The tests make their own clip with sound: the `disc` frames and a tone from `ffmpeg`'s own tone source.
    No sound file is added to the repository.
  - `.mp4` in and `.mp4` out: the output has exactly one sound stream, with the input's codec, sample rate and
    channel count, and the hash of its sound packets equals the hash of the input's. Use `ffmpeg`'s own
    hashing of a copied stream for both.
  - The same holds when the profile changes the picture (`tests/profiles/example.json` at intensity 1).
  - `.mkv` out from the same input: the same checks.
  - `.webm` out from an input with AAC sound: the output's sound is Opus, its length is within 0.05 seconds of
    the input's, and the command says it was encoded again.
  - An input without sound gives an output without a sound stream, and the command prints nothing about sound.
  - `--no-sound` gives an output without a sound stream.
  - `--fps` different from the file's rate gives an output without sound, and the command says why.
  - An input whose sound is longer than its picture gives an output whose sound is no longer than its picture,
    to within 0.05 seconds.
  - A folder as output prints that the sound was dropped.
- No test skips. `tests/test_golden.py` passes unchanged.

## Report

`docs/reports/AU-01.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurement, the table of codecs and file types, the CI run's result and head commit. Verified and
not verified are kept apart. This order moves no rendered pixels and changes no sound, so it needs no look
check.
