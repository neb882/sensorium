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
| `effects.json` | Every effect's name, range and default, written by `uv run sensorium effects --json > web/effects.json`. Nothing else writes it, and a test (`tests/test_web_manifest.py`) fails when it is out of date. The page defines none of these itself. |
| `effects/` | One module for each effect the page can draw, named as the effect is, and `index.js` that lists them. An effect in `effects.json` with no module is "not in the page yet". |
| `lib/` | `gpu.js` (programs, textures and passes), `render.js` (how a render is computed), `profile.js` (the loader's checks and the values of a curve), `api.js` (`window.sensorium`), `image.js` (a picture's raw pixels), `video.js` (a chosen video, read a frame at a time), `colour-glsl.js` (the Python colour conversions as shader source), `warp-glsl.js` (the mirrored read of a picture at shifted places), `hash-glsl.js` (the whole-number hash of `sensorium/lattice.py`, which visual noise and drifting both draw from), `lattice-glsl.js` (the lattice's height and slope, for drifting), `seed.js` (the seed the page makes when none is given). |
| `profiles/` | The substance profiles. `index.json` lists their names, and the profile for a name is `profiles/<name>.json`. It holds `ketamine.json` and `index.json`. |
| `sample.png` | The picture the page starts with. It is synthetic: made by the project's own code, it shows no people and copies nothing. Make it again with `uv run sensorium synth scene web/sample.png`. |
| `tests/` | The browser tests, run by `npm test`. |

## How a render is computed

The picture's 8-bit pixels are uploaded as they are. Each effect of the profile that is not off reads the
texture before it and writes an `RGBA16F` texture of sRGB-encoded values, as the Python frame is. An effect
converts to linear light and back inside its own shaders where the Python effect does. The last step draws the
colour, clamped to 0 to 1 with alpha 1, into an `RGBA8` framebuffer that is not the visible canvas, and reads it
back. The visible canvas is drawn from the same texture. When every effect is off, the output is a copy of the
input's pixels made without the graphics card.

## The effects in the page

Eleven of the twelve effects in `effects.json` have a module in `effects/`. The one without is `tracers`, which needs
earlier frames (below), so a profile that names it, such as `profiles/ketamine.json`, is marked in the profile
list as needing an effect the page does not have yet. Each module is held to the Python render of the same
picture by the tests, to at most 2 levels in any channel and under 0.5 on average.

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
| `visual-noise` | `effects/visual-noise.js` | one pass; the Python's whole-number hash on unsigned 32-bit numbers |
| `magnification` | `effects/magnification.js` | a to-linear pass, then one read of it at the point nearer the centre; the result is held, per channel, between the lowest and highest of the four input pixels it was read from, in the input's own numbers |
| `drifting` | `effects/drifting.js` | the lattice flow in two sizes of eddy; a pass that finds the longest stroke in the frame, reduced on the card to one number that is read back; a to-linear pass; then the carry and the strokes |

### Magnification and drifting

Both are held to the Python render by `tests/magnification.test.mjs` and `tests/drifting.test.mjs`, at most 2 levels
in any channel and under 0.5 on average (in the tests' runs the largest difference was 1 level, and the mean under
0.05; `docs/reports/WB-05.md` has the table).

- **Magnification's hold.** Changing to linear light and back, and mixing, are each off by a rounding, so the result
  is held between the lowest and highest of the four input pixels, as the Python does. In an 8-bit picture the final
  rounding hides this step, so `tests/floattools.mjs` runs the effect on 32-bit floats and reads its output as floats:
  a flat frame is the same numbers, bit for bit, and a read that lands on a pixel gives that pixel back.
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

`lib/warp-glsl.js` is the read of a picture at shifted places, as `sensorium.warp.sample` does it with
`edge="mirror"`: the mix of the four pixels around the point by closeness, the coordinate folded back at each edge
as many times as it takes, read with `texelFetch`. Double vision, chromatic aberration, magnification and drifting use it.

## Seeds and time

`window.sensorium.render(image, profile, intensity, overrides, options)` takes two more things in `options`,
beside `allowFlicker`:

- `seconds`: the time of this frame (default 0). `brightness-alteration`, `visual-noise` and `drifting` use it, as the Python
  does with `FrameInfo.seconds`; the Python gives frame n of a clip at n / fps seconds.
- `seeds`: a list with one whole number from 0 to 2**31 - 1, or nothing (`null`), for each effect in the profile.
  An effect's module gets its seed in `create(gpu, { width, height, seed })`. `visual-noise` and `drifting` use it.

With no seed for an effect, the page makes one of its own: a whole number below 2**31 worked out from the effect's
place in the profile and its name (`lib/seed.js`), the same on every run. **The Python draws its seed from a
generator the page does not have** (`SeedSequence([seed, place, crc32(name)])` in `sensorium/render.py`), so the
page's grain and the Python's grain are different grains unless the seed the Python drew is given. The tests give
it (`web/tests/noise_seed.py` prints it, by place in the profile). Grain that has to match a Python render is made by giving that seed.

## The layout

At 52rem wide or more there are two columns: the controls on the left and the picture on the right, held at the
top of the screen while the controls scroll. Under that width there is one column, with the picture first. It
is held at the top of the screen while the controls scroll under it, and it takes at most 45 percent of the
screen's height, so that a slider can be moved and the picture watched at once. Every button, slider, list and
tick box is at least 40 pixels high (`--hit` in `style.css`). The colours follow the device's light or dark
setting. The page uses the system's font and loads no picture or font of its own.

## Video

"Choose a picture or a video" takes either, and so does a file dropped anywhere on the page. A video is played
by one `<video>` element on an object address made for the file (the Content-Security-Policy allows `blob:` for
media and no other source). While it plays, each frame the browser presents is read through a 2D canvas, so the
browser's own decoding and colour handling apply, and is drawn through the profile or the chosen effect at the
settings of that moment. A slider moved while it plays changes the next frame drawn.

- One `Session` (`lib/render.js`) serves a video for as long as the video, its size and the profile stay the same.
  A new profile, an effect picked from the list or a clip of another size makes a new session, and the numbering
  starts again at 0. Moving a slider, the intensity or the position does not make one. An effect that keeps pictures
  from frame to frame will therefore carry them across a jump of the position slider: not handled yet.
- What an effect is handed for a frame, `info = { index, seconds, repeat }`:
  - A new frame is one the browser has presented that is not the frame drawn last. Its `seconds` is that frame's own
    presented time (`mediaTime`, from `requestVideoFrameCallback`), never the video element's `currentTime`, which
    can lie behind or ahead of the frame on show. Its `index` is 0 for the first frame of a session and one more than
    the last new frame after that. `repeat` is `false`. The times of new frames only rise while the video plays
    forward or is moved forward. A jump back with the position slider is the one way a time goes back.
  - A redraw of the frame already on show (a slider or the flash box moved while paused, or the pause itself) is
    handed the same `index` and `seconds` as before and `repeat: true`. An effect with memory takes a frame in
    when `repeat` is `false` and, when it is `true`, draws from what it remembers without taking the frame in again.
    The effects built so far hold no memory and ignore `info`.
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

## Adding an effect

1. Add it to the Python code first (`docs/EFFECTS.md`, "How to add an effect") and write `web/effects.json` again.
2. Add `web/effects/<name>.js` that exports `{ name, create(gpu) }` and list it in `web/effects/index.js`.
   `create` returns `{ apply({ input, output, values, info, width, height }), dispose() }`. `gpu.program(key,
   fragmentBody)` makes a cached program, `gpu.pass({ program, inputs, uniforms, target })` draws once,
   `gpu.acquire(width, height, format)` and `gpu.release(texture)` lend textures of `rgba8`, `rgba16f` or
   `rgba32f`. The effect reads with `texelFetch` and writes sRGB-encoded colour to `output`.
3. Add a comparison with the Python render to `web/tests/` that holds it to the same bound as the others.

## Keeping pictures from one frame to the next

Not built yet. The shape is in place: `Session` in `lib/render.js` makes each effect's instance once for a clip
and calls `apply` on it for every frame, so an instance can hold textures between frames. A tracing effect
would acquire two textures with `gpu.acquire` in `create`, keep them on the instance, swap them each frame and
give them up in `dispose`. A still picture makes a session and uses it once. One thing is missing: an effect
that is off is skipped, as in Python's `Effect.off`, so an effect that must see every frame would also need a
hook that the session calls on it while it is off.

## Tests

```sh
npm ci            # once: installs the browser test tool (Playwright) at the version on record
npx playwright install chromium   # once: the browser it drives
npm test          # about 1 minute; needs `uv` on PATH and the project's Python set up (`uv sync --locked`)
```

The tests serve this folder on a free port and open it in Chromium with software WebGL 2. They make their
reference pictures at test time by running the Python code (`uv run sensorium synth` and `render`), and commit
none of them. They make their test videos at test time too, by recording a small drawn canvas with the browser's
own recorder as WebM (`tests/videotools.mjs`): no `ffmpeg`, and no clip is committed. A video's frames come through
the browser's own colour handling, so they are compared with the page's own render of the same frame, read by a
second `<video>`, and not with the Python render. `phone.test.mjs` holds the layout, size and contrast checks,
and `video.test.mjs` the video ones.
