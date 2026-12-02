# FX-23: mist that moves, and static in patches

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `fx-23-mist-and-patches`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at high effort).
Python and the page together.

**Why.** Three makers of deliriant videos, and one of a dissociative one, lay moving smoke and patches of coarse
coloured static over a dim room (`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part B, video 9,
effect 9.3; video 12, effect 12.3; video 15; and the shared-technique list, item 7). `visual-haze` is an even
veil that stands still. `visual-noise` covers the whole frame evenly.

## Do

1. **`visual-haze`:** two new character parameters.
   - `patchy`, 0 to 1, default 0: at 0 the veil is even, as today, bit for bit. At 1 the veil's density at each
     pixel is `density` times a smooth cloud from 0 to 1 (two sizes of the lattice's surface added, the larger
     0.5 of the fitted height across), so that the picture shows clearly between banks of mist.
   - `rise`, -0.3 to 0.3 of the fitted height a second, default 0, steady: the clouds move up the frame at this
     speed (down if negative) and change shape slowly as they go. It changes nothing while `patchy` is 0.
2. **`visual-noise`:** one new character parameter, `patchy`, 0 to 1, default 0: at 0 the grain is everywhere,
   as today, bit for bit. At 1 the grain's `amount` at each pixel is multiplied by a cloud from 0 to 1 that
   drifts slowly (about a tenth of the fitted height a second, its own way), so that the static gathers in
   patches about 0.3 of the fitted height across with clear picture between them. The cloud only ever lowers
   the grain, so the flash count cannot rise: show that with the count on the same clips as the grain's own
   tests, at `patchy` 1.
3. **The page's versions** of both, held to the Python within 2 levels as their tests hold them today, with
   `patchy` at 0.5 and 1 and at two times of a clip.
4. **Drafts:** none. The orchestrator puts these into the deliriant and ketamine drafts when this merges.

## Checks (few)

- At `patchy` 0 both effects give today's pixels bit for bit (the hashes on record do not move).
- With `patchy` 1 on a flat grey, at least a fifth of the frame is within 1 level of the input and at least a
  fifth has most of the veil (or the grain's spread).
- The clouds are the same parts of the frame at two sizes, move by `rise` (the veil's pattern at 2 seconds is
  the pattern at 0 moved up by twice `rise`, compared where both are defined, loosely), and change without a jump.
- Flashing at the top of the ranges on the pan: under the limit, and for the grain no higher than at `patchy` 0.
- CI runs the whole suite; run the tests of what you touched and the quick ones before a commit.

## Look

`/home/user/sensorium/out/fx23/mist.mp4`: the pan (`/home/user/sensorium/out/lack/pan.mp4`) dimmed by the
deliriant draft `docs/drafts/dph-datura-3.json` at 0.8, beside the same with `visual-haze` at `density` 0.35,
`lightness` 0.6, `patchy` 1, `rise` 0.05 and `visual-noise` at `amount` 0.14, `size` 0.005, `colour` 0.9,
`patchy` 1 (a scratch profile in `out/`), counted with `uv run sensorium flash`. Path and count in the report
and in your final message.

## Report

`docs/reports/FX-23.md`, short. The parameters' rows in `docs/EFFECTS.md`, `web/README.md` and the tests table
in `CLAUDE.md`.
