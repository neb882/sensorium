# The page: seeds, waves and time

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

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

`window.sensorium.testFrame(i, place)` is a promise of frame `i` (0 to 239) of the test video ([test-video.md](test-video.md), "The test video"), or of another scene of `PLACES`, as an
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
  bit. A steady parameter is read at `hold`, the intensity set, which in a course ([course.md](course.md), "The course") is not the
  frame's own; with no `hold` it is read at the intensity, which is where the Python reads it when there is no rise.
- **Overrides.** A parameter the visitor has set by hand ("fixed" on the page) is that value at every time: it replaces the
  curve and its waves.
- **The API.** `window.sensorium.values(profile, intensity, seconds)` (`seconds` is 0 if left out) is refused for a time
  that is not a finite number from 0 up, with the words `render` uses. `render` reads the values at its `seconds` option (and the steady
  ones at its `hold` option, the intensity set, for a frame of a course),
  and `clip` at each frame's `seconds`.
- **The page.** A picture drawn alone (the sample picture, `render` with no `seconds`) is at 0 seconds. A picture the visitor chooses
  is a clip whose seconds run on without a loop (WB-66, [video.md](video.md), "Video"). Under a course of several loops a wave runs on from loop to loop, at the time in
  the course, as the sound's waves do (DR-13). Each frame of a video is drawn with the values at that
  frame's time in the course, which is also the `seconds` the session is given (FX-100, [course.md](course.md), "The course"), whether it
  is a new frame or a redraw of the one on show. Where the course starts at the video's start and the video does not loop under it, that
  is the frame's own time (`clip.frameTime`). **A slider and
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
  with the Python's words, and plays them over a video's sound ([sound.md](sound.md), "Sound"). The list changes no pixel: a profile with
  a `sound` list draws as the same profile without it. A `sound` that is not a list is refused with `sound must be a list`.
