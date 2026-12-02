# IO-02: video whose frame rate varies

> **Status 2026-12-02:** written.

**Branch:** `io-02-variable-frame-rate`, from `main`. **Worktree:** given in the brief. **For:** builder (the
smaller model will do: it changes how frames are read, not how a picture is computed). **Budget:** one sitting.
No download.

## Decides

How `sensorium` reads a video whose frames are not evenly spaced. Phone recordings are often of this kind.

The review of 2026-12-02 found a mismatch, and the orchestrator made it happen again:
- `sensorium/io.py`'s `probe_video` (around line 169) takes `avg_frame_rate` first.
- `read_video` (around line 197) asks ffmpeg for raw frames with no rate. For such a file ffmpeg gives them
  evenly at `r_frame_rate`, repeating frames to fill the gaps.

The case, measured by the orchestrator:
- **The input.** 60 frames over 3.93 seconds, with `r_frame_rate` 30/1 and `avg_frame_rate` 900/59, and AAC
  sound of 3.92 seconds. It is made from ffmpeg's `testsrc` by keeping two frames of every four (`select`), with
  `-fps_mode vfr`.
- **The command.** `sensorium render vfr.mp4 -p tests/profiles/example.json -i 0 -o vfr-out.mp4` printed "118
  frames written … 15.254 frames a second", with status 0.
- **The output.** Its picture lasts 7.74 seconds and its sound 3.92 seconds. The picture is twice as long as the
  input's, and the sound ends half way. Intensity 0 does not give the input back.

The flash count is of the file as written, so that rule holds. Its seconds are wrong, though.

## Files

May touch:

- `sensorium/io.py`, `sensorium/cli.py` (only if the rate's handling needs it), and `tests/test_video.py` or a
  new `tests/test_variable_rate.py`;
- `CLAUDE.md`, only the "What the tests prove" row of the test file you add or change;
- `docs/reports/IO-02.md`.

## Do

1. **Read and write at one rate.** The rate the frames are read at is the rate the output is written at and the
   rate `render` is told.
   - Use the average rate (`avg_frame_rate`) and have ffmpeg give frames at that rate, with its `fps` filter at
     that rate as a fraction. Each output frame is then the input frame shown at that moment.
   - A file whose frames are evenly spaced must give the same frames as now, bit for bit. The video and sound
     tests that exist must pass unchanged, and no hash may move.
2. **Keep the sound where it was.**
   - The sound is carried or changed as now.
   - Its length against the picture's is what `tests/test_sound.py` already holds: cut to the picture.
3. **Say it.** When the two rates differ, the command line prints one line saying that the file's frames are not
   evenly spaced, and the rate it read them at.

## Checks

In the test file:

- **The case above.**
  - Make the clip in the test with ffmpeg, as the case says, with its sound.
  - Render it at intensity 0 to `.mp4`.
  - The output's picture lasts as long as the input's, within one frame at the written rate.
  - Its frame count is that length times the rate, within 1.
  - Its sound lasts as long as its picture, within 0.1 seconds.
- **Frames at their moments.** Make the input from frames that each carry their own number as a flat grey level
  (a different level for each kept frame). At intensity 0, each output frame's level is that of the input frame
  shown at its time, within what encoding loses.
- **Evenly spaced files unchanged.** A file whose frames are evenly spaced gives the same frames as before the
  change (compare with `read_video` as it was, kept in the test, on the clips the video tests make).
- **The message.** It is printed for the uneven file and not for an even one.
- **Breaks.** Each new check's code is broken once and seen to fail, with `PYTHONDONTWRITEBYTECODE=1`.
  `uv run pytest` passes. It needs ffmpeg and does not skip without it.

## Report

`docs/reports/IO-02.md`, with:

- the change;
- the case before and after (lengths of picture and sound, frame counts);
- the frame levels test's figures;
- each break, and what failed.
