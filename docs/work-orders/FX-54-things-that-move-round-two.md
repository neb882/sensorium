# FX-54: things that move, round two: shorter stays, arms that show, spiders that stay seen, no popping

> **Status 2026-12-07:** written by the main session from the second model's reply 050; being read. Branch `fx-54`,
> from the session branch at `ff2b551` (FX-53 merged, the rim halved, the deliriant draft's blinks spaced). A page
> prototype (`web/effects/apparitions.js`), page tests only.

## Why

The second model drew the deliriant draft from `main` (FX-53) and put its moving things beside the five works it had
measured (reply 050, `docs/exchange/050-the-drafts-moving-things-beside-the-five-works.reply.md` on `origin/exchange`,
parts B and C; reply 049 has the works' figures). Its figures are its own readings; nobody here has checked them. What
it found, and what this order changes:

| Found (reply 050) | Change |
|---|---|
| Standing figures stay 4.2 to 10.8 s (median 8.8); in the works 1.2 to 5.5 (median 2.5) | Shorter holds and beats (1) |
| A head turn reads as a round pebble sliding off the neck; the works have none | No head turns (2) |
| A walking figure's arms vanish into its body; it reads as an armless post on scissor legs | Arms swing wider, legs a little sharper (3) |
| One scuttling spider in 90 s; a pale spider that runs onto lit ground vanishes; it turns up to 135 degrees in one frame | More spiders, a running spider's pale from where it is, the turn eased (4) |
| Things pop in mid-life when the slider crosses a kind's threshold, since the schedule is laid again | One schedule whatever is on (5) |
| Insects show 0.18 to 0.44 s and never stop; in the works 0.5 to 2.5 s (median 1.1), about 30 percent stop and go | Longer insects, a share stopping and going (6) |
| The small walkers going away move 0.007 to 0.010 of the height a second, 6 to 8 times slower than work 1's, and read as marching in place | Walkers that go somewhere (7) |

Not in this order: things that walk through furniture (nothing here knows the room's depth); figures that loom or recede
as they cross; faces in walls. `web/profiles/deliriants-draft.json` is not edited: the main session sets the draft's
values after the merge.

## The rule for every change

- Intensity 0 is the input unchanged. The same frames, seed and values give the same pixels. Seeking to a time gives
  the frame that playing to it gives.
- Every number below is guessed from reply 049's and 050's readings. Mark each in the code's comments and in
  `docs/EFFECTS.md` and `web/README.md`'s apparitions rows as "from the second model's readings (replies 049 and 050),
  guessed for the page".
- FX-53's "each branch at 0 is today's expression" rule does not hold here: the schedule, the figures' holds, the
  insects and the walkers change on purpose. FX-53's tests that pin today's numbers change with them, each in the same
  commit as the change, and the report lists every test changed and why.

## The changes

1. **Standing figures stay shorter.** In `eventOf`, a figure's `hold` is `1 + 3.5 * u(1)` (was `1 + 9 * u(1)`). In
   `movesOf`, a beat lasts 1.5 to 3.0 s (was 2 to 4): `start + 1.5 + 1.5 * u(f)`. A glide's in-time stays 1.0 to 2.5 s,
   cut to the beat's length less 0.3 as now. Update `LONGEST` and the comment above it if the longest life changes.
2. **No head turns.** `MOVES` becomes lean 0.3, arm 0.1, glide 0.6 (`[['lean', 0.3], ['arm', 0.4], ['glide', 1]]`).
   Leave the shader's head code in place; nothing chooses it.
3. **A walker's arms show.** In `strider`, an arm swings at `-1.1` times its leg's thigh angle (was `-0.6`), and the
   elbow's bend keeps its rule. Below the hip (`q.y < 0.47`) the smoky edge `e` is 0.65 of what it is now, so that the
   legs of a figure of 0.28 of the height stay apart. Say in the report the arm angles this gives.
4. **Spiders.**
   - Their `gap` is `6 + 12 * u(3)` (was `12 + 23 * u(3)`).
   - A scuttling spider's pale grey (`uPale`) and `uLum` are worked out each frame from the coarse light where its
     middle is now (`lightAt(grid, x, y)` at `middleOf`), not where its place was found. A spider that does not
     scuttle keeps today's rule.
   - At the start of each run its heading turns from the old heading to the new over `EASE` (0.08 s) along a smooth
     step, by the shorter way round, and the run's path follows the eased heading. Its middle still never leaves the
     frame.
5. **One schedule whatever is on.** `Schedule` lays all ten streams whatever `on` is, and its key is the cap alone.
   `onScreen` keeps the events of the kinds whose value is above 0, each with its share as now: a kind that turns on
   while one of its things is mid-life shows that thing coming in through `weightOf`, as the slider rises, and no other
   kind's things change. Report, before and after, the mean and the most things on screen at 0.4, 0.6, 0.8 and 1 of the
   deliriant draft's curves over 3 minutes of schedule, since things of a kind that is off now hold places under the
   cap.
6. **Insects stay longer, and a share stop and go.**
   - An insect's `hold` is `0.4 + 1.2 * u(1)` (was `0.08 + 0.27 * u(1)`); its fades stay 0.05 s. The comment's
     flashing line changes to match.
   - The insect `scuttle` keeps for a spider decides it for an insect too, by field 16 under the kept `scuttle`. Such
     an insect goes along its bent path in two or three runs (field 17: two below 0.5) with stops of 0.1 to 0.4 s
     between them (fields 18 and 19), each run eased in and out over `EASE`; the path, its length and its bend are as
     now. An insect that does not stop goes along it as now.
7. **The small walkers going away go somewhere.**
   - A walker's `hold` is `2.2 + 1.8 * u(1)` (was `3 + 3 * u(1)`).
   - Over its life it moves toward the nearer side of the frame from its place as found (`kept.found`): across by 0.18
     to 0.32 of the height (from `l2`), up by 0.03 to 0.06 of the height (from `l4`), at an even pace.
   - It shrinks by 0.2 to 0.25 of its size (from `l5`), not by a third.
   - Its steps stay 1.8 a second, as now.
   - At `stir`, `cross` and `scuttle` 0, `kept` still holds `found` for a walker, as FX-53's `places` entry does for
     every kind; if it does not, make it.

## Checks

Each new or changed test is broken once, with `PYTHONDONTWRITEBYTECODE=1` set; say which test failed.

1. Holds: over 10 minutes of schedule, every figure's hold is within 1 to 4.5 s, every walker's within 2.2 to 4, every
   insect's within 0.4 to 1.6. Break: put the old figure hold back.
2. Movements: over 2,000 beats at `stir` 1, no `head`; lean, arm and glide within 0.05 of 0.3, 0.1 and 0.6. Break: put
   the head back in `MOVES`.
3. Arms: for a figure walking across, at the stride's widest the hand is more than 0.08 of the figure's height ahead of
   or behind the shoulder, across. Break: the old `-0.6`.
4. A running spider stays seen: a made-up scuttling spider whose run goes from a dark mottle (levels 6 to 14) onto a lit
   one (100 to 160). On the lit ground its box differs from the input by at least 8 levels in at least 50 pixels.
   Break: its pale taken from where it was found.
5. Eased turns: at 30 frames a second, a scuttling spider's heading changes by at most 60 degrees from one frame to the
   next. Break: no easing.
6. No popping: with the deliriant draft's apparitions values (`busy` 1, `figures`, `walkers`, `spiders`, `insects` as
   its curves give) along a rise from 0 to 1 over 10 s at 30 frames a second, no figure's, walker's or spider's share
   grows by more than 0.15 from one frame to the next. And the events on at any time with `on` {figures} are among
   those with `on` {figures, spiders}, with the same starts. Break: the old reset.
7. Insects that stop: at `scuttle` 0 no insect stops; at 1 every insect stops one or two times, each stop 0.1 to 0.4 s.
   Break: stops at `scuttle` 0.
8. Walkers: across by 0.18 to 0.32 of the height, toward the nearer side; shrink 0.2 to 0.25. Break: the old
   `0.06 * height * f` across.
9. Intensity 0 and seeking: the existing tests pass, and a seek to 12 s gives the frame that playing to 12 s gives.
10. Every existing test in `web/tests/` that touches apparitions passes, or is changed in the commit that changes what
    it pins, with the reason in the report.

## The look

- Redraw `docs/images/fx-53-moving.jpg` with its script (under 400 KB): row 1 the walk with arms, row 2 at rest, a lean,
  an arm and a glide, row 3 a spider running from dark onto lit ground, cropped at twice the size.
- A clip of the room scene panned as FX-53's report says, at 1 with the deliriant draft's apparitions values, `stir`,
  `cross` and `scuttle` at 0.4, 0.2 and 0.6, 20 s, with its flash count as `tools/page_clip.mjs` prints it. Not
  committed. A contact sheet of it, a frame every half second, in the report.
- Say plainly what still reads as a cut-out.

## Report

`docs/reports/FX-54.md`, and a last message in the shape of FX-53's: the changes, the checks with their last lines,
the breaks, the frames, the flash count, what is not done, and questions.
