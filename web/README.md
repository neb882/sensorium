# The page

`index.html` is a page that draws a picture through a profile in the visitor's browser, with WebGL 2. Nothing
is uploaded. It is plain files: no build step, no framework and no package loaded by the page. Every URL in it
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
| `lib/` | `gpu.js` (programs, textures and passes), `render.js` (how a render is computed), `profile.js` (the loader's checks and the values of a curve), `api.js` (`window.sensorium`), `image.js` (a picture's raw pixels), `colour-glsl.js` (the Python colour conversions as shader source). |
| `profiles/` | The substance profiles. `index.json` lists their names, and the profile for a name is `profiles/<name>.json`. Empty today. |
| `sample.png` | The picture the page starts with. It is synthetic: made by the project's own code, it shows no people and copies nothing. Make it again with `uv run sensorium synth scene web/sample.png`. |
| `tests/` | The browser tests, run by `npm test`. |

## How a render is computed

The picture's 8-bit pixels are uploaded as they are. Each effect of the profile that is not off reads the
texture before it and writes an `RGBA16F` texture of sRGB-encoded values, as the Python frame is. An effect
converts to linear light and back inside its own shaders where the Python effect does. The last step draws the
colour, clamped to 0 to 1 with alpha 1, into an `RGBA8` framebuffer that is not the visible canvas, and reads it
back. The visible canvas is drawn from the same texture. When every effect is off, the output is a copy of the
input's pixels made without the graphics card.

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
npm test          # about 20 seconds; needs `uv` on PATH and the project's Python set up (`uv sync --locked`)
```

The tests serve this folder on a free port and open it in Chromium with software WebGL 2. They make their
reference pictures at test time by running the Python code (`uv run sensorium synth` and `render`), and commit
none of them.
