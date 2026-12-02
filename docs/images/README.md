# The pictures in the README

Four of the five pictures here are made by the project's own code, from one photograph. The fifth is that
photograph.

## The photograph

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

## The pictures made from it

| File | What it shows | Made by |
|---|---|---|
| `effects.jpg` | The photograph unaltered, then through each effect that changes a still picture, one tile each, with the effect's name and the setting used under it. | `uv run python tools/readme_pictures.py` |
| `profile.png` | The photograph through `web/profiles/ketamine.json` at intensity 0, 0.5 and 1. | `uv run python tools/readme_pictures.py` |
| `page.png` | The page at 1280 by 800 with the photograph chosen, the effect `chromatic-aberration` picked and its `spread` slider moved. | `node tools/readme_screenshots.mjs` |
| `phone.png` | The same at 390 by 844. | `node tools/readme_screenshots.mjs` |

The renders use seed 0, so the first script gives the same bytes each time it is run. The second photographs the
page in a browser and is not held to the same bytes. Each picture is a PNG under 1 MB. The two that the first
script writes are reduced to 256 colours, with a fixed palette and no dithering, to stay under that.

Every picture is an approximation that nobody has rated. The settings in `effects.jpg` were chosen only to be
plain to see at the size of a tile.
