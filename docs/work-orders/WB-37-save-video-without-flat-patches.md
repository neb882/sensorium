# WB-37: a saved video without flat patches on dim, smooth surfaces

> **Status 2026-12-04:** done. Merged into the session branch at f75a42e (CI 47271724645 green); report `docs/reports/WB-37.md`. A save is AV1 at quantizer 12 where the browser can encode it, then VP9, then VP8, each with a fixed dither under a level. The main session kept AV1 first and quantizer 12, though a busy clip comes to about 3 times VP8's size. Not tried: Firefox, Safari, and the encode time on a graphics card.
>
> **2026-12-04:** written by the main session during the night of 2026-12-04, from DR-05's finding. For a builder.

**Branch:** `wb-37`, from `ccr-3336c323-o8d9o0` at 5dd72be or later.

**Why.** A visitor's "Save video" gives a file whose smooth, dim surfaces (a wall at dusk, a grey sky) break into flat
8 by 8 patches with hard edges. The frames the page draws do not have them: the page's VP8 encode makes them.
DR-05 measured it (`docs/reports/DR-05.md`, "Where the blotches came from"). The test was a dim smooth wall drawn in code
(an 8-bit gradient, lossless, 1280 by 720), through `dph-datura-draft` at intensity 0.05, frame 25, in an 880 by 520 region
of the wall. The measure was the share of its 8 by 8 blocks whose luminance is flat to within 0.6 of a level.

| Step | Flat blocks |
|---|---|
| The frames `saveVideo` drew (lossless) | 0.00 |
| The page's WebM (VP8 at `bitrateFor`'s rate, 0.5 bits a pixel at 30 frames a second) | 0.16 |
| H.264 at CRF 12 from the lossless frames (`tools/page_clip.mjs`) | 0.02 |

The deliriant and ketamine drafts are dim by design, so their saved videos show this the most.

## Do

1. Build DR-05's measure into a browser test: save the dim wall through the page's own path and count the flat blocks of
   the decoded file. Read the file back with ffmpeg, as `web/tests/save-video.test.mjs` does. On today's code it should
   read about 0.16: say what it reads.
2. Find what brings the share down to 0.04 or less at a file size no more than twice today's for the same clip. Try, and
   report each with its share, its size and its encode time:
   - VP9 where `VideoEncoder.isConfigSupported` says yes, with VP8 kept for browsers that have no VP9 encoder;
   - VP8 with a higher bit rate;
   - a dither of under one level added to the frame before `toI420`, with the render's own seeded randomness or a fixed
     pattern, never `Math.random`, so that a save stays repeatable.
   Use one of these, or a mix, or something better you find.
3. Keep what a saved file promises today: the same frames and times, the colour tags (BT.601 at limited range, as
   `COLOUR` says), the sound, the flash count, and a file that `sensorium flash` and ffmpeg read. If the codec changes,
   `lib/webm.js` writes `V_VP9` with what a VP9 track needs. Play the file in the test browser, so that a visitor's own
   browser can be expected to play it.

## Files

`web/lib/save-video.js`, `web/lib/webm.js`, `web/tests/save-video.test.mjs`, `web/tests/savetools.mjs`, `web/README.md`
("Save video") and the row of `docs/TESTS.md`. `web/app.js` only if the page must say which codec it used.

## Checks

- The new test fails on today's code (the share over 0.04) and passes after the change. Say both readings in the report.
- `save-video.test.mjs` and the page's quick checks pass, and CI passes on your head.
- The report, `docs/reports/WB-37.md`, gives the table of what was tried, what was chosen and why, and one still each of
  the dim wall from today's file and from the new one, as JPEG, cropped to the wall, under 400,000 bytes.
