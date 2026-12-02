# GP-10: the fourth ketamine and second psilocybin profiles on real footage

> **Status 2026-12-02:** written, for the worker on the owner's computer. It is GP-08 and GP-09 again with the
> next two drafts.

**Branch:** `gpu-reports`, new, from `origin/main`. **For:** the worker on the owner's computer.
**Budget:** a short sitting. No download. It uses the processor, not the card.

## Decides

Whether the two drafts written by DR-01 have closed what the second model found in the tries before them:

- `docs/drafts/ketamine-4.json`, from `docs/exchange/019-ketamine-3-beside-its-reference.reply.md`: copies
  that come in bursts and are gone between them, two bursts in the first part of the rise and none from
  intensity 0.90, wider ranges of angle and place, colour and greyness moved, surges that swing darker.
- `docs/drafts/psilocybin-2.json`, from `docs/exchange/018-psilocybin-1-beside-its-reference.reply.md`:
  colour cut to a small lift, stronger fringes, the flow drawn before five wider-spaced fainter copies,
  mirrored cells that start later and are fainter, and a darker edge.

The second model sets the new renders beside the same reference clips (requests 020 and 021).

## Files

May touch, in the checkout: `out/` (ignored by git), a new `docs/reports/GP-10.md`. No picture is committed.

May not touch: everything else.

## Do

1. The old branch `gpu-findings` is gone from GitHub: the owner deleted it on 2026-12-02. Do not push it again
   and do not merge from it. `git fetch origin`, then `git checkout -b gpu-reports origin/main` (or, if
   `gpu-reports` exists on the remote by then, check it out and bring it up to `origin/main` with a merge that
   carries the fixed identity, `docs/PIPELINE.md`, "The worker on the owner's computer"). `uv sync --locked`.
2. The clips of GP-04 and GP-08 are used again: `out/gp04/opening.mp4` for the input, and for the second
   model `out/exchange/renders/gp04-reference-ketamine-state.mp4` and
   `out/exchange/renders/gp08-reference-psilocybin-state.mp4`. If any is missing, make it again with the
   `ffmpeg` line of the order that made it.
3. Render the opening through each draft, each to an MP4 in `out/exchange/renders/`, with `--no-sound`:
   - `gp10-ketamine-4-rise.mp4`: `uv run sensorium render out/gp04/opening.mp4 -p docs/drafts/ketamine-4.json
     -i 1 --rise 10 --no-sound -o ...`
   - `gp10-ketamine-4-steady-0.5.mp4`: `-i 0.5`, no rise.
   - `gp10-psilocybin-2-rise.mp4`: `-p docs/drafts/psilocybin-2.json -i 1 --rise 10`.
   - `gp10-psilocybin-2-steady-0.5.mp4` and `gp10-psilocybin-2-steady-1.mp4`: `-i 0.5` and `-i 1`, no rise.
4. **Flashing.** `sensorium render` counts every clip as it writes it and prints the count. Give the printed
   line for each render. If a render ends with status 3 it was kept under a `.flashing` name: say so at the top
   of the report, leave it where it is, and do not pass `--allow-flicker`.
5. Open frames of the two rising renders and say in a sentence each which of the profile's effects can be
   seen. Do not describe the footage and do not compare with the reference: that is the second model's part.
   - ketamine-4 at 0, 2.5, 3.5, 5.75, 7.5, 9.5 and 13 seconds. The copies come in bursts, at about 2 to 3
     seconds and 5 to 6.5 seconds of a rise of 10 seconds (`docs/reports/DR-01.md`), and are meant to be
     gone between them: say at each time whether copies can be seen, how many can be told apart, how far
     apart, which way they step and where in the frame. Say also whether the picture is darker or brighter
     than the opening's same frame, and whether its colour is richer or poorer.
   - psilocybin-2 at 0, 3, 6, 9 and 12 seconds: streaks or copies along lines from the centre and how far
     apart, colour fringes and where, the outer band moving, mirrored cells and where, richer colour, a darker
     edge, and how much of the middle is left alone.

## Measure

- Seconds a frame for each render.
- The flash figures of step 4.
- With `tools/frame_stats.py` on each render: the mean and the range, second by second, of luminance,
  colourfulness and sharpness, each as a part of the opening's own, as GP-04's table, with the columns of the
  try before (GP-09's ketamine-3 rise, GP-08's psilocybin-1 rise) and of the reference clip beside them.

## Done when

The report holds the commands, the tables, the flash figures and the sentences of step 5, and `gpu-reports` is
pushed with only the report added. Every commit on it carries the fixed identity, merges too:
`git log -3 --format='%an %ae | %cn %ce'` shows it before the push. `uv run pytest tests/test_rules.py
tests/test_progress.py` passes.

## Report

`docs/reports/GP-10.md`, on `gpu-reports`. End your turn with one line: the report's commit, or a question.
Do not send the orchestrator a message.
