# WB-22: every profile the page offers is held to the Python

> **Status 2026-12-02:** written, not yet read. Asked for by the orchestrator on 2026-12-02, when it copied
> `docs/drafts/ketamine-6.json` and `docs/drafts/lsd-1.json` into `web/profiles/` (`ketamine-draft.json`, a new
> `lsd-draft.json`).

**Branch:** `wb-22-listed-profiles`, from `lane-page` once main holds the new drafts (the orchestrator's 458525c) and
lane-page has merged it. **Worktree:** given in the brief. **For:** builder. **Budget:** one sitting. No download.

## Decides

Whether every profile in `web/profiles/index.json` draws in the page what `sensorium render` draws, frame for frame,
within the bound. Each effect is held to the Python on its own and through test profiles, and `ketamine.json` through
the test video (WB-15); the drafts the page offers first are not held as wholes. A draft combines up to seven effects,
with waves, and the page has never been checked on such a stack.

## Files

May touch: new test files and helpers in `web/tests/` (a Python helper has `run(argv)` and is not named `test_*.py`);
`CLAUDE.md` (the tests' table only); `docs/reports/WB-22.md` and `docs/reports/WB-22/`.

May not touch: anything else. If a profile does not hold, the test is not loosened and no module is changed in this
order: the report says which profile, which frames and pixels, and what the builder found, and the lane orders the mend.

## Do

One test file, `web/tests/listed-profiles.test.mjs`, that reads `web/profiles/index.json` when it runs, so that a draft
added later is held without a change to the test. For each listed profile:

1. **Stills:** `chart`, `scene` and `web/photo.png` at intensity 0.5 and 1, through `window.sensorium.render` with the
   Python's seeds (`web/tests/noise_seed.py`), against `sensorium render` of the same picture (at 0 seconds). Where a
   profile has waves, also at 1.5 seconds (`web/tests/render_at.py`).
2. **A clip:** frames 0 to 48 of WB-15's test video (`window.sensorium.testFrame(i)`, the Python's frames from
   `web/tests/testclip.py`) through `clip(...)` at `i / 24` seconds, against `sensorium render FOLDER --fps 24` of the
   helper's frames, at intensity 0.5 and 1, every frame in order (effects with memory need the frames in order).
3. **The bound** is WB-03's (at most 2 levels in any channel of any pixel, under 0.5 on average), with WB-15's allowance
   for tracers' near ties (`web/tests/tracer_ties.py`) only for a profile that has tracers. Each case prints its largest
   and mean difference, so the report can give a table.
4. Each case differs from its input by more than 2 levels somewhere at intensity 1, so that the case is not vacuous.

## Measure

Seconds for the whole file on the shared machine, alone; if over 3 minutes, say which cases cost most.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. The test is checked by breaking: a
profile file changed by one parameter in the page's copy (through `page.route`) must fail it, and a module changed by a
small amount (for example `contrast`'s `k` by 1 percent, restored) must fail it for the profiles that use it. The
report lists each break and what caught it, and a table of every profile, picture or clip, intensity and its largest and
mean difference.

If a profile is outside the bound, stop on that profile: report it in full (the first frame and pixel outside, the
effects at those values, whether it is a near tie of some effect's test), leave its case failing on the branch, and say
the branch is not ready to merge. The lane decides the mend.

Flashing: nothing here is shown to a person. The clips are only compared.

## Report

`docs/reports/WB-22.md`, on the order's branch, in the builder's fixed form with the full tables.
