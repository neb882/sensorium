# FX-55: surface effects that stick to the scene, dim on a fast move and come back at rest

> **Status 2026-12-07:** written by the main session from the second model's reply 051. Not yet read. Branch `fx-55`,
> from the session branch once FX-51 is merged into it (the main session names the commit when it starts the builder).
> For a builder on the page. Page tests only. A report file is not needed: the last message is the record.

## Why

The owner's first pick of 2026-12-06 is that effects stick to the scene, first in motion and then in depth. This order
is the motion half. Depth is a later order.

The second model watched six works in which the camera moves while an effect is on screen (reply 051,
`docs/REFERENCES.md`, "Effects while the camera moves, and with depth"). Its figures are its own readings by eye, and
nobody here has checked them:

- **Patterns on surfaces stick to them.** On slow sway, tilts and walks, they slip less than 0.01 to 0.02 of the width
  against the surface over 2 to 8 seconds.
- **On a fast move they dim or go, and come back when the camera settles.** Curls dimmed by 60 to 80 percent on pans of
  about 0.24 to 0.5 widths a second. Droops stopped on pans of 0.3 widths a second and more and grew back on the new
  surface. A floor lattice dimmed by 30 to 55 percent on tilts of about 0.1 heights a second and sharpened at rest.
- **What belongs to the eye stays on the screen:** colour, contrast, the dark edge, blur, noise, fringes and stepped
  copies.

It then drew our psilocybin and LSD drafts over a drone clip. `symmetrical-texture-repetition`, `drifting` and the
ripples of `environmental-patterning` stay on the screen while the slope slides under them: trunks slide through fixed
mirrored cells and snake through fixed waves, as through wavy glass.

## What the code does today

- `web/lib/follow.js` (FX-45) works out how far the scene has moved on the screen: one shift of the whole picture from
  frame to frame, summed over a run. `createFollow(gpu).at(input, width, height, info)` returns `{ x, y }` in pixels
  since the run's first frame (x to the right, y down; a camera that pans right moves the scene left). It reads back a
  small picture once a frame. Four page effects each make their own: `apparitions`, `long-shadows`, `transformations`
  and `twitches`. Its tests are `web/tests/follow.test.mjs`, with moving windows of the forest picture from
  `web/tests/followtools.mjs`.
- `web/effects/symmetrical-texture-repetition.js` places its cells on a grid in screen pixels (`gl_FragCoord`) and
  weighs them up toward the frame's edges (`outward`).
- `web/effects/drifting.js` reads its flow from a lattice surface at screen pixels, moved along by time (`stepOf`), and
  fades it in from the frame's edges (`reach`).
- `web/effects/environmental-patterning.js` draws ridges on the level lines of the picture's own lightness, moved by
  `speed * seconds`, with a tint. The level lines move with the picture. The reply saw its ripples stay on the screen,
  so some part of it is placed in screen pixels. Find which part, and say what you found in your last message.
- All three are Python effects too, with hashes and a page check against the Python render of one picture. The Python
  draws them on the screen, and this order does not change the Python. The owner's word of 2026-12-04 lets the page go
  its own way here ("I'm not too worried about the python pipeline").
- FX-51 (`web/lib/settle.js`) lets the whole view build at rest and fall back on a move. Its measure of a move is `q`,
  from the change of the input's blocks from frame to frame. A hand-held shake of 2 pixels a frame counts as much as a
  pan, so a camera held still by hand keeps the view knocked back. Its `LO` and `HI` are in that measure.

## The rules for every change

- Intensity 0 is the input unchanged, whatever the camera does.
- **One picture is drawn as today.** On a run's first frame, on a still picture and wherever the scene has not moved,
  the three effects give the same pixels as before this order. The page's checks against the Python pass unchanged.
- Within the page, the same frames, values, seeds and version give the same pixels, and a redraw (`info.repeat`) gives
  the same pixels as the frame drawn before it.
- Every new figure is guessed from reply 051 (and reply 048 for how fast things come back). Mark each in the code's
  comments and in `web/README.md`'s rows for the three effects.

## The changes

1. **One follow for the run, in `Session` (`web/lib/render.js`).**
   - The session makes one follow when any effect in its list says it wants one (a `follows: true` on the module) or
     when the caller asks (`frame(..., { follow: true })`).
   - It feeds the follow every frame of the run, the frame's input, whether the effects are on or off.
   - It gives each effect `info.moved = { x, y, speed }`, and returns the same as `out.moved`.
   - `speed` is how fast the scene moves, in frame heights a second. Work it out as the distance between this frame's
     `{ x, y }` and the follow's answer about 0.5 seconds earlier (`SPAN`), divided by the seconds between the two
     frames and by the height. Use the earliest kept answer if the run is younger than that, and 0 on the run's
     first frame. Because it measures the scene's net travel, a shake back and forth adds up to almost nothing, and a
     pan does not. Clear the kept answers wherever the follow takes a step of 0 for a frame out of order or for a cut.
   - The four effects that keep their own follow keep it. Moving them onto this one is a later order.
2. **Stick.** In `symmetrical-texture-repetition`, `drifting` and `environmental-patterning`, read every field that
   says where the pattern is at the scene's point, not the screen's: the screen pixel less `info.moved`. That covers
   the cells and their centres, the flow's lattice, and the part of the patterning that the reply saw stay put. The
   picture is still read where the effect reads it, so a mirrored read or a carried read lands on the screen pixel
   that now shows that point of the scene.
   - These stay on the screen, since they belong to the eye: `outward`'s weight from the frame's middle, `reach`'s fade
     from the frame's edges, and the mirroring at the frame's edges.
   - Each of the three modules says `follows: true`.
3. **Dim on a fast move, and come back at rest.**
   - For each of the three effects, the session mixes the effect's output back toward its input: `input + keep *
     (output - input)`, with `keep = 1 - MOST * d`.
   - `d` goes toward `clamp((speed - LO) / (HI - LO), 0, 1)`, rising by at most `1 / TAKE` a second and falling by at
     most `1 / BACK` a second. It starts at 0 for a run and is unchanged on a redraw.
   - Where `keep` is 1, draw no extra pass, so that one picture is drawn as today.
   - The figures (all guessed):

     | Constant | Value | From |
     | --- | --- | --- |
     | `LO` | 0.02 heights a second | reply 051: slow sway sticks and does not dim |
     | `HI` | 0.25 heights a second | reply 051: pans of 0.24 widths a second and more dim curls by 60 to 80 percent |
     | `MOST` | 0.75 | with FX-51's floor of 0.8 a whole move leaves 0.2, a dimming of 80 percent |
     | `TAKE` | 0.5 seconds | reply 051: droops stop outright on a fast pan |
     | `BACK` | 2 seconds | reply 048, part A.4: what a move knocks back builds again over seconds |
4. **FX-51 takes its move from the follow.** In `web/lib/settle.js`, `q` becomes `clamp((speed - LO) / (HI - LO), 0,
   1)` with the same `LO` and `HI` as change 3, from `out.moved.speed`. Remove the block measure (`motion`, `logGrid`
   and the old `LO` and `HI`). Every caller of the settle (`web/app.js`, `web/lib/save-video.js` and
   `web/lib/api.js`'s `clip` with `settle`) asks the session for the follow when the profile has a `settle`. In
   `docs/PROFILES.md`, replace the sentence that says a hand-held shake counts as a move.

Not in this order: depth; `colour-shifting`'s patches (reply 051 saw them stay on the screen); fading a thing as the
camera nears it; the four other followers; the Python; any profile's values.

## Checks

Use the moving windows of `web/tests/followtools.mjs` for every moving clip, at 24 frames a second, with each effect
alone in a profile at values that show it plainly. Put a value that varies over time (`drifting`'s `speed`, the
patterning's `speed`) at 0 for checks 2 and 3, and name the values in the test. Each test that guards intensity 0 or
repeatability must fail when the code it covers is broken: break it, see it fail, restore it, and run with
`PYTHONDONTWRITEBYTECODE=1`.

1. **One picture as today:** the page's checks of the three effects against the Python pass unchanged
   (`web/tests/symmetry.test.mjs`, `web/tests/drifting.test.mjs`, `web/tests/patterning.test.mjs` and any other that
   draws them). A new test: a run of 12 frames of one window that does not move gives, frame for frame, the same
   pixels as the same run with the session's follow taken away.
2. **Stick:** for each of the three, the window moves by (2, 1) pixels a frame for 24 frames (well under `LO`'s speed
   at 540 rows high, so nothing dims). Take the effect's change, `output - input`, on frame 0 and on frame 23. Shift
   frame 23's change back by `out.moved` and compare it with frame 0's over the middle half of the frame. The
   correlation is at least 0.9, and with change 2 taken out it is at most 0.6. Measure both first and set the bounds
   from what you measure, with room. Give the figures in your last message.
3. **Dim and back:** for `symmetrical-texture-repetition`, 1 second still, 1 second panning at 0.4 heights a second,
   then 4 seconds still. The mean of `|output - input|` over the frame:
   - at the end of the pan is at most 0.35 of its mean over the first second;
   - 3 seconds after the pan stops is at least 0.9 of it.
   A run with a shake of up to 2 pixels a frame at random (seeded) in place of the pan keeps at least 0.9 of it
   throughout.
4. **Intensity 0** is the input unchanged on a panning run, for a profile of the three.
5. **A redraw** gives the same pixels as the frame before it on a panning run, and two runs of the same frames give
   the same pixels.
6. **FX-51:** its checks in `web/tests/settle.test.mjs` and `web/tests/settle-page.test.mjs` move onto the follow's
   speed and pass. A new one: from `rest` 0, 4 seconds of a 2-pixel shake let `rest` climb as it does on a still view,
   within 0.05.

Breaks to try, each of which must fail a test: no shift in change 2 (check 2); `MOST` 0 (check 3); `speed` worked out
from the frame-to-frame step without the 0.5-second span (check 3's shake or check 6); `keep` applied at intensity 0
(check 4).

**Look** (for the main session; you need only make them): with `tools/page_clip.mjs`, the psilocybin and LSD drafts at
0.7 over a clip whose camera moves. Use the CC0 drone clip of the burnt slope if you can fetch it
(<https://archive.org/details/postfire15years>, the first 20 seconds) or else a panning run of the forest windows made
into a video. Make one clip before this order and one after, with the clip and the drafts unchanged, and join them
side by side. Give the page flash count of each.

## Documents

- `web/README.md`: the rows of the three effects say they stick to the scene in the page and dim on a fast move, with
  the figures and their standing; the Python draws them on the screen.
- `docs/EFFECTS.md`: one line each to the same effect.
- `docs/TESTS.md`: the rows of the test files you change or add.
- `docs/PROFILES.md`: the settle's measure of a move.
