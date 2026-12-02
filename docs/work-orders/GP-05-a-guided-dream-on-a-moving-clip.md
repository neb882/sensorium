# GP-05: a guided dream on a moving clip

> **Status 2026-12-02:** written. It is sent once it has been read.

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

Every dream takes `--weights-dir out/gpu-weights --repeatable --device cuda`, and the carry is the one
GP-02 called c5-s2: `--flow-threshold -1 --carry 0.5 --later-steps 2`.

1. Bring the checkout to `origin/main` and `gpu-findings` up to it with a merge.
2. **Two clips to dream:**
   - `photo`: `tools/make_test_clip.py docs/images/source.png out/gp05/photo --seconds 8 --fps 24 --size
     640x360`, a slow slide and enlargement across the photograph, 192 frames.
   - `footage`: the first 8 seconds of `out/gp04/opening.mp4` (the reference's unaltered opening, cut in
     GP-04) as PNG frames at 640 by 360 and 24 frames a second, in `out/gp05/footage`.
3. **Dream each clip five ways** with `tools/dream_clip.py IN OUT --network googlenet-imagenet --layer
   inception4c` and the carry above, into `out/gp05/CLIP-WAY`:
   - `plain`: no guide;
   - `lattice`: `--guide out/gp03/guides/lattice.png`;
   - `cobweb`: `--guide out/gp03/guides/cobweb.png`;
   - `spiral`: `--guide out/gp03/guides-grey/spiral.png`;
   - `lattice-alone`: the lattice guide with `--no-carry`, each frame dreamed by itself, for comparison.
   And the `photo` clip once more through the network trained on places: `--network resnet50-places --layer
   layer4.1`, no guide, the carry above, as `photo-places`.
4. **A swell.** For `photo-lattice` and `footage-lattice`, write a second clip in which each frame is a mix
   of the input frame and the dreamed frame, in linear light, by `s(t) = 0.5 - 0.5 * cos(2 * pi * t / 6)`,
   with `t` the frame's second: nothing of the dream at 0 and 6 seconds, all of it at 3. A small script
   under `out/gp05/` does it (the sRGB curve is in `sensorium/colour.py`). Name them `CLIP-lattice-swell`.
5. **Each clip as an MP4** at 24 frames a second with `ffmpeg` (`-crf 14 -pix_fmt yuv420p`), in
   `out/exchange/renders/gp05/`, with `INDEX.txt` saying what each is. Twelve clips of step 3 and 4, and
   the two inputs.
6. **Count the flashing of every clip before anything else is done with it:** `uv run sensorium flash
   FOLDER --fps 24` on each folder of frames. **Name any clip with a block over 3 flashes a second at the
   top of the report,** and say for each clip over 2.5 that it is over 2.5.
7. **Look.** Open frames 0, 48, 96, 144 and 191 of each dreamed `photo` clip. For one thing in the picture
   that the slide carries across the frame (name it and give its place in frame 0 and in frame 191), say
   whether the cells or arcs drawn on it at frame 48 are still on it, in the same arrangement, at frame
   96 and at frame 144, or whether they have changed into other cells. Say the same for `lattice-alone`.
   This is a statement about pictures side by side. Do not say whether anything resembles what a person
   sees.

## Measure

- For every dreamed clip: seconds a frame (first frame and the rest apart), and the two figures of
  `tools/clip_steadiness.py IN OUT` (how much it boils, how much it still dreams), which `dream_clip.py`
  also prints.
- The flash counts of step 6: worst block, whole frame, and the share of blocks over 3.
- Whether a second run of `photo-lattice` gives the same hash for its last frame.

## Done when

- The report has one table of all clips (clip, way, seconds a frame, boil, dream, worst block, whole
  frame), the sentences of step 7, and the commands as run.
- Committed under `docs/reports/GP-05/`, JPEG at quality 88, each under 1 MiB, at most six files, all from
  the `photo` clip: for each of `plain`, `lattice`, `cobweb`, `spiral`, `lattice-alone` and `places`, one
  strip of frames 0, 48, 96, 144 and 191 side by side at 384 by 216 each, with the frame's number on it.
- `uv run pytest tests/test_rules.py tests/test_progress.py` passes, `git status` shows only the report and
  those pictures, and the commit's author and committer are the fixed ones before the push.

## Report

`docs/reports/GP-05.md`, on `gpu-findings`, with verified and not verified kept apart. End your turn with
one line: the report's commit, or a question. Do not send the orchestrator a message: its session refuses
messages from other sessions, and it reads the branch and your session's last line instead.
