# Where the page's scenes come from

A visitor can start from three scenes without a file of their own (WB-60). Each is one picture that the page moves slowly
(`lib/test-clip.js`). The moss path is `photo.png`, whose source is in `web/README.md`, "Files". The other two are here, and
every visit opens on the hillside. No person is in either of these. Each item's page was read when its video was fetched: both on 2026-12-04.

| File | Source | Licence, as the page states it | What was done |
|---|---|---|---|
| `room.jpg` | A National Park Service video of a guest room at the Eisenhower National Historic Site, <https://archive.org/details/nps-video-eise-red-guest-room> | The public-domain mark, <https://creativecommons.org/publicdomain/mark/1.0/>, with "No U.S. copyright. Federal NPS staff work (17 U.S.C. sec. 105)" | The frame at 45 seconds, resized to 896 by 504, JPEG |
| `hillside.jpg` | A drone flight over a burnt hillside, <https://archive.org/details/postfire15years> | CC0 1.0, <http://creativecommons.org/publicdomain/zero/1.0/> | The frame at 4 seconds, resized to 896 by 504, JPEG |

Both by `ffmpeg -ss SECONDS -i VIDEO -frames:v 1 -vf scale=896:504:flags=lanczos`, then saved with Pillow at quality 88.

## The people

`people/` holds the ordinary people that `apparitions` and `internal-hallucination` set in a scene (FX-93): six adults, each walking and
standing, and two of them seated. They are rendered figures. No picture of a real person is in any of them. The source was read on 2026-12-24.

| Files | Source | Licence | What was done |
|---|---|---|---|
| `people/*.webp` | The Microsoft Rocketbox avatar library, <https://github.com/microsoft/Microsoft-Rocketbox>: `Male_Adult_02`, `07` and `12`, `Female_Adult_07`, `14` and `15`, and its walking, standing and sitting movements | MIT, copyright 2020 Microsoft; the text is in `people/LICENSE.txt` | Drawn by `tools/people_sheets.mjs`: colour without light, cover, the way each point faces and how far it moves to the next frame, as WebP at quality 0.75 |
