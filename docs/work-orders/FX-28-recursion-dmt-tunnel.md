# FX-28: DMT's tunnel, as `recursion` (nested copies of the frame, each smaller, turned and darker)

> **Status 2026-12-03:** written by the lane `lane-sound-dmt` under `docs/PIPELINE.md`, "Working fast". Not read by
> `sn-reader`: it touches no flash count, guard, render loop or profile format.

**Branch:** `fx-28-recursion`, from `lane-sound-dmt`. **For:** builder (Opus 5.5 at high effort: pixel maths).
Python and the page together, as FX-26 did.

**Why.** `recursion` (<https://effectindex.com/effects/recursion>, `docs/EFFECTS.md`: parts of the scene repeat
inside it, like a fractal) is not built. Reference video 10 pulls its forest into a spiralling tunnel of stepped,
shrunk and turned copies of the frame: 12 to 20 nested copies, each scaled by 0.92 to 0.95 and turned 5 to 8
degrees, fading by 0.85 to 0.92 a step, the frame edges of the copies plainly visible as they rotate and shrink
inward, the scene's light falling to 0.038 as the dark hole swallows it (reply 032, Part B, effect 10.2: the steps
estimated by eye, the light measured). No DMT draft has its tunnel.

## Do

1. **`sensorium/effects/recursion.py`,** name `recursion`, title "The scene repeats inside itself". Stateless: a
   function of the frame and its seconds, so the page can draw it in one pass. Work in linear light, read with
   `sensorium/warp.py`.
   - Copy `j` (a real number, `j >= 0`) is the frame scaled by `scale ** j` and turned by `j * turn` degrees about
     the centre point, and darkened by `fade ** j`. A pixel shows the copy with the largest `j` in the run
     `phase - 1, phase, phase + 1, ..., phase + copies - 1` (clamped below at 0 for the darkening) whose frame
     contains it, so the smaller copies lie on top and the frame edges of the copies show as stepped rings. A pixel
     no copy contains shows the frame itself.
   - `phase` is `(pull * t) mod 1` at `t` seconds, so the tunnel flows inward without end and loops seamlessly:
     copy `j` at phase 1 is copy `j + 1` at phase 0. At a still picture (no seconds) `phase` is 0.
   - Parameters:
     - `amount`, 0 to 1, default 0, the strength: the share of the tunnel in the output, mixed in linear light.
     - `copies`, 2 to 24, default 16: how many nested copies. A whole number in effect; say how a fractional value
       is read (round it, or fade the deepest copy by the fraction; your choice, written down).
     - `scale`, 0.80 to 0.98, default 0.93: each copy's size against the one outside it.
     - `turn`, -15 to 15 degrees, default 6: each copy's turn against the one outside it.
     - `fade`, 0.6 to 1, default 0.88: each copy's light against the one outside it.
     - `pull`, 0 to 1.5 copies a second, default 0.4, steady: how fast the copies flow inward.
     - `x`, `y`, 0 to 1, default 0.5: the centre point, as parts of the width and height (video 10's hole is off
       the middle).
   - At `amount` 0 it returns the very array. Two sizes of frame give the same picture as parts of the frame. Edges:
     a copy's inside test uses the frame's own rectangle; reading just inside it may mirror.
2. **The page's version** under `web/`, in GLSL as the others are (a loop of at most 24 steps), held to the Python
   within 2 levels through its test profile on both pictures at three intensities, and on one clip (the disc), each
   frame at its own seconds. Entries in `web/README.md` and `web/effects.json` (written again by
   `uv run sensorium effects --json --output web/effects.json`).
3. **A test profile** `tests/profiles/recursion.json` and its hashes, after looking at the frames.
4. **A DMT draft** made from the newest DMT draft in `docs/drafts/` at the time you branch (today `dmt-4.json`), as
   `dmt-tunnel.json` (the lane renames it to the next free number at merge, since other drafts are being numbered in
   parallel): `recursion` placed after the colour effects and before the fold of the scene, `amount` from 0 at
   intensity 0.55 to 0.85 at 1, `copies` 16, `scale` 0.93, `turn` 6, `fade` 0.88, `pull` 0.4, centre 0.5, 0.5. A row
   in `docs/drafts/README.md`. Every figure is guessed (from reply 032's estimates, by eye).

## Checks (few)

- Unchanged at its defaults, repeatable and in range: `tests/test_effects.py` finds it.
- What it does: at `scale` 0.5, `turn` 0, `fade` 1, `phase` 0, `copies` 2, `amount` 1, the pixel at the centre point
  plus a fifth of the width shows the frame's pixel at the centre point plus two fifths of the width; at `turn` 90 the copy is turned
  a quarter (a dot moves to where the order's arithmetic puts it). With `fade` 0.5 a flat grey frame's centre is
  darkened by the deepest copy's factor.
- Seamless loop: the frame at `t` and at `t + 1 / pull` are the same within rounding.
- Flashing: at the top of its ranges (`pull` 1.5, `fade` 0.6, `amount` 1) over 96 frames of the photograph pan
  (`pan()` in `tests/test_visual_acuity_enhancement.py`) and over the disc: no block flashes more than the input's
  own worst block plus 1, and under 2.5. If it does, find why (the rings sweeping across blocks of different light)
  and say what holds it, before changing ranges.
- The page within 2 levels, as above.
- The tests of what you touched and the quick ones before a commit (`CLAUDE.md`, "Checks"); CI runs the whole suite.
  Read the run on your head commit and give its conclusion and SHA.

## Look

Stills under `docs/reports/FX-28/` as JPEGs under 400,000 bytes: the photograph (`docs/images/source.png`) at
`amount` 1 with the defaults, with `turn` 0, and with `fade` 0.6; the scene test picture with the defaults; and the
draft at intensity 0.6, 0.8 and 1 on the photograph. A clip,
`/home/user/sensorium/out/fx28/tunnel.mp4`: the pan (written from `pan()` at 24 a second, 12 seconds) through
`dmt-4.json` and `dmt-tunnel.json` side by side at intensity 1, counted with `uv run sensorium flash`. Give its path
and count in the report and in your final message.

## Report

`docs/reports/FX-28.md`, short. Rows in `docs/EFFECTS.md` ("What is built"), `web/README.md`, `docs/TESTS.md`, a
`SETTINGS` entry in `tools/readme_pictures.py` and the grid made again, as FX-26 did.
