# FX-51: a view that builds at rest and falls back at a blink or a move, and one swell for picture and sound

> **Status 2026-12-06:** designed by the main session from the answers of three outside searches
> (`docs/REFERENCES.md`, "What three outside searches found") and reply 046, then rewritten the same night from a
> fact-finder's reading of the code ("What the code does today", below). Waiting for the reader.
> For a builder on the page (and the Python loader's check of one new key). A report file is not needed: the last
> message is the record.

**Branch:** `fx-51`, from the commit this order is on.

**Why.** The drafts draw every effect at one strength for the slider's place, each on its own steady rhythm. The
replications that viewers call accurate do not (described by a second model that watched them; nobody here has):
their effects build while the view rests on one spot, fall part of the way back when the view blinks or moves, and
swell and fade together every few seconds, unevenly, with the sound on the same rise and fall. Viewers' commonest
complaints of replications are "too strong", "too fast" and layers that move with no tie to one another. This order
gives a profile one shared signal for all three. It is also the first half of the owner's pick "effects follow the
camera's motion". Every figure here is guessed.

## What the code does today (fact-finder, 2026-12-06)

- A frame's intensity is one number, `now`, for the whole profile. `renderClipFrame` (`web/app.js`, about line 390)
  gets it from `courseDark(intensity, courseSeconds(seconds), courseSpan(), comedown, comeup)` and passes it to
  `profileValues(profile, now, overrides, seconds, intensity, heard)`, which reads each parameter's curve at `now`
  (steady parameters at the intensity set, with a steady strength given its share `now / held`). There is no gain
  per effect: "a lower strength" means "a lower place on the slider".
- The `closed` list is given the same `now` (`closedValues(profile, now, ...)` and `closedLight(profile, now)`,
  about line 404).
- `now` is worked out the same way in three more places: the saved video (`web/lib/save-video.js`, about lines
  685 to 689), the sliders and "What am I seeing" (`app.js`, `updateSliders` by way of `frameIntensity`, about line
  302), and `window.sensorium.render` and `clip` (`web/lib/api.js`, about lines 77 and 84), which take the intensity
  as given.
- Every new frame is read back as an 18 by 32 grid of linear-light luminance when `Session.frame` is called with
  `blocks: true` (`render.js`, `inputBlocks`; returned as `out.blocks.input`). The live path and the saved video
  both ask for it. Nothing keeps the previous frame's grid. A redraw of the same frame has `info.repeat` true.
- The session is dropped, and every effect's memory with it, at a seek (`startJump`), when the time goes back, and
  at a version change (`dropSession`, `app.js` about line 535). A saved video makes one session and draws its frames
  in order (`drawAll` in `save-video.js`); `tools/page_clip.mjs` goes through `saveVideo`.
- The profile's own blink and the button are weighed inside `Session.frame` (`render.js` about line 283,
  `w = open ? 0 : max(blinkWeight(...), buttonWeight(eyes))`). The app does not see `w` today.
- The sound is drawn ahead of time over the whole track in a worker (`renderSound`, `web/lib/sound/render.js`):
  `atPoints` (about lines 56 to 66) reads each parameter every 0.01 seconds at
  `courseHeard(intensity, t, {rise, fall, length}, comedown, comeup)`; the loudness guard comes after every effect.
  The save draws its own sound the same way (`save-video.js` about line 568).
- No test compares a draft in `web/profiles/` with the Python render or with hashes. Page-against-Python tests use
  per-effect profiles and `tests/profiles/`; the rating sets hold their own copies of profiles; the sound tests that
  compare with the Python use snapshots in `docs/drafts/`.
- The Python loader refuses an unknown top-level key (`sensorium/profile.py` about lines 497 to 503,
  `known = needed | {"sound", "comedown", "closed", "comeup"}`); the page's loader has its own list
  (`web/lib/profile.js` about lines 256 to 259).

## What it does

A profile may hold one more top-level key, `settle`, read by the page only:

```json
"settle": { "build": 7, "fall": 0.4, "floor": 0.7, "swell": 0.12, "period": 5 }
```

| Key | Range | What it is |
|---|---|---|
| `build` | 1 to 60 | seconds for the view to climb from `1 - fall` back to whole while it rests |
| `fall` | 0 to 1 | how far a move or a blink takes the view back |
| `floor` | 0 to 1 | how much of the slider is drawn with the view at its least |
| `swell` | 0 to 0.5 | how deep the shared swell is |
| `period` | 1 to 30 | the swell's main period, in seconds |

Both loaders check it the same way, in the same words, as they check `comeup` (a number in range for each key, no
other key, every key present). `uv run sensorium check` says `page only: settle` beside what it says today. The
Python render ignores it.

**One factor for each new frame.** The page keeps one number, `rest`, from 0 to 1, and works out for each new frame

```
k    = (floor + (1 - floor) * rest) * (1 - swell * (1 - wave(seconds)))
open = now * k
```

and draws the `effects` list at `open` in place of `now`: `profileValues(profile, open, ...)`, with the steady
parameters still read at the intensity set. The `closed` list, `closedLight`, the darkness of a come-down by black,
`courseInfo` and the sliders and "What am I seeing" keep `now` as today. At `now` 0, `open` is 0: intensity 0 stays
the input unchanged. With no `settle`, `k` is 1 and every pixel is today's.

**`rest`.** Put it in a small module of its own, `web/lib/settle.js`, with no graphics in it, so it can be tested
in Node: `createSettle(settings)` gives an object with `reset()`, `step({ seconds, blocks, opened })` and
`factor(seconds)`. The app calls `step` once for each new frame (never for a redraw, `repeat` true) and `reset` where
the session is dropped. Its rules:

- `rest` starts at 1 and is set to 1 by `reset`.
- **Motion.** `step` keeps the last new frame's 18 by 32 grid. `m` is the mean absolute difference of the two grids,
  divided by the seconds between the frames and by 30 (a rate per frame at 30 frames a second). The grids are linear
  light; take the square root of each block first, so that a change in a dark room counts like one in a bright one.
  `q = clamp((m - 0.01) / 0.04, 0, 1)`. While `q` is above 0, `rest` moves toward `1 - fall` at `2 * q` a second and
  does not climb. With no grid before (the first frame after a reset) `q` is 0.
- **Climb.** While `q` is 0, `rest` climbs at `fall / build` a second, to 1. (So from `1 - fall` it is whole again
  after `build` seconds.)
- **Blink.** With `opened` true (the eyes have just opened), `rest` becomes `min(rest, 1 - fall)`.
- `seconds` that does not grow (a still picture) changes nothing.

The grid comes back from the frame it is taken from, after the frame is drawn, so frame n is drawn with the `rest`
that frames up to n - 1 set. That one-frame lag is meant.

**`opened`.** `Session.frame` returns the frame's eye weight `w` beside its blocks (add it to what it returns). The
app passes `opened: true` to `step` when the last new frame's `w` was above 0.5 and this one's is under 0.05.

**`wave`.** A number from 0 to 1 that depends only on `seconds`, `period` and the version's seed:
`a = 0.5 + 0.5 * sin(2π (seconds / period + p1))`, `b = 0.5 + 0.5 * sin(2π (seconds / (1.618 * period) + p2))`,
`w0 = 0.6 * a + 0.4 * b`, `wave = 1 - (1 - w0)^2`, so it spends more time near 1 than near 0. `p1` and `p2` come from
the version's seed by the page's existing hash (`web/lib/hash.js`). Put `wave` in `settle.js` too.

**The sound takes the swell, not the rest.** The sound is drawn ahead of time, before anyone has moved, so it cannot
follow `rest`. In `atPoints` the course's intensity at `t` is multiplied by `1 - swell * (1 - wave(t))` before the
parameters are read, with the same `wave` and seed as the picture. The loudness guard is after it, as now. The page's
sound with `settle` therefore differs from the Python's `render_sound`, which ignores the key. No test compares a
draft's sound with the Python's (they use the snapshots in `docs/drafts/`).

**Where it applies.** The live page (`renderClipFrame`) and the saved video (`drawAll`), which draws its frames in
order and so holds the same `rest` the view would have. `window.sensorium.render` and `clip` keep `k` at 1 unless
their options hold `settle: true`; the tests that compare with the Python never pass it.

## The drafts

`settle` goes into the psilocybin and LSD drafts only: `{ "build": 7, "fall": 0.4, "floor": 0.7, "swell": 0.12,
"period": 6 }` for psilocybin and the same with `"period": 5` for LSD (reply 046: Symmetric Vision's pictures swell
and fade every 3.5 to 6.5 seconds, described). Write in `docs/PROFILES.md` what the key does, and in each draft's
`about` nothing new. The other three drafts are not changed.

## Checks

Node tests of `settle.js` (no browser):

1. `factor` is 1 at every second with `floor` 1 and `swell` 0, and lies in `[floor * (1 - swell), 1]` always.
2. Grids for 10 seconds still, 1 second of a pan (each block's square root moving by 0.1 a frame), then still again, at 30
   frames a second: `rest` is 1 before the pan, at or under `1 - fall + 0.05` at its end, and back to 1 within
   `build + 0.5` seconds after it. Broken on purpose (the fall removed), the test fails.
3. `opened` sets `rest` to `1 - fall`. Broken on purpose, the test fails.
4. Grids of a dark room with the same relative change as a bright one give the same `q` within a tenth.
5. The same steps in the same order give the same `rest`, and `reset` gives 1.

Page tests:

6. A saved video of the LSD draft at 0.6 with `settle` and with `settle` of `floor` 1 and `swell` 0: the second
   equals a save with no `settle` to the last level.
7. At intensity 0 a saved video with `settle` equals its input.
8. The page's sound for the LSD draft at 0.6 over a 12-second clip with `swell` 0.12 is never louder than with
   `swell` 0, and differs from it.
9. Both loaders refuse a `settle` with a key out of range, a key missing and a key unknown, in the same words.

## The look

Draw the LSD draft at 0.5 with `tools/page_clip.mjs` over the forest clip and over a clip that rests on one spot for
10 seconds and then pans. Make one side-by-side clip of each, today's draft on the left, with its flash count. The
main session looks at both before a merge, and the owner is sent the resting one.

## What must not change

Every test that passes today passes, with no hash and no figure on record changed. "What am I seeing" lists the same
effects as today. Closed eyes look as they do today.
