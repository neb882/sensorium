# Reply 016: things that come and go in a dim room

**Answered:** 2026-12-02. **Kind:** build.
- **Branch:** `gm-016-things-that-come-and-go` (from `origin/main`)
- **Head commit:** `7e2535176e43b91ce3b6b8d8a1f69d78521e185f`
- **Files added (all under `docs/research/deliriant/`):** `added_things_try.py`, `README.md`, `added-things-progression.jpg` (411,051 bytes), and `added-things-kinds.jpg` (345,455 bytes). Both committed JPEG sheets were built from `docs/images/source.png` and synthetic `scene` darkened through `uv run sensorium render` using `brightness-alteration` (`stops: -0.95`), `colour-suppression` (`greyness: 0.58`, `darkening: 0.15`), and `dark-edge` (`darkness: 0.60`, `reach: 0.65`). No reference frame was committed.
- **Media compared locally (not committed):** `vZ3MS5itfmE` (Video 2, `00:25`), `apeH0Cw2H-4` (Video 4, `00:46`, `01:05`, `01:09`), and `H0K23848ICw` (Video 5, contact sheet across `00:00` to `02:25` plus Reply 004 timeline).

## 1. Each kind: how it is drawn, its figures, and where each figure comes from

Placement for all three kinds is computed automatically from the input picture's own blurred luminance on a 64 by 36 grid weighted by `(1 - lum)^p` and distance away from the lit middle (`d_mid`), then sampled deterministically from `--seed`.

| Kind | How it is drawn (NumPy and Pillow arithmetic only) | Figures in `added_things_try.py` | Reference source (video and second) |
|---|---|---|---|
| **Tall dark standing shape (`figure`)** | Merged smooth Gaussian metaball field (oval head, neck, rounded shoulders, upper torso, lower coat taper, and soft hanging arms) perturbed by slow low-frequency trigonometric wisps, feathered with a wide `smoothstep` edge and bottom ground-fade, blended toward dark smoky charcoal `(0.016, 0.013, 0.011)`. Anchored in the darkest lower-outer bands (`outer_x`, `lower_y`). | Height `0.30` to `0.52` H; solidity `0.55` to `0.78`; fade in/out `0.55` to `0.95` s; hold `1.8` to `3.2` s; gentle horizontal sway `0.005` H. | `apeH0Cw2H-4` `01:05` to `01:06` (two dark standing figures in bottom corners, `0.32` to `0.38` H, 50 to 70% solid, 0.5 s fade) and `01:07` to `01:11` (bottom-right figure, `0.26` to `0.32` H, 65 to 80% solid); `vZ3MS5itfmE` `00:24` to `00:25` (smoky dark silhouette rising beside armchair); `H0K23848ICw` `00:28` to `00:36` and `01:54` to `01:57` (standing shadow silhouettes in dark corners). |
| **Pale spider-like thing (`spider`)** | Small elongated oval abdomen and cephalothorax (faint translucent fill with brighter rim) surrounded by eight articulated two-segment curved legs drawn via exact point-to-segment distance fields with outward knee bends, per-leg seed jitter, tapering leg width (`0.012` down to `0.005` of span), and alternating sinusoidal gait twitch; blended as pale ghost-white `(0.85, 0.82, 0.77)` over dim off-centre areas. | Span `0.125` to `0.175` H; solidity `0.28` to `0.44`; fade in/out `0.75` to `1.0` s; hold `2.0` to `3.8` s; slow crawl `0.008` to `0.022` H/s. | `apeH0Cw2H-4` `00:34` to `00:38` (pale spider, `0.12` H, 30 to 40% solid, 1.0 s fade), `00:44` to `00:52` (`0.16` H, 30 to 45% solid, mid-left dim wall), `01:03` to `01:04` (`0.14` H, bottom-right), and `01:16` to `01:26` (`0.16` to `0.18` H, lower-left). |
| **Small dark darting specks (`speck`)** | Tiny elongated dark oval body aligned to its instantaneous tangent velocity, with faint perpendicular leg blur and trailing motion tail, travelling along a curved quadratic Bezier arc across dim off-centre regions with smooth cubic ease-in/out speed and opacity. | Size `0.014` to `0.024` H; solidity `0.42` to `0.62`; dart life `0.32` to `0.48` s over `0.08` to `0.16` H; smooth fade over first and last 30% of each dart. | `apeH0Cw2H-4` `00:22` to `00:25` (small dark specks flitting near the dim back wall); `H0K23848ICw` `02:07` to `02:25` and `03:06` to `03:14` (small dark insects darting across dim walls for under 0.5 s). |

*(At the busiest moment in the 6-second clips, `00:02` to `00:04`, 4 to 5 things appear on screen together, matching Reply 002's 4 to 5 busiest elements in `apeH0Cw2H-4` at `00:44` to `00:51` and `01:16` to `01:20`.)*

## 2. Flash counts (`uv run sensorium flash CLIP --fps 24`) and what was held back

| Clip | Settings | Max single-block flashes/s | Share of blocks > 3/s | Whole-frame flashes/s |
|---|---|---|---|---|
| `clip_dim_safe` (144 frames, 6.0 s) | Default safe settings (`--seed 42`) on darkened `docs/images/source.png` | **0.5** (from `0.46 s`) | 0.0% | 0.0 |
| `clip_scene_safe` (144 frames, 6.0 s) | Default safe settings (`--seed 49`) on darkened synthetic `scene` | **1.0** (from `4.33 s`) | 0.0% | 0.0 |
| `clip_specks_stress` (96 frames, 4.0 s) | Stress test: 90 specks at `3.5x` size and `0.95` solidity on undarkened `source.png` | **2.0** (from `0.83 s`) | 0.0% | 0.0 |

**What was held back on darting specks to stay safely below 2.5 flashes/s:**
1. **Smooth fade-in and fade-out (`fade_frac = 0.30`):** every dart eases smoothly in over its first ~`0.10` to `0.14` s and out over its last ~`0.10` to `0.14` s instead of popping on/off in 1 to 2 frames.
2. **Modest size (`0.014` to `0.024` H) and capped solidity (`0.42` to `0.62`):** each speck covers only a tiny fraction of a flash-counter block and does not swing block mean luminance sharply.
3. **Dim-region placement (`darkness^1.5` away from bright middle):** keeping dark specks out of bright highlights cuts their luminance delta per block by roughly two thirds.

## 3. What our tries still lack beside the references, by eye

- **Standing figures read as smooth blobs rather than human silhouettes:** on the dimmed synthetic scene (`added-things-kinds.jpg` bottom-right), the standing shapes clearly read as faceless figures in the outer dark zones, but on busy dark foliage (`added-things-progression.jpg`) they read mainly as vague dark smudges. Unlike `vZ3MS5itfmE` (`00:25`) and `H0K23848ICw` (`00:28` to `00:36`, `00:57` to `01:08`), a simple metaball silhouette lacks natural shoulder/head pose variation, hat/coat contours, and perspective contact with a floor or doorway.
- **Crawling motion does not check brightness along the path:** when watching `clip_scene_safe.mp4`, the spider spawned in the upper-right dim sky crawled directly across the bright yellow sun disk (`00:03` to `00:05`), because `_dark_maps` only weighted the starting anchor rather than steering or attenuating the spider over bright pixels along its trajectory.
- **Spiders look slightly schematic compared to realistic insects:** our pale spider comes surprisingly close to the translucent drawn spider outlines in `apeH0Cw2H-4` (`00:46`), yet lacks surface-plane foreshortening, subtle contact shadow on the wall, and organic bristle/joint irregularity.
- **Dark corners need careful midtone headroom:** when `dim-room.json` initially crushed corners near black (`stops: -1.5`, `dark-edge: 0.82`), dark standing figures vanished almost completely into the black corners until the profile was lifted slightly (`stops: -0.95`, `dark-edge: 0.60`).

## 4. Can drawing by arithmetic carry this, or are other methods needed?

- **Where pure arithmetic CAN carry it (good fit for the core package and static browser page):**
  - **Pale translucent spiders** (like `apeH0Cw2H-4` `00:34` to `01:26`) and **small dark darting specks** (like `apeH0Cw2H-4` `00:22` to `00:25` and `H0K23848ICw` `03:06` to `03:14`). With one small upgrade (attenuating or steering paths away from bright pixels frame by frame, plus slight wall-plane perspective skew), procedural geometry carries both cleanly with zero external assets and tiny code size.
- **Where pure arithmetic hits a ceiling and needs another method:**
  - **Convincing standing shadow figures, reaching hands, dense insect swarms, and phantom text/faces** (`vZ3MS5itfmE` and `H0K23848ICw`). Arithmetic metaballs cannot supply believable human posture, clothing folds, or floor/doorway placement. Two practical paths would carry those cleanly:
    1. **Authored vector/silhouette templates plus monocular depth (`Depth-Anything-V2-Small`, Apache-2.0, 94.6 MB, outside core):** a handful of original CC0/project-authored standing/crouched silhouette alpha masks (softly blurred and warped by gentle wisps) placed at low-luminance mid-far depth planes so figures stand behind foreground objects and vanish behind bright highlights.
    2. **Offline masked diffusion/inpainting (outside core, GPU worker only):** for realistic insects or shadowy doorway figures that share the room's lighting and cast contact shadows, though slower and non-trivial to keep temporally steady across video frames.

## 5. Checks run and what was not verified

- **Determinism check:** ran `added_things_try.py` twice on darkened `source.png` with `--seed 42 --time 2.1`; identical SHA-256 (`0ea0f98bad79091d`).
- **Dependency sync:** `uv sync --locked --offline` (exit status 0; `~ sensorium==0.0.0`).
- **Rules test on `gm-016-things-that-come-and-go`:** `uv run pytest tests/test_rules.py` (last line: `4 passed in 7.66s`).
- **Full test suite on `gm-016-things-that-come-and-go`:** `uv run pytest` (last line: `2 failed, 1604 passed in 104.35s (0:01:44)`).
- **What was not verified:** the same two pre-existing Windows-environment failures in untouched tests unrelated to `docs/research/deliriant/` (`tests/test_sound_files.py::test_the_aac_clip_that_test_sound_notes_has_no_silence_added` and `tests/test_video.py::test_without_ffmpeg_the_command_ends_with_status_2_and_names_it`). No golden hash in `tests/golden/` moved, and no file outside `docs/research/deliriant/` was touched.
