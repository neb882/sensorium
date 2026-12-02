# Request 012: each built effect, rendered by you and watched

**Asked:** 2026-12-02. **Media:** none on the owner's computer. You make the pictures and clips yourself, in
your own worktree, from files in the repository. If you cannot run commands there, say so and stop.

**Why.** The orchestrator looks at single frames and cannot watch a clip. Fourteen effects are built or
nearly (`uv run sensorium effects` lists the ones on your branch after you merge `origin/main`), and until
now one model alone has checked each against its own text. This asks you to look at what each really does,
still and moving, and to say where the picture does something its text does not say. It is a check of the
code against its description. It is not a rating: do not say whether anything resembles what a person sees.

## What to make

Everything goes under `out/` in your worktree, which git ignores. Commit none of it.

1. `uv sync --locked`, then the photograph `docs/images/source.png` scaled to 960 by 540 (`ffmpeg`,
   `flags=area`).
2. For each effect, a profile file of your own with that effect alone and its strength parameter as a curve
   from its default at intensity 0 to the top of its range at intensity 1 (`docs/PROFILES.md` gives the
   shape, `tests/profiles/` has examples, `uv run sensorium check FILE` says whether it holds). Other
   parameters stay at their defaults.
3. Stills: the photograph through each profile at intensity 0.25, 0.5 and 1
   (`uv run sensorium render IN.png -p FILE -i 0.5 -o OUT.png`).
4. Clips: `uv run python tools/make_test_clip.py out/.../photo.png out/.../clip` makes frames of a slow
   slide across the photograph. Render that folder through each profile at intensity 1 at 24 frames a
   second to an MP4 (`uv run sensorium render FOLDER -p FILE -i 1 --fps 24 -o OUT.mp4`), and once more with
   `--rise 3`. Before you watch a clip, count its flashing: `tools/block_luminance.py` then
   `tools/flash_count.py`, or `uv run sensorium flash OUT.mp4` if that command exists by then. Give the
   count for every clip. If any clip has a block over 3 flashes a second, say so at the top of the reply.

## What to answer

Watch each clip at the highest frame rate you can and say what rate.

1. **One row an effect:** its name; what its own text says it does (`uv run sensorium effects`, in your
   words, one line); what you see it do to the still at each of the three strengths; what you see it do in
   the clip that a still cannot show (what moves, how fast, whether it follows the slide of the picture or
   stays on the screen); and whether the two agree.
2. **Faults, worst first,** each with the effect, the strength, where in the frame, and at what second of
   the clip: seams or lines where none should be, banding in smooth areas, a jump between two frames, a
   flicker, something at the frame's edge that looks smeared or mirrored, colour that goes wrong in dark or
   bright parts, a strength at which the effect suddenly looks different in kind, and anything that happens
   at intensity 0.25 already at full force.
3. **The rise:** for each clip made with `--rise 3`, whether the effect comes in smoothly over the three
   seconds or arrives all at once, and at what second it is first seen.
4. **Two effects whose text you would change,** and the sentence you would put.

## The reply

`docs/exchange/012-each-built-effect-watched.reply.md`, on the branch `exchange`. Every figure carries how
you got it (measured, counted, by eye). Give no amounts of any substance.
