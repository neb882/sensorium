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
| `first.js`, `first.jpg`, `no-modules.js` | What a visitor meets before the modules are there (PF-05): `first.js` shows the flash notice, keeps an answer given early, asks for the lists, the drafts and every module at once, and says so where a part of the page does not come. `no-modules.js` says so in a browser that knows no modules. The modules are asked for by a list that `node tools/first_visit.mjs --modules` writes. `first.jpg` is the opening video's first frame, 640 by 360, on show until the page's own is drawn: from `scenes/hillside.jpg`, a frame of a drone flight over a burnt hillside, <https://archive.org/details/postfire15years>, CC0 1.0. `node tools/page_previews.mjs first` draws it. |
| `effects.json` | Every effect's name, range and default, written by `uv run sensorium effects --json --output web/effects.json`. Nothing else writes it, and a test (`tests/test_web_manifest.py`) fails when it is out of date. The page defines none of these itself. |
| `sound-effects.json` | Every sound effect's name, range and default, written by `uv run sensorium effects --sound --json --output web/sound-effects.json` and by nothing else. A test (`tests/sound.test.mjs`) fails when it is not what the command prints now. |
| `lib/sound/` | The page's sound (WB-28, [docs/page/sound.md](../docs/page/sound.md), "Sound"): `guard.js` (the loudness guard), `auditory-suppression.js`, `auditory-distortion.js`, `auditory-hallucination.js`, `tinnitus.js`, `knocks.js`, `heartbeat.js`, `auditory-misinterpretation.js`, `auditory-enhancement.js`, `orbit.js`, `pulse.js` and `static.js` (the eleven sound effects, `knocks.js` and `heartbeat.js` with `modal.js`, their resonators), `render.js` (a profile's `sound` list over a clip's samples), `compose.js` (the crossfade from one track to the next, under the guard), `room.js` (soft noise with knocks, which the test video played until AU-25 and tests use as their input), `scenes.js` (the sound of each of the page's own scenes, AU-25), `features.js` (the features of the sound a picture parameter hears, FX-35), `live.js` (the same features of the microphone's sound, worked out live from the past only, AU-20, [docs/page/camera.md](../docs/page/camera.md), "The camera", and the room's block measures for the page's sounds in headphones, AU-21), `stream.js` (the page's own sounds for the room, made live with a guard of their own, AU-21, [docs/page/camera.md](../docs/page/camera.md), "The camera"), `worker.js` (the worker that makes the tracks and works out the features), `stream-worker.js` (the worker that makes the page's sounds for the room), `save-sound.js` (the sound of a saved video before its encoder, WB-73, [docs/page/saving.md](../docs/page/saving.md), "Saving a video"), `save-worker.js` (the save's own worker, which makes it), `listen-worklet.js` (the module that runs in an AudioWorklet, takes the microphone's sound and posts each block's energies, and the room's measures to `stream-worker.js` while the page's sounds play), `play-worklet.js` (the module, in an AudioWorklet with no input, that plays what `stream-worker.js` made), `audio-session.js` (what an iPhone is told the page's sound is for, AU-24) and `player.js` (the track played in step with the video). The first twenty use no Web Audio node, so that the tests run them in node. |
| `effects/` | One module for each effect the page can draw, named as the effect is, and `index.js` that lists them. An effect in `effects.json` with no module is "not in the page yet". |
| `prototypes.json` | The names of the page's prototypes, effects the page draws that have no Python effect yet ([docs/page/prototypes.md](../docs/page/prototypes.md), "Prototypes"). A test (`tests/test_prototypes.py`) holds it equal to the modules in `effects/` that export `prototype = true`. |
| `lib/` | `gpu.js` (programs, textures and passes), `render.js` (how a render is computed), `prepare.js` (effects made ready before they are drawn, WB-61), `profile.js` (the loader's checks, including a wave's, and the values of a curve and its waves), `settings.js` (a profile with the moved sliders written in, and the link's state after `#`, [docs/page/settings.md](../docs/page/settings.md), "Keeping your settings"), `api.js` (`window.sensorium`), `prototypes.js` (the catalogue entries of the modules that are prototypes), `image.js` (a picture's raw pixels), `video.js` (a chosen video, read a frame at a time), `still-clip.js` (a chosen picture as a clip of that one picture, WB-66, [docs/page/video.md](../docs/page/video.md), "Video"), `camera.js` (the camera, read a frame at a time as a video is, [docs/page/camera.md](../docs/page/camera.md), "The camera"), `test-clip.js` (the test video, made frame by frame in script from `photo.png`, and `frameAt`, the pans of the rating page), `sitting.js` (the rating page's set and its count), `colour-glsl.js` (the Python colour conversions as shader source), `follow.js` (how far the scene has moved on the screen, summed over a clip: one shift of the whole picture a frame, for the things apparitions and projections put on a wall, FX-45), `warp-glsl.js` (the mirrored read of a picture at shifted places), `paper-glsl.js` (a sheet of paper on a wall, for the dream's page and those of projections, FX-109), `hash-glsl.js` (the whole-number hash of `sensorium/lattice.py`, which visual noise and drifting both draw from), `lattice-glsl.js` (the lattice's height and slope, for drifting), `cloud-glsl.js` (the smooth cloud of `visual_haze.py` for mist that moves and static in patches), `seed.js` (the seed the page makes when none is given), `blocks-glsl.js` (the block luminance of a frame, on the card), `flash.js` (the flash counter), `guard.js` (the flash guard's state: the damper), `save-video.js` (saving a video: every frame drawn, counted and encoded), `demux.js` (the reader of a video file's container: the compressed frames of its first video track, for a save that decodes them, WB-55) and `webm.js` and `mp4.js` (the page's own writers of WebM and MP4 files). |
| `rate.html`, `rate.css`, `rate.js`, `lib/sitting.js`, `rate/` | The rating page, its count of every clip before one is shown, and its set and parity frame ([docs/page/rating.md](../docs/page/rating.md), "The rating page"). |
| `profiles/` | The substance profiles. `index.json` lists their names, and the profile for a name is `profiles/<name>.json`. It holds the page's five working drafts, tuned in place and with no numbered copy (HK-02), `index.json`, and `previews/`, the small picture of each on its button, drawn by `tools/page_previews.mjs` from `photo.png`. The first ketamine version, which does not change, is `tests/profiles/ketamine.json` since HK-07: not in the list, but drawn by the page through the file chooser in the tests that hold the page to the Python render. |
| `sample.png` | The picture the page starts with. It is synthetic: made by the project's own code, it shows no people and copies nothing. Make it again with `uv run sensorium synth scene web/sample.png`. |
| `share.jpg` | The picture a shared link shows, which both documents name in their heads: the opening hillside (CC0, `scenes/SOURCES.md`) in six strips, one a draft and one as it is. `node tools/share_card.mjs` draws it |
| `icon.svg`, `icon-32.png`, `apple-touch-icon.png` | The page's icon, which both documents name in their heads: an iris in the page's amber shading to violet at the rim, with dark rays, a dark pupil and a glint, drawn by hand in SVG for this project. The two PNGs are made from the SVG by `node tools/page_icons.mjs`: 32 by 32 for a browser that does not draw an SVG icon, and 180 by 180 for a phone's home screen. |
| `scenes/` | The burnt hillside every visit opens on (WB-62), and the bedroom a visitor can start from (WB-60), one JPEG each, with `SOURCES.md` for where they come from: a public-domain National Park Service video and a CC0 drone flight. No people. `dream/` holds the eight photographs of ordinary places that `internal-hallucination` draws behind closed eyes (FX-91), in the public domain or CC0, fetched only when they are first needed |
| `photo.png` | The photograph of the moss path, which the test video is made from ([docs/page/test-video.md](../docs/page/test-video.md), "The test video"): "Path through moss into Gullmarsskogen ravine", from <https://commons.wikimedia.org/wiki/File:Path_through_moss_into_Gullmarsskogen_ravine.jpg>, by W.carter ("Own work", as the Commons page gives it), under CC0 1.0 (<http://creativecommons.org/publicdomain/zero/1.0/>). It shows moss beside a path in a spruce wood and no people. It is `docs/images/source.png` (640 by 360; `docs/images/README.md` says how that was cut from the original) made smaller and written without its colour profile, so that a browser and Pillow read the same numbers and the file is under the repository's 400,000 bytes (`tests/test_file_sizes.py`): `Image.open("docs/images/source.png").convert("RGB").resize((512, 288), Image.LANCZOS).save("web/photo.png", optimize=True, icc_profile=None)`, which `tests/photo_resize.py` does (342,282 bytes). The test video is still 640 by 360: `frame_at` reads a picture of any size. The file has the pixels that call gives with the Pillow on record in `uv.lock`, and no `iCCP`, `gAMA`, `cHRM` or `sRGB` chunk (`tests/test-clip.test.mjs` holds both). |
| `tests/` | The browser tests, run by `npm test`. |

## Running and testing it

From the top of the repository:

```sh
python3 -m http.server 8000 --directory web   # then open http://localhost:8000
npm ci && npx playwright install chromium     # once: the browser test tool and its browser
npm test                                      # the browser tests; needs `uv` and `uv sync --locked`
```

The browser tests serve this folder by themselves and hold the page's pixels to the Python renderer. What they need and
how they work is in [docs/page/tests.md](../docs/page/tests.md). The comment at the top of each test file says what it
proves.

## Adding an effect

This is the contract an effect module keeps. A prototype, which has no Python effect yet, keeps
the one in [docs/page/prototypes.md](../docs/page/prototypes.md) too.

1. Add it to the Python code first (`docs/EFFECTS.md`, "How to add an effect") and write `web/effects.json` again.
2. Add `web/effects/<name>.js` that exports `{ name, create(gpu) }` and list it in `web/effects/index.js`. Then run
   `node tools/first_visit.mjs --modules`, which puts it in the list the page starts with (`tests/first-paint.test.mjs`).
   `create` returns `{ apply({ input, output, values, info, width, height }), dispose() }`, and may add
   `observe({ input, values, info, width, height })` ([docs/page/rendering.md](../docs/page/rendering.md), "Keeping pictures from one frame to the next"). `gpu.program(key,
   fragmentBody)` makes a cached program, `gpu.pass({ program, inputs, uniforms, target })` draws once,
   `gpu.acquire(width, height, format)` and `gpu.release(texture)` lend textures of `rgba8`, `rgba16f` or
   `rgba32f`. The effect reads with `texelFetch`, or with `texture` where the card's own filter may mix the
   neighbours (`rgba16f` only: phones lack it for `rgba32f`), and writes sRGB-encoded colour to `output`.
3. Add a comparison with the Python render to `web/tests/` that holds it to the same bound as the others.

## The rest of the manual

A place that names a section of `web/README.md` by its title, and does not find it on this page, means the file here.

| Sections | File |
|---|---|
| "The effects in the page", "Magnification and drifting", "Stepped copies", "Symmetrical texture repetition" | [docs/page/effects.md](../docs/page/effects.md) |
| "How a render is computed", "When the device takes the graphics away", "Keeping pictures from one frame to the next" | [docs/page/rendering.md](../docs/page/rendering.md) |
| "Seeds and time", "Waves and time" | [docs/page/timing.md](../docs/page/timing.md) |
| "The course" | [docs/page/course.md](../docs/page/course.md) |
| "Counting flashes", "The flash guard" | [docs/page/flashing.md](../docs/page/flashing.md) |
| "What am I seeing", "The layout" | [docs/page/layout.md](../docs/page/layout.md) |
| "Video" | [docs/page/video.md](../docs/page/video.md) |
| "Sound" | [docs/page/sound.md](../docs/page/sound.md) |
| "The test video" | [docs/page/test-video.md](../docs/page/test-video.md) |
| "Saving a video" | [docs/page/saving.md](../docs/page/saving.md) |
| "Keeping your settings", "Where the slider stands", "Compare, keys and what the page remembers" | [docs/page/settings.md](../docs/page/settings.md) |
| "Versions" | [docs/page/versions.md](../docs/page/versions.md) |
| "Closed eyes" | [docs/page/closed-eyes.md](../docs/page/closed-eyes.md) |
| "The camera" | [docs/page/camera.md](../docs/page/camera.md) |
| "The rating page" | [docs/page/rating.md](../docs/page/rating.md) |
| "Prototypes" | [docs/page/prototypes.md](../docs/page/prototypes.md) |
| "Effects that stick to the scene" | [docs/page/sticking-to-the-scene.md](../docs/page/sticking-to-the-scene.md) |
| "Tests" | [docs/page/tests.md](../docs/page/tests.md) |
