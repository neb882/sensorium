# WB-10: the page softens effects that flash

> **Status 2026-12-02:** rewritten after `sn-reader` read the first version against what WB-09 built. The read found
> that no profile the page can load flashes fast enough to trip the guard (the shortest wave is 2 seconds), that
> lowering the intensity does nothing to a single effect or to a slider the visitor moved, and that the guard's time,
> its trigger and its memory were left open. This version settles each, and was mended again after a second read.

**Branch:** `wb-10-flash-damper-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one long sitting. No download.

## Decides

Whether the page can keep what it draws under the flash limit while it plays a video through effects, settings and
slider moves that nobody has counted together. The plan and the orchestrator's answers are in
`docs/work-orders/WB-08-live-flash-guard-plan.md`; WB-09 built the count (`web/lib/flash.js`, `web/README.md`,
"Counting flashes"). Read both whole first, and `docs/reports/lane-page-notes.md`'s entries on WB-09's review.

What can trip it today: no profile in the repository and no effect at its own settings flashes at 2 a second (the
reader's search over waves, swells and greys found 1.0 at most). What can: a visitor's own flashing video seen through
effects (the counter takes a smooth flash made steeper, or delayed a frame, as added), a slider moved back and forth,
and effects and profiles to come. The guard is for those.

## Files

May touch: a new `web/lib/guard.js` (the damper's state, in one place, used by both callers below);
`web/lib/flash.js` (only to add a window figure for the input, step 5); `web/lib/render.js` (only the blend of step 1,
behind an option); `web/lib/api.js` (`clip`'s options); `web/app.js`, `web/index.html`, `web/style.css`; new test
files and helpers in `web/tests/`; `web/README.md`; `CLAUDE.md` (the table of what the tests prove);
`docs/reports/WB-10.md` and `docs/reports/WB-10/`.

May not touch: any effect module, `web/lib/gpu.js`, `web/lib/profile.js`, `web/effects.json`, anything under
`sensorium/`, `tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`.

## Do

1. **What the damper turns down.** `d` runs from 1 to 0. What is drawn is the input frame mixed with the render by
   `d`: `input + d * (render - input)` per channel, on the sRGB-encoded numbers, as one last pass in `Session.frame` when given `{ damp: d }` (an option, so that without it nothing drawn differs, bit for bit). The blended
   picture is what is read back, what the visible canvas shows and what the output's blocks are taken from; the
   input's blocks are the frame's own. A frame is drawn with the `d` set from the figures up to the frame before it,
   and carries that `d`. So it turns down a
   profile, a single effect and a moved slider alike. The sliders and their numbers show the settings, not the
   damped picture. With `d` 1 the blend pass is not run.
2. **Its clock.** `d` moves in the frames' own seconds, by the step from the last new frame, held to at most 0.5
   seconds (frames the page skipped make large steps). The step is 0 for the first new frame after a jump of the
   position slider (`startJump` in `web/app.js`) and after a restart of the counter, so a seek neither lets `d` climb
   nor runs it backward. A redraw (`repeat`) is counted, as WB-09 counts it, but moves `d` by nothing. While the video
   is paused the guard holds `d` where it is: a slider moved back and forth on a paused frame, or on a still picture,
   is not damped. (That leaves WB-08's point 6 open for paused frames; the report says so.)
3. **When it acts.** On each new frame, with `added` the counter's window figures for what the effects added:
   - the line is `shareOver(added.flashes, 1.5) >= 0.25`, that is 2 or more flashes in the last second in a quarter
     or more of the blocks;
   - an act is the change from being up or climbing to falling: the line met on a new frame while `d` is 1 or
     climbing. The line met while `d` is falling or at 0 is not an act. Only a new frame can act; a window that a
     paused stretch filled with redraws may make the first new frame after it act;
   - acting, `d` falls in a straight line to 0 over 0.25 seconds of frame time;
   - it lets go when `added.worstBlock < 1` has held for 1 second of frame time; then `d` climbs in a straight line
     to 1 over 2 seconds of frame time; an act during the climb starts a fall from where `d` is.
   - The damper's own fall and climb are drawn frames like any other and are counted.
4. **Three times in a minute.** The guard keeps its own clock of drawn time: the sum of the steps of new frames, which
   a jump does not move. If it acts three times within 60 seconds of that clock, `d` stays at 0, and the page says so
   in words, with a button "Try the effects again". The button lets `d` climb from the next new frame, and clears the
   count of acts. A jump of the position slider or a restart of the counter keeps `d`, the stay and the acts.
5. **Loading something else.** A new video, profile, effect or picture starts the guard afresh: `d` 1, no stay, no
   acts.
6. **The video's own flashing.** Add to `web/lib/flash.js` a window figure for the input, as there is for the output.
   When the input itself reaches the act-at line (2 flashes in a quarter of the blocks), the page shows, beside the
   picture, that the video itself flashes. While it does, the damper still acts on what is counted as added, since the
   count leans to too much, and its words say the picture was flashing and do not say the effects made it.
7. **Words.** While `d` is below 1, the page says, beside the picture and in view on a phone (the picture is held at
   the top there), that it has softened the effects because the picture was flashing. New controls are at least 40 pixels high, as `web/tests/phone.test.mjs` holds. The
   words go in a new element beside the picture (the existing `#message` is in the controls' column), `#guard-note`,
   with the button `#guard-retry` and the notice that the video itself flashes in `#video-flash-note`; the canvas
   carries the `d` it was drawn with in `data-damp`, for the tests.
8. **Beside the tick box.** The tick box for effects marked `flicker` stays as it is.
9. **`clip`** takes `guard: true` to run the same guard (`web/lib/guard.js`) on its frames, off by default, so that `clip` stays the reference path;
   `guard: true` turns `blocks` on, and its frames then carry `d` beside `blocks`.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking
the code it covers, and the report lists each break and what caught it. The count of drawn frames is FL-01's
(`sensorium.flash.count`, through a Python helper with `run(argv)` as the others have), on the block luminance the
page returns.

- **A source that flashes:** a made-up effect registered at test time (`window.sensorium.register`), marked `flicker`
  so the tick box is needed and ticked, that multiplies the picture by 0.5 and by 1 in turn, a square wave in the frame's seconds: N flashes a second is N
  cycles a second, 2N changes. On a flat grey of 0.5 (sRGB) that is a swing of about 0.16 of luminance, over the 0.1
  that counts. Through `clip` at 30 frames a second on that grey (the lane's reader modelled the damper as step 3
  states it and got the figures given here):
  - at 4 flashes a second without the guard, `count` gives `worst_block` at least 3.5; with the guard, `worst_block`
    below 3 over the whole clip of 10 seconds;
  - at 2 a second, `d` drops below 1 at least once (the guard acts), and the clip stays below 3;
  - at 8 a second, measure and report what the guard gives without asserting it: the reader's simulation of the
    damper found 3.5 to 4.0 from sources of 6.5 to 8 a second, so a fall over a quarter second does not hold fast
    sources. Say what it gives here.
- **What it turns down:** with the guard acting, a single effect chosen with no profile and a profile with a slider
  moved by hand are both softened (the drawn frames move toward the input).
- **It stays down:** the 4-a-second source trips it three times within 60 seconds of drawn time; `d` stays at 0 and
  the button shows; pressing it lets `d` climb on the next frames. A jump back of the position does not clear it.
- **Paused:** with the 4-a-second source, paused while `d` is part-way up a climb, the effect's own strength slider
  moved twenty times between its ends (so that the redraws do swing) leaves `d` where it was.
- **It leaves the rest alone:** a profile that does not flash, on a video that does not flash, gives the same pixels
  with the guard on and off, bit for bit. On a video that flashes by itself (greys of 0.25 and 0.75 in sRGB, 4 cycles a second) with no effect acting, the
  page shows `#video-flash-note`.
- **Loading something else** after the guard has stayed down: `d` is 1 again and the button is gone.
- **On a phone:** at 360 by 640, while `#guard-note` shows, it is inside the screen with the picture.
- **The page's video:** a recorded clip of 8 seconds or more through the made-up flashing effect set to flash only in
  the first 2 seconds of the clip, with the tick box ticked: `#guard-note` shows while it flashes and goes once `d`
  is back at 1 (after the window drains, 1 second under the line and 2 seconds of climb). A source that flashes all
  through cannot do this: each climb trips it again until it stays down.
- **No console errors,** and no request leaves the page.
- For the orchestrator's look, under `docs/reports/WB-10/`: for the 4-a-second source, the count of the drawn frames
  over time with and without the guard, and `d` over time, as a picture made by a small script with Pillow (no new
  package), and the same as a table in the report.

Flashing: the made-up effect flashes by design. Its clips are only counted and never shown to a person; say so.

## Report

`docs/reports/WB-10.md`, on the order's branch, in the builder's fixed form with the full tables.
