# FX-86: the top of DMT shows many places, and the last stretch of the slider changes them whole

> **Status 2026-12-23:** built, reviewed and merged into the session branch. More tests are with the builder. What it measured is in `docs/reports/`.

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
space), `web/profiles/previews/dmt-draft.jpg`, `docs/reports/FX-86.md` and its folder.

May not touch: `placesOf`, the flat drawn wheel, the way in (0.52 to 0.65), the flight's path and pace (FX-87 has
those), the closed list (FX-88 has it).

## Do

1. **Families.** Give the space at least six kinds of place that a person can name apart, each with a name in the code, two or more
   shapes, and a share of the stays. Today's hall is one of them. Start from these, which were drawn and looked at over eight
   moments from 3 to 38 seconds and stay what they are: `mirror` 2, `shift` [0.23, 1.24], `size` 1.62 (two huge eyes); `mirror` 1,
   `shift` [-0.51, -0.33], `size` 1.52 (a cavern). Sizes of about 1.35 to 1.65 are where the dense, filled ones are; look for the
   mask, the portal and others by drawing a few dozen random entries at a small size and then the best ones large.
   - The family comes from a draw of its own from the seed and the stay's number, not from the who, so that `placesOf` is unchanged.
     At `places` 1 no two stays in a row share a family, by the number `spaceStayOf` gives (test 7 and 13: below 1, equal places in
     a row are one stay and one space). The first stay varies by version.
   - The wheel's entries in `SPACES` are the space's and may be changed or dropped: at 0 seconds three of the four leave 14 to 21
     percent of the frame black, by a reader's own port of the shader, and `mirror` 2, `shift` [0.85, 0.3] leaves 10.
   - Look at every entry over its slow change (0 to 40 seconds) before it goes in. Leave out one that turns into the hall, goes
     black, or falls into noise finer than a pixel.
2. **The ball.** The light in the middle is one family's, not every place's. Where it is gone, the far end is lit surface or haze in
   the place's colour, never a flat black hole.
3. **The last stretch.** The place changes its colours whole, and how its surface is drawn (at least three ways, such as filled,
   outlined in light, in one colour), at each change of look. `looksAt` gives the count, the mix and the time of a change; the
   space draws its own colours and drawing from the seed and that count, so that every change differs from the last in both, in
   every world. The gold world stays within golds, reds and black: its own look gives one palette and two drawings. Nothing of
   this at `restyle` 1.7 and under, where the draft stands at 0.85, and it grows to full at 2.5, where it stands at 1. The forms
   stay where they were. A drawing that is mostly black is not one of them.
4. Look as you go: `node tools/compare.mjs` draws a draft by level, second and version.

## What would be wrong

The colonnade in another hue. One place that is only a texture with no depth. A smear of noise. A human face, or anything that reads
as a real person or a known character.

## Done when

- A sheet of versions 0 to 11 at 3, 14 and 26 seconds, on the hillside and on the room, shows at least five kinds of place, the
  hall in under a quarter of the frames.
- `node --test web/tests/geometry-space.test.mjs` passes, with these added or changed:
  - tests 3, 4, 7 and 9 loop over who today and are written again over families: 4 asserts likeness by each shape's `mirror`;
  - the table has at least six families of two or more shapes; at `places` 1, over 2,000 seeds and four stays each, every family
    has at least 8 percent of the stays and none over 25, and no two stays in a row share one;
  - in every shape and every world, `painted` 0 over a flat grey, seed 0, number 0, at 0, 10, 20 and 30 seconds, and in every
    drawing at `restyle` 2.5, less than a tenth of the pixels have a linear-light luminance under 0.004; test 3's figures for
    light, detail and colour hold;
  - up to `restyle` 1.7 the space is as it is at 0; at 2.5, in every world, two frames 0.3 seconds apart with a change of look
    between them differ in their mean colour, and in their detail, by more than twice what two frames 0.3 seconds apart with none
    between do;
  - the frame is the same reached at once or after others;
  - test 9 (no jump where a clock starts again) runs at `restyle` 0 and at 2.5. A change of look fades over `LOOK_FADE`, so the
    frames on either side of its boundary match there too. Test 10 (brighter with the sound) holds in every drawing.
- `node --test` on `geometry.test.mjs`, `geometry-worlds.test.mjs`, `geometry-forms.test.mjs`, `geometry-rooms*.test.mjs`,
  `draft-dmt.test.mjs` and `prototype.test.mjs` in `web/tests/`, and the quick Python tests in `CLAUDE.md`, "Checks".
- Take one family out of the table, and hold the look still at 2.5, and say which test failed for each.
- CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-86/` the sheet above, one frame of each family at full size, and
a strip of twelve frames a tenth of a second apart at 1, each a JPEG under 400,000 bytes. Give the milliseconds a frame at 640 by
360 for each family beside today's hall, and the count of `uv run sensorium flash FOLDER --fps 24` over 192 frames of ten versions at 1.
Say which entries you left out and why, and what still looks wrong to you.
