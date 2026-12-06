# WB-50: the closed-eye picture lingers when the eyes open

> **Status 2026-12-06:** designed by the main session, rewritten the same night from a fact-finder's reading of the
> code ("What the code does today", below), then read by a reader and its eleven findings written in. Ready. A small job for the page (and both loaders'
> check of one new key): no report file.

**Branch:** `wb-50`, from the commit this order is on.

**Why.** When the eyes open, the page goes from the closed-eye picture to the scene as the lids open. A viewer of one
of the replications called most accurate asked for the closed-eye pattern to "melt away into the actual landscape
for a couple of seconds" on opening (`docs/research/outside-searches/gemini-chat.md`, a comment on LOKA's "Entropy").
One comment is thin ground: guessed, and request 048's part B asks the second model to time it in two works.

## What the code does today (fact-finder, 2026-12-06)

- `Session.frame` (`web/lib/render.js` about line 283) weighs the closed picture with
  `w = open ? 0 : max(blinkWeight(values, info, active), buttonWeight(eyes))` and draws the closed list only while
  `w` is above 0 (`shut = w > 0 ? this.closedPicture(...) : null`). The mix pass `MIX` (about lines 65 to 77) gives
  `mix(mix(open, field, uP), shut, uW)` and reads the scene (`uImage`, after the open list's effects) at each pixel,
  in sRGB numbers.
- A blink: `blinkWeight = c * smooth(e / arrive)` (about lines 164 to 172), with `c` from `blinks.view()`
  (`web/effects/blinks.js` about lines 125 to 132). The lids open as `1 - smooth((since - close - shut) / close)`, so
  the closed picture leaves over `close` seconds: 0.5 for psilocybin, 0.4 for LSD and DMT, 0.8 for ketamine and 0.6
  for the deliriant draft.
- The button: `buttonWeight = eyes.p * smooth(eyes.since / arrive)` (about lines 175 to 179). After a release `p`
  falls in a straight line over `EYES_RAMP` 0.25 seconds (`web/app.js` about lines 699 to 718), and `since` is held.
- A profile's figures for closed eyes live in the top-level `closed` object, `{ effects, light, arrive }`, checked by
  `checkClosed` (`web/lib/profile.js` about lines 297 to 327) and `_closed` (`sensorium/profile.py` about lines 214
  to 250, the allowed keys at about line 220), which refuse the same things in the same words.
- `web/tests/closed-eyes.test.mjs` holds the present fade (the button test about line 211: 0.3 seconds after a
  release the open picture within 2 levels). No test samples the frames just after a blink ends.

## What it does

`closed` gains one key, `linger`, in seconds, from 0 to 5, 0 when left out. Both loaders add it to their allowed keys
(`sensorium/profile.py` about line 220, `web/lib/profile.js` about line 302) and refuse a bad one with
`closed.linger: must be a number of seconds from 0 to 5`; the Python `Closed` gains `linger` with its default. With
`linger` 0 every pixel is today's.

**The lingering share, `L`, from 0 to 1.** It is 0 at intensity 0, while the eyes are held open (`open`, the camera's
warm-up), and wherever `linger` is 0.

- *A blink.* `blinks.view()` today returns `{ c: 0, e: 0 }` once the lids are open (`since >= 2 * close + shut`),
  which is before most of `linger`. Give `view` a `linger` argument (the Session passes `this.closed.linger`), and
  have it return two more figures: `a`, the seconds since the lids began to open (`since - close - shut`, or null
  before that moment), and `c0`, the blink's `closed` value, and keep returning them while `a < linger` (with `c` 0
  once the lids are open, as today). Then `L = c0 * (1 - smooth(a / linger))`. When the next blink begins, the
  schedule moves to it and `L` from the last one ends: that is meant (the next blink's lids close over it). A clip
  that starts at a fixed intensity starts with its lids opening, as today, and so with a linger: that is meant too.
- *The button.* `eyesState` (`web/app.js` about lines 711 to 718) gives, once the button is let go, `from` (the
  button's `p` at the release) and `gone` (the seconds since the release, from `eyes.at`). `eyesNow` (about lines
  721 to 724) keeps returning the eyes while `gone < linger` of the current profile, not only while `p` is above 0.
  `L = from * (1 - smooth(gone / linger))`. While the button is held, and after a new press, `L` from it is 0.
  `eyesLoop` (about line 780) keeps drawing while `gone < linger`, and draws once more after, so a still picture and
  a paused video show the whole linger.
- `L` is the larger of the two.

**Drawing.** In `Session.frame` the closed list is drawn while `w` or `L` is above 0 (the gates about lines 302 and
305). While the button's linger runs, `closedPicture` and `closedInfoOf` keep the button's clock (`eyes.seconds`), as
they do while `p` is above 0 (about line 198), so the closed picture does not jump. The mix pass gains `uL`, and after
today's mix, where `uL` is above 0 only:

```
share = uL * (1 - lum(open))        // lum: 0.2126 r + 0.7152 g + 0.0722 b of the scene's sRGB numbers
out   = mix(out, max(out, shut), share)
```

It never darkens a pixel, a bright sky takes almost none of it, and where `out` is already the closed picture (the
lids still shut) it changes nothing, so the linger starts without a jump. The second mix call (the guard's base,
about line 314) sets `uL` 0 itself: `gpu.setUniform` keeps a uniform's last value. The flash guard's `damp` softens
the linger as it softens the rest of the frame.

A saved video draws blinks through the same `view`, so it lingers the same way; it has no button.
## The drafts

`linger` 1.5 for psilocybin and LSD, 1 for DMT. Ketamine and the deliriant draft keep 0 (left out).

## Checks

Use the profile and the blink schedule of `web/tests/closed-eyes.test.mjs`, and choose a blink whose next blink
begins at least `linger + 0.2` seconds after its lids begin to open (by the file's present profile, the lids of one
begin to open at 4.0 seconds and the next blink begins at 5.7: say which you used).

1. With `linger` 1.5, at a moment past the window (`a` = 1.6), the frame equals the frame with `linger` 0; at three
   moments inside it (`a` = 0.3, 0.6, 1.0), `linger` 0 and `linger` left out give the same pixels.
2. With `linger` 1.5, at `a` = 0 the frame is within 2 levels of the frame with `linger` 0; at `a` = 0.6, over a
   picture whose left half is dark and right half bright, it differs from the `linger` 0 frame more in the left half
   than in the right, and no pixel is darker. Broken on purpose (the fade removed), the test fails.
3. The button, by `Session.frame` directly (as the guard test does, about line 291), with
   `eyes: { p: 0, since, seconds, from: 1, gone: 0.6 }` and `gone: 1.6`: as in check 2.
4. At intensity 0, with `linger` in the profile and the eyes just opened by a blink, the frame is the input.
5. With `open` (the camera's warm-up) `L` is 0.
6. Both loaders refuse `linger` under 0, over 5, or not a number, in the words above.

Write what the key does in `docs/PROFILES.md` ("Closed eyes", its key table), in `web/README.md` beside the closed
eyes, and the new tests in `docs/TESTS.md`.

## The look

A strip of six frames over the two seconds after the lids begin to open: the LSD draft at 0.75 over the forest and
the room scenes of `tools/scenes.py`, today's page above and this order's below. The main session looks before a
merge.
