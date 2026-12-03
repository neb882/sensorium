# DR-04: ketamine-31 from reply 038, and the page's ketamine-draft brought up to it

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast". For the deliriant and ketamine lane.

**Branch:** the lane's own, from `ccr-3336c323-o8d9o0` at or after b49a10e (merge it into the lane first).

**Why.** Reply 038 (`docs/exchange/038-the-newest-drafts-eyes-and-ears.reply.md`, part 3) watched ketamine-30 beside
video 1's ketamine state. Its three differences: no distant room in the sound; the disconnection's rim reads as a
tight pill-shaped mask from the start rather than a soft dark tunnel; and the slices are lost behind the stepped copies.
The page's `ketamine-draft` is still ketamine-8's copy (`PAGE_DRAFTS` in `tests/test_sound_render.py`), so it lacks
FX-32's slicing and FX-33's disconnection.

## Do

1. **`ketamine-31`**: ketamine-30 with, at intensity 1 (from 0.5 the curves run straight to these, below 0.5 as
   ketamine-30): `auditory-distortion` `room` 0.45, `decay` 3.0, `damping` 0.6 (none below 0.3); `visual-disconnection`
   `soft` 0.18 (was 0.08), `round` 0.85 (was 0.6), `distance` 0.25 (was 0.35); `scenery-slicing` `shift` 0.08 (was
   0.05); `stepped-copies` `solidity` 0.18 at 1 (was 0.3), if it has that parameter, and otherwise say what you lowered.
   Its row in `docs/drafts/README.md`.
2. **The page's `ketamine-draft`** becomes ketamine-31's copy, sound list and all, its `about` naming it;
   `PAGE_DRAFTS` follows; its hashes written again after the look. Check that the page draws every effect it uses and
   is held to the Python as the other page drafts are.
3. **Renders for the orchestrator:** ketamine-31 at intensity 1 over the walk clip with its sound (`sensorium render`, an
   AAC MP4, the flash line, the last line of `sensorium loudness`), and three JPEG stills under 400 KB in
   `docs/reports/DR-04/`.

Do not touch `web/app.js`, `web/lib/sound/`, `dmt-draft.json` or `dph-datura-draft.json`: other orders are changing
them. Report in `docs/reports/DR-04.md`, with CI on the lane's head, and tell the main session.
