# DR-16: ketamine greyer, softer and cleaner

> **Status 2026-12-24:** written, not yet read against the code.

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
  steadily greyer and dimmer (15 to 30 percent), are softer, and have no milky fog, no harsh contrast and no swings of colour.
  All of that is described by a second model. Nobody has rated any of it.

The double vision (`stepped-copies`) and the trails are not in this order: the owner has been asked about them and has not answered yet.

## Files

May touch: `web/effects/receding.js`, `web/profiles/ketamine-draft.json`, `web/tests/receding.test.mjs`, any test that reads the ketamine
draft and holds a figure this order changes (say which and why), `docs/EFFECTS.md` (the entry of `receding`), `docs/reports/DR-16.md` and
pictures beside it.

May not touch: any other effect, any other profile, the draft's `stepped-copies`, `tracers`, `blinks` and `closed` entries.

## Do

1. **No scene twice.** In `receding`, the scene shrinks no further than the walls already cover, so that no pixel on show is a mirror
   image of the scene. The walls still come in from outside the frame, with no hard line round the frame (DR-10 mended one between 0.22
   and 0.3), and test 1 of `receding.test.mjs` still holds. From `distance` 0.4 up the picture is as it is now.
2. **The hall's light is near grey.** It keeps a share of the scene's hue, so that test 4 holds, but a pure red scene gives a hall whose
   colour strength is at most a third of what it is now.
3. **The surface look,** starting from part D.3 of the reply and judged by looking:
   - `scenery-slicing`: `shift` 0 up to 0.5, about 0.012 at 0.75 and 0.025 at 1.
   - `visual-haze`: half as dense, and darker (`lightness` about 0.12).
   - `colour-suppression`: `greyness` about 0.08 at 0.2, 0.25 at 0.5 and 0.42 at 1, with `darkening` about 0.05, 0.14 and 0.26.
   - `visual-acuity-suppression`: `blur` about 0.0075 at 0.5 and 0.0135 at 1.
   - `contrast`: about 0.08 at 0.5 and 0.18 at 1, its waves in proportion. `colour-enhancement`: 0 at 0.5 and about 0.05 at 1 with a wave
     of 0.08. The low bump that both have at 0.225 to 0.35 is taken down by half and not out: volunteers' reports of brighter
     colours early on are its source (see the entry's own words).
   - No effect is weaker at 1 than at 0.5 (a test holds it), and every curve stays without a kink that shows on the slider.
4. **Not too grey.** `docs/reports/PR-01.md` found an early version too grey, soft and hazy at 1. So the figures above are a start and not an
   order: the scene must still be told at arm's length on a phone at 0.5, and the hall must still be seen at 1.
5. Each changed entry's `source` says what changed, when, from which reply, and that it is guessed.

## Measure

On the four pictures `web/scenes/room.jpg`, `web/scenes/hillside.jpg`, `web/photo.png` and a drawn one with a coloured band along each edge,
at 0.15, 0.2, 0.25, 0.3, 0.35, 0.5, 0.75 and 1, before and after: the median colour strength and the mean light as parts of the input's
over 12 seconds, with `receding`, `blinks` and `frame-rate-suppression` left out for the first and in for the second.

## Done when

- A page test draws the picture with a differently coloured band along each edge at `distance` for each of 0.15 to 0.4 in steps of 0.05 and
  finds each band at most once. It fails on today's code.
- The colour strength without the hall falls from 0.5 to 1 and is 0.55 to 0.8 of the input's at 1.
- `node tools/compare.mjs` sheets of today's draft beside the new one, on the room and the hillside at 0.25, 0.5, 0.75 and 1, and a sweep
  (`node tools/sweep.mjs ketamine-draft`), looked at in full size: no strip seen twice, no jump where the walls come in, no hard steps
  through a window at 0.5, and the scene still told.
- `node --test web/tests/receding.test.mjs`, every test that reads the ketamine draft, the quick Python tests of `CLAUDE.md`, and the
  branch's CI run pass.

## Report

`docs/reports/DR-16.md` with the table of "Measure" and the two compare sheets as JPEGs under 400,000 bytes each: the owner is shown them.
Say which of the reply's figures you moved away from and why.
