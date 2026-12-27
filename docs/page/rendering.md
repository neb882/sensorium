# The page: how a picture is computed

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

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

Whether the frame is a room is asked once for all effects (DR-26, `lib/room.js`). Each effect's `apply` is given `room` beside
`source`, the frame as it came in. The first effect that calls it has the guess made, from a copy of `source` of 240 rows whatever
the size drawn, with the maps it was made from: how light and how textured each place is, and what the room's wall is like. The
next effect gets the same. `surface-relief` and `surface-geometry` call it. A draft with neither pays nothing. The maps go back
when the last effect of the frame is drawn, and the guess, one texel, stays with the `Session`. In a run it goes half of its way
in half a second (`EASE`). The first frame has its own guess, and so has one after a cut, after a step of the time
of 0 or less, after more than half a second, or after a black frame, of which the follow sees no cut. A frame drawn again (`info.repeat`) keeps the guess it had. A change of the
size drawn makes a new `Session`, which starts afresh. An effect called by itself, as many tests do, is given no `room`: it asks
its own input, or `source` where that is another picture, and holds and eases nothing.

## When the device takes the graphics away

A browser may take a page's WebGL context away: on a phone when another app needs the memory, on a computer when the driver
restarts. Every texture and program is then gone. What is built (WB-68):

- **The layer renews itself** (`lib/gpu.js`). It is the same object before and after. When the browser gives the context back it
  forgets its programs and its pool, which are made again as they are asked for, and its `generation` goes up by one. `lost` says
  whether the context is lost now. `onLost` and `onBack` take listeners. `restart()` puts a new canvas in the old one's place and
  is false where the browser refuses one. A context that comes back without floating-point textures counts as lost. An effect needs nothing for this, as long as it keeps its textures on its instance.
- **Nothing is said or counted from a lost context.** It gives zeros and nulls with no error. So making a texture or a program,
  reading pixels, and `limit()` (the largest texture) throw `GraphicsLost`. `Session.frame` throws it too where the context was
  given back since the session was made.
- **The page** hides the canvas and says in a line under it that the device took the graphics back. The last picture is not kept: Chrome drops it
  with the context and shows a white box. The video and its sound stop as a pause stops them, and play on afterwards. Meanwhile the
  button reads "Pause", which keeps them stopped, and after that "Play", which plays them once the graphics are back. A photo chosen meanwhile waits. The camera
  cannot be paused, so it runs on undrawn. After three seconds with no restore the line has the button "Start again", which calls `restart()`.
- **Afterwards** a new session draws with the same file, place, profile, version, slider, course and choice on flashing. Trails start afresh.
  The flash guard takes it as a move in the video (`jump()`): its softening, its stay and its count are kept. A camera's warm-up that
  was cut short starts again.
- **A save** of a video stops, says so and offers no file. After a photo's "Save picture" that was lost, a line says so and stays.
- **The API** (`window.sensorium`): the first call that finds the graphics lost, or loses them, throws. The next works if they are back, and
  otherwise makes a new canvas itself. A clip begun before the loss throws at every frame, and a new one has to be begun.
- **The rating page** plays or counts a clip again from its first frame (`onWholeGraphics` in `lib/sitting.js`), at most ten times,
  and asks for a new canvas at each. If none comes the sitting ends, and the answers so far can be saved. The file then holds the
  trials that were answered, and `tools/count_ratings.py` passes over a scene that was not shown twice.

`tests/lost-graphics.test.mjs`, and `tests/paused-people.test.mjs` for the people on a paused photo, hold this with `WEBGL_lose_context`. No device with a real graphics card has been tried.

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
