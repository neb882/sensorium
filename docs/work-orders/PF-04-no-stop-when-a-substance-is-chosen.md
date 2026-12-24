# PF-04: choosing another substance does not stop the page

> **Status 2026-12-24:** written, waits for WB-66, which changes the same files.

**Branch:** `pf-04`, from `ccr-3336c323-o8d9o0` once WB-66 is in it. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours.

## Decides

A browser makes an effect's programs the first time they are drawn, and the page answers nothing meanwhile. WB-61 (`web/lib/prepare.js`) does that work ahead, for every profile, but only while a first visitor reads the
flash notice. On every later visit only the profile in use is prepared, for 1.5 seconds at most. So a visitor who comes back and presses another substance waits at a page that has stopped, and it is the first thing most of
them do. The drafts have grown since: `melting`, `surface-geometry`, `closed-forms` and the relief are all large programs.

## Files

May touch: `web/lib/gpu.js`, `web/lib/prepare.js`, `web/lib/render.js` only where it asks for a program, `web/app.js`, `web/tests/prepare.test.mjs`, a new test file if one is needed, `docs/page/layout.md`, `docs/page/timing.md`, `docs/page/tests.md`,
`docs/reports/PF-04.md`.

May not touch: any effect, any profile, what a frame looks like. No pixel of any draft changes.

## Do

1. **Measure first.** On a later visit (the notice answered, the page's own video playing), choose each of the five substances in turn, and record the longest stretch in which the page's own timer does not fire, and the
   time from the press to the first frame of the new look. The same again after 30 seconds of play. Put the table in the report before anything is changed.
2. **Compile without waiting.** `gpu.js` asks for the compile status and the link status straight away, which makes the page wait for each. Where the browser has `KHR_parallel_shader_compile`, start the compile and the link, and
   ask `COMPLETION_STATUS_KHR` later. A program that failed still gives the message it gives today. Where the extension is missing, nothing changes.
3. **Start every program of a list at once.** A profile that is chosen has all its programs started together and not one by one as each effect is first drawn.
4. **Keep the old look on until the new one is ready.** While a chosen substance's programs are being made, the video plays on with the substance before it. The page's marker shows the press was taken at once. When the new
   programs are ready the look changes. If they are not ready within 3 seconds, it changes anyway.
5. **Prepare the others while nothing is happening.** After the page has played for a few seconds, the other profiles are made ready one program at a time, between frames, with a pause after each, and not at all while a save runs, while the
   camera is on, while the tab is hidden, or on a device whose frames are already late (the page's own Auto knows). It must not make the video that plays drop frames: say what it costs.

## Done when

- `web/tests/prepare.test.mjs`, or a file beside it, holds:
  - after a press on another substance the page's timer never stops for longer than a bound you set from your measurements, at most half of the figure in step 1, on a later visit;
  - the picture on show between the press and the change is a frame of the old look and never black, and the change comes;
  - a program that does not compile still says so on the page, by both roads;
  - two quick presses end on the second substance, and a save started in the middle is of the substance the panel names.
- The hashes and the pixel tests of `web/tests/` pass unchanged: `prepare`, `cost`, `closed-eyes`, `ui`, `save-video`, `still-clip`, and one draft's own file. Break step 4 so that the look changes at once, and say which test failed.
- CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`, with the table of step 1 before and after. Every figure is of a machine that draws in software: say so, and say what a graphics card may do otherwise (some make part of a program only at the first
draw, whatever the page asks). Say what a phone should be tried for.
