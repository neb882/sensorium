# DR-24: ketamine's endless dark without tubes, and more depth behind the lids

> **Status 2026-12-26:** written, not started.

**Branch:** `dr-24`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own. Built to last. Every figure here is guessed.

## Why

A fresh look at the five profiles by three agents, with a fourth who tried to refute them, left this of ketamine:

- **In the place `adrift` blurred grey tubes and rings lie over the scene and the dark,** in every frame drawn at 0.7 and at 1. They hide part of the one sharp thing there is. They were built from one written report that huge things drift by; nobody read them as that. They look like something on the lens. A third of all versions take this place.
- **At 1 the scene in that place is a scrap** about a fifth of the frame wide, half behind a tube.
- **Behind closed eyes half or more of the frame is plain black, and the light and the fog are the effect's defaults,** which nobody chose for this profile. With thinner fog and more light, depth and more slabs appear and the black between them stays.

`DR-24/today.jpg` and `tried.jpg` are the pair: `adrift` at 0.7 and at 1 (version 12), and closed eyes at second 11 (versions 12 and 14).

## What changes, in `web/profiles/ketamine-draft.json`

| Where | Parameter | Today | New |
|---|---|---|---|
| open list, `adrift` | `shapes` | 1 | 0 |
| the choice `place`, option `adrift` | `adrift.distance` | 0.35 at 0.5, 0.72 at 0.75, 1 at 1 | 0.35 at 0.5, 0.6 at 0.75, 0.78 at 1 |
| closed list, `corridor` | `fog` | not set, 0.75 | 0.3 |
| | `light` | not set, 0.15 | 0.3 |

With these the scene stands at 0.71 of its size at 0.75 and at half its size at 1 (`shown` in `web/effects/adrift.js`), where the tried pair had 0.71 and 0.62. **Draw 1 with 0.68 beside 0.78** (versions 2, 4 and 12, `play:hillside` and `play:room`) and take the one where the scene is still made out at a glance and 0.7 and 1 can be told apart. Say which.

`corridor`'s near slabs were rather bright and flat at `light` 0.35, so it is 0.3 here.

**The effect keeps its shapes.** `shapes` stays a parameter with its tests. Only the draft leaves them out.

Done when:

| Check | How it is held |
|---|---|
| Half or more of the closed-eye frame stays near black, as FX-89 asked | measure it as that order does (`docs/work-orders/FX-89-*.md`, `docs/reports/FX-89*`), today and new, versions 0 to 7 and 12, 14, at 0.6, 0.7 and 1, at three seconds each. If a version falls under half for more than a moment, lower `light` or raise `fog` until it does not, and say so |
| The first seconds after the lids shut are not wholly black | the share of pixels over 8 levels at 0.5, 1 and 2 seconds after the shut, today and new. A picture for the report, no limit |
| DR-21's figures for this draft stay | `closed.light`, `hanging-lights.under` and `falls` are untouched, and `large-sky.test.mjs`, `hanging-lights.test.mjs`, `after-images.test.mjs`, `adrift.test.mjs`, `visual-disconnection.test.mjs` pass. After-images behind the lids now meet a lighter place: look at one at 0.5 and at 0.7 |
| The tests that hold an old figure | `grep -l ketamine tests/*.py web/tests/*.mjs`. A figure this order changes is changed there with its reason. A quality is not: report it |
| The documents | each entry's `source` says what was changed and why, and that it is guessed. The words about the place `adrift`, wherever they are (`docs/PROFILES.md`, `docs/EFFECTS.md`, the draft's `about` and `web/README.md`), promise no huge shapes any more |
| The page's sound still fits | the sounds follow no shape: say that you looked |

Look also at what the dark is without them. If the void is dead at 0.7, say so, and draw **one** thing: `shapes` at 0.25 with `soft` 0.2, which is one sharper, dimmer, farther shape in place of the tubes. It is a trial for the main session's eye and does not go into the draft.

**Draw** with `docs/work-orders/DR-19/look.mjs --profile ketamine-draft`, always with `--scenes`, `--versions`, `--levels` and `--seconds`. The places by version are 2, 4, 6, 7 and 10 for `adrift`, 0, 5, 8, 9 and 11 for the hall, 1 and 3 for the lights. Six seconds in motion of `adrift` at 0.7 with `--run 6`, watched frame by frame. Count the flashes of one course at 0.7 and 1 before and after, and write them down: there is no limit to meet.

## Report

`docs/reports/DR-24.md`, one page, with at most five sheets under 400,000 bytes each in `docs/reports/DR-24/`: today and new side by side for `adrift` (three versions, two scenes, 0.7 and 1), the closed eyes (four versions), the measured blacks, and what is worse than today. Push once and read the CI run.
