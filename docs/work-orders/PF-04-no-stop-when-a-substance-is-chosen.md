# PF-04: choosing another substance does not stop the page

> **Status 2026-12-24:** read against the code and mended from what the reader measured. It waits for WB-68, which changes the same functions.

**Branch:** `pf-04`, from `ccr-3336c323-o8d9o0` once WB-68 is in it. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours.

## Decides

A browser makes an effect's programs the first time they are asked for, and does the rest of the work at the first draw with each. The page answers nothing meanwhile. WB-61 (`web/lib/prepare.js`) does that work ahead, for every profile, but only while a first visitor reads the
flash notice. On every later visit only the profile in use is prepared, for 1.5 seconds at most. So a visitor who comes back and presses another substance waits at a page that has stopped, and it is the first thing most of
them do. In software the first frame of a new look takes 1.3 to 3.1 seconds at 512 by 288, and compiling and linking are only 5 to 7 percent of that: the rest is the first draw with each program.
So starting the compiles early is not enough. The drafts have grown since: `melting`, `surface-geometry`, `closed-forms` and the relief are all large programs.

## Files

May touch: `web/lib/gpu.js`, `web/lib/prepare.js`, `web/lib/render.js` only where it asks for a program, `web/app.js`, `web/tests/prepare.test.mjs`, a new test file if one is needed, `docs/page/layout.md`, `docs/page/timing.md`, `docs/page/tests.md`,
`docs/reports/PF-04.md`.

May not touch: any effect, any profile, what a frame looks like. No pixel of any draft changes.

## Do

1. **Measure first.** On a later visit (the notice answered, the page's own video playing), choose each of the five substances in turn, and record the longest stretch in which the page's own timer does not fire, and the
   time from the press to the first frame of the new look. The same again after 30 seconds of play. Put the table in the report before anything is changed.
2. **Draw the chosen look once, out of sight, before it is shown.** This works in every browser and is the main step. Most programs of a profile are asked for together when its `Session` is made (`web/lib/render.js`, `create`), and some only inside an effect's draw
   (`geometry`'s spaces, `lib/adapt.js`, `lib/follow.js`, `lib/blocks-glsl.js`), so only a draw reaches them all. When a substance is chosen, `lib/prepare.js` draws each of its effects once, open list and closed, one a turn, with the page free to answer between two.
3. **Keep the old look on until the new one is ready.** Meanwhile the video plays on with the substance before it. The page's marker shows at once that the press was taken. The name, the sliders, "What am I seeing" and "Save picture" stay the old substance's until the change, and all change together,
   so no moment shows the new level in the old substance or the other way round. If it is not ready within 3 seconds, it changes anyway. In software some drafts will take longer than that; that is accepted.
   This covers the substance buttons, the list, a link and "Another version". A file from the visitor and "None" change at once.
4. **Compile without waiting, on top.** `gpu.js` asks for the compile status and the link status straight away, which makes the page wait for each. Where the browser has `KHR_parallel_shader_compile`, start every compile and link of the list first and ask `COMPLETION_STATUS_KHR` later. A program that failed still gives the message it gives
   today, and one whose status is asked while the graphics are lost gives none (WB-68). Where the extension is missing, nothing changes. The tests' browser has no such extension, so a test of this road fakes it.
5. **Prepare the others while nothing is happening.** After the page has played for 5 seconds, the other profiles are made ready one effect at a time, between frames, with a pause after each, and not at all while a save runs, while the camera is on, while the tab is hidden, or where the page's last frames took longer than a number of
   milliseconds that you give. "Auto" cannot say it: it has no judgment for the page's own video, which is what a later visit plays (`web/app.js`, near line 2043). Say what the preparing costs in frames.

## Done when

- `web/tests/prepare.test.mjs`, or a file beside it, holds:
  - after a press on another substance on a later visit, with the preparing let finish (the test may lift the 3 seconds), the first frames of the new look link no program and draw with no program for the first time. It counts WebGL's calls, as `prepare.test.mjs` does. Milliseconds go in the report and are not judged, since plain play in software already stops the timer for over 2 seconds;
  - the picture on show between the press and the change is a frame of the old look and never black, and the change comes;
  - a program that does not compile still says so on the page, by both roads (the second with the extension faked);
  - two quick presses end on the second substance, and a save started in the middle is of the substance the panel names.
- For step 5: with the limit in milliseconds set high, `data-prepared` rises while the video plays; with it at 0 it does not. The assertion in `prepare.test.mjs` that nothing is made ready while a video plays is changed to say until when.
- The pixel assertions of `web/tests/` pass unchanged: `prepare`, `cost`, `closed-eyes`, `ui`, `save-video`, `still-clip`, and one draft's own file. Break step 3 so that the look changes at once, and say which test failed.
- CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`, with the table of step 1 before and after. Every figure is of a machine that draws in software: say so, and say what a graphics card may do otherwise (some make part of a program only at the first
draw, whatever the page asks). Say what a phone should be tried for.
