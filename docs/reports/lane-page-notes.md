# Notes from the page lane for docs/PROGRESS.json

The page lane does not edit `docs/PROGRESS.json`. What should go into it is written here, newest last, and the
orchestrator folds it in when it merges `lane-page`.

## 2026-12-02

- **Orders written:** WB-04 (tracers in the page), WB-05 (drifting and magnification in the page), WB-06 (the
  page reads waves). WB-04 and WB-05 went to builders the same day, side by side: they share only
  `web/effects/index.js` and the table in `CLAUDE.md`. WB-06 waits for WB-04's merge, since both change
  `web/lib/api.js` and `web/app.js`.
- **For `in_flight`:** WB-04 on branch `wb-04-tracers-in-the-page`, report `docs/reports/WB-04.md`; WB-05 on
  branch `wb-05-drifting-and-magnification`, report `docs/reports/WB-05.md`. Both with a builder (sn-builder) in
  its own worktree in the page lane's container.
- **Checked before sending WB-04:** a float32 copy of `sensorium/effects/tracers.py`'s arithmetic stayed within
  1 level of the float64 one over 48-frame clips (the disc, the inverted disc, a pan of the scene) at 12, 24 and
  30 frames a second and four settings. So the page is held to the same 2-level bound as the other effects.
- **A choice made for the page, the Python has none:** a jump of the video's position slider starts every effect's
  memory again, and tracers also starts again when a frame's time goes back. The step of time between two frames
  is the time that really passed, not 1 / fps.
- **Found while writing WB-04:** `web/tests/profile.test.mjs` used tracers as its example of an effect the page
  lacks, and the list's marking of a profile with missing effects had only ketamine as a live example. The WB-04
  builder was told to serve a made-up effect and profile at test time instead, so the tests keep holding once
  every effect has a module.
- **Also written:** WB-07 (faster page tests, sent after WB-04 and WB-05 merge; it measures first and stops if
  starting Python is under a third of the suite's time) and WB-08, the plan for a live flash guard in the page,
  with five decisions for the orchestrator at its end. WB-08 is a plan only and waits for those answers.
- **For `next`:** the orchestrator to read `docs/work-orders/WB-08-live-flash-guard-plan.md` and answer its
  decisions.
