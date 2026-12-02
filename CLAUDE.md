# sensorium

A tool that renders ordinary images and video as replications: recreations of the visual effects reported under
hallucinogens, with selectable profiles for psychedelics, dissociatives and deliriants. It is Python: a library
and a command line that take a picture, a folder of frames or a video file and write the same. The renderer,
the profile format, the effects listed in `docs/EFFECTS.md` ("What is built") and the tests are built. The page offers the
substance profiles `web/profiles/index.json` lists: ketamine, and copies of the newest drafts for psilocybin, LSD (both with trails added) and
ketamine (`docs/drafts/`). Their strengths are guesses set against one reference video. Sound is in scope since 2026-12-01. A video's sound is carried to the output unchanged,
unless a profile's `sound` list changes it; one sound effect is built (`auditory-suppression`, `docs/SOUND.md`), and no substance profile uses it.

## Start here

- `docs/PROGRESS.json`: where things stand, what is next, and the questions waiting on the owner. Read it
  first. Update it when an order, a decision or a dead end lands.
- `BRIEF.md`: the handoff from the planning conversation of 2026-12-01. The goal, prior art, feasibility, a
  proposed design and the open questions.
- `docs/PIPELINE.md`: how work is run, including unattended and multi-agent work. Read it before starting
  agents. It is adapted from the owner's source-VOIP-converter7 and fitbash repositories, and it says which
  files of theirs to read.
- `docs/EFFECTS.md`: what the Effect Index says about each visual effect, which are built, and how to add one.
- `docs/SOUND.md`: what the Effect Index says about each auditory effect. One is built, `auditory-suppression`.
- `docs/SUBSTANCES.md`: what PsychonautWiki says about the first four substances and its named dose ranges, and
  what it and clinical sources say about diphenhydramine and datura, which share one deliriant profile.
- `docs/REFERENCES.md`: the reference videos the owner supplied, what a description of each says is on screen
  and in its sound, and what the orchestrator measured from the files.
- `docs/PROFILES.md`: the shape of a profile file.
- `docs/RATING.md`: how renders will be rated, blind, in the page (not built yet).
- `docs/work-orders/` and `docs/reports/`: one file per job and its report.
- `docs/EXCHANGE.md`: how a second model on the owner's computer is asked to watch video and listen, through
  files in the repository. Requests and replies are in `docs/exchange/`.
- `docs/research/`: reading done for the project. Start with `docs/research/neural-models/report.md`.
- `web/`: the page, published at <https://neb882.github.io/sensorium/> by every push to `main`. Its foundation
  is built, it draws the effects `web/README.md` lists, leaves an effect it does not draw yet out of its list and
  marks a profile that needs one, and substance profiles
  live in `web/profiles/`. `web/effects.json` is written by `uv run sensorium effects --json` and by nothing
  else: write it again whenever an effect or a parameter changes, or a test fails.
- `sensorium/`: the code. `render.py` is the render loop, `profile.py` the profile loader, `effects/` one file
  per effect, `warp.py` the read of a picture at shifted points that every pixel-moving effect uses, `synth.py` the test
  pictures, `lattice.py` the whole-number hash and the lattice surfaces that effects draw from, `flash.py` the count of flashing
  (the luminance of blocks, the swings, the figures a clip comes to, and `Counter`, which `render` feeds as it writes), `cli.py` the command line,
  `sound/` the sound effect list (one built, `effects/auditory_suppression.py`), the loudness guard (`guard.py`), a profile's values over a clip's
  sound with `render_sound` (`render.py`) and test sounds made in code (`synth.py`). `io.py` reads a file's sound (`read_sound`) and writes changed sound (`write_video(..., sound_samples=...)`).

## Commands

```sh
uv sync --locked          # install the versions on record in uv.lock
uv run pytest             # every test, side by side on every core (pytest-xdist, `-n auto`); about 42 seconds for the "Tests" step on CI's four cores and about 75 on the shared machine (2026-12-02); needs ffmpeg
uv run pytest -n 0        # the same tests on one core: about 125 to 140 seconds; use it to read a failure's output in order or to debug
uv run sensorium effects  # the effects, their parameters and ranges
uv run sensorium effects --sound   # the sound effects (one built); add --json for the list as JSON. They are never in web/effects.json
uv run sensorium loudness out.mkv --against in.mkv   # measure a written file's sound against its input's caps; ends with status 1 if it is louder, 2 if either has no sound
uv run sensorium effects --json --output web/effects.json          # the list the page reads; this command is the only thing that writes the file
uv run sensorium check tests/profiles/example.json                         # does a profile hold its shape
uv run sensorium flash out.mp4                                            # count the flashing of a clip: a video file, or a folder of frames with --fps; ends with status 1 if a block flashes more than 3 times in a second (`render` counts a clip it writes by itself, and ends with status 3 and keeps it as out.flashing.mp4 if the effects made a block flash over that more than the input's worst block, or made a quarter of the blocks or more do so, a larger share than the input's, unless --allow-flicker; a folder of frames is written only to a new or empty folder)
uv run sensorium synth scene out/scene.png                                 # a test picture: chart, scene, or the clip disc
uv run sensorium render out/scene.png -p tests/profiles/example.json -i 0.5 -o out/scene-0.5.png
uv run sensorium render in.mp4 -p web/profiles/ketamine.json -i 0.5 -o out.mp4                      # a video file in and out (.mp4 .mov .mkv .webm); needs ffmpeg on PATH
uv run sensorium render in.mp4 -p tests/profiles/example.json -i 0.5 --no-sound -o out.mp4          # the sound of a video is carried to a video output by default; --no-sound drops it
uv run sensorium render in.mp4 -p tests/profiles/example.json -i 0.5 --rise 10 -o out.mp4            # the intensity climbs from 0 to 0.5 over the first 10 seconds; a clip only
SENSORIUM_UPDATE_GOLDEN=example uv run pytest -n 0 tests/test_golden.py   # write one profile's hashes again, on one core; only after looking at the frames
npm ci && npx playwright install chromium    # once: the page's test tool, at the version on record, and its browser
npm test                                     # the page's browser tests, against the Python render; about a minute and a quarter on the shared four-core machine (WB-07, 2026-12-02); needs uv on PATH and `uv sync --locked`
```

What the tests prove:

| File | Proves |
|---|---|
| `tests/test_effects.py` | Every effect is named after an Effect Index entry, documents its parameters, has a plain title of a few words that no other effect shares, returns the picture unchanged at its defaults, renders repeatably and does not write into its input. It finds new effects by itself. |
| `tests/test_profile.py` | The loader refuses each way a profile can lose its shape, including each way a wave can, and every profile in the repository loads, the drafts in `docs/drafts/` included. A value is its curve plus its waves, held to the parameter's range. |
| `tests/test_render.py` | Intensity 0 gives the input back, seeds and time reach the effects, an effect's memory lasts one render, and a profile that can flash needs the opt-in. The values of each frame are the formula's at that frame's time, a rise climbs as written, a steady parameter holds one value, and two profiles with waves are counted for flashing. |
| `tests/test_golden.py` | The test pictures, and their renders through every profile in `tests/profiles/`, have the pixels on record in `tests/golden/`, one file a profile. |
| `tests/test_nystagmus.py`, `tests/test_double_vision_wander.py` | The slide of `nystagmus` follows its waveform (the beat against exact fractions, a white dot's path, the snap, the blur's length, uneven beats, two sizes, the mirrored edge), the travel is a part of the frame's fitted height (the height of the largest 16 by 9 frame inside it), its flash count stays within 2.5 a second at the top of the ranges on frames of seven shapes and within three at a second frame rate, and the copies of `double-vision` wander by a profile's waves alone, with no change to that effect. |
| `tests/test_warp.py` | Reading a picture at shifted points mixes the four pixels around each point and repeats the edge. |
| `tests/test_lattice.py`, `tests/test_drifting.py` | The lattice's slope agrees with differences of its surface and five slopes are pinned. Drifting's flow neither squeezes nor stretches, has length 1 at its 99th percentile, carries no dot further than 1.5 times `amount`, leaves the middle alone beyond `reach`, smears a dot into a line about twice `smear` long, changes without a jump, and does not flash. |
| `tests/test_magnification.py` | A point moves out from the centre in proportion, a flat frame stays flat to the last bit, a zoom of 0.5 gives exact pixels three to the right for two, the mix is of light, two sizes put a disc's edges at the same place as a part of the height, odd shapes keep their centre pixel, the outer part is lost past the frame's edges, and the picture gets softer as it is enlarged. At `widen` 1 the pixels are those of the effect before `widen` (a copy kept in the test) for three zooms on both test pictures, at `zoom` 0.2 and `widen` 1.5 two dots land 1.3 times as far out sideways and 1.2 times up and down, and a flat frame stays flat to the last bit at `widen` 0.5 and 2. |
| `tests/test_contrast.py` | The contrast curve is the values themselves at `amount` 0 (to the last bit, at four pivots) and the effect then returns the very array, keeps 0, 1 and `pivot` (to 1e-12), has the slope `2 ** amount` at `pivot` from each side (to 1e-4), rises everywhere and stays in 0 to 1, raises no warning at the ends of its range, raises the spread of the photograph's luminance for `amount` above 0 and lowers it below, leaves a flat frame at `pivot` as it is, comes back finite and in range on odd and thin shapes, and is what `tests/profiles/contrast.json` renders. |
| `tests/test_colour_shifting.py` | Shifting colour returns the very array when off, moves the photograph's colours and keeps every pixel's light (to 1e-6), leaves greys, black and white alone, sends parts of a flat red frame each way round the loop of hues, gives the same washes at two sizes of frame, moves no pixel far between two frames at the default speed and slides slowest where one pattern gives way to the next, and adds no flashing to a pan of the test scene. `tint` washes patches of a grey frame (not all of it) with its light kept, and leaves a strong blue, black and white alone. |
| `tests/test_visual_acuity_suppression.py` | The blur keeps a flat frame flat and the light where the border is one colour, mixes light and not the encoded numbers, does not darken the edges, takes more from neighbours as it rises, spreads a dot to a spot of the set width as a part of the height, and looks the same at two sizes. Stretched and placed (FX-17): a round blur over the whole frame is the effect as it was to the last bit (a copy of the old code, three angles, two blurs, both pictures), the line passes at 0 and 90 degrees give the passes down and across to 1e-9 and at 0 and 180 the same pixels, a dot becomes a line straight down at 90 and along each diagonal at 45 and 135 with the set spread, `across` 0.5 gives a spot half as wide as it is long, light is kept at three angles, `place` keeps the centre at -1 and the edges at 1 exactly and mixes by `place_weight` at 0.5, a flat frame stays flat, the steps between neighbours are the same part of the height at two sizes, odd shapes come back finite, and a blur turned by a wave on `angle` does not flash. |
| `tests/test_visual_acuity_enhancement.py` | Sharpening returns the very array at `amount` 0, keeps a flat frame's uint8 numbers at the top of the ranges, keeps the light where the border is one colour and nothing is cut (to 1e-12), makes a step steeper (overshoot on the light side and undershoot on the dark, each pixel the formula's to 1e-9 with the module's own blur, the overshoot falling to a tenth at 1.65 times `radius` times the height, within a pixel), cuts the sum to exactly 0 and 1 before it is encoded, puts the rim at the same part of the height at two sizes, raises the steps between neighbours on the photograph at each `amount` (and gives the order's reader's figures), keeps the centre at `place` -1 and the edges at 1 exactly and mixes by `place_weight` at 0.5, comes back finite on odd and thin shapes, and makes no block of a pan of the photograph or of the disc clip flash more than the input's. |
| `tests/test_stepped_copies.py` | Four copies of a dot lie at quarters of `reach` times the height along the angle and nowhere else, the picture keeps `1 - solidity` of the light and the copies share the rest by `fade`, light is kept, the count is the nearest whole number, the place weight is 1 at the centre and `1 - place` at the edges and a pixel where it is 0 keeps its input exactly, a flat frame stays flat, two sizes put a disc's copies at the same parts of the height, a line at the edge is mirrored and not smeared, and a wave on `reach` brings the copies and takes them away again without flashing. Along rays (`rays`): the directions are unit vectors, are the angle at `rays` 0 and at the centre pixel, point out from the centre at `rays` 1 for odd and even frames, a dot's copies lie further out along its own ray (and in along it at an angle of 180, one landing on the centre pixel), a flat frame stays flat, `rays` 0 gives the pixels of the effect as it was, eight copies are made, a line at the edge is mirrored and not smeared, odd shapes come back finite, and a wave on `reach` does not flash. |
| `tests/test_symmetrical_texture_repetition.py` | The nearest of nine centres is the nearest of forty-nine, a fold keeps the distance and is the same for a point, its mirror image and a turn by a wedge, two folds without spin or scatter read the picture at its own distances from the centre in the middle cell (on both frame shapes), a cell that is off and a line between cells keep the input exactly, the part of cells that are on is the share, the gate leaves a smooth ramp alone and changes noise, `texture` is the mix between everywhere and the gate, `outward` 1 keeps the centre pixel, a flat frame stays flat, two sizes give the same rosettes, nothing depends on the frame's index or seconds, a seed gives its own picture, a line at the edge is mirrored and not smeared, and odd shapes come back finite. |
| `tests/test_cli.py` | The command line writes what the library renders, and `sensorium flash` prints the count that `flash.measure` gives and ends with 1 when a block flashes over the limit. `sensorium render` counts a clip as it writes it: the clip is written as `NAME.uncounted` and moved to its name when counted, a clip the effects made flash over the limit (a stand-in for the render makes one) is kept as `NAME.flashing` with status 3 and nothing under its name, and so is one whose worst block is the input's but which breaks the area rule with a larger share than the input's (the message names the area rule, and gives the shares in one more sentence when the block rule fires too), `--allow-flicker` writes it, a flashing input that the effects do not make worse is written as asked, an old file or an empty folder under the name is left alone by a refused run, a folder output whose name is a file or a folder that holds anything (its own input folder among them) is refused with status 2 before anything is read and stays as it was, an empty folder takes the frames, a profile that can flash ends with status 2 through the real render without `--allow-flicker` and is written with it, nothing `.uncounted` is left after a failure or an interrupt, an input that is or lies inside the `.uncounted` or `.flashing` name is refused, and a picture is not counted. `synth` and `render` make an output's missing folders. `effects --help` says one sound effect is built. |
| `tests/test_flash.py` | The luminance of a block is the mean of its pixels' light (a chessboard of black and white pixels is 0.5, a pixel partly inside counts by the part inside, odd and thin frames keep their mean), a swing counts at exactly the threshold and not a step under it, and the array form equals a plain loop over 200 random series. The count of a flat field that steps 1 to 6 times a second at 24 and 30 frames a second is the rate, a window holds the frames that start inside a second, one block alone is over the project's line and not the area rule, and the same count comes from `fps` and from `times`. A `Counter` fed frames one at a time gives what `count` gives, for no frames, one and 48. The weights of red, green and blue are the sRGB standard's, in that order. |
| `tests/test_sound_guard.py` | The loudness guard holds changed sound to the input's own loudest: no window of 0.4 seconds that starts between blocks of 5 milliseconds is louder than the input's loudest by level or by its loudest channel, no sample is above the input's largest, and what is not a number is silenced and counted. It holds against nine kinds of loud sound at three rates, a stretch that starts anywhere stays within the proven bound, a spike gets an attack, a hold and a release, a sound moved into one ear is turned down, a quiet input still gets a cap, sound within the caps comes back to the last bit, odd lengths hold, and the guard makes one copy of the sound. |
| `tests/test_sound_render.py` | The test sounds have the shapes their table says and the hashes on record (`tests/golden/sound/`); a profile's `sound` list loads and each fault in it has a message that names `sound[0]` (the messages for `effects` are unchanged); the values reach an effect at every sample and agree between sample rates; intensity 0 gives the input back, the same object; `changes_sound` and `render_sound` agree; seeds and places in the list set each effect's stream; the guard runs on every changed sound, nothing in a profile or in `render_sound`'s arguments switches it off, no profile in `web/profiles/` has a `sound` key, and every profile but `tests/profiles/muffled.json` has no `sound` entries. It uses stand-in effects from `tests/soundtools.py`, and one real effect is tested on its own in `tests/test_auditory_suppression.py`. |
| `tests/test_sound_effects.py` | Every sound effect is named after an auditory Effect Index entry (or says what it is built to), documents its parameters, returns the sound unchanged at its defaults, and switched on is repeatable, writes into nothing and stays finite. It finds new sound effects by itself and tries a stand-in beside the real one. |
| `tests/test_auditory_suppression.py` | The first sound effect, handed one array for each parameter as `render_sound` does. A known tone comes out the size the filter's formula gives (within 1 part in 10,000, at 250, 1000 and 4000 Hz, at 44100 and 48000, and the three figures the order measured), the cutoff is 6 dB down and about 3 dB down at 0.64 times it, `quieting` 0.5 with no muffling is exactly half, 0.369 is 4.0 dB down, two sample rates agree within 0.2 dB, no sample is larger than the input's largest (to 1 part in 10^12), silence stays silence, each value is read at its own sample, the size of a piece (`CHUNK`) changes nothing, a channel is the same alone or beside another, and the effect that is off returns the very array. Through `render_sound` with `tests/profiles/muffled.json` for four sounds at two rates the guard does nothing (both gains 1.0) with the loudest window and channel at most 0.76 of the input's at intensity 0.5 and 0.49 at 1, with `muffling` alone at 8000 Hz both gains are at least 0.999, intensity 0 gives the same object, and noise loses at least 20 dB above 2 kHz and at most 9 dB under 500 Hz. Through the command line: `.mkv` equals `render_sound` to the last bit, `.mp4` passes `sensorium loudness`, intensity 0 carries the packets. Nobody listens to anything. |
| `tests/test_research_video.py` | `docs/research/geometry/maze_try.py` and `cortex_try2.py` count the frames ffmpeg will read with `sensorium.flash.measure` at the `--fps` given before ffmpeg runs: a clip counted over the limit writes no video and ends with status 3, calm frames are written, and a `--clip` folder that holds a file, or a file under its name, is refused with status 2 and no video. Every Python file under `docs/research/` and `tools/` that calls ffmpeg is on one of two lists in the test: counted, or writes no video. It needs ffmpeg and does not skip without it. |
| `tests/test_sound_try.py` | `tools/sound_try.py` refuses any output but `.wav` before it reads its input, and what it writes from a loud sound is no louder than that sound. |
| `tests/test_sound_golden.py` | The test sounds through every profile in `tests/profiles/` that has a `sound` list, at two rates and two intensities, have the hashes on record in `tests/golden/sound/<profile>.json`. It fails if no profile has a `sound` list. |
| `tests/test_video.py` | Video files round-trip within what encoding loses (frame count, size, frame rate, under 3 levels of mean difference), an odd size is padded and said so, a video in gives the frames the library renders, and a missing `ffmpeg` ends with status 2. It needs `ffmpeg` and does not skip without it. |
| `tests/test_variable_rate.py` | A `.mp4` whose frames are not evenly spaced (60 frames over 3.93 seconds, said to be 30 a second, with 3.92 seconds of AAC sound, made in the test and checked uneven with `ffprobe`) is read at its average rate: rendered at intensity 0 it keeps 60 frames (118 before IO-02), its picture lasts as long as the input's within a frame and its sound within 0.1 seconds of its picture, by `ffprobe`. Each frame `read_video` gives from an uneven clip of flat greys is the last kept frame whose time is below `k + 0.5` steps of the average rate, within 2.5 levels, read directly and after `sensorium render -i 0` to `.mp4`. Evenly spaced `.mp4`, `.mkv` and `.webm` clips of 1 and 12 frames at 24 and 30000/1001 give the frames that `read_video` gave before, bit for bit (a copy kept in the test). `render` and `flash` say when a file's frames are not evenly spaced, with or without `--fps`, and not otherwise. Uneven `.mkv` and `.webm` files are not covered. It needs `ffmpeg` and does not skip without it. |
| `tests/test_sound_files.py` | Changed sound in files and on the command line. `read_sound` gives the 24-bit numbers that were written, exactly (44100 and 48000, one and two channels), `None` for no sound, a sound that starts late keeps its place and the AAC case of `test_sound.py` gets no silence. `write_video(sound_samples=...)` writes each type's codec (the table in `io.py`), reads back exact in `.mkv` and no louder than the samples handed in in the lossy types (0.25 dB margin), cuts to the picture, refuses its bad arguments before a file exists and removes its temporary folder. `sensorium render` changes sound through `render_sound` and the guard to the last bit in `.mkv`, within the caps with no allowance in `.mp4` and `.webm`, says so and prints the guard's turn-down, carries sound the profile leaves alone packet for packet without decoding it, lets `render_sound` have the last word, has no option that switches the guard off, and refuses three channels and a clip over the limit before decoding. `effects --sound`, `check` and `sensorium loudness` (status 0, 1 and 2; every sound stream of the file is measured, a stream of more than two channels is refused, the input is cut to the file's picture at the input's own rate). The caps come from the sound under the picture, not the sound after it; the guard's line is printed when only the peak step acted; the line for `.mp4`, `.mov` and `.webm` says the largest single sample is not held there and `.mkv` holds both. It needs `ffmpeg` with `libopus` and does not skip without it. |
| `tests/test_sound.py` | A video's sound reaches the output: copied packet for packet (same hash) where the output's type holds its codec, encoded again as Opus for `.webm`, cut to the picture's length, dropped with a reason for `--no-sound`, a changed `--fps` or a folder of frames, and not mentioned when the input has none. Every codec in the table in `io.py` is tried against every type. It needs `ffmpeg` with `libopus` and does not skip without it. |
| `tests/test_web_manifest.py` | `web/effects.json` is exactly what `sensorium effects --json` prints now, and lists every effect with its title and its parameters in declared order. `effects --json --output FILE` writes the same text as UTF-8 bytes with plain line ends and no byte-order mark, so that PowerShell cannot write it as UTF-16. |
| `web/tests/` (`npm test`, not part of `uv run pytest`) | The page, in a browser with software WebGL 2: its pixels differ from `sensorium render` by at most 2 levels (`reference.test.mjs`, `colour.test.mjs`), its curves give `EffectUse.values` (`profile.test.mjs`), each refusal is a message on the page, the sliders, the flash box, saving, and that no request leaves the page (`ui.test.mjs`). A video plays through the render with each frame's own time, a redraw of a frame is marked as one, and the flash box holds a video back (`video.test.mjs`). At phone widths nothing scrolls sideways, the picture stays in view and on top, and every control is at least 40 pixels high (`phone.test.mjs`). The tests' own draw count waits for a draw that is pending (`tools.test.mjs`). A test fails and does not skip if the browser cannot draw. |
| `web/tests/ported.test.mjs` (`npm test`) | The seven effects ported in WB-03 (colour suppression, visual haze, dark edge, brightness alteration, double vision, chromatic aberration, visual noise): the page's pixels differ from `sensorium render` by at most 2 levels, and under 0.5 on average, through each test profile on both pictures at three intensities, for every parameter the test profiles leave alone, for the frames of a clip at their seconds, on odd and thin shapes, and a bright line at the edge is mirrored, not smeared. |
| `web/tests/noise.test.mjs` (`npm test`) | Visual noise's arithmetic in the page: the five hashes pinned in `tests/test_visual_noise.py` and a block of cells come out of the page's own shader text, the grain value is within 1e-5 of the Python's, the time step and grain size are the Python's, the seeds (the Python's, the page's own default, refusals). |
| `web/tests/tracers*.test.mjs` (`npm test`) | Tracers in the page against the Python render of the same frames (`sensorium render <folder> --fps`), each frame on its own, at most 2 levels and under 0.5 on average: the disc, the inverted disc and a pan of the scene through `tests/profiles/tracers.json` and `web/profiles/ketamine.json`, at other frame rates, and still pictures (`tracers.test.mjs`). An effect that is off still sees the frames, a redraw takes nothing in, a time that does not rise starts the memory again, and two clips do not share a trail (`tracers-memory.test.mjs`). `window.sensorium.clip` and the `observe` hook (`tracers-api.test.mjs`). The page's video: ketamine can be chosen, trails are drawn, a redraw changes nothing, and a jump of the position or playing on from the end starts the memory again with no frame from before the jump taken in (`tracers-video.test.mjs`). |
| `web/tests/magnification.test.mjs` (`npm test`) | Magnification in the page: its pixels differ from `sensorium render` by at most 2 levels, and under 0.5 on average, through the test profile on both pictures at three intensities, at each value of `zoom` tried, on odd and thin shapes and at 1920 by 1080. In 32-bit floats (`web/tests/floattools.mjs`), a flat frame comes out the same bit for bit, a read that lands on a pixel gives that pixel back, and every number lies between the lowest and highest of the four pixels it was read from. |
| `web/tests/widen.test.mjs` (`npm test`) | Magnification's `widen` in the page: its pixels differ from `sensorium render` by at most 2 levels, and under 0.5 on average, through `tests/profiles/widen.json` on both pictures at three intensities, at `widen` 0.5, 1.5 and 2 (each differs from `widen` 1), and on odd and thin shapes; on a frame one pixel wide `widen` changes nothing. At `widen` 1 the module gives, bit for bit in 32-bit floats, the floats of the module before `widen` (kept in `web/tests/magnification-before.mjs`, held by its hash) at four zooms on two shapes, two of them zooms where a divisor worked out in the shader would differ; a flat frame stays flat at `widen` 0.5 and 2. |
| `web/tests/contrast.test.mjs` (`npm test`) | Contrast in the page: its pixels differ from `sensorium render` by at most 2 levels, and under 0.5 on average, through `tests/profiles/contrast.json` on both pictures and `docs/images/source.png` at three intensities, at each of four amounts with each of three pivots (each differs from the input), and on odd and thin shapes; a profile at `amount` 0 gives the input's bytes. In 32-bit floats the curve is the Python's `curve` (`web/tests/contrast_curve.py`) within 1e-6 at the same inputs and keeps 0, 1 and the pivot; a profile naming it can be chosen. |
| `web/tests/drifting.test.mjs` (`npm test`) | Drifting in the page, to the same bound: the test profile on both pictures at three intensities with the Python's seed, each parameter at the values the order names, the frames of a clip at 0, 0.5, 1 and 3 seconds against the Python's, speed 0 holding still, the page's count of reads of a stroke against the Python's (the page reduces the longest stroke on the card and reads one number back; the reduction is also tried on made-up textures of awkward shapes, and the count at 1920 by 1080 with the longest stroke in a last partial block of the reduction), a second clip at another `speed`, the five slopes pinned in `tests/test_lattice.py` out of the page's own shader text, the page's time step and mix, seeds by place and a default that is the same on every run, odd and thin shapes, 1920 by 1080, and pixels the flow does not reach keeping the input's floats bit for bit. |
| `web/tests/stepped-copies.test.mjs` (`npm test`) | Stepped copies in the page, to the same bound: the test profile on both pictures at three intensities, each value of `copies`, `angle`, `solidity`, `fade` and `place` tried (each differs from the parameter's default, `solidity` 0 is the input bit for bit, 2.5 and 3.49 copies are the same three copies), odd and thin shapes including a frame whose edge folds the read about two and a half times, a wave on `reach` cut off at 0 against the Python's frames of a clip, in 32-bit floats the pixels that keep their own numbers (`solidity` 0, and the edge where `place` is 1), the count and weights the script works out, and that a profile naming it can be chosen. |
| `web/tests/stepped-copies-rays.test.mjs` (`npm test`) | Stepped copies along rays and up to eight copies in the page, to the same bound against the Python: seven, 7.5 and eight copies, `rays` 0.5 and 1 at two angles, `rays` 1 with `place` 1 and -1 (each at `rays` above 0 differs from `rays` 0); with `rays` 0 the floats are those of the module as it was before WB-14 (kept in `web/tests/stepped-copies-before.mjs`, held by its hash), bit for bit, for each count of 1 to 6 and each other setting; the centre pixel, a one-pixel frame and angle 180 in pixels and in finite floats; and the short sum, the centre row left of the centre at `rays` 0.5, which steps along the angle as the Python does. |
| `web/tests/symmetry.test.mjs`, `web/tests/symmetry-cells.test.mjs` (`npm test`) | Symmetrical texture repetition in the page, to the same bound with the Python's own seed given: the test profile on both pictures at three intensities, each value of `cell`, `folds`, `share`, `scatter`, `spin`, `texture` and `outward` tried, the gate (a picture half flat grey and half noise keeps its flat half bit for bit), the pixel at a cell's centre with `scatter` 0, odd and thin shapes with `outward` on, a picture of 1920 by 1080 whose right and bottom edges are rough, the seeds (default, two seeds, the effect in a later place) and that a profile naming it can be chosen. The cells' names, centres, distances and weights come out of the page's own shader text at the Python's values on 4096-point blocks, the fold and the gate's four passes at the Python's within 5e-6 and 1e-4, and the pixels that keep their own numbers are bit for bit in 32-bit floats. |
| `web/tests/nystagmus.test.mjs` (`npm test`) | Nystagmus in the page, to the same bound with the Python's seed, at times where the picture is moved (at 0 seconds a beat is half way through and the picture is in its own place, so that time alone cannot see `rate`, `direction` or `unevenness`): the test profile on both pictures at three intensities at 0, 5 / 24 and 0.25 seconds, the frames 0 to 48 of a clip at 24 a second (with each snap), each value of `speed`, `rate`, `direction`, `exposure` and `unevenness` tried, beats that travel differently, the blur's reads of 5, 7 and 9 on pictures of 640 by 360, 1280 by 720 and 1920 by 1080, the page's `beat`, `place`, `span` and `reads` against the Python's to the last bit, the whole hash in script against the five hashes pinned in `tests/test_visual_noise.py` and the shader's own text, seven shapes (the travel of a tall frame is a part of the fitted height), a flat frame, the mirrored edge, seeds, and the page's count of flashing in the clip against the Python's. |
| `web/tests/waves*.test.mjs` (`npm test`) | The page reads waves. Its values equal the Python's `EffectUse.values` to within 1e-9 at four intensities and six times, for the profile in `tests/profiles/waves.json` and profiles with two and four waves, a wave cut off at the range's edge, a wave on a character parameter and a wave beside a steady parameter's plain curve; a parameter with no wave is its curve's value to the last bit; every refusal in the order's list is the Python loader's own, problem for problem; the pixels at 0, 0.5, 1 and 1.5 seconds are the Python's frames 0 to 3; an override holds a parameter at every time; a profile's `sound` list is ignored and a `sound` that is not a list is refused (`waves.test.mjs`). The page's video is drawn with each frame's own time, a redraw is at that frame's time, and the slider shows the frame's value (`waves-video.test.mjs`). |
| `web/tests/flash-counter.test.mjs`, `flash-blocks.test.mjs`, `flash-clip.test.mjs` (`npm test`) | The page counts flashes as `sensorium/flash.py` does, and shows nothing of it. The counter in `web/lib/flash.js`, fed one frame of block luminance at a time, gives the same swings at the same frames (with their direction) as `swings`, and figures whose worst so far is `count` of the frames so far, for series made at test time (steps 1 to 6 times a second, one block alone, slow ramps, levels above 0.8, a fall to exactly 0.8 and to just under it, uneven times with gaps). The page's grid of a frame's input and output is within 1e-4 of `block_luminance` of the same bytes, on six pictures. Through `clip(profile, { blocks: true })` a clip that flashes by itself adds nothing, a wave on brightness alteration adds swings that agree with the Python render's count to within a frame, a time that goes back starts the counter again and a redraw is counted. |
| `web/tests/guard.test.mjs`, `guard-clip.test.mjs`, `guard-page.test.mjs` (`npm test`) | The page softens what it draws when it flashes (WB-10), as `web/README.md`, "The flash guard", says. The guard's state (`web/lib/guard.js`) acts when any one block makes 2 flashes, falls over 0.1 seconds, lets go after a second under one flash and climbs over 2 seconds, stays at 0 after three acts in 60 seconds of its own clock until the button, takes a step of at most half a second and 0 after a jump, counts on its own clock so that scrubbing the position slider cannot empty the window, holds `d` through redraws, keeps the stay's minute and the video-flash share strict at their edges, and names a video that flashes by itself. Through `clip(profile, { guard: true })` a made-up source of 4 flashes a second counts 4 without the guard and under 3 with it, what is drawn is the input mixed with the render by `d`, and a profile that does not flash gives the same bytes with the guard on and off. In the page, a recorded video through the made-up effect is softened (a single effect, a slider moved by hand), stays down, and comes back; a pause holds `d`; each kind of load starts the guard afresh; on a phone the words are with the picture. The made-up effect flashes by design and is only counted. |
| `web/tests/test-clip.test.mjs`, `test-clip-page.test.mjs`, `test-clip-phone.test.mjs` (`npm test`) | The page's test video (WB-15), made in script from `web/photo.png`. The photograph is `docs/images/source.png` resized to 512 by 288 with Lanczos (`web/tests/photo_resize.py`) with no colour chunk, and the page reads Pillow's bytes from it. `testFrame(i)` for nine frames is `web/tests/testclip.py`'s frame `i` to the byte, and a frame is the same bytes made twice, after other frames, after a loop, after a seek and in a second page load. Frames 0 to 48 through `web/profiles/ketamine.json` at 1 in order and frames 60, 119 and 120 through `tests/profiles/waves.json` are the Python render's within 2 levels, but for pixels that were a near tie of tracers' kept test in the Python render (`web/tests/tracer_ties.py`, 1e-5 of the larger side, which must be above 0) in that frame or the 33 before it: at most 8 levels, 2 such pixels a frame and 4 frames (at 0.5 with the 512 by 288 photograph, one pixel each of frames 35 and 41 uses it, 4 levels). The clip's own worst block flashes at most 1.5 times a second, and the page's counter agrees within a frame (`test-clip.test.mjs`). Through the button: waves at 1 moved by the position slider to frames 0, 60 and 119 is the Python's frame; played, frames are whole frames at rising seconds at the page clock's pace; a pause and sliders redraw the frame on show, and a move to the frame on show draws it at once; a move while playing goes on from the slider's second; ketamine draws trails; the loop starts a new session at index 0; the guard acts on the made-up flashing effect and the clip alone is never named as flashing; loading leaves one clip; the words show only while it is loaded, and not beside a visitor's video (`test-clip-page.test.mjs`). At three phone sizes nothing scrolls sideways and the picture and the words are in view, and at 320 by 568 with the guard's words showing too the held stage leaves at least 120 pixels (`test-clip-phone.test.mjs`). |
| `web/tests/frame-seek.test.mjs` (`npm test`) | The tests' read of one frame of a recorded clip by a second `<video>` (`frameOf`, `presentedFrameOf` in `videotools.mjs`) is taken only in the `requestVideoFrameCallback` whose `mediaTime` is the frame asked for: every frame a seek presents is read at its own time with the pixels drawn when it was presented, as it is and with the page's processor slowed 8 times (WB-23). The video tests compare the canvas with the very frame the page drew it from (`drawnFrame`), not with such a read. |
| `web/tests/pyhelper.test.mjs` (`npm test`) | The one Python process each test file starts (`pyhelper.py`, `pyclient.mjs`) gives what the command line gives: a picture and a folder of three frames at `--fps 2` rendered through it and by a separate `uv run sensorium render` have the same bytes, a render after another render is the render of a process of its own, the same request twice gets the same answer and leaves no class patched, a failure is worded as the command words it, and the helper ends when its input closes. It uses no browser. |
| `tests/test_progress.py` | `docs/PROGRESS.json` holds its shape and names only orders that exist. |
| `tests/test_rules.py` | No file holds a home-folder path, a computer's name, an email address, a session's identifier or a dose. |
| `tests/test_file_sizes.py` | No file in the repository (tracked, or new and not ignored) is over 400,000 bytes unless it is on the list in `tests/large_files.json`, a file on the list is still there and has not grown, and the message for a new large file says to make a sheet a JPEG under the limit or the picture smaller. |
| `tests/test_readme.py` | The README's pictures exist, are under a megabyte and have words for someone who cannot see them, the grid of effects is a JPEG under 400,000 bytes, every file it links exists, it still says the output is an approximation that nobody has rated and that changing sound is built, and `tools/readme_pictures.py` makes the same bytes twice. |

`out/` is ignored by git: put inputs and renders there.

## Checks

- `uv run pytest` passes before every commit.
- **CI is the inspection.** Every push to a branch runs the `tests` workflow on a clean runner: the whole suite
  and the browser tests, except that a branch whose changes since it left `main` are all documents (paths under
  `docs/` but `docs/images/`, Markdown files at the top, `LICENSE`, `LICENSE-DOCS.md`) runs only the tests that read documents
  (`.github/workflows/test.yml`). A push to `main` is judged against the push before it. A push to
  `main` runs "Deploy to GitHub Pages", which runs the same tests and publishes the page only if they pass.
  After a push, read the run on the head commit yourself, its conclusion and its head SHA. After a push to
  `main`, open the published page as well: <https://neb882.github.io/sensorium/>. [A local pass says nothing about a fresh
  checkout, and the hashes on record are only known to hold on the machines that have run them.]
- Check a new test by breaking the code it covers, where the test guards flashing, loudness, intensity 0 or
  repeatability (the owner's word of 2026-12-02; before it, every new test): the break must fail it. Run such checks with
  `PYTHONDONTWRITEBYTECODE=1` set. [Python keeps a compiled copy of each file and trusts it while the file's
  size and its time to the second are unchanged. A break of the same length, restored within the second, left
  the broken copy in use: on 2026-12-01 a full run then showed three failures in code that was right.]
- A commit follows a passing run in the same command, joined so that a failing run stops it.
- A hash in `tests/golden/` changes only in a commit that says why, after the new frames were looked at.
  [A hash that moves means pixels moved.]
- GitHub Actions versions are looked up, not remembered (`git ls-remote --tags
  https://github.com/actions/<name>`).

## Hard rules

Most rules give their reason in brackets, so a rule can be dropped once its reason no longer holds.

- **Check what is decided before building.** `docs/PROGRESS.json`, `decisions_in_force`, lists what is decided
  and `open_questions` what is not. The hardware and who rates are open. Ask
  instead of assuming.
- **Do not claim accuracy the project cannot back.** Describe output as an approximation until a rating
  method exists. [Every source is a subjective report. There is nothing to measure against.]
- **No dosing or usage content.** Intensity may be tied to named dose ranges in words (threshold, light,
  common, strong, heavy), each with its source. It is never a milligram figure or any other amount, and no
  document says how to take anything. [The tool shows what an effect looks like. It is not a guide to taking
  anything. The owner chose named ranges on 2026-12-01, "as long as they're accurate".]
- **Flicker and strobe effects get a photosensitivity guard** (a warning, and a cap or an opt-in) before
  anyone watches their output. [They can trigger seizures.]
- **No render reaches a person before its flashing has been counted** over the whole clip at its final frame
  rate. Every clip `sensorium render` writes (a video or a folder of frames) is counted as it is written, and one
  that the effects made flash over the limit (a block flashing more than 3 times in a second, with a worst block
  higher than the input's, or a quarter of the blocks or more doing so, a larger share than the input's) is kept as
  `NAME.flashing` and not written under the name asked for, unless the caller gave `--allow-flicker`. A folder of
  frames is written only to a new or empty folder, so that it holds no frame that was not counted. `uv run sensorium flash` counts any other clip. Not held: a clip made by the library
  without the command line is not counted unless its maker counts it, the page counts flashing as it draws and
  softens what it draws when a block nears the limit (WB-09, WB-10, `web/README.md`, "The flash guard") but does not
  count a clip whole before it is shown, does not look for saturated red, does not act on a paused frame or a
  still, and cannot save a video yet (not built yet), and an effect that makes a flash of the input larger without raising the worst block's count is not caught.
  [An effect that is not meant to flash can still do it: the grain did at its coarsest, before it was capped.]
- **Sound gets a loudness guard** (a cap on how loud the output can get) before anyone listens to processed
  sound. [High ringing tones and bursts of loud static can hurt hearing, as flashing can trigger seizures. The
  reference videos' sound has both.]
- **Effect names follow the Effect Index** (effectindex.com), so the code, the profiles and the documents
  share one vocabulary. Where the Index has no entry for something the references show (grain, a dark edge
  round the frame, blinks), the effect takes a plain name, is marked `index_entry = False`, and says what it
  is built to. [The owner left this to the orchestrator on 2026-12-01. The deliriant references rest on such
  things.] Its text is not copied here: link to the entry and describe it in our own words.
  [Its content is under CC BY-NC-SA 4.0, and copied text would bring that licence's terms with it.]
- **Renders are repeatable.** The same frames, profile, intensity, seed and frame rate give the same pixels.
  An effect takes random numbers only from the stream the renderer gives it. [The hashes on record depend on
  it.]
- **Intensity 0 is the input unchanged,** for every profile. [It is the one render whose right answer is
  known.]
- **The page is the primary interface, and the Python renderer is the reference.** Each effect is settled in
  Python first, with its tests and hashes. The page's version is checked against the Python render of the same
  picture. [The owner chose a page on 2026-12-01. Graphics cards do not give the same pixels as one another,
  so only the Python path can be held to exact hashes.]
- **Everything under `web/` runs in a browser from a subfolder:** relative URLs only, no build step, no
  framework, no script or font from another site. What a visitor loads into the page stays on their device.
  [GitHub Pages serves the folder as it is. People will put their own pictures and videos into the page.]
- **Profiles are data, not code.** A substance is a file over shared effect primitives. [A profile can then
  be tuned and reviewed without touching the renderer.]
- **Other artists' replications are never committed** without their permission and credit. They may be linked.
  [They are someone else's work, and a public repository distributes what it holds.]
- **Test inputs and committed frames are synthetic or freely licensed,** with the source and licence noted
  beside them, and show no people. [The repository is public and its history keeps everything.]
- **No personal details:** no names, emails, usernames (the repository's own address aside), computer names or
  home-folder paths. The person the project belongs to is "the owner". [The repository is public and its
  history keeps everything.]
- **`main` is merged locally and pushed,** never with GitHub's merge button or API. [GitHub signs such a merge
  with the owner's account email.]
- **Every fix comes with a test that fails without it.**
- **Nothing here conflicts with GitHub's policies.** The owner asked for this on 2026-12-01, and the
  repository was checked that day against the Acceptable Use Policies, the terms for Pages and Actions and the
  limits on file size, as they read then. No conflict was found. What keeps it so:
  - Nothing unlawful or that promotes it: the tool shows what an effect looks like, and no file says how to
    take anything or how much (the rule above, and `tests/test_rules.py`).
  - No health claim: output is called an approximation that nobody has rated, in the README and on the page
    itself. [Their rule on misinformation weighs clear disclaimers and cited sources.]
  - Nobody else's work: no reference video, frame or sound, and no copied text beyond short marked
    quotations with their source. Videos are linked and their makers credited as the videos credit them.
  - No private details of anyone, and no secrets.
  - The page is a static showcase of the project. It sells nothing, collects nothing and sends nothing
    anywhere. Actions only test and publish this project.
  - Every file is far below 50 MiB and the repository far below 1 GB. The largest file is
    `docs/reports/GP-01/photo-1920x1080-steps30-inception4e-at-960x540.png`, 1,328,303 bytes, and a file over
    400,000 bytes must be on the list in `tests/large_files.json` (`tests/test_file_sizes.py`).
  Read the policies again before adding anything of a new kind: sound or pictures made by others, pictures of
  people, anything that takes payment, or anything that gathers what visitors do.

Three rules ("No personal details", "`main` is merged locally" and "Every fix comes with a test") are carried over from the owner's other repositories and wait
for the owner's confirmation here (`docs/PROGRESS.json`, `open_questions`).

## Writing the documents

- Plain words. Say what a thing does to the picture. One statement a sentence.
- Every figure and every claim about an effect carries its standing where it first appears: described (in the
  Effect Index or a cited report), matched (a rater tuned it against their own experience), rated (blind
  ratings), guessed, or not built yet.
- Nothing that is not built is promised without "not built yet".
- No em-dash chains and no arrows in prose. Tables for facts with columns, lists for lists, sentences for the
  rest.
- Headings that say what the section is.

## Usage

`.claude/mods/usage-meter/` is a Claude Code mod that shows the plan's 5-hour and weekly usage and gives the
session a tool, `mcp__usage-meter__usage`. It is the owner's, copied unchanged from their fitbash repository.
Its README says how to install it in a new session: a mod is not loaded from the repository.

- Install it at the start of a session, and read the meter before starting agents or any other heavy run.
  Size the work to what is left.
- Never draw on usage credits. [They are the owner's money.]
- Keep the copy here the same as fitbash's: change one, copy it to the other.

## How work is run

`docs/PIPELINE.md` has the process. Its first section, "Working fast", is the owner's word of 2026-12-02 and
stands over the rest: the look first, short orders, effects built end to end with the page, and tests sized to
what a person would see. In short:

- State lives in the repository.
- The main session plans, writes the work orders, reads every diff, looks at every render and merges. It runs on
  Opus 5.5 and asks an adviser on Fable 5.2 (`sn-adviser`) for judgment on hard questions only. Builders on a
  smaller model write the code, one order each (`.claude/agents/`).
- The main session builds three things itself: the foundation (the renderer's skeleton, the profile format,
  the test rig and CI), the generative effects until their checks can be written down, and any change smaller
  than its order.
- Nothing that changes pixels merges before the main session has opened the rendered frames and compared them
  with the effect's written description.
- A worker on the owner's computer measures what needs the graphics card.
- No agent's opinion counts as evidence that a replication is plausible.
