# GP-04: the second ketamine profile on real footage

> **Status 2026-12-02:** written, not started. It follows GP-02 on the worker's list.

**Branch:** `gpu-findings`, brought up to `main` first. **For:** the worker on the owner's computer.
**Budget:** a short sitting. No download. It uses the processor, not the card.

## Decides

Whether the second ketamine profile (`docs/drafts/ketamine-2.json`) does to real footage what its reference
does, as far as a description can tell. The first profile was built on a wrong picture of the reference
(`docs/REFERENCES.md`, "What a second model saw and heard in video 1"). The reference's ketamine state is the
same footage as its unaltered opening, so the profile can be run on that opening and set beside the state
itself. The second model then describes both (`docs/exchange/011-ketamine-2-beside-its-reference.request.md`).

## Files

May touch, in the checkout: `out/` (ignored by git), a new `docs/reports/GP-04.md`. No picture is committed:
every picture here is made from another artist's footage.

May not touch: everything else.

## Do

1. Bring the checkout to `origin/main` and `gpu-findings` up to it with a merge. `uv sync --locked`.
2. From the first reference video (`out/exchange/`, the file whose name holds `vHluVgSyNK8`) cut two clips
   with `ffmpeg`, both scaled to 960 by 540 and kept at the file's own 30 frames a second, with no sound:
   - the unaltered opening, 00:16.0 to 00:30.0, as `out/gp04/opening.mp4`;
   - the ketamine state, 02:21.0 to 02:49.0, as `out/exchange/renders/gp04-reference-ketamine-state.mp4`.
3. Render the opening through the draft profile three ways, each to an MP4 in `out/exchange/renders/`:
   - `gp04-ketamine-2-rise.mp4`: `uv run sensorium render out/gp04/opening.mp4 -p docs/drafts/ketamine-2.json
     -i 1 --rise 10 --no-sound -o ...`
   - `gp04-ketamine-2-steady-0.5.mp4`: `-i 0.5`, no rise.
   - `gp04-ketamine-1-rise.mp4`: the first profile, `web/profiles/ketamine.json`, `-i 1 --rise 10`, for
     comparison.
4. Count the flashes of each of the three renders and of the reference clip (`tools/block_luminance.py`, then
   `tools/flash_count.py`). **Name any render over the limit at the top of the report.**
5. Open five frames of each render (at 0, 3, 6, 9 and 12 seconds) and say in a sentence each which of the
   profile's effects can be seen: copies and which way they step, a change of brightness or colour against
   the frame before, enlargement, haze. Do not describe the footage and do not compare with the reference:
   that is the second model's part.

## Measure

- Seconds a frame for each render.
- The flash counts of step 4.
- With `tools/frame_stats.py` on each render and on the reference clip: the mean and the range, second by
  second, of luminance, colourfulness and sharpness, each as a part of the opening's own. A table of four
  columns (the two profiles with a rise, the steady render, the reference) and one row a figure.

## Done when

The report holds the commands, the table, the flash counts and the sentences of step 5, and `gpu-findings`
is pushed with only the report added. `uv run pytest tests/test_rules.py tests/test_progress.py` passes.

## Report

`docs/reports/GP-04.md`, on `gpu-findings`. End your turn with one line: the report's commit, or a question.
