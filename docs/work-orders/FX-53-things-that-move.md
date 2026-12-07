# FX-53: things that move: figures that stir and walk across the room, spiders that scuttle

> **Status 2026-12-07:** written by the main session on the owner's ask ("Can we make shadow people move their
> body/walk across the room sometimes?", and "movement of hallucinations in general with the deliriant profile helps it
> feel more authentic/alive"), read by a reader, and its eleven findings written in. Ready. Request 049 asks the
> second model to measure how such things move in five works; its figures may replace these guesses later.

**Branch:** `fx-53`, from the commit this order is on.

**Why.** The owner asked for it. In the deliriant draft the standing figures barely move: a lean of 0.005 of the
frame's height once in 4 to 7 seconds. The small walkers only walk away, and half the spiders are still. A thing that
shifts its weight, turns its head, walks past or runs along the wall reads as something in the room. A thing that
stands like a cut-out reads as a picture laid on top. The main session's view, which no source backs: most of the
movement should be small and slow, with a sudden move now and then. Every figure below is guessed.

## What the code does today

`web/effects/apparitions.js` (FX-40, FX-45, DR-11), a page prototype. Read the whole file. In short:

- `eventOf(seed, s, n)` gives an event its times and its own numbers from hash fields 0 to 11 (`hashOf(seed, s, n,
  f)`). The schedule takes field 20 of each stream's event 0 for the stream's start (`Schedule.reset`). `placeOf`
  takes fields 40 to 71 for its 16 candidates.
- A thing's place is found on the first frame it shows (`apply`, the `places` map, keyed by `` `${s} ${n}` ``) and kept
  in the scene by the follow.
- `poseOf(e, place, seconds, height)` gives where and how it is drawn: a figure's sway, a walker's stride, a spider's
  creep (half are still: `l2 < 0.5`), an insect's dart. `middleOf` measures from the pose.
- The shader `FRAGMENT` draws each thing in one pass, by `uKind` (0 figure, 1 walker, 2 spider, 3 insect), from the
  signed distances `figure(q, look)`, `walker(q, step)`, `spider(q, look, t)` and `insect(q)`.
- `web/tests/apparitions.test.mjs` holds the count, the places, the following and the rim.

**FX-52 changes this file at the same time** (branch `fx-52`, not merged yet). It moves `coarseLight` out of `create`
into an exported `coarseLightOf(gpu)` and changes the first lines of `create`. Do not touch `coarseLight` or the
lines of `create` above `const schedule = new Schedule(seed);`, so that the main session can merge the two. Do not
edit `web/profiles/deliriants-draft.json` either: FX-52 adds two effects to it, and the main session sets this
order's values in it after both merge.

## The rule for every new part

- Three new parameters, each `low` 0, `high` 1, `default` 0, neither `strength` nor `steady`: `stir`, `cross` and
  `scuttle`. With all three at 0, or left out, every pose and every pixel is today's.
- A thing takes the values of `stir`, `cross` and `scuttle` once, on the frame its place is found, and keeps them
  for its life. Keep them in its entry of the `places` map, with the place as found (before any follow shift). A
  figure that stands does not start walking halfway because the slider moved, and a walking one does not stop.
- **The new signatures.** `eventOf` puts `seed` on the event, so that a pose can call `hashOf(e.seed, e.s, e.n, f)`.
  `poseOf(e, place, seconds, height, width, kept)` and `middleOf(e, place, seconds, height, width, kept)`, where
  `kept` is `{ stir, cross, scuttle, found }` (`found` the place as found, `{ x, y }`). With `kept` left out every
  value is 0 and the pose is today's. `apply` passes the entry it kept.
- **Decided from the place as found.** A walking figure's facing and a scuttling spider's turns are worked out from
  `kept.found`, as if the camera had not moved. The whole pose is then moved by the follow's shift since, as today's
  place is. A pan does not flip a walker or turn a spider.
- **Hash fields.** New per-event numbers come from fields 12 to 19 and from 72 up. Never use field 20 (the stream's
  start, `Schedule.reset`) or fields 40 to 71 (`placeOf`). Fields 0 to 11 keep their meaning, so the schedule, the
  places, the sizes and the looks are today's. Lay them out as:
  - fields 12 to 15 for a walking figure (below);
  - field 16 for whether a spider scuttles;
  - a figure's beat `k` (0 up) takes fields `72 + 8k` to `72 + 8k + 5`: its length, its gate, its choice of
    movement, its in-time, its side and its amount;
  - a scuttle's cycle `k` (0 up) takes fields `72 + 4k` to `72 + 4k + 3`: its still spell, its run, its speed and its
    turn.
- A pose stays a pure function of the event, `kept`, the time and the frame's size. A time reached directly gives
  the same pose as when reached in order.
- Export `movesOf(e, stir)`: the figure's beats in order, each `{ start, end, moving, kind, side, amount, rise }`
  (`kind` one of `lean`, `head`, `arm`, `glide`; `moving` false for a beat whose gate is not under `stir` or whose
  movement would not end before the fade-out). The tests and the strip read it.
- `seen.placed` gains `pose`: `'stands'`, `'walks'`, `'scuttles'` or `'still'` for the kinds that do neither.
- Everything else stays as it is: the fades, the follow, the rim, the cap on how many are on screen, and the rule
  that a thing further outside the frame than its size is not drawn.
- **The shader at the defaults.** Where a new uniform is 0, or a spider does not scuttle, the shader takes today's
  expressions unchanged (branch on the uniform), so that the pixels are today's to the byte.

## Figures that stir (`stir`)

What it does: a standing figure moves its body now and then.

- On the frame its place is found, a figure keeps `stir`.
- From the end of its fade-in, its life is cut into beats of 1.5 to 3.5 seconds each (the beat's length field). A
  beat holds a movement when its gate field is under the kept `stir`. Its choice field chooses which movement:

| Movement | Share | What it does | Amount (guessed) |
| --- | --- | --- | --- |
| Lean | 0.3 | The weight shifts: the top leans to one side, and the feet stay put | 0.03 to 0.06 of its height at the head |
| Head | 0.25 | The head turns or tilts toward a shoulder, and the neck follows | 0.02 to 0.035 of its height sideways, and 0.008 down |
| Arm | 0.25 | One arm swings out from the body about its shoulder, as a reach or a beckon | 30 to 75 degrees |
| Glide | 0.2 | The whole figure slides sideways with no steps and stays where it ends up | 0.08 to 0.2 of its height |

- A movement comes in over 0.3 to 0.9 seconds (its in-time field; the short ones are the sudden moves) and holds.
  It goes back over 0.6 seconds, ending at the beat's end. A glide does not go back, and the figure's place shifts by
  the sum of its glides so far. The side of a lean, a head or an arm, and the way of a glide, come from the side
  field; how far, within the table's range, from the amount field. A movement that would not end before the fade-out
  begins is not started.
- Today's sway stays and is added to a lean.
- In the shader the movements are new uniforms: the head's offset and each arm's angle. A glide moves the anchor,
  and a lean adds to `uSway`. While any of the head's offset, an arm's angle or the extra lean is not 0, the test for
  what is far from the figure (`far`, about line 483) allows 0.55 of its size across instead of 0.4, so that an arm
  swung out is not cut off. At 0 it stays 0.4.

## Figures that walk across the room (`cross`)

What it does: a share of the standing figures are drawn side-on, walking across the room instead of standing.

- On the frame its place is found, a figure keeps `cross`. It walks when field 12 is under the kept `cross`. Its
  times and size are those a standing figure would have had: 0.26 to 0.55 of the height, and 2 to 12 seconds of
  life.
- It walks along the floor the whole of its life, through its fades too: it fades in walking and fades out
  walking. Its feet stay at the place's height. The place is where its feet are at the middle of its hold.
- It faces the side of the frame with more room from its place as found (`kept.found`). If field 13 is under 0.25
  it faces the other way. `poseOf` returns `facing`, 1 for right and -1 for left (0 for anything that does not walk).
- It walks at 0.55 to 0.85 of its own height a second (field 14; a person walks at about 0.75 of their height a
  second). It takes 1.6 to 2.0 steps a second (field 15). A stride is two steps, one leg cycle: the legs' phase
  turns `2 * PI` every two steps. `poseOf` returns that phase in `phase`, as a walker's. A long walk starts or ends
  outside the frame, and is not drawn while its middle is further outside than its size (today's rule).
- Its anchor moves only sideways: `ay` stays at the feet. The bob is drawn in the shader from the phase, as the
  walker's is today (about line 420), and is not in `ay`.
- Its shape is a new signed distance, a dark figure seen from the side:
  - a head, and a body narrower than a standing figure's because it is seen side-on, leaning forward about 3
    degrees;
  - two legs from the hip at about 0.47 of its height, each a thigh and a shin, swinging about 22 degrees each way.
    The back leg's knee bends as its foot lifts;
  - two arms swinging against the legs, about 15 degrees each way;
  - a bob of about 0.01 of its height, twice a stride.
- Give its far leg and arm the same darkness: in silhouette they merge.
- It keeps the standing figure's smoky, uneven edge (the two noises) and its rim. Its feet fade into the floor
  over the lowest 0.15 of its height (`smoothstep(0.0, 0.15, q.y)`), so that the legs show and the feet do not end
  hard.
- It mirrors for the facing. It is `uKind` 4. It takes the branches of a figure and a walker (`uKind <= 1`) in the
  test for what is far from it (about line 483), with 0.55 of its size across to allow for the legs' spread, and it
  has its own branch in `main()` before the spider's and insect's `else` (about line 516), so that it is never drawn
  as an insect. `KIND_NUMBER` stays as it is: `apply` passes 4 for a figure that walks.

## Spiders that scuttle (`scuttle`)

What it does: a spider keeps still, then runs a short way fast, stops, and runs again.

- On the frame its place is found, a spider keeps `scuttle`. It scuttles instead of today's creep or stillness
  when field 16 is under the kept `scuttle`.
- A scuttle alternates still spells of 0.6 to 3 seconds and runs of 0.15 to 0.4 seconds, cycle by cycle (the
  fields above). The first spell starts at the spider's start. In a run it moves at 0.25 to 0.5 of the frame's height
  a second. Its heading turns by up to 60 degrees either way at each run, from today's heading (`l3`, field 8) at the
  first. A run whose end, worked out from `kept.found` as if the camera had not moved, would put its middle outside
  the frame heads straight for the frame's middle instead, with no turn added. (Its longest run is 0.2 of the height,
  so a run from inside the frame toward its middle stays inside.)
- It faces its heading in a run, and keeps that facing when still.
- Its legs move fast in a run. In `spider()` today each leg's angle swings `4.0 * sin(0.7 * t + ...)` degrees. In a
  run the swing is 20 degrees and its rate 12 times today's; when still, 4 degrees at today's rate. The phase is the
  sum of the rate over time (so it does not jump at a run's start or end). Pass the phase and the swing as two new
  uniforms. `uTime` stays as it is: the figures' noise uses it. A spider that does not scuttle takes today's
  expression unchanged.

## What the page says

- The three parameters' `does`, in the module's `params`:
  - `stir`: "How often a standing figure moves its body: shifts its weight, turns its head, lifts an arm or slides
    aside (0 never, 1 at every beat of 1.5 to 3.5 seconds)."
  - `cross`: "The share of standing figures that walk across the room instead, seen from the side."
  - `scuttle`: "The share of spiders that keep still and then run a short way fast, again and again."
- `summary`, `docs/EFFECTS.md`'s and `web/README.md`'s rows for `apparitions` and `docs/TESTS.md`'s row for its test
  file say what is new in a sentence each, with "guessed".

## Checks

Write these in `web/tests/apparitions.test.mjs`.

1. **Today's poses at 0.** Copy today's `poseOf` into the test as the reference. For 4 seeds, 200 events of every
   kind and 20 times in each life, `poseOf` with `stir`, `cross` and `scuttle` at 0, and with `kept` left out,
   equals the reference in `ax`, `ay`, `size`, `angle`, `phase`, `sway` and `look`.
2. **Today's pixels at 0.** Once, before you change anything, draw 12 frames: the darkest test picture (`sensorium
   synth chart`), the test video's frame 60 (as `apparitions.test.mjs` reaches it today) and the forest window, at 4
   times each, with every kind at 1. Keep them out of git. Draw them again at the end with the three at 0. Every
   byte must be equal. Report the count of frames and the largest difference. This is a check for the report, not a
   test.
3. **A walker across the room.** From `poseOf`: a walking figure's middle moves only sideways, at its speed within 2
   percent, toward its `facing`. On the page, on the lit mottle of the rim test (levels 100 to 160; a flat ground
   finds no place), with only figures on, `cross` 1 and `dark` 0: draw the walking figure at two times a quarter of a
   leg cycle apart (half a step). Shift the second frame back by the sideways step `poseOf` gives. Count the pixels
   in the lower 0.45 of its box that differ by more than 10 levels. The count must be above a threshold you set
   midway between what you measure with the legs moving and with the legs stopped (the break below). Report both
   counts.
4. **Stir.** From `movesOf`: over 200 figure events at `stir` 1, every beat whose movement fits holds one, and each
   of the four movements occurs. At 0.5, between 40 and 60 percent of the beats that fit hold one. At 0, none does.
   From `poseOf`: a glide's shift is kept through the rest of the life.
5. **Scuttle.** From `poseOf`, with a made-up scuttling spider whose `end` is `start + 60` and a `kept.found` near
   each of the four sides in turn: its middle moves under 0.5 pixels in a still spell; in a run it moves at its run
   speed within 2 percent; and over the 60 seconds its middle stays inside the frame.
6. **Seeking.** For a walking figure, a stirring figure and a scuttling spider, the pose at 40 times reached
   directly equals the pose reached in order.
7. **Kept from the place.** Drawn on the page, reading `seen.placed`'s `pose`: a figure found at `cross` 1 is still
   `'walks'` after `cross` is set to 0 on the next frame (an override, as `clip.frame(image, 1, { 0: { cross: 0 } })`
   allows), and one found at `cross` 0 still `'stands'` after `cross` is set to 1. Do the same for `scuttle`. For
   `stir`, compare `poseOf` with the entry's `kept` against `movesOf` at the value it was found with.
8. The tests in the file today pass unchanged. So do `web/tests/prototype.test.mjs`,
   `web/tests/draft-deliriants.test.mjs` and `web/tests/seeing.test.mjs`.

**Break each to see the tests notice.** Run each break with `PYTHONDONTWRITEBYTECODE=1` set, against its test, then
restore it. Report each break in a table:

- read `cross` from the live values instead of the kept one (check 7);
- give a figure a movement at `stir` 0 (checks 1 and 4);
- let a glide go back (check 4);
- stop the legs' swing (check 3);
- let a run carry a spider out of the frame (check 5).

## The look

- A strip, `docs/images/fx-53-moving.jpg`, under 400,000 bytes, with a row in `docs/images/README.md`. Draw it at
  960 by 540 a frame, shrunk to a row of frames, on the room scene of `tools/scenes.py` (`uv run python
  tools/scenes.py out/scenes` writes `room.png`):
  - row 1: a walking figure, 8 frames over one leg cycle;
  - row 2: a standing figure at rest, then at the peak of each of the four movements (find events with each from
    `movesOf`);
  - row 3: a scuttling spider over 3 seconds, 8 frames.
- A 10-second page clip: make a video of the room scene with `ffmpeg` (`room.png` is 640 by 360: scale it to
  1280 by 720 and pan a 960 by 540 crop slowly across it, 10 seconds, 30 frames a second), and draw it with `tools/page_clip.mjs --video` and a
  profile in `out/` that has only `apparitions`. In that profile each of the four kinds is a strength and needs a
  curve such as `[[0, 0], [1, 1]]`; `busy` 1, `dark` 0.2, and the three new values flat at 1. Report its flash
  count and a contact sheet of it (`ffmpeg`, one frame every half second). Commit neither: the main session renders
  the deliriant draft itself.
- Look at the frames yourself before you report. Say what does not look like a person walking, or a spider running.

## Not in this order

- The values in the deliriant draft (the main session sets them).
- Movement for `projections`, `walkers` or `insects`.
- A Python version: this is a page prototype.
