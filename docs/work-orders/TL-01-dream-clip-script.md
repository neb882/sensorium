# TL-01: a script that dreams a clip and keeps it steady

> **Status 2026-12-02:** done and merged after two rounds. Report: `docs/reports/TL-01.md`.

**Branch:** `tl-01-dream-clip-script`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. One download of PyTorch for the processor into a scratch environment (about 300 MB)
if the one the brief names cannot be used.

## Decides

Whether a dreamed clip can be made to hold still from frame to frame, and what the worker on the owner's card
runs next. The card dreams one 1920 by 1080 frame in under a second (`docs/reports/GP-01.md`, measured).
Nothing has tried a clip. A frame dreamed on its own draws its eyes and scales somewhere else each time, so a
clip made that way boils. The one published recipe for video carries the last frame's dream along the
picture's own movement (`docs/research/neural-models/notes/deepdream_and_human_evidence.md`, "Its frame
steadying": read from the authors' code, standing "described"). This order writes the script. A later order
(GP-02) has the worker run it on the card. No network enters the `sensorium` package
(`docs/PROGRESS.json`, `decisions_in_force`).

## Files

May touch: a new `tools/dream_clip.py`, `tools/dream_try.py` (only to share code with the new script and to
take the three changes of step 1), `tools/README.md`, a new `tools/make_test_clip.py`, `docs/reports/TL-01.md`
and `docs/reports/TL-01/`.

May not touch: anything under `sensorium/`, `tests/`, `web/`, `pyproject.toml`, `uv.lock`,
`docs/PROGRESS.json`. The tools have no tests in the suite and need packages the project does not: say so at
the top of each.

## Do

### 1. Three changes the card's first run asked for, in both scripts

- **Sizes counted from a smallest size, not from the picture.** Today the coarsest size is the picture
  divided by 1.4 three times, so a full-size frame gets a third of the effect a small frame gets (GP-01, "What
  surprised"). New rule: `--smallest` is the height in pixels of the coarsest size (default 130, which is
  what a 360-high picture got before). The sizes run from there up to the picture's own, each 1.4 times the
  last, and the last is the picture's exact size. `--octaves` goes. Check: a 640 by 360 picture gives the
  same four sizes as before, to the pixel, and so the same picture as before on the processor.
- **Repeatable on a card.** `--repeatable` sets PyTorch's deterministic switches
  (`torch.backends.cudnn.deterministic = True`, `torch.backends.cudnn.benchmark = False`,
  `torch.use_deterministic_algorithms(True)`, and `CUBLAS_WORKSPACE_CONFIG=:4096:8` in the environment before
  PyTorch is first used). GP-01 found the card repeats its pixels with these and not without.
- **Where the weights are kept** can be given (`--weights-dir`, which sets `TORCH_HOME`), so that a run puts
  nothing in the user's own cache.

### 2. `tools/dream_clip.py`

`dream_clip.py FRAMES_IN FRAMES_OUT --layer NAME [--carry 0.9] [--still 0.1] [--no-carry] ...`, with the same
options as `dream_try.py` for steps, rate, seed, smallest size, device, repeatable and weights.

- `FRAMES_IN` is a folder of PNG frames in name order, all one size. `FRAMES_OUT` gets one PNG a frame with
  the same names.
- Frame 0 is dreamed as `dream_try.py` dreams a picture.
- For each later frame, with `--no-carry` it is dreamed on its own. That is the comparison.
- Otherwise, as the published recipe does (the note's steps 1 to 4, which are its authors' code in words):
  the movement between the last input frame and this one is worked out with OpenCV's Farneback method at the
  settings the note gives; the last frame's dream minus its input is carried along that movement; where the
  picture moved it is added to this frame at `--carry`, and where it did not the last dream is mixed in at
  `--still`, behind a mask made from how far each point moved; then this frame is dreamed from that start.
  Write the arithmetic out in the script's own text, and say where you had to decide something the note
  leaves open.
- The jitter's shifts come from one seeded generator on the processor, as now. A run with the same frames,
  options and seed gives the same pixels on the processor. Print a hash of each output frame.
- It needs `opencv-python-headless` beside PyTorch, in the tools' own environment. Say so at the top.

### 3. `tools/make_test_clip.py`

`make_test_clip.py PICTURE OUT_FOLDER [--seconds 4] [--fps 12] [--size 640x360]`: frames of a slow move across
one still picture (a slide of 0.1 of the height and an enlargement of 5 percent over the clip, smooth, with
the picture read between pixels so that nothing jumps). It needs only NumPy and Pillow. It is how a test clip
is made from the synthetic `scene` here and from a freely licensed photograph on the owner's computer.

## Measure

On the processor here, with the synthetic `scene` at 320 by 180, 12 frames a second for 2 seconds, layer
`inception3b`, 10 steps:

- Seconds a frame with and without the carry.
- **How much it boils.** For each pair of frames one after the other, the mean difference between the two
  output frames, less the mean difference between the two input frames, in levels. Give the mean over the
  clip for `--no-carry` and for the carry. A steady dream has a small figure.
- **Whether it still dreams.** The mean difference between each output frame and its input, for both. A carry
  that has faded to nothing would be steady and useless.
- Flashes: `tools/block_luminance.py` and `tools/flash_count.py` need a video file, so encode each output
  folder with `ffmpeg` (in `out/`, not committed) and report the count for both.

## Done when

- Both scripts run as documented on the processor, and `dream_try.py` on a 640 by 360 picture prints the same
  hash before and after step 1's change of sizes (give both lines).
- Two runs of `dream_clip.py` with the same options print the same hashes.
- The measurements are in the report, with the commands.
- `uv run pytest` still passes (nothing in the suite changes), and `tests/test_rules.py` passes with the new
  files.
- For the orchestrator's look, save under `docs/reports/TL-01/` one strip for each of the two ways: frames 0,
  6, 12, 18 and 23 of the output, side by side and labelled with their times. They show only the synthetic
  scene.

## Report

`docs/reports/TL-01.md`, on the order's branch. The commands and their output, the measurements in a table,
what you had to decide that the published recipe leaves open, the strips by path with what each shows, the CI
run's result and head commit for both jobs. Do not say whether any picture resembles what a person sees.
Verified and not verified are kept apart.
