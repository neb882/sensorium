# The page

`index.html` is a page that draws a picture or a video through a profile in the visitor's browser, with WebGL 2.
Nothing is uploaded. It is plain files: no build step, no framework and no package loaded by the page. Every URL in it
is relative, so it can be served from a subfolder. The page's pixels are held to the Python renderer by the
tests in `tests/` here (below).

The output is an approximation built from people's reports. Nobody has rated it. The page gives no information
on taking anything.

## Files

| File | What it is |
|---|---|
| `index.html`, `style.css`, `app.js` | The page, its styles and its controls. |
| `effects.json` | Every effect's name, range and default, written by `uv run sensorium effects --json --output web/effects.json`. Nothing else writes it, and a test (`tests/test_web_manifest.py`) fails when it is out of date. The page defines none of these itself. |
| `sound-effects.json` | Every sound effect's name, range and default, written by `uv run sensorium effects --sound --json --output web/sound-effects.json` and by nothing else. A test (`tests/sound.test.mjs`) fails when it is not what the command prints now. |
| `lib/sound/` | The page's sound (WB-28, below, "Sound"): `guard.js` (the loudness guard), `auditory-suppression.js`, `auditory-distortion.js`, `auditory-hallucination.js`, `tinnitus.js`, `knocks.js`, `heartbeat.js`, `auditory-misinterpretation.js`, `auditory-enhancement.js`, `orbit.js`, `pulse.js` and `static.js` (the eleven sound effects, `knocks.js` and `heartbeat.js` with `modal.js`, their resonators), `render.js` (a profile's `sound` list over a clip's samples), `compose.js` (the crossfade from one track to the next, under the guard), `room.js` (the test video's quiet room), `features.js` (the features of the sound a picture parameter hears, FX-35), `live.js` (the same features of the microphone's sound, worked out live from the past only, AU-20, below, "The camera", and the room's block measures for the page's sounds in headphones, AU-21), `stream.js` (the page's own sounds for the room, made live with a guard of their own, AU-21, below, "The camera"), `worker.js` (the worker that makes the tracks and works out the features), `stream-worker.js` (the worker that makes the page's sounds for the room), `listen-worklet.js` (the module that runs in an AudioWorklet, takes the microphone's sound and posts each block's energies, and the room's measures to `stream-worker.js` while the page's sounds play), `play-worklet.js` (the module, in an AudioWorklet with no input, that plays what `stream-worker.js` made) and `player.js` (the track played in step with the video). The first nineteen use no Web Audio node, so that the tests run them in node. |
| `effects/` | One module for each effect the page can draw, named as the effect is, and `index.js` that lists them. An effect in `effects.json` with no module is "not in the page yet". |
| `prototypes.json` | The names of the page's prototypes, effects the page draws that have no Python effect yet (below, "Prototypes"). A test (`tests/test_prototypes.py`) holds it equal to the modules in `effects/` that export `prototype = true`. |
| `lib/` | `gpu.js` (programs, textures and passes), `render.js` (how a render is computed), `profile.js` (the loader's checks, including a wave's, and the values of a curve and its waves), `settings.js` (a profile with the moved sliders written in, and the link's state after `#`, below, "Keeping your settings"), `api.js` (`window.sensorium`), `prototypes.js` (the catalogue entries of the modules that are prototypes), `image.js` (a picture's raw pixels), `video.js` (a chosen video, read a frame at a time), `camera.js` (the camera, read a frame at a time as a video is, below, "The camera"), `test-clip.js` (the test video, made frame by frame in script from `photo.png`, and `frameAt`, the pans of the rating page), `sitting.js` (the rating page's set and its count), `colour-glsl.js` (the Python colour conversions as shader source), `follow.js` (how far the scene has moved on the screen, summed over a clip: one shift of the whole picture a frame, for the things apparitions and projections put on a wall, FX-45), `warp-glsl.js` (the mirrored read of a picture at shifted places), `hash-glsl.js` (the whole-number hash of `sensorium/lattice.py`, which visual noise and drifting both draw from), `lattice-glsl.js` (the lattice's height and slope, for drifting), `cloud-glsl.js` (the smooth cloud of `visual_haze.py` for mist that moves and static in patches), `seed.js` (the seed the page makes when none is given), `blocks-glsl.js` (the block luminance of a frame, on the card), `flash.js` (the flash counter), `guard.js` (the flash guard's state: the damper), `save-video.js` (saving a video: every frame drawn, counted and encoded), `demux.js` (the reader of a video file's container: the compressed frames of its first video track, for a save that decodes them, WB-55) and `webm.js` (the page's own WebM writer). |
| `rate.html`, `rate.css`, `rate.js`, `lib/sitting.js`, `rate/` | The rating page, its count of every clip before one is shown, and its set and parity frame (below, "The rating page"). |
| `profiles/` | The substance profiles. `index.json` lists their names, and the profile for a name is `profiles/<name>.json`. It holds the page's five working drafts, tuned in place and with no numbered copy (HK-02), and `index.json`. The first ketamine version, which does not change, is `tests/profiles/ketamine.json` since HK-07: not in the list, but drawn by the page through the file chooser in the tests that hold the page to the Python render. |
| `sample.png` | The picture the page starts with. It is synthetic: made by the project's own code, it shows no people and copies nothing. Make it again with `uv run sensorium synth scene web/sample.png`. |
| `icon.svg`, `icon-32.png`, `apple-touch-icon.png` | The page's icon, which both documents name in their heads: an iris in the page's amber shading to violet at the rim, with dark rays, a dark pupil and a glint, drawn by hand in SVG for this project. The two PNGs are made from the SVG by `node tools/page_icons.mjs`: 32 by 32 for a browser that does not draw an SVG icon, and 180 by 180 for a phone's home screen. |
| `photo.png` | The photograph the test video is made from (below, "The test video"): "Path through moss into Gullmarsskogen ravine", from <https://commons.wikimedia.org/wiki/File:Path_through_moss_into_Gullmarsskogen_ravine.jpg>, by W.carter ("Own work", as the Commons page gives it), under CC0 1.0 (<http://creativecommons.org/publicdomain/zero/1.0/>). It shows moss beside a path in a spruce wood and no people. It is `docs/images/source.png` (640 by 360; `docs/images/README.md` says how that was cut from the original) made smaller and written without its colour profile, so that a browser and Pillow read the same numbers and the file is under the repository's 400,000 bytes (`tests/test_file_sizes.py`): `Image.open("docs/images/source.png").convert("RGB").resize((512, 288), Image.LANCZOS).save("web/photo.png", optimize=True, icc_profile=None)`, which `tests/photo_resize.py` does (342,282 bytes). The test video is still 640 by 360: `frame_at` reads a picture of any size. The file has the pixels that call gives with the Pillow on record in `uv.lock`, and no `iCCP`, `gAMA`, `cHRM` or `sRGB` chunk (`tests/test-clip.test.mjs` holds both). |
| `tests/` | The browser tests, run by `npm test`. |

## How a render is computed

The picture's 8-bit pixels are uploaded as they are. Each effect of the profile that is not off reads the
texture before it and writes an `RGBA32F` texture of sRGB-encoded values, as the Python frame is (`BETWEEN` in
`lib/render.js`; until WB-34 it was `RGBA16F`, whose rounding put dmt-draft 6 levels off the Python at the chart's bright
line). Every browser the page runs in can draw to it: the page needs `EXT_color_buffer_float`, which makes `RGBA32F` as
drawable as `RGBA16F`. An effect
converts to linear light and back inside its own shaders where the Python effect does. The last step draws the
colour, clamped to 0 to 1 with alpha 1, into an `RGBA8` framebuffer that is not the visible canvas, and reads it
back. The visible canvas is drawn from the same texture. When every effect is off, the output is a copy of the
input's pixels made without the graphics card.

## The effects in the page

An effect in `effects.json` with a module in `effects/` (listed in `effects/index.js`) is in the page; one without is
not in the page yet. The page's list of effects shows which it has, and `tests/ui.test.mjs` holds that list. This
sentence names no effect and gives no number, so that it need not change when a module is added. A profile that names
an effect with no module is marked in the profile list as needing an effect the page does not have yet, and cannot be
chosen; every profile in `profiles/` can be drawn today. Each module is held to the Python render of the same picture by the tests, to at most 2 levels in any
channel and under 0.5 on average.

| Effect | Module | What the shader does |
|---|---|---|
| `colour-enhancement` | `effects/colour-enhancement.js` | one pass, in linear light |
| `visual-acuity-suppression` | `effects/visual-acuity-suppression.js` | a to-linear pass, then the blur across and down (the round blur over the whole frame, as before `across`, `angle` and `place`). Stretched or placed, it follows the Python's `stretched`: at an angle of exactly 0, 90 or 180, or with `across` 1, a pass down and a pass across, each with its own standard deviation; at any other angle two line passes, along the angle and across it, each read the mix of the four pixels around the moved point with the edge pixels repeated; a pass with no standard deviation (`across` 0) is left out. A last pass mixes the blurred light with the picture's by the place weight (`lib/place-glsl.js`) and encodes it, and a pixel with no weight keeps the input's own texel. Held to the Python render by `tests/acuity.test.mjs` (`docs/reports/WB-24.md` has the table) |
| `colour-suppression` | `effects/colour-suppression.js` | one pass, in linear light |
| `visual-haze` | `effects/visual-haze.js` | one pass; the veil's grey is `lightness` read as sRGB, converted by the script; with `patchy` above 0 (FX-23) the veil's share follows the cloud of `lib/cloud-glsl.js`, moved by `rise`, from the effect's own seed; with `floor` above 0 (FX-27) the share is multiplied by what the pixel's row keeps, and a pixel the veil does not reach is the input's own texel; held to the Python render by `tests/patches.test.mjs` |
| `dark-edge` | `effects/dark-edge.js` | one pass; a pixel with no weight keeps the input's own numbers; the reach of the frame under `surge` (FX-31) is worked out in script in 64-bit numbers; with `smoke` above 0 the start of the darkening and the band's darkness follow the cloud of `lib/cloud-glsl.js`, moved by `drift`, from the effect's own seed; with `spare` above 0 the weight is multiplied by what the Python's `spared` keeps; held to the Python render by `tests/smoky-edge.test.mjs` |
| `brightness-alteration` | `effects/brightness-alteration.js` | one pass; the script works out the gain from the frame's seconds |
| `double-vision` | `effects/double-vision.js` | a to-linear pass, then two reads of it, each counted by `insideWeight` so that a copy whose read lies beyond the frame drops out (FX-38) |
| `chromatic-aberration` | `effects/chromatic-aberration.js` | a to-linear pass, then reads of red and blue, each mixed back to the input's own channel where it lies beyond the frame (`insideWeight`, FX-38); green is the input's own; `clear` (FX-21) mixes the input back in inside a radius of that part of the fitted height (`span` of `effects/nystagmus.js`) and over the next quarter of it |
| `visual-noise` | `effects/visual-noise.js` | one pass; the Python's whole-number hash on unsigned 32-bit numbers; since FL-03 each cell's grain is its draw less the mean of the 3 by 3 cells round it (nine draws a stream, one cell past the frame on every side), on a cell fitted to the frame's fitted height (`span` of `nystagmus.js`); with `patchy` above 0 (FX-23) the amount follows the cloud of `lib/cloud-glsl.js` on the grain's own seed, its drift's direction from the hash in script (`lib/hash.js`) |
| `tracers` | `effects/tracers.js` | keeps the ground and the trail in four `RGBA32F` textures between frames, and has `observe` (below); three passes a frame: the ground, the trail, and the picture drawn over the frame. With `copies` at 1 or more it keeps that many frames beside the ground, one texture each, and draws them in one pass (below) |
| `magnification` | `effects/magnification.js` | a to-linear pass, then one read of it at the point nearer the centre, by `1 + zoom * widen` across and `1 + zoom` up and down (both worked out in script and passed as one `vec2`); the result is held, per channel, between the lowest and highest of the four input pixels it was read from, in the input's own numbers |
| `drifting` | `effects/drifting.js` | the lattice flow in two sizes of eddy; a pass that finds the longest stroke in the frame, reduced on the card to one number that is read back; a to-linear pass; then the carry and the strokes. In the page the flow is read at the scene's point, the pixel taken back through the inverse of `info.moved`'s map (its shift, turn and zoom about the frame's middle, FX-72), in both the drawing pass and the longest-stroke pass, and the flow read there is turned by the map's turn and scaled by its zoom, so that the eddies stick to the scene, and turn and grow with it, when the camera moves (FX-75); where the turn is exactly 0 and the zoom exactly 1 it is the pixel less the shift, as in FX-55; `reach`'s edge weight, the carry and the reads stay on the screen (FX-55, below, "Effects that stick to the scene"); it also dims on a fast move. The Python draws the eddies on the screen and does not dim them |
| `stepped-copies` | `effects/stepped-copies.js` | a to-linear pass, then up to eight reads of it (a read beyond the frame drops out and its light stays with the picture, `insideWeight`, FX-38), each a step further back along the step's direction (the angle's, the same everywhere, at `rays` 0; at `rays` above 0 each pixel's own, between the angle's and the line out from the frame's centre, turned by the angle), summed with weights the script works out and passed as eight single numbers; the share of the copies at a pixel is `solidity` times the place weight, times the clear middle's weight when `clear` (FX-21) is above 0 (0 inside that part of the fitted height from the centre, a smooth step over the next quarter), and a pixel with no share keeps the input's own texel; `solidity` 0 is a plain copy of the input |
| `nystagmus` | `effects/nystagmus.js` | a to-linear pass, then the mean of an odd number of reads of it (a read beyond the frame is made up from the pixel's own light, `insideWeight`, FX-38), spread evenly along the blur; the script works out the beat, the picture's place, the blur's length and the number of reads once a frame (the beat's own speed from the lattice's hash in `lib/hash.js`, ported whole) and passes them as one `vec2` for the place, one for the blur and an `int` |
| `symmetrical-texture-repetition` | `effects/symmetrical-texture-repetition.js` | a to-linear pass; when `texture` is above 0 four passes into `RGBA32F` textures for the gate (the luminance's log boxed across and down, `abs(g - box)` boxed across and down, the last pass writing the gate); then one pass that finds the nearest of nine centres, takes the cell's weight, folds the pixel's angle round the centre, and reads the linear picture there with the mirrored edge; a pixel with no share keeps the input's own texel; `solidity` 0 is a plain copy of the input. In the page the cell and its centre are found at the scene's point, the pixel taken back through the inverse of `info.moved`'s map (its shift, turn and zoom about the frame's middle, FX-72), and the folded read is put back on the screen by the map, so that the rosettes stick to the scene, and turn and grow with it, when the camera moves (FX-75); where the turn is exactly 0 and the zoom exactly 1 it is the pixel less the shift and the read plus it, as in FX-55; the gate, `outward` and the mirroring at the frame's edges stay on the screen (FX-55, below, "Effects that stick to the scene"); it also dims on a fast move. The Python draws the cells on the screen and does not dim them |
| `contrast` | `effects/contrast.js` | one pass on the sRGB-encoded values, with no conversion to linear light, as the Python does (the only module without `srgbToLinear`); the curve on each channel, with `k = 2 ** amount - 1` worked out in script; held to the Python render by `tests/contrast.test.mjs`, and its numbers in 32-bit floats to the Python's `curve` within 1e-6 (`docs/reports/WB-19.md`) |
| `visual-acuity-enhancement` | `effects/visual-acuity-enhancement.js` | the to-linear pass and the blur program of `visual-acuity-suppression`, a pass down and a pass across with the standard deviation `radius` times the height; then one pass: `clamp(linear + amount * (linear - soft), 0, 1)`, mixed with the picture's light by the place weight and encoded, and a pixel with no weight keeps the input's own texel; held to the Python render by `tests/acuity.test.mjs` |
| `colour-shifting` | `effects/colour-shifting.js` | one pass in linear light: the turn of the colour round the grey axis from a smooth surface through the lattice of `lib/hash-glsl.js` (the Python's `surface`, in the module's own shader text), and with `tint` the patches and their hues from three more surfaces on turned lattices, less in the highlights; `march`'s turn is worked out in script in 64-bit floats, less its whole turns, and handed in as a uniform (FX-24); with `spare` above 0 (FX-27) the turn is multiplied by one less `spare` times what the same step, with the ends 0.5 and 0.8, takes off the highlights; the axis, the two directions across it and the turns' cosines and sines are worked out in script and written into the shader; the effect's seed is its own, as drifting's is (`web/tests/noise_seed.py` prints the Python's); held to the Python render by `tests/colour-shifting.test.mjs` (`docs/reports/WB-25.md` has the figures) |
| `environmental-patterning` | `effects/environmental-patterning.js` | when `adapt` is above 0 (FX-70), first a mean pass: the frame's mean lightness summed on the card into a 1 by 1 float texture (`lib/adapt.js`, no read-back); a pass that writes the picture in linear light and the cube root of its luminance, multiplied by the gain of that mean when `adapt` is above 0; that lightness blurred down and across with the blur program of `visual-acuity-suppression` (`radius` times the fitted height), and when `detail` is above 0 blurred again with `sqrt(15)` times that; when `texture` is above 0, the lightness blurred with a quarter of that, the square of the difference, and that square blurred with the whole (FX-24); then one pass: the phase, the slope as numpy's `gradient` gives it, the cuts for dark and flat parts, fine texture and `ceiling`, the ridges and the tint, each cosine taken of the phase less its whole part; held to the Python render by `tests/patterning.test.mjs`. Its cost is in `docs/reports/WB-25.md` (`tests/measure_patterning.mjs`). In the page it dims on a fast move (FX-55, below, "Effects that stick to the scene"); it is not moved, since its ridges are level lines of the picture's own lightness. The Python does not dim it |
| `scene-mirroring` | `effects/scene-mirroring.js` | a to-linear pass, then one pass: the side of the upright line that is not kept mixed with the kept side's mirrored read, by a weight that is whole up to half of `reach` and fades to nothing at `reach`; with `four`, the result of the same fold for the row mirrored about the middle mixed in below it; a pixel no fold reaches keeps the input's bytes. The line and the weights' scales are worked out in script. Held to the Python render by `tests/scene-mirroring.test.mjs`. With `kaleido` above 0 (FX-29) the fold writes its result in linear light and a pass of its own draws the kaleidoscope from it: each pixel's place about the centre is turned back by whole repeats of two wedges and mirrored on the kept wedge's line, then read at that point with the mirrored edge, mixed in by `kaleido` and `core`; the number of wedges, the turn and every cosine and sine are worked out in script in 64-bit, because the shader's own `atan`, `cos` and `sin` put the read up to 34 levels off the Python's on the photograph. Held to the Python render by `tests/kaleidoscope.test.mjs` (largest difference 1 level) |
| `external-hallucination` | `effects/external-hallucination.js` | the script works out the blobs alive at the frame's seconds in 64-bit, as the Python does, from the lattice's hash in `lib/hash.js`: each blob's centre, radius, strength and place on the lattice; then one pass a blob into an `RGBA32F` texture of what each pixel keeps, each multiplying in one less the blob's share (its outline bent by the lattice's smooth surface read round a circle, `lib/lattice-glsl.js`), and a last pass that darkens the picture in linear light by `darkness` times one less what it keeps; a pixel that keeps all of it is the input's own texel. `feather` (FX-27) moves the end of a blob's fall out to 1.6 times its bent radius at 1. Held to the Python render by `tests/external-hallucination.test.mjs` |
| `texture-liquidation` | `effects/texture-liquidation.js` | when `adapt` is above 0 (FX-70), first a mean pass: the frame's mean lightness summed on the card into a 1 by 1 float texture (`lib/adapt.js`, no read-back), whose gain cubed divides the spread under which a sector counts as flat; a to-linear pass, then one pass: 64 mirrored reads of it round the pixel (four rings of 16 directions, worked out in script in 64-bit and written into the shader as constants) and the pixel itself, summed into eight sectors, each sector's mean weighted by its spread to the power `-sharpness` relative to the smoothest sector, mixed into the pixel by `amount` and encoded. Held to the Python render by `tests/texture-liquidation.test.mjs`; about 1.8 seconds a frame at 1920 by 1080 in the tests' software WebGL (SwiftShader), not timed on a graphics card |
| `perspective-distortion` | `effects/perspective-distortion.js` | a to-linear pass, then one mirrored read of it at the point the Python's `source` gives (the keystone, the lean and the stretch undone, in parts of the frame, worked out in the shader from two `vec2` uniforms), encoded and clamped; held to the Python render by `tests/perspective-stutter.test.mjs` (largest difference 1 level, FX-26) |
| `frame-rate-suppression` | `effects/frame-rate-suppression.js` | keeps the frame on show in one `RGBA32F` texture; the script lays the holds on the frames' seconds in 64-bit numbers, each hold's length from the lattice's hash in `lib/hash.js` and the effect's seed, and copies the input into the texture when a hold starts; one pass copies the texture to the output. Memory as below, "Keeping pictures from one frame to the next"; held to the Python render frame by frame by `tests/perspective-stutter.test.mjs` (FX-26) |
| `recursion` | `effects/recursion.js` | a to-linear pass, then one pass that lays the copies outermost first in a loop of at most 25 steps, each a mirrored read at the point the copy puts there, by its weight and its one-pixel edge, and with `feather` above 0 by a smooth step of its depth inside its rounded rectangle (the outermost copy then laid by the phase, FX-34), darkened, and mixes the tunnel in by `amount`; the phase and the first copy's turn, size and darkening are worked out in script in 64-bit, and each next copy's from the one before by one multiplication, because the shader's own `cos`, `sin` and `exp` put the rings' edges up to 22 levels off the Python's; held to the Python render by `tests/recursion.test.mjs` (largest difference 1 level, FX-28; feathered, 1 level, FX-34) |
| `scenery-slicing` | `effects/scenery-slicing.js` | the script works out the cycle, the raised cosine, the cuts and each slice's slide and lag in 64-bit numbers from the lattice's hash in `lib/hash.js` and the effect's seed, and hands each slice to the shader as one `vec3` (its two cuts across the frame and its slide); a pixel takes each slice by how much of a pixel-wide strip across the cut lies in it, read with the mirrored edge from linear light. With `lag` the effect keeps one `RGBA32F` texture of linear light per frame of the last `lag` seconds and the one before, takes in every new frame on or off (`observe`), and draws in one pass per kept frame that some slice shows, adding to a sum; a redraw takes nothing in and draws its input as the frame in hand. Held to the Python render frame by frame by `tests/scenery-slicing.test.mjs` (largest difference 1 level, FX-32) |
| `blinks` | `effects/blinks.js` | the script lays the blinks on the frame's seconds in 64-bit numbers as the Python does (`Schedule`, `gap`, `floorGap`: each gap from the lattice's hash in `lib/hash.js` and the effect's seed, never under the floor) and works out how closed the view is; one pass then works out each row's shade (the even shade mixed with the two lids by `lids`) and darkens the row in linear light by `closed`; a pixel the blink does not touch, and every pixel while the view is open, is copied as it is. A still picture is open, as the Python's with no frame rate is: the module takes a frame whose info has no `repeat` (a still drawn once by `render`) as a still, since a clip's frames always say whether they are a redraw. Held to the Python render, on stills and frame by frame on two clips at 24 and 8 frames a second, by `tests/blinks-jolts.test.mjs` (largest difference 1 level, FX-30). Its `view` method hands out how closed a blink holds the view and how long it has been fully shut, for closed eyes (FX-47, "Closed eyes") |
| `jolts` | `effects/jolts.js` | the script lays the jolts as `blinks.js` does (its `Schedule`) and works out the knock and its direction from the hash; a to-linear pass, then one mirrored read of it at each pixel less the knock (in parts of the fitted height, `span` of `nystagmus.js`), encoded and clamped; a frame between jolts is copied as it is. A still picture stands in its place, told from a clip's frame as `blinks.js` tells it. Held to the Python render by `tests/blinks-jolts.test.mjs` (largest difference 1 level, FX-30) |
| `visual-disconnection` | `effects/visual-disconnection.js` | a to-linear pass; a pass that takes the area average down each column (the Python's `area_weights`, five steps from `floor(X - h + 1/2)`) into an `RGBA32F` texture; while `dim` is on, the mean relative luminance summed on the card 16 by 16 texels a pass to one texel, never read back; then one pass that takes the area average across each row, flattens it toward that mean, and mixes it with the void by the window (the Python's `inside` and `window`, the fade in pixels from `span` of `nystagmus.js`; below distance 0.25 `round` scaled by `grown` and below distance 0.1 `soft` scaled by `rimGrown`, and the roundness never less than `leastRound`, the rim's width plus half a pixel as a part of the window's smaller half-size, so that the rim has no seam at the corners, as the Python's (FX-46)), encoded and clamped. It holds no state. Held to the Python render by `tests/visual-disconnection.test.mjs` (largest difference 1 level, FX-33) |

### Magnification and drifting

Both are held to the Python render by `tests/magnification.test.mjs` and `tests/drifting.test.mjs`, at most 2 levels
in any channel and under 0.5 on average (in the tests' runs the largest difference was 1 level, and the mean under
0.05; `docs/reports/WB-05.md` has the table).
`widen` is held by `tests/widen.test.mjs` to the same bound (`docs/reports/WB-19.md` has the table).

- **Magnification's hold.** Changing to linear light and back, and mixing, are each off by a rounding, so the result
  is held between the lowest and highest of the four input pixels, as the Python does. In an 8-bit picture the final
  rounding hides this step, so `tests/floattools.mjs` runs the effect on 32-bit floats and reads its output as floats:
  a flat frame is the same numbers, bit for bit, and a read that lands on a pixel gives that pixel back.
- **Magnification's `widen`.** The read across is `cx + (x - cx) / (1 + zoom * widen)`, and up and down is as before.
  Both divisors are worked out in script, in 64-bit numbers as the Python does, and passed as one `vec2` (`divisors`,
  exported by `effects/magnification.js`). Worked out in the shader in 32-bit floats, `1.0 + zoom * widen` differs in
  its last bit from `1.0 + zoom` for some zooms (0.18 and 0.251 among them), and `widen` 1 would not give the pixels of
  the module before `widen`. `tests/magnification-before.mjs` keeps that module, held by its hash, and
  `tests/widen.test.mjs` runs both on a context each: at `widen` 1 the floats are the same, bit for bit, at four zooms
  on two shapes.
- **Drifting's strokes.** A stroke is the mean of an odd number of reads, `max(3, ceil(2 * longest) | 1)`, where
  `longest` is the longest stroke anywhere in the frame. The page does not know it until it has looked at the whole
  frame, so before it draws it makes a pass that finds the largest stroke in each 16 by 16 block of pixels, passes of
  the same kind that reduce those to one texel, and reads that one number back (`gpu.readFloats`). Nothing is read
  back when `smear` is 0. The card works in 32-bit floats and the Python in 64-bit floats, so where `2 * longest` lies
  within 0.001 of a whole number the page's count of reads may differ from the Python's; nowhere else may it. Every
  count is odd (`| 1`), so near an even whole number the two counts are equal, and near an odd one they may differ by
  two. The reduction is `reduceLargest` in `effects/drifting.js`, exported so that a test can run it on made-up textures.
  The count of the last frame is in `lastStroke` (exported by `effects/drifting.js`, for the tests and the
  measurements).
- **Drifting's seed.** Drifting draws one, as visual noise does, so `seeds` in `window.sensorium.render`'s options
  reaches it by place in the profile. With none, the page makes its own (`lib/seed.js`), which is not the number the
  Python draws. `web/tests/noise_seed.py` prints the Python's seed for each effect that draws one.
- **Time.** The eddies are replaced `speed` times a second. A still picture is drawn at `options.seconds`, 0 unless
  given, as every effect that uses time is. (The Python takes 0 seconds for a still picture whatever the caller says;
  the page's API has no such thing as a still of another time.)
- **Cost.** A stroke of `smear` reads each pixel as many times as it has reads, so a smear costs in proportion to its
  length. Measurements are in `docs/reports/WB-05.md`.

### Stepped copies

Held to the Python render by `tests/stepped-copies.test.mjs` and `tests/stepped-copies-rays.test.mjs`, at most 2 levels in any channel and under 0.5 on
average (in the tests' runs the largest difference was 1 level; `docs/reports/WB-11.md` has the table).

- **Eight numbers, not a list.** `gpu.pass` sets single numbers, `vec2`, `vec3`, `int` and `bool` uniforms, and an array
  uniform is left at 0 without a word, as is a uniform whose name the shader does not have. The weights of the copies
  are worked out in script (`copyWeights`, exported by `effects/stepped-copies.js`, with `copyCount`) and passed as
  `uW0` to `uW7`, the unused ones 0, and the count as an `int`. Eight is the most `copies` takes.
- **Rays.** `rays` 0 is the line: every pixel steps along the angle's `(cos, sin)`, worked out in script, and the pixels
  are the same floats the module drew before `rays` was added (`tests/stepped-copies-before.mjs` keeps that module, held
  by its hash, and `tests/stepped-copies-rays.test.mjs` runs both on a context each, since `gpu.program` caches by key).
  Above 0 the shader works out `directions` of the Python for each pixel in the same steps, with no `normalize()`:
  `o` the unit vector from the centre `((width - 1) / 2, (height - 1) / 2)` to the pixel, turned by the angle (the
  angle's own at the centre itself), `(1 - rays) * a + rays * o` made a unit vector, and `a` where that is shorter than
  1e-9. Both `a` and the `a` inside `o` are the one uniform `uAngle`, so that where they cancel exactly (at `rays` 0.5,
  the centre row left of the centre) the sum is exactly 0 and the step is along `a`, as in the Python. The tests hold the
  centre pixel, a frame one pixel big and that row of pixels, and read every float for being finite.
- **Two ways to give the input back.** `solidity` 0 does not reach the effect's shader: the module copies the input
  with a one-pass `texelFetch` copy, since the page's own off switch judges by `reach`. Where `place` is not 0 and a
  pixel's share is 0, the shader writes the input's own texel, not its round trip through linear light.
  `tests/stepped-copies.test.mjs` shows both in 32-bit floats (`tests/floattools.mjs`), where the round trip's rounding
  cannot hide them.
- **A frame one pixel wide or high.** The place weight divides by `width - 1` and `height - 1` only when they are above
  0; an axis one pixel long counts as the centre. The tests run it on 1 by 9, 9 by 1 and 1 by 1, and read the guard
  from the source as well (the pixels cannot tell on a card that gives the other number for a minimum with a NaN in it).
- **Cost.** One 1920 by 1080 frame at `reach` 0.1, `copies` 6 and `place` 0.5 is in `docs/reports/WB-11.md`; at `copies` 8 and
  `rays` 1 it is in `docs/reports/WB-14.md`.

### Symmetrical texture repetition

Held to the Python render by `tests/symmetry.test.mjs` and `tests/symmetry-cells.test.mjs`, at most 2 levels in any
channel and under 0.5 on average with the Python's seed given (`docs/reports/WB-12.md` has the table).

- **The cells** are in `lib/cells-glsl.js` (the nine candidate centres, the on-or-off, the turn, the weight and the fold),
  built on `lib/hash-glsl.js` and `lib/lattice-glsl.js`; the tests run that text on blocks of points beside the Python's
  `centres`. A row's parity is `j & 1`, since `%` of a negative number is undefined in GLSL. The place weight the effect
  keeps away from the middle with is written again in `lib/place-glsl.js`.
- **Cosine and sine.** The software renderer the tests run on gives `cos` and `sin` that are out by up to 1.9e-4, which
  moved the fold by about a quarter of a pixel at a large cell, so the fold takes its own (`cosSin`: whole quarter turns off, then a series), good to
  about 1e-6 on any card.
- **The centre itself.** A point that is its cell's centre (`scatter` 0 at the middle pixel of an odd frame) has no angle:
  the fold gives the centre back without calling `atan`.
- **The gate** is four passes, as the Python's `texture_gate` is (`kf` and `kc` with Python's `round`, halves to even); the
  luminance's log is worked out inside the first two passes from the input. Each read's coordinate is held inside the picture,
  which is the Python's repeated edge. Nothing is run when `texture` is 0.
- **The seed.** The effect draws one, as visual noise and drifting do; `seeds` reaches it by place in the profile, and
  `web/tests/noise_seed.py` prints the Python's.
- **No time.** Nothing in the effect depends on the frame's seconds.
- **Cost.** One 1920 by 1080 frame with `texture` 1 and with `texture` 0 is in `docs/reports/WB-12.md`.

`lib/warp-glsl.js` is the read of a picture at shifted places, as `sensorium.warp.sample` does it with
`edge="mirror"`: the mix of the four pixels around the point by closeness, the coordinate folded back at each edge
as many times as it takes, read with `texelFetch`. Double vision, chromatic aberration, magnification, drifting, stepped copies, symmetrical texture repetition and nystagmus use it. `insideWeight` (`inside` in `sensorium/warp.py`, FEATHER, FX-38) says how much a read counts: whole inside the frame, falling to nothing over a hundredth of the fitted height beyond it. Double vision, chromatic aberration, stepped copies and nystagmus use it, so that they show no mirrored strip at the border.

## Seeds and time

`window.sensorium.render(image, profile, intensity, overrides, options)` takes two more things in `options`,
beside `allowFlicker`:

- `seconds`: the time of this frame (default 0). `brightness-alteration`, `visual-haze`, `visual-noise`, `drifting`, `nystagmus`, `external-hallucination`, `colour-shifting`, `environmental-patterning`, `tracers`, `frame-rate-suppression`, `blinks` and `jolts` use it, as the Python
  does with `FrameInfo.seconds`; the Python gives frame n of a clip at n / fps seconds.
- `seeds`: a list with one whole number from 0 to 2**31 - 1, or nothing (`null`), for each effect in the profile.
  An effect's module gets its seed in `create(gpu, { width, height, seed })`. `visual-noise`, `visual-haze` (since FX-23), `drifting`, `symmetrical-texture-repetition`, `nystagmus`, `external-hallucination`, `colour-shifting`, `frame-rate-suppression`, `blinks` and `jolts` use it.

With no seed for an effect, the page makes one of its own: a whole number below 2**31 worked out from the effect's
place in the profile and its name (`lib/seed.js`), the same on every run. **The Python draws its seed from a
generator the page does not have** (`SeedSequence([seed, place, crc32(name)])` in `sensorium/render.py`), so the
page's grain and the Python's grain are different grains unless the seed the Python drew is given. The tests give
it (`web/tests/noise_seed.py` prints it, by place in the profile). Grain that has to match a Python render is made by giving that seed.

`window.sensorium.testFrame(i)` is a promise of frame `i` (0 to 239) of the test video (below, "The test video"), as an
ImageData, made by the code the test video plays with. It reads the photograph on its first call.

`window.sensorium.clip(profile, options)` is `render` for a run of frames that an effect remembers from one to the
next (tracers). It returns `{ frame(image, intensity, overrides, { seconds, repeat }), dispose() }`. `options` takes
`allowFlicker` and `seeds`, as `render` does. One `Session` serves every frame of the clip, made at the first
frame's size: a frame of another size is refused with a message, and so is a frame after `dispose()`. Each call of
`frame` returns an `ImageData`. `seconds` (default 0) is the frame's time. `repeat` (default `false`) says the frame
is a redraw of the one drawn last, which the effects are told in `info.repeat`. The effects are handed
`info = { index, seconds, repeat }`, where `index` counts the new frames from 0 and a redraw has the index of the
frame it redraws. The profile and the flash rule are refused when `clip` is called, and the picture, the time, the
intensity and the overrides at each `frame`, with the words `render` uses. The frames of a clip are not kept as
`lastRender()`.

## Waves and time

A profile's parameter entry is a curve or an object of a curve and waves, as in `docs/PROFILES.md`, "Waves". The page reads
both, with the checks of the Python loader (`sensorium/profile.py`, `_param`, `_waves`, `_wave`) in the same order and with
its words, so that a profile the Python refuses is refused here with the same list of problems, up to how a number, a quote
and `True` are written. The limits (`MIN_PERIOD` 2, `MAX_PERIOD` 600, `MAX_WAVES` 4) are copied once in `lib/profile.js`, each
with the name of the Python's. Which parameters are steady is read from `web/effects.json` (`steady`), and the page defines
none itself.

- **The values at a time.** `valuesOf(use, intensity, fixed, seconds, hold)` and `profileValues(profile, intensity, overrides,
  seconds, hold)` give what `EffectUse.values(intensity, seconds, hold)` gives: the curve read at the intensity, plus for each wave its
  depth read at the intensity times `sin(2 * pi * (seconds / period + phase))`, the sum held to the parameter's range. The
  hold to the range is made only when the parameter has waves, so a parameter with none is its curve's value to the last
  bit. A steady parameter is read at `hold`, the intensity set, which in a course (below, "The course") is not the
  frame's own; with no `hold` it is read at the intensity, which is where the Python reads it when there is no rise.
- **Overrides.** A parameter the visitor has set by hand ("fixed" on the page) is that value at every time: it replaces the
  curve and its waves.
- **The API.** `window.sensorium.values(profile, intensity, seconds)` (`seconds` is 0 if left out) is refused for a time
  that is not a finite number from 0 up, with the words `render` uses. `render` reads the values at its `seconds` option (and the steady
  ones at its `hold` option, the intensity set, for a frame of a course),
  and `clip` at each frame's `seconds`.
- **The page.** A still picture is at 0 seconds. Each frame of a video is drawn with the values at that frame's own time (the
  `seconds` the session is given, `clip.frameTime`), whether it is a new frame or a redraw of the one on show. **A slider and
  its number show the value the frame on show has**: for a parameter with a wave they move while the video plays, and a
  paused video shows the values of the frame it is paused on. A parameter that has been set by hand shows that value.
- **The flashing of a profile with waves is not counted by the page.** The shortest period (2 seconds) is the only guard, as
  in the Python (`docs/PROFILES.md`, "The shortest period and flashing").
- **A parameter that hears the sound** (FX-35, `docs/PROFILES.md`, "Hearing the sound"). A parameter's entry may hold
  `hears`, checked as the Python checks it. When a video with sound is loaded, the sound worker works out the six features
  of the sound the effects start from (`lib/sound/features.js`, held to the Python within 1e-9 by `tests/hears.test.mjs`)
  and posts them; the player keeps them (`features`), and works them out again when the levelling box changes. The draw,
  the sliders and a saved video read them at each frame's own time (`heardAt`, handed the profile, so that an entry that
  shapes its feature with `floor`, `fall` or `lag` (FX-56) reads its shaped series), so that a slider of a parameter that hears
  moves with the sound and a paused video shows the value of the frame it is paused on. Until they come, and for a picture
  or a video with no sound, every feature is 0. `values(profile, intensity, seconds, heard)` of the API and `clip`'s
  `frame(..., {heard})` take them for the tests. The page's flash guard counts and softens what such a parameter draws, as
  it does any other.
- **A profile's `sound` list.** A profile may hold one more key, `sound`, a list of entries shaped like those of `effects`
  (order AU-02a). Since WB-28 the page checks its entries against `sound-effects.json` as the Python loader checks them,
  with the Python's words, and plays them over a video's sound (below, "Sound"). The list changes no pixel: a profile with
  a `sound` list draws as the same profile without it. A `sound` that is not a list is refused with `sound must be a list`.

## The course

WB-30 built the come-up; WB-38 added the come-down and made the two a course. Beside Intensity, for a video and the test video
and not for a picture or with no profile, two lists: "Come up" (`#rise`: None, Over the first fifth, Over the first third, Over
the first half) and "Come down" (`#fall`: None, Over the last fifth, Over the last third, Over the last half). The come-up, the
hold at the intensity set and the come-down together are the course. A line under the lists says what it does, how many loops
of the video it runs over, and that a saved video is one pass. It is the command line's `sensorium render --rise` and `--fall`
(`sensorium/render.py`, `course`) on the page.

- **The shape and the shares.** The frame at `t` seconds of the course is drawn at the intensity set times the lower of
  `s(t / rise)` and `s((length - t) / fall)`, with `s(x) = x * x * (3 - 2 * x)` held to 0 to 1 (`course` in `lib/profile.js`,
  the Python's to the last bit). `rise` and `fall` are the lists' shares of the course's `length`. Standing: the shape is the
  command line's, itself a guess (nobody has rated it); the shares offered are guessed.
- **The length, across loops.** With a come-down, a video's course runs over the fewest whole loops of it that last at least
  `LEAST_COURSE` seconds, 30 (guessed; `courseLoops` in `lib/profile.js`): the built-in 10-second video runs one course over
  three loops, 10 seconds up, 10 held and 10 down with a third and a third. Then the course starts again. A video of 30
  seconds or more runs one course over one pass. With no come-down the course is one pass of the video, and the climb comes
  again each time round, as WB-30's come-up did: a link or a memory of before WB-38, which has no come-down, draws as it did.
  [The builder's choice: the order asked for both, a course over several loops and an old link drawn as it did, and a
  come-up that is a share of a 30-second course would have tripled an old link's climb on the test video.] With both lists
  at None there is no course and nothing changes from before WB-38.
  The page counts the loops from the frames it is shown (`seeLap` in `app.js`): the time of the frame on show going back by
  more than half the video, with no move by the visitor, is a loop. A chosen video loops by itself, as the test video does
  (WB-53, `video.loop` set in `openVideo`): from the visitor's first press of Play it plays round until they pause it, and
  the course goes on through its loops and starts again with no press. A paused video does not start by itself; one paused
  and dragged to its end is drawn with the video's length as its time (`Clip.frameTime`). A move of the position slider, or
  by the keys, stays in the loop the video is in, a move to the end while it plays included: it wraps at once and counts no
  loop. After a move a frame is counted only if its time is within half the video of the time moved to (HK-26): a frame
  the browser presented from before the move, whose callback runs after it, is passed over and does not send the course
  back a loop. The limit left: if the video wraps before any frame near the time moved to has been counted, that wrap is
  not counted, and the course stays a loop behind until the next wrap. A new video starts its course from the start.
- **The picture.** Each frame is drawn at the intensity of its own time in the course, with the waves read at the frame's own
  time in the video (not the course's) and at that intensity, and the steady parameters at the intensity set
  (`profileValues(..., hold)`), as the Python's `use.values(now, seconds, intensity)` does. A steady parameter that is also
  a strength (`march` of `colour-shifting`) is handed its share as well, `march_share` (`valuesOf`): its curve at the
  frame's intensity over its curve at the intensity set. `colour-shifting` weights the march's turn by it, so that a
  come-down ends on the input (`docs/PROFILES.md`, "Steady parameters"). The sliders show the values of the frame on show.
- **The number beside Intensity.** While a course climbs or falls, it shows the frame's own intensity and the one set, for
  example "0.32 of 1.00" (`#intensity-now`, then the `<output>`). While it holds, and with no course, it shows the one number.
  The slider's thumb stays at the intensity set. The frame's part is `aria-hidden`, so that a screen reader is told the
  intensity set and not a new number on every frame.
- **The sound.** Over a course of several loops the track the sound worker makes is that many loops long: the sound the
  effects start from laid end to end, through the profile's `sound` list with the rise and the fall in seconds of the whole
  (`renderSound(..., { rise, fall })`, the worker's `loops`). That is `render_sound` of the same laid-end-to-end sound
  (`tests/sound-page.test.mjs`). The player plays it at the loop the picture is in (`SoundPlayer.lapAt`, `timeOn`). A track of
  another length (a course turned on or off) comes in whole, as after a change of levelling, and not with a crossfade. The
  caps the guard holds it to are those of the laid-end-to-end sound, which the test holds under the caps of one pass.
- **Save video.** A saved video is one pass of the video, so its course runs over the video's own length once, with the same
  shares: its picture is drawn and its sound made with the rise and the fall in seconds of the video. The line under the
  lists says so. (Saving the whole course over several loops is not built.) The flash count of the saved file and the live
  guard are as they were: they count what is drawn.
- **The camera** has no end. "Come up" takes its share of 60 seconds (12, 20 or 30), timed from when the camera started, and
  climbs once (above, "The camera"). "Come down" is hidden for it.
- **A view that builds at rest** (FX-51, `docs/PROFILES.md`, "A view that builds at rest"). A profile with `settle` draws each
  new frame's effects, but `blinks`, at the course's intensity times a factor (`createSettle` in `lib/settle.js`): it climbs
  while the view rests, falls back while the scene moves (since FX-55 read from the speed of the session's follow over about
  half a second, `out.moved.speed`; each caller asks the session for the follow with `follow: true`), when the follow sees a
  cut (`out.moved.cut`) and when the eyes open after a blink or the visitor's button, and swells with a slow wave of the time
  in the course. `profileValues`
  is read through `settledValues` in `lib/profile.js`. The live draw (`renderClipFrame`, `state.calm`, made with the session
  and set back to rest in `dropSession`), the saved video (`drawAll`, its own) and `window.sensorium.clip` with `settle: true`
  apply it; the closed list, the darkness, the sliders and "What am I seeing" keep the course's intensity. `Session.frame`
  gives the frame's eye weight `w` for it. The sound's worker (`player.js` sends `settle` with `comeup`) and the saved video's
  sound take the swell alone (`atPoints` in `lib/sound/render.js`). Standing: guessed.
- **A come-up that slows over a stretch** (WB-47, `docs/PROFILES.md`, "A come-up that slows over a stretch"). A profile with
  `comeup` (`{from, to, share}`) and an intensity set at or over `to` re-times the climb so that the stretch of the slider from
  `from` to `to` takes `share` of the come-up (`climb` in `lib/profile.js`, the Python's to the last bit). `courseDark`,
  `courseHeard`, `course` and `comeUp` take it as a last argument; the picture, the sound's worker (`player.js` sends it with
  `comedown`), the saved video and the blinks' view read the same course. Standing: guessed. The come-down and the shares
  offered are as they were.
- **A come-down by way of black** (WB-40, `docs/PROFILES.md`, "The come-down by way of black"). A profile with `comedown`
  comes down through black: `courseDark` in `lib/profile.js` (the Python's `course_dark` to the last bit) gives each frame
  an intensity and a darkness. Every caller of the course for a picture uses it: the draw (`frameCourse`, `renderClipFrame`),
  the sliders, which follow the picture's intensity, the number beside Intensity, and Save video (`drawAll`).
  `courseState()` gains `dark`. The darkness is drawn by `Session.frame`'s `dark` option in `lib/render.js`: the finished
  frame, after the flash guard's blend, is multiplied by `1 - dark`, in what is shown, read back and counted, and with every
  effect off too. The two programs that learn it set it on every pass, so that compare with the original is never dark.
  The sound's values follow `courseHeard` (`atPoints`), which is not dipped, and the sound worker is sent the profile's
  `comedown`. The line under the lists ends "This profile comes down by way of black." where the profile has `comedown` and
  a come-down is chosen.
- **What an effect is told of the course** (WB-40). In a course the effects' `info` gains `sinceTop`, the course's own seconds
  less the come-up, and `topLasts`, the course's length less the come-up and the come-down, never under 0 (with no come-down,
  the length less the come-up). The camera's course has no length, so it has `sinceTop` alone; with no course neither is
  there (`courseInfo` in `lib/profile.js`). Nothing reads them yet.
- **On by default.** A visitor with nothing kept starts with a third up and a third down (`DEFAULT_RISE`, `DEFAULT_FALL` in
  `app.js`), and that is not written to memory until the visitor changes something. What the visitor chooses is remembered
  (below, "What the page remembers"), with the mark `course: 2` (WB-39). A memory without the mark was kept before the course
  was on by default for everyone, when None was the page's default and every change of a setting wrote it again, so a None
  kept then cannot be told from a choice: both lists take the defaults, whatever it holds (`rememberedCourse`), and the next
  change of a setting writes the mark. A memory with the mark keeps what was chosen, None included. A link with no `down`, one
  made before WB-38 among them, has no come-down, and one with no `up` no come-up. The rating page and its sets are not touched.
- **Intensity 0** is the input unchanged, whatever the course. A frame at 0 seconds of a climb is the input too.
- **The tests' pages.** `openPage` (`tests/support.mjs`) keeps a course of None in memory, with the mark, before the page
  starts, as it answers the flash notice, so that the tests written before WB-38 see the page they were written for; the tests of the
  default open with `course: null`.
- **Checks.** `tests/come-up.test.mjs` holds frames of the test video's first loop drawn under a course to the Python's render
  of the same frame with a rise and a fall over 30 seconds (`render_at.py`), within the bounds of the other page-against-Python
  tests (2 levels, mean 0.5; measured: 1 level, mean 0.0000); plays the test video through its three loops (late in loop 1 on
  the climb, loop 2 at the intensity set, late in loop 3 near 0 and the Python's render there); holds the number beside
  Intensity; frame 0 and intensity 0 as the input; and a saved file's frames within 3 levels on average of the Python's render
  of the same frames with `--rise` and `--fall` (measured: 2.1). `tests/sound-page.test.mjs` holds the page's track under a
  course to `render_sound` within 1e-5 (measured: 1.5e-8), and the saved file's sound to the render with the rise and the fall.

## Counting flashes

The page can count, as it draws, the flashes the project counts in a finished render (`sensorium/flash.py`), so that a guard
can act on them. This is built as numbers only (WB-09): nothing drawn differs and nothing is shown to the visitor. The guard
that acts on the count (WB-10) is not built yet. The count is the Python's first try and has not been checked against an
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
which is what is shown (and what is read back, where the whole frame is: a video's live play does not read it, below, "Video"). When every effect is off the output's grid is a copy of the input's. Without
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
paused frame, or on a still picture, is not damped. Nothing softens a slider that is moved while nothing plays, and that is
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
patterns (above, "The area"). It does not look at a still picture (nothing has a time to flash in) and
it does not soften a paused frame or a slider moved by hand while nothing plays. It does not count what a screen shows, only the page's own pixels. A saved video is
drawn without it, and counted whole before it is offered (below, "Saving a video").

## What am I seeing

A fold under the picture, inside the block that holds the profile's description (WB-45). On a wide page it has a row of its own under the profile's words and the caution: in one row with them it was squeezed to a column one word wide (mended 2026-12-06). Its line says how many effects are changing the picture now, or "nothing is changed". Opened, it lists them in the profile's order: each effect's title, its own one-sentence summary and, where the Effect Index has an entry under that name, a link "Effect Index entry" that opens in a new tab. The link is only a link: the page loads nothing from that site. An effect is in play unless `isOff` says so (`lib/profile.js`), the rule the renderer skips an effect by, read on the values of the frame on show. With no profile, a chosen effect is listed once a slider of it is moved. The list changes only when the set in play changes, so an open list does not flicker while a video plays. The address is the `index` field of `effects.json` (null for a plain name) or of a prototype's module. Nothing here is rated.

## The layout

WB-36, to the mock the owner kept on 2026-12-04 (`docs/work-orders/WB-36/mock.html`). The page is dark, as in a cinema,
whatever the device's setting, and the picture is the page.

- **The top.** The name with one line under it that says what the page is (`#tagline`, WB-49: "What hallucinogens are reported to look and sound like, drawn over any picture or video."; one line from 800 wide, two or three on a phone), and "About" (`#about-open`), which opens the About panel (`#about-panel`): what the output is, that it
  gives no information on taking anything, the sources, and the keys (`#notice`, `#sources`, `#keys`).
- **The picture.** On a phone it is as wide as the screen and held at the top while the rest scrolls under it, at most 45
  percent of the screen's height. On a desktop (900 pixels wide or more) it fills the width up to 1180 pixels, with rounded
  corners, and is not held. A bar on the picture holds Play or Pause (`#play`, an icon whose words are for a reader of the
  screen), the position (`#position`), the time (`#time`, not on a phone under 480 pixels), compare (`#compare`), the changed
  sound on or off (`#sound-toggle`, as the `M` key does, shown where the box under Tune is) and full screen (`#full-screen`).
  Each is at least 40 pixels a side. While a video or the camera plays the bar fades, and comes back on a touch, a pointer over
  the picture, or keyboard focus in it (WB-33's rule). The guard's words, the note that a video itself flashes, the timing line
  and the test video's source are under the picture.
- **Two controls, always in view.** The substance as a row of buttons (`#substances`): one for each draft of
  `profiles/index.json`, a profile loaded from a file, and "None". A press chooses the entry of the profile list
  (`#profile-list`), which stays the page's record of what is chosen, for the keys, a link and a file; the list itself is
  under Tune and holds the profiles that have no button (none today). The intensity is one wide slider. No profile gives
  named ranges yet, so none are marked along it (`#intensity-steps` stays hidden: not built yet).
- **"Use your own"** (`#own-open`) opens three choices (`#own`): a picture or a video from the device, the camera, and the test
  video. A file dropped on the page is taken as before.
- **The line under them**: the profile's name and what it says of itself, cut to two lines until "More" is pressed, and one
  line: an approximation that nobody has rated, nothing leaves the device, and a link to About.
- **"Save"** (`#save-open`), in the main row between "Use your own" and "Tune" (the owner's word of 2026-12-04: saving was
  hard to find under Tune's fourth part). It opens a panel under the row (`#saving`), as "Use your own" opens its own: "Save
  picture", "Save video" while a video or the test video is loaded, a size and a file choice, and a save's progress. Closing
  the panel stops nothing: while a save is under way the button reads "Saving", and the panel opens again when the save
  ends. Whether it is open is kept in the tab's `sessionStorage`, as Tune's is.
  - **Size** (`#save-size`): "Full size", and 1080, 720, 480 and 360 pixels high where that is below the height of the picture
    or the video on show; the list is not shown where none is. A video's frames are made smaller by the browser's own scaling
    as they are read and the effects are drawn at that size, as "Drawn at" does for the screen. A picture is drawn at its own
    size and the file made smaller.
  - **With the original beside it** (`#save-beside`, WB-46): off at first and not remembered. Ticked, a saved video and a saved
    picture are twice as wide, the original on the left and the changed picture on the right, each at the chosen size, with
    nothing between them. For a video `saveVideo` takes the option `beside`: each frame's input bytes and changed bytes are put
    in one buffer twice as wide before they go to `toI420` (`placeBeside`), and the encoder, the WebM writer and the words
    "cannot encode a video of W by H" take the doubled width. The flash count is of the changed frame alone, as without the box,
    and `onFrame` still gets the changed frame alone. Where a half's width is odd (only a size the panel does not offer) one
    column at the seam mixes the two pictures' chroma. `fitsBeside(width, height, limit)` (`BESIDE_LIMIT`: 8,912,896 pixels and 8192
    across, AV1 level 5.1) keeps the panel from offering a size no encoder takes: with a video loaded and the box ticked it leaves
    out every size whose doubled picture does not fit, chooses the largest that fits where the chosen one is left out and says
    so in `#save-beside-note`; where none fits the box is unticked and disabled. The real gate stays `isConfigSupported`. A test
    replaces the limit with `setBesideLimit`. For a picture, `encodePicture(image, { beside })` scales each half alone and sets them
    side by side; the original is `state.shownFrom`, the frame the picture on show was drawn from, kept in the same step as the
    picture, so a later frame is never beside an earlier one. The original's alpha is dropped, as the page drops a loaded picture's.
  - **The note under them** (`#save-choices-note`): what "Smaller file" does, and, in an element of its own (`#save-size-sentence`), that a smaller size is quicker to save, shown only where a size is offered (WB-49).
  - **File** (`#save-file`): "Best quality" (a PNG; a video at the quantizers of WB-37) or "Smaller file" (a JPEG at quality
    0.9; a video with its quantizer 18 higher, or VP8 at 0.4 of its bit rate). Guessed: nobody has compared the files by eye.
- **"Tune"** (`#tune-open`), closed at first, holds the rest in four parts, with a row of their names that brings each into
  view and marks it (`aria-current`); since WB-38 a scroll by the visitor moves the mark to the part in view (the last part whose
  top has passed a line a little under the top of what is on screen, or the last part on screen where the page is at its end),
  and the scroll a press makes keeps the name pressed marked: Effects (the profile list, the effect list with no profile, the flash box, each effect's row, "Reset", "Load a
  profile file"), Sound (the levelling box, the profile's sound box, each sound effect's row), Playback ("Flashing", the
  come-up and the come-down, the size a video is drawn at) and Share (copy and save the settings, a link). An effect's row shows its name and a bar of its first strength parameter; opened, it shows what the effect does, a
  fold with where the profile's figures come from, and its sliders. What a slider does is said to a reader of the screen with
  it and shown as its title. The first row is open until the visitor opens one, and a row the visitor opened stays open when
  the profile changes, by its place in its list and its effect. Where a list holds an effect more than once (the deliriant draft's
  `auditory-distortion`) the rows' headings end ", 1 of 2" and ", 2 of 2" (WB-49). On a desktop Tune is a column beside the picture; on a phone it is under the controls. Whether it is open
  is kept in the tab's `sessionStorage` (`sensorium.tune`), so that it stays open over a reload of the tab and nowhere else;
  `#app` carries `data-tune`.
- **One look.** The system's font, one accent colour (`--accent`), the spacing steps `--s1` to `--s6`, and motion only where a
  panel opens or a row turns, none where the device asks for reduced motion. Every button, slider, list and tick box is at
  least 40 pixels high (`--hit`). The page loads no picture or font of its own.
- **The first visit** (WB-36, step 4). A visitor with no answer to the flash notice kept opens on the test video with the first
  profile of the list that the page can draw, at 0.5, paused behind the notice; it plays once the notice is answered. A link,
  or a profile remembered, wins over the first profile. Nothing chosen for the visitor is written to memory.
- **Every visit opens on the test video** (WB-39, at the owner's word of 2026-12-04). A later visit opens on it too, with what
  was remembered or linked put back first, and plays it at once, since the answer to the flash notice was kept. Where the
  device asks for reduced motion the video waits on its first frame, drawn through the effects, for a press of Play, on a first
  visit as on a later one. The sample picture is shown only where the test video cannot be made. A browser holds sound back
  until a press: every press anywhere on the page (a pointer down or up, a touch's end, a click, a key) asks for the sound from
  inside the press, until it runs (`startSoundOnPress`), so the first tap starts it and not only a press of Play.
  `soundState().context` gives the browser's state of the sound for the tests. Until WB-39 a later visit opened on the still
  sample picture.
- **The tests' still picture.** A tab whose `sessionStorage` holds `sensorium.start` = `still` opens on the sample picture, as
  every later visit did before WB-39. `openPage` and `extratools.mjs`'s opener set it unless given `start: null`, so that the
  tests written for the still picture see it; the key survives their reloads and their own visits in the same tab. The tests of
  the opening (`tests/opening.test.mjs`) and of a first visit pass `start: null`. A visitor's page never sets it. [The order
  preferred an address part such as `?still`. About a dozen tests visit the page again with their own address, which would
  drop it; a tab's key does not, as Tune's does not.]

## Video

"Choose a picture or a video" takes either, and so does a file dropped anywhere on the page. A video is played
by one `<video>` element on an object address made for the file (the Content-Security-Policy allows `blob:` for
media and no other source). While it plays, each frame the browser presents is read through a 2D canvas, so the
browser's own decoding and colour handling apply, and is drawn through the profile or the chosen effect at the
settings of that moment. A slider moved while it plays changes the next frame drawn.

- One `Session` (`lib/render.js`) serves a video for as long as the video, its size and the profile stay the same.
  A new profile, an effect picked from the list or a clip of another size makes a new session, and the numbering
  starts again at 0. Moving a slider or the intensity does not make one.
- A jump starts every effect's memory again. A move of the position slider is a jump: the page gives up the session
  when the slider moves, so the next frame drawn is number 0 of a new one, tracers comes out of it unchanged, and
  trails build from there. No draw is made from that moment until the move has finished (`seeked`) and the browser has
  presented a frame, so that a draw that was already asked for (a slider, the pause's redraw) does not take the frame
  from before the jump into the new session. If no new frame comes, because the move landed on the frame on show, that
  frame is drawn 300 ms after `seeked`. Playing on from the end, which starts the video again from 0, is a jump too: it
  is told by a new frame whose time is before the one drawn last, and that frame is the first of the new session. (The
  video's own `seeking` event is not used: it can come after the first frame of the new place has been presented.)
- What an effect is handed for a frame, `info = { index, seconds, repeat }`:
  - A new frame is one the browser has presented that is not the frame drawn last. Its `seconds` is that frame's own
    presented time (`mediaTime`, from `requestVideoFrameCallback`), never the video element's `currentTime`, which
    can lie behind or ahead of the frame on show. Its `index` is 0 for the first frame of a session and one more than
    the last new frame after that. `repeat` is `false`. The times of new frames only rise while the video plays
    forward or is moved forward. A jump back with the position slider is the one way a time goes back.
  - A redraw of the frame already on show (a slider or the flash box moved while paused, or the pause itself) is
    handed the same `index` and `seconds` as before and `repeat: true`. An effect with memory takes a frame in
    when `repeat` is `false` and, when it is `true`, draws from what it remembers without taking the frame in again.
    Tracers holds memory and uses `info`, and so do apparitions and projections, whose follow (`lib/follow.js`, FX-45)
    remembers the last frame's small picture and returns the last answer again on a redraw. The others ignore it,
    apart from the time that brightness alteration and visual noise read.
  - FX-62: every effect's `info` also has `shut`, how shut the lids are at this frame (0 to 1, the closedness of the
    profile's first active `blinks` times its `closed` strength, from `blinks`' `shutOf`, whether or not the profile has a
    `closed` list), and `spell`, the number of that blink (`Schedule.event`'s first number). With no active `blinks`, and
    for a still picture, they are 0 and null. The frame where every effect is off hands the same to `observe`.
    `object-alteration` reads them.
  - In a browser without `requestVideoFrameCallback` the time is `currentTime`, read when the animation frame
    notices that it has moved.
- **The size it is drawn at** (WB-29, WB-51). A chosen video is drawn with its longer side capped, the other side in proportion
  and rounded: a video of 1920 by 1080 is drawn at 1280 by 720 under a cap of 1280. A choice under Tune's Playback (`#draw-size`)
  gives Auto (the default), Full (the video's own size), 1280 or 640. The three fixed choices are never changed by the page. The frame is made smaller by the browser's own scaling as it is read through the 2D
  canvas (`Clip.limit`, `lib/video.js`), so the effects, the flash count and "Save picture" all work at the drawn size. A new
  size makes a new session, as a clip of another size does. A video already within the cap is drawn at its own size, and the
  test video (512 by 288) has no choice. "Save video" draws at the video's own size, whatever is chosen here, or at the size chosen in the Save panel. In the tests' Chromium,
  which draws WebGL in software, lsd-draft at 1 on a 1920 by 1080 clip drew 0.12 new frames a second before the cap and 0.52
  at 1280 by 720 (`web/tests/measure_live_play.mjs`, on a machine other work shared, 2026-12-03; `docs/reports/WB-29.md`).
- **Auto** (WB-51, `lib/keepup.js`; every figure guessed). Auto starts at a cap of 1280 and steps down when the play falls
  behind, to 960, 640 and 480: three steps at most, and never below 480. A rung that would not change the drawn size is not a
  step, so a video of 800 by 450 goes from its own size to 640 and then 480, and a video within 480 never steps. It only steps
  down. The cap goes back to 1280 when another video is chosen, when the profile changes, and when Auto is chosen again
  after another choice; the intensity, "Another version" and an effect shown alone leave it as it is. The camera under
  Auto is drawn at 1280 and never steps, and the test video has no choice.
  - **Falling behind** is judged as each new frame of the playing video is about to be drawn, from the frames the video
    showed by then (`presentedFrames` of `requestVideoFrameCallback`, which `Clip.watch` passes to its callback) against
    the new frames drawn. A step draws that very frame smaller. Where the browser cannot count the frames shown, they are
    taken from the video's time at an assumed 30 frames a second, so a video of under 30 frames a second can be judged
    behind when it is not.
  - Nothing is judged while the video is paused, after a seek, while the tab is hidden, or in the first second after
    play starts, a seek ends, the tab is shown or the size changes. The count starts at an anchor: the first new frame
    after play starts or the tab is shown, or the second after a change of size or a seek (a new size and a seek back make
    a new session, whose first frame is slow), moved on to the last new frame within that first second.
  - A judgment is made over 2 to 3 seconds of frames after the anchor. The page steps down when it drew under two in
    three of the frames shown and under 20 new frames a second. So five in six or more never steps; under half and under
    10 a second steps as the draw in progress 3 seconds into judged play ends, however slow the draws are; and a video of
    60 frames a second drawn at 30 does not step. In the tests' Chromium, which draws WebGL in software, the LSD draft at 1
    on a 1280 by 720 clip stepped to 960 at the end of the first draw after Play, 2.5 seconds in (2026-12-08, on a
    machine other work shared).
  - While Auto has stepped down, the note under the picture (`#preview-size`) says the picture is drawn smaller, at the
    size drawn at (`640 by 360`), so that it keeps up with the video, and that "Save video" draws at the size its own
    panel gives. Its words change only at a step.
- **No whole frame is read back** while a video plays (WB-29). `Session.frame(..., { read: false })` draws the frame onto the
  canvas and reads back only the flash count's 576 block means; "Save picture" reads the frame from the canvas when it is
  pressed. A still picture is still read back whole, as `window.sensorium.render` gives its pixels.
- **The timing line** (WB-29). With `?timing` at the end of the page's address, a line under the picture (`#timing`) gives,
  over the last 5 seconds of a video's play, the mean milliseconds a frame takes to read from the video, to draw (the upload and
  the effects, waited for by a read of one pixel of the result), to follow (the session's one follow: its small picture and
  its read-back, WB-52; 0 with no effect that follows, and not in the draw's figure), to count (the block means and their read-back) and to read back
  whole (0 in live play), with the new frames drawn a second and the size drawn at. It is for reading on one's own device.
- A video whose size changes while it plays is not handled: the page reads the size when the file is opened.
- If drawing takes longer than a frame, the frames that were presented meanwhile are not drawn: the next draw is
  of the newest. Nothing queues.
- The video's sound plays as it is, unless the profile has a `sound` list (below, "Sound").
- "Save picture" saves the whole frame on show as it is drawn, at the capped size: what was on show, tracers included.
  "Save video" saves the whole video at its own size, or at the size chosen in the Save panel (below, "Saving a video").
- A file the browser cannot play is refused with a message that names MP4 with H.264 and WebM. The object address
  of a file is released when another file replaces it, and at once for a file that could not be played.
- `window.sensorium.lastRender()` is the last picture drawn through the API, not a video's frame. A test reads a
  video's frame from the visible canvas.
- The page listens for `play`, `pause`, `seeked` and `ended` on the clip's `events`: for a chosen video that is the
  `<video>` element itself, and for the test video an object of its own (below), so that nothing that is not a video is
  called one. Neither ever fires `ended`, since both loop (WB-53): the listener is kept and does no harm.

## Sound

The page changes a chosen video's sound, and the test video's, when the profile has a `sound` list (WB-28). It is built to
the Python's `render_sound` (`sensorium/sound/render.py`) and nobody has listened to what it makes. The five drafts in
`profiles/` have the `sound` lists of the drafts in `docs/drafts/` they copy, so their sound is heard on any video with sound
and on the test video.

- **The camera.** The camera has no sound to change. In camera mode a box plays the profile's made sounds alone (`knocks`,
  `heartbeat`, `tinnitus`, `static` and the voices) in headphones, at levels that follow the room the microphone hears, under a
  guard of its own (AU-21, below, "The camera"). Each of the five is cut in place (its `maker`), and a clip's `apply` calls it
  once over the whole clip.
- **What it plays.** Every sound effect of `sound-effects.json` (AU-06b): `auditory-suppression`, `auditory-distortion` in its
  four parts (a wavering pitch, a swept comb, echoes and a distant room, `lib/sound/auditory-distortion.js`, whose parts
  can follow the sound since AU-11: they fall back toward nothing over 30 ms when the sound changes or stops and build again,
  by the Python's envelope line for line, within 1e-6 in `tests/sound.test.mjs`), the voices of
  `auditory-hallucination`, every phrase cut from recorded readings (below, AU-12; none made in code since AU-18), `tinnitus` (a drone or buzz, a wavering whine and a crackle,
  `lib/sound/tinnitus.js`), `knocks` and `heartbeat` (AU-10, below), `auditory-misinterpretation` (AU-14, below), `auditory-enhancement`, `orbit` and `pulse` (AU-17, below), and `static` (AU-22, `lib/sound/static.js`: a band of noise, held or in bursts, which the deliriant and DMT drafts use; held within 1e-6 of the Python in `tests/sound.test.mjs`, measured at most 1.32e-14 on the lane's clips, 4.9e-16 over two clips of 30 seconds that hold bursts, and 9.9e-15 with a rise, the band moving within the clip). Each is the Python module's arithmetic, line for line, and each has its box. `static`'s band runs here one sample at a time; the Python works the same recurrence a block at a time.
  `auditory-suppression`'s `blinks` and `dip` (AU-13) dull and dip the sound while the picture's blinks close the view: the worker
  is handed the profile's picture effects and the picture's hand-set values, finds the `blinks` effect and lays its blinks from the
  seed the page gives the picture's blinks (`defaultSeed` of its place), so the sound closes with the picture (`viewClosed` in
  `lib/sound/render.js`). Moving a slider of the picture's blinks makes the track again. Every draft in
  `docs/drafts/` plays, its voices too, and none names `recorded`, which AU-18 removed. Measured largest difference from the Python's
  `render_sound` in `tests/sound.test.mjs`: 8e-15 for `tests/profiles/distortion.json`, 1e-16 for
  `tests/profiles/tinnitus.json`, 2e-14 for the psilocybin-20 draft and 6e-15 for dmt-21.
- **A sound that follows the places at the top** (AU-23, `docs/PROFILES.md`, "A sound that follows the places at the top").
  A sound parameter's `places` multiplies its value by a factor for the place the picture's `geometry` shows at the top and
  adds a part over each change. `lib/sound/render.js` works out the picture's own place schedule at the sound's control
  times (`placesAt`, with `placeAt` of `effects/geometry.js` and the seed the page gives that `geometry`, which
  `renderSound`'s `geometrySeed` can replace) and the factor at each (`placeFactor`). The DMT draft's tinnitus, pulse, room,
  muffling and static follow it (guessed; nobody has listened). Two limits:
  - The camera's sound does not follow the places yet: there a parameter with `places` takes its `wheel` factor at all
    times, eased in by the geometry's own `places` (`wheelFactor`, used by `lib/sound/stream.js`). The DMT draft's static
    and crackle at the top are 0 for the wheel, so they stay silent in the camera.
  - A sound slider's read-out shows the value before the place's factor. The Matched copy keeps `places` on a parameter
    moved by hand.
- **How the track is made.** The chosen file's sound is decoded once with `decodeAudioData`, at the rate of the page's
  `AudioContext` (44,100 in the tests' Chromium), and handed to a worker (`lib/sound/worker.js`, a module worker loaded by a
  relative address). There `lib/sound/render.js` runs the profile's `sound` list over the whole clip in 64-bit numbers, as
  `render_sound` does: each value is read from its curve and waves at control points 0.01 seconds apart and runs in straight
  lines between them, the effects run in the profile's order, and the result goes through the loudness guard
  (`lib/sound/guard.js`, the arithmetic of `sensorium/sound/guard.py`) with the caps of the video's own sound, always.
  Nothing in the page switches the guard off. A sound slider set by hand is held at that value at every time; with none set
  the track is the Python's within 1e-6 (`tests/sound.test.mjs`), and within 1e-5 as the 32-bit buffer the page plays
  (`tests/sound-page.test.mjs`). Measured in the tests' Chromium on the shared machine at 44,100 a second: 0.8 seconds for
  a 60-second stereo clip through the suppression and the comb (about 0.9 from choosing the profile to the track in place),
  and 4.2 seconds through the suppression and the voices of the deliriants-8 draft at 1 (about 4.4). The old track plays
  meanwhile.
- **The voices** (`auditory-hallucination.js`, WB-28 step 4) are the Python's arithmetic, with its recurrences worked as plain
  loops. Since AU-19 (2026-12-04) they take their level from the clip's sound before the profile's first sound effect (`source`,
  which `render.js` hands every effect), as the Python does, so a profile that muffles the room first does not muffle them
  (tested in `tests/sound-recorded.test.mjs`). The rest of the arithmetic is as before: recurrences as plain
  loops, its rounding of a half to the even number and NumPy's sums in pairs, so that the same phrases start at the same
  samples. They draw every number from the whole-number hash (`lib/hash.js`) and one seed. The Python draws that seed from
  the stream its renderer gives the effect, which the page does not have; the page takes `defaultSeed(place, name)` of
  `lib/seed.js`, as it does for a picture effect. So the page and the command line give different voices for the same
  profile (the orchestrator's choice of 2026-12-03), each the same on every run, and each held to the same modules: the
  command line's to `sensorium/sound/effects/auditory_hallucination.py` by its own tests, the page's to this module, and
  this module to the Python's in `tests/sound.test.mjs`. Given the Python's seed (`seeds` in `renderSound`), they are the Python's within
  1e-12 in the tests. The track heard and the sound saved are made at different rates (the page's and 48,000), so their
  phrases and pitches are the same and their noise is not, as between two rates in the Python.
- **Tinnitus** (`tinnitus.js`, AU-06b) takes its seed as the voices do, and draws every other number from the hash. Its whine
  and crackle hold themselves to half of the guard's held cap: `render.js` hands every effect the guard's caps (`caps` in its
  context, as the Python's `SoundContext.caps`). Its clicks are drawn in seconds, so the heard and the saved track have
  clicks at the same times and noise that differs. Each part's level follows the input's level, the sound before the
  profile's first sound effect, which `render.js` hands every effect (`source` in its context, as the Python's
  `SoundContext.source`), not the sound it is handed: the main session's choice of 2026-12-03 (AU-07b), so that the DMT
  draft's ducking of the scene before it turns the scene down under the buzz and not the buzz with it.
- **The tone step** (AU-06b) is in the page's guard, last, as in `sensorium/sound/guard.py`: the high band over 1250 Hz of the
  sound is held to `toneCap` over 0.4 seconds and `heldCap` over 8 seconds, both worked out from the video's own sound, by a
  gain line and then one constant over the whole track. Its two filters run straight through, one sample at a time (the
  Python works the same recurrences in pieces, equal within 1e-12). Within 1e-16 of the Python's samples where it acts, in
  the tests. Measured in a module worker of the tests' Chromium on the shared four-core machine, for 60 seconds of stereo
  at 48,000: the caps take about 105 ms (about 40 without the tone step) and the guard about 160 ms where the tone step finds
  nothing to do and 225 to 265 ms where it acts (about 95 to 130 without it). The tone step acts on none of the lane's profiles
  over the test sounds that `tests/sound.test.mjs` runs (distortion, tinnitus, psilocybin-20 and dmt-21).
- **Knocks, steps and the slow heartbeat** (`knocks.js`, `heartbeat.js` and `modal.js`, AU-10 part 2) are the Python's arithmetic
  (`sensorium/sound/effects/knocks.py`, `heartbeat.py`, `sensorium/sound/modal.py`) in the same way as the voices: plain loops for
  the resonators and the low-pass, the rounding of a half to the even number, the hash of `lib/hash.js` and one seed, so that the
  same events start at the same samples. A knock or a step is a short impulse into a few damped resonances (every one falls by 60 dB
  in under a second, so nothing is held), a beat two low thumps; each is set by the clip's own largest sample over the 3 seconds
  before (half of it at `amount` 1, or half of -20 dB of full scale over quiet sound), and the loudness guard runs after them as
  after every effect. Given the Python's seeds they are the Python's within 1e-12 in the tests (`tests/sound.test.mjs`: the sweep,
  the noise and the clicks through `tests/profiles/knocks.json`, `heartbeat.json` and `docs/drafts/deliriants-30.json` at 0, 0.5 and
  1). With no seed the page's is `defaultSeed(place, name)`, so the page and the command line place the events differently, each the
  same on every run. They need nothing of the page but their entries in `sound-effects.json`, which lists them. Nobody has rated
  either, and every figure of both is guessed. The page's `deliriants-draft` has both, now as a copy of deliriants-15 (2026-12-03; AU-12 gave it the recorded voices).
- **The clip's own sound heard as voices** (`auditory-misinterpretation.js`, AU-14) is the Python's arithmetic
  (`sensorium/sound/effects/auditory_misinterpretation.py`) in plain loops: now and then, for a phrase of 1 to 3 seconds, the
  clip's sound above 150 Hz is split into 6 to 24 bands, each given the level of the same band of a phrase of the voices
  (cut from the readings, which `voices.js` fetches for this effect too; since AU-18 none is made in code), and held block
  by block to be no louder than what it replaces; where the clip is silent nothing speaks. Given the Python's seed and readings
  it is the Python's within 2e-14 in the tests (`tests/sound-misinterpretation.test.mjs`: a steady noise and the test video's
  room through `tests/profiles/misinterpretation.json`, and `docs/drafts/deliriants-17.json`). The page's
  `deliriants-draft` uses it second in its sound list, after the muffling, from the middle of its slider (2026-12-07, from
  reply 044's values). Nobody has listened to it, and every figure is guessed.
- **Clearer, circling and throbbing sound** (AU-17): `auditory-enhancement.js` (a presence lift at 2 to 8 kHz, a warmth lift
  under 250 Hz and a wider stereo image), `orbit.js` (the sound moves from ear to ear and back) and `pulse.js` (the level rises
  and falls, with a low-pass swept in step) are the Python's arithmetic (`sensorium/sound/effects/auditory_enhancement.py`,
  `orbit.py`, `pulse.py`) in plain loops, within 1e-6 of `render_sound` through their test profiles in the tests
  (`tests/sound-enhancement-orbit-pulse.test.mjs`). `orbit` makes a mono clip's sound two-channel. The page takes that: the
  player makes its buffer with the track's channels, not the video's; a crossfade between a one-channel track and a
  two-channel one copies the one channel to both ears first (`compose.js`, `widened`), as a browser plays one channel to two
  speakers; and a saved video encodes as many channels as the sound it writes has (`save-video.js`). The caps stay those of
  the one channel, so each ear is held to the level the clip had (`tests/sound-orbit-page.test.mjs`). No page profile uses
  any of the three yet (DR-06 is to). Nobody has listened to them, and every figure is guessed.
- **How it is played.** While a profile with a `sound` list is in use, the video element is muted and the track plays with Web
  Audio from the video's time. What the track follows is a timeline (`lib/sound/player.js`): any `<video>` element
  (`videoTimeline`), the page's own or another one that plays in its place (`SoundPlayer.follow`, kept for a rendered copy of
  the clip, WB-29), or the test video (`clipTimeline`), whose clock it reads between frames and whose room it loops. A chosen video's element loops (WB-53), and the track loops with it (`videoTimeline`'s `loop` is
  the element's). It starts on play, stops on pause and at the end of an element that does not loop, starts again at the new
  place after a move of the position (a move or a start that finds the track already in step at the video's rate, as a
  chosen video's own loop does, starts nothing), follows the playback rate, and starts again at the video's time whenever it has drifted more than
  30 milliseconds from it (looked at ten times a second). Each start and stop fades over 5 milliseconds, one after the
  other. At a rate other than 1 the pitch moves with the speed, while the element's own sound keeps its pitch (not handled
  yet).
  At a chosen video's loop the browser pauses the video for a moment while it seeks to the start, so the drift check may
  start the track again once a loop; the join is a hard cut in the clip's own sound, as it is on the test video; and a change
  of the settings near the end of the course waits for the wrap (`bringIn`), as it does on the test video (WB-53).
- **When the settings change.** The profile, the intensity, a sound slider or the tick box makes the track again in the worker.
  The old track plays until the new one is ready. The new one then comes in at a place 0.75 seconds ahead of the video (at
  the place itself while the video is paused), with a crossfade of 50 milliseconds. On a slow device it comes in further
  ahead (WB-56): the page measures how long each switch takes while the video plays, from the ask to the track ready to
  play, and where the last one took over 0.24 seconds the next ask is `1.5 * took - 0.24` seconds further ahead, up to 3
  seconds in all (all guessed), and on a clip that loops up to the clip's end less 1.15 seconds. Where a switch still comes
  too late at the longest lead, or 8 tries go by, the new track starts where the video is, as after a move of the position
  (the old fades out over 5 milliseconds and then the new fades in); each track was guarded whole, and a window across the
  join holds the end of one and the start of the other, as at a move. What is heard there, the old track, the
  two mixed and the new one, goes through the guard as one sound (`lib/sound/compose.js`). [Two tracks, each under the caps,
  can be over them mixed: the loud part of one beside the loud part of the other.] It is held in two parts. The guard is worked
  over 0.5 seconds before the crossfade and 1 second after it (the level step, the peak step and the high band's 0.4-second
  windows), which gives the guard of the whole to rounding for those (tested), and up to there the new track is the old one
  sample for sample, so the page changes the buffer it plays without a seam. Then the tone step's 8-second windows of the
  high band are held over the whole sound as heard, by lowering only what comes after the change: where a window that holds
  a block after the change is over the held cap, the blocks after it are lowered by the gain that brings the window to the cap
  with what came before it left as it was (`holdAfter`, tested to be under every cap, with every sample before the stretch the
  old track's). After a change from one held high tone to another, the new sound may come in quieter for up to 8 seconds;
  nothing heard is ever over a cap. [AU-06b found that an 8-second window of the high band that straddles the change was not
  seen by a stretch of 0.5 and 1 second: two tracks, each a 6 kHz tone on its own side of the change and each under the held
  cap by itself, came out 1.10 times over it. The stretch was made 8.5 and 9 seconds on 2026-12-03 to see it, and the new track
  was then asked to come in 8.75 seconds ahead: on a clip with less than that left it never came in, and on a longer one it was
  heard 8.75 seconds late. WB-30 put the stretch back and holds those windows forward only.] `tests/sound.test.mjs` holds
  the hold for a tone of 4 seconds on each side of the change, for an old tone held right up to the change that is under the
  cap alone, and for a clip under 8 seconds, and `tests/sound-page.test.mjs` holds that a change of the profile or of the
  intensity is heard within 2 seconds of the track being made, on a clip and on the looping test video.
- **Levelling** (AU-16). A box, "Level the sound", shows whenever a video's sound (or the test video's room) has been read. It is
  ticked by default and remembered with the page's other settings (WB-31, "Compare, keys and what the page remembers"; a browser that
  keeps nothing gets it ticked). With it ticked, the worker levels the decoded sound (`level` in `lib/sound/guard.js`, the arithmetic of `level` in
  `sensorium/sound/guard.py`) before it works out the caps, so every track is made from the levelled sound and held to its caps: one
  gain for the whole clip that brings its level to -23 dB of full scale, no higher than puts its largest sample at -1 dB, by at most
  +24 dB, and never down (`docs/SOUND.md`, "Levelling, and what the loudness guard holds to"; the figures are guessed). Levelling is
  a change of volume, as the listener's own knob is, not an effect: with the box ticked the page plays the levelled sound at every
  intensity, and intensity 0 gives the levelled input with no effect applied. With a profile that has no `sound` list the levelled
  sound plays here and the element is muted (`SoundPlayer.active`), except where levelling leaves the sound as it is (a gain of 1),
  when the element plays its own sound, which is the same. Unticked, the page plays as it did before AU-16. Turning the box on or off
  makes the track again from the start (the sound, its caps, the track), and the new track comes in whole, with no crossfade: the
  old one fades out over 5 milliseconds and the new one fades in, as after a move of the position. Save video levels its own cut of
  the sound at its own rate with the same function, then writes it `LOSSY_MARGIN` down; its gain is not held to the playing
  track's, since the span and the rate differ. The page's gain is the Python's within 1e-9 on the same samples (measured: 0 to
  1.4e-14 apart, `tests/sound.test.mjs`; 6.8e-14 on the test clip in the browser, `tests/sound-page.test.mjs`).
- **The tick box.** "Change the sound as the profile does" shows while a video's sound has been read and the profile has a
  `sound` list. It is ticked whenever a profile is chosen. Unticked, the track is the video's own sound, brought in the same
  way. The line under it names the sound effects, says what each does, and says that the changed sound is never louder than
  the levelled sound's loudest moment while "Level the sound" is ticked, or the video's own while it is not. Once a changed track has been heard, a profile without a `sound` list plays the video's
  own sound through the same path, so that the change back is under the guard too.
- **The test video's sound.** The test video has a quiet room made in code (`lib/sound/room.js`): noise from the whole-number
  hash through a running average of 0.5 milliseconds, and five soft knocks of 95 to 120 Hz that die away over about a tenth of
  a second, the whole set to -40 dB of full scale (under the guard's quiet level, so its caps are the quiet ones), 10 seconds
  that loop with the picture, the same on every run. Nothing recorded is used. It plays whenever the test video plays, as it
  is or as the profile changes it. It is not put in a saved video, and the words when one is ready say so.
- **The sliders.** Each entry of the `sound` list has a box of its own after the picture's, named by the effect's title in
  `sound-effects.json` and "(sound)", with a
  slider for each parameter in the page's own style (`.sound-param`, ids `sound-<place>-<parameter>`). They show the value at
  the video's time, as the picture's do. Reset puts them back too.
- **Recorded voices** (AU-12, AU-18). Every phrase of the voices, and every misheard phrase's speech, is cut from four LibriVox
  readings (AU-08): public-domain recordings of 30 seconds each, mono at 24,000 a second, in `sounds/voices/` and credited in its
  `SOURCES.md`. No voice is made in code: until AU-18 (2026-12-04) a parameter, `recorded`, chose between the readings and voices
  made by formant synthesis, and the owner asked for the ones made in code to go. A profile that names `recorded` is refused as one
  that names any unknown parameter is (tested). `lib/sound/voices.js` reads the four files by relative URL (`fetch`) and decodes
  them with an `OfflineAudioContext` of 24,000 a second, so that nothing is resampled, **only when** an `auditory-hallucination`
  or `auditory-misinterpretation` entry's `amount` is above 0 at some intensity (a point of its curve or of a wave's depth) or a
  visitor moves its `amount` slider above 0 (`usesRecorded`),
  **once a page**, and hands them to the sound worker (`{ type: 'voices' }`), which keeps them for every track after. A page with
  no such profile never asks for them. The worker cuts the grains, whispers by linear prediction and works the FFTs it needs
  (`lib/sound/fft.js`, a radix-2 transform in plain JavaScript, no library) as the Python does
  (`lib/sound/auditory-hallucination.js`, `recordedSound`). Given the Python's seed and readings the page's track is the
  Python's `render_sound` within 1e-6 (`tests/sound-recorded.test.mjs`: noise and silence at two rates, a whisper-heavy, a
  murmur-heavy and a mixed setting at `vary` 0.4 and `deep` 7, and the draft deliriants-14, under the caps), measured at AU-12
  1.3e-9 at most for whispers and 1.2e-14 for murmurs. The sliders of `vary` (how far a phrase's nearness moves
  from its voice's own) and `deep` (how far down a deep voice's murmur may move, in semitones) are there as for any sound
  parameter. What the browser decodes is not quite what the Python reads: Chrome divides a positive 16-bit sample by 32767 and a
  negative one by 32768, where ffmpeg divides both by 32768, so the browser's positive samples are 1.00003 times too large
  (largest difference 1.5e-5, under one 16-bit step, on 720,000 samples a reading; the negative and zero samples are equal;
  measured in `tests/sound-recorded-page.test.mjs`). `readVoices` puts every sample back on the whole number over 32768 that it
  came from (`wholeSteps`), after which the browser's samples equal the Python's bit for bit (tested). If the readings cannot be
  read or decoded, the page adds a sentence to the sound's line under the tick box saying so, leaves every phrase out (none is
  made in code in its place, the owner's word of 2026-12-04; tested), and refuses nothing. Reading and decoding took under a second in the tests'
  Chromium; a 60-second stereo clip through deliriants-14's sound at 1 took the worker 4.6 seconds (measured, not held; the
  suppression and the voices of deliriants-8 took 2.7). The sentence is put there by `SoundPlayer.onChange` (`lib/sound/player.js`),
  which appends `voicesNote` to `#sound-note` after the page writes the line.
- **What is left alone.** A picture, a video with no sound the browser can read, and a profile without a
  `sound` list (while no changed track has been heard for this video): the element plays its own sound, as before, and the
  tick box does not show. A sound of more than two channels is not changed (the Python refuses it too).
- **Not held.** A move of the position puts two places of the track side by side, as the video's own sound does: a stretch of
  0.4 seconds across a move is not held to the caps. The 32-bit buffer that plays rounds the guard's 64-bit samples. The tone
  step leaves unheld what the Python's text says it leaves (a tone is not told from noise, one bright burst raises the held
  cap for the whole clip, nothing knows the listener's volume), and across a change of track its 8-second windows are not
  held (above).
- **What it relies on.** `decodeAudioData`, `AudioBufferSourceNode` with sample-timed `start` and `stop`, `GainNode`, module
  workers, and `requestVideoFrameCallback` for the picture as before. The browser starts sound only after a visitor's press:
  the Play button resumes the `AudioContext`.
- **The test hook.** `window.sensorium.soundState()` says where the sound stands (`state`, `mode`, `position`, `videoTime`,
  `muted`, `playing`, `rate`, `fallbacks` (how many tracks came in where the video was because no switch came in time, WB-56),
  what the worker said of the last track made, and `asked` and `done`: how many times the sound
  has been asked for, and the newest of those asks that has come in, so that a test waits for the track it asked for), and `window.sensorium.soundTrack(which)`
  gives a copy of the last track made (`'made'`), of the sound the effects start from (`'input'`: the video's own sound,
  levelled while "Level the sound" is ticked) or of the video's own sound as decoded (`'own'`), as base64 of 32-bit floats.
  `soundState()` also gives `levelling`, the gain levelling gives this video's sound, and `levelled`, whether the track is made
  from the levelled sound (AU-16).
  `window.sensorium.soundFollow(video)` moves the track to another `<video>` element, and
  `window.sensorium.videoElement()` gives the page's own one, which is not in the document.

## The test video

"The test video" (`#test-video`, under "Use your own", beside "Choose a picture or a video") plays a clip that the page makes itself, so that
a visitor can try the effects on something that moves without bringing a file. No video file exists: no video file is
committed, and no sound file but the readings of `sounds/voices/` (`tests/test_rules.py` fails if one is). `lib/test-clip.js` makes each frame in script from `photo.png`
(above, "Files"), by plain arithmetic on its bytes, with no use of the graphics card, and `tests/testclip.py` makes the same
frames in the Python. The tests hold the two to the same bytes. Its sound is a quiet room, made in script too (above,
"Sound").

- **The clip.** 640 by 360, 24 frames a second, 240 frames, 10 seconds, looping, no sound. Frame `i` is at `i / 24` seconds,
  which is the `seconds` the effects are given, as `sensorium render FOLDER --fps 24` gives frame `i`. The photograph is slid
  by 0.1 of the view's height and enlarged by 5 percent, there and back (`frame_at` of `tools/make_test_clip.py` at `u = t /
  5` up to 5 seconds and `(10 - t) / 5` after, in 64-bit floats, rounded half to even). A yellow disc of soft edge (the
  colour of `sensorium.synth.disc`'s) goes round over it once every 5 seconds, so that tracers has something to follow. The
  work order WB-15, "The clip", has every number.
- **How it is loaded.** As a chosen video is: the newest choice wins (a second press, or a file chosen while the photograph
  is read, leaves one clip), what was on show before is let go of, the guard and the counts start afresh, the transport and
  the note about saving a video show, and the clip starts paused at frame 0. Choosing a file afterwards lets it go. The
  photograph is read once, on the first press, not when the page starts.
- **The words.** While it is loaded, and only then (not beside a visitor's video), `#test-video-note` beside the picture
  says that it is a test video made in the page from the photograph, with the photograph's title, its author, CC0 1.0 and
  its address on Wikimedia Commons, in the page's small text. It is kept that short so that on a phone of 320 by 568, with
  the guard's words showing too, the held top part leaves at least 120 pixels for the controls (`tests/test-clip-phone.test.mjs`);
  what the clip does (above, "The clip") is said here and not on the page. The address is written without its scheme, since
  no file of the page may name another site with one (`tests/ui.test.mjs`).
- **Its clock.** `TestClip` has what the page uses of `Clip`, with the same meanings. The frame on show is a whole frame, and
  its index changes in two places only: the animation-frame step inside `watch`, and `seek`. `frameTime`, `time` and `grab()`
  read that index, so a frame's pixels and its second always belong together. Playing, the index is `(start + floor(elapsed
  * 24)) % 240`, from `performance.now()` since `play()` or a seek; a frame the page is too slow to draw is skipped, as a
  video's is. A seek goes to frame `floor(seconds * 24 + 1e-9)`, held to 0 to 239, exactly: the position slider lands on the
  frame it names. `grab()` hands out a copy of the kept frame, and the last frame made is kept, so a redraw does not make it
  again.
- **The loop.** After frame 239 comes frame 0, and the second goes back. The page takes a second that goes back as playing
  on from the end of a video (`renderClipFrame` in `app.js`): the session is given up, so tracers' memory starts again at
  frame 0, as at a chosen video's own loop.
- **Flashing.** The clip's own flashing, counted by `sensorium flash` over its 240 frames at 24 a second, is 1.5 flashes of
  the worst block in a second (in the second from 0.62 seconds), with no block over the limit and the same over two loops
  back to back. The effects' frames are counted by the guard as a video's are.
- **For tests.** `window.sensorium.testFrame(i)` is a promise of frame `i` as an ImageData, made by the code the test video
  plays with, so that a test can feed `clip(...)` the frames the page plays.

## Saving a video

"Save video" (`#save-video`, beside "Save picture" in the Save panel of the main row) shows while a video or the test video is loaded (WB-27). It makes a WebM
file of the video drawn through what the page draws now: the profile or the single effect, the intensity and the sliders as
they are when the button is pressed. It is in `lib/save-video.js`, with the file written by `lib/webm.js`.

A line under the picture (`#preview-note`, 2026-12-08, at the owner's report that the preview falls far behind on their
device) says so to a visitor while a video or the test video is loaded: a playing video is drawn as fast as the device can
draw it and skips frames on a slow one, and "Save video" draws every frame. Where "Drawn at" is offered (not the test video)
it adds that a smaller size plays more smoothly, or, once Auto has stepped down (WB-51, above, "Video"), the size the picture
is drawn at so that it keeps up and that "Save video" draws at the size its own panel gives. It is not shown for the camera or a picture. `flash-notice-own.test.mjs`
and `camera.test.mjs` check where it shows.

- **Frames decoded from the file** (WB-55, `DecodedFrames`). Where the browser can, a chosen video's frames are decoded from
  the file by WebCodecs' `VideoDecoder`, with no `<video>`, so a save goes on while the tab is hidden or covered (the owner's
  report of 2026-12-08: the save stopped unless the tab was in front). `lib/demux.js`, our own reader with no library, lists the
  first video track's compressed frames: of an MP4 or MOV (`moov` and its sample tables; an edit list of one entry at rate 1 is
  applied as ffmpeg's reader, and so Chromium, applies it, the frames before and after the edit decoded and dropped; an empty
  edit, more entries, another rate or a fragmented file is refused) and of a WebM or Matroska file (Segments and Clusters of
  unknown size walked to the end; laced frames refused). It gives the codec string (H.264 from `avcC`, AV1 from `av1C`, VP9
  from `vpcC` or else the first key frame's header at level 1.0, VP8), the coded size, the turn of the picture and its colour
  tags. Each frame's bytes are read by a slice of the file. The decoder is fed in decode order, at most 4 frames queued, and
  the frames come out in presentation order, each at the time `<video>` gives it; each is drawn at the save's size, turned as
  the file says (the container's angle counts anticlockwise and WebCodecs' clockwise, so the decoder is told `(360 - angle) %
  360`), and the decoder is told the file's colour tags. A track that does not say its matrix has its colour chosen by
  looking, once a save, while the tab is in front (the save starts from a click; `pickColour`, round 2): the first frame inside
  the edit is decoded as BT.601 and as BT.709 and drawn beside the frame a `<video>` of the file shows at that time, at most
  180 lines high, and the nearer is taken where it is within 3 levels on average; where neither is, or the `<video>`'s frame
  is not had within 5 seconds, the save is played. [A rule by codec and height measured in Chromium 158 (`colourFor`, which
  now only orders the two tries) did not hold on CI's Chromium 153, which draws untagged VP9 and AV1 as BT.709 where 158 draws
  them as BT.601 (docs/reports/WB-55.md, round 2).] The look's decoder does the same: its waits end at once on Stop,
  and a flush of it that has not settled in 10 seconds ends the look with no second try, and the save is played (WB-57).
  The decoder's waits end at once on Stop,
  and 10 seconds with no output and no dequeue, a frame out at a time the file has not, or fewer frames out than the edit
  holds is a decoder failure, and the save starts again played (round 2). A turn between frames, so that "Stop" and the progress are seen, is a
  `MessageChannel`'s message, which a hidden page does not slow; no timer or animation frame is waited on. `saveVideo`'s
  `reader` is `'auto'` (the default: decoded where `VideoDecoder` and `EncodedVideoChunk` exist, the container is read and
  `isConfigSupported` takes the track, with its turn, and played otherwise), `'played'` or `'decoded'`; the result's `reader`
  says which made the file (`'test'` for the test video). A decoder that fails, before or after frames were drawn, starts the
  save again from the start with the played reader. A picture mirrored or scaled by an MP4's track matrix, a Matroska
  projection, and HEVC are refused to the played reader. `demux.test.mjs` holds the reader to ffprobe, `save-decoded.test.mjs`
  holds a decoded save to the played save of the same file (frames, times, colour, the edit, the turn) and the way back, and
  `save-hidden.test.mjs` a decoded save that goes on while the page is hidden with its timers slowed. A known limit: a real
  hidden or covered tab has not been tried, only the page's own fake of one, as for HK-16 below. CI's test Chromium
  (153.0.8010.12, run 48102784711) and the builder's (158.0.8127.88) both decode `avc1.42E01E`, `avc1.640028`, `avc3.640028`,
  `vp8`, `vp09.00.10.08` and `av01.0.04M.08`, and refuse a bare `vp9`, `hvc1` and `hev1` (`save-decoded.test.mjs`, check 8).
- **Each frame at its own time.** The save does not record the screen. Where the file is not decoded (above), for a chosen video
  it opens a second `<video>` of the same file, muted, and plays it; in the `requestVideoFrameCallback` that presents a frame it pauses at once, reads that frame and
  draws it, and only then plays on to the next. The video waits while a frame is drawn, so a slow card skips nothing. A frame
  presented as the video loads, before it plays, is taken first. If the browser skips a frame all the same
  (`getVideoPlaybackQuality().droppedVideoFrames` rises, `presentedFrames` steps by more than one, or the frame comes later
  than the last frame read by more than 1.5 times the smallest step between two frames read so far, guessed), the save goes back
  for it: the paused video is moved to just before the frame it reached, which shows the frame before it, and so on back to
  the last frame read; those frames are then read in order and the video plays on. At the end the video is moved to its
  end, so that a skipped last frame is read too; where the video lasts longer than a frame past the last frame given, that move is
  made again from another frame, up to three times in all (`lastFrame`, HK-12: a frame shown later than the save waits lost the last frame, with no error). Each move waits for the frame it asked for and passes over any other
  (a frame of an earlier move can be presented late), for a second after the move has ended. A move that shows nothing is
  made again from another frame, three times in all (`find`: on CI's runner a move back to a frame showed nothing). A
  frame gone back for is asked for at the middle of its span, half way to the frame after it (`moveTargets`: on CI's
  runner a move to just after a frame's own time showed the frame before it, since a file keeps rounded times). The check of
  gaps is for a skip that neither count tells of (HK-13: on CI's runner on 2026-12-07 a save ended "done" a frame short); a
  clip with uneven times sets it off where nothing was skipped, and going back then finds nothing between and costs time.
  Where a move for a frame gone back for shows another frame, the frame is searched for from both sides: after an earlier
  frame the next move is half the smallest step read later, after a later frame half that step earlier (never before the
  frame's time less one step), and once both sides are known half way between them. The search stops where the two sides are
  less than a millisecond apart, at the video's end, or after enough moves to cross twice the mean step, at most 16
  (`searchPlan`, `searchTarget`; HK-13: on a clip with uneven times Chrome showed after a move the first frame whose
  estimated end is past the time asked for, estimating a frame's length at about the mean step, so a frame after a short one
  was not shown by a move to the middle of its span, and on CI a move by the span before a frame came to the frame after it).
  A frame read while the video plays is read from a `VideoFrame` made from the video, whose time says which frame is on show;
  where it is not the frame the save was given, the picture is not used, and the paused video is moved back to the frame
  given, read there, and plays on from it (`read`; HK-14: a short frame can be read after the next one is on show, and the
  save then wrote the next frame's picture at the short frame's time). The time of a `VideoFrame` is taken only once it has
  been checked in the save, once, on the first frame read while the video is paused: the frame presented as the video
  loads, or, where that one was missed or told late, the first frame read after a move. A `VideoFrame` made from the video
  there must have the time of the callback that presented the frame, within half a millisecond (`checkClock`). Until the
  check has passed, and for the whole save where it fails or no `VideoFrame` can be made, a frame read during play is drawn
  from the element and nothing is gone back for as read late. [HK-15: in Chrome the two times are equal to the microsecond,
  and no other browser has been tried. In a browser whose times differed for every frame, every frame would have been gone
  back for with a move: the file right, the save many times slower. Where the first frame is given during play, the clock
  stays unchecked until a frame is read after a move.] A frame that the next one follows by less than the display can show
  (2 ms in the test) may be left out of a saved video; the frames either side keep their own times. [HK-15: the browser did not
  put such a frame on show in play, in 8 saves of 10 on 2026-12-07, so a person playing the input does not see it either. A
  known limit, the main session's decision.] Only
  where that frame is never shown does the save start again from the first frame at half the speed, up to three times, and the message of a
  save that then gives up ends with what was not shown, where, and what the browser showed in its place ("What stopped it: ..."). [Until 2026-12-04 one skipped
  frame started the whole save again, and a fourth gave up with "The browser kept skipping frames of this video": the
  owner met that with a 30-second video through the DMT draft. The first fix took the first frame presented after a move
  and failed on CI's runner; why a frame was late there is not known.] The test video is made frame by frame, 240 frames at `i / 24`
  seconds.
- **A played save waits while the tab is hidden** (HK-16, `TabWait`). A decoded save (above) never waits. A browser calls neither `requestVideoFrameCallback` nor
  `requestAnimationFrame` for a hidden tab and slows its timers, and a save in a hidden tab stopped with an error, ended
  short, or crawled (the owner's report of 2026-12-08). Each step of a save that waits on the browser (the wait for the first
  frame, a move, a play to the next frame, a read of a frame not yet drawn, and the test video's turn between frames) runs
  while `document.hidden` is false. Where the page turns hidden, the step under way is called off at once: the save's video is
  paused and the step's timers cleared. Once the page is shown, the step is done again from the start with fresh timers, and a
  frame presented late from before is passed over as any late frame is. No wait counts hidden time, and no error is raised for
  it. While it waits the status line says "Saving waits while this tab is in the background. Come back to this tab and it goes
  on.", and then gives the progress back; "Stop" ends a waiting save as it ends any. The note under "Save video" says that a
  video saves behind other windows where the browser can decode it without playing it, and that the save waits while the tab
  is in the background where it cannot (WB-55). The waits (`WAITS`: 15 seconds with no frame, 1 second after a move) can be set by a test only.
  `save-hidden.test.mjs` checks it with a page that fakes being hidden: it sets its own `document.hidden`, sends
  `visibilitychange` and holds back the page's two callbacks. A known limit: a real hidden tab does more than the test fakes.
  It slows timers and may pause a video by itself. The test proves the save's own waiting, not every browser's behaviour.
- **Drawn as the page draws.** Each frame goes through one `Session` for the whole save, with its own `mediaTime` as
  `seconds`, `index` counting from 0 and `repeat` false, so an effect with memory (tracers) carries it from frame to frame as
  `clip` does. It is drawn off-screen (`Session.frame(..., { show: false })`): the canvas is not touched, and the video on show
  is paused while the save runs.
- **Encoded.** WebCodecs' `VideoEncoder` at the video's size, a key frame every 2 seconds, with the first codec of three
  that the browser can encode at that size (`VIDEO_CODECS`, WB-37): AV1 held at quantizer 12, else VP9 held at quantizer 16
  (both with `bitrateMode: 'quantizer'`), else VP8 with a bit rate of half a bit for each pixel of each frame at 30 a second
  (at least 2 and at most 40 million a second), as before WB-37. Each frame keeps its own time. The page turns each frame into
  YUV itself (`toI420`): BT.601's matrix at limited range, which is what a player assumes of a video that says nothing, and
  the file says so in its Colour element. A fixed dither of under one level (0.9 of a level from crest to trough, the same
  pattern on every frame, from a whole-number hash of the place) is added to the luma before it is rounded.
  [VP8 at its bit rate left smooth, dim surfaces in flat 8 by 8 patches with hard edges: its rate control spent a tenth of
  the bit rate asked and the detail under a level went (DR-05). On a dim wall through `deliriants-draft` at 0.05, frame 25,
  VP8 left 0.43 of the blocks flat, VP9 at 16 with the dither 0.15, and AV1 at 12 with the dither 0.02, at 1.5 times VP8's
  size (`docs/reports/WB-37.md`). On a busy clip AV1 at 12 came to 3 times VP8's size.] [The encoder's own conversion of RGBA wrote full
  range, which ffmpeg read as limited, 14 levels dark.] The file's frame rate is the frames over the time they span, taken as
  23.976, 24, 25, 29.97, 30, 48, 50, 59.94 or 60 when it is within 0.2 percent of one.
- **The sound.** The chosen file is read again with `decodeAudioData` at 48,000 a second, cut to the picture's length (the
  last frame's time plus one frame) and encoded as Opus with `AudioEncoder`, at most two channels; the encoder's own
  `OpusHead` goes into the file. It is in time with the picture. Where the profile changes the sound and its tick box is on
  (below, "Sound"), it is the changed sound: the cut sound through the same modules as the sound that is heard, at 48,000 a
  second, written 0.25 dB down as the command line writes Opus (`LOSSY_MARGIN`), and the words when it is ready say so.
  Otherwise it is the video's own sound, unchanged. Where the file has no sound the browser can read, or the browser
  cannot encode Opus, the file has none and the words when it is ready say which. A sound that starts later than the picture
  is not kept in its place: `decodeAudioData` gives it from 0 (not handled yet).
- **The file.** `lib/webm.js` writes it in memory: the EBML header, then a Segment of a SeekHead, Info (milliseconds), Tracks
  (AV1, VP9 or VP8 with its size and colour, Opus with its pre-skip as `CodecDelay`), Clusters that start at each key frame and at least
  every 5 seconds, and Cues for the key frames. An AV1 track has the `av1C` record as its CodecPrivate, made from the
  sequence header of the first key frame, and its blocks lose their temporal delimiters, as Matroska's mapping of AV1 asks.
  The whole file is held in memory until it is offered.
- **Counted before it is offered.** The save is drawn without the flash guard's softening, and every frame's block luminance,
  of its input and of what was drawn, goes to a `FlashCounter` (`lib/flash.js`) at the frame's own second. The rule is the
  command line's: the clip breaks it when a quarter of a window flashes more than 3 times in a second and its worst window is
  higher than the input's, or when a quarter of all the blocks or more do, a larger share than the input's. A clip under the rule is offered as a
  link, "Download the video". A clip over it is offered in "Show as made" (FL-07), with a warning beside the link that it flashes and that flashing
  pictures can trigger seizures in people with photosensitive epilepsy. In "Reduce flashing" the page says the clip flashes and
  offers nothing; choosing "Show as made" then offers the file, and going back takes it away again.
- **Its progress and "Stop".** A progress bar and the frame and second reached show while it runs. "Stop" ends it: nothing is
  offered and the page goes on as before. A new video, picture, profile or effect stops a save under way and lets go of a file
  made before.
- **What it needs.** WebCodecs' `VideoEncoder` able to encode AV1, VP9 or VP8 at the video's size, and `AudioEncoder` with Opus for the
  sound. Where the first is missing, pressing the button says the browser cannot save a video. Only the tests' Chromium has
  been tried; other browsers are not verified.
- **How long it takes.** In the tests' Chromium, which draws WebGL in software, a frame of 1280 by 720 took 0.15 seconds
  through the first ketamine version and 0.06 seconds with every effect off (60 frames, on the shared four-core machine, 2026-12-02).
- **Tests.** `tests/save-video.test.mjs` (with `savetools.mjs`) makes a clip of the disc (2 seconds at 24 frames a second) in
  the test browser, saves it through the page and decodes the file with ffmpeg (the one on PATH, or Playwright's own): every frame is there, at 24 frames a second and 160 by 120, each within 3 levels on average of
  the page's own render of the frame as the page decodes it (about 1 level, measured). A clip with sound keeps it, as long as
  the input's within a frame. The made-up flashing effect over the limit is not offered with the box off and is offered with
  the warning when it is ticked; a video that flashes by itself through a profile that adds nothing is offered; a save stopped
  part way offers nothing and the page plays on. A dim, smooth wall (1280 by 720, made lossless by ffmpeg, `dimWall`) saved
  through `deliriants-draft` at 0.05 has at most 0.04 of frame 25's 8 by 8 blocks flat to within 0.6 of a level (`flatShare`,
  DR-05's measure; 0.025 measured, and 0.43 with VP8 before WB-37), is AV1 tagged BT.601 at limited range, and plays in the
  page. With AV1 refused the wall is saved as VP9 (0.15 flat), with VP9 refused too the disc is saved as VP8. These tests
  need an ffmpeg that decodes AV1: Playwright's own does not.

## Keeping your settings

WB-32. With a profile chosen, three buttons sit under the profile list. Nothing they make is sent anywhere.

- **Copy settings** puts the profile in use on the clipboard as JSON, with every picture and sound slider the visitor
  moved written into it. **Save settings** downloads the same text as `NAME-matched.json`. A line beside them says to
  send the settings to whoever tunes the profiles. Where the browser does not let the page copy, the text is shown in a
  box to copy by hand.
- **Copy link** copies the page's address with its state after `#`: the profile's name, the intensity, the come-up, the
  come-down (WB-38), the sound box and each moved slider (`p=ketamine-draft&i=0.63&up=third&down=third&sound=off&e1.zoom=0.3&s0.muffling=0.5`, where
  `e1.zoom` is `zoom` of the picture effect at place 1 and `s0` a sound effect) and, where it is not the first version,
  the version (`v=1234567`, WB-48, "Versions"). The part of an address after `#` is
  never sent to the server. A link can name only a profile from the list: for a profile loaded from a file the button
  says so and copies nothing.

**How a moved slider is written** (`scaledCurve` in `lib/settings.js`). A slider moved in the page holds its value at
every intensity and every time. In the copy, the parameter's curve passes through the set value at the intensity set,
exactly (a point is put there), and keeps its shape elsewhere: it is scaled about its base, which is the default for a
strength parameter and 0 for any other, and each point is held to the parameter's range. A curve at its base at that
intensity cannot be scaled: it keeps its points below the intensity, rises straight from the last of them to the set
value, and its points above are raised by as much. A wave on a moved parameter is taken away, since the slider held it
still. Each entry with a moved parameter gets `standing: "matched"` and a `source` that starts "Set in the page by a rater
at intensity N, DATE" (the date as the visitor's computer gives it), followed by the source it had. The profile's `about`
says it was matched in the page, and its name gains `-matched`, so that the saved file loads through "Load a profile
file" (a profile's name must be its file's). At intensity 0 a moved slider cannot be kept, and the buttons say so.

Loaded back through "Load a profile file" at the same intensity, the copy draws the same frame and makes the same sound,
and no slider is held. Under a come-up the copy gives the set value only at the intensity set, where the held slider gave
it all the way up: a come-up of a copy climbs through the scaled curve.

**A link opened.** The page applies the state after `#` before it draws its first picture, and again when only that part
of the address changes. A state that cannot be read, or that names a profile the list does not have (or one the page
cannot draw yet), a parameter or a place the profile does not have, a value outside its range, an intensity outside 0 to
1, an unknown part or no intensity, changes nothing, and a line on the page says why.

**Tests** (`tests/keep-settings.test.mjs`): `ketamine-draft` at 0.63 with a strength parameter whose curve is scaled, one
the profile leaves at its default and a sound parameter moved; the copy passes `sensorium check`, is the file "Save
settings" downloads, and loaded back gives the same sound sample for sample on a clip and the same frame byte for byte,
with every slider showing what it showed; a link opened in a new page gives the same profile, intensity, come-up, sound
box, held sliders and frame; nine malformed states change nothing. Without the scaling of a moved curve the first test
fails (checked).

## Compare, keys and what the page remembers

WB-31. Tuning by eye and ear needs a quick before and after, and a page that does not forget everything on a reload.

- **Compare with the original.** A button on the picture's bottom left corner, "Hold to compare" (its name for a reader of
  the screen is "Hold to compare with the original"), or the `C` key, while
  held, shows the input picture (the video's frame on show, for a video) as it is, and plays the sound the effects start from, the
  sound the page plays with the profile's sound off: the levelled input while "Level the sound" is ticked and levelling raises
  the sound (`SoundPlayer.start`, the worker's `'input'` track), the clip's own sound when it is not ticked or levelling leaves
  the sound as it is. A change of the levelling box during a hold is heard at once, and the made track waits for the release. On release the effects are drawn again at once and the sound that
  was heard before is heard again. While held, nothing goes through the effects or the flash guard: no frame is fed to the
  guard, so what it has counted and softened is as it was, and the track the sound effects made is kept, not made again
  (`soundState().asked` and `made.serial` do not move). A video that played on while the original was shown is drawn as
  the first frame after a move on release, as a jump is, and the guard's `d`, its stay and its count stay as they were
  (`Guard.jump`). The original needs no guard and no flash box.
  A mouse press, a finger and Space or Enter on the button each hold it, and it lets go on release, on a lost pointer, on
  losing focus and when the window loses focus.
- **Keys.** A "Keys" line in the About panel lists them. None acts while a text box, a list or a text area has focus, with
  Ctrl, Alt or Meta held, or, for Space, on a button, a link or a tick box, which act on it themselves; the arrow keys leave a
  focused slider to its own.

  | Key | What it does |
  |---|---|
  | Space | Play and pause |
  | Left, Right | 5 seconds back or on (a jump, as the position slider makes) |
  | Up, Down | The intensity up or down by 0.05, held to 0 and 1 |
  | C (held) | Compare with the original |
  | E | Close your eyes, and open them again (FX-47, "Closed eyes" below) |
  | F | Full screen on and off |
  | M | The changed sound on or off: the same as a click on its tick box (`#sound-on` only, never "Level the sound"), and nothing where the box is not shown |
  | 1 to 9 | The profiles in the list's order, passing over one the page cannot draw yet |

- **What the page remembers.** In this browser's own `localStorage` under `sensorium.settings`, and nowhere else: the
  profile (from the list; a profile from a file is not kept), the intensity, the come-up, the come-down (WB-38), the sound box, the levelling box ("Level the sound") and the size a
  video is drawn at (under the key `drawSize` since WB-51; a `size` kept before Auto is not read), with the mark of the course's version, `course: 2` (WB-39, above, "The course"). They are written when the visitor changes them by hand, and put back as the page starts. Never
  remembered: the box that lets a flashing effect be drawn (`#flash-ok`), which is
  asked each visit. Every read and write is in `try`, so a private window or blocked storage gives a page that works and
  remembers nothing. A value out of range is passed over without a word. So is a remembered profile name the list does not have (the first ketamine version left the list in HK-07, so a visitor who chose it before has that name): the page opens on the first listed profile, at the remembered intensity, with no message and no error.
  Where a link (`#p=...`, "Keeping your settings") and the remembered settings disagree the link wins, in everything it
  carries; the draw size and the levelling box, which a link does not carry, are put back either way. AU-16 kept the levelling box
  under a key of its own, `sensorium.level-sound`: it is read once for a visitor who has it and whose settings hold no value for it,
  put into `sensorium.settings`, and removed (AU-16's tests read it back through the page, not the key, so removing it breaks none). A link opened is not written to memory: only
  what is chosen by hand is. `#app` carries `data-memory` (`none` or `applied`) for the tests.
- **Full screen.** The "Full screen" button on the picture's bottom right corner (or `F`) puts the stage alone on screen,
  on black, with the picture as large as the screen allows. The buttons sit on the picture and not in a row of their own
  because on a phone at 320 by 568 the held stage, with the guard's words and the test video's note both showing, may leave
  no more than 120 pixels for the controls (`tests/test-clip-phone.test.mjs`). In full screen the bar comes up while the
  pointer moves over the picture or a control has keyboard focus, and goes after about 2.5 seconds. The flash guard's words and the note that the
  video itself flashes stay on the picture. The button is hidden where the browser has no full screen.

**Tests** (`tests/comfort.test.mjs`): `C` held shows the frame that intensity 0 draws, byte for byte, and letting go gives
the effects frame back, for a picture, by key and by mouse on the button; on a video no frame is drawn through the effects
while held (the draw count does not move), the sound heard is the sound the effects start from, sample for sample (the levelled input for a quiet clip with the box ticked, the clip's own sound when it is unticked, also when it is unticked during the hold), and after release the sound
heard is the one heard before with no new ask and no new track; on a flashing video the guard's words and `d` are as they
were after a hold, playing and paused; each key does its action and none does while a field is typed in; a reload restores
what is remembered and not `#flash-ok`, with the answer about flashing kept under its own key (FL-07) and only six keys stored (the levelling box among them); AU-16's own key read once and dropped; a link wins; storage that throws leaves
a working page; full screen and its bar; and the new buttons are at least 40 pixels high and sit on the picture at 360 by 640 and 320 by 568.
Break check (before FL-07): letting `#guard-off` be written to memory failed the reload test.

## Versions

WB-48. One visit is one version, and any version can be had again by its number. Version 0, the first, is the page as it
was before versions, to the last pixel and the last sample of sound: every test, hash and clip on record is of it.
Every effect that draws chance (grain, cells, patches, blinks, the visits at the top of the DMT draft, knocks, tinnitus's
crackle, voices) takes its seed from `versionSeed(version, place, name)` of `lib/seed.js`, which is `defaultSeed` for version
0 and a mix of the number with it for any other, so that two versions give an effect unrelated seeds and one version gives two
effects unrelated seeds. What varies is where and when things fall, and, in a profile that has them, its spreads and choices
(PF-02, `docs/PROFILES.md`, "Versions: spreads and choices"): a figure scaled within a bound and a passage taken one of several
ways, which a change of version takes again from the profile as read, leaving the sliders a visitor moved where they are. Every
draft has spreads, and the DMT draft has a choice, its way into the top (2026-12-07, guessed; `docs/PROFILES.md` lists them).

- **"Another version"** (`#another`, the `V` key) picks a number from 1 to 2147483647 with `crypto.getRandomValues`, never 0 and
  never the one in use. It is the one place on the page where chance enters; a render is still fixed by its frames, profile,
  intensity and version. It is off while nothing is drawn through a profile or an effect.
- **The line** (`#version`, under the profile's words and in their column, before "What am I seeing") is hidden for the first version. For another it says
  "Version 1234567" (a polite live region) and has "Back to the first version".
- **A change of version** sets the number, drops a saved video of the old version, gives up the session (a video's guard takes a
  step of 0, as a move does), draws again and makes the sound again. The sound follows the picture's blinks under the same
  version, so it still dips when the picture's eyes shut. The camera needs nothing more.
- **The link** carries `v` where it is not 0, and reads it only where it is digits alone from 0 to 2147483647. A link with no
  `v` pasted into an open page goes back to the first version. The page's memory does not keep the version: a new visit with no
  link is the first version. A copy of the page from before WB-48 ignores a whole link that holds `v`, as it does any part it does
  not know.
- **Saved files** are `sensorium.png`, `sensorium.jpg` and `sensorium.webm` at the first version and `sensorium-v1234567.png` and so
  on at another, so that a file says how to get its picture again. A picture is named for the version its pixels were drawn
  with; a video for the version at the press of Save.
- **For code**: `Session`, `renderer.render`, `api.render` and `clip` (option `version`), `renderSound` (option `version`), `saveVideo`
  (`version`, also given to its sound), `tools/page_clip.mjs` (`--version N`). The rating page is not touched: its sets keep their
  own seeds.
- Tests: `web/tests/version.test.mjs`.

## Closed eyes

FX-47. A profile's `closed` list (`docs/PROFILES.md`, "Closed eyes") is what is seen behind the eyelids. The page draws it; the
Python does not (a prototype by HK-02's rule).

- **The closed picture.** `Session` (`lib/render.js`) takes the profile's parsed `closed` as its last argument and builds a
  second `Session` of its own from `closed.effects`, seeded by `defaultSeed(i, 'closed ' + name)`. Its input is a flat 8-bit
  picture of the field's grey (`light` at the frame's intensity, to the nearest level). Its values come from `closedValues` of
  `lib/profile.js`, made as `profileValues` makes them (no slider moves them), and the grey from `closedLight`. A profile
  without the key builds no second session (`closedCounts.sessions` does not move).
- **The same place behind the eyelids** (FX-50). Each effect of the closed list whose name the open list has is told, in its
  frame's `info`, a `placeSeed`: the seed of the first effect of that name in the open list (`seeds?.[i] ?? versionSeed(version,
  i, name)`, worked out by `closedPlaceSeeds` of `lib/render.js`). Geometry's `placeAt` draws its places from it, so with the
  same `places` curve and `visits` in both lists the closed geometry stays at the open view's place, stay for stay, in the closed
  list's own colours (its looks stay on its own seed). Since FX-57 it has the open view's world too, so its stays and its kinds
  of change are the open view's, while it keeps its own looks and not the world's. The open view's pixels do not change. With the visitor's
  button down the closed picture's clock is the time the eyes have been shut, and it is still told how long the top has lasted
  (`sinceTop`, `topLasts`; `closedInfoOf` of `lib/render.js`), so its place is the open view's stay there too. Until 2026-12-06 it
  was told neither, and a press at the top showed another stay. One limit: a visitor who fixes `places` or `visits` under Tune
  changes only the open list.
- **How shut the view is.** Two numbers a frame. `w_b = c * s(e / arrive)` from the main list's first active `blinks`, whose
  instance hands out `c` (its closedness times `closed`) and `e` (the seconds since the blink became fully shut) by its `view`
  method, from the frame's own values and seconds: a frame drawn twice, or out of order, is the same. `p` and `w_p = p *
  s(e_p / arrive)` come from the visitor's button. `w` is the larger of `w_b` and `w_p`.
- **The frame** is `mix(mix(open, field, p), closedPicture, w)`, one pass (the program `closed-eyes`, `closedCounts.mixes`)
  after the effects and before the guard's blend, the darkness of a come-down by way of black, the count and the read-back. It
  mixes on the sRGB-encoded numbers, each picture held to 0 to 1 first, the space the guard's blend mixes in. With `p` and `w`
  both 0 neither the closed picture nor the pass is drawn.
- **The linger** (WB-50, the profile's `closed.linger`, 0 when left out). A third number, `L`, keeps the closed picture drawn
  after the eyes open, and the same pass then takes each pixel to `mix(out, max(out, closed), L * (1 - lum(open)))`, `lum` the
  Rec. 709 weights on the open scene's sRGB-encoded numbers. From a blink, `blinks`' `view(values, info, linger)` hands out `a`,
  the seconds since the lids began to open, `c0`, the blink's `closed`, and `e0`, its `shut`, until `a` reaches `linger`, and
  `L = c0 * s(e0 / arrive) * (1 - s(a / linger))`: the linger starts from the weight the closed picture had as the lids began to
  open. From the button, `eyesState` of `app.js` hands out `from` (`p` at the release) and `gone` (the seconds since it) once the
  button is let go, beside `since` as it is held, and `L = from * s(since / arrive) * (1 - s(gone / linger))`, the button's `w` at
  the release; `eyesNow` passes the button and `eyesLoop` keeps
  drawing a still or a paused video until the linger is over, and once more after. `L` is the larger of the two, and 0 with
  `open`, at the frame's `intensity` 0 (an option of `Session.frame` that every caller gives) and while the button is held.
  While the button's linger runs the closed picture keeps the button's clock. The guard's base pass sets `L` to 0, and the
  guard's blend softens the linger as it softens the rest. With `linger` 0 every pixel is as before.
- **Reduce flashing.** Where the guard's blend softens toward the input (`damp` below 1), its input is the input mixed toward
  the field by the larger of `p` and `w`, by the same pass, so that softening never brings the scene back through closed eyes.
- **The button**, "Close your eyes" (`#closed-eyes`, beside "Hold to compare"), or the `E` key: a toggle, `aria-pressed`, whose
  name becomes "Open your eyes". It is not kept in a link or in memory, and it stays as it is across a change of profile, a new
  picture and a jump. `p` climbs from where it is to 1 over 0.25 seconds of wall time after a press and falls to 0 as fast after
  a release (guessed). `e_p` is the wall seconds since `p` reached 1 in this hold: a press starts it again from 0, and it holds
  its value after a release, so the closed picture leaves with `p`. While `p` is above 0 the closed picture's clock is the wall
  seconds since the page loaded and its effects are told every frame is new, so that it moves over a paused video or a still,
  which the page then draws again every animation frame. A press during one of the profile's own spells so moves that clock
  once. With every effect off, at intensity 0 or with no profile, the button still takes the picture to the field. A profile
  without `closed` shows the field at 0.03. The button changes no sound.
- **Where it is drawn.** The live video (`renderClipFrame` of `app.js`), a still (`api.renderParsed`, with `eyes` while the button
  is down), `clip` of `lib/api.js` (and so the rating page) and Save video (`drawAll` of `lib/save-video.js`) all build their
  sessions with `closed`, so a profile's own spells are drawn alike. Only the live page passes the button.
- Held by `tests/closed-eyes.test.mjs`.

## The camera

WB-33. A replication of the room the visitor sits in, with no file.

- **The button.** "Camera" asks the browser for the camera's picture only (`getUserMedia` with `audio: false`). The
  microphone is asked for separately, only by the box below ("Hearing the room"), and is heard, never played, kept or sent.
  The live picture is drawn as a
  video is drawn (`lib/camera.js`, `CameraClip`, which has what the page uses of `Clip`): each frame the browser presents is
  read through a 2D canvas at the size picked beside the picture ("1280" unless changed) and drawn through one session, the
  guard and the effects. Its time is the seconds since the camera started, read when each frame is presented, and only rises.
  It cannot be paused or moved, so Play, the position slider and the time are hidden, and Space and Left and Right do nothing.
  The button then reads "Stop the camera". Stop ends every track of the camera (the browser's sign that the camera is on goes)
  and goes back to what was on show before: the picture, the chosen video (read again from its file) or the test video. A
  camera that stops by itself (unplugged) does the same, with a line that says so.
- **Which camera** (WB-54). The first start of the camera in a visit wishes for the camera that faces away from the visitor
  (`facingMode: { ideal: 'environment' }`, as a wish and not a demand): a phone gives its back camera, and a device with one
  camera, or a laptop whose camera says nothing of where it faces, gives the camera it has. A later start in the same visit
  wishes for the camera last used: its side where its track said one (`facingMode: { ideal: ... }`), else its id
  (`deviceId: { ideal: ... }`). Chromium's made-up cameras give the first camera for a wished-for id, so on such a device the
  wish may not be met. Which camera was last used is held in a variable of the page alone: nothing about the camera is kept
  across visits.
- **"Flip camera"** (WB-54). While the camera runs and the device lists more than one camera (`enumerateDevices`, read once
  the camera is allowed, and again at a `devicechange`), a button with the picture's own buttons (`#flip-camera`, beside
  "Hold to compare") changes to the other camera. With one camera it is hidden. Where the track says which way it faces the
  other way is demanded (`facingMode: { exact: ... }`); where it says nothing, the next camera in the list by its id
  (`deviceId: { exact: ... }`), round to the first after the last; both with the same wish for 1280 by 720. The old camera is
  stopped first (a phone may refuse a second camera while the first is open), then the other is asked for, and meanwhile the
  picture keeps its last frame. A press during a flip does nothing, and a stop, a chosen file or the test video during a flip
  wins: the camera the flip then gets is stopped at once. If the other camera cannot be started the page asks for the one it
  had again and the camera's note says so; if that fails too, the camera stops with a line that says why. After a flip the
  note says which camera is on: "the back camera" or "the front camera" where the track says, else "the other camera".
- **What a flip keeps.** A flip is a swap in place, not a stop and a start: the same `CameraClip` takes the new stream in the
  same `<video>` (`letGo` and `take`), with the same clock. The profile, the intensity, the version and the tune sliders stay;
  the come-up goes on where it stands; the room's box and the headphones' box stay as they are, with the microphone and the
  page's sounds running on (their stream is timed from the camera's clock, which does not start again); the effects' session
  and the settle (FX-51) go on; and the flash guard runs on, not reset. The one case that changes more is a camera of another
  size: the new size is read and the draw makes a new session at that size, as "Drawn at" does, so the effects' memory and the
  settle start again; the clock, the come-up, the guard, the microphone and the boxes are kept all the same.
- **What leaves the device.** Nothing. The camera's picture goes into a `<video>` element that is not in the document, is read
  into the page's own canvases and is drawn on this device. Nothing is recorded, kept or sent: the page has no address to send
  it to (its Content-Security-Policy allows only its own files). The notice at the top of the page says so.
- **The come-up.** The camera has no length, so "Come up" takes its share of 60 seconds (12, 20 or 30), timed from when the
  camera started, and climbs once. The 60 is guessed. It has no end, so it has no come-down, and "Come down" is hidden (WB-38).
- **The flash guard.** It counts and softens the camera's frames exactly as a video's (above, "The flash guard"): every frame
  drawn is counted (`Guard.finish`), compared with the camera's own worst window over the same second, and softened when the
  output flashes over the line and more than the input. The camera's first 3 seconds are drawn as they are, with a `d` of 0,
  while the guard counts them: the counter's window is full of the room's own flashing before any effect is drawn, and `#picture`
  carries `data-warm` (`counting`, then `done`). The worst window the room made in those seconds is kept (`cameraState().warm`).
  In those seconds the eyes are held open (`open` of `Session.frame`, 2026-12-06): a profile's blinks and the "Close your eyes"
  button do not put the field of closed eyes in place of the camera's frame.
  [The order asked for the input's worst window to be counted from the first 3 seconds. The guard's comparison is left as it is
  for a video, with the input's window of the same second, and not raised to the first seconds' worst: that would let the
  effects flash as much as a flicker the room made once at the start. The 3 seconds are guessed.]
- **Saving.** "Save picture" saves the frame on show. "Save video" is not offered for the camera (not built yet).
- **Refused or missing.** One line says why (not allowed, no camera, or it could not be started) and nothing else changes: the
  picture on show stays, and nothing is drawn again.
- **Hearing the room** (AU-20). While the camera runs, a box shows under its note: "Let the picture hear the room". It is off
  at each start of the camera and is not remembered. Ticked, it makes an `AudioContext` in the press, before any wait, and
  then asks for the microphone alone, as a second `getUserMedia` call, with echo cancelling, noise suppression and gain
  control off, so that the room's level reaches the features as it is. The camera is not restarted (`lib/camera.js`,
  `Microphone`).
  - **Nothing is played.** The graph is the microphone's source, then an `AudioWorkletNode` of `lib/sound/listen-worklet.js`,
    then a `GainNode` whose gain is 0 and never changes, then the speakers. The worklet writes nothing to its output; the path
    through the gain of 0 keeps it pulled in a browser that might not pull it otherwise. The page's sound player is not
    attached for the camera. With no sound out, the microphone cannot hear the page, and no loudness guard is needed. The
    page's own sounds in headphones (below) add a second node to the speakers, a player with no input; the microphone's sound
    is still never played.
  - **What is heard.** The worklet mixes the channels and posts each 5 ms block's energies, in the four bands of the features
    (`BlockEnergies`, `lib/sound/live.js`). The page works out the six features from them live, from the past only
    (`LiveHearing`), with the differences from a clip's that `docs/PROFILES.md`, "Hearing the sound", gives, and an entry that
    shapes its feature (FX-56) is shaped one sample at a time (`Shaper`). The draw reads the latest sample (`heardNow`): the
    open view, the settled values and the closed list all follow the room. Unticked, and for every input but the camera, they
    read what they read before.
  - **What leaves the device.** Nothing. No sample of the sound is kept: only block energies and features, and of those the
    last 31 seconds. Nothing is recorded, saved or sent. While the box is ticked the camera's note adds: "The microphone's
    sound is heard on this device to move the picture. It is never played, kept or sent."
  - **How it stops.** Unticking, stopping the camera, choosing another input, and a microphone track that ends by itself
    (unplugged, or its permission taken back) each disconnect the nodes, close the context and end the track. A track that
    ended by itself also unticks the box, and the note says: "The microphone stopped, so the picture no longer hears the
    room." Ticking again starts afresh, with an empty history and a new first second.
  - **Refused or missing.** The box unticks, the camera runs on, and the note says why, as for the camera: for example "The
    microphone was not allowed, so the picture does not hear the room."
  - **The flash guard** counts the frames the room's sound moves as it counts every camera frame. Intensity 0 is the
    camera's frame unchanged, heard or not.
  - **For the tests**, `cameraState()` lists the microphone's track after the camera's (`{ kind: 'audio', state }`), kept with
    the state `'ended'` after it ends until the box is ticked again or the next camera starts; `heard` gives the latest sample
    of each feature, the latest block's energy of the whole sound (`energy`) and the samples worked out (`samples`), or null
    while the box is unticked; and `listening` gives the microphone's `AudioContext`'s state, or null.
- **The page's sounds in headphones** (AU-21). While "Let the picture hear the room" is ticked, a second box shows: "Play
  the page's sounds in headphones", with one line under it: "Only with headphones on. Through speakers the microphone would
  hear them." Ticking it is the visitor's statement that they wear headphones; nothing plays without it. It is unticked at the
  start, when the room's box is unticked, when the camera stops and when the device's audio devices change (`devicechange`):
  the sound then stops at once. The room's own sound is not played (that waits for AU-21b, after a measurement on a real
  device): played back it can howl through speakers.
  - **What plays.** The made sounds of the profile's `sound` list only: `knocks`, `heartbeat`, `tinnitus`, `static` and the
    voices of `auditory-hallucination`, each as it makes its sound in a clip, summed, in two channels. The others
    (`auditory-suppression`, `auditory-distortion`, `auditory-enhancement`, `orbit`, `pulse` and
    `auditory-misinterpretation`) change a clip's own sound, and there is no clip here: they are left out. A profile with none
    of the five plays nothing, and the line under the box then says "This profile makes no sound of its own". Each takes the
    seed a clip gives it, `versionSeed(version, place, name)` with `place` its index in the whole `sound` list (in the
    deliriant draft: knocks 2, heartbeat 4, tinnitus 5, the voices 6, static 8). Its values are the profile's at the camera's
    intensity, through the camera's course (its come-up, `courseHeard`), with the sound sliders, the version, `comeup` and
    `comedown` as a clip's sound takes them; the page's sound box turns it off as it turns a clip's off. `settle`'s swell does
    not apply to it. The values are worked out at control points 0.01 seconds apart, as a clip's, open-ended
    (`StreamValues`, `lib/sound/render.js`).
  - **How loud.** Each sound takes its level from the room as the microphone hears it, from the past only: `knocks` and
    `heartbeat` from its largest sample over the 3 seconds before (as `clipPeak`), the voices, `static` and `tinnitus` from its
    level over the 3 seconds before (as `clipLevel`), each over its floor. `tinnitus` holds its whine and crackle to half of the
    held cap as heard so far. [The order asked for the held cap of the sample's block, which is known only 80 blocks later;
    the cap heard so far is never over it.] Sound that leaks from headphones into the microphone raises the made sounds'
    levels, and only the top of the guard below bounds that.
  - **The guard on a stream** (`StreamGuard`, `lib/sound/stream.js`). The caps of block j are the guard's own (`caps` of
    `lib/sound/guard.js`) of the room's blocks 0 to j + 80, with 8 seconds of silence before the start, raised to the floors
    and lowered to a top: a level of -20 dB of full scale, a sample of -6 dB and a high band of -32 dB (guessed). They only grow,
    and go back to the floors at each tick of the box. The level, peak and tone gains are worked out from the made sound with
    the guard's rules and 80 blocks of look-ahead; the gain played is the smallest of the three, ramped from block to block as
    `applyGains` ramps. The tone gain holds each 0.4-second window of the high band 0.1 dB under the held cap (guessed), so
    that the 8-second window, a mean of 20 of them, follows. A gain reads, for a window ending at block k, the caps of block
    k or before, so that what is played up to any block is at or under that block's caps. A block is played once the 82
    blocks after it are made: the made sound answers the room and the sliders about 0.41 seconds late. The clip's last step,
    one constant over the whole clip, has no place in a stream and is left out.
  - **The start and intensity 0.** After a tick the first second is heard only; then the made sound fades in over 2 seconds
    (guessed). After the guard a played sample is 0 where the intensity at its moment is 0 or the sound box is off. What the
    player already holds is not heard either: when the intensity set reaches 0 or the sound box goes off, the page tells the
    player at once (and the worker tells it too), and it drops what it holds with a fade of 5 ms (guessed) and drops what
    comes until the sound opens again. Measured in Chromium by the audio clock: silent 17 ms after the slider reached 0 and
    23 ms after the box went off.
  - **What is not a number.** A room's measure or a made sample that is not a number, or beyond 10**9 either way, becomes
    silence before the guard measures it, as the guard's own first step.
  - **Falling behind.** The listener stamps each message with its clock. When the worker reads one more than 1 second after
    it was sent (guessed), the made sound has fallen behind the room: the stream is dropped and the player flushed, the
    messages more than 0.1 seconds old (guessed) are dropped unheard, and the first fresh one starts a fresh stream, its caps
    at the floors and the fade-in again, as a profile change does (`StreamFeeder`, `lib/sound/stream.js`). The fresh stream's
    course carries on at the camera's own time: its `offset` is raised by the seconds of the room heard before its first
    block, so the come-up is not played again.
  - **Known limits.** (a) The delay is bounded, but not at 1 second: the player's ring holds up to 2 seconds that the worker
    never sees, so stalls under 1 second each can leave about 2.4 seconds of delay that is not recovered. (b) A slider moved
    while the box's start still waits (for the microphone, the player's module or the worker's loading) is lost until the
    next change. (c) If the worker never says it is ready, nothing plays and the box stays ticked. (d) A phrase of the
    voices taken ahead keeps the values read when it was taken (above).
  - **Where it is made.** The listener's worklet posts, for each 5 ms block and by channel, the whole energy, the energies of
    the guard's high band and its weight, and the largest sample (`RoomBlocks`, `lib/sound/live.js`), to a worker of its own
    (`lib/sound/stream-worker.js`) over a `MessageChannel`. The worker makes each block's sound (each effect's `maker`, the
    sound cut in place, which a clip's `apply` calls once over the whole clip) and sends what can be played to a second
    worklet node with no input (`lib/sound/play-worklet.js`), which plays it from a ring; an empty ring is silence. It starts
    once it holds 0.25 seconds (guessed), so that a block that takes long to make does not cut the sound. The voices'
    phrases are taken up to 1 second ahead and made a slice a block (HK-21, `ahead` in `lib/sound/auditory-hallucination.js`):
    each block does a phrase's work left divided by the blocks left before it is heard, and at least one whisper frame's
    work, so that each phrase is whole just in time and the samples are those of a phrase made whole. A phrase that starts
    within the next block is made whole in it, as at a stream's start. Until HK-21 a phrase was made whole in one block: 40 to
    180 ms in node here (a whisper's frames nearly all of it), 206.5 ms in Chromium's worker as a reviewer measured it, and
    685 to 845 ms on CI's runner. Measured in node here since (the deliriant draft at 1, 60 seconds of a quiet room): from the
    stream's second 1 on, the voices' most work in a block is 12.9 whisper frames, 4.1 ms at most, and the longest blocks are
    the other made sounds' (knocks about 20 ms). The listener is handed its port only once the worker has loaded, so that its
    loading is not taken for the made sound falling behind (below). A phrase made ahead keeps the values read when it was
    taken, so a slider moved
    meanwhile reaches the voices' next phrases, up to about a second later (a known limit, left as it is). The readings the voices are cut
    from are read by the page, as for a clip, and handed to the worker once a stream, which keeps them over a fresh start and
    a change of settings. [The order asked the worker to read them; the decoder they need, `OfflineAudioContext`, is not
    offered to a worker. Until HK-18 they were handed again at every change of settings, about 11 MB each time.]
  - **How it stops.** Unticking the box, the room's box or the camera, and a change of audio devices, stop the sound at once:
    the player's node is ended and disconnected, the worker ended, and what was made dropped. Nothing heard or made is kept.
  - **For the tests**, `cameraState().playing` gives the player's latest output level (`level`, its largest sample over
    about 20 ms), the seconds of the audio clock from the tick to its first sample that is not 0 (`first`, what a listener
    hears; since HK-18) and the seconds until the page's own thread heard of it (`firstSeen`, later where the page is busy),
    the most milliseconds the worker took to make a block (`longest`), the fresh starts after falling behind (`restarts`),
    the context's seconds when its output last fell silent (`quietFrom`, null while it sounds), the times the readings were
    handed to the worker (`readingsSent`) and each step of the start in seconds from the tick (`steps`: by the page's thread,
    and the worker's steps by its own clock, with `steps.clock` the audio clock's seconds at each, and the player's first chunk
    and first sample by the audio clock alone), or null before the box was ticked with this microphone; `contextTime` is the
    microphone's context's clock. Measured here (HK-18, the deliriant draft at 1): the first sample 1.73 to 1.76 seconds after
    the tick at rest and 1.77 to 2.46 under load, nearly all of it the designed wait (the first second heard only, the
    release 82 blocks on, the player's 0.25 seconds).
- **The buttons on the picture, on a phone.** Below 480 pixels wide, "Hold to compare" and "Full screen" are icons 40 by 40
  pixels, with their words in `aria-label` and `title`. While a video or the camera plays (`#stage` carries `data-playing`) they
  fade to 0.3, and come back to full on a touch on the picture (for 2.5 seconds, `data-active`, as in full screen), on a pointer
  over the picture and on keyboard focus. At 390 by 844 they cover 4.4 percent of a 16 by 9 picture 358 pixels wide (measured with the fake camera), and before this order the two words-buttons covered about a quarter of it (the orchestrator's screenshot).

**Tests** (`tests/camera.test.mjs`, with Chromium's fake camera, `--use-fake-device-for-media-stream`): the camera is drawn,
its first seconds byte for byte the frame read from it, then through `ketamine-draft` at 0.6, which changes it; the guard's
counter takes in every frame drawn; intensity 0 gives the frame read from the camera byte for byte; "Save picture" saves; the
picture only is asked for; Stop ends the track and draws the picture from before as it was; a refused camera leaves the canvas
and the draw count as they were, with one line; at 390 by 844 the buttons are at least 40 by 40, cover under 8 percent of the
picture, and fade while the camera and the test video play and not while paused. Break checks: drawing the camera at an
intensity other than the one set fails the intensity 0 check; drawing the warm-up with the guard's `d` fails the warm-up check.

## The rating page

`rate.html` (with `rate.js` and `rate.css`) is a page of its own for one blind sitting (WB-17; `docs/RATING.md` has the
design). It is not linked from the main page yet: that link waits for the orchestrator. It stands alone, with the main
page's Content Security Policy word for word, and it sends nothing anywhere and stores nothing: it reads its own files by
relative addresses, and the one thing it writes is the file the rater saves through the browser's own download.

- **The list of sets.** `rate/sets/index.json` lists the sets the page offers, in order, by name (`["ketamine-2", "psilocybin-1", "lsd-1", "dmt-1", "deliriants-1"]` since WB-44), and
  `rate.js` names no set (WB-41). The page reads the list and each set it names and checks each as one set was checked (the
  sha256 of each copy and of the photograph). A set that fails is left out with one plain line that names no file and no
  set ("The clips for part 2 of 3 could not be prepared and are left out", or the substance's name in place of "part 2 of 3" when the set can be read that far), and
  the others are still offered. A list that is missing, is not a list or is empty, or of which every set fails, ends as a
  failed set did: the page says the clips could not be prepared.
- **The set.** `rate/sets/ketamine-2.json` (and `psilocybin-1.json` and `lsd-1.json`) says what a sitting shows: two scenes of the photograph, five sides (a profile of
  `profiles/` or `tests/profiles/`, the effects taken out of it, an intensity) under neutral ids, four comparisons of two sides, the seeds of each
  side, and the Python's count of each clip's flashing. It keeps its own copy of each profile it shows, exactly as the file of `profiles/` was when the set was made
  (`rate/sets/ketamine-2/PROFILE.json` for `rate/sets/ketamine-2.json`, WB-35), and names each copy, and the photograph, with
  the sha256 of the file's bytes. The page reads the copies: a set rates the profiles as they were when it was made, so a
  profile of `profiles/` can be tuned without the set being made again, and the set is refused only when one of its own
  copies or the photograph no longer matches. A side whose profile names a prototype (`prototypes.json`) is drawn only by the page (WB-44): the set holds a
  `page` figure for it in place of the Python's, and the seeds hold one entry for each effect of the profile's whole file, with `null` at the places the Python's render left out (`sideSeeds` takes the same places out of
  the seeds that `sideProfile` takes out of the profile). Such a set is made in two steps: `uv run web/tests/make_set.py --set NAME`, then
  `node web/tests/page_figures.mjs NAME FIGURES.json` (the test browser counts those clips), then `uv run web/tests/make_set.py --set NAME --page FIGURES.json`.
  Making a set (`uv run web/tests/make_set.py --set NAME`, which writes the set,
  the copies and the set's own parity frame `rate/sets/NAME/parity.png`; 10 to 18.5 minutes on the shared machine on 2026-12-03, most of it the Python's render of
  the clips through the bold drafts) is needed only to rate a profile as it is now. The short set the tests use is made by
  `uv run web/tests/make_set.py --frames 24 --out web/tests/rate-set-24.json --parity none --name ketamine-1-short`, with its
  copies in `web/tests/rate-set-24/`, and a parity frame (`rate-set-24/parity.png`, the Python's render through the ketamine draft as it was) that the short sets name as `parity.png` and the tests serve at `rate/parity.png`. The work order, "The set file", gives the shape.
- **The scenes.** `rise` and `across`, 480 by 270, 12 seconds at 24 frames a second, frame `i` at `i / 24` seconds. Each is a
  pan of `photo.png` made by `frameAt` in `lib/test-clip.js`, the arithmetic of the test video's slide with `u = t / 12`:
  `rise` slides the view up and enlarges it by 5 percent, and `across` slides it to the right. `web/tests/make_set.py` makes
  the same frames in the Python, and the tests hold the two to the same bytes. There is no disc.
- **Where the clips are drawn.** `lib/sitting.js` makes a graphics context of its own on a canvas that is never put into the
  document, and an api of its own on it. Every clip is drawn there, by `clip()`, a session for one side and scene with the
  side's seeds.
- **The count before any clip is shown.** After the rater has chosen how the clips are shown, the page counts every clip of
  the set (`countClip`): the side's 288 frames of the scene in order, with the block luminance, into a `FlashCounter`. No clip
  is left out for flashing (WB-42: flashing is warned of and not capped). A clip is refused for its scene only when the page's
  figure differs from the set's Python figure by more than one swing (0.5): on another graphics card a difference of 2 levels
  could add a swing, so this refusal can depend on the device. A clip only the page draws is never left out (WB-44): its count
  is compared with the set's `page` figure, and when it is not within 0.5 of it the saved file lists the clip in `differs` with
  both figures. A clip with neither figure is left out as `disagrees`. The trials of a refused clip (both showings) are left out, and
  the saved file lists it in `refused`; each trial's `counted` holds the figures the page counted. The count
  yields to the page every 12 frames for its progress bar, by a message to itself and not a timer, so that a hidden tab does
  not stall it. In the tests' Chromium, which draws in software on the shared four-core machine, the set of 10 clips took about 3.4
  minutes (2026-12-03): a clip of 288 frames took 2.5 seconds unaltered, 8 to 14 seconds through the ketamine profiles and
  68 seconds through the bold psilocybin draft. Not timed on a real device.
- **A trial.** Two clips side by side (one above the other under 46rem), each at most 480 by 270, played once together from
  frame 0, each side by its own `clip()` session on the counting context's api with the flash guard on when the rater chose "Reduce flashing" and off when they chose the clips as made (`guard: true` or `false`), drawn
  into a visible 2D canvas frame by frame in order: no frame is skipped and none is drawn sooner than its time at 24 a second.
  A device too slow for that plays the clip slower than real time, and `rate` in the file says by how much. The frames shown
  are the frames counted, unless the guard softens them, which only blends them toward the input and is marked in `damped`.
  "Play again" starts both again with new sessions and a new guard. The answers ("Left", "Right", "I see no difference") work
  once the first play has ended; after "Left" or "Right" an optional closeness from 1 to 4 shows; "Next" goes on. "Hold to
  see the original" lays the unaltered frame of the scene over both clips while it is held by a pointer, a touch, Space or
  Enter, and lets go on release and on blur, as the main page's button does in WB-16.
- **Blinding.** A mulberry32 stream from `order_seed` (`crypto.getRandomValues`) gives, for each comparison and scene, a coin
  for which side is on the left at the first showing (the second showing swaps them), and then the order of the 16 trials by
  a Fisher-Yates shuffle. The page's text, attributes, title, console and the saved file's name never name a profile, a
  draft, an effect, a file, a side or an intensity; the substance's word is the one name it says. Its errors are generic.
- **The words before the first trial.** "Which is closer?", with no substance and no count of pairs in it; that both clips are
  approximations and neither is right; the flash warning, which says the clips move and some can flash more than 3 times a second, with two radio buttons of one group that must be chosen to go on, asked once for the whole
  sitting: "Show the clips as made" (`#flash-as-made`) and "Reduce flashing" (`#flash-reduced`), the second chosen at first where the device asks for reduced motion; that the count is not checked against an established flash tester and does not look for saturated red; that
  nothing leaves the device; then, after a sentence that "my own memory" in the saved file is a statement about the rater and
  that the file is theirs to keep or hand on, one row for each set that passed its check (WB-41): the substance's name (the
  set's `substance`), how many pairs it has and about how long it takes (its trials times the clip's seconds, times 1.5 for
  choosing, in whole minutes, at least one; the 1.5 is a guess), and four choices, "Rather not say" chosen at first: "My own
  memory", "What I have read or watched", "Rather not say" and "Skip: I do not know this one". The start button is off, with
  a line that says why, while every substance is skipped. An optional name or label for the file, which the owner asked for
  on 2026-12-03 so that the files can be told apart; and the photograph's credit, whose address breaks only after a slash, a colon
  or an underscore (WB-49). A link to the main page, "sensorium", stands at the top of the page before a sitting and on its last
  screen, and is out of sight while a sitting is under way, since nothing is stored and a stray tap would lose it (WB-49).
- **The sitting.** The substances that were not skipped are asked about in the list's order. Each is counted when it is
  started (the first after the first screen, the others after the screen between), with its own parity frame and its own
  seeded order. After a substance's last trial a screen with a heading that names it, a text box (`textarea`, at most 2,000
  characters, with its label tied to it) and "Go on": the words say that what is written is saved in the file and nowhere
  else, and ask for no amounts and nothing that says who wrote it. Between two substances the page says which comes next and
  offers "Start it", "Skip it" and "Stop here and save"; a stop, or a skip of the last, goes to the end screen with the save
  button. The page offers a stop only between substances.
- **The parity frame.** After the count the page renders `rise` at 6 seconds through the set's first side and gives the largest
  and the mean difference from the set's own parity frame (`rate/sets/NAME/parity.png`), the Python's render of the same frame.
- **The saved file.** `rating-<sitting>.json`, through an object address and `<a download>`, of `format` 2 (WB-41):
  `kind`, `format`, `sitting`, `label` (the rater's own label or `null`), `flashing` (`"as-made"` or `"reduced"`), `shown_size` and `sets`, one entry for each set that
  passed its check, in the list's order. A rated substance holds `set`, `set_sha256`, `basis`, `order_seed`, `parity`,
  `refused`, `differs` (WB-44), `trials` and `comment` (trimmed, or `null`); a skipped one `set`, `set_sha256` and `"basis": "skipped"`; one not
  reached `"basis": "not-reached"`. `docs/RATING.md`, "The file a sitting saves", has a whole example. No time of day, no
  browser or graphics card name.
- **Test hooks.** `window.rating` has `register` (as `window.sensorium.register`, for the counting api), `api` (the counting
  api) and `trialsFor(orderSeed, comparisons, scenes)`. The tests give the list and the sets through `page.route`, with a second short set (`web/tests/rate-set-24b.json` and its folder, substance "the second test substance") beside the first.
- **Tests.** `tests/rate-frames.test.mjs` (the scenes against the Python's, byte for byte; the set read and refused when a file
  changed), `tests/rate-count-rise.test.mjs` and `rate-count-across.test.mjs` (every clip of the set on record counted, its
  figures the set's Python figures within 0.5, and its frames 0, 1, 2, 47 and 48 within 2 levels of the Python's render;
  for the bold psilocybin draft, whose ten effects add up past 2 at a few pixels though each alone is within 1, at most
  0.1% of the values more than 2 levels off and 0.5 on average; with `SENSORIUM_RATE_FULL=1` frames 143 and 287 too, which
  takes the Python about 14 minutes of one core. They run only with `SENSORIUM_RATE_COUNT=1` or `SENSORIUM_RATE_FULL=1`.
  On CI they run in jobs of their own, `rate-count`, one for each set of the list and each of its two scenes (`SENSORIUM_RATE_SET`, which `ratetools.mjs` reads; the first set of the list when it is not set; the step runs the file of its scene, WB-44), since with them the browser job
  ran past its 15 minutes on 2026-12-03, though they passed. They and the rating page's own tests run nightly on `main`, and on a
  push that changes what the rating page has of its own (`is_rating` in `tools/ci_passed.py`, HK-31); a push that changes an
  effect a set uses leaves them to the night. Run them locally after a change to a profile of the set, to an
  effect it uses, or to `lib/sitting.js`), `tests/rate-refuse.test.mjs` (the short set: a made-up side flashing 4 times a second is counted over the limit and not refused, a
  wrong Python figure as `disagrees`; the counting canvas is not in the document and no canvas in it changes while counting;
  the parity frame within 2 levels) and `web/tests/rate-page-first-sitting.test.mjs`, `rate-page-set-skips.test.mjs`, `rate-page-start-flash.test.mjs` and `rate-page-two-sets.test.mjs` (whole sittings driven by the test on the short sets: one set, two sets with a skip, a stop and comments, a set left out, a list that fails, and the flashing choices; they share `ratepagetools.mjs`, which is not a test file).
  `web/tests/measure_count.mjs` times the count of one clip, `web/tests/page_figures.mjs` counts the clips of a set that only the page draws (and with `--sheet` draws its five sides in the page for a look), and `web/tests/shoot_rate.mjs [FOLDER] [real]` makes the report's screenshots (with `real`, only the first screen of the page as it is on record).

## Adding an effect

1. Add it to the Python code first (`docs/EFFECTS.md`, "How to add an effect") and write `web/effects.json` again.
2. Add `web/effects/<name>.js` that exports `{ name, create(gpu) }` and list it in `web/effects/index.js`.
   `create` returns `{ apply({ input, output, values, info, width, height }), dispose() }`, and may add
   `observe({ input, values, info, width, height })` (below). `gpu.program(key,
   fragmentBody)` makes a cached program, `gpu.pass({ program, inputs, uniforms, target })` draws once,
   `gpu.acquire(width, height, format)` and `gpu.release(texture)` lend textures of `rgba8`, `rgba16f` or
   `rgba32f`. The effect reads with `texelFetch` and writes sRGB-encoded colour to `output`.
3. Add a comparison with the Python render to `web/tests/` that holds it to the same bound as the others.

## Prototypes

A prototype is an effect the page draws and the Python renderer does not build yet (HK-02, `docs/EFFECTS.md`, "A
prototype: an effect that lands in the page first"). Its module exports `prototype = true` and brings its own entry
(name, summary, `flicker`, `params`), which `createApi` adds to the catalogue, so a profile that names it is checked
against the module's ranges and drawn like any other effect. It is held by `tests/prototype.test.mjs` (with
`prototypetools.mjs`): unchanged at intensity 0, two renders of the same frame equal, and its flash counted on the test
video at intensity 1 under the limit. Nothing holds it to the Python, which is why every figure of it is guessed until it
is ported. The Python loader accepts its name in a profile and says the profile is page only.

| Prototype | Module | What it does |
|---|---|---|
| `corridor` | `effects/corridor.js` (FX-64) | A dark hall of stone that the view glides down, laid over the picture by `amount` in linear light. The view stands on the hall's middle line at height 0 and looks down its length, with a field of view of 70 degrees across the frame's shorter side, and moves at `speed` units a second; its place is worked out in script in 64-bit and handed to the shader as a whole number of slab periods and a fraction. Each ray is marched through a scene of distances, at most 32 steps: a floor at -0.8 `scale`, a ceiling at 1 `scale`, walls at `scale` on each side, and every 2 `scale` along each wall a slab out from the wall (of a height and depth from the hash, some with a recessed doorway, its face toward the middle carved with the grooved outlines of rectangles `carve` times 0.04 units deep) or a fluted pillar before it, by the hash of the seed, the side and the slab's number; the distance looks at a point's period and the one on each side. One soft light from the far end, half-Lambert squared, so a face toward the view is black and the walls are about a quarter of `light`; a groove's floor has an albedo of 0.6; then a fog of 0.007 in linear light over the distance (`fog`), and `tint` leans both toward teal. The view rolls up to `roll` degrees every 23 seconds and pitches half that every 31. Drawn at half the width and height and scaled up by a four-texel mix in the pass that lays it over. At `amount` 0 the input is handed on unchanged. It holds no state. `web/tests/corridor.test.mjs`. Guessed; nobody has rated it. |
| `geometry` | `effects/geometry.js` (FX-36, `docs/reports/FX-36.md`) | Full-frame symmetrical geometry drawn in log-polar coordinates about a centre, so it reads as a tunnel going in: a honeycomb, rings and ribs, a spiral or a cobweb (`form`), with glowing dots where the lines cross, in a hue that turns. It is lit by the scene's coarse light (a blur of about a twentieth of the height), and `takeover` swaps the scene's fine texture for that light. The travel and the turn are slowed together in the module, whatever a profile asks, so that no point's light swings more than 1.5 times a second (the rule's 2, `docs/PLAN.md`, less room for the scene's own changes); the hue moves colour and not light. DR-05 added `bloom` (a white field of yellow cells), `neon` (pure turning hues on black) and `shine`. FX-42 (`docs/reports/FX-42.md`) added `wheel`, a wheel of `folds` pods round the centre with smaller rings inside down to a star, each pod filled with dots, cells or curved stripes and edged with a bright line, that turns, flows inward and swells; `face`, which now draws a being the same left and right that comes and goes, leans and bends (one eye, a pair or a stack of three under an arch, a head whose outline changes form and which is made of smaller heads with their own eyes and arches, jaws, feelers, square spirals at the sides and diamonds behind) in place of DR-05's golden mandala; `nest`, how many levels deep the copies go; `morph`, how fast the being's folds move at rates that do not line up; and `restyle`, how many times a second both change their colours (three hues well apart, or, about one change in six, gold and red on black, from the seed and the count of changes) and their drawing (filled, outlines on black, or, about one change in six, one colour) whole, each change taking a tenth of a second. The wheel and the being are not held to the 1.5 swings a second of the travel and turn, and they flash. FX-43 (`docs/reports/FX-43.md`) added a flat honeycomb: at `fine` 1 the honeycomb's cells are one size on the screen, `cell` apart (a part of the height), fixed to it and placed about the centre, and each cell is drawn whole or not at all as `amount` times the edge mask at its centre passes the cell's threshold (from the seed and its place), growing from its middle to its rim; `rooted` scales a cell's threshold down by the scene's fine detail there (the mean of its light less the coarse light at seven points, times a gain of 18; at `rooted` 1 and full detail to 0.4 of it), so that cells come first over bark, branches and the edges of clouds and last over flat sky, each still in its own order; the flat cells read the edge mask as a distance from the frame's centre on an ellipse fitted to the frame, broken up by a slow noise from the seed about 3 cells across, so that their front has no straight sides (FX-43 round 3); `piecemeal` turns the white field white cell by cell, each as `bloom` passes its threshold, with its yellow at each flat cell's centre. Between `fine` 0 and 1 the two honeycombs' light is mixed; the other families stay log-polar. Each new parameter at 0 leaves the picture as it was. FX-44 (`docs/reports/FX-44.md`) added turns at the top: `visits` (seconds, steady) cuts the hold at the top into stays, the wheel alone in the even ones and the being over it in the odd ones, the wheel first, each change eased over the first min(1.2, stay / 3) seconds; with the frame's `info.topLasts` the hold is cut into a whole number of stays, two or more, and with `info.sinceTop` the clock is the time since the top, otherwise the frame's seconds plus one and a half stays, so that a still and a video with no course start in the middle of a stay of the being. `burst` flares the whole frame yellow and white (screened with the bloom's yellow) as the being arrives, one rise and fall over the change, carried by `face`. `turnOf` works both out from the frame's own `info`, and nothing is kept from frame to frame. The page's API takes `sinceTop` and `topLasts` beside `hold` and puts each that is given into `info`. At `visits` 0 and `burst` 0 nothing changes. `web/tests/geometry.test.mjs` holds the speeds, the looks, the cells' thresholds and the turns; `web/tests/draft-dmt.test.mjs` the rest. Guessed; nobody has rated it. FX-48: `iris` (1 by default, where nothing changes) shows the wheel, the being and the flare only inside a disc about the centre, `iris` times the distance to the farthest corner, fading out over its outer 0.03 of the height, with a rim of white-gold light (`RIM_LIGHT`, in proportion to `wheel`, and to `iris` over its first 0.05) that fades outward to nothing by 0.1 of the height beyond the disc; beyond that, and at `iris` 0, the picture is the one with the three at 0. FX-49: `places` (0 by default, where nothing changes; steady) lets the seed choose each stay's place at the top, with `visits` above 0 (`placeAt`, from the seed, the stay's number and the frame's `info`, nothing kept between frames): who is there (the wheel alone, the being over it, the hall alone with the wheel taken away, or the being over the hall; at 1 never the stay before's, and no being after a being), the hall's family and the signs of its travel and turn in a hall stay, the cells round the centre (`foldsOf`: `folds` times 0.75, 1, 1.25 or 1.5 to the nearest even number from 4 to 16, a tie going down; 1 keeps the profile's own), and with `info.topLasts` each stay's share of the hold (`staysOf`: drawn from 0.7 to 1.4 and scaled to add up to the hold; with no `topLasts` every stay is `visits` seconds). Before the hold the picture is the wheel alone with the profile's own values, and from its end the last stay holds. A change of place by a flare or by black is covered from the start of the new stay for min(1.2, a third of the stay) seconds by a mix of the whole frame toward a flat yellow-white or black (`COVERS`), whole from 0.4 to 0.6 of that time, and the place switches at its middle; the cover is scaled by the largest of `amount`, `wheel` and `face`, so with nothing drawn the frame is the input. Below 1 a stay keeps today's turn, and a factor of 1, with a chance of one less `places`, and a share is mixed toward an even one by one less `places`. While `places` is above 0, `burst` is off. Streams 4400 to 4408. Guessed. FX-57 (each version a world of its own, all guessed): with `places` above 0 the place seed draws one of five worlds for the run (`worldOf`, `WORLDS`, stream 4409), each about one run in five. A world sets the looks of the open list (`lookOf` and `looksAt` take it; the closed list keeps its own, `lookWorldOf`): `gold` only the fixed gold look, filled or outlines half and half; `ember` three hues from -0.04 to 0.12 of a turn (crimson to ochre, one in each third of the range), saturation 0.8 to 1, filled 0.7, outlines 0.2, one colour 0.1; `neon` three hues a third of a turn apart at saturation 1, outlines 0.8, filled 0.1, one colour 0.1; `cold` three hues from 0.55 to 0.78 (blue to violet), one colour 0.4, outlines 0.4, filled 0.2; `rainbow` today's looks. It sets the pace: with `info.topLasts` the hold has max(2, round(`topLasts` / (`visits` times the pace))) stays (`stayCountOf`), the pace 1.4, 1.2, 0.8, 1.6 and 1 in that order (with no `topLasts` a stay is still `visits` seconds). And it sets the shares of the three kinds of change (`changeKind`, stream 4408): `gold` dissolve 0.75 and black 0.25, `ember` dissolve 0.75 and flare 0.25, `neon` flare and dissolve half and half, `cold` dissolve and black half and half, `rainbow` flare and black half and half as before. At `places` 1 the first stay is drawn too, from the wheel, the being and the hall (never the being over the hall, a third each), from stay 0's own draws; where it is not the wheel the hold opens with a change from the wheel into it, timed as any other. Below 1 it is the wheel, so the first stay does not switch as `places` rises. The world's looks come in as `places` rises: while it is above 0 and under 1 the open list's look is today's look of that count mixed toward the world's look of the same count by `places` (a change of look is then a cut, not a fade), and at 1 it is the world's alone; at 0 it is today's. A hall stay has at least 12 folds (`HALL_LEAST_FOLDS`) and at most 16; the wheel's and the being's are as `foldsOf` gives. A dissolve takes twice a cover's time, 2 min(1.2, a third of the stay) seconds; over it the two places are each drawn whole with their own stay's values and mixed in linear light as a + t (b - a), t the smoothstep of the share of the time gone, with no flat field; where the two give the same bytes the frame is the first's exactly, so with nothing drawn it is the input. `placeAt` then gives `other` and `mix` beside `place`. With `places` above 0 the being shows what is behind it: its share is `face` times a smoothstep of the luminance of its own looked paint in linear light from 0.03 to 0.3 (`BEING_GROUND`), so its dark ground shows the wheel or the hall behind it. At `places` 0 every frame is as before FX-57, and the turns of FX-44 too (`web/tests/geometry-worlds.test.mjs`). FX-60 (the wheel's forms, all guessed): with `places` above 0 each stay with the wheel (the wheel alone, or the being over it, whose dark ground shows it) draws the form of the wheel's cells from the place seed (`wheelFormOf`, stream 4410) by its world's shares (`forms` in `WORLDS`, of `WHEEL_FORMS`): `pods`, FX-42's pods; `eyes`, a round eye in each cell with a dark pupil, an iris band of fine lines running out from the pupil and two thin bright rings round it, and a smaller eye in the pupil, and so on; `petals`, a pointed petal in each cell, wide at its outer end and coming to a point past its inner end, where it lies under the next ring's petals half a cell round, with a line down its middle and a smaller petal inside; `tiles`, straight edges only, a lozenge in each cell cut into four facets with a smaller lozenge inside it turned a quarter, and so on, and two triangles in each corner between lozenges, dimmer and in one colour of their own, like cut glass. The shares: `rainbow` a quarter each; `ember` petals 0.5, pods 0.3, eyes 0.2; `neon` tiles 0.5, eyes 0.3, pods 0.2; `cold` eyes 0.5, tiles 0.3, petals 0.2; `gold` petals 0.4, pods 0.4, eyes 0.2. Each form is drawn in the pod's cell, with the same rings, turning, flow, swell, nesting (faded where it grows small) and star, as the same `Paint`, so the looks and the being over the wheel work on it unchanged. Stay 0, the wheel before the hold, a hall stay and a stay whose who `places` below 1 left undrawn are the pods, so between 0 and 1 the forms arrive with the drawn stays. Two neighbouring stays that differ only in form are a change of place, with the world's cover. The closed list's geometry has the open view's forms, since it has its places. At `places` 0, and in the DMT draft at 0.8 of its slider and below (where its `places` is 0), every frame is as before (`web/tests/geometry-forms.test.mjs`, `docs/reports/FX-60/`). FX-63 (a room with depth at the top, all guessed): `rooms` (0 by default, where nothing changes; steady) is the share of the stays after the first that are a chamber (`WHOS`' fifth, index 4), with `places` and `visits` above 0: after a stay's who is drawn, a stay from 1 whose stay before is not a chamber becomes one with a chance of `rooms` (stream 4411), so never the first and never two in a row; after a chamber the next is drawn from the other four. A chamber draws its factor and the signs of its travel and turn as a hall does, has no family and no wheel's form, and has `pillars` half the time (stream 4412); no other place has that key. It fills the frame at the wheel's share (`wheel`, scaled by `shine`), and the hall's own look, the wheel, the being and the flare are off in it. Drawn in units of half the height from the centre: the walls are a vault of radius 1 + 0.12 w sin(3a + 0.9z - 2 pi breathe) seen down its axis (a point at depth z shows at r = R / z; `breathe` turns once in 7 seconds), where w (FX-68) damps the breath to nothing within 0.45 radians of the floor's seam; `n` = max(2, round(`folds` / 2)) tubes are wound round it as a helix (q = 1.6z + n a / 2 pi less the travel, its way of winding the stay's turn sign), travelling toward the view (FX-68: a chamber's `inward` is always -|`inward`|, whatever its drawn `inwardSign`, which is still drawn so that no other draw moves) and turning at its `turn`; each tube is shaded round, dark in the groove and lit along its crest with a narrow highlight, with fine stripes along it, and carries 8 cells a turn of the angle, diamonds filled with dots and eyes (an almond across the tube with a dark disc) by turns, in the looks' colours and drawings. FX-68: under the vault a flat floor 0.62 below the axis (`CHAMBER_FLOOR`, the columns' feet), shown where a pixel lies below the level by more than asin(0.62), about 38 degrees: a fixed seam, since the vault is of radius 1 there, where it meets the floor at the same depth. The floor carries the same cells in tiles: rows across it one cell of the coils (1 / 1.6) deep, travelling with the walls, and 2.5 tiles to a unit across (`CHAMBER_TILES`), so its lines run toward the far end, each tile shaded as a low cushion, dark in the joints. The ceiling stays the curved vault. A surface's colour goes toward an even colour by 1 - min(1, exp(-(z - 1) / 0.9)), z its own depth (the vault's taken before its breath), so that the ridges and figures lose their contrast with depth (FX-66); FX-68's even colour is the mean of four of the look's paints with lines and edges at a share of a cell (0.25 and 0.12; FX-66's had none, so a look of outlines on black went black far in), times 0.6 and a factor by drawing (`CHAMBER_EVEN`: 0.75 filled, 1.1 outlines, 1 one colour), and a cell too small to draw fades to the same means. Every surface and column is then lit by one law of its own depth, min(1, 0.05 + 0.95 exp(-(z - 1) / 2.7)) (`CHAMBER_LIGHT`), so the room is lit near the frame's edge and falls to a far wall round the eye of a quarter to an eighth of that light at the stays FX-68 measured (from 1/3.7 to 1/11 over 30 seeds of geometry alone; FX-66's fell to a twenty-sixth, FX-63's to about a third), with a faint halo at the eye's rim (all guessed). At the far end an eye: a ring of 24 ribs in the look's third colour that turns with the coils, a white rim from 0.17 to 0.19 of the half-height and a black pupil inside 0.085. With `pillars` (FX-66; FX-63's were two flat bands the frame's whole height), a row of round columns down each side of the room, 0.12 in radius and 0.55 either side of the view's axis, standing on the floor and reaching a ceiling line as far above the axis, with a level top and foot and a dark line at each. FX-68: they stand one cell of the coils apart in depth (`CHAMBER_PITCH`, 1 / 1.6) at depths 0.2 + (k + travel) / 1.6, so that they come nearer at the walls' own speed and when the travel wraps each takes the place of the next; they are drawn from depth 0.2 (out of the frame at its sides) to 2.8, where a column comes in by a fade of its own over about a second of the walk (`uWalk`, |`inward`| / 1.6 depth a second; `CHAMBER_COLUMNS`), and never over the eye's disc. The seam and the columns' corners (at 42.8 degrees from the level) keep them clear of the coils. Each is shaded round and lit from the centre's side, with a braid of two strands twisting down it at its own scale and at the wheel's flow, the strand in front lit and the one behind dark, and dims with its depth by the one law. Drawn far to near (all guessed). A frame's `info.pillars` (a boolean) stands over a chamber's own, for tests and sheets; the page never sets it. A change into or out of a chamber is drawn as any change of place. The closed list's geometry has the open view's chambers where its `rooms` is the open list's. At `rooms` 0 every place and frame is as before (`web/tests/geometry-rooms.test.mjs`, `docs/reports/FX-63/`). |
| `transformations` | `effects/transformations.js` (FX-37, `docs/reports/FX-37.md`) | The scene's surfaces redrawn into crawling coloured veins along its own edges, a fine mesh of cells over its shaded texture, and eyes made of its dark gaps, with its edges sharpened. Veins: the structure tensor of the scene's light blurred over 0.004 of the height (at least 1.5 pixels), blurred again over the vein's `width`; a ridge step (a parabola through the edge contrast at the pixel and either side along the edge's normal) keeps only the crest, `width` wide; lit by a line-integral convolution of a noise along the edge under a moving ripple, in a palette held to one luminance. The layer is drawn into its own texture and kept between frames in two `RGBA32F` textures of the frame's size, mixed toward each new frame over 0.12 seconds; a redraw draws what is kept. Mesh: the scene blurred over an eighth, a quarter and a half of a cell; two band-passes over the local light, their squares blurred over half a cell as their energy, and the light over a cell against a blur of 0.15 of the height on a picture of 180 rows; walls within about a pixel of the chosen band's zero crossing. Eyes: two texels a cell in two `RGBA32F` textures of 2 `count` or fewer by 1 (place, how grown, how long its gap has been there; the gap's scale, tilt and length), updated once a frame taken in from two blurs of the luminance at each of three scales on a picture of 180 rows; a still shows every eye it finds grown, a clip's first frame or a time that goes back or jumps more than a second starts the eyes afresh, a redraw takes nothing in. Nothing is held to a speed. `web/tests/transformations.test.mjs`. Guessed; nobody has rated it. |
| `peripheral-information-misinterpretation` | `effects/peripheral-information-misinterpretation.js` (FX-61) | Now and then a dark thing at the edge of the view is taken for a head and shoulders behind it, or for a spider on it, a dark body and its legs. A `Schedule` of `blinks.js` (the effect's own seed, `every`, 0.5 uneven, never under `1 + hold + snap + 0.5`, the first at `min(every / 2, 1.5)`; `startsOf`) gives the misreadings. On the first frame drawn in one, `coarseLightOf` of `apparitions.js` is read once and every window of 3 to 9 whole cells (0.08 to 0.25 of the height) wholly in the frame with every cell's middle outside the clear ellipse is scored, `(mean + 0.005) / (ring + 0.005)` over its one-cell ring; those scoring at most 0.8 qualify, none within 0.2 of the height of the misreading before in the clip, and of those within 1.1 times the lowest score the largest side is kept and the hash chooses one (`windowOf`). Since FX-65 three parameters, each off at its default, place and draw it so that it can be seen (the deliriant draft's figures, guessed): `ground` (draft 0.02) leaves out a window whose ground, the cells the shape grows into with the window left out (for a head and shoulders the cells above the window, half a side high and as wide; for a spider the square its longest leg reaches), is darker than that in linear light, so a near-black doorway in a dark wall takes no shape; `margin` (draft 0.03) leaves out a window whose shape, its reach, soft edge and one move counted (`reachOf`), comes within that part of the height of the top or bottom border; `thick` (draft 2.5) is a spider's legs' width times today's. Since FX-69 a spider has a body at its legs' middle (`bodyOf`, `seen.drawn.body`): two round parts in a line along the spider's own vertical (its small turn kept), a front up the frame of radius the larger of 0.06 of the window's side and 1.5 times the hip's radius (a leg's half-width at the middle), its centre 0.2 of its radius above the middle, and a back down the frame of radius the larger of 0.1 of the side and 2.4 times the hip's radius, its centre 0.6 of the front's radius and 0.6 of its own below the middle, drawn as the legs are drawn and joined with them by `min`; where any of it, its soft edge counted, would lie farther from the middle than 0.4 of the side or than `reachOf` counts, the whole body is drawn smaller to fit. It holds still while a leg twitches. A head and shoulders and the windows found are as they were. Since FX-67 one more, today's at its default: `sharp` (default 0, none; draft 0.6) leaves out a window round which the frame has no edge: `stepsOf` reads the frame's light finely once a misreading (a copy of `input` read back), and on three of the four sides of the window's middle (`SIDES`), over the window and its ring, among the steps of light lighter away from the middle, the greatest, cell by cell, of the lesser of the step over 0.006 of the height and the step over 0.03 of it must be at least `sharp` of the side's greatest step over 0.03 of it (`sharpnessOf`; a thin line, such as a floorboard's, has a fine step and next to no broad one), and a window whose ring does not lie wholly in the frame is left out, since the smoke is thickest at the borders, so the dark edge's soft smoke is not misread and a thing with an edge is. `margin` holds a spider off all four borders since FX-67, its longest legs drawn shorter, to no less than 0.6 of the side (`SHORTEST`), where that lets it stand (`capOf`); a head and shoulders is held off the top and bottom only. The draft draws it just after `dark-edge`, so that the ground it reads is the light the viewer sees. The shape (`shapeOf`) rides with the scene by `lib/follow.js`. One pass: the scene times `1 - 0.9 * amount * shape * envelope * mask` in linear light, the mask 0 on and inside the ellipse; a pixel where that is 0 keeps the input's numbers. The envelope rises over a second, holds `hold`, falls over `snap`; a shape whose middle is carried into the ellipse falls over `snap` from where it is and never comes back. A still picture draws the misreading on at its seconds. Every figure is guessed; `seen` is for the tests. |
| `projections` | `effects/projections.js` (FX-41, `docs/reports/FX-41.md`) | Up to three flat pages that stay on a wall from the first frame to the last (`panels`), placed on the first frame on the dimmest, most even rectangles of the scene and kept there; a page overlaps no other and crosses no seam where two surfaces meet, and one with no such place is not drawn; in a scene with no wall, where no rectangle of half the height anywhere crosses no seam (a busy field of moss), it goes at that size on the cheapest free rectangle with the seam rule off (DR-11). When the camera moves each item moves with the scene by the session's one follow, `info.moved` (WB-52, `lib/follow.js`, FX-45, fed on every frame, on or off), carried as `apparitions` carries a thing (FX-75): its middle by `carry`, its width and height times the zoom since it was placed, and its keystone turned by the turn since about that middle (the place's `turn`, in radians, clockwise on the screen); where the turn since is exactly 0 and the zoom exactly 1 it is moved by the shift, as before. One whose turned keystone is carried wholly off the frame is placed again from the frame it is to be drawn in, clear of the boxes round where the others are drawn, and comes in over one second. One map of the whole picture cannot follow a camera that walks forward past things at different depths, so an item can slip against the wall then. Each leans as a wall seen from an angle (`lean`, a keystone of up to 0.3), none at the middle of the frame across and in full at the sides. A page holds made-up writing with no letters (rows of marks drawn in strokes, with headings and bullets), a diagram or a dim plate of coloured cloud, scrolls up (`scroll`) and cross-fades to new content every 6 to 12 seconds over 1.5. It is mixed over the scene in linear light by `solid`, in its own flat light (never under 0.05 in linear light, so that a page on dark ground is seen; DR-11), taking the wall's fine grain and not its shadows, and less of the grain where the ground is busy (DR-11); its edge is soft over 0.01 of the height. A faint line drawing of a head (`drawing`) and a row of pale wire carts 0.22 to 0.28 of the height tall along the floor (`frames`) are drawn the same way. A page whose place has no wall (found by DR-11's branch, or whose cells cost 0.56 or more on the mean) is its marks alone, with no paper, cloud, border or filled band, mixed into the ground by twice the share (up to 0.95), dark where the place's mean linear light is 0.03 or more and pale under it (FX-71); places are found on `source`, the frame as it came in before the effects (`chain`, `lib/render.js`), so that a wall is one in the room. Outside them every pixel is the input's. `web/tests/projections.test.mjs`. Guessed; nobody has rated it. |
| `apparitions` | `effects/apparitions.js` (FX-40, `docs/reports/FX-40.md`) | Things that come and go in the dark parts of the frame: standing shadow figures, small dark figures walking away, pale spiders and small dark insects that dart (`figures`, `walkers`, `spiders`, `insects`, a strength each). A schedule from the hash lets no more than `busy` allows (1 to 5) on screen at once, and at `busy` 1 never none. Since FX-54 the schedule is laid from every stream whatever is on, and a kind at 0 is not shown: a kind that turns on as the slider rises brings its things in by their strength and changes no other kind's things, and at `busy` under 1 the things of a kind that is off hold places under the cap. FX-54 (from the second model's readings (replies 049 and 050), guessed for the page): a standing figure is held 1 to 4.5 seconds; a walker 2.2 to 4 seconds, walking away diagonally, its feet moving 0.20 to 0.32 of the height along a line 35 to 55 degrees above the horizontal toward the side of the frame nearer where it was found, as it shrinks by 0.2 to 0.25 (it had shrunk by a third and risen 0.05); spiders 6 to 18 seconds apart; an insect seen 0.5 to 1.7 seconds. Each thing is placed on the first frame it shows, at one of the darkest of 16 hashed candidates in its part of the frame, under the quantile `0.5 - 0.4 * dark` of the scene's coarse light, and keeps that place in the scene: it is drawn at the place plus how far the scene has moved since, by the session's one follow, `info.moved` (WB-52, `lib/follow.js`, FX-45, fed on every frame, on or off). One whose middle as drawn in this frame (an insect's along its dart) is further outside the frame than its own size is not drawn and does not count toward `busy`, and comes back if the camera does. Since FX-72 the follow's turn and zoom carry it as well: its pose is worked out from its place as found and carried by `carry`, its size times the zoom since, a figure turned about its middle and a spider's or insect's heading turned with it. The follow is good to about 2 degrees of turn a frame, and a walk forward is only a zoom to it, so a thing can still slip against the wall then. Laid on in linear light: a dark thing multiplies the light under it, a spider is mixed toward a pale grey; `blur` softens every edge. A dark thing on dark ground has a faint pale rim just outside its body, light added out to twice its soft edge, 0.01 in linear light where the coarse light at its place is 0 and none from 0.05 up (DR-11, guessed; 0.02 until 2026-12-07, when it read as a glowing outline on the apartment walk), and never more than 1.2 times the light of the ground under it (`RIM_GROUND`, guessed), so that on black it adds nothing and a figure that walks onto black is lost in it (since later on 2026-12-07, when a walker crossing a black door frame on the apartment walk still wore a pale outline). FX-53 (the figures of the movement from the second model's measurements of five works (reply 049), guessed for the page; the shapes guessed): `stir` (how often a standing figure moves its body, in beats of 1.5 to 3 seconds: a glide aside of 0.10 to 0.30 of its height that it keeps, 0.6 of the movements; a lean of 0.06 to 0.12 at the head, 0.3; an arm swung out 30 to 75 degrees, 0.1; no turn of the head since FX-54), `cross` (the share of figures that walk across the room instead, seen from the side, at 0.40 to 0.60 of their height a second and 1.5 to 1.9 steps a second, toward the side with more room, their legs' angles worked out in the script so that a planted foot keeps still, and since FX-54 their arms too, `strideOf`'s third number for each leg, swinging against it at 1.1 times its angle, with the soft edge's own part 0.65 of a standing figure's below the hip) and `scuttle` (the share of spiders that keep still 0.2 to 1.2 seconds and run 0.3 to 0.9 seconds at 0.15 to 0.6 of the height a second, again and again, turning up to 135 degrees, since FX-54 over 0.25 seconds along a smooth step with the run's path summed along the turning heading, turning back toward the middle rather than let the middle leave the frame on the way, and leaving 3 to 6 seconds after they are found while the schedule still counts them, pale by the coarse light where each frame draws them since FX-54; and, since FX-54, the share of insects that stop once on their way, at 0.35 to 0.65 of its length, for 0.1 to 0.3 seconds and no more than 0.35 of their hold, their two runs eased), each 0 by default, where every pose and pixel is as before; a thing keeps the three from the frame its place is found (`seen.placed` says how it moves in `pose`). `movesOf` lists a figure's beats. `web/tests/apparitions.test.mjs` holds the count, the places, the following, the rim and the movement. Sizes and times are a second model's by eye, the rest guessed; nobody has rated it. |
| `tunnel` | `effects/tunnel.js` (FX-48, `docs/reports/FX-48.md`) | The scene bent onto the walls of a round tunnel that the view flies down (`bend`). Each pixel reads the scene, in linear light, at its own angle round the centre and at a distance worked out in the log of its own: `squeeze` draws the scene's middle in toward a far point and stretches its outer parts along lines from the centre, `shift` moves the read in to a ring inside the frame, and two layers half a wall's length apart, each moved by `depth` times its place and cross-faded by the square of a sine that is 0 where its place wraps, make walls that repeat along the depth with no line between copies. The flight's place is `fract(speed * seconds)`; only how far a read moves for it grows with `bend`, so it holds no state and nothing jumps when `bend` changes. The walls turn (`turn`, degrees a second at `bend` 1, held in the same place), darken toward the far end (`far`, whole inside a disc `end` of the height across at `bend` 1), and where the walls are drawn small the read comes from a copy averaged in boxes of a ninetieth of the height, so the far end does not sparkle. At `bend` 0 the input is handed on unchanged. `web/tests/tunnel.test.mjs`. Guessed; nobody has rated it. |
| `surface-relief` | `effects/surface-relief.js` (FX-76) | Ridges that run with each surface's grain and coil where it has none, lit as a relief in the scene's own colours. All but the last pass work on a copy of the picture at most 360 pixels high: the lightness and its slope, the way the ridges run (the grain, or whorls round points fixed to the scene), where they may stand, noise that sticks to the scene, then four rounds of smoothing along the way and sharpening across it, which join the noise into ridges. The last pass is at full size: it pulls the picture into short strokes along the ridges and lights them by multiplying the light of all three channels alike, so a surface keeps its hue. It says `follows: true` and `dims: 0.33`: a fast move of the camera dims it by a third of what it dims the others |
| `long-shadows` | `effects/long-shadows.js` (FX-52, `docs/reports/FX-52.md`) | The dark of one shadow slowly reaches out in one direction and draws back, one cycle of `grow` + 4 + 3 + 5 seconds (26 at the defaults), a new place and direction each cycle (`placeOf`, `directionOf`). The place is read on the first frame drawn in the cycle from `coarseLightOf` of `apparitions.js` and kept; it moves with the scene by `lib/follow.js`. Passes: the input's luminance in linear light at half size (a 2 by 2 mean), the blur of `visual-acuity-suppression.js` over it twice (sigma 0.02 of the height), a mask pass (red the shadow, green the luminance, kept at half size), and one pass at full size with 24 reads of the mask and the luminance back along the direction over a length of `amount * reach * phase` of the height, taking the darkest `own - s * (own - min(own, v)) * (1 - d / L)` and scaling the pixel's colour by it, so that nothing is brightened. A still picture is drawn at the hold; with no place under the grid's 30th percentile the cycle draws nothing. Every figure is guessed; `seen` is for the tests. |
| `object-alteration` | `effects/object-alteration.js` (FX-62, the look sheets in `docs/reports/FX-62/`) | Things in the scene that change while the eyes are shut: after a blink one hangs crooked, one is stretched or squeezed, one has moved, and while the eyes are open nothing moves. It changes something only on a frame of a clip whose `info.shut` is at least 0.999 and that is not a redraw, once a spell (`info.spell`), so a profile whose blinks do not shut the view fully changes nothing. On that frame `coarseLightOf` of `apparitions.js` is read once and every square of whole coarse cells 0.08 to 0.22 of the height on a side (at least 3 cells) is scored by the spread of its cells' light plus the mean difference across its border, over its mean light plus 0.05; up to `patches` (rounded) squares are chosen one at a time by the hash among those within 10 percent of the best left, none whose zone (1.6 half-sides) meets another's. Since FX-65 `largest` sets the largest side (default 0.22, at most 0.3), and `whole` (default 0) moves the score toward the mean difference across the border's side of least difference, over the mean light plus 0.05, so that a thing set apart on all four sides (a framed picture, a door's panel) is chosen over a line through the square (the foot of a wall). A patch of the spell before stays with share `keep`, counted among the `patches`. Each new patch takes a tilt of up to `tilt` degrees, a stretch of up to `stretch` across or down and a shift of up to `shift` of the height, each times `amount` and a draw from `least` (a third by default) to 1. The deliriant draft takes `tilt` 12, `stretch` 0.2, `shift` 0.05, `least` 0.75, `largest` 0.3 and `whole` 1 (FX-65, guessed). One pass to linear light and one pass that reads the mirrored read of `lib/warp-glsl.js` at the point the change, weighted 1 within a half-side and falling by a smooth step to 0 at 1.6, carries there; outside every zone the input's own texel. Between spells the warps are held, each middle carried by the session's one follow, `info.moved` (WB-52, `lib/follow.js`), and scaled by the smaller of 1 and `amount` now over `amount` at their spell. A still picture and `amount` 0 are copied; a seek can give other patches. `web/tests/object-alteration.test.mjs`. Every figure is guessed; `seen` is for the tests. |
| `twitches` | `effects/twitches.js` (FX-52, `docs/reports/FX-52.md`) | Small twitches: a patch of `size` of the height that is read from `amount * far` of the height away for `hold` seconds, then from its own place again. A `Schedule` of `blinks.js` (the effect's own seed, `every`, 0.6 uneven, never under a second, the first at `every / 2`) gives the events; at the first frame drawn in an event `coarseLightOf` of `apparitions.js` is read once and the one of 16 hashed places with the largest change of light between neighbouring cells is kept, with a direction from the hash, and moves with the scene by `lib/follow.js`. One pass to linear light and one pass with the mirrored read of `lib/warp-glsl.js` inside the patch and the input's own numbers outside it. A still picture and `amount` 0 are copied. Every figure is guessed; `seen` is for the tests. |

`web/tests/prototype-fixture.js` is a made-up prototype for the tests, in neither this list nor `prototypes.json`.

## Effects that stick to the scene

FX-55, after the owner's first pick of 2026-12-06 (effects stick to the scene, first in motion). Every figure here is guessed,
from a second model's readings by eye of six works in which the camera moves (reply 051, `docs/REFERENCES.md`, "Effects while
the camera moves, and with depth") and of one maker's clip (reply 048). Nobody has checked them.

- **One follow a run.** A `Session` (`lib/render.js`) one of whose effects' modules says `follows: true` or `dims: true`, or
  whose `frame` is asked with `follow: true`, keeps one follow (`createFollow` of `lib/follow.js`, FX-45) and one
  `createMotion`. It feeds the follow every new frame's input before the early return of a frame whose effects are all off,
  so that the total is right when an effect comes on. Each effect gets `info.moved = { x, y, turn, zoom, speed }` and the
  frame's result has `moved = { x, y, speed, cut }`, the early return included: `x` and `y` the move of the frame's middle
  since the run's first frame, in pixels (x to the right, y down; a camera that pans right moves the scene left), `turn` (in
  radians, clockwise on the screen) and `zoom` the scene's turn and zoom about the frame's middle since then (FX-72),
  `speed` how fast it moves in frame heights a second, and `cut` whether the follow saw a cut. An effect given no
  `info.moved` reads 0 and a zoom of 1; `movedOf` gives `{ x, y, turn, zoom }`, so an effect that reads only x and y is as
  it was. `carry(then, now, point, width, height)` gives where a point found when the total was `then` is now. The closed list's session
  makes none, and the closed list is given the frame's `info` as it was. Since WB-52 the six effects that stick a thing to
  the scene (`apparitions`, `long-shadows`, `object-alteration`, `peripheral-information-misinterpretation`, `projections`,
  `twitches`) say `follows: true`, keep no follow of their own and take the session's, `info.moved`, so a frame's small
  picture is read back once at most (`followReads` of `lib/follow.js` counts the reads); behind closed eyes they read a move of 0.
- **The follow finds each frame against a key frame** (FX-72, round 3). Each frame's turn, zoom and shift are found against
  a kept key frame by a refinement with six unknowns, started from the last frame's answer, and a new key is taken only when
  too little of it is seen or it has turned or zoomed far. Where the answer against the key fits badly, one step from the
  last frame is composed onto the total and now is the key. So the small bias of each step does not add up: a pan read as a
  turn of up to 0.014 degree a step, and a turn read as a slight zoom out. Every figure of it is guessed. What it costs:
  - A step is good to about 2 degrees of turn; a faster turn is under-read or taken as a cut.
  - A fast turn on a scene with little in it is followed worse than by composing each step: at 2 degrees a step on the
    room scene of `tools/scenes.py` over 12 frames, 5.7 pixels and 0.74 degree off, against 3.0 and 0.29 (the adviser's
    figures, round 3).
  - The total depends on which frames were keys.
  - One turn, zoom and shift against a key up to 40 percent of a frame away cannot express a real pan's perspective or
    parallax. No camera footage was measured.
  - The coarse search of whole shifts can still misread a step, and where that sends a frame to the composed step its
    error stays in the total. Since FX-74 each level below the top searches 3 small pixels either way about twice the
    shift the level above found (`NEAR`, 1 before; guessed), so that a near-tie at the top no longer leaves the true shift
    outside the window: on windows of the room scene at a box of 6 in Node, panned (6, 2) a frame for 96 frames, 3 wrong
    steps and 41 pixels off before, none and 0.44 pixel after, and no wrong step from any of 360 starts. A misread at the
    top by more than 3 small pixels at the finest level is not mended, and no camera footage was measured.
- **The speed** is the mean of how far the frame's four corners have moved since the kept answer about 0.5 seconds earlier
  (`SPAN`; the earliest kept where fewer than 0.5 seconds are kept), over the seconds between them and the height; 0 on the
  run's first frame. Since FX-72 a turn and a zoom count as a pan does; a shift alone gives its own length. A shake back and forth adds up to almost nothing over the half second; a pan does not. The kept answers are
  cleared where the follow takes a step of 0 for a frame out of order (`MAX_GAP`), and kept over a cut. In a run's first half
  second the speed is taken over what is kept, so a shake there counts more than later: on a jitter within 2 pixels of one
  place symmetry's change fell to 0.919 of its undimmed size for a few frames, and the speed after the first half second
  stayed under 0.015 heights a second (measured, `tests/stick.test.mjs`).
- **Stick.** `symmetrical-texture-repetition` and `drifting` say `follows: true`: each reads its cells or its eddies at the
  scene's point, the pixel taken back through the inverse of `info.moved`'s map, and leaves on the screen what belongs to the
  frame (the gate, `outward`, the edge weight, the mirroring). Since FX-75 the map is the whole of it, the shift, the turn and
  the zoom about the frame's middle: symmetry puts its folded read back by the map, so a rosette turns and grows with the
  scene, and `drifting` turns its flow by the map's turn and scales it by its zoom, so an eddy's carry and stroke turn and grow
  with it. Where the turn is exactly 0 and the zoom exactly 1 each keeps FX-55's arithmetic, the pixel less the shift, and
  draws what it drew before FX-75 byte for byte (`tests/stick-turn.test.mjs`). `projections` carries its pages by the same
  map (above). On the turning and zoom runs of `tests/followtools.mjs` (turned 10 degrees, zoomed 1.15 over 20 frames), frame
  0's change carried by the run's map correlates with frame 20's at 0.998 for both; a page's middle is 0.03 pixel off where
  the map carries it (measured, FX-75). `environmental-patterning` is not moved: its ridges are level lines of the picture's
  own lightness and move with it already.
- **Dim on a fast move and come back at rest.** The three say `dims: true`. The session keeps one `d` a run, from 0. On every
  new frame, never on a redraw, whether or not an effect is on, `d` goes toward `moving(speed) = clamp((speed - LO) / (HI -
  LO), 0, 1)`, rising by at most `dt / TAKE` and falling by at most `dt / BACK`. After a dimmed effect's `apply`, a pass
  (`dim`) mixes its output back toward its input, `input + keep * (output - input)` with `keep = 1 - MOST * d`, in `chain`;
  where `keep` is 1 it draws no pass.

  | Constant (`lib/follow.js`) | Value | Standing and source |
  |---|---|---|
  | `SPAN` | 0.5 seconds | guessed: long enough that a shake of a few frames adds up to nothing |
  | `LO` | 0.02 heights a second | guessed, from reply 051: slow sway sticks and does not dim |
  | `HI` | 0.25 heights a second | guessed, from reply 051: pans of 0.43 to 0.89 heights a second dim curls by 60 to 80 percent, a tilt of 0.1 heights a second dims a floor lattice by 30 to 55 percent |
  | `MOST` | 0.75 | guessed: with the settle's floor of 0.8 a whole move leaves 0.2 |
  | `TAKE` | 0.5 seconds | guessed, from reply 051: droops stop outright on a fast pan |
  | `BACK` | 2 seconds | guessed, from reply 048, part A.4: what a move knocks back builds again over seconds |

- **One picture is drawn as before.** On a run's first frame, on a still picture and wherever the scene has not moved and
  `d` is 0, the three give the pixels they gave before FX-55, so the page's checks against the Python hold. Since FX-72 a
  turn or a zoom gives a speed and dims them, as a pan does; a walk forward is read as a zoom only as far as one turn, zoom
  and shift of the whole picture can say it.
- Not built yet: depth, the patterning's phase, `colour-shifting`'s patches, fading a thing as the camera nears it and the
  four other followers on this one follow.

## Keeping pictures from one frame to the next

Tracers keeps two pictures in linear light, the ground and the trail (`effects/tracers.js`; the Python's account is
the head of `sensorium/effects/tracers.py`). What is built:

- **Two pairs of textures.** The ground and the trail are `RGBA32F` textures on the instance, each in two copies that
  swap every frame, because a texture cannot be read and written in one pass. The trail's fourth channel is 1 where
  the trail kept its faded value and 0 where it became the frame. The first frame needs one pair; the second pair is
  acquired (`gpu.acquire`) when the second frame arrives, so a still picture, which is one first frame, holds two
  textures. All are given back (`gpu.release`) in `dispose`. At 1920 by 1080 four textures are 132,710,400 bytes.
- **`observe`.** An instance may have `observe({ input, values, info, width, height })`. `Session.frame` calls it, in
  place of `apply`, for each effect that is off, with `input` the texture at that effect's place in the chain. It
  draws nothing. It is also called when every effect is off, when the output is still the processor's copy of the
  input. An instance without it is skipped while off. Tracers, frame rate suppression and scenery slicing have one. Frame rate suppression's lets its memory go, as the Python's does while `hold` is under its least hold, so that the stutter starts afresh when it is switched on again. Tracers': the Python gives an effect every frame,
  off or not (`_render` in `sensorium/render.py`), and tracers' ground and trail do not depend on `opacity`.
- **The step of time** is the frame's `seconds` minus the `seconds` of the last frame the effect took in. In a Python
  render that is `1 / fps` for every frame; in the page it is the time that really passed, so frames the page skipped
  while it was busy make the fade larger and not wrong. `GROUND_HALF_LIFE` (4 seconds) is the Python's constant.
- **Restarts.** The first frame an instance takes in, and the first after a restart, sets the ground and the trail to
  the frame and comes back unchanged. A new frame whose `seconds` is not above the last one's is a restart (the effect's
  own guard; the page's own is the jump, above). Where the trail did not keep its faded value the output is the input's
  own texel, not a round trip through linear light.
- **A redraw** (`info.repeat` true) takes nothing in. It draws the frame it is given over what the effect remembers,
  at the values it is given, and the memory stays as it was. A redraw before any frame was taken in gives the input back.
- **A still picture** is one first frame, so it comes back unchanged, as the Python's does with no frame rate.
- **Separate copies** (`copies` 1 to 6, FX-20). A frame is kept in linear light every `gap` seconds, in an `RGBA32F`
  texture of its own, and the newest `copies` of them are held: at most six, 199,065,600 bytes at 1920 by 1080, beside
  the ground's and the trail's four. The moments, the ages and the strengths are worked out in script in 64-bit
  numbers, as the Python does (`copyCount`, `strength`, `EDGE`), and one pass (`SHOW_COPIES`) reads the frame, the
  ground and up to six copies and draws the picture. The trail's texture becomes the frame while `copies` is on. A
  redraw draws the copies as they stood at the last frame taken in, and a restart lets go of them all.
  `tracers-copies.test.mjs` holds the disc clip through `tests/profiles/trail-copies.json` to the Python frame by
  frame, a still, a redraw and a time that goes back.
- **The band** (`soft`, FX-39). With `soft` above 0 the trail pass mixes the faded trail toward the frame by the
  weight of the Python's `weight` (`WEIGHT_GLSL`: distances in sRGB, a smooth step over `soft` times the distance
  between the two), written out and not with `mix()` so that a weight of 1 gives the frame itself, and the fourth
  channel is 1 wherever the trail is not the frame. The copies pass takes each copy in turn by the same weight. At
  `soft` 0 both passes are the hard threshold, as before. `tracers.test.mjs` and `tracers-copies.test.mjs` hold the
  page to the Python at the default.
- **Where it sits in the profile matters.** The page matches the Python within 2 levels while tracers reads the 8-bit
  picture, that is, while it comes first, as it does in `tests/profiles/ketamine.json`. After another effect it did not until WB-34:
  the page handed tracers a 16-bit float texture (each effect wrote `RGBA16F` until WB-34) where the Python hands it 64-bit numbers,
  and tracers' kept test (is the faded trail further from the ground than the frame?) flipped pixels on that small
  difference, and a flipped pixel is a visible difference. Measured before FX-39 and WB-34, visual haze then tracers on
  the pan of the scene at intensity 1 differed from the Python by up to 29 levels (the reviewer measured 21 and 8 for
  other effects first); the Python itself moves by up to 37 levels when its own input is rounded to 16-bit floats, so
  this is the effect's sensitivity and not the port's. FX-39's band at its default brought the 16-bit case to 20
  levels, measured: on the pan everything moves, and a small difference still grows from frame to frame in the trail.
  Since WB-34 the page keeps 32-bit textures between effects, and the same run with the band records 1 level. The tests hold
  tracers-first to the bound and still only record the other (`tracers.test.mjs`).

Frame rate suppression (`effects/frame-rate-suppression.js`, FX-26) keeps one `RGBA32F` texture, the frame on show, with
the start of its hold, the hold's number and the time of the last frame taken in. A new frame whose time is before the
last one's, or more than a second after it, starts the memory again and is shown; a frame at the same time as the last is
held as any other. A redraw takes nothing in and draws the frame on show, so that a pause, or a slider moved while paused,
leaves the picture as it was (a slider of an effect before it changes nothing on show until the next new frame). A redraw
before any frame was taken in, and a still picture, give the input back.

A new effect with memory follows the same pattern: acquire textures lazily on a first frame, give them up in
`dispose`, take a frame in only when `info.repeat` is false, and add `observe` if its memory must not depend on
whether it is on.

## Tests

```sh
npm ci            # once: installs the browser test tool (Playwright) at the version on record
npx playwright install chromium   # once: the browser it drives
npm test          # about a minute and a quarter (it was about two and a half before WB-07); needs `uv` on PATH and the project's Python set up (`uv sync --locked`)
```

The tests serve this folder on a free port and open it in Chromium with software WebGL 2. They make their
reference pictures at test time by running the Python code (`uv run sensorium synth` and `render`), and commit
none of them. Each test file starts Python once, not once for every picture (WB-07): `uv(...)` in `tests/support.mjs`
sends `sensorium ...` commands and the scripts in `tests/` (`png_to_raw.py`, `values.py` and the rest) to one
process, `tests/pyhelper.py`, which stays up until the file's tests end. It calls `sensorium.cli.main(argv)`, the
entry point `uv run sensorium` ends in, and each script's `run(argv)`, and it ends when its input closes, so a test
run that crashes leaves nothing behind. A worker thread (`tests/pyclient.mjs`) holds the process, so the tests keep
calling `uv(...)` and getting the answer back at once. A failure reads as it did when each call was a process of its
own (`uv run <args> failed with status <n>: <stderr>`). Commands the helper does not take (`uv run python -c ...`, in
`drifting.test.mjs`, `noise.test.mjs` and `floattools.mjs`) are still a `uv run` each. The scripts that are not tests
(`make_strips.mjs`, `measure_tracers.mjs`) call the same `uv(...)`, so `make_strips.mjs` uses the helper too and it ends
with the script. `pyhelper.test.mjs` holds the helper to the command line: the
same bytes from both, the same answer to the same request twice, and no class left patched by a script. They make their test videos at test time too, by recording a small drawn canvas with the browser's
own recorder as WebM (`tests/videotools.mjs`): no `ffmpeg`, and no clip is committed. `save-video.test.mjs` is the one
file that runs `ffmpeg`, to decode a file the page saved (above, "Saving a video"). A video's frames come through
the browser's own colour handling, so they are compared with the page's own render of the same frame, read by a
second `<video>`, and not with the Python render. `phone.test.mjs` holds the layout, size and contrast checks,
and `video.test.mjs` the video ones. `draw-size.test.mjs` holds the cap on the drawn size, "Save picture" with no read-back and
the timing line; its 1920 by 1080 clip is made in the browser with WebCodecs at an exact rate (`tests/playtools.mjs`).
`measure_live_play.mjs` is not a test: it measures the frames drawn a second and their parts.

Tracers has four test files of its own, all against the Python render of the same frames
(`uv run sensorium render <folder of frames> --fps ...`): `tracers.test.mjs` (the disc, the inverted disc and a pan of
the scene through `tests/profiles/tracers.json` and `tests/profiles/ketamine.json`, every frame on its own, and still
pictures), `tracers-memory.test.mjs` (an effect that is off still sees the frames, redraws, time that does not rise, an
instance's own memory), `tracers-api.test.mjs` (`clip` and `observe`) and `tracers-video.test.mjs` (the page's video: trails,
redraws, and jumps). The clips are made at test time by `web/tests/clips.py` and `sensorium synth disc`. Tests that need
an effect the page has no module for make one up and serve it through `page.route` (`tests/extratools.mjs`).

The flash counter has three test files. `flash-counter.test.mjs` feeds the counter, one frame at a time, series of block luminance
made at test time by `web/tests/flash_series.py` (a flat field stepping 1, 2, 4 and 6 times a second, one block alone, slow
ramps, levels above 0.8, a fall to exactly 0.8 and to just under it, uneven times with gaps, what the effects add, a run that
starts again, and the windows of FL-05: one block, 8 and 9 blocks inside a window, 9 spread so that no window holds them, 9 that
only the bottom right window holds, and 8 with a slower 9th) and holds its swings to `sensorium.flash.swings`, with their direction, its
figures to `flash.count` of the frames so far, and each second's window count to every window's blocks sorted. `flash-blocks.test.mjs` holds the page's grids to `block_luminance` of the picture and of the bytes the
page returned (1e-4), and of the Python render (0.005), on six pictures. `flash-clip.test.mjs` runs the counter on frames
from `clip(profile, { blocks: true })`: a clip that flashes by itself adds nothing, a flat grey swung by a wave adds swings
that the Python's count of its own render agrees with, a time that goes back starts again, and a redraw is counted. These clips
flash by design. They are counted and never shown.

The test video has three test files. `test-clip.test.mjs` holds `photo.png` to `docs/images/source.png` resized as above (the
same pixels as `tests/photo_resize.py` writes now, no colour chunk, and the same bytes read by the page), nine frames of `testFrame` to `tests/testclip.py`'s to the byte, a frame
to the same bytes however it is reached, frames 0 to 48 through `tests/profiles/ketamine.json` at 0.5 and 1 and three frames
through `tests/profiles/waves.json` to the Python render, and the clip's own flashing (`tests/testclip_flash.py`) to the
page's counter. Through ketamine one allowance is made, for tracers' kept test on a near tie: where the two sides of the
test (the faded trail's squared distance from the ground, and the frame's) lie within 1e-5 of each other, the page's 32-bit
floats can decide the other way from the Python's 64-bit floats, and the pixel's trail then differs while it lasts.
`tests/tracer_ties.py` runs the real Python render and lists those pixels frame by frame. A pixel counts as a tie only
where the larger side is above 0, which the lane confirmed: where both sides are 0, the trail, the frame and the ground are
one colour, so keeping the trail or not gives the same picture (without this, 19,441 still pixels of the 48 decided frames
at 0.5 would count). A pixel over the bound passes only
where it was such a tie in that frame or the 33 before it, by at most 8 levels, at most 2 such pixels a frame in at most 4
frames, and every other pixel keeps the bound. At 0.5 one pixel each of frames 35 and 41 uses it (4 levels; `docs/reports/WB-15.md`). `test-clip-page.test.mjs` drives the button: the waves profile through the page's own sliders against the Python,
whole frames at rising seconds, redraws, trails, the loop, the guard, loading and the words. `test-clip-phone.test.mjs` holds
the layout at three phone sizes. The frames show only the photograph and the disc; the made-up flashing effect the guard's
test plays through it is only counted.

The sound has four test files (WB-28, AU-12; the last two are for the recorded voices, below). `sound.test.mjs` runs in node with no browser: the modules of `lib/sound/` against the
Python (`tests/sound_values.py`, on the test sounds of `sensorium/sound/synth.py`), the guard's caps and both of its steps, a
profile's `sound` list over three sounds at three intensities and under a rise, the voices with the Python's seed, the
voices the same for the same seed and other for another, a slider set by hand, the crossfade against the guard of the whole,
and the time for 60 seconds of stereo sound. `sound-page.test.mjs` plays a clip with stereo Opus sound
made in the test (`tests/soundtools.mjs`) through a profile with the `sound` list of the ketamine-7 draft: the track the page
made against the Python, the tick box and its line, the track in step with the video within 50 milliseconds after play, a
move and a change, the voices' track against the modules in node with the page's seed, what is left alone, the saved file's sound within the caps of the input (measured by the Python on the
sound the browser decodes, and by `uv run sensorium loudness` where `ffmpeg` is on PATH), the phone sizes, and the time
for a 60-second clip with and without the voices. It also plays the test video, whose quiet room is the room of
`lib/sound/room.js` and is changed by a profile in step with the clip across its loop, and moves the track to a second
`<video>` element (`soundFollow`). `sound.test.mjs` holds the room to -40 dB, its knocks, the same samples twice, and three
drafts' sound lists over it under its caps. `sound-recorded.test.mjs` (node) holds the recorded voices to the Python's
`render_sound` (the readings as the Python reads them), that every phrase is left out when there are none (never made in code in its place, the owner's word of 2026-12-04), that a profile naming `recorded` is refused (AU-18), the sliders, when
the readings are asked for, and `wholeSteps`. `sound-recorded-page.test.mjs` decodes the four readings in the test browser and
compares them to the Python's sample by sample, checks that the page asks for them once and only when a profile or a slider can
play a voice, holds its track to the sound code in node with the page's seed, and aborts the requests to see the words and
that no voice is then heard, and checks that a save reads the readings for itself (until 2026-12-04 a saved video was
given none, and its voices were made in code). `come-up.test.mjs` (WB-30) holds the list "Come up", the frames drawn with a come-up and a saved file's frames to the Python's render with a rise.

The flash guard has three test files, and the made-up effect and the clips they use flash by design: they are only counted, or
watched by the test through one pixel of the canvas, and never shown to a person. `guard.test.mjs` holds the guard's rules with no
graphics, on flat grids of luminance: the lane's model of the damper (acts at 0.5, 3.9 and 7.13 seconds for a source of 4 flashes a
second), the straight fall and climb, the calm that must hold a whole second, an act in the middle of a climb, the three acts in a
minute of the guard's own clock (which a jump does not move), the stay and the button, the step held to half a second and 0 after a
jump, a redraw that is counted and moves nothing, the input that flashes by itself, and the line of FL-05 (9 blocks inside one
window at 2 a second act; 8, 9 spread, one block at 5 a second and 9 at 1 a second do not; a video that flashes by itself at 2.5 a
second over a whole window, drawn a frame late, 3 blocks to the side or both, does not act, and the same video with the effect at 4
a second does; an effect at 2 a second over a still input acts). `guard-clip.test.mjs` runs the guard on
`clip(profile, { guard: true })` and counts the frames it drew with `sensorium.flash.count` (`web/tests/guardcount.py`): the made-up
source at 4 flashes a second is 4 without the guard and under 3 with it, at 2 a second the guard acts and the clip stays under 3, at
8 it is measured and not asserted; what is drawn is the formula of the blend to within a level; a profile that does not flash gives
the same bytes with the guard on and off; a video that flashes by itself is named and not acted on; a visitor who scrubs the position slider (the video moved every 6 drawn frames, forward and back, at 4 and 8 a second) cannot get round it; an effect that flashes in a fifth of the frame is softened; the blend is the formula on every byte of a moving gradient at four sizes, and fails with the input read upside down; the blend pass is counted (none while `d` is 1, one for each frame below it); and a time that is no time is refused before the guard's clock sees it. `guard-page.test.mjs` plays a
recorded video through the made-up effect in the page (`web/tests/guardtools.mjs`, with a record of each draw's `d`, middle pixel and
words): a single effect and a slider moved by hand are softened, it stays down and a jump back does not clear it, the button lets
`d` climb, loading each kind of thing starts it afresh, a paused video holds `d` through twenty redraws, the page's video comes back
to `d` 1 after a clip that flashes only in its first 2 seconds, and on a phone the words are in the screen with the picture. A
wait that times out prints the trace's last ten draws and each played video's `currentTime`, `paused` and `readyState` first.
