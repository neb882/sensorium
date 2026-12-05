# FX-45: a thing put on a wall stays on the wall when the camera moves

> **Status 2026-12-04:** round 1 built on `fx-45` (`docs/reports/FX-45.md`) and reviewed. Round 2, below, is with its builder.
> **2026-12-04:** written by the main session after a look at the deliriant draft on a hand-held clip of a room. For a
> builder: it changes how a picture is computed.

**Branch:** `fx-45`, from the commit this order is on.

**Why.** A worker drew the deliriant draft on a hand-held walk through a room, dimmed and lit
(`docs/reports/look-room.md`). In `docs/reports/look-room/deliriant-dim.jpg` and its crops the shadow figure is at about
the same place of the screen at 10, 14 and 18 seconds, while the camera goes from a curtain to a painting to the wall
under it: at 14 seconds the figure stands in the middle of the painting. The spider is at the same corner of the screen
at 10 and 14 seconds. A page of `projections` is a pale rectangle that rides along beside the painting at 11, 13, 15
and 17 seconds of `deliriant-lit.jpg`. Each was given a place in the frame it first appeared in and keeps that place of
the screen (`web/effects/apparitions.js`, `places`; `web/effects/projections.js`, `place`). On a still camera that is
right. On a moving one the thing reads as stuck to the lens.

The references do not settle it: no description of videos 2 and 4 says whether their cameras move
(`docs/REFERENCES.md`). The psilocybin references say outright that a pattern "goes with" the stones as the camera
pans (described). Every figure here is a guess.

## Do

Page only. `apparitions` and `projections` are prototypes with no Python version.

1. **`web/lib/follow.js`: how far the picture has moved.** Not in `web/effects/`: a test there takes every file for an
   effect.
   - `stepBetween(before, now)`, a pure function of two small pictures of light (`{ w, h, lum }`), returns
     `{ x, y, cut }`: the one shift of the whole picture that carries `before` onto `now`, in small pixels, `x` to the
     right and `y` down. Node can test it with no browser.
     - Method: a search by whole small pixels from coarse to fine, out to 0.1 of the height a step, and then a
       refinement by the picture's own gradients (a Lucas-Kanade step or two). A parabola through the search's sums
       is not enough: a reader measured 4 to 5 pixels of error over 11 steps with it and about 1 with the gradients.
     - A part of the picture that moves on its own must not drag the answer far: weigh down the pixels that disagree.
     - `cut` is true, and the step 0, where no shift makes the two agree: the mean difference at the best shift is
       over 0.6 of the picture's own spread (its mean distance from its mean). The figure is yours to move: the test
       of a block moving the other way must not be a cut, and the test of another picture must be.
     - A picture with almost no contrast (a black title card), or under 16 small pixels either way, gives a step of 0
       and is not a cut. No answer is ever NaN, and a zero is +0.
   - `createFollow(gpu)` gives an object whose `at(input, width, height, info)` returns `{ x, y }`: how far the scene
     has moved on the screen, in pixels, since the first frame it was handed. A camera that pans right moves the
     scene left, so `x` falls.
     - The small picture is a box average of the frame's light, `round(height / 96)` pixels to a box, drawn in one
       pass and read back once a frame (`TO_LINEAR_SMALL` in `apparitions.js` is such a pass).
     - A step is 0 where it cannot be known: the first frame; a frame that is not the next one (`info.index` is not
       the last index plus 1, or `info.seconds` is behind the last frame's or more than a quarter of a second after
       it); a cut. So in live play slower than four frames a second nothing follows, which is meant.
     - A redraw (`info.repeat` true) returns what the frame returned before and keeps nothing new. A still drawn
       through `window.sensorium.render` is a first frame: 0.
     - It uses no random number. The same frames in the same order give the same answers.
2. **`apparitions`.** Its own follow, fed its own input at the top of `apply`, before any early return, and in a new
   `observe` for the frames where the effect is off (`web/lib/render.js`, `Session`).
   - Each kept place keeps the follow's answer of the frame it was found in. A thing is drawn at its place plus how
     far the scene has moved since.
   - A thing whose drawn middle is further outside the frame than its own size is not drawn, does not count toward
     the most that are drawn at once, and is left out of `others`. Its place is kept, so it comes back if the camera
     does.
   - `others` and `seen.placed` hold where things are drawn now. Each entry of `seen.placed` gains `key`, the
     thing's own name in `places`, so that a test can follow one thing from frame to frame.
3. **`projections`.** Its own follow the same way, fed in `apply` and in `observe`.
   - Each item (a page, the drawing, the wire frames) keeps the rectangle it was placed at, not held to the frame's
     edges, and the follow's answer of that frame. It is drawn at the rectangle plus how far the scene has moved
     since, and its lean (`leanOf`) is taken from where it is drawn.
   - An item that is wholly outside the frame when it is to be drawn is placed again from the current frame: the
     placing of one item is taken out of `placeAll`, called with the item's own number and the other items' drawn
     rectangles as taken, on a fresh read of the wall map. It then comes in over one second from the first frame it is
     drawn in; a redraw does not start that second again. Only `apply` places again, never `observe`.
   - The `places` the tests read holds the drawn rectangles, in the shape it has today.
   - A still camera places once, as today.
4. **Tests.** A new file for the follow, and the two effects' own files. Pictures: `docs/images/forest.png` is 640 by
   360, so make it 1920 by 1080 in the page's canvas and cut windows of 960 by 540 out of it there. A window that
   moves by `(a, b)` a frame moves the scene by `(-a, -b)`. Twelve frames are eleven steps.
   - `stepBetween` in Node: two copies of one picture give exactly `{ x: 0, y: 0, cut: false }`; a flat grey picture
     the same; another picture (the forest upside down) is a cut.
   - The follow through the page, frames 1/24 of a second apart, windows moving by (3, 1), by (12, 5) and by (30, 12)
     a frame: after twelve frames the total is within 2 pixels of the truth each way.
   - The same picture with a seeded noise of about 2 levels, 60 frames: the total stays under 1 pixel.
   - A third of the frame covered by a block that moves the other way: the total is within 3 pixels of the scene's.
   - A redraw returns the same answer. A frame out of order, and a frame 0.3 seconds after the last, give a step of 0.
     Two runs of the same frames give equal totals.
   - `apparitions` on the window moving by (12, 5), with `dark` 0 and a seed that has a figure on screen: at least
     one figure is followed, and its entry of `seen.placed`, less the scene's place, stays within 2 pixels over the
     twelve frames. On a still picture every place is what it is today.
   - `projections` on the moving window: a page's drawn rectangle the same way, and after a move that carries a page
     wholly off the frame it is placed again inside it and comes in over one second.
   - A profile with everything off still feeds the follow each frame (through `observe`).
   - The existing tests of both effects, and `web/tests/draft-deliriants.test.mjs`, pass unchanged.
5. **Words:** each effect's header and `summary`; `web/README.md` (the list of `lib/`, the rows of the two
   prototypes, and the sentence that says tracers is the one effect that holds memory and uses `info`);
   `docs/EFFECTS.md` (the two prototypes' rows: "things that follow the scene when the camera moves" leaves the list
   of what is not built; change no name in the table of effects that can flash); `docs/TESTS.md` (a new row for the
   follow's test, and the two effects' rows). Do not edit `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json`,
   `docs/LOG.md` or any profile.

Three other orders run beside this one. FX-44 changes `web/effects/geometry.js` and `web/lib/api.js`. WB-40 changes
`web/app.js`, `web/lib/save-video.js`, `web/lib/profile.js`, `web/lib/render.js` and `web/lib/sound/`. FX-46 changes
`web/effects/visual-disconnection.js`. Touch none of those files. This order relies on `Session` calling `observe`
for every frame of an effect that is off, as it does today.

## Checks

- The room clip, public domain (`docs/reports/look-room.md` has its page, licence and credit). No part of it is
  committed but frames in strips, with that credit beside them in the report:

  ```sh
  mkdir -p out/clips out/fx-45
  curl -sSL -o out/clips/room.mp4 https://archive.org/download/nps-video-eise-red-guest-room/eise-11RedRoomandPaintings_1280x720.mp4
  ffmpeg -ss 5 -t 22 -i out/clips/room.mp4 -vf "eq=gamma=0.45:saturation=0.75" -c:v libx264 -crf 12 -c:a copy out/clips/room-dim.mp4
  node tools/page_clip.mjs --profile web/profiles/deliriants-draft.json --video out/clips/room-dim.mp4 --intensity 1 --seconds 20 --rise 14 --height 540 --frames out/fx-45/frames --out out/fx-45/deliriant-dim.mp4
  ```

  The file is 15,513,791 bytes. The draw takes about 15 minutes in software. Frames are written as `%05d.png` from
  1; read the frame rate with ffprobe to find a second's frame.
- A strip of input over output at 1, 3, 5 ... 19 seconds, as `docs/reports/look-room/deliriant-dim.jpg` is laid out,
  and a second strip of the output every quarter of a second from 13 to 18 seconds. Both are committed in
  `docs/reports/FX-45/` as JPEGs under 400,000 bytes each: lower the size or the quality until they are. Look at each
  input frame used for a person and leave out any that shows one. The figures an effect draws are not people and
  stay in, as in the strips of `look-room`.
- A check that can fail: for the same clip, a table in the report of each figure, spider and page drawn between 13
  and 18 seconds, with the largest distance its drawn place moved against the scene (its place less the follow's
  total) while it was on screen. Take the places from `seen.placed` and `places` in a short script that feeds the
  clip's frames to the page.
- The follow's total over the clip's input frames, one row a second, from a short script that feeds them to
  `createFollow`, beside what the frames show the camera doing in plain words. The two effects' own totals differ
  from it, since each follows the picture as the effects before it left it. One shift cannot follow a camera that
  walks forward or turns: say in the report where a thing slips for that reason.
- The cost: 60 frames of the deliriant draft through the API's `clip().frame`, timed with `performance.now()`, on
  this branch and on the commit it left (a second worktree), one after the other in the same browser. Both figures
  and their ratio.
- The clip's flash count and loudness figures, as `page_clip.mjs` prints them. Flashing is measured and reported,
  never capped.
- Look at every picture you make. The report says what each shows, in plain words, and not whether it is plausible.
- The tests you touched, the quick tests of `CLAUDE.md`, and CI on your head.
- `docs/reports/FX-45.md`.

## Round 2: three rules get a test, and an insect is measured where it is drawn

> **2026-12-04:** written by the main session from a reviewer's breaks of round 1. For the same builder, on the same
> branch. Small. The main session read the report and looked at both strips: the figure rides up the screen beside the
> painting as the camera tilts, as ordered.

A reviewer broke round 1's code and ran its tests. No fault stops the merge. Three rules that a person would see
have no test that fails when they are broken, and one rule is not the order's.

1. **An insect is measured where it is drawn.** `apparitions.js` decides whether a thing is outside the frame from
   its place. For a figure that is its middle. An insect darts up to 0.125 of the height either side of its place
   (`poseOf`), and the margin it is given is its own size, 0.015 to 0.035 of the height. So an insect is dropped while
   its path crosses the frame, or drawn and counted while it is wholly off it. Measure every thing from the middle it
   is drawn at in this frame.
2. **A test of the rule for things off the frame** (`web/tests/apparitions.test.mjs`): on a window that moves until
   a followed figure's middle is further outside the frame than its size, the figure is not in `seen.placed`, and
   another thing can take its slot. On the window moving back, the same `key` is in `seen.placed` again within 2
   pixels of where the scene puts it. The reviewer's break (the line that skips such a thing deleted) must fail it.
3. **A test that a redraw does not start a page's second again** (`web/tests/projections.test.mjs`): after a page
   is placed again, the frame half a second later is drawn twice, the second time with `info.repeat` true. The two
   draws are the same pixels, and the frame half a second after that shows the page whole. The reviewer's break
   (`born` set on every redraw) must fail it.
4. **A test that a page leans as the wall does where it is drawn** (`web/tests/projections.test.mjs`), if one frame
   can show it: the lean of a followed page is `leanOf` of its drawn rectangle and not of the rectangle it was placed
   at. If no picture in the tests has two leans, say so in the report and leave it.
5. **The report:** a section for round 2; "the thing's centre" corrected to what the code does; and the CI result
   on the head, which round 1's report promises and does not give.

Left as they are, and said in the report: a step can reach 0.1 of the height and 1.5 small pixels more; a shift past
the reach is cut short and not marked a cut; a page with no new place reads a fresh wall map each frame; at a cut a
thing keeps its place on the screen over the new scene (the main session may order that separately).

Checks: the tests touched, the quick tests of `CLAUDE.md`, CI on your head. No new strip.
