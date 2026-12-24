# FX-84: relief that rises and sinks, and looks back

> **Status 2026-12-24:** built and merged into the session branch. What it measured is in `docs/reports/`.

**Branch:** `fx-84`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four
hours. Stop and report when the look is reached or the time is out.

## Decides

Three things about `surface-relief`, for the psilocybin and LSD drafts, whose 1.0 now means a heavy level (the owner,
2026-12-23).

1. **The coils are always there.** On a plain wall at 1 their contrast swings between about half its peak and its peak, in the
   same places all the time. The references describe patterns that swell from nearly nothing to strong relief and melt back into
   ordinary leaves or gravel every 3.5 to 6.5 seconds (`docs/REFERENCES.md`, "More of Symmetric Vision's replications").
2. **Nothing new comes in the last third of the slider.** The same table describes "engraved scrollwork and eye-like curves in the
   gravel's own browns" at a very intense level.
3. **A misty or snowy sky takes ridges.** The rule for a sky compares it with the lower half of the frame, and pale ground or snow
   defeats it. Every reference with a sky leaves it clean.

## Files

May touch: `web/effects/surface-relief.js`, `web/tests/surface-relief.test.mjs`, `docs/EFFECTS.md` (its entry), `docs/page/prototypes.md`
(its row).

May not touch: any profile, `web/effects/transformations.js`, the renderer in `web/lib/`.

## Do

1. **`swell`,** 0 to 1, default 0, strength false, with `breath` (steady, the seconds of one rise and fall, 2 to 10, default
   4.3): how far the relief at each
   place sinks and rises again. Each patch of about 0.25 to 0.4 of the height has its own time, so that at any moment some of the
   frame stands high and some is nearly plain, and a still is never empty. As a patch rises its ridges grow out of the grain and
   push outward from the whorls' centres; as it sinks they melt back. The patches keep to the scene.
2. **`gaze`,** 0 to 1, default 0, strength false: how many whorls close into eyes. The hint and not the picture: the rings round a
   whorl's centre draw into an almond, two lids of ridge above and below, a dark round middle, a paler ring about it, a small
   light on it, all made of the surface's own colour and light. They open slowly, look about a little, blink rarely, and close
   back into a coil. At 1 about one whorl in five is an eye at some moment, of several sizes, more on dark or textured places and
   none on a sky. Some are half formed. Seen quickly it is bark; looked at, it looks back.
3. **The sky.** Mend the rule so that a pale plain sky over snow or pale ground is spared, and a plain pale wall in a room is not.
   Where it stands in the frame, whether it reaches the top edge, and how evenly it is lit may all help. Measure on
   `web/scenes/hillside.jpg`, `web/scenes/room.jpg`, the pictures `tools/scenes.py` makes, and drawn pictures.
4. At the defaults of the new parameters the effect draws what it draws now, sky aside.
5. Look as you go, in strips of twelve frames over six seconds and in full-size crops, in the psilocybin draft at 0.75 and 1
   (`node tools/compare.mjs`, whose top says how).

## What would be wrong

A realistic eye pasted on: `transformations` draws those, for DMT, and they were tried here and looked it. Rows of eyes. Eyes that
appear between two frames. A comic face. A swell that dims the whole frame at once.

## Done when

- `node --test web/tests/surface-relief.test.mjs` holds what it held, and: with `swell` 1 on a plain wall at `texture` 0 the ridge
  contrast of a patch falls to a quarter of its peak or less and rises again, while the frame's own mean contrast never falls under 0.4 of its
  highest; with `gaze` 1 the same wall holds at least four dark middles, darker than the ridges round them, none on a sky, and with
  `tint` 0 the surface's hue is kept within 6 degrees as it is now; a pale sky over pale ground is untouched and a pale wall is
  not, in one test that fails on today's code; both keep to a scene that moved.
- The quick Python tests in `CLAUDE.md`, "Checks".
- Break the code for the sky and the hue check once each, and say which test failed.
- CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-84/` one sheet (hillside, room, moss: the psilocybin draft
now, with `swell`, with `gaze`, with both), one strip of twelve frames over six seconds, and one full-size crop of three eyes, each
a JPEG under 400,000 bytes. Give the values you would use at 0, 0.25, 0.5, 0.75 and 1 for both drafts. Say what each shows, and
what still looks wrong to you.
