# GP-06: eyes and veins that stay put, and what sets a pattern's size

> **Status 2026-12-02:** sent to the worker on the owner's computer. Its commands are GP-05's, which was
> read before it was sent; the orchestrator checked the new layer names, channels and guide sizes against
> the scripts itself.

**Branch:** `gpu-findings`, brought up to `main` first. **For:** the worker on the owner's computer.
**Budget:** one sitting. No download.

## Decides

Two things a tool for dreamed clips needs before it is ordered.

- **Can a dream steered by channels stand for the reference's DMT state?** That state redraws leaves as eyes
  and coloured veins that stay on the things they formed on, and keeps the picture's coarse light and colour
  (`docs/REFERENCES.md`, "What a second model saw in the other states of video 1": described). GP-03 found
  channels of the first network's middle layer that draw eyes (13 and 98) and forking lines (130). GP-05
  found that a carried dream stays on its surface. This order carries those channels over a clip, on the
  reference's own unaltered footage too, so that the second model can set it beside the state itself.
- **What sets the size and strength of a guided pattern?** GP-05's carried frames are fainter than its first
  frame, and its cells were one size. If the guide's own size sets the cells' size, and the steps on later
  frames set the strength, a profile could name both. If neither does, the tool has two fewer options.

Nothing here says a clip resembles what a person sees. No network enters the `sensorium` package.

## Files

May touch: `out/` (ignored by git), a new `docs/reports/GP-06.md`, and pictures under `docs/reports/GP-06/`
as listed in "Done when". Every committed picture is made from `docs/images/source.png` and the guides of
`tools/make_guides.py`. Clips made from the reference video are never committed and never shown in a
committed picture.

May not touch: everything else. If a script in `tools/` fails, report the failure with its output. Do not
mend it.

## Do

As in GP-05: the environment's own Python, `--weights-dir out/gpu-weights --repeatable --device cuda`,
`--network googlenet-imagenet`, the carry `--flow-threshold -1 --carry 0.5 --later-steps 2` unless a row
says otherwise, each run's output kept in `out/gp06/logs/CLIP-WAY.txt`. The two clips are GP-05's:
`out/gp05/pan` (384 by 216) and `out/gp05/footage` (640 by 360), 192 frames each at 24 frames a second.

1. Bring the checkout to `origin/main` and `gpu-findings` up to it with a merge.
2. **Guides at three sizes:** `tools/make_guides.py out/gp06/guides-112 --size 112 --colour`, and the same at
   448. The size of 224 is `out/gp03/guides` from before.
3. **Dream the `pan` clip nine ways** with `tools/dream_clip.py`, into `out/gp06/pan-WAY`:

   | Way | Layer | Steering | Anything else |
   |---|---|---|---|
   | `eyes` | `inception4c` | `--channels 13,98` | |
   | `veins` | `inception4c` | `--channels 130` | |
   | `eyes-veins` | `inception4c` | `--channels 13,98,130` | |
   | `lattice-112` | `inception4c` | `--guide out/gp06/guides-112/lattice.png` | |
   | `lattice-448` | `inception4c` | `--guide out/gp06/guides-448/lattice.png` | |
   | `lattice-s4` | `inception4c` | `--guide out/gp03/guides/lattice.png` | `--later-steps 4` |
   | `lattice-s8` | `inception4c` | `--guide out/gp03/guides/lattice.png` | `--later-steps 8` |
   | `lattice-4b` | `inception4b` | `--guide out/gp03/guides/lattice.png` | |
   | `lattice-4d` | `inception4d` | `--guide out/gp03/guides/lattice.png` | |

   GP-05's `out/gp05/pan-lattice` (the guide at 224, two later steps, `inception4c`) is the one they are all
   set beside. Do not dream it again.
4. **Dream the `footage` clip three ways,** into `out/gp06/footage-WAY`: `eyes`, `eyes-veins` and
   `lattice-s4`, as in the table.
5. **Count the flashing of every clip before anything else is done with it:** `uv run sensorium flash FOLDER
   --fps 24`. Status 1 is a finding, not a failure. **Name any clip with a block over 3 flashes a second at
   the top of the report,** and say for each clip over 2.5 that it is over 2.5.
6. **Each clip as an MP4** as in GP-05 (`-crf 14 -pix_fmt yuv420p`, 24 frames a second), named
   `CLIP-WAY.mp4`, in `out/exchange/renders/gp06/`, with `INDEX.txt` saying what each is and its flash
   count. Twelve files.
7. **Look, at frames 0, 48, 96, 144 and 191 of each `pan` clip:**
   - `eyes`, `eyes-veins`: how many things that read as an eye (a dark middle inside a ring) are in each of
     the five frames, and how large one is, in pixels. Pick three eyes in frame 48 and say for each whether
     the same eye is on the same thing in the picture at frame 96 and at frame 144, 64 and 128 pixels to
     the left, or has gone, or has become something else.
   - `veins`, `eyes-veins`: whether the lines follow edges that are in the photograph (name two: a grass
     blade, the line where moss meets the path) or cross them.
   - `eyes`, `veins`, `eyes-veins`: whether the picture's coarse light and colour are kept: the mean colour
     of the frame against the input's, measured, and by eye.
   - The three guide sizes (`lattice-112`, GP-05's `pan-lattice`, `lattice-448`): the size of one cell in
     each, in pixels, by eye, at frame 48. Say plainly whether the guide's size changes the cells' size.
   - The later steps (GP-05's `pan-lattice` with 2, `lattice-s4`, `lattice-s8`): how strong the pattern is
     at frame 96 beside frame 0, by eye and by the figure for how much the clip dreams over its three thirds.
   - The three layers (`lattice-4b`, GP-05's `pan-lattice`, `lattice-4d`): what is drawn at each, in a line.

## Measure

- For every dreamed clip: seconds for the first frame and the middle value of the rest, the boil and the
  dream figures `dream_clip.py` prints, and the flash figures.
- For every `pan` clip: the agreement of the dream's change to the picture between frames 48 and 96, and 96
  and 144, shifted with the surface and left on the screen, with the script you wrote for GP-05.

## Done when

- The report has one table of the twelve clips with GP-05's `pan-lattice` beside them, the answers of step
  7, and the commands as run.
- Committed under `docs/reports/GP-06/`, JPEG at quality 88, each under 1 MiB, at most nine files: one
  strip for each of the nine `pan` clips, frames 0, 48, 96, 144 and 191 side by side at their own 384 by
  216, with the frame's number on each.
- `uv run pytest tests/test_rules.py tests/test_progress.py` passes, `git status` shows only the report and
  those pictures, and the commit's author and committer are the fixed ones before the push.

## Report

`docs/reports/GP-06.md`, on `gpu-findings`, with verified and not verified kept apart. End your turn with
one line: the report's commit, or a question. Do not send the orchestrator a message: it reads the branch
and your session's last line.
