# IO-02: video whose frame rate varies

> **Status 2026-12-02:** built and merged (`docs/reports/IO-02.md`).

**Branch:** `io-02-variable-frame-rate`, from `main`. **Worktree:** given in the brief. **For:** builder (the
smaller model will do: it changes how frames are read, not how a picture is computed). **Budget:** one sitting.
No download.

## Decides

How `sensorium` reads a `.mp4` or `.mov` file whose frames are not evenly spaced. Phone recordings are often of
this kind.

**The fault.** The review of 2026-12-02 found a mismatch, and the orchestrator made it happen again.
- `sensorium/io.py`'s `probe_video` (line 169) takes `avg_frame_rate` first.
- `read_video` (line 197) asks ffmpeg for raw frames with no rate. For such a file ffmpeg gives them evenly at
  `r_frame_rate`, repeating frames to fill the gaps.

**The case.**
- The input: 60 frames over 3.93 seconds, `r_frame_rate` 30/1, `avg_frame_rate` 900/59, AAC sound of 3.92
  seconds.
- The command: `sensorium render vfr.mp4 -p tests/profiles/example.json -i 0 -o vfr-out.mp4`. It printed "118
  frames written … 15.254 frames a second", with status 0.
- The output: its picture lasts 7.74 seconds and its sound 3.92 seconds. Intensity 0 does not give the input back.

**The fix, as tried.** The reader patched a copy of `read_video` with ffmpeg's `fps` filter at the average rate.
That one change gave 60 frames and 3.933 seconds, with the sound carried unchanged. With the default rounding, the
frames of evenly spaced files stayed the same, bit for bit:
- in `.mp4`, `.mov`, `.mkv` and `.webm`;
- at 24, 25, 12, 10, 15, 7.5, 1, 30000/1001, 24000/1001, 60000/1001, 29.97, 23.976 and 59.94 frames a second;
- with 1, 2, 6 and 24 frames;
- with pictures or sound that start late, and in a turned clip.

It was tried on ffmpeg 6.1.1. CI runs 8.0.1.

**Not covered by this order.**
- **Uneven `.mkv` and `.webm` files.** For these, ffprobe gives an average rate equal to `r_frame_rate` even when
  the frames are uneven, and neither stream has a duration or a frame count. The fix does not change them. They
  stay as they are, and the report says so.
- **A picture that starts after 0.** It still leaves the sound short by that start, as before. `sound_count`
  stays the count of packets.

## Files

May touch:

- `sensorium/io.py`;
- `sensorium/cli.py`, for the message;
- a new `tests/test_variable_rate.py`;
- `CLAUDE.md`, only its "What the tests prove" row (required);
- `docs/reports/IO-02.md`.

## Do

1. **Read at the file's own average rate.**
   - `read_video` gives ffmpeg the `fps` filter at the probed rate, written as a fraction: `Fraction(info.fps).limit_denominator(100000)`, as `write_video` does (line 394). Do not format the float.
   - Give no `round` option. The default (`near`) is the one that keeps evenly spaced files bit for bit. With `up`
     or `down`, 52 of 80 `.mkv` and `.webm` clips differed.
2. **`--fps` is unchanged.** `read_video` always reads at the file's own average rate. `--fps` still only
   relabels, as now (`tests/test_video.py`, `test_fps_given_on_the_command_line_beats_the_files`).
3. **The second rate, and a message.**
   - Add `nominal_fps: float = 0.0` as the last field of `VideoInfo`, from `r_frame_rate`.
   - When `abs(fps - nominal_fps) > 1e-3 * nominal_fps`, `sensorium render` and `sensorium flash` print one line to
     standard output. It says that the file's frames are not evenly spaced, and the rate they were read at.
   - The line does not contain the word "sound": `tests/test_video.py` (line 144) asserts that "sound" is not in
     the output for an even file.
   - It is printed with or without `--fps`.

## Checks

In `tests/test_variable_rate.py`.

**The case.**
- Make the clip in the test:
  - picture: ffmpeg `testsrc=size=320x180:rate=30:duration=4`, through `-vf "select='lt(mod(n\,4)\,2)'"` with
    `-fps_mode vfr`, as libx264 in yuv420p;
  - sound: `sine=duration=3.92`, as AAC;
  - file type: `.mp4`.
- First assert, with ffprobe, that the input is uneven: 60 video packets, and `r_frame_rate` different from
  `avg_frame_rate`. Then the test cannot pass on an even file.
- Render it at intensity 0 to `.mp4`. Then:
  - the output has 60 frames (118 before the change);
  - its picture's `duration`, as ffprobe gives it for the stream, is the input's within one frame;
  - its sound's `duration` is the picture's within 0.1 seconds.

  Take the lengths from ffprobe, not from frames over rate.

**Frames at their moments.**
- Make 120 flat-grey frames, frame `j` at the level `16 + 12 * (j % 18)`. Keep 2 of every 4 with the same
  `select`, `-fps_mode vfr`, `.mp4`.
- Read the packets' `pts_time` with ffprobe (`-show_entries packet=pts_time`).
- Output frame `k` of `read_video` is expected to be the last kept frame whose time is strictly below
  `(k + 0.5)` times the tick, the tick being one over the average rate. That is the rule of the `fps` filter's
  default rounding. "The last at or before `k` times the tick" disagrees on 29 of 60 frames.
- Each frame's mean level is the expected one within 2.5. The reader measured 1.0 through `read_video`, and 2.0
  through `sensorium render -i 0` to `.mp4` and back.

**Evenly spaced files unchanged.**
- Keep `read_video` as it was in the test.
- Compare its frames with the new one's, bit for bit, on:
  - `.mp4`, `.mkv` and `.webm` clips;
  - at 24 and 30000/1001;
  - one clip of a single frame.
- This guards against a regression. It cannot fail if the new code does nothing; the case above is what fails
  without the change.

**The message.** It is printed for the uneven file, by `render` and by `flash`, and not for an even one.

**Breaks.** Each new check's code is broken once and seen to fail, with `PYTHONDONTWRITEBYTECODE=1`.
`uv run pytest` passes. It needs ffmpeg and does not skip without it.

## Report

`docs/reports/IO-02.md`, with:
- the change;
- the case before and after: lengths of picture and sound, and frame counts;
- the levels test's figures;
- what is not covered (`.mkv` and `.webm`, a late picture), with the figures that show it;
- the ffmpeg version you ran;
- each break, and what failed.
