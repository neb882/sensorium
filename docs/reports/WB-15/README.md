# The pictures of WB-15

Each picture here is a frame of the page's test video, alone or through `web/profiles/ketamine.json` at 0.5 (the page beside
the Python). `web/tests/make_test_clip_frames.mjs` made them. They show a photograph of moss beside a path in a spruce wood
and a yellow disc that the page paints over it. They show no people.

The photograph is not the project's own work:

| What | Value |
|---|---|
| Title | Path through moss into Gullmarsskogen ravine |
| Author, as the Commons page gives it | W.carter ("Own work") |
| Source address | <https://commons.wikimedia.org/wiki/File:Path_through_moss_into_Gullmarsskogen_ravine.jpg> |
| Licence | CC0 1.0, <http://creativecommons.org/publicdomain/zero/1.0/> |

The frames are made from `web/photo.png`: `docs/images/source.png` (640 by 360; `docs/images/README.md` says how that was cut
from the original) resized with Pillow to 512 by 288 with `Image.LANCZOS` and saved with `optimize=True, icc_profile=None`
(`web/tests/photo_resize.py`). The test video is 640 by 360, read from it between pixels. The pictures here are JPEG at
quality 85, so their pixels are near the page's and the Python's and not the same bytes. The renders are approximations that
nobody has rated.
