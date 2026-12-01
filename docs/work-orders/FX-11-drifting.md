# FX-11: drifting, the flowing kind

> **Status 2026-12-01:** written, not started. It waits for PF-01 to merge (it uses `steady`) and for a free
> builder.

**Branch:** `fx-11-drifting`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one long sitting. No download.

## Decides

Whether the picture can be made to flow. Drifting is on the list of all three first psychedelics
(`docs/SUBSTANCES.md`) and no psychedelic profile can be written without it. The Effect Index's entry is
[drifting](https://effectindex.com/effects/drifting): textures and shapes warp, melt and flow. It names four
kinds: morphing, breathing, melting and flowing. This order builds the flowing kind, with the smear into
strokes that the reference shows with it.

What it is built to, from the first reference video's lysergamide state (`docs/REFERENCES.md`, "How the
footage is moved", measured on the first 15 seconds of the state): small slow eddies that come in from the
frame's edges. Patches move by 0.008 of the height at the middle of the range and 0.025 at most. Neighbours
move alike up to about 0.05 apart. A patch keeps its direction for seconds. The picture is smeared into short
strokes along the eddies.

The method was tried twice by the orchestrator. A field made of a few long waves gave a wobble like a
funhouse mirror and is a dead end (`docs/PROGRESS.json`). Eddies made as below, set beside the reference's
own frame, gave strokes that curl at the edges as the reference's do. Standing: guessed, by eye, by the
orchestrator. Nobody has rated it.

## Files

May touch: a new `sensorium/effects/drifting.py`, a new `sensorium/lattice.py` (step 1),
`sensorium/effects/visual_noise.py` (only to take its hash from the new module), a new
`tests/test_drifting.py`, a new `tests/test_lattice.py`, a new `tests/profiles/drifting.json` with its
`tests/golden/drifting.json`, `web/effects.json` (only by running the command that writes it),
`docs/EFFECTS.md` (the table of what is built and the effect's own section), `CLAUDE.md` (the list of code
files and the tests' table), `docs/reports/FX-11.md` and `docs/reports/FX-11/`.

May not touch: any other effect, `sensorium/warp.py`, `sensorium/render.py`, anything else under `web/`, any
existing file in `tests/golden/` or `tests/profiles/`, `docs/PROGRESS.json`. No existing hash may move.

## Do

### 1. The shared lattice

Move `grain_hash` from `visual_noise.py` to a new `sensorium/lattice.py`, unchanged, and have `visual_noise.py`
take it from there. The five pinned numbers in `tests/test_visual_noise.py` must still come out, and no hash
in `tests/golden/` may move. Add to the new module:

- `height(ix, iy, n, seed, k)`: the hash as a number from -0.5 up to 0.5 (`hash / 2**32 - 0.5`).
- `slope(u, v, n, seed, k)`: the two slopes, along `u` and along `v`, of a smooth surface that passes
  through `height` at every whole-number `(u, v)`. Between lattice points the surface is the mix of the four
  heights around the point with the weight `w(f) = f*f*f*(f*(f*6 - 15) + 10)` along each axis, and the slope
  is that mix differentiated by hand, with `w'(f) = 30*f*f*(f*(f - 2) + 1)`:

      du = w'(fu) * ((b - a) * (1 - w(fv)) + (d - c) * w(fv))
      dv = w'(fv) * ((c - a) * (1 - w(fu)) + (d - b) * w(fu))

  where `a, b, c, d` are the heights at `(iu, iv)`, `(iu + 1, iv)`, `(iu, iv + 1)` and `(iu + 1, iv + 1)`.
  Whole numbers are wrapped to unsigned 32 bits before the hash, as the grain does.

Everything is additions, multiplications and that hash, so that a shader can make the same numbers.

### 2. The effect

Named `drifting`. Parameters:

| Parameter | Range | Default | Kind | What it does |
|---|---|---|---|---|
| `amount` | 0 to 0.08 | 0 | strength | How far the picture is carried where the flow is strongest, as a part of the height. |
| `smear` | 0 to 0.08 | 0 | strength | How long the strokes are where the flow is strongest, as a part of the height. |
| `size` | 0.03 to 0.5 | 0.1 | character | How large the larger eddies are, as a part of the height. |
| `speed` | 0 to 1 | 0.2 | character, steady | How many times a second the eddies are replaced by new ones. 0 holds them still. |
| `reach` | 0.05 to 1 | 1 | character | How far in from the frame's edges the flow goes, as a part of the height. 1 is the whole frame. |

The flow at a pixel `(x, y)` at `t` seconds, as a pair of numbers of about 1 at their largest:

- Two sizes of eddy are added: the larger with cell `size * height` pixels and weight 1, the smaller with
  cell `0.45 * size * height` and weight 0.5. For each, `u = x / cell + 17 * j` and `v = y / cell + 31 * j`,
  where `j` is 0 for the larger and 1 for the smaller, and the stream `k` of the hash is `j`.
- Time: `step = t * speed` for the larger and `t * speed / 0.45` for the smaller. With `n = floor(step)` and
  `f = step - n`, the slopes at time steps `n` and `n + 1` are mixed with the weight `f*f*(3 - 2*f)`. So the
  eddies change without a jump.
- The flow is the slope turned a quarter turn: `(dv, -du)`. A flow made this way goes round and round and
  neither squeezes nor stretches the picture.
- The sum is divided by a constant so that the flow's length is 1 at its 99th percentile over a large frame.
  Measure the constant, write it in the code with how it was measured, and test it (below).

The edge weight at a pixel is 1 at the frame's edge and falls to 0 at `reach` of the height in from the
nearest edge, along `s*s*(3 - 2*s)`. With `reach` 1 it is 1 everywhere. Say exactly how `reach` between 0.5
and 1 behaves, since no pixel is further than half the height from an edge, and test what you say.

The picture, in linear light, with `p = (x, y)`, `F` the flow and `e` the edge weight at `p`:

- the carry is `D = amount * height * e * F`, and the stroke is `S = smear * height * e * F`;
- with `smear` 0 the output reads the input at `p - D`;
- with `smear` above 0 the output is the mean of an odd number of reads spread evenly from `p - D - S` to
  `p - D + S`. The number is the smallest odd number that is at least twice the longest stroke in the frame,
  in pixels, and at least 3;
- reads are `sensorium.warp.sample` with `edge="mirror"`.

The seed for the hash is one whole number below 2**31 drawn from the effect's stream when it is made, as the
grain does. With both strength parameters 0 the frame is returned unchanged.

### 3. The test profile

`tests/profiles/drifting.json`, class `test`: `amount` from 0 at intensity 0 to 0.03 at 1, `smear` from 0 to
0.03, `reach` flat at 0.35.

## Measure

- Seconds for one 1920 by 1080 frame at `amount` 0.012 with `smear` 0, and with `smear` 0.03.
- For the `scene` at 640 by 360, `amount` 0.012, `size` 0.1, `reach` 0.35, `smear` 0: the part of the frame
  carried further than 0.002 of the height, and the middle and the largest carry. The orchestrator's try
  gave about a third, 0.004 and 0.013.
- Flashes a second in the worst block and over the whole frame, for 6 seconds of the still `scene` at 24
  frames a second through the test profile at intensity 1 with `speed` at 1, counted with
  `tools/flash_count.py`.

## Done when

`uv run pytest` passes, with these new tests, each checked by breaking the code it covers with
`PYTHONDONTWRITEBYTECODE=1` set:

- **The lattice.** `slope` agrees with the difference of the surface's heights a small step apart, to 6
  places, at 50 points. The surface passes through `height` at whole numbers. Five slopes at stated points
  are pinned as numbers in the test.
- **Nothing is squeezed.** The flow's spread (the sum of its change along `x` in `x` and along `y` in `y`,
  by differences) is under a hundredth of its turn, on average, away from the frame's edges with `reach` 1.
- **The size of the flow.** Over a 1920 by 1080 frame the 99th percentile of the flow's length is 1 to
  within 5 percent, for three seeds.
- **How far the picture is carried.** A frame of small dots on black with `smear` 0: no dot moves further
  than 1.5 times `amount`, and the furthest moves at least half of `amount`.
- **The middle is left alone.** With `reach` 0.2 every pixel further than 0.2 of the height from an edge
  keeps its value exactly.
- **Strokes.** A single white dot under a known flow becomes a line along the flow, about twice `smear` long.
- **It changes without a jump.** At `speed` 1 and 24 frames a second, no pixel's carry changes by more than
  a stated bound from one frame to the next across a time step's edge, and the picture at `t` just before a
  whole step equals the picture just after to within 1 level.
- **Still at speed 0,** and a still picture is the frame at 0 seconds.
- **Two sizes agree:** a flat frame with one disc at 320 by 180 and 640 by 360, same seed: the disc's outline
  lands at the same places as parts of the height, to within 2 pixels of the smaller.
- **No flashing:** the measurement above stays under 1 flash a second in every block.
- **Mirrored edge:** a bright line at each edge is not smeared into a band, as `tests/test_double_vision.py`
  checks.
- `speed` is marked steady, and the tests in `tests/test_effects.py` find the effect and pass.
- `tests/test_web_manifest.py` passes with `web/effects.json` written again, and `npm test` still passes.

For the orchestrator's look, save under `docs/reports/FX-11/`: the `scene` and the `chart` at intensity 0,
0.25, 0.5 and 1 through the test profile; the `scene` with `reach` 1 at `amount` 0.03 with and without
`smear`; and a strip of eight frames one second apart at `speed` 0.2.

## Report

`docs/reports/FX-11.md`, on the order's branch. A table of each check with its command and last lines of
output, each break and the test it failed, the measurements, the constant and how it was measured, the CI
run's result and head commit for both jobs, and the pictures by path with what each shows. Do not say whether
the result is plausible. Verified and not verified are kept apart.
