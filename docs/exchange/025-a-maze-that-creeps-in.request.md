# Request 025 (a build job): a try at the maze that creeps in

**Asked:** 2026-12-02. **Kind:** build. Read "Build jobs" in `docs/EXCHANGE.md` first. **Media:** video 1
(`vHluVgSyNK8` in `out/exchange/`), its psilocybin state, and `gp08-reference-psilocybin-state.mp4`.

**Why you.** Replies 018 and 021 put the same thing first: the psilocybin state of video 1 ends in a dark-grooved
maze that creeps in from the edges and replaces the rays, and no built effect draws anything like it. You have
watched it closely and you built the geometry try of reply 015.

## What to build

Branch `gm-025-maze-try`, from `origin/main`. New files under `docs/research/geometry/` only: `maze_try.py`, a
section in `docs/research/geometry/README.md`, and at most two picture sheets as JPEG files under 400 KB each,
made only from `docs/images/source.png`, the synthetic `scene` (`uv run sensorium synth scene`) or black.

- `maze_try.py` takes a picture or a folder of frames and writes the same, with a maze drawn over it: dark
  grooves of the repeat you measured (0.018 to 0.032 of the height), advancing inward from the edges at the
  speed you measured (0.08 to 0.12 of the height a second), and leaving the middle clear as the reference does.
  Say how the grooves are made (a field of noise cut at a level, a maze grown cell by cell, reaction and
  diffusion, or what your eye says is there) and whether they lie on the picture's own forms or over them.
- It needs only NumPy, Pillow and `ffmpeg`. The same options twice give the same frames.
- Before you watch any clip it makes, count it with `uv run sensorium flash FOLDER --fps 30` and give the line.
  Do not watch a clip over the limit.

## The reply

`docs/exchange/025-a-maze-that-creeps-in.reply.md`, on `exchange`: the branch and its head commit; how the maze
is made and the arithmetic of each step; its figures beside the reference's, each with how you got it; the flash
lines; and what it would take to make it an effect of the package (its parameters and ranges, what the page
would need).
