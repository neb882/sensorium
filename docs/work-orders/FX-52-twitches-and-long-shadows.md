# FX-52: small twitches of things, and shadows that grow long, for the deliriant draft

> **Status 2026-12-06:** designed by the main session, then rewritten the same night from a fact-finder's reading of
> the code ("What the code does today", below). Waiting for the reader. Two page prototypes.

**Branch:** `fx-52`, from the commit this order is on.

**Why.** Two things that viewers of deliriant replications single out as true to what they saw, and that the draft
does not have (`docs/research/outside-searches/gemini-chat.md`; described by a model that watched the works and by
their viewers; nobody here has watched them): ordinary things in the room give small sudden twitches, and a shadow
slowly grows long ("the fans shadow becoming long is too accurate"). Neither is of the psychedelic kind: nothing
flows and nothing is patterned. They are among the "new things to see" for the deliriant draft (DR-11). Every figure
is guessed. Request 048's part C asks the second model to time both in two works.

## What the code does today (fact-finder, 2026-12-06)

- `jolts` (`web/effects/jolts.js`) moves the whole picture at moments from `Schedule` in `web/effects/blinks.js`
  (`gap` and `Schedule.event(seconds, every, uneven, least, first)`, from `grainHash` in `web/lib/hash.js`), reading
  it at `here - uMove` with `sampleMirrored`. It is a Python effect too, held to the Python by
  `web/tests/blinks-jolts.test.mjs`: change neither `jolts` nor `blinks`.
- The blur of the deliriant draft (`web/effects/visual-acuity-suppression.js`) reads along a line in two passes. It
  averages; nothing on the page takes the darkest value along a line.
- `apparitions` finds dark places from a coarse grid of the picture's light, about 36 rows high, blurred and read back
  to the processor (`coarseLight`, about lines 647 to 672; `limitOf` and `placeOf`, about lines 266 and 282). No
  effect finds the strongest edge; `transformations` has a structure tensor in a shader.
- A prototype is a module `web/effects/NAME.js` with `export const prototype = true` and a default export that
  carries its own entry (`name`, `prototype`, `title`, `summary`, `flicker`, `built_to`, `params`, `create`), listed
  in `web/effects/index.js`, `web/prototypes.json` (`tests/test_prototypes.py` holds it to the flagged modules),
  `docs/EFFECTS.md`'s prototype table and `web/README.md`'s "Prototypes" table. `web/tests/prototype.test.mjs` runs
  the generic checks on every prototype. `web/tests/projections.test.mjs` is a model for an effect's own tests.
- The deliriant draft's order: drifting, the blur (`visual-acuity-suppression`), `projections`, loss of colour,
  dimming, contrast, haze, `apparitions`, the dark edge, `jolts`, `blinks`. `web/tests/draft-deliriants.test.mjs`
  holds its strengths in a `STRENGTHS` map.

## Twitches (`twitches`, a prototype)

Now and then a small part of the picture jumps and comes back.

- When: events from a `Schedule` of `blinks.js` with `every` (guessed 6 seconds at the top of the slider) and
  `uneven` 0.6, its own seed stream, and the first event `every / 2` seconds in, never at 0.
- Where: at each event the effect reads back a coarse grid of luminance (as `apparitions` does, once for the event and
  not each frame), takes 16 candidate places chosen by the seed, and keeps the one where the grid's change of light is
  largest. Around it, a patch `size` of the frame's height across (guessed 0.12), with a soft edge.
- What: for `hold` seconds (guessed 0.1) the patch's pixels are read from a point `far` away (guessed 0.012 of the
  height, in a direction the seed chooses for the event) with `sampleMirrored`, then from their own place again. No
  easing in or out.
- A still picture is left as it is. At strength 0 nothing is drawn.

## Long shadows (`long-shadows`, a prototype)

The dark of one shadow slowly reaches out in one direction.

- Where: a soft disc of radius `room` of the height (guessed 0.3), centred on a dark place chosen as `apparitions`
  chooses one. A new place and a new direction (within 30 degrees of straight down or sideways, by the seed) at each
  cycle.
- What counts as shadow: pixels whose linear luminance is under `dark` (guessed 0.05) and under the mean of their
  surroundings.
- What it does: each pixel takes the lower of its own value and the darkest shadow pixel found along the line back
  toward the direction's start, up to a length that grows from 0 to `reach` of the height (guessed 0.18) over `grow`
  seconds (guessed 14), holds 4 seconds, draws back over 3 seconds, and rests 5 seconds. The farther the shadow pixel,
  the less it darkens (a straight fall to nothing at the line's end). Take 24 reads along the line.
- It never brightens a pixel. A still picture shows the cycle at its hold.

## The draft

Both go into the deliriant draft after drifting and before the blur, `long-shadows` first, so that the blur, the loss
of colour and the dimming are drawn over them. Their strength is 0 up to 0.5 of the slider and whole at 1.

## Checks

1. The generic prototype checks pass for both. Each at strength 0, and the draft at 0, is the input.
2. The same seed and seconds give the same pixels twice.
3. Twitches: over 60 seconds at the top, between 5 and 20 events, none in the first second; in a twitch frame fewer
   than a twentieth of the pixels differ from the frame without the effect; `hold` seconds later none do.
4. Long shadows: no pixel is brighter than without it; at `grow` seconds more pixels are darker than at 1 second.
   Broken on purpose (the growth removed), the test fails.
5. The `STRENGTHS` map of `draft-deliriants.test.mjs` names both, 0 at 0.5 and above 0 at 1.

## The look

A 20-second clip of the deliriant draft at 1 over the room scene and over a dim hand-held clip, today's draft on the
left, with its flash count. The main session looks before a merge. The owner is sent the clip.
