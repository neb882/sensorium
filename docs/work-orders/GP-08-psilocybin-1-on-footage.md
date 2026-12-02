# GP-08: the first psilocybin profile on real footage

> **Status 2026-12-02:** sent to the worker on the owner's computer. It is GP-04 again with another profile
> and another stretch of the reference.

**Branch:** `gpu-findings`, brought up to `main` first. **For:** the worker on the owner's computer.
**Budget:** a short sitting. No download. It uses the processor, not the card.

## Decides

Whether the first psilocybin profile (`docs/drafts/psilocybin-1.json`) does to real footage what its
reference does, as far as a description can tell. It was written from the second model's account of the
reference's psilocybin state (`docs/REFERENCES.md`, "What a second model saw in the other states of video
1"). That state is the same footage as the reference's unaltered opening, so the profile can be run on the
opening and set beside the state itself. The second model then describes both
(`docs/exchange/018-psilocybin-1-beside-its-reference.request.md`).

## Files

May touch, in the checkout: `out/` (ignored by git), a new `docs/reports/GP-08.md`. No picture is committed:
every picture here is made from another artist's footage.

May not touch: everything else.

## Do

1. Bring the checkout to `origin/main` and `gpu-findings` up to it with a merge. `uv sync --locked`.
2. From the first reference video (`out/exchange/`, the file whose name holds `vHluVgSyNK8`) cut the
   psilocybin state, 01:08.0 to 01:37.0, scaled to 960 by 540 at the file's own 30 frames a second, with no
   sound, as `out/exchange/renders/gp08-reference-psilocybin-state.mp4` (the `ffmpeg` line of GP-04 with
   other times). The unaltered opening is `out/gp04/opening.mp4` from GP-04.
3. Render the opening through the draft profile three ways, each to an MP4 in `out/exchange/renders/`:
   - `gp08-psilocybin-1-rise.mp4`: `uv run sensorium render out/gp04/opening.mp4 -p
     docs/drafts/psilocybin-1.json -i 1 --rise 10 --no-sound -o ...`
   - `gp08-psilocybin-1-steady-0.5.mp4`: `-i 0.5`, no rise.
   - `gp08-psilocybin-1-steady-1.mp4`: `-i 1`, no rise.
4. **Flashing.** `sensorium render` now counts every clip as it writes it and prints the count. Give the
   printed line for each render. If a render ends with status 3 it was kept under a `.flashing` name: say
   so at the top of the report, leave it where it is, and do not pass `--allow-flicker`. Count the
   reference clip too: `uv run sensorium flash out/exchange/renders/gp08-reference-psilocybin-state.mp4`.
5. Open five frames of each render (at 0, 3, 6, 9 and 12 seconds) and say in a sentence each which of the
   profile's effects can be seen: copies along rays and how far apart, colour fringes and where, the outer
   band moving, small mirrored cells near the edges, richer colour, and how much of the middle is left
   alone. Do not describe the footage and do not compare with the reference: that is the second model's
   part.

## Measure

- Seconds a frame for each render.
- The flash figures of step 4.
- With `tools/frame_stats.py` on each render and on the reference clip: the mean and the range, second by
  second, of luminance, colourfulness and sharpness, each as a part of the opening's own, as GP-04's table.

## Done when

The report holds the commands, the table, the flash figures and the sentences of step 5, and `gpu-findings`
is pushed with only the report added. `uv run pytest tests/test_rules.py tests/test_progress.py` passes.

## Report

`docs/reports/GP-08.md`, on `gpu-findings`. End your turn with one line: the report's commit, or a question.
Do not send the orchestrator a message.
