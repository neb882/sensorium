# FX-26: the room leans and stretches, and vision stutters (two ketamine staples)

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `fx-26-perspective-and-stutter`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model
at high effort). Python and the page together.

**Why.** `docs/EFFECTS.md` lists `perspective-distortion` and `frame-rate-suppression` as dissociative effects, and
neither is built. Reply 032 (`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part A, gap 9, and
effect 9.2) measured one maker's ketamine room: after a minute of stillness the far wall stretches downward by
12.4% about a line near a quarter of the height from the top, and its corner sways sideways by about 0.017 of the
width, once every 7 to 20 seconds. `ketamine-6.json` can only zoom about the centre.

## Do

1. **`sensorium/effects/perspective_distortion.py`,** name `perspective-distortion`, title "The room leans and
   stretches". One homography of the frame, read with `sensorium/warp.py` in linear light, mirrored at the edges.
   It holds no state and does not move by itself: a profile's waves make it breathe, as `double-vision`'s copies
   wander by waves alone (`tests/test_double_vision_wander.py`).
   - `stretch`, -0.15 to 0.15, default 0, a strength: the picture's height grows by this share about a level line.
   - `anchor`, 0 to 1, default 0.25: where that line is, as a part of the height from the top.
   - `lean`, -0.03 to 0.03, default 0, a strength: the top edge moves sideways by this part of the width against the
     bottom edge, a shear.
   - `keystone`, -0.1 to 0.1, default 0, a strength: the top edge is narrower than the bottom by this share (wider
     below 0), as a wall seen from below.
   At all-zero strengths it returns the very array. Two sizes of frame give the same picture as parts of the frame.
2. **`sensorium/effects/frame_rate_suppression.py`,** name `frame-rate-suppression`, title "Vision stutters". Each
   frame shown is held for a while and the frames in between are dropped, like stop-motion.
   - `hold`, 0 to 0.5 seconds, default 0, the strength: how long a shown frame is held. At 0 every frame is shown.
   - `uneven`, 0 to 1, default 0: each hold is longer or shorter by up to this share, from the effect's seed and the
     hold's number, so the stutter does not beat evenly.
   It keeps the held frame and the time it was taken as memory for one render, as `tracers` keeps its copies: a
   time that goes back, or a jump, starts again; a still picture and a redraw are left as they are. Everything is a
   function of the frames' seconds, never of their count.
3. **The page's versions,** held to the Python within 2 levels: the first through its test profile on both pictures
   at three intensities and on odd and thin shapes; the second through the frames of a clip (the disc), each frame
   at its own seconds, as the page's tracers tests do.
4. **Test profiles and their hashes,** after looking at the frames.
5. **A draft,** `docs/drafts/ketamine-7.json`: `ketamine-6.json` with `perspective-distortion` first (`stretch`
   from 0 at intensity 0.4 to 0.12 at 1, with a wave of period 12 seconds and depth 0.04 at 1; `lean` with a wave of
   period 9 seconds and depth 0.017 at 1, its curve 0) and `frame-rate-suppression` last (`hold` from 0 at intensity
   0.5 to 0.12 at 1, `uneven` 0.5). A row in `docs/drafts/README.md`.

## Checks (few)

- Both unchanged at their defaults, repeatable and in range: `tests/test_effects.py` finds them.
- `perspective-distortion`: a dot on the anchor line stays on it with `stretch` alone; a dot at the bottom moves
  down by `stretch` times its distance from the line; `lean` moves the top row by `lean` times the width and leaves
  the bottom row; a flat frame stays flat.
- `frame-rate-suppression`: at `hold` 0.25 on a clip at 24 and at 30 frames a second, shown frames change about 4
  times a second, and every output frame is an input frame byte for byte; a time that goes back starts again.
- Flashing: each at the top of its ranges over 96 frames of the photograph pan (`pan()` in
  `tests/test_visual_acuity_enhancement.py`), and `perspective-distortion` with a wave of period 2 seconds on every
  strength: no block flashes more than the pan's own worst block plus 1, and under 2.5. Break the stutter's reset
  (hold the first frame for ever after a jump back) and see its test fail.
- CI runs the whole suite; run the tests of what you touched and the quick ones before a commit.

## Look

`/home/user/sensorium/out/fx26/room.mp4`: the pan (`/home/user/sensorium/out/lack/pan.mp4`) through
`ketamine-6.json` and `ketamine-7.json` side by side at intensity 1, counted with `uv run sensorium flash`. Give its
path and count in the report and in your final message.

## Report

`docs/reports/FX-26.md`, short. Rows in `docs/EFFECTS.md`, `web/README.md`, `docs/TESTS.md`, `SETTINGS` entries in
`tools/readme_pictures.py` and the grid made again.
