# GP-07: eyes that build over the reference's own footage

> **Status 2026-12-02:** sent to the worker on the owner's computer. Its commands are those of GP-05 and
> GP-06, which were read or checked before they were sent.

**Branch:** `gpu-findings`, brought up to `main` first. **For:** the worker on the owner's computer.
**Budget:** one sitting. No download.

## Decides

How near a carried dream steered by channels comes to the reference's DMT state when it is given that
state's own shape over time, on that state's own footage. The state redraws the picture in steps over about
14 seconds: first lines along edges, then eyes rounding out of shaded gaps, about 10 eyes early and about 40
late, 0.03 to 0.14 of the height across, staying where they formed, with the picture's coarse light and
colour kept (`docs/REFERENCES.md`, "What a second model saw in the other states of video 1": described).
GP-06 found that the first network's eye channels keep each eye on its thing and that the steps on later
frames set the strength. Here the dream is brought in slowly, at three strengths and two sizes, and the
clips are left for the second model to set beside the state (`docs/exchange/`, request 017). If it comes
near, the DMT profile is a render made ahead of time with this method under it. If it does not, the reply
says what is missing.

Nothing here says a clip resembles what a person sees. No network enters the `sensorium` package. Every
clip in this order is made from another artist's footage: none is committed, and no picture made from one
is committed.

## Files

May touch: `out/` (ignored by git) and a new `docs/reports/GP-07.md`, with no pictures.

May not touch: everything else.

## Do

As in GP-06: the environment's own Python, `--weights-dir out/gpu-weights --repeatable --device cuda`,
`--network googlenet-imagenet --layer inception4c`, the carry `--flow-threshold -1 --carry 0.5`, each run's
output kept in `out/gp07/logs/WAY.txt`.

1. Bring the checkout to `origin/main` and `gpu-findings` up to it with a merge.
2. **The footage, whole:** all 14 seconds of `out/gp04/opening.mp4` at 24 frames a second, 336 frames,
   twice: at 640 by 360 (`out/gp07/footage-360`) and at its own 960 by 540 (`out/gp07/footage-540`), with
   the `ffmpeg` line of GP-05 (`fps=24`, and `scale=640:360:flags=area` for the smaller).
3. **Dream it four ways,** into `out/gp07/WAY`:

   | Way | Frames | Steering | Later steps |
   |---|---|---|---|
   | `eyes-s4` | `footage-360` | `--channels 13,98` | 4 |
   | `eyes-s8` | `footage-360` | `--channels 13,98` | 8 |
   | `eyes-veins-s8` | `footage-360` | `--channels 13,98,130` | 8 |
   | `eyes-s8-540` | `footage-540` | `--channels 13,98` | 8 |

4. **Bring each in slowly.** For each of the four, a second clip in which every frame is a mix of the input
   frame and the dreamed frame in linear light, by `s(t) = q * q * (3 - 2 * q)` with `q = min(t / 12, 1)`
   and `t` the frame's second: none of the dream at the start, half at 6 seconds, all of it from 12 seconds
   to the end. Use GP-05's swell script with that curve. Name them `WAY-rise`.
5. **Count the flashing of all eight clips and of the two inputs before anything else is done with them:**
   `uv run sensorium flash FOLDER --fps 24`. Status 1 is a finding, not a failure. **Name any clip with a
   block over 3 flashes a second at the top of the report,** and say for each clip over 2.5 that it is.
6. **Each clip as an MP4** as before (`-crf 14 -pix_fmt yuv420p`, 24 frames a second), named `WAY.mp4` and
   `WAY-rise.mp4`, with `input-360.mp4` and `input-540.mp4`, in `out/exchange/renders/gp07/`, with
   `INDEX.txt` saying what each is and its flash count. Ten files.
7. **Look, at 0, 3, 6, 9, 12 and 13.9 seconds of each `-rise` clip** (frames 0, 72, 144, 216, 288 and 335):
   how many things that read as an eye are in the frame, how large one is as a part of the height, where
   in the picture they are (on leaves, on trunks, on the path, in the sky), and whether the three largest
   at 9 seconds are at the same place on the same thing at 12 and at 13.9. Say what the picture's coarse
   light and colour do, measured as in GP-06. Do not compare with the reference's state: that is the second
   model's part.

## Measure

- For every dreamed clip: seconds for the first frame and the middle value of the rest, the boil and the
  dream figures, the dream by third, and the flash figures.
- The card's memory at its fullest during `eyes-s8-540`, with `nvidia-smi` sampled twice a second.

## Done when

The report has one table of the ten clips, the answers of step 7, the commands as run, and no picture.
`uv run pytest tests/test_rules.py tests/test_progress.py` passes, `git status` shows only the report, and
the commit's author and committer are the fixed ones before the push.

## Report

`docs/reports/GP-07.md`, on `gpu-findings`, with verified and not verified kept apart. End your turn with
one line: the report's commit, or a question. Do not send the orchestrator a message: it reads the branch
and your session's last line.
