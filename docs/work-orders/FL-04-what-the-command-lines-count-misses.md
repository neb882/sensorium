# FL-04: what the command line's count of flashing misses

> **Status 2026-12-02:** built and merged (`docs/reports/FL-04.md`).

**Branch:** `fl-04-count-gaps`, from `main`. **Worktree:** given in the brief. **For:** builder at high effort:
it touches the flash count. **Budget:** one sitting. No download.

## Decides

Five gaps that the review of 2026-12-02 found in how a clip is counted before anyone watches it. The orchestrator
checked the first by reading the code. The reader of this order confirmed the line numbers and found what
existing tests pin.

1. **A folder output merges into a folder that already holds files.**
   - Where: `sensorium/cli.py`, lines 185 to 189: `place.mkdir(exist_ok=True)`, then each frame is moved in.
   - The case: a folder held 48 frames of an earlier render (4.0 flashes a second). A 5-frame clip rendered to the
     same name printed "5 frames written … 0.0" with status 0. The folder then held 48 frames, and
     `sensorium flash` found it over the limit.
2. **The refusal ignores the area rule.**
   - Where: line 179, `refused = out.over and out.worst_block > inp.worst_block and …`.
   - The case: a patch over 12.5 percent of the blocks flashed 4 times a second, through `magnification` at `zoom`
     0.5. The output's share was 31.2 percent, so the area rule was broken, and the render wrote it.
   - `over_area` implies `over`, so the new refusal is reached only when the worst block is not raised.
3. **No test notices `--allow-flicker` being forced.** Changing `allow_flicker=args.allow_flicker` (line 109) to
   `True` passes the whole suite. `tests/test_cli.py`'s stand-in render ignores the argument.
4. **Research scripts write video that nothing counts.**
   - Which: `docs/research/geometry/maze_try.py` (lines 361 to 367) and `docs/research/geometry/cortex_try2.py`
     (lines 527 to 541) call ffmpeg directly.
   - The reader went through the rest of `docs/research/` and `tools/`. Every other script writes only pictures or
     sound, or only reads video.
5. **A pinned constant.** Swapping red and blue in `sensorium/colour.py`'s `LUMINANCE` passes
   `tests/test_flash.py`, whose weight test reads the same constant.

And one line of help that is out of date: `effects --sound` says "none are built yet" (line 460). One is built.

## Files

May touch:

- `sensorium/cli.py`, `sensorium/flash.py` (only for a helper that both the command line and the scripts use),
  `tests/test_cli.py`, `tests/test_flash.py`;
- `docs/research/geometry/maze_try.py`, `docs/research/geometry/cortex_try2.py`;
- a new `tests/test_research_video.py`;
- `CLAUDE.md`:
  - the "What the tests prove" rows of `tests/test_cli.py`, `tests/test_flash.py` and the new test file
    (required);
  - the clause of the hard rule "No render reaches a person …" that says when a clip is refused;
  - the Commands bullet for `sensorium flash` and `render`;
- `README.md`, the sentence near line 50 that says when a clip is refused;
- new `docs/reports/FL-04.md`.

`sensorium/colour.py` is not on the list. Break it only for the Breaks step, and restore it.

## Do

1. **A folder output whose name is taken is refused before anything is read.**
   - It applies when the run is a clip and the output is a folder of frames, not a video file.
   - When the name is an existing folder with anything in it, or an existing file, raise `ValueError`, as the
     `_lies_in` refusal does (line 121). Then `main` returns 2 and prints `error: …`. A string `SystemExit` would
     give status 1.
     - Put the check beside that refusal (lines 119 to 121), before `io.probe_video`, before `_remove(work)` (line
       154) and before any read.
     - The message names the path and says to choose another name, or to empty or move what is there.
   - Leave what is there untouched.
   - An empty folder is used as now.
   - This also refuses a render into its own input folder. Say so in the message's test.
   - Today a file under the name ends with status 2 only after the whole clip has been rendered (`FileExistsError`
     from `mkdir`), or is passed over when the clip is refused for flashing. Refusing it early replaces that.
2. **The area rule refuses too.**
   - A clip is also refused when the output breaks the area rule (`over_area`) and its share (`worst_share`) is
     strictly larger than the input's.
   - `--allow-flicker` lets it through, as it does now.
   - The block rule's text stays as it is whenever the block rule fires. `tests/test_cli.py` pins its words.
   - When the area rule breaks as well, add one sentence that gives:
     - the output's share;
     - the input's share;
     - the second it starts at (`worst_share_at`).
   - When only the area rule fires, print a message of the same shape that names the area rule.
   - The help text of `render` (lines 436 to 438) says when a clip is refused.
3. **A test for the opt-in, with the real `render`.**
   - Use conftest's `Flash` effect (`test-flash`, `flicker = True`) through the `stand_ins` fixture, which
     registers and removes it for each test.
     - Do not register anything at module level: `tests/test_effects.py` and `tests/test_web_manifest.py` would
       see it.
   - Write the profile as a JSON file in `tmp_path` (`profile_data(use("test-flash"))`), at its default depth of
     0. A depth of 1 on a still clip at 24 a second flashes 12 times a second, and would be kept as `.flashing`.
   - Without `--allow-flicker`: status 2, an `error: … can make the picture flash` line, no output and no
     `.uncounted`, and `Flash.seen` empty.
   - With it: status 0, the frames equal the input's, and `Flash.seen` not empty.
   - Forcing `allow_flicker=True` at line 109 must fail the test.
4. **Research video is counted.**
   - Both scripts (`maze_try.py`'s `--mp4`, `cortex_try2.py`'s video path):
     - count the frames that ffmpeg will read, with `flash.measure` at the frame rate they write, before
       `mp4.parent.mkdir` and before ffmpeg runs;
     - refuse a `--clip` folder that already holds files, as in Do 1. ffmpeg reads the numbered files up to the
       first gap, so stale frames from a longer run would be encoded and not counted;
     - print one line with the worst block, the whole frame and the limit. It need not be `render`'s text. If you
       factor a helper into `flash.py` for it, `render`'s printed text must not change;
     - when the clip is over the limit (`over` or `over_area`), write no video and make `main` return 3. Its
       `SystemExit(main())` then ends the process with 3. The pictures it saved stay. There is no opt-in.
   - The scripts call it as `from sensorium import flash` then `flash.measure(...)`, so that a test can replace
     `sensorium.flash.measure`.
   - Their docstrings say that they now import `sensorium` and are run with `uv run`.
   - `maze_try.main` gains an `argv` argument, as `cortex_try2.main` has.
5. **`LUMINANCE` pinned.** A test in `tests/test_flash.py` holds `LUMINANCE.tolist()` to `[0.2126, 0.7152,
   0.0722]`.
6. **The help line** for `effects --sound` becomes: "list the sound effects instead (one is built,
   auditory-suppression); with --json, as a list of name, summary, built_to and params. They are never in
   web/effects.json". Leave `_sound_effects`' "no sound effects are built yet" (line 264). It is the path for an
   empty list.

## Checks

**Existing tests that change.** Say each in the report.
- `test_a_folder_out_gets_its_frames_by_name_over_the_ones_there_and_leaves_the_others` (around line 400) asserts
  what Do 1 removes. It is replaced by the refusal test below.
- `test_what_is_already_under_the_name_asked_for_is_untouched_by_a_run_that_ends_with_3…` (around line 376) is
  parametrized over a file and a folder. Its folder case:
  - uses an empty folder for status 3, and the folder stays empty;
  - a second case puts the non-empty folder under status 2, untouched.

**New checks.**
- **The folder.**
  - A folder holding 48 frames, then a render of 5 frames to its name: status 2, and the 48 frames have the same
    bytes as before.
  - The same for an existing file under the name: status 2, its bytes unchanged, no `.uncounted` left.
  - The input folder as the output folder: status 2.
  - An empty folder takes the frames.
- **The area rule.** A stand-in render, as the existing tests use, on 36 by 64 frames:
  - The input toggles a patch `frame[:8, :16]` (32 of the 576 blocks).
  - The output toggles `frame[:18, :32]` (144 blocks, exactly a quarter) at the same rate and phase.
  - The test asserts `inp.worst_block == out.worst_block` and `not inp.over_area`, so that the old rule cannot be
    what refuses it.
  - It is kept as `NAME.flashing` with status 3, and the message names the area rule.
  - With `--allow-flicker` it is written.
  - `gives_the_input_back` on `toggling_frames(6)` (equal shares) is still written.
- **The opt-in,** as in Do 3.
- **Research video,** in `tests/test_research_video.py`:
  - Load each script with `importlib.util.spec_from_file_location`.
  - Run its video path on tiny inputs: for the maze, a small even-sided PNG of its own, `--fps 8 --seconds 0.5`;
    for the cortex, `--height 36`. The reader timed both at about 0.14 seconds.
  - With `sensorium.flash.measure` replaced by a stub that records its arguments and says "over": no video file,
    and `main` returns 3. The stub saw the `--fps` given and as many frames as the clip has.
  - With the real count on calm frames: the file is written.
  - A `--clip` folder holding a stray file: refused, no video written.
  - A scan of `docs/research/` and `tools/` (leaving out `.claude/worktrees/`, `.venv` and `node_modules`) for
    Python files that call ffmpeg fails when one is on neither of two lists in the test: scripts that write video
    and are counted, and scripts that only read video.
  - Skip nothing. ffmpeg is on CI.
- **`LUMINANCE`,** as in Do 5.
- **The help line.** `sensorium effects --help` does not contain "none are built".
- **Breaks.** Each new check's code is broken once and seen to fail, with `PYTHONDONTWRITEBYTECODE=1`.
  `uv run pytest` passes.

## Report

`docs/reports/FL-04.md`, with:
- each change;
- the existing tests changed, and why;
- the scripts changed and the ones left, with the reason for each;
- each break, and what failed.
