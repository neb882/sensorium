# FX-55: surface effects that stick to the scene, dim on a fast move and come back at rest

> **Status 2026-12-07:** written by the main session from the second model's reply 051, then read by `sn-reader` and
> its twelve findings written in. Ready. Branch `fx-55`, from the session branch once FX-51 is merged into it (the main
> session names the commit when it starts the builder). For a builder on the page. Page tests only. A report file is
> not needed: the last message is the record.

## Why

The owner's first pick of 2026-12-06 is that effects stick to the scene, first in motion and then in depth. This order
is the motion half. Depth is a later order.

The second model watched six works in which the camera moves while an effect is on screen (reply 051,
`docs/REFERENCES.md`, "Effects while the camera moves, and with depth"). Its figures are its own readings by eye, and
nobody here has checked them:

- **Patterns on surfaces stick to them.** On slow sway, tilts and walks, they slip less than 0.01 to 0.02 of the width
  against the surface over 2 to 8 seconds.
- **On a fast move they dim or go, and come back when the camera settles.** Curls dimmed by 60 to 80 percent on pans
  of about 0.24 to 0.5 widths a second (0.43 to 0.89 heights a second at 16 by 9). Droops stopped on pans of 0.3 widths
  a second and more and grew back on the new surface. A floor lattice dimmed by 30 to 55 percent on tilts of about 0.1
  heights a second and sharpened at rest.
- **What belongs to the eye stays on the screen:** colour, contrast, the dark edge, blur, noise, fringes and stepped
  copies.

It then drew our psilocybin and LSD drafts over a drone clip. `symmetrical-texture-repetition` and `drifting` stay on
the screen while the slope slides under them: trunks slide through fixed mirrored cells and snake through fixed waves,
as through wavy glass. It saw the ripples of `environmental-patterning` stay on the screen too. The reader of this
order found that the patterning places nothing by pixel: its ridges are level lines of the picture's own blurred
lightness, which already move with the scene. What the reply saw is most likely the ridges' own creep (`speed`) or the
lightness changing under the moving camera. So the patterning is dimmed here but not moved.

## What the code does today

- `web/lib/follow.js` (FX-45) works out how far the scene has moved on the screen: one shift of the whole picture from
  frame to frame, summed over a run. `createFollow(gpu).at(input, width, height, info)` returns `{ x, y }` in pixels
  since the run's first frame (x to the right, y down; a camera that pans right moves the scene left). Its step is 0 on
  a run's first frame, on a frame out of order (an index that is not the last plus 1, a time behind the last or more
  than `MAX_GAP` after it) and on a cut. It reads back a small picture once a frame. Four page effects each make their
  own: `apparitions`, `long-shadows`, `transformations` and `twitches`. Its tests are `web/tests/follow.test.mjs`, with
  moving windows of the forest picture (960 by 540) from `web/tests/followtools.mjs`.
- `web/effects/symmetrical-texture-repetition.js` places its cells on a grid in screen pixels (`gl_FragCoord`, whose y
  is the picture's row from the top, as the follow's is), gates them by the picture's roughness, and weighs them up
  toward the frame's edges (`outward`).
- `web/effects/drifting.js` reads its flow from a lattice surface at screen pixels (`flowAt(point)`), moved along by
  time (`stepOf`), and fades it in from the frame's edges (`edgeWeight(point)`, `reach`). A pass finds the longest
  stroke from the same flow (`LONGEST_FRAGMENT`, through the shared `FLOW_GLSL`).
- `web/effects/environmental-patterning.js`: ridges on the level lines of the picture's blurred lightness, moved by
  `speed * seconds`. Nothing in it is placed by pixel.
- `web/lib/render.js`'s `Session.frame` returns early when every effect is off (about line 349), calling `observe` on
  each. `chain` runs each effect's `apply` and releases its input after (about line 284).
- `web/lib/api.js`'s `clip` returns the drawn `ImageData` with `blocks` and `damp` beside it, not the follow.
- All three effects are Python effects too, with hashes and a page check against the Python render of one picture. The
  Python draws them on the screen, and this order does not change the Python (the owner's word of 2026-12-04: "I'm not
  too worried about the python pipeline").
- FX-51 (`web/lib/settle.js`) lets the whole view build at rest and fall back on a move. Its measure of a move is `q`,
  from the change of the input's blocks from frame to frame (`motion`, `logGrid`, its own `LO` and `HI`). A hand-held
  shake counts as much as a pan.

## The rules for every change

- Intensity 0 is the input unchanged, whatever the camera does.
- **One picture is drawn as today.** On a run's first frame, on a still picture and wherever the scene has not moved
  and `d` (change 3) is 0, the three effects give the same pixels as before this order. The page's checks against the
  Python pass unchanged.
- Within the page, the same frames, values, seeds and version give the same pixels, and a redraw (`info.repeat`) gives
  the same pixels as the frame drawn before it.
- Every new figure is guessed from reply 051 (and reply 048 for how fast things come back). Mark each so in the code's
  comments and in `web/README.md`'s rows for the three effects.

## The changes

1. **One follow for the run, in `Session` (`web/lib/render.js`).**
   - The session makes one follow when any effect in its list has `follows: true` or `dims: true` on its module, or
     when the caller asks (`frame(..., { follow: true })`). The closed list's session makes none.
   - It feeds the follow every new frame of the run, the frame's input, before the early return for a frame whose
     effects are all off, so that the total is right when an effect comes on.
   - It gives each effect `info.moved = { x, y, speed }`, and returns the same as `out.moved`, the early return
     included. An effect given no `info.moved` reads it as `{ x: 0, y: 0, speed: 0 }`.
   - `speed` is how fast the scene moves, in frame heights a second: the distance between this frame's `{ x, y }` and
     the kept answer about 0.5 seconds earlier (`SPAN`), divided by the seconds between the two frames and by the
     height. Use the earliest kept answer if fewer than 0.5 seconds are kept, and 0 on the run's first frame. A shake
     back and forth adds up to almost nothing over the span; a pan does not.
   - The session clears its kept answers where the follow would take a step of 0 for a frame out of order. Apply the
     follow's own condition for it (export `MAX_GAP` from `follow.js`); do not add a field to the follow's step (its
     tests compare the step whole). After a cut, keep the kept answers: the step is 0 and the total is right.
   - A redraw returns the frame before's `moved` and keeps nothing new.
   - The four effects that keep their own follow keep it. Moving them onto this one is a later order.
2. **Stick,** in `symmetrical-texture-repetition` and `drifting` (each module says `follows: true`):
   - Symmetry: find the cell and its centre at the scene's point, the screen pixel less `info.moved`, and put the
     folded read back on the screen by adding `info.moved` to it. The gate, `outward`'s weight and the mirroring at the
     frame's edges stay on the screen.
   - Drifting: `flowAt` takes the scene's point; `edgeWeight` (`reach`) keeps the screen pixel. Shift the longest-stroke
     pass the same way, so that the count of reads is worked out on the field that is drawn.
   - `environmental-patterning` is not moved. Changing its phase is a later order.
3. **Dim on a fast move, and come back at rest,** for the three effects (each module says `dims: true`; the
   patterning says it without `follows`):
   - The session keeps one `d` a run. On every new frame (never on a redraw), whether or not an effect is on, `d` goes
     toward `moving(speed) = clamp((speed - LO) / (HI - LO), 0, 1)`, rising by at most `dt / TAKE` and falling by at
     most `dt / BACK`, with `dt` the seconds since the last new frame, never under 0. It starts at 0 and is kept over a
     frame out of order and a cut (the speed is then 0, so it falls back).
   - After a dimmed effect's `apply`, the session mixes its output back toward its input, `input + keep * (output -
     input)` with `keep = 1 - MOST * d`, in a new pass like the renderer's blend, inside `chain` before the input is
     released. Where `keep` is 1 it draws no extra pass.
   - `LO`, `HI` and `moving` live in `web/lib/follow.js` and are exported, for the session and the settle alike.
   - The figures (all guessed):

     | Constant | Value | From |
     | --- | --- | --- |
     | `SPAN` | 0.5 seconds | long enough that a shake of a few frames adds up to nothing |
     | `LO` | 0.02 heights a second | reply 051: slow sway sticks and does not dim |
     | `HI` | 0.25 heights a second | reply 051's pans of 0.43 to 0.89 heights a second dim curls by 60 to 80 percent. With FX-51's fall to its floor of 0.8, a tilt of 0.1 heights a second leaves about 0.6 (a dimming of 40 percent, against the reply's 30 to 55) and a fast pan 0.2 |
     | `MOST` | 0.75 | with FX-51's floor of 0.8 a whole move leaves 0.2, a dimming of 80 percent |
     | `TAKE` | 0.5 seconds | reply 051: droops stop outright on a fast pan |
     | `BACK` | 2 seconds | reply 048, part A.4: what a move knocks back builds again over seconds |
4. **FX-51 takes its move from the follow.**
   - In `web/lib/settle.js`, `q` becomes `moving(speed)` from `out.moved.speed`, and `step` takes `{ seconds, speed,
     cut, opened }`. Remove the block measure (`motion`, `logGrid`, its own `LO`, `HI` and `DARK`) and the tests of it,
     the dark-room test among them.
   - A cut (the follow's step says `cut`; pass it out as `out.moved.cut`) leaves `rest` at `BLINK_KEEPS` times itself,
     as a blink does, so that a cut to a new scene still knocks the view back.
   - A zoom and a walk forward give a speed of about 0 from one shift of the whole picture, so they no longer knock the
     view back. That is accepted until the follow sees more than a shift.
   - Every caller of the settle (`web/app.js`, `web/lib/save-video.js` and `web/lib/api.js`'s `clip` with `settle`) asks
     the session for the follow when the profile has a `settle`.
   - In `docs/PROFILES.md`, replace the sentence that says a hand-held shake counts as a move.
5. **`clip` returns the follow:** in `web/lib/api.js`, the drawn `ImageData` carries `moved` (`drawn.moved =
   out.moved`) beside `blocks` and `damp`.

Not in this order: depth; the patterning's phase; `colour-shifting`'s patches (reply 051 saw them stay on the screen);
fading a thing as the camera nears it; the four other followers; the Python; any profile's values.

## Checks

Use the moving windows of `web/tests/followtools.mjs` (960 by 540) for every moving clip, at 24 frames a second, with
each effect alone in a profile at values that show it plainly. Put a value that varies over time (`drifting`'s `speed`,
the patterning's `speed`) at 0 for checks 2 and 3, and name the values in the test. Each test that guards intensity 0 or
repeatability must fail when the code it covers is broken: break it, see it fail, restore it, and run with
`PYTHONDONTWRITEBYTECODE=1`.

1. **One picture as today:** the page's checks of the three effects against the Python pass unchanged
   (`web/tests/symmetry.test.mjs`, `web/tests/drifting.test.mjs`, `web/tests/patterning.test.mjs` and any other that
   draws them). A new test: a run of 12 frames of one window that does not move gives, frame for frame, the same pixels
   as the same run drawn with the three modules wrapped to say `follows: false` and `dims: false` (through
   `createRenderer`'s `moduleFor`).
2. **Stick,** for symmetry and drifting: the window moves by (2, 1) pixels a frame for 24 frames, about 0.1 heights a
   second, so some dimming happens; the check is of shape, not strength. Take the effect's change, `output - input`, on
   frame 0 and on frame 23. Shift frame 23's change back by its `moved` and take its correlation with frame 0's over the
   middle half of the frame (a correlation does not see a steady scale). It is at least 0.9. Then draw window 23 as the
   first frame of a new run (drawn on the screen, as today), shift its change back the same way, and take the same
   correlation: it is at most 0.6. Measure both first, set the bounds from what you measure with room, and give the
   figures in your last message.
3. **Dim and back,** for `symmetrical-texture-repetition`: 1 second still, 1 second panning at 0.4 heights a second
   (9 pixels a frame), then 4 seconds still. For each frame, compare the mean of `|output - input|` with that of the
   same window drawn as the first frame of a new run (undimmed). The ratio:
   - at the end of the pan is at most 0.4 (`keep` is 0.25 there);
   - 3 seconds after the pan stops is at least 0.9.
   A run with a jitter in place of the pan (each frame the window at a seeded random place within 2 pixels of where it
   started, at 960 by 540) keeps a ratio of at least 0.9 throughout.
4. **Intensity 0** is the input unchanged on a panning run, for a profile of the three.
5. **A redraw** gives the same pixels as the frame before it on a panning run, and two runs of the same frames give
   the same pixels.
6. **FX-51:** its checks in `web/tests/settle.test.mjs` and `web/tests/settle-page.test.mjs` move onto the follow's
   speed and pass. The speed now lags a stop by about half a second, so a bound on when the view is back is
   `build + 1` seconds, not `build + 0.5`. New: from `rest` 0, 4 seconds of the jitter of check 3 let `rest` climb as on a
   still view, within 0.05; and a cut (the forest window then the forest upside down, as `follow.test.mjs` makes a cut)
   leaves `rest` at 0.4 of itself.

Breaks to try, each of which must fail a test: no shift in change 2 (check 2); `MOST` 0 (check 3); `speed` worked out
from the frame-to-frame step without the half-second span (check 3's jitter or check 6); `d` advanced on a redraw
(check 5); the follow fed after the early return for an all-off frame (a test you add: an effect that comes on after
two seconds of a pan gets the right total).

**Look** (for the main session; you need only make them): with `tools/page_clip.mjs`, the psilocybin and LSD drafts at
0.7 over a clip whose camera moves. Use the CC0 drone clip of the burnt slope if you can fetch it
(<https://archive.org/details/postfire15years>, the first 20 seconds) or else a panning run of the forest windows made
into a video. Make one clip before this order and one after, with the clip and the drafts unchanged, and join them
side by side. Give the page flash count of each.

## Documents

- `web/README.md`: the rows of symmetry and drifting say they stick to the scene in the page; all three rows say they
  dim on a fast move, with the figures and their standing; the Python draws them on the screen and does not dim them.
- `docs/EFFECTS.md`: one line each to the same effect.
- `docs/TESTS.md`: the rows of the test files you change or add.
- `docs/PROFILES.md`: the settle's measure of a move, and that a cut knocks the view back as a blink does.
