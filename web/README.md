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
| `favicon.svg` | The page's icon (WB-16): four plain circles drawn by hand in SVG, with no text in it and nothing copied. `index.html` links it by a relative address. |
| `effects.json` | Every effect's name, range and default, written by `uv run sensorium effects --json --output web/effects.json`. Nothing else writes it, and a test (`tests/test_web_manifest.py`) fails when it is out of date. The page defines none of these itself. |
| `effects/` | One module for each effect the page can draw, named as the effect is, and `index.js` that lists them. An effect in `effects.json` with no module is "not in the page yet". |
| `lib/` | `gpu.js` (programs, textures and passes), `render.js` (how a render is computed), `profile.js` (the loader's checks, including a wave's, and the values of a curve and its waves), `api.js` (`window.sensorium`), `image.js` (a picture's raw pixels), `video.js` (a chosen video, read a frame at a time), `test-clip.js` (the test video, made frame by frame in script from `photo.png`), `colour-glsl.js` (the Python colour conversions as shader source), `warp-glsl.js` (the mirrored read of a picture at shifted places), `hash-glsl.js` (the whole-number hash of `sensorium/lattice.py`, which visual noise and drifting both draw from), `lattice-glsl.js` (the lattice's height and slope, for drifting), `seed.js` (the seed the page makes when none is given), `words.js` (an effect's or a parameter's title, and text with `` `code` `` marks put into an element as text and `<code>` elements),  `blocks-glsl.js` (the block luminance of a frame, on the card), `flash.js` (the flash counter) and `guard.js` (the flash guard's state: the damper). |
| `profiles/` | The substance profiles. `index.json` lists their names, and the profile for a name is `profiles/<name>.json`. It holds `ketamine.json` and `index.json`. |
| `sample.png` | A synthetic picture, kept for the tests and as the picture the page falls back to if the photograph cannot be read. It is no longer what the page starts with (since WB-16 that is `photo.png`, below). Made by the project's own code, it shows no people and copies nothing. Make it again with `uv run sensorium synth scene web/sample.png`. |
| `photo.png` | The photograph the page opens on (below, "The first load") and the test video is made from ("The test video"): "Path through moss into Gullmarsskogen ravine", from <https://commons.wikimedia.org/wiki/File:Path_through_moss_into_Gullmarsskogen_ravine.jpg>, by W.carter ("Own work", as the Commons page gives it), under CC0 1.0 (<http://creativecommons.org/publicdomain/zero/1.0/>). It shows moss beside a path in a spruce wood and no people. It is `docs/images/source.png` (640 by 360; `docs/images/README.md` says how that was cut from the original) made smaller and written without its colour profile, so that a browser and Pillow read the same numbers and the file is under the repository's 400,000 bytes (`tests/test_file_sizes.py`): `Image.open("docs/images/source.png").convert("RGB").resize((512, 288), Image.LANCZOS).save("web/photo.png", optimize=True, icc_profile=None)`, which `tests/photo_resize.py` does (342,282 bytes). The test video is still 640 by 360: `frame_at` reads a picture of any size. The file has the pixels that call gives with the Pillow on record in `uv.lock`, and no `iCCP`, `gAMA`, `cHRM` or `sRGB` chunk (`tests/test-clip.test.mjs` holds both). |
| `tests/` | The browser tests, run by `npm test`. |

## How a render is computed

The picture's 8-bit pixels are uploaded as they are. Each effect of the profile that is not off reads the
texture before it and writes an `RGBA32F` texture of sRGB-encoded values, as the Python frame is (it was `RGBA16F`
until WB-22, whose test found two listed profiles outside the bound on the test video from that rounding). An effect
converts to linear light and back inside its own shaders where the Python effect does. The last step draws the
colour, clamped to 0 to 1 with alpha 1, into an `RGBA8` framebuffer that is not the visible canvas, and reads it
back. The visible canvas is drawn from the same texture. When every effect is off, the output is a copy of the
input's pixels made without the graphics card.

## The effects in the page

An effect in `effects.json` with a module in `effects/` (listed in `effects/index.js`) is in the page; one without is
not in the page yet. The page's list of effects shows which it has, and `tests/ui.test.mjs` holds that list. This
sentence names no effect and gives no number, so that it need not change when a module is added. A profile that names
an effect with no module is marked in the profile list as needing an effect the page does not have yet, and cannot be
chosen; every profile in `profiles/` can be drawn today, `ketamine.json` among them. Each module is held to the Python render of the same picture by the tests, to at most 2 levels in any
channel and under 0.5 on average.

| Effect | Module | What the shader does |
|---|---|---|
| `colour-enhancement` | `effects/colour-enhancement.js` | one pass, in linear light |
| `visual-acuity-suppression` | `effects/visual-acuity-suppression.js` | a to-linear pass, then the blur across and down |
| `colour-suppression` | `effects/colour-suppression.js` | one pass, in linear light |
| `visual-haze` | `effects/visual-haze.js` | one pass; the veil's grey is `lightness` read as sRGB, converted by the script |
| `dark-edge` | `effects/dark-edge.js` | one pass; a pixel with no weight keeps the input's own numbers |
| `brightness-alteration` | `effects/brightness-alteration.js` | one pass; the script works out the gain from the frame's seconds |
| `double-vision` | `effects/double-vision.js` | a to-linear pass, then two mirrored reads of it |
| `chromatic-aberration` | `effects/chromatic-aberration.js` | a to-linear pass, then mirrored reads of red and blue; green is the input's own |
| `visual-noise` | `effects/visual-noise.js` | one pass; the Python's whole-number hash on unsigned 32-bit numbers; since FL-03 each cell's grain is its draw less the mean of the 3 by 3 cells round it (nine draws a stream, one cell past the frame on every side), on a cell fitted to the frame's fitted height (`span` of `nystagmus.js`) |
| `tracers` | `effects/tracers.js` | keeps the ground and the trail in four `RGBA32F` textures between frames, and has `observe` (below); three passes a frame: the ground, the trail, and the picture drawn over the frame |
| `magnification` | `effects/magnification.js` | a to-linear pass, then one read of it at the point nearer the centre, by `1 + zoom * widen` across and `1 + zoom` up and down (both worked out in script and passed as one `vec2`); the result is held, per channel, between the lowest and highest of the four input pixels it was read from, in the input's own numbers |
| `drifting` | `effects/drifting.js` | the lattice flow in two sizes of eddy; a pass that finds the longest stroke in the frame, reduced on the card to one number that is read back; a to-linear pass; then the carry and the strokes |
| `stepped-copies` | `effects/stepped-copies.js` | a to-linear pass, then up to eight mirrored reads of it, each a step further back along the step's direction (the angle's, the same everywhere, at `rays` 0; at `rays` above 0 each pixel's own, between the angle's and the line out from the frame's centre, turned by the angle), summed with weights the script works out and passed as eight single numbers; the share of the copies at a pixel is `solidity` times the place weight, and a pixel with no share keeps the input's own texel; `solidity` 0 is a plain copy of the input |
| `nystagmus` | `effects/nystagmus.js` | a to-linear pass, then the mean of an odd number of mirrored reads of it, spread evenly along the blur; the script works out the beat, the picture's place, the blur's length and the number of reads once a frame (the beat's own speed from the lattice's hash in `lib/hash.js`, ported whole) and passes them as one `vec2` for the place, one for the blur and an `int` |
| `symmetrical-texture-repetition` | `effects/symmetrical-texture-repetition.js` | a to-linear pass; when `texture` is above 0 four passes into `RGBA32F` textures for the gate (the luminance's log boxed across and down, `abs(g - box)` boxed across and down, the last pass writing the gate); then one pass that finds the nearest of nine centres, takes the cell's weight, folds the pixel's angle round the centre, and reads the linear picture there with the mirrored edge; a pixel with no share keeps the input's own texel; `solidity` 0 is a plain copy of the input |
| `contrast` | `effects/contrast.js` | one pass on the sRGB-encoded values, with no conversion to linear light, as the Python does (the only module without `srgbToLinear`); the curve on each channel, with `k = 2 ** amount - 1` worked out in script; held to the Python render by `tests/contrast.test.mjs`, and its numbers in 32-bit floats to the Python's `curve` within 1e-6 (`docs/reports/WB-19.md`) |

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
as many times as it takes, read with `texelFetch`. Double vision, chromatic aberration, magnification, drifting, stepped copies, symmetrical texture repetition and nystagmus use it.

## Seeds and time

`window.sensorium.render(image, profile, intensity, overrides, options)` takes two more things in `options`,
beside `allowFlicker`:

- `seconds`: the time of this frame (default 0). `brightness-alteration`, `visual-noise`, `drifting`, `nystagmus` and `tracers` use it, as the Python
  does with `FrameInfo.seconds`; the Python gives frame n of a clip at n / fps seconds.
- `seeds`: a list with one whole number from 0 to 2**31 - 1, or nothing (`null`), for each effect in the profile.
  An effect's module gets its seed in `create(gpu, { width, height, seed })`. `visual-noise`, `drifting`, `symmetrical-texture-repetition` and `nystagmus` use it.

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

- **The values at a time.** `valuesOf(use, intensity, fixed, seconds)` and `profileValues(profile, intensity, overrides,
  seconds)` give what `EffectUse.values(intensity, seconds)` gives: the curve read at the intensity, plus for each wave its
  depth read at the intensity times `sin(2 * pi * (seconds / period + phase))`, the sum held to the parameter's range. The
  hold to the range is made only when the parameter has waves, so a parameter with none is its curve's value to the last
  bit. The page has no rise yet, so a steady parameter is read at the intensity, which is also where the Python reads it
  when there is no rise.
- **Overrides.** A parameter the visitor has set by hand ("fixed" on the page) is that value at every time: it replaces the
  curve and its waves.
- **The API.** `window.sensorium.values(profile, intensity, seconds)` (`seconds` is 0 if left out) is refused for a time
  that is not a finite number from 0 up, with the words `render` uses. `render` reads the values at its `seconds` option,
  and `clip` at each frame's `seconds`.
- **The page.** A still picture is at 0 seconds. Each frame of a video is drawn with the values at that frame's own time (the
  `seconds` the session is given, `clip.frameTime`), whether it is a new frame or a redraw of the one on show. **A slider and
  its number show the value the frame on show has**: for a parameter with a wave they move while the video plays, and a
  paused video shows the values of the frame it is paused on. A parameter that has been set by hand shows that value.
- **The flashing of a profile with waves is not counted by the page.** The shortest period (2 seconds) is the only guard, as
  in the Python (`docs/PROFILES.md`, "The shortest period and flashing").
- **A profile's `sound` list.** A profile may hold one more key, `sound`, a list of entries shaped like those of `effects`
  (order AU-02a). The page draws no sound: it accepts the key and ignores its entries, so a profile with a `sound` list
  loads and draws as the same profile without it. A `sound` that is not a list is refused with `sound must be a list`, and
  nothing else in it is checked.

## Counting flashes

The page can count, as it draws, the flashes the project counts in a finished render (`sensorium/flash.py`), so that a guard
can act on them. This is built as numbers only (WB-09): nothing drawn differs and nothing is shown to the visitor. The guard
that acts on the count (WB-10) is not built yet. The count is the Python's first try and has not been checked against an
established flash tester (`sensorium/flash.py` says how); it does not count saturated red.

**The blocks.** `lib/blocks-glsl.js` turns a picture into the grid of `block_luminance`: the relative luminance of each pixel
in linear light (the weights of `sensorium/colour.py`), then each block's value the mean of that over the block's area, on
18 rows by 32 columns. A block covers rows `r * h / 18` to `(r + 1) * h / 18` and columns `c * w / 32` to `(c + 1) * w / 32`
as real numbers, and a pixel partly inside counts by the part inside, worked out in whole numbers as the Python does. It is
two passes (a mean along each row of a block, then down) into small `RGBA32F` textures, read back as 576 floats, rows first,
the first row being the picture's top. `Session.frame(image, values, info, { blocks: true })` returns its result with
`blocks: { input, output }`: the input's grid is taken from the uploaded 8-bit picture and the output's from the 8-bit result
that is read back, which is what is shown. When every effect is off the output's grid is a copy of the input's. Without
`blocks` nothing is added, so the grids cost nothing. `window.sensorium.clip(profile, { blocks: true })` puts the same
`blocks` on each frame's `ImageData`.

**The counter.** `lib/flash.js` exports `FlashCounter`, with the constants `GRID`, `THRESHOLD`, `DARK`, `LIMIT` and `AREA`
(each copied once, with a comment naming the Python's). `counter.push({ input, output }, seconds)` takes one frame's two
grids and its own second and returns the figures for the window that ends at that frame:

- `swings`: what each block did at this frame, +1 for a rise completed, -1 for a fall, 0 for neither, for the `input`, the
  `output`, what was `added` (a swing of the output where the input made none in the same direction in that block at that
  frame) and the `whole` frame (the mean of the output's blocks as one series);
- `window.output`, `window.added` and `window.input` (WB-10: what the input itself does, so that the guard can tell a picture
  that flashes by itself): `flashes` (each block's swings in the window divided by 2), `worstBlock`, and `share` (the part of
  the blocks over `LIMIT`); `window.output` also has `wholeFrame`;
- `worst.output` and `worst.added`: the most of those since the counter started, with `over` (a block over `LIMIT`) and
  `overArea` (`AREA` of the blocks or more over it), in the words of `sensorium.flash.FlashCount`.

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
`Session.frame(..., { damp: d })`. The blended picture is what is read back, what the canvas shows and what the output's blocks
are taken from; the input's blocks are the frame's own. With `d` at 1 the pass is not run, so nothing drawn differs from a page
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

**When it acts.** On each new frame, from the counter's window figures for what the effects added:

- the line is met when any one block of what was added has made 2 or more flashes in the last second (`added.worstBlock >=
  2`): one below the 3 that the Python's `over` refuses a render for. That includes the area rule's own line (2 flashes in a
  quarter of the blocks), so an effect that flashes in a part of the frame, or in one block, is softened too (round 1 acted only
  on the area rule: 8 flashes a second over 24 percent of the blocks was never softened);
- an act is the change from being up (`d` is 1) or climbing to falling: the line met on a new frame while `d` is 1 or climbing.
  The line met while `d` is falling or at 0 is not an act;
- acting, `d` falls in a straight line to 0 over 0.1 seconds of frame time (3 frames at 30 a second; round 1 had 0.25 seconds,
  which did not hold sources of 10 flashes a second and over);
- it lets go when the worst block of what was added has made under 1 flash for 1 second of frame time; then `d` climbs in a
  straight line to 1 over 2 seconds of frame time. An act during the climb starts a fall from where `d` is;
- its own fall and climb are drawn frames like any other, and are counted.

**Three times in a minute.** The guard keeps a clock of drawn time, the sum of the steps of new frames, which a jump does not
move. Three acts within 60 seconds of that clock keep `d` at 0, and the page says so in words with the button "Try the effects
again" (`#guard-retry`). The button lets `d` climb from the next new frame and forgets the acts. It does not empty the counter's
window: pressed within a second of the last swing, the line is still met, and the first new frame acts again (the acts then
number 1). A new video, picture, profile or effect starts the guard afresh: `d` 1, no stay, no acts.

**The video's own flashing.** When the input itself reaches the line (2 flashes in a quarter of the blocks, in `window.input`),
the page shows `#video-flash-note` beside the picture: the video itself flashes, and it is drawn as it is. The guard still acts on
what is counted as added, since that count leans to too much (the section above: a flash made steeper or delayed a frame is
counted as added), and its words (`#guard-note`) say that the picture was flashing, never that the effects made it. A video that
flashes by itself with nothing acting is drawn unchanged and the guard stays at 1.

**Where the words are.** `#guard-note` (with the button) and `#video-flash-note` are in the picture's stage, under the canvas, the
transport and the intensity row, so that on a phone they are in the held top part with the picture. They show while `d` is below 1, and while the video itself
flashes. The tick box for effects marked `flicker` stays as it is, beside the guard.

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

**What it does not do.** It does not count saturated red. It does not count "Hold to see the original" (above): the original is the input, which is the guard's own lowest picture, and a visitor who presses and releases the button quickly swaps the two pictures at their own pace, which is the visitor's own act, as a slider moved by hand on a paused frame is (decided 2026-12-02). It does not act on a flash the effects make larger without changing
the frame at which the picture crosses the threshold. It does not look at a still picture (nothing has a time to flash in) and
it does not soften a paused frame or a slider moved by hand while nothing plays. It does not count what a screen shows, only the page's own pixels. Saving a video is not built
yet, and when it is, the file is counted whole before it is offered.

## The first load

A visitor who has done nothing sees something happen (WB-16). The page reads the first profile that `profiles/index.json` lists,
then the photograph (`photo.png`, through `readPhoto()` of `lib/test-clip.js`, which keeps it, so the test video does not read
it again), and draws once: the photograph, as a still picture, through that profile at intensity 0.5, in the page's own
pixels (the same as `window.sensorium.render` of the photograph through the profile at 0.5). Nothing of `sample.png` or an
empty picture is drawn first. While the photograph is on show as a still picture (not a picture or video of the visitor's, not
the test video), `#photo-credit` says what it is: its title, its author, CC0 1.0 and its address on Wikimedia Commons, written as
text without its scheme.

If the list cannot be read, is empty, or its first profile is refused, needs an effect the page lacks or needs the flash tick
box, the page opens with no profile instead, on the first effect of the list that is not marked `flicker`, with each of its
strengths at the middle of its range (below), and says nothing more. If the photograph cannot be read the page says so and
shows `sample.png`, with no credit.

An effect chosen alone from the list (no profile) has each of its `strength` parameters set, as a value held by hand, to
`(low + high) / 2` (brightness alteration's `stops`, from -3 to 2, to -0.5), so that something happens at once; its other
parameters keep their defaults. An effect marked `flicker` keeps its strength at the default until its tick box is ticked, then
goes to the middle (a value the visitor had set is kept). With no profile the mark "(held)" is not shown on those rows: the
`fixed` class stays and `style.css` shows the mark only beside a profile, where a held slider replaces the profile's curve.

Every effect and parameter is shown by its title: `title` from `effects.json` where given, otherwise its name with its hyphens as
spaces and a capital first letter (`lib/words.js`, `title()`). The names stay the values and ids, so profiles, selectors and
`window.sensorium` are unchanged. Descriptions and a profile's `about` and `source` are put in with `putText()`, which turns
`` `word` `` into a `<code>` element and builds only text nodes and elements, never `innerHTML`, so that markup in a profile
file stays text. A profile's effects are folded (`<details>`, closed, the effect's title as the summary); an effect chosen alone
shows its sliders. "Standing of these figures ... Source ..." is inside a closed `<details>` with the summary "About these
figures". Every `<summary>` is at least 40 pixels high.

## Hold to see the original

`#original` ("Hold to see the original", in the intensity row) shows the picture as it was. While it is held a 2D canvas,
`#original-view`, laid exactly over `#picture`, holds the source `ImageData` that `draw()` last drew from (the picture, or the
video frame on show); on release it is hidden. Nothing else changes: frames keep being rendered, counted and guarded, the
WebGL canvas is drawn as before, and a press or a release asks for no draw. A frame of a playing video drawn during the hold also
puts its source into the view. It is held by a pointer (`pointerdown` to `pointerup` or `pointercancel`) or by Space or Enter
(key down to key up, ignoring a repeat), and ends on the window's `blur`, on `visibilitychange` and when the button loses focus, so
that a lost key-up cannot leave it on. The button has `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`
and prevents `contextmenu`, so that a long press on a phone holds and does not open a menu.

The original is the input, which is the guard's own lowest picture, so showing it is never more flashing than the guard allows.
A visitor who presses and releases quickly swaps the two pictures at their own pace, and nothing counts that. That is the
visitor's own act, as a slider moved by hand on a paused frame is (decided 2026-12-02).

## Motion on a still picture

On a still picture, `#motion-note` (in the row under the held part) says that something shows only in a moving picture, with a
button, `#motion-try`, "Try the test video", that does what the other button of that name does (it loads the clip paused). It is on when any of these holds, and
it goes with a video or the test video:

- an effect whose module has `motion: true` is on at the intensity (`isOff` of `lib/profile.js`): `tracers` draws nothing on a
  still, and `nystagmus` only blurs it, since its slide needs time;
- a parameter named in its module's `motionParams` is not at its default while the effect is on (`swell` of brightness
  alteration; with `stops` at its default the effect draws nothing, so nothing comes and goes and there is no notice);
- a profile gives a wave to a `strength` parameter of an effect that is not off, or whose depth at the intensity is above 0
  (a slider moved by hand on that parameter holds it, so no wave is left to show).

## The layout

At 52rem wide or more there are two columns: the controls on the left and the picture on the right. In the picture's column,
under the picture and its transport, is the intensity row (the slider and its number, and "Hold to see the original"), then the
notes (the photograph's credit, the test video's words, the motion notice) and the profile's words.

Under that width there is one column, with the held part at the top of the screen while the rest scrolls under it. The held part
is the picture, the transport, the intensity row, `#guard-note` and `#video-flash-note` and nothing else (`#stage`), so that the
intensity is in the first screen and the picture can be watched while it moves. The picture there takes at most 32 percent of the
screen's height. Right under the held part is a row of notes (`#photo-credit`, `#test-video-note`, `#motion-note`). Below
them come the controls (the picture and test video buttons, the profile and effect lists, the effects' controls), and the
profile's `about` last. At 320 by 568 in DejaVu Sans (CI's font), with the guard's words showing, the held part leaves at least
120 pixels of the screen (`tests/test-clip-phone.test.mjs`). With no profile 163 were measured (the intensity row holds only the
button, 40 pixels, as there is no intensity to set); with a profile chosen, as after the first load, the slider and
the button "Hold to see the original" wrap to two lines (80 pixels) and 123 were measured, which is 3 over the line. The notes row
starts 4 pixels under the held part (`#notes` has a margin of -12 pixels against the column's gap of 16), and under the intensity
row at 52rem wide or more. Every button, slider, list, tick box and summary is at least 40
pixels high (`--hit` in `style.css`). The colours follow the device's light or dark setting. The page uses the system's font and
loads no picture or font of its own, apart from the icon.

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
    Tracers is the effect that holds memory and uses `info`: the others ignore it, apart from the time that
    brightness alteration and visual noise read.
  - In a browser without `requestVideoFrameCallback` the time is `currentTime`, read when the animation frame
    notices that it has moved.
- A video whose size changes while it plays is not handled: the page reads the size when the file is opened.
- If drawing takes longer than a frame, the frames that were presented meanwhile are not drawn: the next draw is
  of the newest. Nothing queues.
- The video's sound plays as it is. Changing sound is not built yet.
- "Save picture" saves the frame on show. Saving a video is not built yet, and the page says so beside the button.
- A file the browser cannot play is refused with a message that names MP4 with H.264 and WebM. The object address
  of a file is released when another file replaces it, and at once for a file that could not be played.
- `window.sensorium.lastRender()` is the last picture drawn through the API, not a video's frame. A test reads a
  video's frame from the visible canvas.
- The page listens for `play`, `pause`, `seeked` and `ended` on the clip's `events`: for a chosen video that is the
  `<video>` element itself, and for the test video an object of its own (below), so that nothing that is not a video is
  called one.

## The test video

"Try the test video" (`#test-video`, beside "Choose a picture or a video") plays a clip that the page makes itself, so that
a visitor can try the effects on something that moves without bringing a file. No video file exists: no video or sound
file is committed (`tests/test_rules.py` fails if one is). `lib/test-clip.js` makes each frame in script from `photo.png`
(above, "Files"), by plain arithmetic on its bytes, with no use of the graphics card, and `tests/testclip.py` makes the same
frames in the Python. The tests hold the two to the same bytes.

- **The clip.** 640 by 360, 24 frames a second, 240 frames, 10 seconds, looping, no sound. Frame `i` is at `i / 24` seconds,
  which is the `seconds` the effects are given, as `sensorium render FOLDER --fps 24` gives frame `i`. The photograph is slid
  by 0.1 of the view's height and enlarged by 5 percent, there and back (`frame_at` of `tools/make_test_clip.py` at `u = t /
  5` up to 5 seconds and `(10 - t) / 5` after, in 64-bit floats, rounded half to even). A yellow disc of soft edge (the
  colour of `sensorium.synth.disc`'s) goes round over it once every 5 seconds, so that tracers has something to follow. The
  work order WB-15, "The clip", has every number.
- **How it is loaded.** As a chosen video is: the newest choice wins (a second press, or a file chosen while the photograph
  is read, leaves one clip), what was on show before is let go of, the guard and the counts start afresh, the transport and
  the note about saving a video show, and the clip starts paused at frame 0. Choosing a file afterwards lets it go. The
  photograph is read once, by the page's first load (above), and a press does not read it again.
- **The words.** While it is loaded, and only then (not beside a visitor's video), `#test-video-note`, in the row under the
  held part, says that it is a test video made in the page from the photograph, with the photograph's title, its author, CC0 1.0 and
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
  frame 0, as after a chosen video plays on from its end.
- **Flashing.** The clip's own flashing, counted by `sensorium flash` over its 240 frames at 24 a second, is 1.5 flashes of
  the worst block in a second (in the second from 0.62 seconds), with no block over the limit and the same over two loops
  back to back. The effects' frames are counted by the guard as a video's are.
- **For tests.** `window.sensorium.testFrame(i)` is a promise of frame `i` as an ImageData, made by the code the test video
  plays with, so that a test can feed `clip(...)` the frames the page plays.

## Adding an effect

1. Add it to the Python code first (`docs/EFFECTS.md`, "How to add an effect") and write `web/effects.json` again.
2. Add `web/effects/<name>.js` that exports `{ name, create(gpu) }` and list it in `web/effects/index.js`.
   `create` returns `{ apply({ input, output, values, info, width, height }), dispose() }`, and may add
   `observe({ input, values, info, width, height })` (below). `gpu.program(key,
   fragmentBody)` makes a cached program, `gpu.pass({ program, inputs, uniforms, target })` draws once,
   `gpu.acquire(width, height, format)` and `gpu.release(texture)` lend textures of `rgba8`, `rgba16f` or
   `rgba32f`. The effect reads with `texelFetch` and writes sRGB-encoded colour to `output`.
3. Add a comparison with the Python render to `web/tests/` that holds it to the same bound as the others.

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
  input. An instance without it is skipped while off. Only tracers has one: the Python gives an effect every frame,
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
- **Where it sits in the profile matters.** The page matches the Python within 2 levels while tracers reads the 8-bit
  picture, that is, while it comes first, as it does in `profiles/ketamine.json`. After another effect it reads what that
  effect wrote, in 32-bit floats where the Python has 64-bit numbers, and tracers' kept test (is the faded trail further
  from the ground than the frame?) can flip a pixel on that small difference, and a flipped pixel is a visible
  difference. Until WB-22 the textures between effects were 16-bit floats, and visual haze then tracers on the pan of
  the scene at intensity 1 differed from the Python by up to 29 levels (the reviewer measured 21 and 8 for other effects
  first; the Python itself moves by up to 37 levels when its own input is rounded to 16-bit floats). With 32-bit
  textures between effects (WB-22) the same case differs by 1 level, measured on the shared machine on 2026-12-02. The
  tests hold tracers-first to the bound and only record the other (`tracers.test.mjs`), so nothing holds the 1 level.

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
own recorder as WebM (`tests/videotools.mjs`): no `ffmpeg`, and no clip is committed. A video's frames come through
the browser's own colour handling, so they are compared with the page's own render of the same frame, read by a
second `<video>`, and not with the Python render. `phone.test.mjs` holds the layout, size and contrast checks,
and `video.test.mjs` the video ones.

Tracers has four test files of its own, all against the Python render of the same frames
(`uv run sensorium render <folder of frames> --fps ...`): `tracers.test.mjs` (the disc, the inverted disc and a pan of
the scene through `tests/profiles/tracers.json` and `profiles/ketamine.json`, every frame on its own, and still
pictures), `tracers-memory.test.mjs` (an effect that is off still sees the frames, redraws, time that does not rise, an
instance's own memory), `tracers-api.test.mjs` (`clip` and `observe`) and `tracers-video.test.mjs` (the page's video: trails,
redraws, and jumps). The clips are made at test time by `web/tests/clips.py` and `sensorium synth disc`. Tests that need
an effect the page has no module for make one up and serve it through `page.route` (`tests/extratools.mjs`).

The flash counter has three test files. `flash-counter.test.mjs` feeds the counter, one frame at a time, series of block luminance
made at test time by `web/tests/flash_series.py` (a flat field stepping 1, 2, 4 and 6 times a second, one block alone, slow
ramps, levels above 0.8, a fall to exactly 0.8 and to just under it, uneven times with gaps, what the effects add, a run that
starts again) and holds its swings to `sensorium.flash.swings`, with their direction, and its figures to `flash.count` of
the frames so far. `flash-blocks.test.mjs` holds the page's grids to `block_luminance` of the picture and of the bytes the
page returned (1e-4), and of the Python render (0.005), on six pictures. `flash-clip.test.mjs` runs the counter on frames
from `clip(profile, { blocks: true })`: a clip that flashes by itself adds nothing, a flat grey swung by a wave adds swings
that the Python's count of its own render agrees with, a time that goes back starts again, and a redraw is counted. These clips
flash by design. They are counted and never shown.

The test video has three test files. `test-clip.test.mjs` holds `photo.png` to `docs/images/source.png` resized as above (the
same pixels as `tests/photo_resize.py` writes now, no colour chunk, and the same bytes read by the page), nine frames of `testFrame` to `tests/testclip.py`'s to the byte, a frame
to the same bytes however it is reached, frames 0 to 48 through `profiles/ketamine.json` at 0.5 and 1 and three frames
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

The page for first-time visitors (WB-16) has five test files. `first-load.test.mjs`: with no action the page draws once, the
canvas holds `window.sensorium.render` of the photograph through the first listed profile at 0.5 exactly, its mean difference from
the photograph is at least 2.5 levels (13.2 through `psilocybin-draft`), the profile is read before the photograph, the photograph
once and `sample.png` not at all; the credit's words, its going after a picture of the visitor's own, a recorded video and the
test video, and its return only with a new load; the fallback (a list with only a profile that needs an effect the page lacks, an
empty list, a list that cannot be read, a refused first profile, one that needs the flash box) opening on the first effect that
cannot flash at the middle of its strength; and the favicon. `words.test.mjs`: `title()` on its own, `putText()` (a closed pair, an
unclosed backtick, an empty pair and markup), titles through a rewritten `effects.json`, and no backtick on the page for each
effect in turn. `first-layout.test.mjs`: at 390 by 844, 360 by 640 and 320 by 568 the intensity is in the first screen and above the
controls, the profile's words and the buttons, and the test video button is a scroll of at most 300 pixels away and below the held
part; at 1280 by 800 it is under the picture; the folds; the mark "(held)"; an effect chosen alone at the middle (and the one that
can flash, at its default until ticked). `original.test.mjs`: held by a mouse, by touch (Chromium's `Input.dispatchTouchEvent`,
since Playwright's touchscreen can only tap), by Space and by Enter, `#original-view` holds the source's bytes exactly, no draw
is asked for, a repeated key down neither ends nor restarts it, a blur ends it, and on the test video through the guard's made-up
effect the draws go on and the guard's words come. `motion-note.test.mjs`: the notice for tracers, nystagmus, a moved swell and
waves, and not for the rest. The tests written for the page's start before WB-16 keep it through `openAndWait` in
`tests/uitools.mjs`: after the first load it chooses "No profile", puts the strengths of the effect that shows back to their
defaults and chooses `sample.png`. `openFirstLoad` is the page as it opens.

The flash guard has three test files, and the made-up effect and the clips they use flash by design: they are only counted, or
watched by the test through one pixel of the canvas, and never shown to a person. `guard.test.mjs` holds the guard's rules with no
graphics, on flat grids of luminance: the lane's model of the damper (acts at 0.5, 3.9 and 7.13 seconds for a source of 4 flashes a
second), the straight fall and climb, the calm that must hold a whole second, an act in the middle of a climb, the three acts in a
minute of the guard's own clock (which a jump does not move), the stay and the button, the step held to half a second and 0 after a
jump, a redraw that is counted and moves nothing, and the input that flashes by itself. `guard-clip.test.mjs` runs the guard on
`clip(profile, { guard: true })` and counts the frames it drew with `sensorium.flash.count` (`web/tests/guardcount.py`): the made-up
source at 4 flashes a second is 4 without the guard and under 3 with it, at 2 a second the guard acts and the clip stays under 3, at
8 it is measured and not asserted; what is drawn is the formula of the blend to within a level; a profile that does not flash gives
the same bytes with the guard on and off; a video that flashes by itself is named and not acted on; a visitor who scrubs the position slider (the video moved every 6 drawn frames, forward and back, at 4 and 8 a second) cannot get round it; an effect that flashes in a fifth of the frame is softened; the blend is the formula on every byte of a moving gradient at four sizes, and fails with the input read upside down; the blend pass is counted (none while `d` is 1, one for each frame below it); and a time that is no time is refused before the guard's clock sees it. `guard-page.test.mjs` plays a
recorded video through the made-up effect in the page (`web/tests/guardtools.mjs`, with a record of each draw's `d`, middle pixel and
words): a single effect and a slider moved by hand are softened, it stays down and a jump back does not clear it, the button lets
`d` climb, loading each kind of thing starts it afresh, a paused video holds `d` through twenty redraws, the page's video comes back
to `d` 1 after a clip that flashes only in its first 2 seconds, and on a phone the words are in the screen with the picture.
