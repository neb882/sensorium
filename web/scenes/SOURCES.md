# Where the page's scenes come from

A visitor can start from three scenes without a file of their own (WB-60). Each is one picture that the page moves slowly
(`lib/test-clip.js`). The moss path is `photo.png`, whose source is in `web/README.md`, "Files". The other two are here, and
every visit opens on the hillside. No person is in any of them. Each item's page was read when its video was fetched: both on 2026-12-04.

| File | Source | Licence, as the page states it | What was done |
|---|---|---|---|
| `room.jpg` | A National Park Service video of a guest room at the Eisenhower National Historic Site, <https://archive.org/details/nps-video-eise-red-guest-room> | The public-domain mark, <https://creativecommons.org/publicdomain/mark/1.0/>, with "No U.S. copyright. Federal NPS staff work (17 U.S.C. sec. 105)" | The frame at 45 seconds, resized to 896 by 504, JPEG |
| `hillside.jpg` | A drone flight over a burnt hillside, <https://archive.org/details/postfire15years> | CC0 1.0, <http://creativecommons.org/publicdomain/zero/1.0/> | The frame at 4 seconds, resized to 896 by 504, JPEG |

Both by `ffmpeg -ss SECONDS -i VIDEO -frames:v 1 -vf scale=896:504:flags=lanczos`, then saved with Pillow at quality 88.
