# FX-15: stepped copies along rays from the centre

> **Status 2026-12-02:** done and merged. Report: `docs/reports/FX-15.md`. One sentence below is wrong, as
> the builder found: at `rays` 0.5 and `angle` 180 the two directions cancel only on the half of the centre
> row left of the centre, not at every pixel. The test holds what is true.

**Branch:** `fx-15-stepped-copies-along-rays`, from `main`. **Worktree:** given in the brief. **For:**
builder. **Budget:** a short sitting. No download.

## Decides

Whether the psilocybin state of the first reference can be drawn with what is built. Its outer part is rays
that point straight away from the frame's centre, each made of 5 to 8 stepped copies 0.012 to 0.025 of the
height apart and 25 to 45 percent solid (`docs/REFERENCES.md`, "What a second model saw in the other states
of video 1": described by a second model, sizes by eye). `stepped-copies` steps its copies along one angle
for the whole frame. This order lets them step along the line from the centre through each pixel instead,
and lets there be eight of them. No profile changes here.

## Files

May touch: `sensorium/effects/stepped_copies.py`, `tests/test_stepped_copies.py` (new tests, and the
helper `copied` may gain a `rays=0.0` argument that it passes on; no line of an existing test changes), a new `tests/profiles/rays.json` with its `tests/golden/rays.json`,
`web/effects.json` (only by running the command that writes it), `docs/EFFECTS.md` (the effect's own
section and its row, which say "one to six" copies today), `CLAUDE.md` (only the row of the tests' table for this file), `docs/reports/FX-15.md`
and `docs/reports/FX-15/`.

May not touch: any other effect, `sensorium/warp.py`, anything under `web/` but `effects.json`, any existing
file in `tests/golden/` or `tests/profiles/`, `web/profiles/`, `docs/drafts/`, `docs/PROGRESS.json`,
`tools/readme_pictures.py`. No existing hash may move.

## Do

1. **A new parameter, after `place`:** `rays`, from 0 to 1, default 0, a character parameter. Its text: how
   far the copies step along rays from the middle of the frame in place of one line. At 0 every copy steps
   along `angle`. At 1 every copy steps straight away from the frame's centre, and `angle` is added to that
   direction as a turn.
2. **`copies` may be up to 8** (it was 6). Its default stays 4.
3. **The arithmetic.** Today copy `k` reads the picture at `(x - d * cos(angle), y - d * sin(angle))`, with
   `d = k / n * reach * height`. Now the direction is worked out at each pixel, as a function of the module
   named `directions(height, width, angle, rays)` that returns the two parts of a unit vector for every
   pixel:
   - `a = (cos(angle), sin(angle))`, the same for every pixel.
   - `o` is the unit vector from the frame's centre `((width - 1) / 2, (height - 1) / 2)` to the pixel,
     `(e_x, e_y)`, turned by `angle`: `(e_x * cos - e_y * sin, e_x * sin + e_y * cos)`. With `y` running
     down, as everywhere in this file, an angle of 90 turns "to the right" into "straight down". At the
     centre itself, where there is no such direction, `o` is `a`.
   - `v = (1 - rays) * a + rays * o`, made a unit vector. Where `v` is shorter than 1e-9, the direction is
     `a`.
   - Copy `k` reads the picture at `(x - d * v_x, y - d * v_y)`, with `sample` and `edge="mirror"` as now.
   With `rays` 1 and `angle` 0 a dot at distance `q` from the centre shows again at distances
   `q + k / n * reach * height` along its own ray, further out.
4. **At `rays` 0 the code path is today's, to the last bit:** `apply` branches on `rays == 0.0` before
   `directions` is worked out, and runs the lines it runs now. No existing hash moves and no existing test
   changes. [The reader of this order found the two paths equal on one try, but a unit vector made by a
   division is not exact for every angle.]
5. A test profile `tests/profiles/rays.json` (class `test`): this effect alone with `rays` 1, `copies` 6,
   `reach` rising from 0 to 0.12, the rest at their defaults, and its hashes written with
   `SENSORIUM_UPDATE_GOLDEN=rays uv run pytest -n 0 tests/test_golden.py` after looking at the frames.

## Measure

Seconds a frame at 640 by 360 and at 1920 by 1080 with `rays` 0 and with `rays` 1, at 6 copies.

## Done when

Each with its command and last lines in the report, and each new test checked by breaking the code it
covers (`PYTHONDONTWRITEBYTECODE=1`).

- New tests in `tests/test_stepped_copies.py`:
  - `directions` gives unit vectors everywhere; at `rays` 0 they are `a` at every pixel; at `rays` 1 and
    `angle` 0 they point from the centre to the pixel, for a frame with odd sides and for one with even
    sides; at the centre pixel of a frame with odd sides they are `a`; at `rays` 1 and `angle` 90 they are
    the outward direction turned a quarter turn;
  - at `rays` 0.5 and `angle` 180 the two directions cancel at every pixel, and `directions` gives `a`;
  - on a black frame 201 high and 321 wide with one white pixel 40 to the right of the centre, `rays` 1,
    `angle` 0, `copies` 4, `reach` 40 / 201 (inside the range), `fade` 0, `solidity` 0.8, `place` 0, in
    linear light: on the centre row the pixel itself holds 0.2 and the pixels 50, 60, 70 and 80 to the
    right of the centre hold 0.2 each within 1e-9, and every other pixel of that row holds 0; no pixel
    further than 2 rows from the centre row holds any light, and none 2 rows away holds more than 1e-3.
    The rows next to the centre row do hold light beside each copy, more for the further copies: a copy
    read along rays is stretched sideways as it moves out, so do not assert that it is one pixel or that
    it holds a quarter of the light. The same with the pixel 40 below the centre gives the same figures
    down the centre column. The same with `angle` 180 gives 0.2 at 30, 20, 10 and at the centre pixel
    itself, which is the case that tries the rule that `o` is `a` at the centre, and nothing else on the
    row;
  - a flat frame stays flat within 1e-12 at `rays` 1;
  - `rays` 0 gives exactly the pixels of the effect as it was, on seeded noise at three settings (keep a
    copy of today's arithmetic in the test to compare with);
  - `copies` 8 makes eight copies and 8.4 is read as 8;
  - a bright line along the frame's edge is mirrored and not smeared at `rays` 1;
  - shapes of 1 by 1, 7 by 3 and 5 by 200 come back with their shape and finite values at `rays` 1;
  - a wave on `reach` at `rays` 1, as the existing test has it at `rays` 0, counts under one flash a second
    in every block with `sensorium.flash`.
- `uv run pytest` passes with nothing skipped, no existing hash moved, and `web/effects.json` is what the
  command prints. `npm test` passes (the page does not draw this effect).
- For the orchestrator's look, saved under `docs/reports/FX-15/` as JPEG under 1 MiB each, from
  `docs/images/source.png` at 960 by 540: `rays` 1 with `copies` 6, `solidity` 0.4 and `reach` 0.04, 0.08
  and 0.12; the same at `reach` 0.12 with `place` -1 (the outer part only); and `rays` 0.5 with `angle` 30.
  Say what each shows. Do not say whether it resembles what a person sees.

## Report

`docs/reports/FX-15.md`, on the order's branch, with the measurements, the pictures by path and what each
shows, and verified and not verified kept apart.
