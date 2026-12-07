# FX-52: small twitches of things, and shadows that grow long, for the deliriant draft

> **Status 2026-12-06:** a design by the main session. **Not ready for a builder.** A fact-finder answers "Facts to
> find" first, then a reader reads it. For the page only (two prototypes, or parameters of effects the page has).

**Branch:** `fx-52`, from the commit this order is on.

**Why.** Two things that viewers of deliriant replications single out as true to what they saw, and that the draft
does not have (`docs/research/outside-searches/gemini-chat.md`; described by a model that watched the works, and by
their viewers; nobody here has watched them): ordinary things in the room give small sudden twitches, and a shadow
slowly grows long ("the fans shadow becoming long is too accurate"). Neither is of the psychedelic kind: nothing
flows and nothing is patterned. They are "new things to see" in the plan for the deliriant draft (DR-11). Every
figure is guessed. Request 048's part C asks the second model to time both in two works.

## Twitches

Now and then a small part of the picture jumps and comes back.

- When: one twitch every `every` seconds on average (guessed 6 at the top of the slider), the moments chosen by the
  seed, never evenly spaced.
- Where: a patch about `size` of the frame's height across (guessed 0.12), with a soft edge, placed by the seed on
  one of the strongest edges of the picture, so that it takes hold of a thing and not of a bare wall.
- What: the patch's pixels are read from a point `far` away (guessed 0.012 of the height, in a direction the seed
  chooses) for 2 to 4 frames, then from their own place again. No easing in or out: the jump is sudden.
- At strength 0 nothing is drawn.

## Long shadows

Dark parts of the picture slowly reach out in one direction.

- What counts as shadow: pixels whose luminance is under `dark` (guessed 0.22) and under their surroundings' mean.
- What it does: each such pixel's dark is carried along one direction (the seed's choice, within 30 degrees of
  straight down or sideways) for a length that grows from 0 to `reach` of the frame's height (guessed 0.18) over
  `grow` seconds (guessed 14), holds, and draws back over 3 seconds, then begins again elsewhere. The carried dark
  only darkens: a pixel takes the lower of its own value and the shadow's, faded along the length.
- It never brightens a pixel and never moves a bright one.

## The draft

Both go into the deliriant draft from 0.5 of its slider, at full strength at 1.

## Checks

1. Each at strength 0, and the draft at 0, is the input.
2. The same seed and seconds give the same pixels twice.
3. Twitches: over 60 seconds at the top, between 5 and 20 twitches; in a twitch frame under a twentieth of the
   pixels differ from the frame without it; the frame after a twitch ends equals the frame without it.
4. Long shadows: no pixel is brighter than without it; at `grow` seconds the dark pixels are more than at 1 second.
   Broken on purpose (the growth removed), the test fails.

## The look

A 20-second clip of the deliriant draft at 1 over the room scene and over a dim hand-held clip, today's draft on the
left, with its flash count. The main session looks before a merge. The owner is sent the clip.

## Facts to find

1. Whether the page's directional smear (FX-17) or its `apparitions` or `projections` can take a mask of dark pixels
   and a growing length, so that long shadows are a parameter and not a new effect.
2. How a page prototype is added and listed (`web/prototypes.json`, `docs/EFFECTS.md`), and what its page tests
   must hold.
3. Where the deliriant draft's effects sit in order, and where these two belong (before the blur, the loss of
   colour and the dimming, as `projections` is).
