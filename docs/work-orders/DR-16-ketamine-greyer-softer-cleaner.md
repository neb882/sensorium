# DR-16: ketamine greyer, softer and cleaner

> **Status 2026-12-24:** written, read against the code and mended from what the reader measured, not started.

**Branch:** `dr-16`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four
hours. Stop and report when the checks pass or the time is out.

## Decides

Three faults of the ketamine draft, found on 2026-12-23 by looking at it on four scenes, and one proposal that has waited since
2026-12-07.

- At about 0.16 to 0.36 of the slider the scene's own edges show a second time backwards: curtain stripes meet in a V, two trunks
  meet in a V, the right and lower edges are a kaleidoscope. It is the clearest thing in the draft that reads as a fault. `receding`
  draws the scene smaller before its walls have come in and fills the gap with a mirror image.
- From 0.5 up, whole windows and trunks are cut in hard steps (`scenery-slicing`). A second model found no such cuts in three videos
  of the kind the owner rates highest, though it had found them in one other maker's.
- The far scene regains its colour toward the top, and a red thing that fills the view turns the whole hall blood red.
- The proposal: `docs/exchange/047-*.reply.md`, part D.3, read the draft beside three dissociative replications by one maker. They go
  steadily greyer and dimmer, are softer, and have no milky fog, no harsh contrast and no swings of colour.
  All of that is described by a second model. Nobody has rated any of it.

The double vision (`stepped-copies`) and the trails are not in this order: the owner has been asked about them and has not answered yet.

## Files

May touch: `web/effects/receding.js`, `web/profiles/ketamine-draft.json`, `web/tests/receding.test.mjs`, any test that reads the ketamine
draft and holds a figure this order changes (say which and why), `docs/EFFECTS.md` (the entry of `receding`),
`web/profiles/previews/ketamine-draft.jpg` and `web/share.jpg` (drawn again by `node tools/page_previews.mjs ketamine-draft` and
`node tools/share_card.mjs`, and looked at), `docs/reports/DR-16.md` and pictures beside it.

May not touch: any other effect, any other profile, the draft's `stepped-copies`, `tracers`, `blinks` and `closed` entries.

## Do

1. **No scene twice.** The mirror shows only where `distance` is above 0 and below 0.18: there the walls stand outside the frame
   (`closing` is under 1) and `sceneAt` fills the gap. Draw the scene at `min(1, (1 - 0.78 d) / closing(d))` in `sceneAt`, with the
   hall's depth as it is (`1 - 0.78 d`) and `closing`, `softest` and `roundest` untouched. A reader's trial of this passed every test of
   `receding.test.mjs`. The scene then keeps its full size up to a `distance` of 0.106. `sway` must not move the view until
   there, and comes in smoothly from there, or it pushes the full-size scene past its edge. From 0.18 up the shapes are as they are
   now. The wet floor's reflection is meant and stays. The words that say where the scene starts to leave (the entry's `source`, the
   parameter's `does`) are put right.
2. **The hall's light is near grey.** With a pure red scene at `distance` 0.7, `walls` 1.5 and `sway` 0, the mean of the largest minus
   the smallest channel is today 68 on the left wall (x 0.05 to 0.25, y 0.25 to 0.75) and 96 on the floor (x 0.3 to 0.7, y 0.9 to
   0.98). Bring the wall to 23 or less and the floor to 48 or less. Some hue stays, so that test 4 holds. The air inside the soft edge
   follows the walls.
3. **The surface look.** Keep every entry's `spread`, `phase` and periods. `docs/PROFILES.md` has a table of the spreads that a test reads.
   Change only these figures, which start from part D.3 of the reply and are judged by looking:
   - `scenery-slicing`: `shift` 0 up to 0.5, 0.012 at 0.75 and 0.025 at 1.
   - `visual-haze`: `density` 0 up to 0.4, 0.06 at 0.55 and 0.12 at 1; `lightness` 0.12.
   - `colour-suppression`: `greyness` 0.08 at 0.2, 0.22 at 0.5 and 0.35 at 1; `darkening` 0.05 at 0.25, 0.14 at 0.5 and 0.26 at 1.
   - `visual-acuity-suppression`: `blur` 0.002 at 0.25, 0.0075 at 0.5 and 0.0135 at 1.
   - `contrast`: 0.25 from 0.225 to 0.35, 0.08 at 0.5 and 0.18 at 1. Its waves are 0.16 and 0.09 from 0.225 to 0.35, 0 at 0.5, and 0.09 and
     0.045 at 1.
   - `colour-enhancement`: 0.045 at 0.275, 0.01 at 0.4, 0 at 0.5 and 0.05 at 1. Its wave is 0.1 at 0.275, 0 at 0.4 and 0.5 and 0.08 at 1.
   - The two early bumps came from squeezing an older curve into the lower half (DR-03), and are halved here and not taken out.
   - No effect is weaker at 1 than at 0.5 (a test holds it).
4. **Not too grey.** `docs/reports/PR-01.md` found an early version too grey, soft and hazy at 1. The reply's `greyness` of 0.42 at 1 is taken
   down to 0.35 for that reason. The scene must still be told at arm's length on a phone at 0.5, and the hall must still be
   seen at 1. Where looking says otherwise, change a figure and say so.
5. Each changed entry's `source` says what changed, when, from which reply, and that it is guessed.

## Measure

Colour strength is the mean over the pixels of the largest minus the smallest channel. Take it and the mean light, as parts of the
input's, at 0.25, 0.5, 0.75 and 1 on `web/scenes/room.jpg`, `web/scenes/hillside.jpg` and `web/photo.png`, on 12 frames at seconds 0 to 11,
and give the median. Do it twice, once without `receding`, `blinks` and `frame-rate-suppression` and once with them, before and
after.

## Done when

- A new page test draws a grey picture with a band of its own colour along the left, right and top edges, 8 percent of the side wide, at
  `distance` 0.06 and 0.1 with `sway` and `pace` 0, on 320 by 180 and 180 by 320. Counted along the middle row and the middle column,
  the pixels within 30 levels of each band's colour are no more than 8 percent of the side times `min(1, (1 - 0.78 d) / closing(d))`,
  plus 2. Today's code gives 32 where 25.6 is allowed. A second one, with `sway` 1, finds no band wider than that at 0.06.
- A new page test holds the two figures of step 2. It fails on today's code.
- The colour strength without the hall falls from 0.5 to 1 on all three pictures and is 0.4 to 0.7 of the input's at 1. (Today the room
  rises from 0.81 to 0.83.)
- `node tools/compare.mjs` sheets of today's draft beside the new one, on the room and the hillside at 0.25, 0.5, 0.75 and 1, and a sweep
  (`node tools/sweep.mjs ketamine-draft`), looked at in full size: no strip seen twice, no jump where the walls come in, no hard steps
  through a window at 0.5, and the scene still told.
- `node --test web/tests/receding.test.mjs`, every test that reads the ketamine draft, `tests/test_document_words.py`, the quick Python
  tests of `CLAUDE.md`, and the branch's CI run pass.

## Report

`docs/reports/DR-16.md` with the table of "Measure" and the two compare sheets as JPEGs under 400,000 bytes each: the owner is shown them.
Say which of the reply's figures you moved away from and why.
