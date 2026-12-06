# WB-50: the closed-eye picture lingers when the eyes open

> **Status 2026-12-06:** designed by the main session, then rewritten the same night from a fact-finder's reading of
> the code ("What the code does today", below). Waiting for the reader. A small job for the page (and both loaders'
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

`closed` gains one key, `linger`, in seconds, from 0 to 5, 0 when left out. Both loaders check it as they check
`arrive`, in the same words. With `linger` 0 every pixel is today's.

**The lingering share, `L`, from 0 to 1, a pure function of the frame.**

- A blink: from the moment the lids begin to open (`since = close + shut`), `L = c0 * (1 - smooth(a / linger))`,
  where `a` is the seconds since that moment and `c0` the blink's `closed` value. Before that moment, and once
  `a >= linger`, `L` is 0.
- The button: `L = from * (1 - smooth(gone / linger))`, where `gone` is the seconds since the release and `from` the
  button's `p` at the release. `eyesState` must give both; add them.
- `L` is the larger of the two.

**Drawing.** The closed list is drawn while `w` or `L` is above 0. In the mix pass, after today's mix, the closed
picture is screened over the result where the scene is dark:

```
share = uL * (1 - lum(open))        // lum: 0.2126 r + 0.7152 g + 0.0722 b of the scene's sRGB numbers
out   = 1 - (1 - out) * (1 - shut * share)
```

Screening never darkens a pixel, and a bright sky takes almost none of it. With `uL` 0 the pass gives today's pixels
to the last level. At intensity 0 the closed list draws nothing, so the frame is the input.

## The drafts

`linger` 1.5 for psilocybin and LSD, 1 for DMT. Ketamine and the deliriant draft keep 0 (left out).

## Checks

1. `linger` 0 and `linger` left out draw the same pixels at three moments after a blink's lids begin to open and
   after a release of the button.
2. With `linger` 1.5 over a picture whose left half is dark and right half bright: 0.6 seconds after the lids begin
   to open, the frame differs from the same frame with `linger` 0 more in the left half than in the right, and no
   pixel is darker; 1.6 seconds after, it equals the frame with `linger` 0. Broken on purpose (the fade removed), the
   test fails.
3. The same after a release of the button.
4. Intensity 0 is the input, with `linger` in the profile.
5. Both loaders refuse `linger` under 0, over 5, or not a number.

## The look

A strip of six frames over the two seconds after the lids begin to open: the LSD draft at 0.75 over the forest and
the room scenes of `tools/scenes.py`, today's page above and this order's below. The main session looks before a
merge.
