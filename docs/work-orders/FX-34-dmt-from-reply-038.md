# FX-34: the DMT draft from reply 038, a feathered tunnel, and the page's dmt-draft

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast". For the sound and DMT lane.

**Branch:** the lane's own, from `ccr-3336c323-o8d9o0` at or after b49a10e (merge it into the lane first).

**Why.** Reply 038 (`docs/exchange/038-the-newest-drafts-eyes-and-ears.reply.md`, part 1) watched dmt-21 beside videos
16 and 1. Its three differences: the kaleidoscope's kept wedge points straight up (`angle` -90), so on an outdoor
clip the sky fills the frame and the scene shrinks to a dot; `recursion`'s nested copies show hard rectangular edges
that step round the frame; and the sound sits 17 dB under the input, with the whine gone above intensity 0.8.

## Do

1. **`recursion` gets a feathered edge** (Python first, then the page's `web/effects/recursion.js`, held to the Python as
   now): a new parameter, `feather` (0 to 1, default 0, so every hash on record holds), that fades each nested copy to
   nothing over that share of the way from its edge inward, with a rounded corner, so no copy's rectangle shows. New
   hashes for a test profile that sets it, after the look.
2. **`dmt-23`**: dmt-22 with, at intensity 1 (from 0.5 the curves run straight to these, below 0.5 as dmt-22):
   `scene-mirroring` `kaleido` 0.45 (was 0.85) and its `angle` set so the kept wedge holds the scene and not the sky
   (try 90 and 0 on the outdoor walk clip and on GP-11's drone clips, and pick the one that keeps the most of the scene
   in every clip; say which in the report); `recursion` `feather` 0.3 and `turn` 3 (was 6); `tinnitus` `whine` 0.2 at
   intensity 0.8 and 1 (was 0); `auditory-suppression` `quieting` 0.55 at 1 (was 0.8). Its row in `docs/drafts/README.md`.
3. **The page's `dmt-draft`** becomes dmt-23's copy, sound list and all; `PAGE_DRAFTS` in `tests/test_sound_render.py`
   follows; its hashes written again after the look.
4. **The lane's open item:** the page's dmt-draft differs from the Python on the chart by 6 and 4 levels at intensity
   0.25 and 0.5. Find which effect does it and fix it if it is a fault; if it is the graphics card's rounding, say so.
5. **Renders for the orchestrator:** dmt-23 at intensity 1 over the walk clip with its sound (`sensorium render`, an AAC
   MP4, the flash line, the last line of `sensorium loudness`), and three JPEG stills under 400 KB in
   `docs/reports/FX-34/`.

Do not touch `web/app.js`, `web/lib/sound/` or `dph-datura-draft.json`: WB-30 and AU-12 are changing them in the main
session. Report in `docs/reports/FX-34.md`, with CI on the lane's head, and tell the main session.
