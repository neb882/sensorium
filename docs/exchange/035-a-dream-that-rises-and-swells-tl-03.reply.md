# Reply 035: a dream that rises and swells (TL-03)

**Answered:** 2026-12-02. **Branch:** `gm-035-dream-mix`, head `37e032d` (branched from `origin/main` at `93d4ed9`). **Standing:** all figures below are measured unless marked estimated by eye; the clips are an approximation that nobody has rated. Nothing here says whether anything resembles what a person sees, and no substance amounts are given.

---

## Code changes and tests (`gm-035-dream-mix`, `37e032d`)

- **`tools/dream_mix.py` (new, NumPy only):** `parse_swell`, `weights`, `mix_linear` (sRGB linear-light blending matching `sensorium.colour`), and `guide_dimensions`.
- **`tools/dream_clip.py`:** added `--mix S` (0 to 1, default 1; at 0 copies input frames byte for byte via `shutil.copyfile`), `--fps N` (default 24), `--rise SECONDS` (smooth step `q*q*(3 - 2*q)`), `--swell PERIOD,DEPTH` (sine round base share, clamped to 0 to 1, periods under 2 seconds refused), and `--guide-size H` (resizes `--guide` with Lanczos to `H` of the frame's height, min 32 px). Farneback carry always carries the unmixed dream so the pattern holds steady on surfaces while the written share rises and swells.
- **`tests/test_dream_mix.py` (new):** imports `tools/dream_mix.py` without PyTorch or OpenCV and never skips; covers `--mix 0` zero share everywhere, smooth-step rise figures (`0.1562`, `0.5`, `0.8438`, `1.0`), swell clamping and exact period repeat, refusal of periods under 2 seconds (and acceptance of 2 seconds), linear-light blending against `sensorium.colour`, and `--guide-size` scaling.
- **Docs updated:** `tools/README.md` (new options on `dream_clip.py` and a row for `dream_mix.py`) and `docs/TESTS.md` (row for `tests/test_dream_mix.py`).
- **Test results (joined before commit):** `uv run --no-sync pytest tests/test_dream_mix.py tests/test_research_video.py tests/test_effects.py tests/test_profile.py tests/test_render.py tests/test_golden.py tests/test_web_manifest.py tests/test_readme.py tests/test_rules.py tests/test_progress.py` gave **276 passed in 18.11 s** (`tests/test_dream_mix.py` alone: 12 passed).
- **Guard break check (`PYTHONDONTWRITEBYTECODE=1`):** lowering `MIN_SWELL_PERIOD` from `2.0` to `0.5` in `tools/dream_mix.py` failed `tests/test_dream_mix.py` (exit 1); restoring `2.0` returned exit 0.
- **CLI `--mix 0` byte-for-byte check:** running `tools/dream_clip.py` with `--mix 0 --fps 15 --rise 4 --swell 6,0.1` on two PNG frames produced byte-identical output files (boil `0.000`, change `0.000`).

---

## GPU runs, flash counts, and clip paths

- **Card:** NVIDIA GeForce RTX 5070 (12227 MiB).
- **Base clip:** the same 8.0-second 640 by 360 moving outdoor walk clip at 15 frames a second (120 frames) used in replies 033 and 034, rendered through `docs/drafts/psilocybin-7.json` at intensity `1.0` (`--no-sound --seed 0 --fps 15`, worst block `1.5` flashes a second from `0.00 s`, whole frame `0.0`).
- **Network, layer, and guide:** `googlenet-imagenet`, layer `inception4c` (the best lattice layer in `docs/reports/GP-03.md`), guided by the colour honeycomb `lattice.png` from `tools/make_guides.py --colour`, with `--mix 0.25 --fps 15 --rise 4 --swell 6,0.1 --flow-threshold -1 --carry 0.5 --later-steps 4 --repeatable --device cuda`.
- **Two guide sizes:** `--guide-size 0.4` (guide resized to `144` by `144` px) and `--guide-size 0.85` (guide resized to `306` by `306` px).
- Each dreamed frame folder was counted with `uv run sensorium flash FOLDER --fps 15` before encoding either side-by-side MP4 (1280 by 360, `psilocybin-7` on left, dreamed render on right).

| Run | Guide size (px) | Seconds a frame (first / median rest / mean rest) | Boil (levels) | Change (levels) | Change by third | Flash count (worst block / whole frame / blocks over 3) | Frame 0 / Frame 119 sha256 | Side-by-side clip path (`out/`) |
|---|---|---|---:|---:|---|---|---|---|
| `g040` | `0.4` (`144x144`) | `0.94` / `0.340` / `0.347` | `0.211` | `2.514` | `1.699, 2.197, 3.648` | `1.5` (from `0.00 s`) / `0.0` / `0.0%` (within limit) | `129fba9d4bb11eaf` / `2a00008fde1802f9` | `out/exchange/renders/tl03/psilocybin-7-vs-lattice-g040.mp4` |
| `g085` | `0.85` (`306x306`) | `1.11` / `0.340` / `0.342` | `0.216` | `2.510` | `1.701, 2.197, 3.632` | `1.5` (from `0.00 s`) / `0.0` / `0.0%` (within limit) | `129fba9d4bb11eaf` / `394217a9af281b8d` | `out/exchange/renders/tl03/psilocybin-7-vs-lattice-g085.mp4` |

An index file sits beside both clips at `out/exchange/renders/tl03/INDEX.txt`. Every carried frame in both runs reported `100%` inside the flow mask.

---

## What the frames and side-by-side clips show

- **Where the lattice sits:** By eye, the rounded hexagonal honeycomb webbing reads most plainly over the bright, low-contrast regions: the pale-blue sky and clouds and the pale sandy footpath, where fine lavender-grey cell walls appear cleanly without clipping highlights. Measured at the swell crest (frame `112`, `7.47 s`, `mix 0.350`), mean absolute pixel change against `psilocybin-7` is actually slightly larger on the busy textured surfaces than in the sky (`g040`: sky `3.70`, stone wall `4.38`, sandy path `4.39`, trees `4.87` levels; `g085`: sky `3.32`, stone wall `4.34`, sandy path `4.62`, trees `4.91` levels), where the hexagons weave quietly into stone mortar and foliage with subtle pastel green and magenta shimmer along the ridges.
- **Effect of `--guide-size` (`0.4` vs `0.85`):** Raising `--guide-size` from `0.4` (`144x144`) to `0.85` (`306x306`) visibly enlarges the dreamed honeycomb cells by roughly `1.5` to `1.8` times (`~0.08..0.11 H` across in `g040` vs `~0.14..0.20 H` across in `g085`, estimated by eye across the sky and sandy path), at the same per-frame cost (`0.340 s` median rest for both).
- **Holding still on surfaces during camera movement:** Yes, with gradual soft morphing over `1.5..2 s` and very low boil (`0.211` and `0.216` levels). Neighbouring-frame correlation of `(dream - input)` at frames `105` to `106` is `+0.463` (`g040`) and `+0.456` (`g085`, measured). Across the `1.47 s` pan from frame `90` to frame `112` (surfaces drifting leftward `~16 px` and slightly down), shifting the dream difference with the camera motion raises correlation from `+0.025` (screen-fixed) to `+0.158` (surface-shifted) for `g040`, and from `+0.039` to `+0.169` for `g085` (measured). By eye in both side-by-side clips, the honeycomb travels with the clouds, stones, and path rather than sticking to the screen.
- **How the rise and swell look:** Frame `0` (`00:00`, `mix 0.000`) is identical to `psilocybin-7` on both sides (`sha256 129fba9d4bb11eaf`). Between `00:01` (`mix 0.126`) and `00:02` (`mix 0.212`), the lattice glides smoothly into view as the 4-second smooth-step rise meets the first upward crest of the 6-second sine swell. At `00:04` (`frame 60`, `mix 0.163`), the swell dips cleanly into its trough and the honeycomb recedes by roughly half without a jump. From `00:06` (`mix 0.250`) to `00:07.5` (`frame 112`, `mix 0.350`), the second crest lifts the honeycomb smoothly to its clearest strength across both clips while keeping flashing unchanged at `1.5` flashes a second.
