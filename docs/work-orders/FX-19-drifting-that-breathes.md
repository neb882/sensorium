# FX-19: drifting that breathes

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `fx-19-drifting-breathes`, from `ccr-3336c323-o8d9o0`. **For:** builder, end to end (Python and page).

## Why

Replies 030 and 032 (`docs/exchange/`): `drifting` only swirls. Video 1's lysergamide warp swirls and pinches in
equal parts, and its psilocybin state and video 16 breathe at the edges. The flow today is the lattice surface's
slope turned a quarter turn, so nothing is squeezed or stretched.

## Do

1. A new parameter `breathe`, 0 to 1, default 0, character. The flow vector at each point is today's vector turned
   by `breathe` times 90 degrees. At 0 it is today's swirl. At 1 it is the surface's own slope, so the picture
   swells and pinches in place. At 0.5 it does both equally. The vector's length does not change.
2. At `breathe` 0 the pixels are today's, bit for bit, and no existing hash moves.
3. The page's `web/effects/drifting.js` gets the same parameter.
4. `tests/profiles/breathe.json`: drifting alone with `breathe` held at 1, in the shape of the profile drifting's
   own tests use, and its hashes after looking at the frames.

## Checks (few, by `docs/PIPELINE.md`, "Working fast")

- `breathe` 0 gives the pixels of the effect as it is on this branch's parent, on both test pictures.
- At `breathe` 1 a ring of dots round a peak of the surface moves toward or away from it, not round it.
- No dot is carried further than at `breathe` 0 (the existing bound).
- Flashing: the pan (`docs/work-orders/FX-18-sharper-detail.md`, Do 4) at the top of the ranges with `breathe` 1,
  through `render` and `flash.measure`: the worst block is no higher than the input's. If it is, report and stop.
- The page is within 2 levels of the Python through `breathe.json` on both pictures at three intensities, and on
  the frames of a clip at 0, 0.5 and 1 seconds.
- `uv run pytest` and `npm test` pass. `web/effects.json` is written by its command.

## Report

`docs/reports/FX-19.md`, short: what changed, the flash figures, and a clip for the owner. The clip is the pan
through drifting at `amount` 0.03, `size` 0.12, `speed` 0.25 with `breathe` 0, 0.5 and 1 side by side, 6 seconds,
as `out/fx19/breathe.mp4` in your worktree (not committed), counted with `uv run sensorium flash`. Give its path
and the count's lines. Also a JPEG sheet under 400,000 bytes of three frames of each.
