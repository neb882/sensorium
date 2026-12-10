# The pictures in the README

All but two of the 9 pictures here are made by the project's own code, from a freely licensed photograph, a freely
licensed video and scenes drawn in code. The other two are the photograph and one frame of the video.

## The moss photograph

`source.png` is a 640 by 360 copy of a freely licensed photograph. It shows mounds of bright green moss beside a
path of brown needles in a spruce wood, with one trunk at the top left. It shows no people.

| What | Value |
|---|---|
| Title | Path through moss into Gullmarsskogen ravine |
| Source address | <https://commons.wikimedia.org/wiki/File:Path_through_moss_into_Gullmarsskogen_ravine.jpg> |
| Author, as the page gives it | W.carter ("Own work") |
| Licence | CC0 1.0, <http://creativecommons.org/publicdomain/zero/1.0/> |
| Read | 2026-12-01, through the Commons API (`docs/reports/GP-01.md`, "The pictures used") |

The original is 4391 by 2589. The copy was cut to 16 by 9 about its middle and resized with Lanczos
(`docs/reports/GP-01.md` says how). `source.png` is the same file as `docs/reports/GP-01/photo-640x360.png`.

## The forest frame

`forest.png` is one frame of a freely licensed video, at 640 by 360. It shows a burnt hillside with dead, bare trunks
standing and fallen, green young trees at the left and a cloudy sky. It shows no people.

| What | Value |
|---|---|
| Title | Aerial View of Kelowna Mountain Forests in Early Winter 15 Years after the fire |
| Source address | <https://archive.org/details/postfire15years> |
| Author, as the page gives it | not given |
| File | `postfire2.webm` (<https://archive.org/download/postfire15years/postfire2.webm>), 1920 by 1080, a drone flight of 30 seconds |
| Licence | CC0 1.0, <http://creativecommons.org/publicdomain/zero/1.0/>, as the item's page gives it |
| Read | 2026-12-04, through the Internet Archive's metadata (`https://archive.org/metadata/postfire15years`) |

The frame is the one at 8 seconds, scaled to 640 by 360 with Lanczos: `ffmpeg -ss 8 -i postfire2.webm -frames:v 1 -vf
scale=640:360:flags=lanczos -pix_fmt rgb24 forest.png`. One other part of the video is in the repository: the nine seconds from 4 seconds in, shrunk and at a quarter of its
frames, in the left pane of `hero.webp` (below).

## The pictures made from them

| File | What it shows | Made by |
|---|---|---|
| `effects.jpg` | The moss photograph unaltered, then through each effect that changes a still picture, one tile each, with the effect's name and the setting used under it. | `uv run python tools/readme_pictures.py` |
| `hero.webp` | An animation of 68 frames at 7.5 a second, 720 by 200, that loops: the nine seconds of the drone flight from 4 seconds in, on the left as they are and on the right through the LSD draft at intensity 1 with a come-up of 3 seconds and a come-down of 3, each pane 400 by 225 before the whole is shrunk to 720 wide, with a label in each. Counted for flashing as a folder of its own frames at 7.5 a second: 0.0 flashes in a second, within the limit. 918,216 bytes, on the list in `tests/large_files.json`. | The draft's frames by `node tools/page_clip.mjs --profile web/profiles/lsd-draft.json --video postfire2.webm --intensity 1 --rise 3 --fall 3 --start 4 --seconds 9 --height 360 --frames DIR --out lsd.mp4`, which draws them in the page and keeps the cut it drew from (`lsd.input.webm`). The two are put side by side with Pillow, every second frame, and written as an animated WebP with every frame whole (`quality=41, method=6, kmin=1, kmax=1`): with frames that keep parts of the one before, flat grey blocks stood in the sky. No script makes it in one step yet. |
| `profiles.jpg` | The forest frame through each profile in `web/profiles/index.json`, one row each: unaltered, then at intensity 0.25, 0.5, 0.75 and 1, drawn by the page's own API as the profiles are made (not with reduced flashing). | `node tools/readme_screenshots.mjs` |
| `page.jpg` | The page at 1280 by 800, with "Reduce flashing" chosen, the forest frame chosen as the picture and the LSD draft at intensity 0.75. | `node tools/readme_screenshots.mjs` |
| `phone.jpg` | The same at 390 by 844. | `node tools/readme_screenshots.mjs` |
| `wb-50-linger.jpg` | WB-50's look: the LSD draft at 0.75 over the `forest` and `room` scenes of `tools/scenes.py` (the forest frame above, and a room drawn in code), at 0, 0.4, 0.8, 1.2, 1.6 and 2 seconds after the lids of a clip's first blink begin to open. For each scene the page before WB-50 (the draft without `closed.linger`) is above and the draft with its `linger` of 1.5 seconds below. Each tile is a clip's frame drawn alone by the page's API (`clip`, `repeat: true`). | `uv run python tools/scenes.py out/scenes`, then `node tools/fx48_look.mjs` with a jobs file of those 24 tiles at a width of 320 |
| `fx-53-moving.jpg` | Apparitions that move (FX-53, redrawn for FX-54), on the room scene of `tools/scenes.py` at 960 by 540, `busy` 1. Rows 1 and 2 are whole frames shrunk to half. Row 1: a figure walking across the room (`cross` 1), 8 frames over one leg cycle, its arms swinging against its legs at 1.1 times their angle. Row 2: standing figures at rest, then at the peak of a lean, an arm swung out and a glide aside (`stir` 1; at `busy` 1 other standing figures are on screen too). Row 3: a pale spider scuttling (`scuttle` 1) from the dark floor up onto the lit wall over 3 seconds, 8 frames, each a crop of 240 by 135 around it at twice the size, labelled with the time; on the wall it is paler than the wall, by the light where it is drawn. The figures of the movement are from the second model's measurements of five works (reply 049) and its readings of this effect beside them (reply 050), guessed for the page; the shapes are guessed. | `node docs/reports/FX-54/find.mjs` (on the room scaled to 960 by 540), `docs/reports/FX-53/draw.mjs` and `docs/reports/FX-54/strip.py` (`docs/reports/FX-54.md`) |

The first script renders with seed 0, so it gives the same bytes each time it is run. The second draws in a browser, in
software, and is not held to the same bytes. Each made picture is a JPEG under 400,000 bytes.

Every picture is an approximation that nobody has rated. The settings in `effects.jpg` were chosen only to be plain to
see at the size of a tile.
