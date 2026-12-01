# IO-01: video files in and out

> **Status 2026-12-01:** done and merged. Report: `docs/reports/IO-01.md`. A `.webm` file is written as VP9,
> because it cannot hold H.264; the orchestrator accepted that, and the two guards the builder added.

**Branch:** `io-01-video-files`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download. `ffmpeg` must already be on the machine.

## Decides

Whether `sensorium render` can take a video file and write one. Today it takes a picture or a folder of PNG
frames, so a person has to split and join a clip by hand.

## Files

May touch: `sensorium/io.py`, `sensorium/cli.py`, a new `tests/test_video.py`, `.github/workflows/test.yml`
(only to make `ffmpeg` available), `CLAUDE.md` ("Commands" only), `docs/reports/IO-01.md`.

May not touch: `sensorium/render.py`, `sensorium/effects/`, `sensorium/profile.py`, `tests/golden/`.

## Do

1. In `sensorium/io.py`, read a video file's frames one at a time as uint8 RGB arrays, with its frame rate, by
   running `ffmpeg` and `ffprobe` as child processes and reading raw frames from a pipe. Do not hold the whole
   clip in memory. Do not add a Python dependency.
2. Write frames to a video file the same way. Use H.264 with `yuv420p` so that ordinary players open it. Pad
   an odd width or height by one pixel, because that pixel format needs even sizes, and say so in the output.
3. In `sensorium render`, an input that is a file with a video extension (`.mp4`, `.mov`, `.mkv`, `.webm`) is
   a clip. Its frame rate comes from the file unless `--fps` is given. An output with one of those extensions
   is written as a video. A folder still works as it does now, for input and for output.
4. Sound is dropped. Say so in the command's output when the input has a sound stream.
5. If `ffmpeg` is missing, end with a message that names it and status 2.
6. The hashes on record are of frames before they are encoded. Do not hash encoded video: its bytes depend on
   the `ffmpeg` build.

## Measure

- Seconds to render the 24-frame `disc` clip from a video to a video, and the peak memory, on the machine used.

## Done when

- `uv run pytest` passes, with these new tests in `tests/test_video.py`, each checked by breaking the code it
  covers:
  - A clip written from `synth.disc()` and read back has the same number of frames, the same size and the
    same frame rate, and each frame differs from its source by a mean of under 3 levels (encoding loses a
    little).
  - A frame rate that is not a whole number (30000/1001) survives the round trip to within 0.01.
  - A clip of odd width is written and read back, padded by one pixel.
  - Video in and folder out gives frames identical to rendering the decoded frames through the library.
  - With `ffmpeg` hidden from `PATH`, the command ends with status 2 and names `ffmpeg`.
- The tests run on CI and are not skipped there. If the runner has no `ffmpeg`, add a step that installs it.
  A test that skips when `ffmpeg` is missing is allowed only if CI is shown to run it.
- No pixels of any existing render move: `tests/test_golden.py` passes unchanged.

## Report

`docs/reports/IO-01.md`, on the order's branch. A table of each check with its command and last lines of
output, the two measurements, the CI run's result and head commit. Verified and not verified are kept apart.
This order changes no rendered pixels, so it needs no frames for a look check.
