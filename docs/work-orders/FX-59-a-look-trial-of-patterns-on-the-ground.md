# FX-59: a look trial of patterns that lie on the ground, before FX-58 is built

> **Status 2026-12-07:** written by the main session after its review of FX-58. Branch `fx-59-look`, from the session
> branch (the main session names the commit when it starts the builder). The branch is a trial and is never merged.
> For a builder on the page. No tests, no documents but the pictures below. A report file is not needed: the last
> message is the record.

## Why

FX-58 is a long order built on one guess: that below a horizon a profile fixes, the frame is a floor. A profile cannot
know the scene. Pointed at a wall or up a stair, the guess is wrong, and the pattern would then shrink up a wall as if
the wall were a floor. Before a builder spends an order's worth of work on tables, tests and loaders, the main session
wants to see what the guess looks like on a scene it suits and on a scene it does not ("the look first",
`docs/PIPELINE.md`, "Working fast").

## What to make

The cheapest change that shows the look. Exactness, the Python, bit-for-bit old paths and sticking beyond what falls
out for free do not matter here.

1. In `web/effects/drifting.js` and `web/effects/symmetrical-texture-repetition.js`, under one switch read from the
   address bar or a constant (`ground` on or off), draw the pattern on a floor below a horizon:
   - the horizon at 0.45 of the height from the top;
   - with `v` 0 on the horizon and 1 on the bottom row, the pattern's size across is `s = 0.3 + 0.7 * v` of today's,
     and it is flattened down the frame by the same `s` again (a floor in perspective);
   - above the horizon the pattern keeps the size it has on the horizon (0.3) and stands square to the screen.
   The ground row of a screen row is the sum of `1 / (s * s)` down from the horizon, which has a closed form (the
   integral of `1 / (0.3 + 0.7 v)^2`): no table is needed. Where an effect works on whole lattice steps and cannot
   read at a warped point, warp what it makes instead: read its field (the flow, the texture's cells) at the ground
   point and scale the move by `s`. Say in the last message which you did for each effect.
2. Draw the psilocybin draft (`web/profiles/psilocybin-draft.json`) at intensity 0.75, version 0, with `ground` off
   and on, over two clips made here in code or taken from the test pictures, since the builder's machine has no clip
   of the main session's: (a) a scene with open ground to a horizon (`uv run sensorium synth scene`, panned slowly
   down and up by 60 pixels over 8 seconds), (b) a flat wall seen square on (a photo-like texture with no horizon: the
   chart or a brick pattern made in code, panned the same way).
3. For each clip, one sheet: five frames two seconds apart, `ground` off above `ground` on, each under 400,000 bytes
   (JPEG). Put the four sheets, or two if they fit, in `docs/reports/FX-59/` and commit them with the code to
   `fx-59-look`.

## What to say in the last message

- What the pattern looks like on the ground clip with `ground` on, in plain words: does it read as lying on the
  ground, and where does it break (the horizon line, the join above it, shimmer of small patterns far off).
- What it looks like on the wall clip.
- How the two effects took the change, and how long each part took, so FX-58 can be sized or cut.

## Rules

- Intensity 0 is still the input unchanged.
- Nothing here goes to `main`. Do not touch tests, profiles, `web/effects.json` or documents other than the sheets.
- Stop and say so on anything this order does not settle.
