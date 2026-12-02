# FX-20: trails as separate copies

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `fx-20-trail-copies`, from `ccr-3336c323-o8d9o0`. **For:** builder, end to end (Python and page).

## Why

`tracers` draws one smooth fade, so a fast thing leaves a solid band (`out/sheets/trails-drafts.jpg` on the
orchestrator's machine shows it). The Effect Index's entry and a description of video 7 (`docs/REFERENCES.md`,
"The second batch of videos") give 2 to 4 separate copies that fade within about a second. Reply 032 ranks it.

## Do

1. A new parameter on `tracers`: `copies`, 0 to 6, default 0, character, read as the nearest whole number. At 0
   the effect is today's, bit for bit, and no existing hash moves.
2. At `copies` N of 1 or more the trail is separate copies, not a smear:
   - A copy of the input frame is kept at regular moments, `gap` seconds apart (a second new parameter, 0.03 to
     0.5 seconds, default 0.1, character).
   - The N newest kept copies are laid over the picture by the rule the trail uses today, the newest strongest
     and each older one fainter, reaching nothing after N gaps. `opacity` and `persistence` keep their meaning as
     far as they can; say in the docstring what each does in this mode.
   - A copy fades smoothly from frame to frame. It must not pop in or out: that would flash.
   - The memory holds N frames, not every frame, so the page can keep it in N textures.
3. Renders stay repeatable, and the frame rate must not change what moment a copy is kept at beyond one frame.
4. The page's `web/effects/tracers.js` gets the same mode. Read `web/tests/tracers*.test.mjs` for how the page's
   memory is tested.
5. `tests/profiles/trail-copies.json` (tracers alone, `copies` 3) and its hashes, after looking at the frames.

If the rule in 2 cannot be made to look like separate copies without popping, stop and report what you tried, with
frames.

## Checks (few)

- `copies` 0 gives today's pixels on the disc clip, bit for bit.
- On the disc clip at `copies` 3 the frame holds the disc and three fainter discs at the places the disc had at
  the kept moments, and the dark ground between them is the ground's own colour within a few levels.
- A copy's strength changes by no more than a small step between neighbouring frames (no pop).
- Flashing: the disc clip and the pan (`docs/work-orders/FX-18-sharper-detail.md`, Do 4) at `copies` 3 and 6,
  `opacity` 1, at 24 and 60 frames a second, through `render` and `flash.measure`: no block over 3 a second, and
  the worst block within 1 of the input's. If not, report and stop. Break this test once to see it fail.
- The page is within 2 levels of the Python on the disc clip's frames through `trail-copies.json`, frame by
  frame, and its memory starts again after a jump as today's does.
- `uv run pytest` and `npm test` pass. `web/effects.json` is written by its command.

## Report

`docs/reports/FX-20.md`, short. A clip for the owner: the disc and the pan through `copies` 0 and 3 side by
side at `opacity` 0.5, as `out/fx20/copies.mp4` in your worktree (not committed), counted with `uv run sensorium
flash`. Give its path and the count's lines, and a JPEG sheet under 400,000 bytes.
