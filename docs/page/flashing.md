# The page: flashing

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## Counting flashes

The page can count, as it draws, the flashes the project counts in a finished render (`sensorium/flash.py`), so that a guard
can act on them. The count is numbers only (WB-09): by itself it changes nothing drawn. The guard that acts on it (WB-10,
`lib/guard.js`) runs in "Reduce flashing". The count is the Python's first try and has not been checked against an
established flash tester (`sensorium/flash.py` says how); it does not count saturated red.

**The area (FL-05).** A flash counts only over enough of the picture, as [WCAG 2.2's definition of the general flash
threshold](https://www.w3.org/TR/WCAG22/#dfn-general-flash-and-red-flash-thresholds) asks: a quarter of any part of the screen that spans 10 degrees of the field of view, which WCAG puts at 341 by
256 pixels of a 1024 by 768 screen seen at a typical distance. Here a window is 6 by 6 of the 18 by 32 blocks, at every position on
the grid one block apart (13 by 27 windows). A window's flashes in a second are those of its 9th most-flashing block (a quarter of
its 36 blocks): at least a quarter of the window flashes that often. By visual angle, a quarter of a 10-degree field on a frame that fills a 24-inch screen at 60 cm is about 10 blocks of the 576, and on a 27-inch screen about 7.9, so the window holds 36 blocks and counts its 9th.
(FL-05's first round had 6 by 11 blocks, a third of the frame each way, counted by the 17th: that took WCAG's pixels as a part of
the frame, which they are not, and asked for twice the area.) The blocks need not flash together, which counts on the side of too much. The limit is more than 3 such flashes in a
second. One block flashing alone, a grain or a small blink, does not meet it: before FL-05 the page acted on any one block, and
the owner found it tripped far too easily (2026-12-03). The frame is taken to fill the screen; shown smaller, the same flash covers
less of the field of view. The share rule stays beside it: a quarter of all the blocks or more over the limit. The count misses
fine patterns: a block's light is the mean of its pixels, so stripes 4 pixels wide that reverse every frame count 0.0 flashes on
the 18 by 32 grid, where a grid of 2-pixel blocks counts 12 a second (measured by the orchestrator's adviser, 2026-12-03). A finer
grid is not built yet.

**The blocks.** `lib/blocks-glsl.js` turns a picture into the grid of `block_luminance`: the relative luminance of each pixel
in linear light (the weights of `sensorium/colour.py`), then each block's value the mean of that over the block's area, on
18 rows by 32 columns. A block covers rows `r * h / 18` to `(r + 1) * h / 18` and columns `c * w / 32` to `(c + 1) * w / 32`
as real numbers, and a pixel partly inside counts by the part inside, worked out in whole numbers as the Python does. It is
two passes (a mean along each row of a block, then down) into small `RGBA32F` textures, read back as 576 floats, rows first,
the first row being the picture's top. `Session.frame(image, values, info, { blocks: true })` returns its result with
`blocks: { input, output }`: the input's grid is taken from the uploaded 8-bit picture and the output's from the 8-bit result,
which is what is shown (and what is read back, where the whole frame is: a video's live play does not read it, [video.md](video.md), "Video"). When every effect is off the output's grid is a copy of the input's. Without
`blocks` nothing is added, so the grids cost nothing. `window.sensorium.clip(profile, { blocks: true })` puts the same
`blocks` on each frame's `ImageData`.

**The counter.** `lib/flash.js` exports `FlashCounter`, with the constants `GRID`, `THRESHOLD`, `DARK`, `LIMIT`, `AREA`,
`AREA_WINDOW` and `AREA_RANK` (each copied once, with a comment naming the Python's), and `areaOf`, a window count from each
block's swings, worked as `sensorium.flash._areas` works it, in whole numbers. `counter.push({ input, output }, seconds)` takes one frame's two
grids and its own second and returns the figures for the window that ends at that frame:

- `swings`: what each block did at this frame, +1 for a rise completed, -1 for a fall, 0 for neither, for the `input`, the
  `output`, what was `added` (a swing of the output where the input made none in the same direction in that block at that
  frame) and the `whole` frame (the mean of the output's blocks as one series);
- `window.output`, `window.added` and `window.input` (WB-10: what the input itself does, so that the guard can tell a picture
  that flashes by itself): `flashes` (each block's swings in the window divided by 2), `worstArea` (the most flashes of any
  area window, as above), `worstBlock`, and `share` (the part of the blocks over `LIMIT`); `window.output` also has
  `wholeFrame`;
- `worst.output` and `worst.added`: the most of those since the counter started, with `over` (a window over `LIMIT`) and
  `overArea` (`AREA` of the blocks or more over it, the share rule), in the words of `sensorium.flash.FlashCount`.

The window is a second long and ends at the newest frame: it holds the frames whose second is after the newest one's less 1,
plus a billionth. `count` looks forward instead (a window starts at a frame and holds the frames before its second plus 1,
less a billionth). Any run of frames inside one second lies in one window of each kind, so the worst figures over a whole clip
are the same either way. Time is the frames' own seconds, not frames drawn. A frame the page skipped is not given to the
counter: it was not shown. A redraw (`repeat`, a slider moved while paused) is shown, so it is given as a frame at the same
second as the one before it. A frame whose second is below the last one's (a jump back, a video played again) starts the
counter again, for the output and for what was added; any drop in the second restarts it, however small (a jump back by one
frame does), and the frame that restarts it is the first of the new run, so the swing that the jump itself made is not counted.

**What is counted as added.** The rule is: a swing of the output is added when the input made no swing in the same direction
in that block at that frame. It is a rule about swings at frames, not about flashes, and it counts on the side of too much.
Where the input and the output cross the threshold at the same frame in the same direction, nothing is added: a hard step made
larger is not counted. Where they do not, every swing of the output is counted as added, even if the input flashed in just the
same way. Two cases are pinned in `flash-counter.test.mjs` as they are now: a smooth flash in the input made steeper by the
effect (an input that ramps from 0.2 to 0.35 and back 4 times a second over ramps of 3 frames, an output of the same curve 3
times steeper: all 24 swings of the output counted as added, since the output crosses the threshold at other frames than the
input does) and a flash delayed by a frame, as a trail delays it (23 of 23 counted as added). A guard built on this count may
therefore act on a flash that the visitor's own video already had. An effect that makes a flash in the input larger, without
changing the frame at which it crosses, is not counted.

**Two things for the guard.** A redraw while paused is counted as a frame at the second of the frame on show, and a frame at
that second never leaves the window while the video stays paused: a slider moved back and forth while paused makes swings that
all stay in one window, and can trip a guard that reads this count. And the counter has no memory of a window before a restart,
so the count falls to nothing at a jump back.

## The flash guard

The page softens what it draws when what it draws is flashing (WB-10). The guard is the page's stand-in for the rule that a
render is counted before a person sees it: the page cannot count a video's whole clip first, because it draws each frame as it
plays. It is in `lib/guard.js` (the state, in numbers only), `lib/render.js` (the blend), `lib/api.js` (`clip`) and `app.js`
(the words). It acts on the count of the section above, which is the Python's first try and has not been checked against an
established flash tester: the guard is as good as that count, and it does not look for saturated red. Every figure below is
guessed: the orchestrator's answers to WB-08 and WB-10's order set them, and nobody has rated them.

**What it turns down.** `d` runs from 1 to 0. What is drawn is the input frame mixed with the render by `d`: `input + d * (render -
input)` on the sRGB numbers of each channel, the render clamped to 0 to 1 as the page clamps it, as one last pass in
`Session.frame(..., { damp: d })`. The blended picture is what the canvas shows, what "Save picture" saves and what the output's
blocks are taken from; the input's blocks are the frame's own. With `d` at 1 the pass is not run, so nothing drawn differs from a page
without the guard, bit for bit. It is a blend toward the input and not a lowering of the intensity, because the intensity does
nothing to a single effect picked with no profile, and nothing to a slider the visitor moved (an override holds its value at every
intensity). So it turns down a profile, a single effect and a moved slider alike. The sliders and their numbers show the
settings, not the damped picture. A frame is drawn with the `d` that the figures up to the frame before it set, and
`data-damp` on the canvas holds the `d` it was drawn with.

**Its clock.** `d` moves in the frames' own seconds, by the step from the last new frame, held to 0.5 seconds (frames the page
skipped make large steps). The step is 0 for the first new frame after a jump of the position slider and after the second goes
back, and at the start. A redraw (`repeat`) is counted, as the counter counts it, and moves `d` by
nothing; only a new frame can act. So while the video is paused the guard holds `d`, and a slider moved back and forth on a
paused frame, or on the sample picture, is not damped. A picture the visitor chose plays (WB-66), and the guard acts on it as on a
video. Nothing softens a slider that is moved while nothing plays, and that is
decided (the orchestrator, 2026-12-02, on WB-08's point 6): a paused frame shows one picture, and a person moving a slider
back and forth by hand is the cause of what they see. (A window that a paused stretch filled with redraws can make the first new frame
after it act.) The counter is given the guard's own clock (the sum of the held steps) and not the frame's second. The clock never goes back
and a jump does not move it, so a jump of the position slider, forward or back, neither empties nor restarts the window: the
frames on either side of a jump are counted as if one followed the other, which counts on the side of too much. (Round 1 of
WB-10 started the counter again at each jump. A visitor dragging the slider, with a move every few drawn frames, then kept the
window near empty and the guard never acted: 4 flashes a second with forward moves of 0.5 seconds counted 4.0 with no act.) A jump
keeps `d`, the stay and the acts, and the first new frame after it has a step of 0. A time that is no time (NaN, negative, not a
number) is refused by `Guard.begin` before anything moves.

**When it acts.** On each new frame, from the counter's window figures for the output and the input over the last second:

- the line is met when a quarter of any one window of the output has made 2 or more flashes in the last second and the output's
  worst window is above the input's own worst window over the same second (`output.worstArea >= ACT_FLASHES` and
  `output.worstArea > input.worstArea`, 2, FL-05): one below the 3 that the Python's `over` refuses a render for, and the command
  line's comparison of output and input. An effect that flashes in a part of the frame as large as a quarter of a window (9
  blocks of 576) is softened; one block, or 8, flashing alone are not. A video that flashes by itself, drawn a frame late or
  moved a few blocks, does not meet the line: its worst window is the input's (before, the guard read what was added block by
  block, and each block of such a video looked added). Before FL-05 any one block at 2 flashes met the line, and the guard
  tripped on grain; round 1 of WB-10 acted only on the share of all the blocks: 8 flashes a second over 24 percent of the blocks
  was never softened;
- an act is the change from being up (`d` is 1) or climbing to falling: the line met on a new frame while `d` is 1 or climbing.
  The line met while `d` is falling or at 0 is not an act;
- acting, `d` falls in a straight line to 0 over 0.1 seconds of frame time (3 frames at 30 a second; round 1 had 0.25 seconds,
  which did not hold sources of 10 flashes a second and over);
- it lets go when, for 1 second of frame time, the output's worst window has made under 1 flash (`CALM_BELOW`) or no more
  than the input's; then `d` climbs in a
  straight line to 1 over 2 seconds of frame time. An act during the climb starts a fall from where `d` is;
- its own fall and climb are drawn frames like any other, and are counted.

**Three times in a minute.** The guard keeps a clock of drawn time, the sum of the steps of new frames, which a jump does not
move. Three acts within 60 seconds of that clock keep `d` at 0, and the page says so in words with the button "Try the effects
again" (`#guard-retry`). The button lets `d` climb from the next new frame and forgets the acts. It does not empty the counter's
window: pressed within a second of the last swing, the line is still met, and the first new frame acts again (the acts then
number 1). A new video, picture, profile or effect starts the guard afresh: `d` 1, no stay, no acts.

**The video's own flashing.** When the input itself reaches the line (2 flashes in a quarter of the blocks, in `window.input`),
the page shows `#video-flash-note` beside the picture: the video itself flashes, and it is drawn as it is. The guard still acts
when the output's worst window is above the input's, and its words (`#guard-note`) say that the picture was flashing, never that
the effects made it. A video that
flashes by itself with nothing acting is drawn unchanged and the guard stays at 1.

**Where the words are.** `#guard-note` (with the button) and `#video-flash-note` are in the picture's stage, under the canvas, so
that on a phone they are in the held top part with the picture. They show while `d` is below 1, and while the video itself
flashes. The tick box for effects marked `flicker` stays as it is, beside the guard.

**The flash notice and its two modes (FL-07).** The owner's word of 2026-12-04: flashing is warned of, not capped. A visitor
who has not answered before meets a notice over the picture (`#flash-notice`): "This can flash", two sentences (the pictures here
can flash and flicker; with photosensitive epilepsy, or unsure, choose reduced flashing) and two buttons of one size, "Show as
made" (`#flash-made`) and "Reduce flashing" (`#flash-reduce`). Until it is answered the picture behind it is the input as it is
(`renderer.showInput`, counted in `data-unanswered` on the canvas and not in `data-draws`), no frame goes through the effects or the
guard, a video stays paused (Play and the space key do nothing) and no other key of the page's acts. Where the device asks for
reduced motion (`prefers-reduced-motion: reduce`) "Reduce flashing" has the focus and Escape answers it; otherwise the heading has
the focus and Escape leaves the notice up. The answer is kept in this browser's `localStorage` under `sensorium.flashing` (`made`
or `reduce`), beside what WB-31 keeps, and the notice is not shown again; where storage is blocked it is asked each visit. A list,
"Flashing" (`#flash-mode`), shows the answer once it is given and changes it. `#app` carries `data-flash-mode`.

**When the notice shows (PF-05).** It is up from the first paint, over the opening video's first frame, before the page's modules have come:
`first.js` shows it, with the focus and the Escape key it has always had. An answer given before the page can act is kept. The notice goes, the plain
picture stands, the line "Getting the effects ready." shows in the bar on the picture, and the video plays as soon as the page can play it, with no second
press. Where `app.js` or a module of it does not come, all but the page's top goes and a line says that the page could not start, whether the notice was
answered or not. What cannot be used yet is dim and lights up as it can. `web/tests/first-paint.test.mjs` holds this.

- **"Reduce flashing"** is the guard of this section, as it was before FL-07.
- **"Show as made"** draws the profile as it is tuned: the guard (`Guard.setOff(true)`) draws every frame with `d` 1, decides
  nothing and shows none of its words or its button. The counter goes on counting, and the note that the video itself flashes
  still shows. Back to "Reduce flashing", the guard starts afresh (`d` 1, no stay, no acts, a new counter) and acts from the next
  frame. The mode is kept through a new video, profile or effect.

The mode replaced WB-26's tick box, "Don't turn the effects down when the picture flashes." (`#guard-off`), which was off at every
load and never kept. The box for effects marked `flicker` (`#flash-ok`) stays as it was: no effect of `effects.json` is so marked
now, and the box is still asked each visit. `web/tests/flash-notice.test.mjs` holds the notice, and `web/tests/guard-opt-in.test.mjs`
the two modes on a flashing video.

**`clip`.** `clip(profile, { guard: true })` runs the same guard on its frames and turns `blocks` on; each frame's ImageData then
has `damp`, the `d` it was drawn with, beside `blocks`, and `clip.guard` is the guard (`acts`, `stay`, `retry()`). It is off by
default so that `clip` stays the reference path. `Session.frame` takes `damp` (default 1).

**What it holds, measured.** A made-up effect (`web/tests/guardtools.mjs`) multiplies a flat grey of 0.5 by 0.5 and by 1 in turn,
a square wave in the frame's seconds (a swing of about 0.16 of luminance), 10 seconds at 30 frames a second, counted by
`sensorium.flash.count` on the block luminance the page returned (`docs/reports/WB-10.md` has the tables):

| Flashes a second | Without the guard | With it |
|---|---|---|
| 2 | 2 | 2.5 |
| 4 | 4 | 2.5 |
| 8 | 8 | 2.5 |
| 10 | 10 | 2.5 |
| 15 (the most a clip of 30 frames a second carries) | 15 | 2.5 |

The guard acts after the first swings have been drawn, so the count of a clip of a source over the line is never under about 2.5:
it keeps the rate under the limit, it does not make one swing impossible. The figures are for this one effect, at its darkest
setting, on a flat grey, in 10 seconds of drawn time. A source that is not a square wave, or that swings more, can differ. The
fall over 0.1 seconds is a step of 3 frames in the picture at each act.

**What it does not do.** It does not count saturated red. It does not act on a flash the effects make larger, or on a flashing
video the effects make flash in other places, without raising the output's worst window above the input's. It misses fine
patterns (above, "The area"). It does not look at a picture drawn alone, as the sample picture is and a photo that waits for Play (nothing has a time to flash in), nor at a saved picture, and
it does not soften a paused frame or a slider moved by hand while nothing plays. It does not count what a screen shows, only the page's own pixels. A saved video is
drawn without it, and counted whole before it is offered ([saving.md](saving.md), "Saving a video").
