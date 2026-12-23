# WB-69: a substance opens where its look is

> **Status 2026-12-23:** written, not started.

**Branch:** `wb-69`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** two hours.

## Decides

The slider stands at 0.50 for every substance until a visitor moves it. DMT's line under the picture says "then opens, and you fly
through it", and its button shows the place it opens on, but the opening starts at about 0.62: a visitor who presses DMT and touches
nothing else never sees it. Decided by the main session on 2026-12-23, after looking at three levels of each on two scenes: DMT opens at
0.85, ketamine and deliriants at 0.70, psilocybin and LSD in the middle, where they are.

## Files

May touch: `sensorium/profile.py`, `web/lib/profile.js`, `web/app.js`, `web/profiles/dmt-draft.json`, `web/profiles/ketamine-draft.json`,
`web/profiles/deliriants-draft.json` (the one new key), `tests/test_profile.py`, `web/tests/opens.test.mjs` (new), `web/tests/comfort.test.mjs`
(its opening, and its list of what is kept) and any other test that holds the old opening, `docs/PROFILES.md`, `docs/page/settings.md`, `web/README.md`,
`docs/reports/WB-69.md` and its folder.

## Do

1. A profile may have `opens`, a number above 0 and at most 1: where the page's slider stands when the profile is chosen. Both loaders
   check it in the same words. Without it, 0.5. The Python's renders do not use it.
2. Choosing a substance puts the slider at its `opens`, on the first visit and on any later one, **until the visitor has set the slider
   by hand** (the slider, the arrow keys, or a link that carries an intensity). From then on the slider is
   theirs, and choosing another substance leaves it where it is, as today.
3. What is remembered on the device says whether the intensity was set by hand. A memory from before this change counts as set by
   hand unless its intensity is exactly 0.5, missing, or outside 0 to 1. A tab whose slider was not set by hand writes back the
   stored intensity and mark where the stored mark says by hand. Between two hands the last wins.
4. A profile loaded from a file ("Load a profile file") is chosen like any other: its `opens`, or 0.5. The course, "Copy link" and a
   saved file use the slider as it stands, as today.
5. Choosing while a video plays moves the slider and the picture at once, with no moment at the old level in the new substance.

## Done when

- `node --test web/tests/opens.test.mjs` holds: each of the five drafts chosen on a fresh page stands at its level, the number and the
  words beside the slider with it; after a hand on the slider, or an arrow key, the next substance keeps the level; a link's
  intensity wins; a remembered hand wins on the next visit, and with none the next visit's substance opens at its own; an old
  memory at 0.5, one at 0.3 and one with no intensity are read as the order says; a tab with no hand does not undo another's; a
  loaded file with `opens` stands at it; `opens` of 0, 1.1, "0.5" and true are refused in the Python's words; the first frame drawn after
  choosing is at the new level.
- `uv run pytest tests/test_profile.py` holds the Python's words for the same four.
- `node --test` on `comfort`, `opening`, `ui`, `version`, `settle-page`, `flash-notice`, `phone` and the `draft-*` files in `web/tests/`, and the quick Python
  tests in `CLAUDE.md`, "Checks".
- Take step 2's condition out and say which test failed. CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`, with a picture of the page after pressing DMT on a fresh visit, at computer and phone size.
