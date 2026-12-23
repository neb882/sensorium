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

May touch: `web/effects/corridor.js`, `web/effects.json` only as the generator writes it, `web/tests/corridor.test.mjs`, the `closed` list
of `web/profiles/ketamine-draft.json`, `docs/EFFECTS.md` and `docs/page/prototypes.md` (on `corridor`).

May not touch: the draft's open list, `web/effects/geometry.js`, the renderer in `web/lib/`.

## Do

1. Light the stone. A dim light travels with the view, or waits at places the view passes, so that slabs and pillars turned to the
   viewer catch it, fade into black with distance, and throw a shadow on what is behind them. No wall is lit evenly. Cut grooves,
   worn edges and a stone's grain are seen where the light grazes them.
2. Open the space. Fewer walls, more black between: slabs and pillars of very different sizes stand apart on a floor that is lost
   in the dark, some leaning, some hanging. The view passes close by one now and then. By the first look it is a place without an
   end, not a corridor with a ceiling. Three arrangements at least, by version: a row of slabs, a field of pillars, a stair or a
   well that goes down.
3. Outlines are smooth at 1280 by 720: draw at full size to a set number of rows as `spaceSize` in `web/lib/fractal-space.js` does, or
   soften the edge, whichever costs less.
4. The glide stays steady, with no pulsing. It stays nearly without colour, in greys and slate.
5. Set the draft's `closed` figures to the new look, each guessed, each with its `source`. `amount` may stay under 1 only if the look
   asks for it: say why.

## What would be wrong

A grey tunnel. A video game's level. A lit room. Anything that pulses.

## Done when

- `node --test web/tests/corridor.test.mjs` passes, its tests 1 and 4 unchanged, with these added or changed: in four versions at 4, 12
  and 20 seconds the mean stays between 8 and 34 of 255, at least half the frame is under 12, and the brightest twentieth is over
  60; on the near slabs the light is not one tone (say how the test finds one, for example from a mask the module can draw); at
  1280 by 720 no outline runs in steps of two pixels or more; over 10 seconds no pair of frames in a row changes a block far more
  than the usual pair, as test 3 has it.
- `node --test` on `closed-eyes`, `prototype`, `seeing`, `prepare` and `receding` in `web/tests/`, and the quick Python tests in `CLAUDE.md`,
  "Checks". Take the new light out and say which test failed. CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-89/` a sheet of four versions at 4, 12 and 20 seconds, eyes shut, at
1, one full-size frame, and the same sheet before the change, each a JPEG under 400,000 bytes. Give the milliseconds a frame at 640
by 360 and at 1280 by 720 before and after, and the count of `uv run sensorium flash FOLDER --fps 24` over 192 frames. Say what still
looks wrong to you.
