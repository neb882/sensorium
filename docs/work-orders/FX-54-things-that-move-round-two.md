# FX-54: things that move, round two: shorter stays, arms that show, spiders that stay seen, no popping

> **Status 2026-12-07:** written by the main session from the second model's reply 050, read by `sn-reader` (twelve
> faults, all settled below). Ready. Branch `fx-54`, from the session branch at `ded41a5` (FX-53 merged, the rim
> halved, the deliriant draft's blinks spaced). A page prototype (`web/effects/apparitions.js`), page tests only.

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
| Insects show 0.18 to 0.44 s and never stop; in the works 0.5 to 2.5 s (median 1.1), about 30 percent stop and go | Longer insects, a share stopping once (6) |
| The small walkers going away move 0.007 to 0.010 of the height a second, 6 to 8 times slower than work 1's, and read as marching in place | Walkers that go diagonally away (7) |

Not in this order: things that walk through furniture (nothing here knows the room's depth); figures that loom or recede
as they cross; faces in walls. `web/profiles/deliriants-draft.json` is not edited: the main session sets the draft's
values after the merge.

## The rule for every change

- Intensity 0 is the input unchanged. The same frames, seed and values give the same pixels.
- Seeking: `onScreen` and `poseOf` (given a place and `kept`) at a time are the same whether reached directly or in
  order, as FX-53's check 6 holds today. Pixels are not held to this: a thing's place is found on the first frame it is
  drawn, as today.
- "Of the height" means the frame's height unless the order says "of its own height".
- Every number below is guessed from reply 049's and 050's readings. Mark each in the code's comments and in
  `docs/EFFECTS.md` and `web/README.md`'s apparitions rows as "from the second model's readings (replies 049 and 050),
  guessed for the page".
- FX-53's "each branch at 0 is today's expression" rule does not hold here: the schedule, the figures' holds, the
  insects and the walkers change on purpose. A test that pins today's numbers changes with them, in the commit that
  changes what it pins (the kinds and beat lengths near line 567 of `web/tests/apparitions.test.mjs`, seeds chosen from
  the schedule such as `RIM_SEEDS`, and any other), and the report lists every test changed and why.
- Documents that go stale and change with the code: the `stir` and `scuttle` `does` lines and the `summary` in
  `apparitions.js`, the apparitions row of `docs/TESTS.md`, the `fx-53-moving.jpg` row of `docs/images/README.md`, the
  figure comment above `LONGEST` (which stays 18), and the insect comment at line 126 (line 47's flashing line stays
  true and stays).

## The changes

1. **Standing figures stay shorter.** In `eventOf`, a figure's `hold` is `1 + 3.5 * u(1)` (was `1 + 9 * u(1)`). In
   `movesOf`, a beat lasts 1.5 to 3.0 s (was 2 to 4): `start + 1.5 + 1.5 * u(f)`. A glide's in-time stays 1.0 to 2.5 s,
   cut to the beat's length less 0.3 as now.
2. **No head turns.** `MOVES` becomes lean 0.3, arm 0.1, glide 0.6 (`[['lean', 0.3], ['arm', 0.4], ['glide', 1]]`).
   Leave the shader's head code in place; nothing chooses it.
3. **A walker's arms show.** `strideOf` returns, for each leg, `[thigh, knee, arm]`, with `arm = -1.1 * thigh` (was
   `-0.6 * swing` in the shader), and the shader takes the arm from it (`uStride1` and `uStride2` become `vec3`). The
   elbow's bend keeps its rule. In `strider`'s branch, the soft edge's own part, `0.1 * 0.27 * size` (not `uSoft`), is
   multiplied by `mix(0.65, 1.0, smoothstep(0.40, 0.54, q.y))`, so that the legs of a figure of 0.28 of the height stay
   apart with no step at the hip; the rim follows the same edge. The arm angles are 1.1 times the half-angle: say the
   range in the report.
4. **Spiders.**
   - Their `gap` is `6 + 12 * u(3)` (was `12 + 23 * u(3)`).
   - A scuttling spider's pale grey (`uPale`) and `uLum` are worked out each frame it is drawn from the coarse light at
     its middle as drawn (`lightAt(grid, x, y)`), not where its place was found. On such a frame read the coarse light
     (`coarseLight`) if the frame has not read it yet, once for the frame; the cost is accepted, since such spiders are
     few. A spider that does not scuttle keeps today's rule.
   - At the start of each run its heading turns from the old heading to the new, the difference wrapped to plus or minus
     pi (the shorter way round; run 0's old heading is `2 * PI * l3`), over `TURN` = 0.25 s along a smooth step, the
     turn overlapping the run's start. The run's path follows the eased heading: work out its position by summing in
     steps of 1/240 s over the turn and in a straight line after it. The run's end (`ex`, `ey`), for the frame guard and
     for the next cycle, is taken from that path. The guard stays: a run whose end would put its middle outside the frame
     heads for the frame's middle instead, its speed held as now, and its middle never leaves the frame.
5. **One schedule whatever is on.** `Schedule` lays all ten streams whatever is on: `at(seconds, cap)` and
   `reset(cap)`, its key the cap alone. `onScreen` keeps the events of the kinds whose value is above 0, each with its
   share as now: a kind that turns on while one of its things is mid-life shows that thing coming in through
   `weightOf` as the slider rises, and no other kind's things change. At `busy` under 1 things of a kind that is off hold
   places under the cap, so a kind on alone shows fewer things than now (`sn-reader` found 0.04 insects on screen
   against 0.56 at `busy` 0.5). The only profile that uses `apparitions`, the deliriant draft, has `busy` 1 in both its
   lists, so this is accepted. Report, before and after, the mean and the most things on screen at 0.4, 0.6, 0.8 and 1
   of the deliriant draft's curves over 3 minutes of schedule, and for insects alone at `busy` 0.5 and 1.
6. **Insects stay longer, and a share stop once.**
   - An insect's `hold` is `0.4 + 1.2 * u(1)` (was `0.08 + 0.27 * u(1)`); its fades stay 0.05 s. Its path, length and
     bend are as now, so it crosses its path more slowly: say the speeds in the report.
   - The comment at line 126 says what is now true: in and out over 0.05 seconds, seen 0.5 to 1.7 seconds.
   - The `scuttle` that an insect keeps (field 16 under the kept `scuttle`, as for a spider) decides whether it stops.
     A stopping insect stops once, partway along its path (at 0.35 to 0.65 of it, field 18), for
     `min(0.1 + 0.2 * u(19), 0.35 * hold)` seconds. Its two runs share the rest of its time in proportion to their
     lengths, each eased in and out over `min(EASE, a quarter of the run's time)`. `postureOf` returns `'scuttles'` for
     a stopping insect and `'still'` for the rest, as for a spider.
7. **The small walkers going away go diagonally away.**
   - A walker's `hold` is `2.2 + 1.8 * u(1)` (was `3 + 3 * u(1)`).
   - Over its life its feet move, at an even pace, 0.20 to 0.32 of the height (from `l2`) along a line 35 to 55 degrees
     above the horizontal (from `l4`), toward the nearer side of the frame from `kept.found` (the right on a tie, as
     `walkOf`). Where `kept.found` is null (a call with `kept` left out), the nearer side is judged from `place`.
   - It shrinks by 0.2 to 0.25 of its size (from `l5`), not by a third.
   - It stays the back view it is; its steps stay 1.8 a second.

## Checks

Each new or changed test is broken once, with `PYTHONDONTWRITEBYTECODE=1` set; say which test failed.

1. Holds: over 10 minutes of schedule, every figure's hold is within 1 to 4.5 s, every walker's within 2.2 to 4, every
   insect's within 0.4 to 1.6. Break: put the old figure hold back.
2. Movements: over 2,000 beats at `stir` 1, no `head`; lean, arm and glide within 0.05 of 0.3, 0.1 and 0.6. Break: put
   the head back in `MOVES`.
3. Arms: for half-angles over the whole range `walkOf` gives (13 to 25 degrees, and the clamps 12 and 28), at the
   stride's widest each arm's angle from `strideOf` is at least the leg's half-angle. Break: `-0.6`.
4. A running spider stays seen: a picture whose left half is a dark mottle (levels 6 to 14) and right half a lit one
   (100 to 160); the test searches seeds for a scuttling spider whose place is found on the left half and whose run
   crosses onto the right. On the right half its box is lighter than the input by at least 8 levels in at least 50
   pixels. Break: its pale taken from where it was found.
5. Eased turns: at 30 frames a second, a scuttling spider's heading changes by at most 40 degrees from one frame to the
   next, over 60 s of a made-up spider of FX-53's kind. Break: no easing.
6. No popping: with the deliriant draft's apparitions curves (`busy` 1) along a rise from 0 to 1 over 10 s at 30 frames
   a second, no figure's, walker's or spider's share grows by more than 0.15 from one frame to the next. Break: the old
   reset on a change of what is on.
7. Insects that stop: at `scuttle` 0 no insect stops; at 1 every insect stops once, for 0.1 to 0.3 s and no more than
   0.35 of its hold, and its middle is still for that time. Break: stops at `scuttle` 0.
8. Walkers: the feet move 0.20 to 0.32 of the height, 35 to 55 degrees above the horizontal, toward the nearer side;
   the size shrinks by 0.2 to 0.25. Break: the old `0.06 * height * f` across.
9. Seeking: `onScreen` and `poseOf` at 12 s reached directly equal those reached frame by frame from 0, with the
   draft's curves along a rise. Intensity 0's tests pass.
10. Every existing test in `web/tests/` that touches apparitions passes, or is changed in the commit that changes what
    it pins, with the reason in the report.

## The look

- Redraw `docs/images/fx-53-moving.jpg` with its script (under 400 KB): row 1 the walk with arms, row 2 at rest, a lean,
  an arm and a glide, row 3 a spider running from dark onto lit ground, cropped at twice the size.
- A clip of the room scene panned as FX-53's report says, at 1, with the deliriant draft's apparitions values and
  `stir`, `cross` and `scuttle` at 0.55, 0.2 and 0.6 (the values the main session means to set), 20 s, with its flash
  count as `tools/page_clip.mjs` prints it. Not committed. A contact sheet of it, a frame every half second, in the
  report.
- Say plainly what still reads as a cut-out.

## Report

`docs/reports/FX-54.md`, and a last message in the shape of FX-53's: the changes, the checks with their last lines,
the breaks, the frames, the flash count, what is not done, and questions.
