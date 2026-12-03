# WB-32: keep my settings, as a profile and as a link

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`, item 7). For the page lane, first in its queue.

**Branch:** `wb-32-keep-settings`, from `ccr-3336c323-o8d9o0`.

**Why.** The owner is the only rater, and can move every slider in the page, but cannot keep what they set. The
standing "matched" (a rater tuned it against their own experience) has never been used. This is the project's
tuning loop: the owner sets a profile by eye and ear, copies it, pastes it to the orchestrator, and it becomes the
draft.

## Do

1. **"Copy settings" and "Save settings" buttons** beside the profile list. They make the current profile's JSON,
   with every picture and sound slider the visitor moved written into it.
   - A moved parameter's curve is scaled so that it passes through the set value at the current intensity and
     keeps its shape elsewhere. For a curve that is 0 at that intensity, it rises straight from where it was last
     0 to the set value.
   - Each moved entry gets `standing: "matched"` and a `source` saying "set in the page by a rater at intensity N,
     DATE".
   - The profile's `about` notes that it was matched in the page.
   - Copy puts it on the clipboard. Save downloads `NAME-matched.json`. Nothing is sent anywhere.
2. **A link.** "Copy link" copies the page's address with the state after `#`:
   - the profile's name;
   - the intensity, the come-up and the sound box;
   - each moved slider, compactly.

   On load, a `#` state is applied. The part after `#` is never sent to the server. A state naming an unknown
   profile or parameter is ignored with a line in the status.
3. Loading a saved settings file through the existing profile file input gives back the same page.
4. `web/README.md`: a section "Keeping your settings", and a line in the page saying to send the copied settings to
   whoever tunes the profiles.

## Checks

Browser tests:
- Move two sliders, copy, load the copy, and the page draws the same frame and makes the same sound.
- The copied profile passes `sensorium check`.
- A link restores the same state. A malformed `#` state changes nothing.

Break check: drop the scaling of a moved curve, and the first test must fail.
