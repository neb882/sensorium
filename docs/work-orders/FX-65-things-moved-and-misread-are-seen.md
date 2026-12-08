# FX-65: things moved and things misread are seen

> **Status 2026-12-08:** written by the main session from the second model's look at the published page (reply 057, part B). Read by a reader on 2026-12-08; its nine findings are written in. Built by a builder on `fx-65` and merged into the session branch on 2026-12-08 (`docs/reports/FX-65.md`); the misreading moved to just after `dark-edge`. No spider was seen in the clip after.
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
  pixels at 360 lines) are too small to tell from the draft's own drifting. The entry already draws after the
  draft's blur and drifting (it is fifth in the list, before `projections` on purpose, so that it does not bend the
  pages): its place in the list is not the cause and does not change.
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
   with edges (a frame, a door, a rail) over even wall. The module stops `tilt`, `stretch` and `shift` at 12, 0.2 and
   0.05 (`web/effects/object-alteration.js`, near line 212): raise a stop if you need to, and say so. The entry stays
   where it is in the list. Say which you took and why.
2. **A misreading is seen at the draft's own brightness.** The shape is drawn where it can show: over a dark thing that
   has lighter ground beside it for the shape to grow into, and not over ground that is nearly black already. Today
   `windowOf` asks only that the window is darker than its ring by a share (`(mean + 0.005) / (ring + 0.005) <= 0.8`),
   which a near-black doorway in a dark wall passes: add a least light for the ground, a figure you measure at the
   draft's dimmed light. The ring is one coarse cell wide, and the legs reach 0.6 to 1.2 of the side (`shapeOf`): the
   ground is judged over what the shape reaches. The spider's legs are thick enough to see at 360 lines. No part of a
   shape, its reach counted (a figure's head stands 0.3 of the side above its window), is on the frame's top or
   bottom border. The entry may move to just after `dark-edge` in the draft's list if the shape cannot be seen
   otherwise: the dark edge is strongest where the shapes stand. That is ruled allowed; say whether you took it.
3. **The draft** (`web/profiles/deliriants-draft.json`) takes what you chose. Its `closed` list holds neither effect
   and does not change. A move of the misreading's entry changes the seeds of the entries it passes (`blinks` and
   `dark-edge` today) and its own: say so in the report and in the commit message, and look at the whole draft again
   (the sheets below). No test reads an entry by its place. The rating set's copy
   (`web/rate/sets/deliriants-1/deliriants-draft.json`) is frozen and is not touched.

## Bounds

- Nothing moves while the eyes are open (FX-62's own rule and test), and a misreading still clears when the view brings
  it to the middle, with nothing drawn inside the clear middle (FX-61's tests).
- One thing is moved, not the room: a patch's side (0.08 to 0.22 of the height today) is no larger than 0.3 of the
  height, its edge is soft, and no seam or tear shows at its rim.
- The modules' defaults draw today's pixels: what is new (a least scale, a least light for the ground, a margin from
  the borders, a thicker leg) comes in by parameters whose defaults are today's values, and by the draft. The modules'
  existing tests and `one-follow`'s pass unchanged, apart from a test of the draft's own values.
- Intensity 0 is the input unchanged. The same frames, seed and version draw the same pixels.
- Flashing is warned of, not capped: count the clips you make and give the counts.
- `web/effects.json` is not touched. A prototype's parameters are in its own module's `params`
  (`web/prototypes.json` holds names only). Bring the two effects' rows in `web/README.md` and their rows in
  `docs/TESTS.md` up to date.

## Checks

Page tests, in the two effects' own test files or one new file with a row in `docs/TESTS.md`. Figures are yours to
set from what you measure; say them.

1. **Moved, measured.** Over a made scene with straight edges (a frame on a wall), in a cut-down profile of the
   draft's blur, its drifting, `object-alteration` and `blinks` at the draft's values (as the effect's second test
   does with `against`): the frame after a blink differs from the same frame drawn with `object-alteration`'s
   `amount` at 0 by at least a figure you set, over the patch's zone (1.6 half-sides, `seen.patches`), and by nothing
   outside it. With the draft's values of today the test fails.
2. **Misread, measured.** In a cut-down profile of the draft's dimming, its dark edge and the effect, in the draft's
   order after your change, over a made scene that has a near-black doorway in a dark wall and a dark thing on a
   lighter wall: the shape's pixels are those that differ from the same frame drawn with the effect's `amount` at 0.
   Their median light in the drawn frame is below the drawn ground's beside them by a figure you set, no less than 10
   levels of 255 (guessed). The doorway takes no shape. No pixel of a shape is within a margin you set of the top or
   bottom border. With today's placing and values the test fails.
3. **Break checks** for intensity 0 and repeatability where you add code paths that draw.
4. **The look.** Make a dim indoor input that pans, with no people: the made `room` scene of `tools/scenes.py` (a
   door, a window, straight edges), darkened, drawn larger than the frame and panned by a moving crop with ffmpeg.
   The repository's photographs are outdoor and do not serve. Draw the deliriant draft at 1 with
   `tools/page_clip.mjs` (`--profile`, `--video`, `--version 0`, `--intensity 1`, `--seconds 30`, `--frames DIR`; it
   prints the flash counts), at 640 by 360. **Make the "before" clip first, at the branch's first commit, before you
   change anything,** and keep its frames in `out/`. The tool makes no sheets: join frames with ffmpeg or Pillow.
   `tools/fx61_look.mjs` and `tools/fx62_look.mjs` do not draw the whole draft and do not serve as they are. Commit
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
