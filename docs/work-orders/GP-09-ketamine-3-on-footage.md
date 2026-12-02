# GP-09: the third ketamine profile on real footage

> **Status 2026-12-02:** sent to the worker on the owner's computer. It is GP-04 again with the next draft.

**Branch:** `gpu-findings`, brought up to `main` first. **For:** the worker on the owner's computer.
**Budget:** a short sitting. No download. It uses the processor, not the card.

## Decides

Whether the third ketamine profile (`docs/drafts/ketamine-3.json`) has closed the differences the second
model found between the second try and the reference
(`docs/exchange/011-ketamine-2-beside-its-reference.reply.md`): copies that ran together and came late,
surges that lifted the picture where the reference deepens its shadows, twice too much colour lost late,
too much colour at the peak, and a softer picture. The second model sets the new renders beside the same
reference clip (`docs/exchange/019-ketamine-3-beside-its-reference.request.md`).

## Files

May touch, in the checkout: `out/` (ignored by git), a new `docs/reports/GP-09.md`. No picture is committed.

May not touch: everything else.

## Do

1. Bring the checkout to `origin/main` and `gpu-findings` up to it with a merge. `uv sync --locked`.
2. The clips of GP-04 are used again: `out/gp04/opening.mp4`, and
   `out/exchange/renders/gp04-reference-ketamine-state.mp4` for the second model.
3. Render the opening through the draft two ways, each to an MP4 in `out/exchange/renders/`:
   - `gp09-ketamine-3-rise.mp4`: `uv run sensorium render out/gp04/opening.mp4 -p docs/drafts/ketamine-3.json
     -i 1 --rise 10 --no-sound -o ...`
   - `gp09-ketamine-3-steady-0.5.mp4`: `-i 0.5`, no rise.
4. **Flashing.** Give the line `sensorium render` prints for each. A render that ends with status 3 was kept
   under a `.flashing` name: say so at the top of the report and do not pass `--allow-flicker`.
5. Open frames at 0, 3.3, 5.3, 7.3, 9.5 and 13 seconds of the rising render and say in a sentence each
   which of the profile's effects can be seen: copies (how many can be told apart, how far apart, which way
   they step, where in the frame), a darker or brighter picture against the opening's same frame, richer or
   poorer colour, enlargement, haze. Do not describe the footage and do not compare with the reference.

## Measure

- Seconds a frame for each render, and the flash figures.
- With `tools/frame_stats.py`, as GP-04's table: the mean and the range, second by second, of luminance,
  colourfulness and sharpness, each as a part of the opening's own, for the two new renders, with GP-04's
  columns for the second try's rising render and for the reference beside them.

## Done when

The report holds the commands, the table, the flash figures and the sentences of step 5, and `gpu-findings`
is pushed with only the report added. `uv run pytest tests/test_rules.py tests/test_progress.py` passes.

## Report

`docs/reports/GP-09.md`, on `gpu-findings`. End your turn with one line: the report's commit, or a question.
Do not send the orchestrator a message.
