# Measurement scripts

Scripts the orchestrator used to measure the reference videos (`docs/REFERENCES.md`, "What was measured from
the files"). They are not part of the `sensorium` package and have no tests, apart from `sound_try.py`. They need `ffmpeg` and NumPy. `dream_try.py`, `dream_clip.py` and `dream_channels.py` need PyTorch, and `dream_clip.py` needs OpenCV as well (`opencv-python-headless`), in an environment of their own, not the project's.

| Script | What it writes |
|---|---|
| `frame_stats.py VIDEO OUT.npz` | For every frame: luminance, colourfulness, sharpness and the change from the frame before. |
| `warp_pair.py FRAMES.gray W H LAG FIRST LAST STEP OUT.npz` | How far each patch of an altered frame has moved from the same frame of the unaltered footage, for footage that a video shows twice. |
| `warp_fine.py UNALTERED.gray ALTERED.gray OUT.npz` | The same for one pair of full-size frames, on a finer grid. |
| `dream_try.py PICTURE OUT_PREFIX` | A try of DeepDream at chosen layers, with the seconds each took and a hash of the pixels. It needs PyTorch, which sensorium does not, and is for measuring a machine (`docs/work-orders/GP-01-the-card-and-a-first-dream.md`). `--smallest` is the height of the coarsest size, `--repeatable` sets PyTorch's deterministic switches, `--weights-dir` keeps the weights out of the user's cache. `--network` picks one of five networks (`--list-layers` prints a network's layers; the script's text says where each one's weights come from and the licence its makers state), `--channels 12,40,77` pushes only those channels of the layer, and `--guide PICTURE` pushes toward the guide's features (`docs/reports/TL-02.md`). |
| `dream_clip.py FRAMES_IN FRAMES_OUT --layer NAME` | A folder of PNG frames dreamed, with the last frame's dream carried along the picture's movement (Farneback flow) so that the dream holds still, or with `--no-carry` each on its own. `--later-steps` sets the steps of every frame after the first. `--mix S` (0 to 1, default 1) mixes each dreamed frame with the input in linear light (at 0 the input frames are copied unchanged byte for byte); `--fps N` (default 24), `--rise SECONDS` (smooth-step climb from 0 to `--mix`) and `--swell PERIOD,DEPTH` (sine swell every PERIOD seconds, min 2 s) shape the share over time via `dream_mix.py`; `--guide-size H` resizes `--guide` to H of the frame's height. Prints each frame's seconds and hash, then how much the clip boils and how much it still dreams. It needs PyTorch and OpenCV, and `dream_try.py` and `dream_mix.py` beside it. Its text says each step of the arithmetic (`docs/reports/TL-01.md`). |
| `dream_mix.py` | Pure-NumPy mix weights (`weights`, `parse_swell`), linear-light blending (`mix_linear`) and guide sizing (`guide_dimensions`) used by `dream_clip.py`, separated so `tests/test_dream_mix.py` runs without PyTorch or OpenCV. |
| `dream_channels.py NETWORK LAYER OUT.png` | A sheet of small tiles, one a channel of the layer, each made by pushing that one channel on the same grey picture with a little seeded noise, labelled with the channel's number. It is how channels that draw something recognisable are found, to give to `--channels`. `--first` and `--count` pick the channels. Repeatable: the same options give the same file. It needs PyTorch and torchvision, and `dream_try.py` beside it. |
| `clip_steadiness.py FRAMES_IN FRAMES_OUT` | For any pair of frame folders: how much the output boils (the change between output frames beyond the change between input frames) and how much it still dreams (output against input), in levels, with the second for each third of the clip. It needs only NumPy and Pillow, and `dream_clip.py` prints the same figures. |
| `make_test_clip.py PICTURE OUT_FOLDER` | Frames of a slow slide and enlargement across one still picture, for trying `dream_clip.py`. It needs only NumPy and Pillow. |
| `spectrum.py FILE OUT.png [SECONDS]` | A picture of a file's sound for a report: the first channel's spectrum, time left to right and frequency bottom to top up to half the sample rate, louder as lighter over 90 dB, with 1, 2, 4 and 8 kHz marked (`docs/reports/AU-03.md`). Nobody listens to the sound. It needs `ffmpeg`, NumPy and Pillow, and is run as `uv run python tools/spectrum.py` so that it can read the file with `sensorium.io`. |
| `sound_try.py IN -o OUT.wav` | The second model's chain of plain sound steps (narrowing, a hollow ring, a distant room, a roll-off and a drop in level), with the defaults it matched by ear to the first reference video's ketamine sound (`docs/exchange/014-build-the-ketamine-sound-by-ear.reply.md`; matched by one model's ear and its measures, not rated). Every result goes through the loudness guard, and only a 16-bit WAV is written, so that no encoder touches the sound after the guard. It is held by `tests/test_sound_try.py`. Run it as `uv run python tools/sound_try.py`. |
| `people_sheets.mjs LIBRARY THREE [OUT]` | The pictures of ordinary people in `web/scenes/people/`, drawn from the Rocketbox library's figures and movements in Playwright's Chromium, and the table of where each frame lies in `web/lib/people.js` (FX-93). It needs a clone of the library and the npm package `three`, both outside the repository; its first lines say how to get them. It takes about half a minute. |
| `thing_sheets.mjs MODELS THREE [OUT]` | The pictures of ordinary things in `web/scenes/things/`, drawn from Poly Haven's models in Playwright's Chromium, and the rows of the table `THINGS` in `web/lib/things.js`, which it prints (FX-99). It needs the models and the npm package `three`, both outside the repository; its first lines say how they are laid out. It takes about a minute. |
| `make_guides.py OUT_FOLDER [--size 224] [--colour]` | Six square pictures made in code for `dream_try.py --guide` to push a dream toward: a honeycomb lattice, a chessboard, a cobweb, a tunnel of rings, a spiral and stripes, in grey or with the hue turning across them. Every figure in them is guessed. It needs only NumPy and Pillow and writes the same bytes each time. |

Flashing is counted by the command `uv run sensorium flash PATH [--fps N]` (`sensorium/flash.py`), which replaced the two scripts that counted it before. It is a first try. `sensorium render` counts each clip it writes, prints the count and warns over the limit; the clip keeps the name asked for. A clip made by the library alone is not counted. The page counts as it draws (`docs/page/flashing.md`).

## What a frame costs

`node tools/count_reads.mjs PICTURE --profile web/profiles/lsd-draft.json` says how many times one frame of a profile reads its
textures for each pixel, by effect and by shader. The count is exact and the same on every machine, so it says what a change saves
where no graphics card is at hand. It does not say how fast a real card is. `--level`, `--size` and `--seconds` choose the frame,
and `--time yes` gives milliseconds in its place, of use only to compare two effects on the same machine.

## The README's pictures

Two scripts make the pictures in `README.md`, from the moss photograph and the forest frame in `docs/images/`, whose
sources and licences are in `docs/images/README.md`. Unlike the scripts above, they are held by a test,
`tests/test_readme.py`, and the first runs in the project's own environment.

| Script | What it writes |
|---|---|
| `readme_pictures.py [--out DIR]` | `effects.jpg`: the moss photograph, then through each effect that changes a still, one tile each, a JPEG under 400,000 bytes. Each effect's setting is in the table `SETTINGS` in the script, and an effect with no entry stops the script, so a new effect has to be given a setting. Run it as `uv run python tools/readme_pictures.py`. It gives the same bytes each time. |
| `readme_hero.py CUT.webm FRAMES_DIR` | `hero.webp`, the README's opening animation: a clip beside the same clip through a draft, from frames `page_clip.mjs` drew. The commands are at the top of the file |
| `readme_screenshots.mjs` | `profiles.jpg` (the forest frame through each profile in `web/profiles/index.json` at intensity 0, 0.25, 0.5, 0.75 and 1, drawn by the page's own API as the profiles are made) and `page.jpg` and `phone.jpg` (the page from this checkout at 1280 by 800 and 390 by 844, with "Reduce flashing" chosen, the forest frame chosen and the LSD draft at 0.75, its eyes held open), each a JPEG under 400,000 bytes. It uses the page tests' server and browser (`web/tests/support.mjs`), so it needs `npm ci` and `uv sync --locked` once. Run it as `node tools/readme_screenshots.mjs`, or with `page` after it for the two pictures of the page alone. |

## Every draft over a fixed set of scenes

`scenes.py` is a tool, not a test: `uv run python tools/scenes.py out/scenes` writes five pictures of 640 by 360 (the
moss photograph: lit, busy, no wall; the forest frame: lit, open, a sky; the forest at 0.15 of its light; the moss at
0.04 of its light; and a lit room drawn in code, with a flat wall) and a `jobs.json`, and
`node tools/fx48_look.mjs out/scenes/jobs.json out/scenes/sheet.jpg` draws every profile the page lists over each of
them, one row a profile. `--intensity` and `--seconds` set what is drawn. Look at the sheet after a draft or one of
its effects changes: a draft tuned over one scene can draw nothing over another, as the deliriant draft did over a
scene with no wall (2026-12-06). The pictures come from `docs/images/` and from code, and no file from outside.

## The picture a shared link shows

`node tools/share_card.mjs` draws `web/share.jpg`, 1200 by 630: the opening scene in six strips, as it is and through each draft. Run it
after a change to a draft that a person would see, and look at it.

## Drafts side by side

`node tools/compare.mjs OUT.jpg --pictures web/scenes/room.jpg,web/scenes/hillside.jpg --profiles input,web/profiles/lsd-draft.json,out/trial.json`
draws a sheet with a column a profile and a row a picture. `--levels`, `--seconds` and `--versions` take lists and add rows, and
`--eyes shut` draws what is behind closed eyes. It is for a trial beside the draft it would change, and for looking at a draft's
versions. It writes nothing but the sheet and its tiles.

## How much a draft changes the scenes' sound

`node tools/scene_sounds.mjs` prints, for each draft at 0.5 and 1, how far it moves the sound of each of the page's own scenes, in dB by third
of an octave and 0.1 second (AU-25). `--wav out/DIR` also writes the scenes' sounds as WAV files, to draw or to listen to.

## Clips drawn in the page

`page_clip.mjs` is a tool, not a test: `node tools/page_clip.mjs --profile web/profiles/dmt-draft.json --video out/in.mp4
--intensity 1 --rise 10 --fall 10 --seconds 30 --out out/dmt-1.mp4` draws a clip through a profile with the page's own "Save video"
path (`web/lib/save-video.js`, the sound list on and levelled, as the page saves by default) in the pre-installed Chromium.
`--rise` and `--fall` are the come-up and the come-down in seconds (WB-38), over the clip once, as a saved video's are.
It takes each frame as the page draws it, before the page's VP8 encoder, and the sound as the page writes it, before its
Opus encoder, and encodes each once with ffmpeg into an MP4 (H.264 and AAC) at the video's own size (`--height` scales the
input first, for a quicker draw). [The page's own WebM puts flat patches on smooth dim surfaces, `docs/reports/DR-05.md`.]
It is how a clip of a profile that names a prototype is made, since `sensorium render` refuses one. It keeps the cut input
as `OUT.input.webm` and prints the counts of `uv run sensorium flash` and `uv run sensorium loudness --against` that input,
with and without `--level`. It needs `npm ci`, `uv sync --locked` and ffmpeg with libx264, libvpx-vp9 and libopus.

`--max-mb N` (TL-05) writes a file under N million bytes, sound included, for a clip that has to be sent: the page's detailed
pictures make large files at CRF 12 (30 seconds of the DMT draft at 960 by 540 was 143 MB). With it the draw's ffmpeg writes
only the PNG frames, into `--frames DIR` if given and otherwise into a folder beside the output that is removed at the end,
so no CRF 12 file is made. The sound is encoded first (AAC, 256 kb/s), then the picture is encoded from the frames with
x264 in two passes at the bit rate the clip's length, the sound's size and a reserve of about 2 percent for the container
leave. If the file is still over, the second pass runs again at a lower rate, with no new draw. The pass log is written
beside the output and removed. The flash count and the loudness figures are of the file written. Without the flag nothing
changes. The quality it gives is whatever the rate allows: a busy picture under a small budget is soft and blocky.

## A sweep of a profile's slider

`sweep.mjs` is a tool for looking, not a test: `node tools/sweep.mjs dmt-draft lsd-draft` draws each profile through the page at
21 intensities, 0 to 1 in steps of 0.05, on `docs/images/forest.png` at 2 seconds, with a sheet of the pictures
(`out/sweep/NAME.jpg`, seven to a row) and `out/sweep/sweep.json`. A profile is a name in `web/profiles/` or a path to a
profile file. Options: `--picture FILE`, `--seconds S`, `--steps N` (the sheet has as many rows as N + 1 pictures need) and
`--out DIR`. It prints two rows, in levels (the mean over pixels and colour channels of the absolute difference): the change
from the step before, and the distance from the input. It measures a still, so what an effect does over time it does not see.
It takes about 35 seconds for the five drafts in software.

Under the rows it prints marks, a step being named by the intensity it ends at, or `no marks`:

| Mark | Rule |
|---|---|
| `back` | the distance from the input falls by more than 1 level in one step |
| `flat` | over three steps in a row the distance from the input ends within 1 level of where it began, and none of the three is a `back`; overlapping windows print as one run |
| `jump` | a step's change is more than 2.5 times the median of the profile's step changes |

Every figure in the three rules is a guess: a first try at what a fault looks like in the rows, not rated against anything.
A profile that is meant to jump (a sudden change of kind) will be marked all the same. It ends with status 0 whatever it
marks, and with status 2 if a profile or the picture cannot be read. Run it after every change to a draft. It needs `npm ci`
and `uv sync --locked`.

## The page's previews

`page_previews.mjs` draws the small pictures on the page's substance buttons (`web/profiles/previews/`), over the hillside the page opens on: run it as
`node tools/page_previews.mjs`, or with the names of the drafts to draw again, after a change to a draft that a person would
see at that size, and look at them. `first` draws `web/first.jpg`, the picture on show until the page draws its own. It needs `npm ci`. `tests/test_web_manifest.py` holds that each listed draft has one.

## A first visit

`first_visit.mjs` does two things. `node tools/first_visit.mjs --modules` writes the list of modules in `web/first.js`, which a browser asks
for at once: run it after a module is added or taken away. `tests/first-paint.test.mjs` fails until then. Without `--modules` it measures how long a first
visit waits for the flash notice and for a picture, on a line of 1.6 Mbit a second and 150 ms, over HTTP/2 with gzip. `--web FOLDER` measures another copy
of `web/`, and `--shots FOLDER` saves the page as it is first seen and once it can act. It needs `npm ci` and `openssl`.

## The page's icon

`page_icons.mjs` writes `web/icon-32.png` and `web/apple-touch-icon.png` from `web/icon.svg` in the pre-installed Chromium,
through Playwright: run it as `node tools/page_icons.mjs` after a change to the SVG. The 32-pixel one keeps the SVG's
rounded corners clear; the 180-pixel one, for a phone's home screen, fills them in the page's ground colour, since the
phone rounds the corners itself. It needs `npm ci`. `web/tests/ui.test.mjs` holds the icons' links and sizes.

## ffmpeg on CI

`install_ffmpeg.sh FOLDER` installs ffmpeg on a GitHub runner for the jobs of
`.github/workflows/whole.yml` that need it (`.github/actions/setup/action.yml`). With packages in FOLDER it installs them from there and does not read the runner's package
mirror; without, it reads the mirror and copies ffmpeg's packages into FOLDER. The workflow keeps FOLDER in GitHub's
cache, one copy for each image of the runner, because the mirror took over 20 minutes on 2026-12-04. It is held by
`tests/test_ci.py`.

## What CI runs

`ci_passed.py` and `ci_shards.py` make the decisions of `.github/workflows/test.yml` and `whole.yml` (HK-31), so that they have
tests: `tests/test_ci_passed.py`, `tests/test_ci_shards.py`. Both need only Python's standard library.

- `ci_passed.py`: code that passed is not tested again. A run whose tests all passed leaves an artifact named after a digest
  of the tree without its documents, kept 30 days, and the next run asks GitHub for it. It also says what a document is, and
  which files are the rating page's own.
- `ci_shards.py`: which browser test files a job runs. A shard is made from the seconds each file took before, in
  `ci_seconds.json`. A file that judges the page against a clock goes on the list `ALONE` there and runs with nothing beside
  it. `python3 tools/ci_shards.py show browser 8` prints the shards.
- `ci_seconds.mjs`: the reporter that writes each file's seconds into the log of a run.

To write the seconds again, when the shards of a run end far apart: `gh run view RUN --log > out/ci.log`, then
`python3 tools/ci_shards.py record out/ci.log`. Given the logs of three or four runs, it keeps the middle time of each file: GitHub's
machines differ by twice. A run that skipped its tests has none to read. The first record was worked
out from run 51158556301 (2026-12-22), whose log gave each test's time and not its file, so a file's figure there may be off
by a neighbour's.

## Landing a branch on `main`

`land.sh MESSAGE_FILE` does what `CLAUDE.md` asks of a merge into `main`, from the working branch: every test,
a push, a merge commit made here with the message in the file, a push of `main`, and the working branch
brought level again. It stops at the first step that fails and says which branch it stopped on. It does not
read the CI runs or open the published page: those stay with whoever ran it.

## Counting the rating files handed in

`count_ratings.py` (WB-43) counts the files raters save in the rating page and hand to the owner: `uv run python
tools/count_ratings.py [FOLDER]`, from the repository's root. FOLDER is `out/ratings/` when none is given (git ignores
it; a ratings file is never committed, and `tests/test_rules.py` refuses one). It reads every `.json` file directly in the
folder, in the order of the names, of format 1 (one substance), format 2 (a list of sets, some skipped or not reached) and format 3 (the same, with picks).
`--sets FOLDER` names a folder of older set files, beside `web/rate/sets/`; a set's file is used only when its `name` and
the sha256 of its bytes are the file's `set` and `set_sha256`. For each set it prints the sittings (a skipped or not-reached
set is counted apart), for each comparison how many sittings chose `a`, chose `b`, saw no difference or gave no vote, and the
exact two-sided sign test where it is under 0.05. The rule for one vote a comparison a sitting is at the top of the tool.
For a set of the drafts together (WB-74) it prints how often each draft was picked and the strengths, then all substances together
against bars fixed beforehand, for raters new to the main page and for the others (`docs/RATING.md`, "Of picks"). The line for
"my own memory" alone says when it is not to be committed, and `--json` then leaves it out. Lines that name a file by its place are
not to be committed either. Under 3 files it gives no word. `--json` holds only what 5 files or more alike have said, and is what may be
committed. `--sets FOLDER` may be given more than once, beside `web/rate/sets/`, which is always read.
A file it cannot count is set aside with a line that names it only by its place ("file 3 of 7"). It never prints a label,
a sitting string, a file's name or a comment, except `--comments`, which prints the comments for reading on your own screen and
is never to be committed. `--json FILE` writes the counts, with none of those. Sittings are counted, not people. A split of
a count by `basis` is shown only where every non-empty cell of it holds 5 sittings or more.
