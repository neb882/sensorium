# FX-39: tracers with a soft threshold

> **Status 2026-12-03:** written by the main session. For Astra (`AGENTS.md`). It moves tracers' hashes.

**Branch:** `astra-fx-39`, from `origin/main`.

**Why.** `tracers` decides with a hard threshold which pixels have moved. A change of one level in its input flips
pixels in or out of a trail. Measured before 2026-12-03 (`docs/PROGRESS.json`, `next`): the page differs from the
Python by up to 21 levels with tracers after haze, and the Python moves by up to 37 levels when its input is
rounded to 16 bits. So tracers must stay first in every profile, and the page's half floats between effects show
up as errors of 4 to 6 levels in dmt-draft (`web/tests/draft-dmt.test.mjs`).

## Do

1. Replace the hard threshold with a smooth step over a band of light around it (`soft`, a new parameter; at 0 it
   is today's threshold, bit for bit). Choose a default band at which a one-level change of the input moves no
   output pixel by more than 2 levels, and say how you measured it.
2. With the default, show what the two measurements above become. If tracers after haze now holds within 2 levels
   between the page and the Python, say so: profiles may then put tracers anywhere.
3. Look at trails on the moving disc and on a real clip at the old and the new setting. The trails must read the
   same to the eye: the same length, no new haze behind slow movement.
4. Hashes written again after the frames were looked at. `docs/EFFECTS.md`, `web/effects.json` by its command.

## Checks

`soft` 0 gives the old hashes. A test of the one-level sensitivity that fails with `soft` 0. The page within 2
levels with tracers after haze.
