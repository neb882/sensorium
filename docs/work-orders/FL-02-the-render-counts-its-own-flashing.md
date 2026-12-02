# FL-02: a rendered clip is counted for flashing as it is written

> **Status 2026-12-02:** read, mended and sent to a builder.

**Branch:** `fl-02-the-render-counts-its-own-flashing`, from `main`. **Worktree:** given in the brief.
**For:** builder. **Budget:** one sitting. No download.

## Decides

Nothing about what is drawn. The hard rule says no render reaches a person before its flashing has been
counted over the whole clip. Today that rests on whoever rendered remembering to run `sensorium flash`
afterwards. This order makes the command line do it: every clip `sensorium render` writes is counted while
it is written, the count is printed, and a clip that the effects made flash over the limit is not written
under the name asked for unless the caller opts in with `--allow-flicker`. The library's `render` stays a
plain generator and counts nothing.

## Files

May touch: `sensorium/cli.py`, `sensorium/flash.py` (only to add what step 1 names), `tests/test_cli.py`,
`tests/test_flash.py`, `CLAUDE.md` (the commands, the hard rule on counting, the rows of the tests' table for
those two files), `README.md` (only where it shows how to render a clip), `docs/PIPELINE.md` and
`tools/README.md` (only where they say the render does not count by itself), `docs/reports/FL-02.md`.

May not touch: `sensorium/render.py`, `sensorium/io.py`, any effect, any profile, `tests/golden/`, anything
under `web/`, `docs/PROGRESS.json`. No hash may move.

## Do

1. **`Counter` in `sensorium/flash.py`.** `add(frame)` takes one frame (as `block_luminance` takes it) and
   keeps only its block luminance. `result(fps)` gives the `FlashCount` that `count` gives for the frames
   added so far. `measure` is rewritten on top of it and gives what it gave.
2. **A clip is counted as it is rendered.** In `sensorium render`, for a video in or a folder of frames in
   (a single picture is not a clip and nothing changes for it), every input frame goes through one `Counter`
   on its way into `render` and every output frame through another on its way to the writer. Each counter's
   `add` is called before the frame is handed on, so that nothing downstream can change what is counted.
   Nothing is read or rendered twice. What is counted is the frames the render made, not the encoded file:
   say so in the command's help, since `sensorium flash FILE` on the written file can differ a little.
3. **The clip is written beside its name first.** A video `NAME.mp4` is written as `NAME.uncounted.mp4` (the
   type stays last, since the writer picks the container by it), and a folder `NAME` of frames as
   `NAME.uncounted`. Before anything is read: if the input is the `.uncounted` or the `.flashing` name of
   the output asked for, or lies inside either, the command refuses with a `ValueError` (status 2) that
   says so. [They are about to be removed or replaced.] Then an `.uncounted` output left by an earlier run
   is removed. The lines the command prints today (`frames written to`, the padding, the sound) are printed
   only after the move below, and name where the clip really is. When the last frame is written and the
   count is known:
   - **Not over, or `--allow-flicker` given:** the video is moved to the name asked for (`os.replace`), or
     each frame is moved into the folder asked for (made if missing; frames already there with the same
     names are replaced, others are left, as now) and the `.uncounted` folder removed. Status 0.
   - **Over, made worse by the effects, and no `--allow-flicker`:** the output is moved to
     `NAME.flashing.mp4` or `NAME.flashing` instead (one already there is removed first, with
     `shutil.rmtree` for a folder, since a folder that holds files cannot be replaced by a rename), nothing
     is left under the name asked for by this run, and a line on standard error starting `not written to
     NAME:` says how many flashes a second the worst block makes against the limit of 3, where the clip was
     kept, and that `--allow-flicker` writes it under the name asked for, with the words of
     `FLICKER_WARNING`. The command returns 3 (returned, not raised).
   - If the render or the writer fails, or the run is interrupted, the `.uncounted` output is removed in a
     `finally`, and the failure is the one that would have been raised before.
4. **"Over, made worse by the effects"** is: the output's `over` is True, and the output's `worst_block` is
   greater than the input's `worst_block`. An input that itself flashes over the limit, through effects that
   do not raise its worst block, is written as asked, with a line that says the input itself flashes over
   the limit and how much. [The tool does not hide what a person's own video does. It does not add to it.]
5. **What is printed** after the existing lines, for every clip, to standard output: one line with the
   output's worst block in flashes a second, the second at which that window starts, the whole-frame figure,
   and the limit; and, only when the input's own worst block is over 1, one line with the input's figure
   beside it. None of the new lines holds the word "sound": existing tests assert that word is absent from
   the output of some runs. `Counter.result` on no frames gives zeros, as `measure` does: a stand-in that
   never reads its input leaves the input's counter empty.
6. **The next order changes the same lines.** AU-02b will add changed sound to the call that writes the
   video and a new branch to the sound's line. Keep the write call and the sound lines in one place, and
   write to a variable that holds the `.uncounted` path while `target` keeps the name asked for.
7. The hard rule's words in `CLAUDE.md` become: every clip `sensorium render` writes is counted as it is
   written, and one that the effects made flash over the limit is kept under another name unless the caller
   opted in; `sensorium flash` counts any other clip. Say what is still not held: a clip made by the library
   without the command line is not counted unless its maker counts it, the page does not count (not built
   yet), and an effect that makes a flash of the input larger without raising the worst block's count is not
   caught.

## Measure

- Seconds a frame that the counting adds, at 960 by 540 and at 1920 by 1080, on 100 frames of the synthetic
  `scene` through `tests/profiles/example.json` (the same render with the two counters taken out by a
  monkeypatch in a scratch script, not by an option).
- The largest memory the counters hold for 10,000 frames (it is their arrays: work it out and check it).

## Done when

Each with its command and last lines in the report, and each new test checked by breaking the code it
covers (`PYTHONDONTWRITEBYTECODE=1`). The tests make a flashing output by putting a stand-in in place of
`sensorium.cli.render` with `monkeypatch` (a function with `render`'s arguments that gives frames of its
own), since no built effect can be made to flash over the limit.

- `tests/test_flash.py`: `Counter` gives what `count` gives on the same frames, for no frames, one frame and
  48; `measure` is unchanged.
- `tests/test_cli.py`, for a video out and for a folder out, each:
  - a still clip through `tests/profiles/example.json`: written under the name asked for, status 0, the
    count's line is printed, and nothing named `.uncounted` or `.flashing` is left;
  - a stand-in that makes the whole frame step between greys of 90 and 200 six times a second (the reader
    of this order counted 6.0 for that pair at 24 frames a second), from a still input:
    status 3, nothing under the name asked for, the output is under the `.flashing` name with every frame,
    the `not written to` line is printed, and nothing named `.uncounted` is left;
  - the same with `--allow-flicker`: written under the name asked for, status 0, the warning printed;
  - an input that itself steps 6 times a second, through a stand-in that gives the input back: written as
    asked, status 0, with the line about the input;
  - the same input through a stand-in that makes one block flash more than the input's worst: status 3;
  - a file or folder already under the name asked for is still there, unchanged, after a run that ends
    with status 3;
  - a stand-in that raises halfway: the error is the stand-in's own, and nothing named `.uncounted` is left;
  - an input that is the `.uncounted` or the `.flashing` name of the output asked for is refused with
    status 2, and is still there afterwards;
  - a single picture: nothing is counted and nothing new is printed.
- A video in with sound still carries its sound (`tests/test_sound.py` passes unchanged), and
  `tests/test_video.py` passes unchanged.
- `uv run pytest` passes with nothing skipped and no hash moved. `npm test` passes: the page's tests call
  `sensorium render` and must not notice, beyond the new lines of output. The reader of this order found the
  calls in the older page tests safe (three-frame folders and single pictures) and could not find how the
  `tracers*.test.mjs` files call the renderer, so those are the ones to watch. If one fails, stop and report.

## Report

`docs/reports/FL-02.md`, on the order's branch, with the two measurements, and verified and not verified
kept apart.
