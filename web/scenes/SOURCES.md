# Where the page's scenes come from

A visitor can start from three scenes without a file of their own (WB-60). Each is one picture that the page moves slowly
(`lib/test-clip.js`). The moss path is `photo.png`, whose source is in `web/README.md`, "Files". The other two are here, and
every visit opens on the hillside. No person is in either of these. Each item's page was read when its video was fetched: both on 2026-12-04.

| File | Source | Licence, as the page states it | What was done |
|---|---|---|---|
| `room.jpg` | A National Park Service video of a guest room at the Eisenhower National Historic Site, <https://archive.org/details/nps-video-eise-red-guest-room> | The public-domain mark, <https://creativecommons.org/publicdomain/mark/1.0/>, with "No U.S. copyright. Federal NPS staff work (17 U.S.C. sec. 105)" | The frame at 45 seconds, resized to 896 by 504, JPEG |
| `hillside.jpg` | A drone flight over a burnt hillside, <https://archive.org/details/postfire15years> | CC0 1.0, <http://creativecommons.org/publicdomain/zero/1.0/> | The frame at 4 seconds, resized to 896 by 504, JPEG |

Both by `ffmpeg -ss SECONDS -i VIDEO -frames:v 1 -vf scale=896:504:flags=lanczos`, then saved with Pillow at quality 88.

## The places behind closed eyes

`dream/` holds eight photographs of ordinary places that `effects/internal-hallucination.js` draws behind closed eyes on the
deliriants (FX-91). They are 896 by 504, JPEG, each under 120,000 bytes, with no person in them and no name or sign that can be
read. Every one was cropped to 16 by 9 and resized with Pillow's Lanczos filter; what else was done is in the table. "Painted out"
means filled from the pixels round it.

How the licences were read: each photograph's own page was fetched by a program (curl) on 2026-12-24, and the text of what came back
was read. No page was looked at in a browser. Every page answered, with status 200. The five from StockSnap were fetched twice that
day, the second time to check. Beside the download button each page of theirs says "CC0", and at its foot "Beautiful, high-resolution
stock photos. Free to use under the Creative Commons CC0 license. No attribution required." The site's licence page,
<https://stocksnap.io/license>, says that "every single image on StockSnap are governed exclusively by the generous terms of the
Creative Commons CC0 license". That is the site's word for what its contributors gave it. The makers' own pages were not asked. The project's
owner opened the licence page in a browser on the same day: it is headed "StockSnap's CC0 License".

| File | Source | Maker, as the page names them | Licence, as the page states it | What else was done |
|---|---|---|---|---|
| `living-room.jpg` | "Room Interior", <https://stocksnap.io/photo/room-interior-WKMVXACB6C> | Travel Adventures | CC0 | Nothing |
| `corridor.jpg` | "Hardwood Floor", <https://stocksnap.io/photo/hardwood-floor-14914FC182> | Jay Mantri | CC0 | Nothing |
| `stairs.jpg` | "Just a stairwell.", <https://flic.kr/p/e8bWAm> | maggie jones. | Public Domain Mark 1.0, <https://creativecommons.org/publicdomain/mark/1.0/> | Nothing |
| `kitchen.jpg` | "Fridge & stove", <https://flic.kr/p/bqqqZh> | Kim Siever | Public Domain Mark 1.0, <https://creativecommons.org/publicdomain/mark/1.0/> | A sticker on the door and a maker's badge painted out |
| `waiting-room.jpg` | "Doctor office waiting room", <https://commons.wikimedia.org/wiki/File:Doctor_office_waiting_room.jpg> | Kurt Kaiser ("Own work") | CC0 1.0, <https://creativecommons.org/publicdomain/zero/1.0/> | Cropped at the sides: a second picture hung at the right. The picture on the wall is a print of a painting by Claude Monet, who died in 1926 |
| `street.jpg` | "Architecture Building", <https://stocksnap.io/photo/architecture-building-7Y551NFMHW> | Christian Vasile | CC0 | Two number plates, a car's name and words on the road painted out; the kerb at the right, lost with the words, made again from the kerb at the left |
| `shop.jpg` | "Vegetable Stall", <https://stocksnap.io/photo/vegetable-stall-KZ19NV9MVY> | Bruce Mars | CC0 | Cropped below the house number |
| `car-park.jpg` | "Parking garage Parking spaces", <https://stocksnap.io/photo/parkinggarage-parkingspaces-8U9IMYL2CQ> | Jay Mantri | CC0 | Cropped above the words on the floor; the words on two pillars and a number painted out, and the wall of the left pillar made whole from what is beside it |

## The people

`people/` holds the ordinary people that `apparitions` and `internal-hallucination` set in a scene (FX-93): six adults, each walking and
standing, and two of them seated. They are rendered figures. No picture of a real person is in any of them. The source was read on 2026-12-24.

| Files | Source | Licence | What was done |
|---|---|---|---|
| `people/*.webp` | The Microsoft Rocketbox avatar library, <https://github.com/microsoft/Microsoft-Rocketbox>: `Male_Adult_02`, `12` and `14`, `Female_Adult_01`, `14` and `17`, and its walking, standing and sitting movements | MIT, copyright 2020 Microsoft; the text is in `people/LICENSE.txt` | Drawn by `tools/people_sheets.mjs`: colour without light, cover, the way each point faces and how far it moves to the next frame, as WebP at quality 0.75. Some clothes of each are dyed another colour there. `web/tests/parts/*.png` are masks of the same figures, of where their skin is |
