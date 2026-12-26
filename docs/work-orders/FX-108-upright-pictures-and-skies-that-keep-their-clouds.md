# FX-108: upright pictures, and skies that keep their clouds

> **Status 2026-12-25:** merged into the session branch (`docs/reports/FX-108.md`).

**Branch:** `fx-108`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Commit after each step.

## Decides

Two faults of DR-19's look at LSD (`docs/reports/DR-19/lsd.md`, findings 3 and 5) lie in effects that several drafts share and that have a Python version. Read those two findings first and open `lsd/upright.jpg` and `lsd/sky.jpg`.

| # | What a visitor sees today | After this order |
|---|---|---|
| 1 | A photo or a camera picture taken upright gets nearly four times the coloured doubling and the drift that a wide one gets, against its width. Things in it cannot be made out | An upright picture is bent and fringed as much as the same picture taken wide |
| 2 | At 1 a cloudy sky is a flat pale cyan, because the lift that helps a dark room lifts the sky as well | Dark places are lifted as today. The sky keeps its clouds |

**Lengths go by the shorter side.** A phone turned on its side takes the same picture with its two sides changed about: a thing in it is as many pixels wide as before, and the shorter side is the same. So a length that is a part of the shorter side is right for both. In every picture that is as wide as it is high, or wider, the shorter side is the height, which is what these two effects go by today: nothing changes there. DR-19 tried the fitted height (`span` of `nystagmus`), with which the drift nearly stops in an upright picture and every picture of 4 by 3 changes. That way is not taken.

Every value is guessed and nobody has rated it.

## Files

May touch:

- `sensorium/effects/chromatic_aberration.py`, `drifting.py`, `brightness_alteration.py` and the page's `web/effects/chromatic-aberration.js`, `drifting.js`, `brightness-alteration.js`; `web/effects.json` by its command
- the tests of these three effects in `tests/` and `web/tests/ported.test.mjs`
- `web/profiles/lsd-draft.json` and `psilocybin-draft.json`: `brightness-alteration` alone. FX-106 and FX-107 change other entries of the same files at the same time
- `docs/EFFECTS.md`, `README.md`, only what this makes untrue; `docs/reports/FX-108.md` and its folder

May not touch: `tests/golden/`, other effects, other entries of the drafts, `web/lib/render.js`, `web/app.js`, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`.

## Do

1. **The shorter side.** `chromatic-aberration`: `spread` is a part of `min(height, width)`. Its `clear` and its feather are parts of the fitted height of the picture laid wide, `span(min(h, w), max(h, w))` of `nystagmus`, so that they too are the same either way up. Nothing changes in a picture no higher than wide. `drifting`: `amount`, `smear`, `size` and `reach` are parts of `min(height, width)`, all four, so that the edge's weight still reaches the middle (`edge_weight` takes no pixel to be further than half that length from an edge). Say so in each parameter's text and where the documents say "of the height". Then draw psilocybin, LSD, DMT and the deliriants at 0.5 and 1 on the upright room of the report (the middle 233 columns of `web/scenes/room.jpg` made larger to 780 by 1688, drawn at 390 by 844) and on an upright cut of the hillside. Look at each: can the things in it be made out as in the wide picture?
2. **List the rest.** Go through every effect the five drafts use and say in the report which other lengths go by the plain height, and by what factor each is off in a picture of 390 by 844. Change none of them. This list decides the next order.
3. **The sky.** Add a parameter to `brightness-alteration`, `spare`, 0 to 1 and 0 by default, in the Python and on the page. It is no strength. Where a brightening gives the gain `G`, the gain at a pixel becomes `(1 - spare) * G + spare * G / (1 + (G - 1) * t)`, where `t` is the pixel's own light: the largest of its three channels in linear light, before the effect, held to 1. With it the output `t * gain` rises with `t` for every `G`. `warmth` and the shoulder act as today, after it. Dimming, `stops` under 0, is as today, and at `spare` 0 every pixel is as today.
   Then set it in LSD's draft. In a trial at 1, second 15, version 0, the share of the sky at 254 or 255 was 0.62 at `spare` 0, 0.18 at 0.5 and 0.12 at 0.57, and the bedroom's mean fell by 2.8 and 3.3 percent. The bedroom is lit, and its bright wall needs no lift: that it falls a little is allowed. The dim room is what the lift is for. A shape that keeps the whole gain up to a threshold and flattens above it was tried on paper: it passes the count of white pixels and leaves the clouds as flat as they are, so do not take it. Try the same in psilocybin's draft, whose lift is 0.48 stops at 1, and set it there if its sky gains.

## Done when

1. **Pictures no higher than wide are as they were.** No hash in `tests/golden/` moves. On the page, compare the drafts at 640 by 360 and one square picture with a checkout of the base, once, and say in the report that the bytes are the same with `spare` left at 0.
2. **Upright, the fringe.** With `outward` 0, and again with 1, and with `clear` 0 and 0.33, an upright picture of 360 by 640 comes out as the wide picture that it is when its rows and columns are changed about: for `angle` 0 to 90, the wide one at `angle` and the upright one at `90 - angle`. To a level of 1, the edges too. State how far today's is off. Break: put the height back; and put the feather back on `span(h, w)`.
3. **Upright, the drift.** At `reach` 0.5 and one seed, the carry and the stroke of `Drifting.fields` in the top left 180 by 180 are equal, to the number, in 360 by 640 and in 640 by 360. Break: put the height back for each of the four lengths in turn, and see each one found. In a trial over 20 seeds the largest carry then came to 0.97 to 1.03 of the wide picture's and the mean carry to 0.94 to 1.00. Today they are 1.65 to 1.75 and 1.8 to 2.4.
4. **The page agrees with the Python** on an upright picture for both effects, and for `spare` 0.5 and 1 at `stops` 0.5 and 2, as closely as `ported.test.mjs` asks of them now. One of its cases holds the old measure: "a shift of several picture widths", `chromatic-aberration`, 3 by 120, whose shift is now 0.15 of a pixel. It takes the new one. No other test may change.
5. **The sky.** In the box that the report's finding 5 names (x 150 to 740, y 0 to 140, the hillside at 960 by 540, level 1, 15 seconds, versions 0 and 2 to 7): the share with a channel at 254 or 255 is under 0.15 (0.57 to 0.66 today), **and** the clouds are there: the gap between the 10th and the 90th percentile of the box's CIELAB L* is at least 0.7 of what it is at 0.5 with `spare` 0. Today it is 0.46, and 0.40 with the flat shape of step 3. [The standard deviation says nothing here: the dark trunks make most of it.] On version 0 a `spare` of 0.54 to 0.80 met all of these. The mean of the sRGB values of the bedroom (`web/scenes/room.jpg`) at 1 is within 5 percent of today's, and that of the dim room (`room.png` of `tools/scenes.py --width 960` at 0.12 of its linear light) within 3 percent.
6. **Order.** A test runs a ramp of 1024 greys and of three hues, whose channels keep their ratio in linear light, through the effect at `spare` 0, 0.5 and 1 and `stops` 0.5, 1 and 2, and finds the output never falling. Break: a straight fall, `G - 2 * (G - 1) * t`, which turns at each `stops` at `spare` 1.
7. **At intensity 0 the drafts give the input.** Nothing weakens from 0.5 to 1 (`tests/test_profile.py`).
8. **The flash count** of LSD and psilocybin on `--scenes play:hillside --run 6`, version 1 at 1. There is no limit to meet: count it and write it down.
9. **The tests that read these effects or the drafts pass,** all of `tests/test_effects.py`, `test_golden.py`, `test_render.py`, `test_profile.py`, `test_web_manifest.py`, `test_chromatic_aberration.py`, `test_drifting.py`, and `web/tests/ported.test.mjs`, `drifting*.test.mjs`, `stick*.test.mjs`.
10. **CI on your branch passed,** read by you on your head commit.

## Report

As `.claude/agents/sn-builder.md` has it, in `docs/reports/FX-108.md`: a sheet of the upright and the wide picture before and after for four drafts, one of the skies, and the list of step 2. Say what got worse. Do not say whether anything is like the real thing.
