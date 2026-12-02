# GP-05: a guided dream on a moving clip

> **Status 2026-12-02:** read, mended and sent to the worker on the owner's computer.

**Branch:** `gpu-findings`, brought up to `main` first. **For:** the worker on the owner's computer.
**Budget:** one sitting. No download: every set of weights is in `out/gpu-weights/` since GP-03.

## Decides

Whether a dream steered by a guide picture can be a moving picture, and so a way to make geometry for
renders made ahead of time. GP-03 found that at `inception4c` of the first network a guide of packed cells,
a cobweb or a spiral pulls a still photograph toward that shape, made of the surface's own material and
lying along its forms (`docs/reports/GP-03.md`). The references' patterns stay on a surface as the camera
moves, and swell and fade over 3 to 10 seconds (`docs/REFERENCES.md`, "What a second model saw in video
7"). GP-02 found that carrying the last dream along the picture's movement keeps an unsteered dream from
boiling. This order puts the three together and measures: does the pattern hold still on the surface, how
much does it boil, does it flash, and what does a slow swell look like. If it holds, the next step is a
tool that renders a clip this way at a profile's strength. If it boils or flashes, the guided dream stays a
thing for stills.

Nothing here says a clip resembles what a person sees. No network enters the `sensorium` package.

## Files

May touch: `out/` (ignored by git), a new `docs/reports/GP-05.md`, and pictures under `docs/reports/GP-05/`
as listed in "Done when". Every committed picture is made from `docs/images/source.png` and the guides of
`tools/make_guides.py`. Clips made from the reference video are never committed and never shown in a
committed picture.

May not touch: everything else. If a script in `tools/` fails, report the failure with its output. Do not
mend it.

## Do

Every dream is run with the environment's own Python, as in GP-02 and GP-03
(`out\gpu-env\Scripts\python.exe -I tools\dream_clip.py ...`), takes `--weights-dir out/gpu-weights
--repeatable --device cuda`, and uses the carry GP-02 called c5-s2: `--flow-threshold -1 --carry 0.5
--later-steps 2`. That carry was tuned at `inception4c` of the first network only. Keep each run's output
in `out/gp05/logs/CLIP-WAY.txt`: the seconds, the hashes and the two figures at the end are printed there
and nowhere else.

1. Bring the checkout to `origin/main` and `gpu-findings` up to it with a merge.
2. **Two clips to dream,** each 192 frames at 24 frames a second, named `frame-0000.png` on:
   - `pan`: a window of 384 by 216 that slides 256 pixels to the right across the photograph, one and a
     third pixels a frame:
     `ffmpeg -v error -nostdin -y -loop 1 -framerate 24 -t 8 -i docs/images/source.png -vf
     "crop=384:216:'n*256/191':72" -start_number 0 out/gp05/pan/frame-%04d.png`. Check that frame 0 starts
     at the photograph's left edge and frame 191 ends at its right, and that there are 192 frames.
     [`tools/make_test_clip.py` moves the picture by under 40 pixels in all, less than one cell of the
     pattern, so it cannot tell a pattern that stays on a surface from one that stays on the screen. Here a
     thing in the picture crosses two thirds of the frame.]
   - `footage`: the first 8 seconds of `out/gp04/opening.mp4` (the reference's unaltered opening, 960 by
     540 at 30 frames a second, cut in GP-04): `ffmpeg -v error -nostdin -y -i out/gp04/opening.mp4 -t 8 -vf
     "fps=24,scale=640:360:flags=area" -an -start_number 0 out/gp05/footage/frame-%04d.png`. Say how far
     the picture moves in it, by eye, from frame 0 to frame 191.
3. **Dream each clip five ways** with `tools/dream_clip.py IN OUT --network googlenet-imagenet --layer
   inception4c` and the carry above, into `out/gp05/CLIP-WAY`:
   - `plain`: no guide;
   - `lattice`: `--guide out/gp03/guides/lattice.png`;
   - `cobweb`: `--guide out/gp03/guides/cobweb.png`;
   - `spiral`: `--guide out/gp03/guides-grey/spiral.png`;
   - `lattice-alone`: the lattice guide with `--no-carry`, each frame dreamed by itself, for comparison.
   And the `pan` clip once more through the network trained on places: `--network resnet50-places --layer
   layer4.1`, no guide, the carry above, as `pan-places`. That is eleven dreamed clips.
4. **A swell.** For `pan-lattice` and `footage-lattice`, write a second clip in which each frame is a mix
   of the input frame and the dreamed frame, in linear light, by `s(t) = 0.5 - 0.5 * cos(2 * pi * t / 8)`,
   with `t` the frame's second: nothing of the dream at the start, all of it at 4 seconds (frame 96), and
   nearly nothing again at the last frame. A small script under `out/gp05/` does it, reading both folders
   by frame name and writing the same names (`srgb_to_linear` and `linear_to_srgb` are in
   `sensorium/colour.py`; run it with `uv run python`). Name them `CLIP-lattice-swell`. That is two more
   clips, thirteen in all.
5. **Each clip as an MP4** at 24 frames a second with `ffmpeg` (`-crf 14 -pix_fmt yuv420p`), named
   `CLIP-WAY.mp4` (`pan-lattice.mp4`, `footage-lattice-alone.mp4`, `pan-lattice-swell.mp4` and so on, and
   `pan-input.mp4` and `footage-input.mp4`), in `out/exchange/renders/gp05/`, with `INDEX.txt` saying what
   each is and its flash count. The thirteen clips of steps 3 and 4 and the two inputs: fifteen files.
6. **Count the flashing of every clip before anything else is done with it:** `uv run sensorium flash
   FOLDER --fps 24` on each folder of PNG frames, the two inputs included. The command ends with status 1
   when a block is over the limit: that is a finding to report, not a failure to stop on. **Name any clip
   with a block over 3 flashes a second at the top of the report,** and say for each clip over 2.5 that it
   is over 2.5.
7. **Look.** Open frames 0, 48, 96, 144 and 191 of each dreamed `pan` clip. The picture moves 64 pixels to
   the left between each pair of those frames. Pick one thing in the photograph that is in view in all of
   frames 48, 96 and 144 (name it and give its place in each). Give the size of one cell or arc of the
   pattern on it at frame 48, in pixels. Then say whether the cells or arcs drawn on it at frame 48 are
   still on it, in the same arrangement, at frame 96 and at frame 144 (the pattern moves with the surface),
   or are in the same place on the screen while the thing has moved on (the pattern stays on the screen),
   or have changed into other cells. Say the same for `lattice-alone`. For the swells, frames 0, 48, 96,
   144 and 191 have 0, 0.5, 1, 0.5 and nearly 0 of the dream. This is a statement about pictures side by
   side. Do not say whether anything resembles what a person sees.

## Measure

- For every dreamed clip: seconds for the first frame and the middle value of the seconds of the rest, and
  the two figures `dream_clip.py` prints at its end: how much the clip boils, and how much it still dreams
  (printed as "change"). For the two swells, the same two figures from
  `uv run python tools/clip_steadiness.py IN OUT`.
- The flash counts of step 6: worst block, whole frame, and the share of blocks over 3.
- Whether a second run of `pan-lattice` gives the same hash for its last frame (the last frame's line of
  the two logs).

## Done when

- The report has one table of all fifteen clips (clip, way, seconds a frame, boil, dream, worst block,
  whole frame; "not applicable" where a figure has no meaning for an input), the sentences of step 7, and
  the commands as run.
- Committed under `docs/reports/GP-05/`, JPEG at quality 88, each under 1 MiB, at most six files, all from
  the `pan` clip: for each of `plain`, `lattice`, `cobweb`, `spiral`, `lattice-alone` and `places`, one
  strip of frames 0, 48, 96, 144 and 191 side by side at their own 384 by 216, with the frame's number on
  each.
- `uv run pytest tests/test_rules.py tests/test_progress.py` passes, `git status` shows only the report and
  those pictures, and the commit's author and committer are the fixed ones before the push.

## Report

`docs/reports/GP-05.md`, on `gpu-findings`, with verified and not verified kept apart. End your turn with
one line: the report's commit, or a question. Do not send the orchestrator a message: its session refuses
messages from other sessions, and it reads the branch and your session's last line instead.
