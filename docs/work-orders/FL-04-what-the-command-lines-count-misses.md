# FL-04: what the command line's count of flashing misses

> **Status 2026-12-02:** written.

**Branch:** `fl-04-count-gaps`, from `main`. **Worktree:** given in the brief. **For:** builder at high effort:
it touches the flash count. **Budget:** one sitting. No download.

## Decides

Five gaps that the review of 2026-12-02 found in how a clip is counted before anyone watches it. The orchestrator
checked the first by reading the code. The others are the reviewer's, with its evidence.

1. **A folder output merges into a folder that already holds files.**
   - Where: `sensorium/cli.py`, around lines 185 to 189: `place.mkdir(exist_ok=True)`, then each frame is moved
     in.
   - The case: the folder `patch-out` held 48 frames of an earlier render (4.0 flashes a second). A 5-frame clip
     rendered to the same name printed "5 frames written … 0.0" with status 0. The folder then held 48 frames,
     and `sensorium flash patch-out --fps 24` found it over the limit. The count printed was not the count of
     what is in the folder.
2. **The refusal ignores the area rule.**
   - Where: `cli.py` around line 179: `refused = out.over and out.worst_block > inp.worst_block and …`.
   - The case: a patch over 12.5 percent of the blocks flashes 4 times a second, through `magnification` at
     `zoom` 0.5. The input's share is 12.5 percent, so the area rule is kept. The output's share is 31.2
     percent, so the area rule is broken. The render wrote it as asked.
3. **No test notices `--allow-flicker` being forced.** Changing `allow_flicker=args.allow_flicker` (around line
   109) to `True` passes the whole suite. No effect sets `flicker = True` today, so this is latent.
4. **Research scripts write video that nothing counts.**
   - `docs/research/geometry/maze_try.py` (`--mp4`) and `docs/research/geometry/cortex_try2.py` (around lines
     528 to 532) call ffmpeg directly.
   - Their moving patterns could be watched uncounted.
5. **A pinned constant.** Swapping red and blue in `sensorium/colour.py`'s `LUMINANCE` passes
   `tests/test_flash.py`, whose weight test reads the same constant.

And one line of help that is out of date: `effects --sound` says "none are built yet" (around line 460). One
is.

## Files

May touch:

- `sensorium/cli.py`, `sensorium/flash.py` (only if a helper belongs there), and `tests/test_cli.py`,
  `tests/test_flash.py`;
- `docs/research/geometry/maze_try.py`, `docs/research/geometry/cortex_try2.py`, and any other script under
  `docs/research/` or `tools/` that writes a video file (`.mp4`, `.webm`, `.mov`, `.mkv` or `.gif`);
- a new `tests/test_research_video.py`;
- `CLAUDE.md`, only the "What the tests prove" rows of the test files you add or change;
- new `docs/reports/FL-04.md`.

## Do

1. **A folder that holds files is refused.**
   - When the output is a folder of frames and its name is an existing folder with anything in it, refuse before
     reading the input. Use status 2 and a message that names the folder and says to choose another name or empty
     it.
   - Leave the folder as it was.
   - An empty folder is used as now.
   - Keep what happens now when the name is a file. Say in the report what that is.
2. **The area rule refuses too.**
   - A clip is also refused when the output breaks the area rule (`over_area`) and its share is larger than the
     input's (`worst_share`).
   - The message says which rule it broke.
   - `--allow-flicker` lets it through as it does now.
   - A clip whose input already breaks the area rule, and whose effects do not raise the share, is written as
     now.
3. **A test for the opt-in.**
   - Through the command line, a profile whose effect sets `flicker = True` is refused without `--allow-flicker`
     and rendered with it. Use a stand-in effect registered in the test, as `tests/test_cli.py` does with its
     stand-in render.
   - Forcing `allow_flicker=True` in `cli.py` must fail it.
4. **Research video is counted.**
   - Every script that writes a video file counts its frames with `sensorium.flash.measure` at the frame rate it
     writes, before it writes the file.
   - It prints the count's line, as `sensorium render` does.
   - When the clip is over the limit (`over` or `over_area`), it writes no video file and ends with status 3.
   - No opt-in. The frames it saved as pictures stay.
   - List every script you changed in the report, and every one you looked at and left (for example because it
     writes only pictures or sound).
5. **`LUMINANCE` pinned.** A test in `tests/test_flash.py` holds `LUMINANCE` to 0.2126, 0.7152 and 0.0722
   exactly, in that order.
6. **The help line** for `effects --sound` says what is built, in the manner of the others.

## Checks

- **The folder.** A folder holding 48 frames, then a render of 5 frames to its name, ends with status 2. The 48
  frames are there, unchanged (same bytes). An empty folder takes the frames.
- **The area rule.** A made-up clip whose input share is under a quarter, and whose output breaks the area rule
  without raising the worst block, is kept as `NAME.flashing` with status 3. A stand-in render, as the existing
  tests use, is enough.
  - With `--allow-flicker` it is written.
  - An input that breaks the area rule by itself, through an effect that does not raise the share, is written.
- **The opt-in,** as in Do 3.
- **Research video.**
  - `tests/test_research_video.py` runs each changed script's video path on a few small frames, with
    `sensorium.flash.measure` replaced by one that says "over".
  - Each must write no video file and end with status 3.
  - With the real count on calm frames, the file is written.
  - Skip nothing. ffmpeg is on CI.
- **Breaks.** Each new check's code is broken once and seen to fail, with `PYTHONDONTWRITEBYTECODE=1`.
  `uv run pytest` passes.

## Report

`docs/reports/FL-04.md`, with:

- each change;
- what a file under the folder's name does;
- the scripts changed and the ones left, with the reason for each;
- each break, and what failed.
