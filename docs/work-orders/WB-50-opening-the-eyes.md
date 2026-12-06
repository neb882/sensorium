# WB-50: the closed-eye picture lingers when the eyes open

> **Status 2026-12-06:** a design by the main session. **Not ready for a builder.** A fact-finder answers "Facts to
> find" first, then a reader reads it. A small job for the page only: no report file.

**Branch:** `wb-50`, from the commit this order is on.

**Why.** When the eyes open, the page goes from the closed-eye picture to the scene in one short fade. A viewer of
one of the replications called most accurate asked for the closed-eye pattern to "melt away into the actual
landscape for a couple of seconds" on opening (`docs/research/outside-searches/gemini-chat.md`, a comment on LOKA's
"Entropy"). One comment is thin ground: guessed, and request 048's part B asks the second model to time it in two
works.

## What it does

A profile's closed eyes gain one figure, `linger`, in seconds, 0 by default (today's page to the last pixel).

When the eyes open (the profile's own blink ends, or the button is let go):

- the dark of the eyelid lifts as fast as it does today;
- the closed-eye picture stays over the scene and fades to nothing over `linger` seconds, on a smooth curve;
- while it fades it is added only where the scene is dark: its share at a pixel is
  `fade * (1 - luminance of the scene there)`, so that it shows in shadows and never washes out a bright sky.

At intensity 0 nothing is drawn. The same frames give the same pixels.

## The drafts

`linger` 1.5 for psilocybin and LSD, 1 for DMT. Ketamine and the deliriant draft keep 0.

## Checks

1. `linger` 0 and `linger` left out draw today's pixels, at three moments after the eyes open.
2. With `linger` 1.5: half a second after opening the frame differs from the open view in its dark half more than in
   its bright half; 1.6 seconds after, it equals the open view. Broken on purpose (the fade removed), the test fails.
3. Intensity 0 is the input.

## The look

A strip of six frames over the first two seconds after opening, LSD at 0.75 over the forest and the room scenes of
`tools/scenes.py`, today's page above and this order's below.

## Facts to find

1. Where the weight of the closed picture falls after a blink and after the button (`blinkWeight`, `buttonWeight`
   and the mix pass in `web/lib/render.js`), and how long each takes today.
2. Where a per-profile figure for closed eyes lives (`blinks`' parameters, or beside `closed`), and which the Python
   loader must be told of.
3. Which tests hold the present fade.
