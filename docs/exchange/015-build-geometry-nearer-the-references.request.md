# Request 015 (a build job): the cortex try, brought nearer the references

**Asked:** 2026-12-02. **Kind:** build. Read "Build jobs" in `docs/EXCHANGE.md` first. **Media:**
`WoIkZ9lWRIs` (video 7) and `ik8OoyCGeF0` (video 6) in `out/exchange/`.

**Why you.** `docs/research/geometry/` holds a first try at drawing tunnels, spirals, webs and lattices
through the map from the eye's field to the visual cortex (`cortex_try.py`, and `README.md` there says what
is wrong with it: soft lines, a plain turn of hue, an overlay). You have watched the references it should
come nearer to (your reply 003), and you can set a frame of yours beside a frame of theirs. The
orchestrator cannot watch a clip at all.

## What to build

Branch `gm-015-geometry-nearer-the-references`, from `origin/main`. New files under
`docs/research/geometry/` only: `cortex_try2.py`, one or two sheets of pictures as JPEG under 1 MiB each,
and additions to the `README.md` there. It needs only NumPy and Pillow (and `ffmpeg` to write a clip).

- Keep the idea: a regular pattern on the cortex, read back through the map. Change what is drawn there
  and how it becomes light, so that a still frame comes nearer to the references' fourth level (your reply
  003: the tunnel at 32:00 to 32:12, the woven tunnel at 34:02 to 34:12) and to the rings of dots fixed to
  the screen at the third (27:15 to 27:32). Things to try, and anything else you see is missing: crisp lines
  and filled cells in place of a sine; several layers at different finenesses that share the centre;
  symmetry of 5, 6 and 8 round the centre; colour that belongs to cells and bands instead of one turn of
  hue; a sense of depth down the tunnel (darker toward the centre, or cells that overlap).
- A `--seconds T` option moves the pattern as a flight down the tunnel, and a `--clip FOLDER` option writes
  frames for a clip.
- **Flashing is the limit.** Before you watch any clip of yours, count it: `uv run sensorium flash CLIP`.
  Nothing you keep may have a block over 2.5 flashes a second. Say what you had to hold back to stay under
  it (how fast the flight, how strong the step in light), and give the count for every clip.
- Every committed picture is made from black, from `docs/images/source.png` or from the synthetic scene. No
  frame of a reference is committed or pasted beside yours in a committed file: compare them on your side.

## The reply

`docs/exchange/015-build-geometry-nearer-the-references.reply.md`, on the branch `exchange`: the branch and
its head commit; what you changed, in the order you tried it, and what each change did to the likeness, by
eye, against which clip and second of the reference; the flash counts; what a still of yours still lacks
beside the reference; and what you would have a builder turn into an effect, with its parameters. This is a
comparison of pictures with pictures: do not say whether any resembles what a person sees.
