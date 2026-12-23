# FX-86: the top of DMT shows many places, and the last stretch of the slider changes them whole

> **Status 2026-12-23:** written, not started.

**Branch:** `fx-86`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four
hours. Stop and report when the look is reached or the time is out.

## Decides

The owner asked that the top be "a lot more fractal, moving and disorienting" and that versions show different things. Drawn on
2026-12-23, 22 of 24 frames of versions 0 to 5 at intensity 1 were one place in another hue: beaded columns, a coloured floor and
ceiling, black holes at the sides, a white ball in the middle. The cause is the table `SPACES` in `web/lib/fractal-space.js`: its 12
shapes that are not wheels all read as that hall. Other figures through the same shader give a pair of staring eyes, a mask, an oval
portal and a cavern, at no more cost. From 0.85 to 1 nothing changes, because the space does not follow `restyle`, which the draft
sets to 2.5 there.

## Files

May touch: `web/lib/fractal-space.js`, `web/effects/geometry.js` (the space's part of it only), `web/tests/geometry-space.test.mjs`,
`web/profiles/dmt-draft.json` (`restyle`, the note on `geometry` and `about`), `docs/EFFECTS.md` and `docs/page/prototypes.md` (on the
space), `web/profiles/previews/dmt-draft.jpg`.

May not touch: what `placesOf` draws below `space`, the wheel, the way in (0.52 to 0.65), the flight's path and pace (FX-87 has
those), the closed list (FX-88 has it).

## Do

1. **Families.** Give the space at least six kinds of place that a person can name apart, each with a name in the code, two or more
   shapes, and a share of the stays. Today's hall is one of them. Start from these, which were drawn and looked at over eight
   moments from 3 to 38 seconds and stay what they are: `mirror` 2, `shift` [0.23, 1.24], `size` 1.62 (two huge eyes); `mirror` 1,
   `shift` [-0.51, -0.33], `size` 1.52 (a cavern). Sizes of about 1.35 to 1.65 are where the dense, filled ones are; look for the
   mask, the portal and others by drawing a few dozen random entries at a small size and then the best ones large.
   - The family comes from a draw of its own from the seed and the stay's number, not from the who, so that `placesOf` is unchanged.
     A stay that follows another is of another family. The first stay varies by version.
   - Look at every entry over its slow change (0 to 40 seconds) before it goes in. Leave out one that turns into the hall, goes
     black, or falls into noise finer than a pixel.
2. **The ball.** The light in the middle is one family's, not every place's. Where it is gone, the far end is lit surface or haze in
   the place's colour, never a flat black hole.
3. **The last stretch.** From 0.85 up the place changes its colours whole, and how its surface is drawn (at least three ways, such
   as filled, outlined in light, in one colour), at each change of look, as `looksAt` already does for the wheel. It grows with
   `restyle` from 0.85 to 1, so 1 is the strongest. A change is of colour and drawing: the forms stay where they were.
4. Look as you go: `node tools/compare.mjs` draws a draft by level, second and version.

## What would be wrong

The colonnade in another hue. One place that is only a texture with no depth. A smear of noise. A human face, or anything that reads
as a real person or a known character.

## Done when

- A sheet of versions 0 to 11 at 3, 14 and 26 seconds, on the hillside and on the room, shows at least five kinds of place, the
  hall in under a quarter of the frames.
- `node --test web/tests/geometry-space.test.mjs` passes, with these added or changed:
  - the module exports the family of a stay; over 2,000 seeds and four stays each, every family has at least 8 percent of the stays
    and none over 25, and no two stays in a row share one;
  - in every shape of the table, at 0, 10, 20 and 30 seconds, less than a tenth of the pixels have a linear-light luminance under
    0.004, and test 3's figures for light, detail and colour hold;
  - at `restyle` 0 the space is as it is without it, and at 2.5 two frames on either side of a change of look differ in colour more
    than two frames as far apart with none between;
  - the frame is the same reached at once or after others. Test 9 (no jump where a clock starts again) still holds; say how a
    change of look is told from a jump there.
- `node --test` on `geometry.test.mjs`, `geometry-worlds.test.mjs`, `geometry-forms.test.mjs`, `geometry-rooms*.test.mjs`,
  `draft-dmt.test.mjs` and `prototype.test.mjs` in `web/tests/`, and the quick Python tests in `CLAUDE.md`, "Checks".
- Take one family out of the table and say which test failed.
- CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-86/` the sheet above, one frame of each family at full size, and
a strip of twelve frames a tenth of a second apart at 1, each a JPEG under 400,000 bytes. Give the milliseconds a frame at 640 by
360 for each family beside today's hall, and the count of `uv run sensorium flash FOLDER --fps 24` over 192 frames of ten versions at 1.
Say which entries you left out and why, and what still looks wrong to you.
