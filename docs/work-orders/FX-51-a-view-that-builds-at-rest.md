# FX-51: a view that builds at rest and falls back at a blink or a move, and one swell for picture and sound

> **Status 2026-12-06:** a design by the main session, from the answers of three outside searches
> (`docs/REFERENCES.md`, "What three outside searches found") and reply 046. **Not ready for a builder.** Before one
> gets it: a fact-finder answers "Facts to find" below and they are written in, then a reader reads it.
> For a builder on the page only. A report file is not needed: the last message is the record.

**Branch:** `fx-51`, from the commit this order is on.

**Why.** The drafts draw every effect at one strength for the slider's place, each on its own steady rhythm. The
replications that viewers call accurate do not (described by a second model that watched them; nobody here has):
their effects build while the view rests on one spot, fall part of the way back when the view blinks or moves, and
swell and fade together every few seconds, unevenly, with the sound on the same rise and fall. Viewers' commonest
complaints of replications are "too strong", "too fast" and layers that move with no tie to one another. This order
gives a profile one shared signal for all three. It is also the first half of the owner's pick "effects follow the
camera's motion". Every figure here is guessed.

## What it does

A profile may hold one more top-level key, `settle`, read by the page only (the Python checks its shape and ignores
it, as it does `closed`):

```json
"settle": { "build": 7, "fall": 0.4, "floor": 0.7, "swell": 0.12, "period": 5 }
```

The page keeps one number for the view, `rest`, from 0 to 1, and draws every effect of the profile's `effects` list
at the level

```
drawn = level * (floor + (1 - floor) * rest) * (1 - swell * (1 - wave))
```

where `level` is what is drawn today (the slider through the course). `drawn` is never above `level`, and at level 0
it is 0: intensity 0 stays the input unchanged. With no `settle` every pixel is today's.

- **`rest` builds.** While the view is still it climbs at `1 / build` a second, to 1.
- **`rest` falls at a move.** The page measures how much the picture moved since the last frame: the mean absolute
  difference of luminance between this input frame and the one before, both shrunk to about 32 by 18, scaled to a
  rate of 30 frames a second. Call it `m`, in parts of full scale. `q = clamp((m - 0.01) / 0.04, 0, 1)`. While
  `q` is above 0, `rest` falls toward `1 - fall` at `q * 2` a second (so a whole turn of the head takes it down in
  about half a second), and does not climb. A hand held still must give `q` 0: measure `m` on the test video and on a
  hand-held clip at rest and while walking, and report the figures; move the two bounds if they do not part rest
  from walking.
- **`rest` falls at a blink.** When the eyes open again (the profile's own blink ends, or the "Close your eyes"
  button is let go) `rest` is set to `min(rest, 1 - fall)`.
- **`rest` starts at 1** for a still picture and at the first frame of a video or the camera, and is set to 1 again
  at a seek. A still picture therefore draws as it does today but for the swell.
- **`wave`** is a number from 0 to 1 that depends only on `seconds`, `period` and the profile's seed: a slow uneven
  rise and fall, the sum of two sines whose periods are `period` and `period * 1.618`, shaped so that it spends more
  time near 1 than near 0. With `swell` 0 it changes nothing.
- **The sound takes the swell,** not the rest: the level the page's sound effects are drawn at is multiplied by
  `(1 - swell * (1 - wave))` with the same `wave` at the same second. The loudness guard is after it, as now.

The same input frames in the same order give the same pixels. A frame's pixels now depend on the frames before it,
as they already do for effects that keep earlier frames.

## The drafts

`settle` goes into the psilocybin and LSD drafts only, with the figures above, and `period` 5 for LSD and 6 for
psilocybin (reply 046: Symmetric Vision's pictures swell and fade every 3.5 to 6.5 seconds, described). The other
three drafts are not changed.

## What must stay as it is

- Every comparison of the page with the Python render, and every test that draws a draft at a fixed second, must
  still pass. Give the page's render call a way to hold `rest` at 1 and `wave` at 1 (as `open` holds the eyes open),
  and use it where a test compares with the Python or with pixels on record. Do not change a hash to make a test pass.
- "What am I seeing" lists the same effects as today.
- A saved video is drawn frame by frame in order, so it holds the same `rest` as the view showed.

## Checks

1. With no `settle`, and with `settle` whose `floor` is 1 and `swell` 0, a drawn frame equals today's to the last level.
2. At level 0 the frame is the input, with `settle` in the profile.
3. A still picture over 20 seconds: `drawn / level` never leaves `[1 - swell, 1]`.
4. A made clip that is still for 10 seconds, pans for 1 second and is still again: `rest` is 1 before the pan, at or
   under `1 - fall + 0.05` just after it, and back to 1 `build` seconds later. Broken on purpose (the fall removed),
   the test fails.
5. A blink's end sets `rest` to `1 - fall`. Broken on purpose, the test fails.
6. The same clip drawn twice gives the same frames.
7. The sound of a 12-second clip with `swell` 0.12 is never louder than with `swell` 0, and differs from it.

## The look

Draw the LSD draft at 0.5 over the forest clip and over a clip that rests on one spot for 10 seconds. Make one
side-by-side clip of each, today's draft on the left, with its flash count. The main session looks at both before a
merge, and the owner is sent the resting one.

## Facts to find (for the fact-finder, before a builder starts)

1. Where the page works out the level a frame is drawn at, and whether one multiplier there reaches every effect of
   the `effects` list and none of the `closed` list.
2. Which page effects already keep state from earlier frames, how that state is reset at a seek, and how a saved
   video and `tools/page_clip.mjs` step through frames.
3. Whether the page already reads back a small copy of each input frame (the flash count, the sound-following of
   FX-35, the closed-eye field) that `m` can be taken from with no second read-back.
4. How the page's sound is drawn (ahead of time over the whole clip, or as it plays), and where a multiplier on its
   level can be put so that it shares `wave`.
5. Which tests compare a draft drawn by the page with the Python render or with pixels on record, and how they call
   the render.
6. How the Python profile loader treats a top-level key the page alone reads (`closed`, `blinks`), so that `settle`
   is checked the same way.
