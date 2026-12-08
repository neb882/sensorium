# FX-63: a room with depth at the top

> **Status 2026-12-07:** Ready. Written by the main session from reply 047, part E.2, and read by `sn-reader`, whose
> findings are written in. Branch `fx-63`, from the session branch (the main session names the commit when it starts
> the builder). For a builder on the page. Page tests. One round and a look: the sheets below are the main check. A
> report file is not needed: the last message is the record.

## Why

The owner asked for more depth in the DMT draft (2026-12-06) and for more variety at its top. Every place the draft's
top shows today is flat: the wheel, the being and the hall are patterns laid on the frame, with no near and far. Reply
047 (`docs/exchange/047-what-follows-the-sound-low-levels-and-dissociatives.reply.md`, part E.2) reads one of the DMT
references place by place, and three of its six places are rooms seen from inside: "enclosed 3D room of undulating
eye-and-diamond patterned tubes pulsing slowly in gold, crimson, and dark ochre around a spinning grey biomechanical
knot with a pale-blue central eye (~0.18 height)"; a "brighter, deeper 3D symmetrical hall framed by twin dark-braided
pillars ... centred on a rotating vortex ring with a sharp white-rimmed black pupil (~0.20 height)"; and a return to the
first. These are the second model's words, a proposal and not evidence. Every figure below is guessed.

## What to build

In `web/effects/geometry.js`, a fifth kind of stay at the top: a chamber, a room seen from inside down its length.

1. **Which stays.** A new parameter `rooms` (0, 1, default 0, steady, not a strength): the share of stays after the
   first that are a chamber.
   - `placesOf(seed, places, count, rooms = 0)` takes it as a fourth argument; `placeAt` and `coveredAt` pass
     `values.rooms ?? 0`.
   - Inside `placesOf`'s loop, after a stay's who is drawn: where `n` is at least 1, the stay before is not a chamber and
     a new draw of the stay (`at(n, 11)`) is under `rooms`, the stay is a chamber instead. `WHOS` gains `'chamber'`
     (index 4). After a chamber the next stay is drawn from all four of today's (`before % 2` is 0 for it).
   - A chamber is drawn by `drawnPlace` with its factor drawn as any stay's, `form` null, `inwardSign` and `turnSign`
     drawn as a hall's are (`at(n, 5)`, `at(n, 6)`), `wheelForm` 0, and a key `pillars` (true where `at(n, 12)` is under
     0.5). No other place gains a `pillars` key: `FIRST_PLACE` and the wheel's, the being's and the hall's places keep
     the keys they have today. `drawnPlace` tells a hall by who 2 or 3, no longer by `who >= 2`. `samePlace` counts
     `pillars`.
   - `stayValues` applies `inwardSign` and `turnSign` where who is 2, 3 or 4, and the 12-fold floor and `out.form` only
     where who is 2 or 3.
   - At `rooms` 0 every place, every frame and every test of today is unchanged.
2. **What a chamber draws.** The frame is filled, as the wheel fills it, inside the opening's disc where `iris` is under
   1. In the shader, coordinates about the centre in units of half the height (`u`, so that the frame's top edge is at
   1), `r` the distance from the centre and `a` the angle:
   - **The walls.** A tube of radius 1 seen from its axis: a point of the wall at depth `z` shows at `r = R / z`, so
     `z = R / max(r, 0.02)`, where the wall's radius `R = 1 + 0.12 sin(3a + 0.9 z - 2 pi breathe)` breathes (one
     correction step for `R` from the first `z`; no loop of steps). `breathe` is `fract(seconds / 7)` in turns, a uniform
     `uBreathe`.
   - **The coils.** `n` tubes wound round the wall as a helix, `n = max(2, round(folds / 2))` worked out in script and
     passed as a whole-number uniform `uCoils`, so the helix meets itself where the angle wraps:
     `q = 1.6 z + turnSign n a / (2 pi) - travel`, with `travel` and the coils' turn taken from `uTravel`, `uTravelWhole`
     and `uTurn` as the hall takes them, so that a tube keeps its number when the travel wraps. Across a tube
     `v = fract(q) - 0.5`; its crest `c = sqrt(max(0, 1 - 4 v^2))`. Each tube is shaded round: dark in the groove between
     tubes, lit along its crest, with a narrow highlight (`c^12`).
   - **Their pattern.** Along each tube, 8 cells a turn of the angle: diamonds and eyes by turns (an eye an almond across
     the tube with a dark disc in it), by the parity of the cell's number plus the tube's, drawn as a `Paint` and
     coloured by `looked`, so the world's looks and their drawing (`restyle`) colour the walls as they colour the wheel.
     Line widths in pixels are worked out from the maths (how far `q` and the cell coordinate move a pixel), never by
     `fwidth`, which spikes where `atan` wraps.
   - **Depth.** The colour that `looked` gives is multiplied by `min(1, exp(-(z - 1) / 2.5))` (not passed as `Paint.dim`,
     which two of the three drawings ignore in part), so the room is lit near the frame's edge and dark far in. A faint
     glow at the far end stays under 10 levels in the eye's pupil.
   - **The far end.** Where `r` is under 0.19, an eye: a ring of ribs in the look's third colour that turns at the
     stay's turn, a white rim added after `looked` over `r` 0.17 to 0.19, and a black pupil inside 0.085.
   - **The pillars** (a stay with `pillars`). Two upright columns, their middles at `u.x = ±min(0.95, 0.85 w)`, where `w`
     is the frame's half-width in the same units, each 0.44 across, the whole height of the frame, in front of the
     walls. Each shaded as a round column lit from the centre's side; down it a braid of two strands twisting as they go
     down (a strand's middle at `0.6 sin(2 pi (3 u.y + flow))` of the column's half-width, the strand in front lit, the
     one behind dark), dark on the whole: braided pillars framing the eye.
   - **Motion.** The walls travel inward at the stay's `inward` speed and the coils turn at its `turn` speed; the eye's
     ribs turn; the pillars' braid flows down at the wheel's flow (`uFlow`, which wraps at a whole number of its
     periods); the walls breathe. These are not counted by `speeds`; the main session counts the flashing of clips.
3. **The uniforms.** `ofPlace` gives a chamber `uChamber` equal to `values.wheel` (as the wheel's own share is), its
   colour scaled by `uFaceGlow` as the wheel's is, `uPillars` 1 or 0, `uCoils`, and `uWheel`, `uFace`, `uBurst` and
   `uHall` 0 (the hall's own look stays off in a chamber whatever `hall` is). The shader's early return for a frame with
   nothing drawn also asks that `uChamber` is 0. A dissolve, a flare or a fall to black into or out of a chamber is drawn
   as any change of place is.
4. **A hook for tests and sheets.** `apply` honours `info.pillars` (a boolean), where given, over a chamber stay's own,
   as `info.placeSeed` is honoured. The page never sets it.
5. **Closed eyes.** The closed list's geometry draws its places from the open list's seed (FX-50), so a chamber shows
   there too where the closed list's `rooms` is the open list's. Nothing else to do.
6. **The parameter's `does` line** says what a chamber is, that it comes only with `places` and `visits` above 0, never
   first and never twice in a row, half with pillars, and that every figure is guessed.

**Do not edit a profile.** The main session sets `rooms` in both of the DMT draft's lists (open and closed) when it
merges, and then runs `draft-dmt`, `closed-eyes` and `geometry-worlds` again, whose figures for the real draft at its
top may move with it.

## The look, which is the main check

Pictures in `docs/reports/FX-63/` (JPEG, each under 400,000 bytes; set the jobs file's `quality` if one is over), opened
and looked at by you before reporting, drawn by `tools/fx48_look.mjs` or a copy of it (run `tools/scenes.py` first for
`forest`). The tool takes no seed or world, so find, by `placesOf` and `worldOf`, a version and a `topLasts` for each
world whose stay at the moment drawn is a chamber, and use `info.pillars` for the two of each:

- one sheet: a chamber stay with pillars and one without, in each of the five worlds (ten cells), over `forest`, from a
  test profile of geometry with `places` 1, `rooms` 1, `visits` 14, `hall` 1, `folds` 12 and the DMT draft's other values
  at 1;
- one strip: eight frames 0.5 seconds apart inside a chamber stay with pillars, and four frames across a change into
  one.

It passes the look when the chamber reads at a glance as a room with walls going away from the viewer, round coils with
their own light and shade, near things large and far things small and dim, and the pillars as standing in front of
the walls; and not as a flat pattern. If the pillars or the eye read as pasted on after two tries, leave them out and say
so.

## Tests, sized to what a person would see

In `web/tests/geometry-rooms.test.mjs` (new), at 16:9, over seeds whose look at the moment drawn has drawing style 0
(the filled one, by `lookOf`) for tests 4 to 6:

1. **Nothing moves at `rooms` 0.** A frozen copy of today's `geometry.js` as `web/tests/geometry-rooms-before.mjs` (its
   programs' keys renamed, held by its sha256 as `geometry-worlds.test.mjs` holds `geometry-places-before.mjs`). Over
   seeds 1 to 200 at `places` 1 and 0.5, `placesOf` at `rooms` 0 gives the same `who`, `factor`, `form`, `inwardSign`,
   `turnSign` and `wheelForm` as the copy's; and the DMT draft at 1, with `rooms` 0 in both lists, draws the same frames
   as the copy in versions 0 and 4 at three moments in its hold.
2. Over seeds 1 to 200 at `places` 1 and `rooms` 0.4 and a hold cut into 8 stays: stay 0 is never a chamber, no two
   chambers are neighbours, the share of the stays after a stay that is not a chamber that are chambers is within 0.06
   of 0.4, and the share of chambers with pillars within 0.1 of a half.
3. A seed whose stay 1 is the wheel at `rooms` 0 (it is a chamber at `rooms` 1): the chamber's frame differs from the
   wheel's by more than 10 levels on average; two draws of it are the same.
4. **Depth.** Over a chamber with no pillars, the mean linear luminance of the ring 0.8 to 0.9 of the half-height from
   the centre is more than twice that of the ring 0.25 to 0.3.
5. **The eye.** The ring 0.17 to 0.19 of the half-height from the centre (its rim) is brighter on average than the disc
   inside 0.06 (its pupil) by more than 60 levels.
6. **The pillars.** With `info.pillars` true and false at the same stay and seconds, the mean difference over the columns
   at `±min(0.95, 0.85 w)`, 0.3 wide, is over 20 levels, and the eye's disc is equal within 2 levels.

The main session counts the flashing on its own clips (`tools/page_clip.mjs`): no test of it here.

## Rules

- Page only: `geometry` is a prototype (HK-02). No Python, no change to `web/effects.json`.
- Files you may change: `web/effects/geometry.js`, the new test file, `web/tests/geometry-rooms-before.mjs` (new), a new
  look tool in `tools/` if `fx48_look.mjs` cannot draw the sheets, and the documents below. Every test of today passes
  unchanged.
- Add `rooms` to `web/README.md` (geometry's row of the "Prototypes" table) and `docs/EFFECTS.md` (built, guessed,
  nobody has rated it), and a row of `docs/TESTS.md` for the new test file. Leave `docs/PROGRESS.json`, `docs/LOG.md`
  and `docs/PLAN.md` to the main session.
- Stop and say so in the last message on anything this order does not settle.
