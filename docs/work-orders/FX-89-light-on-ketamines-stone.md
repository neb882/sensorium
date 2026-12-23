# FX-89: behind closed eyes on ketamine, slabs and pillars with light on them

> **Status 2026-12-23:** written, not started.

**Branch:** `fx-89`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** three
hours. Stop and report when the look is reached or the time is out.

## Decides

At 1 the draft has its eyes shut for about 40 percent of the time, and what is drawn then looks like an unfinished 3D scene: flat black
rectangles on evenly lit slate walls, with panels like empty picture frames and stepped outlines. The cause is in
`web/effects/corridor.js`: the only light comes from the far end, so a face turned to the viewer gets exactly none, while a wall gets a
quarter whatever its distance; and it is drawn at half the width and height. The reference is close to the opposite
(`docs/REFERENCES.md`, "Behind closed eyes", "Geometric Spaces"; `docs/exchange/041-what-is-behind-closed-eyes.reply.md`, part D): black
voids between slabs whose faces are softly lit and grooved, the brightest near 100 to 130 of 255.

## Files

May touch: `web/effects/corridor.js`, `web/tests/corridor.test.mjs`, the `closed` list
of `web/profiles/ketamine-draft.json`, `docs/EFFECTS.md` and `docs/page/prototypes.md` (on `corridor`), `docs/reports/FX-89.md` and
its folder.

May not touch: the draft's open list, `web/effects/geometry.js`, the renderer in `web/lib/`.

## Do

1. Light the stone. A dim light travels with the view, or waits at places the view passes, so that slabs and pillars turned to the
   viewer catch it, fade into black with distance, and throw a shadow on what is behind them. No wall is lit evenly. Cut grooves,
   worn edges and a stone's grain are seen where the light grazes them.
2. Open the space. Fewer walls, more black between: slabs and pillars of very different sizes stand apart on a floor that is lost
   in the dark, some leaning, some hanging. The view passes close by one now and then. By the first look it is a place without an
   end, not a corridor with a ceiling. Three arrangements at least, by version: a row of slabs, a field of pillars, a stair or a
   well that goes down.
3. Outlines are smooth at 1280 by 720. Export the size the hall is drawn at: either every row up to 720, or fewer with a named
   softening of the edge, whichever costs less.
   The draft's list also cuts this picture into level slices (`scenery-slicing`, `shift` 0.09 at 1), which steps every outline however
   smooth it is drawn. Take the slicing out of the `closed` list, and out of what the note says of it.
4. The glide stays steady, with no pulsing. It stays nearly without colour, in greys and slate.
5. Set the draft's `closed` figures to the new look, each guessed, each with its `source`. `amount` may stay under 1 only if the look
   asks for it: say why.

## What would be wrong

A grey tunnel. A video game's level. A lit room. Anything that pulses.

## Done when

- `node --test web/tests/corridor.test.mjs` passes. Its tests 1 and 4 are unchanged. Test 2 is replaced by these bounds, measured on
  `corridor` alone at `amount` 1 and its defaults, at 320 by 180, over black and over a grey of 0.1, in versions 0 to 3 with no `seeds`
  given (a given seed wins over a version), at 4, 12 and 20 seconds: the mean is between 8 and 34 of 255, at least half the frame
  is under 12, the 95th percentile is between 35 and 130 (the reference's is 44), and the channels part by at most 0.08.
  Test 3's `MEASURED` is measured again, and its bound may fall with a darker picture if a hall that stands still is still caught.
  - On each face near the view, found by a mask the module can draw, after a mean over 9 by 9 pixels the 90th and 10th percentiles
    are at least 15 levels apart (guessed).
  - At 1280 by 720 the hall is drawn at the size the module says, and across an outline in the mask no two neighbouring pixels
    are further apart than a number of levels the test names, which today's picture fails.
- `node --test` on `closed-eyes`, `prototype`, `seeing`, `prepare` and `receding` in `web/tests/`, and the quick Python tests in `CLAUDE.md`,
  "Checks". Take the new light out and say which test failed. CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-89/` a sheet of four versions at 4, 12 and 20 seconds, eyes shut, at
1, one full-size frame, and the same sheet before the change, each a JPEG under 400,000 bytes. Give the milliseconds a frame at 640
by 360 and at 1280 by 720 before and after, and the count of `uv run sensorium flash FOLDER --fps 24` over 192 frames. Say what still
looks wrong to you.
