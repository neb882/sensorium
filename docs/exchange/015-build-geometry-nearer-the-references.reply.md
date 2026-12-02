# Reply 015: the cortex try, brought nearer the references

**Answered:** 2026-12-02. **Kind:** build.
- **Branch:** `gm-015-geometry-nearer-the-references` (from `origin/main`)
- **Head commit:** `e359101a4c049a246b9847142167b95ab03994b9`
- **Files added/changed (all under `docs/research/geometry/`):** `cortex_try2.py`, `cortex-try2-tunnels.jpg` (329,291 bytes), `cortex-try2-over-scene.jpg` (463,975 bytes), and `README.md`. All committed pictures were generated strictly from black, `docs/images/source.png`, and the synthetic `scene`.
- **Media compared locally (not committed):** `WoIkZ9lWRIs` (Video 7, stills at `32:05`, `34:06`, and `27:22`) and `ik8OoyCGeF0` (Video 6, contact sheet across Levels 1 to 4).

## 1. What was changed, in order, and what each change did by eye

1. **Replaced soft sine waves with analytic-AA signed-distance cells, ribbons, and dots.** Using the log-polar Jacobian to compute the local pixel footprint in cortical cell units (`aa = max(du_px, dv_px) * 1.15`) made cell walls, bevel grooves, diamond tiles, and pinpoint beads stay razor-crisp from the outer corners all the way into the centre without kinks where nested 2x layers meet (checked against `cortex-try.jpg`, which blurred into soft glowing blobs).
2. **Built four modes tailored to the reference targets with 5-, 6-, 8-, and 12-fold symmetry and discrete per-cell colours:**
   - `woven` (5-fold): two counter-spiraling braided ribbon families (`s1 = u + v`, `s2 = u - v`) with cylindrical cross-section shading, real over/under weave occlusion and cast drop-shadows, a deeper secondary weave in the gaps, and golden ribs framing recessed indigo/crimson diamond tiles with pale dots. Compared against Video 7 `34:06` (`34:02` to `34:12`), this moved from soft rings to a recognisable 5-fold braided golden tunnel with cell-owned colours.
   - `terraced` (6-fold): staggered rounded-square superellipse vaults with three stepped terrace walls, directional relief shading, glowing yellow central orbs, and a fine swirling inner core (`ivory` and `jewel` palettes). Compared against Video 7 `32:05` (`32:00` to `32:12`), this captured the sculpted matte-white stepped architecture and glowing yellow cell centres.
   - `filigree` (8-fold): nested stained-glass diamond cells with crisp gold outer ribs, cyan inner pinstripes, aligned 2x inner sub-ribs, and dark tunnel depth shading, matching the bold crisp outline contrast seen in Video 6's later dark tunnels and outline ribbons.
   - `dots` (12-fold and 8-fold): discrete 3x3 clusters of crisp beads per cortical cell around a thin pale central vanishing ring, coloured per cluster in emerald, cyan, pale mint, and soft violet over `docs/images/source.png` and the synthetic `scene`. Compared against Video 7 `27:22` (`27:15` to `27:32`), this replaced `cortex-try.jpg`'s blurry purple blotches with screen-fixed concentric rings of tiny bead clusters.
3. **Iteration 2 fixes after inspecting the first sheets side by side with the references:**
   - **Removed 9-o'clock angle-wrap colour seams:** in the first pass, `terraced` (jewel) and `filigree` showed a horizontal colour jump along `theta = +-pi` where palette length did not divide `symmetry`. Wrapping angular indices modulo divisors of `symmetry` (`_seamless_period`) eliminated every seam completely.
   - **Adopted conformal ring spacing (`symmetry * log((0.92 + r0) / r0) / (2 * pi)`):** in the first pass, fixed ring counts stretched 8-fold `dots` into radial ovals and squashed 6-fold `terraced` vaults. Conformal spacing turned every dot into a clean round bead and every vault into a square/hex proportion much closer to Video 7 `32:05` and `27:22`.
   - **Packed double-row diagonal diamonds along `woven` ribbons:** replacing a single large sparse diamond per ribbon with a denser double-row diamond lattice brought `woven` visibly closer to the densely tiled golden tubes in Video 7 `34:06`.
   - **Softened `terraced` ledges and added pinpoint halos in `dots`:** swapping thick dark grey stripes for thin grooves plus soft inner contact shadows made the ivory walls read as sculpted relief rather than flat targets, and reducing bead radius to `0.145` with a soft halo brought `dots` closer to Video 7 `27:22`'s delicate floating bead clusters.
4. **Iteration 3 flash-limit pullback after measuring 3-second 24-fps flight clips with `sensorium flash`:** holding default outward flight speed down from `0.35` to `0.22` rings/s, keeping default `pulse = 0.0`, lifting `woven`'s background void from `(0.05, 0.025, 0.008)` to `(0.11, 0.055, 0.015)`, and moderating `terraced`'s groove darkening from `0.48` to `0.36` brought every kept clip at or below `2.5` flashes/s in every block while keeping smooth outward flight (verified by watching all four kept MP4 clips).

## 2. Flash counts (`uv run sensorium flash CLIP --fps 24`, all 72 frames / 3.0 s)

| Clip | Settings tested | Max single-block flashes/s | Share of blocks > 3/s | Whole-frame flashes/s | Kept? |
|---|---|---|---|---|---|
| `clip_woven_fast` | `woven`, `speed=1.8`, `pulse=0.0` | **7.0** (from `0.29 s`) | **28.0%** (area rule broken) | 0.0 | Rejected (over 2.5) |
| `clip_woven` (try 1) | `woven`, `speed=0.35`, `pulse=0.5`, dark void | **3.5** (from `1.83 s`) | 0.2% | 0.0 | Rejected (over 2.5) |
| `clip_terraced` (try 1) | `terraced` ivory, `speed=0.35`, groove `0.48` | **3.0** (from `0.17 s`) | 0.0% | 0.0 | Rejected (over 2.5) |
| `clip_filigree` (try 1) | `filigree`, `speed=0.35` | **2.0** (from `0.00 s`) | 0.0% | 0.0 | Within limit |
| `clip_dots` (try 1) | `dots` over `source.png`, `speed=0.35` | **2.0** (from `0.79 s`) | 0.0% | 0.0 | Within limit |
| `clip_woven_safe` | `woven`, **`speed=0.22`**, `pulse=0.0`, lifted void | **2.5** (from `0.25 s`) | 0.0% | 0.0 | **Kept (<= 2.5)** |
| `clip_terraced_safe` | `terraced` ivory, **`speed=0.22`**, groove `0.36` | **1.5** (from `0.75 s`) | 0.0% | 0.0 | **Kept (<= 2.5)** |
| `clip_filigree_safe` | `filigree`, **`speed=0.22`** | **2.0** (from `0.04 s`) | 0.0% | 0.0 | **Kept (<= 2.5)** |
| `clip_dots_safe` | `dots` over `source.png`, **`speed=0.22`** | **1.0** (from `0.00 s`) | 0.0% | 0.0 | **Kept (<= 2.5)** |

**What had to be held back to stay under 2.5 flashes/s:** flight speed had to stay at or below **`0.22` cortical rings per second** (with two counter-spiraling ribbons and 4 diamond sub-tiles per crossing, higher speeds sweep dark/bright tile borders past a single block more than 2.5 times a second), brightness pulsing (`--pulse`) had to be held off during flight, and extreme black-to-bright luminance contrast in `woven` voids and `terraced` grooves had to be moderated.

## 3. What a still of ours still lacks beside the references

- **True 3D curved-tube perspective and ray-marched self-occlusion:** in Video 7 `34:06`, thick 3D cylindrical braided tubes twist across space with real foreshortening, bloom/glare along silhouettes, and deep parallax layers behind each crossing. A single 2D log-polar plane can fake over/under crossings and cylindrical cross-sections, not real 3D tube bending or perspective occlusion.
- **Sculpted 3D ambient occlusion and branching inner curls:** in Video 7 `32:05`, the central vortex breaks into asymmetric carved spiral curls, floating glowing specks, and multi-bounce global illumination across curved white ribs; our `terraced` mode still reads as concentric 2D-projected height terraces around a smooth spiral core.
- **Organic variation and scene-depth interaction in `dots`:** in Video 7 `27:22`, the screen-fixed dot clusters subtly break up, fade unevenly across foliage depth, and sit alongside surface-locked 3D relief on the gravel path; our `dots` mode is strictly uniform in density across every ring and acts only as a screen overlay.

## 4. What a builder should turn into an effect, with parameters

Start with **one Level 3/4 screen-fixed cortical overlay effect** (for example `cortical-geometry`, `index_entry = False` or mapped to the Effect Index's `geometry` entry) covering the `dots` (Level 3) and `filigree` / `woven` (Level 4) modes cleanly inside `sensorium/effects/`:

- `solidity` (`0.0` to `1.0`, strength): overall mix over the picture (at `1.0` over a darkened ground it serves Level 4; at `0.3` to `0.7` with `dark_gate` it serves Level 3).
- `kind` (discrete selector or numeric blend across `dots`, `filigree`, `woven`, `terraced`): picks the cortical cell generator.
- `symmetry` (integer `3` to `16`, default `8` or `12`): exact repeats round the centre, with palette period clamped to a divisor of `symmetry`.
- `scale` (`0.5` to `2.0`, default `1.0`): multiplier on conformal ring count `symmetry * span / (2 * pi)`.
- `speed` (`-0.22` to `0.22` rings/s, default `0.15`): outward/inward cortical flight speed, capped to keep single-block flashing safely under 2.5 flashes/s.
- `dark_gate` (`0.0` to `1.0`, default `0.5`): suppresses overlay over bright highlights so Level 3 patterns sit naturally in dim areas.
- `centre_x`, `centre_y` (`0.0` to `1.0`, defaults `0.5`, `0.5`): lets a profile place the vanishing centre away from exact frame centre when needed (such as a road's vanishing point).

## 5. Checks run and what was not verified

- **Dependency sync:** `uv sync --locked --offline` (exit status 0; `~ sensorium==0.0.0`).
- **Rules test on `gm-015-geometry-nearer-the-references`:** `uv run pytest tests/test_rules.py` (last line: `4 passed in 5.27s`).
- **Full test suite on `gm-015-geometry-nearer-the-references`:** `uv run pytest` (last line: `2 failed, 1604 passed in 103.67s (0:01:43)`).
- **What was not verified:** the same two pre-existing Windows-environment failures in untouched tests unrelated to `docs/research/geometry/` (`tests/test_sound_files.py::test_the_aac_clip_that_test_sound_notes_has_no_silence_added` and `tests/test_video.py::test_without_ffmpeg_the_command_ends_with_status_2_and_names_it`). No golden hash in `tests/golden/` moved, and no file outside `docs/research/geometry/` was touched.
