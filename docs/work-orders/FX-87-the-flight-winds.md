# FX-87: the flight at the top of DMT winds, tips and gathers speed

> **Status 2026-12-23:** written. It waits for FX-86, which changes the same shader.

**Branch:** `fx-87`, from `ccr-3336c323-o8d9o0` once FX-86 is merged. **For:** a builder in a cloud session of its own, on Opus 5.6.
**Budget:** three hours. Stop and report when the look is reached or the time is out.

## Decides

At the top the view glides straight and level at one pace. A checker measured the walls passing at about 0.08 frame heights a second;
`docs/REFERENCES.md` gives 0.22 to 0.56 for the passage in Symmetric Vision's replication, by another method. The owner's word is that
the top should be "a lot more fractal, moving and disorienting". The surface repeats every 2 units along the way, so the same gate
comes round every 5.9 seconds.

## Files

May touch: `web/lib/fractal-space.js`, `web/tests/geometry-space.test.mjs`, `web/profiles/dmt-draft.json` (the note on `geometry` and
`about`), `docs/EFFECTS.md` and `docs/page/prototypes.md` (on the space), `docs/reports/FX-87.md` and its folder.

## Do

1. The way ahead bends out of sight, the view banks into each bend, and the pace swells and eases. A trial bent the way with sines
   of the same period as the surface: it looked right for a second and was a loop of two. Bend it with a period that has no small
   multiple in common with the surface's, and let the shape itself change slowly along the way, so that no gate comes round the same.
2. The march needs shorter steps on a bent way (0.6 of the distance in the trial, for 0.95), and shorter steps shorten its reach
   (`STEPS` 110). Make the step a uniform, find the longest that cuts no wall, and keep the far end as far as it is.
3. In the families FX-86 marks as a face, a body or a pair of eyes the way is straight and level, so that left and right stay alike,
   and the pace alone swells. The light at the far end, where a family has one, moves with the way's far point: today it is drawn
   at the middle of the frame whatever the way does.
4. The path is worked out in script in 64-bit numbers and is a function of the seed, the stay's family and the time alone. The view never leaves the
   open middle of the way: it passes through a surface only at a change of place.
5. "Reduce flashing" is about flashing and is not changed here. Where the device asks for reduced motion the page already offers
   the reduced choice first; say in the report whether the calmer path should follow that, and build nothing for it.

## What would be wrong

A loop. A view that shakes. A wall cut open as it passes. A turn so even that it reads as the picture being rotated.

## Done when

- Strips a tenth of a second apart over six seconds, for six versions, look like a flight: say in the report what each does.
- `node --test web/tests/geometry-space.test.mjs` passes with these added:
  - on the path itself, for seeds 0 to 5 over six seconds in the families that wind, a point far down the way projects outside the
    middle third of the frame, and the bank passes 20 degrees, in at least four of the six. The bank is what the bend adds: a
    wheel's own roll does not count;
  - the pace at its fastest is at least twice its slowest;
  - the distance from the view to the folded surface alone, without the tube that `distanceAt` keeps clear round the way (which
    makes it 0.1 always), stays over a clearance the test names, over 120 seconds for 40 seeds. Export what the test needs for it;
  - with the hue, the pulse, the roll, the bank and the sway held, over at least 24 cases, frames one, two and three repeats of
    the surface apart by distance differ on average by at least 0.9 of what frames half a repeat apart do. A reader's port of
    today's shader gives 0.74, 0.79 and 0.84;
  - a frame at the chosen step differs by under 3 levels on average from a march at a quarter step with four times the steps;
  - the picture at a time is the same reached at once or after others;
  - test 4 holds the bend still as it does the roll. Test 9 holds; its count of moments may be lowered to the clocks that are left.
- The other `geometry*` tests, `draft-dmt.test.mjs` and the quick Python tests in `CLAUDE.md`, "Checks".
- Take the bend out and say which test failed. CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit the strips under `docs/reports/FX-87/`, each a JPEG under 400,000 bytes. Give the
milliseconds a frame before and after at 640 by 360, and the count of `uv run sensorium flash FOLDER --fps 24` over 192 frames of ten
versions at 1. Say what still looks wrong to you.
