# FX-51: a view that builds at rest and falls back at a blink or a move, and one swell for picture and sound

> **Status 2026-12-06:** designed by the main session from the answers of three outside searches
> (`docs/REFERENCES.md`, "What three outside searches found") and reply 046, then rewritten the same night from a
> fact-finder's reading of the code ("What the code does today", below). Then read by a reader and its eleven
> findings written in. Ready.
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
"settle": { "build": 7, "floor": 0.8, "swell": 0.12, "period": 5 }
```

| Key | Range | What it is |
|---|---|---|
| `build` | 1 to 60 | seconds for the view to climb from its least back to whole while it rests |
| `floor` | 0.3 to 1 | the share of the slider drawn with the view at its least, just after a move or a blink |
| `swell` | 0 to 0.5 | how deep the shared swell is |
| `period` | 1 to 30 | the swell's main period, in seconds |

**The loaders.** Both refuse, in these words: `settle: must be an object`, `settle: missing key 'NAME'`,
`settle: unknown key 'NAME'`, and `settle.NAME: must be a number from LOW to HIGH` (with the table's figures). Python:
add `settle` to `known` (`sensorium/profile.py` about line 497), a checker beside `_closed`, and a `Profile` field the
render ignores; `uv run sensorium check` (`sensorium/cli.py`, `_check`, about line 380) adds `settle` to what it
lists as page only. The page: add it to the allowed keys (`web/lib/profile.js` about lines 256 to 259), a checker,
and to the object `parseProfile` returns (about line 282). Add cases to `web/tests/profile.test.mjs` and
`tests/test_profile.py`, and say what the key does in `docs/PROFILES.md`.

**One factor for each new frame.** The page keeps one number, `rest`, from 0 to 1, and for each new frame works out

```
k    = (floor + (1 - floor) * rest) * (1 - swell * (1 - wave(t)))      t = courseSeconds(seconds)
open = now * k
```

It reads every effect of the `effects` list at `open` in place of `now`, except an effect named `blinks`, which is
read at `now`, so the blinks and the closed eyes are as today. In code: `profileValues(profile, open, overrides,
seconds, intensity, heard)` for the list, with the `blinks` entries taken from the same call at `now`. The steady
parameters are still read at the intensity set. The `closed` list, `closedLight`, the darkness of a come-down by
black, `courseInfo`, the sliders and "What am I seeing" keep `now`. (So "What am I seeing" may list an effect for a
few seconds after a move while its strength at `open` is 0. That is accepted for this order.) At `now` 0, `open` is 0:
intensity 0 stays the input unchanged. With no `settle`, `k` is 1 and every pixel is today's.

**`rest`.** Put it in a module of its own, `web/lib/settle.js`, with no graphics in it, so it can be tested in Node:
`createSettle(settings, version)` gives an object with `reset()`, `step({ seconds, blocks, opened })` and
`factor(t)`. Name the object that holds it something other than `settle` (`app.js` about line 1884 and
`save-video.js` about line 323 already use that name). Its rules:

- `rest` starts at 1, and `reset` sets it to 1.
- **Motion.** `step` keeps the last new frame's 18 by 32 grid. Take `g = log(x + 0.002)` of each block (so that a
  change in a dark room counts like the same share of change in a bright one), then `m` is the mean absolute
  difference of the two frames' `g`, times `(1 / 30) / dt` with `dt` the seconds between the frames (a change per
  frame at 30 frames a second). `q = clamp((m - lo) / (hi - lo), 0, 1)`. Start from `lo` 0.02 and `hi` 0.10, then
  measure `m` (see "Measure first") and set them so that a held-still view gives `q` 0 and a walk gives `q` above
  0.5; write the figures in your last message. While `q` is above 0, `rest` falls toward 0 at `2 * q` a second and
  does not climb. With no grid before (the first frame after a reset) `q` is 0.
- **Climb.** While `q` is 0, `rest` climbs at `1 / build` a second, to 1.
- **Blink.** With `opened` true, `rest` becomes 0.
- `seconds` that does not grow (a still picture, a redraw) changes nothing; `step` is called only for new frames.

The grid comes back from the frame it was taken from, after the frame is drawn, so frame n is drawn with the `rest`
that frames up to n - 1 set. That one-frame lag is meant.

**`opened`.** `Session.frame` returns the frame's eye weight `w` beside its blocks: add it at both returns (the early
return about line 294 and `out` about line 337). Whoever owns the settle object keeps a flag: a new frame with `w` at
or over 0.5 sets it; the first new frame after that with `w` under 0.5 passes `opened: true` and clears it. Live,
`w` holds the button too; a saved video has no button, so only the blinks open its eyes.

**`wave`.** In `settle.js`, a number from 0 to 1 that depends only on `t`, `period` and the version's seed
`s = versionSeed(version, 0, 'settle')`: `p1 = grainHash(1, 0, 0, s, 0) / 2**32`, `p2 = grainHash(2, 0, 0, s, 0) /
2**32` (`web/lib/hash.js`), `a = 0.5 + 0.5 * sin(2π (t / period + p1))`, `b = 0.5 + 0.5 * sin(2π (t / (1.618 *
period) + p2))`, `w0 = 0.6 * a + 0.4 * b`, `wave = 1 - (1 - w0)^2`. It spends more time near 1 than near 0.

**The sound takes the swell, not the rest.** The sound is drawn ahead of time, before anyone has moved, so it cannot
follow `rest`. `atPoints` (`web/lib/sound/render.js` about lines 56 to 66) gains trailing arguments
`settle = null, version = 0`, passed on by `changesSound` (about line 193) and by `renderSound`'s options (about line
237); the worker passes the version it already has. There the course's intensity at `t` is multiplied by
`1 - swell * (1 - wave(t))` before the parameters are read. `t` is the sound's own time, which runs on across loops
as `courseSeconds` does for the picture, so the two share one swell. `web/lib/sound/player.js` (about line 357)
hands the worker a list of the profile's keys: add `settle` to it, and to the save's call (`save-video.js` about line
568). The loudness guard is after it, as now. The page's sound with `settle` differs from the Python's, which ignores
the key; no test compares a draft's sound with the Python's (they use the snapshots in `docs/drafts/`).

**Where it applies.** The live page (`renderClipFrame`; own the object on `state` and `reset` it in `dropSession`)
and the saved video (`drawAll`; make the object inside the function, since a retry calls `drawAll` again with a new
session). `window.sensorium.clip` applies it only when its options hold `settle: true`, and then passes `hold =
intensity` and `blocks: true` itself; `window.sensorium.render` never applies it. The tests that compare with the
Python never pass it.

**Measure first.** Before you set `lo` and `hi`: make the look's clip (below) and a second clip of the same scene
with a small hand-held shake only (the picture moved by up to 2 pixels at random each frame), run `step` over both
in Node from their grids (read with the page, or worked out the same way in Node from the frames), and report `m`
for the still stretch, the shaken clip and the pan.

## The drafts

`settle` goes into the psilocybin and LSD drafts only: `{ "build": 7, "floor": 0.8, "swell": 0.12, "period": 6 }`
for psilocybin and the same with `"period": 5` for LSD (reply 046: Symmetric Vision's pictures swell and fade every
3.5 to 6.5 seconds, described). The other three drafts are not changed.

## Checks

Node tests of `settle.js` and the sound (no browser):

1. `factor` is 1 at every `t` with `floor` 1 and `swell` 0, and lies in `[floor * (1 - swell), 1]` always.
2. Grids for 10 seconds still, 1 second of a pan, then still again, at 30 frames a second: `rest` is 1 before the pan,
   at or under 0.05 at its end, and back to 1 within `build + 0.5` seconds after it. Broken on purpose (the fall
   removed), the test fails.
3. Grids whose `w` goes 0, 1 for twenty frames, then down over twelve frames to 0: `opened` fires once, on the frame
   where `w` first falls under 0.5, and `rest` is 0 there. Broken on purpose (the flag removed), the test fails.
4. A dark room's grids (every block 0.0025 going to 0.005) give a `q` at least half that of a bright room's (0.25
   going to 0.5).
5. The same steps in the same order give the same `rest`, and `reset` gives 1.
6. `renderSound` for the LSD draft at 0.6 over 12 seconds: with `swell` 0.12 the output differs from `swell` 0, and
   both are within the loudness caps of the input.

Page tests, with a short clip (24 frames at most, 160 by 90) through `saveVideo` and its `onFrame` raw frames:

7. The LSD draft at 0.6 with `settle` of `floor` 1 and `swell` 0 equals no `settle`, frame for frame, to the last
   level; with the drafts' `settle`, over a clip that pans for 6 frames and then rests, the frames after the pan
   differ from no `settle`.
8. At intensity 0, with the drafts' `settle`, every frame equals the input.
9. Both loaders refuse a `settle` with a key out of range, missing or unknown, in the words above.

## The look

Make a clip from the forest scene of `tools/scenes.py` at 640 by 360: 10 seconds still, 2 seconds of a pan (a crop
moving across the picture, with ffmpeg), then 6 seconds still. Draw it with the LSD draft at 0.5 by
`tools/page_clip.mjs` at `--height 360`, and again with a copy of the draft without `settle` (named like its file, in
`out/`). Join the two side by side with ffmpeg `hstack`, today's on the left, and count its flashing with
`uv run sensorium flash`. Commit nothing of it; say its path under `out/` and its flash count. The main session looks
before a merge and sends the owner the clip.

## What must not change

Every test that passes today passes, with no hash and no figure on record changed. "What am I seeing" lists the same
effects as today. Closed eyes look as they do today.
