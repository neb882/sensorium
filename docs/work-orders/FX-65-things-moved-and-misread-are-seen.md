# FX-65: things moved and things misread are seen

> **Status 2026-12-08:** written by the main session from the second model's look at the published page (reply 057, part B). Not read yet, not started.
> **2026-12-08:** for a builder on the page. Page tests. One round and a look: the sheets below are the main check. A small report file with the sheets: `docs/reports/FX-65.md`.

**Branch:** `fx-65`, from the commit this order is on.

## Why

The deliriant draft names two page prototypes since 2026-12-08: `object-alteration` (FX-62: after a blink a thing in
the room is found bent or moved) and `peripheral-information-misinterpretation` (FX-61: a dark thing at the edge of the
view is taken for a head and shoulders or a spider's legs). The second model watched the draft at 1 over a dim indoor
clip that pans, 640 by 360 (`docs/exchange/057-the-page-after-one-follow-and-three-new-things.reply.md`, part B, 2).
Its judgment is a proposal, not evidence; what it measured is this:

- **Nothing read as moved after the blink.** With the frames before and after side by side, and with an overlay of
  edges, no picture frame, door or handrail was tilted, stretched or shifted. The module's defaults (a tilt of 6
  degrees, a stretch of 0.08, a shift of 0.03 of the height, each scaled by a third to one, in soft patches of 29 to 79
  pixels at 360 lines) act before the draft's blur and its drifting, and are lost in them.
- **The spider's legs could not be seen at the draft's own brightness.** The shape only darkens, and it was drawn
  beside a doorway that was nearly black already, under the draft's dimming and its dark edge. It showed only with the
  frame's brightness raised.
- **The head and shoulders could be seen,** over a pale wall, but it sat on the frame's top border beside
  `long-shadows`' own dark shapes and read half as one of them.

Both effects are in the draft so that a viewer sees them. Every figure below is guessed.

## What to build

1. **A thing moved is seen.** In the deliriant draft at 1, at 360 lines and at 720, a viewer who compares the second
   before a blink with the second after it sees one thing in the room crooked, stretched or out of place, with no
   overlay. How is yours to choose, among: larger `tilt`, `stretch` and `shift` in the draft; a higher least scale than
   a third (a parameter, so that the module's default stays today's); a larger patch; a patch that prefers a thing
   with edges (a frame, a door, a rail) over even wall; the entry's place in the draft's list, after the blur and the
   drifting. Say which you took and why.
2. **A misreading is seen at the draft's own brightness.** The shape is drawn where it can show: over a dark thing that
   has lighter ground beside it for the shape to grow into, and not over ground that is nearly black already. The
   spider's legs are thick enough to see at 360 lines. A shape is not placed on the frame's top or bottom border.
3. **The draft** (`web/profiles/deliriants-draft.json`) takes what you chose, in both the open list and, where the
   entry is there, the `closed` list. A move of an entry within a list changes the seeds of the entries after it: say
   so in the report and in the commit message, and look at the whole draft again (the sheets below).

## Bounds

- Nothing moves while the eyes are open (FX-62's own rule and test), and a misreading still clears when the view brings
  it to the middle, with nothing drawn inside the clear middle (FX-61's tests).
- One thing is moved, not the room: a patch is no larger than 0.3 of the height, its edge is soft, and no seam or tear
  shows at its rim.
- The modules' defaults draw today's pixels: what is new comes in by parameters whose defaults are today's values, and
  by the draft. The modules' existing tests pass unchanged, apart from a test of the draft's own values.
- Intensity 0 is the input unchanged. The same frames, seed and version draw the same pixels.
- Flashing is warned of, not capped: count the clips you make and give the counts.
- `web/effects.json` is not touched (prototypes are in `web/prototypes.json`); if a parameter is added, whatever lists
  a prototype's parameters for the page is brought up to date and its test passes.

## Checks

Page tests, in the two effects' own test files or one new file with a row in `docs/TESTS.md`. Figures are yours to
set from what you measure; say them.

1. **Moved, measured.** Over a made scene with straight edges (a frame on a wall) under the draft's values for the
   blur and the drifting: the frame after a blink differs from the same frame drawn with `object-alteration`'s
   `amount` at 0 by at least a figure you set, over the patch, and by nothing outside it. With the draft's values of
   today the test fails.
2. **Misread, measured.** At the draft's values for its dimming and its dark edge: the drawn shape's median light
   differs from the ground it is drawn over by at least a figure you set (the second model saw nothing at today's
   values: with today's placing the test fails), and no pixel of a shape is within a margin you set of the top or
   bottom border.
3. **Break checks** for intensity 0 and repeatability where you add code paths that draw.
4. **The look.** Make a dim indoor input that pans, with no people: a crop that pans across one of the repository's
   own freely licensed photographs, darkened, is enough (say which, with its licence note). Draw the deliriant draft at
   1, version 0, at 640 by 360, about 30 seconds, with `tools/page_clip.mjs`, before your change and after. Commit
   under `docs/reports/FX-65/`, each sheet a JPEG under 400,000 bytes, at the clip's own brightness with nothing
   raised:
   - for each blink that reopens: the frame a second before it and the frame a second after it, side by side, before
     your change and after, with the moved thing named in the report;
   - for each misreading that falls in open eyes: its frame at full growth, before your change and after;
   - four frames of the whole draft at other moments, before and after, to show what a move in the list changed.
   Look at every sheet yourself and say in plain words what each shows. Do not say whether it is plausible.

## To report

`docs/reports/FX-65.md`: what you chose for each of the two, the figures, the sheets with a line each, the flash
counts of the two clips, what a move in the list changed elsewhere in the draft, and what you could not make read.
