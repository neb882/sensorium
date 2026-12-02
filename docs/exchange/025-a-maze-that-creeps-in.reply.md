# Reply 025: a try at the dark-grooved maze that creeps in

**Answered:** 2026-12-02. **Branch:** `gm-025-maze-try` (from `origin/main` at `34e9eb8`), head commit `47808cc2281ec622535973220c232c20afaedcf1`. **Files committed on the branch (all under `docs/research/geometry/`):** `maze_try.py`, a new section in `README.md`, `maze-try-progression.jpg` (312 KB, 319,918 bytes), and `maze-try-variants.jpg` (329 KB, 337,866 bytes), made only from `docs/images/source.png`, synthetic `scene`, and black. **Checks run on the branch:** `uv run pytest tests/test_rules.py tests/test_golden.py` passed (26/26).

## 1. How the maze is made, step by step

Close inspection of native 960-by-540 crops of `gp08-reference-psilocybin-state.mp4` (`00:26.5`, `00:27.5`, `00:28.5`) showed flowing, interlocking, fingerprint-like parallel ridges and dark grooves that redraw the outer foliage in its own greens and warm shadows with subtle red-orange, emerald, and cyan flank tints while leaving an undulating clear oval in the centre. `maze_try.py` builds this in pure NumPy and Pillow (`apply_maze`, `build_maze_field`, `front_mask`):

1. **Band-pass Turing relaxation (`build_maze_field`):** Start from deterministic Gaussian noise `n0`, `n1` (`np.random.default_rng(seed)`), optionally rotated smoothly over time (`cos(0.25 * phase) * n0 + sin(0.25 * phase) * n1` at `--drift-speed 0.012`) for gentle slow writhing in clips. Filter with a smooth log-Gaussian radial band-pass kernel `K(f) = exp(-0.5 * (ln(f / f0) / 0.35)^2)` centred at spatial period `repeat_px = repeat * H` (`K(0) = 0`), then run 7 Swift-Hohenberg-like iterations `u <- tanh(1.95 * (BP(u) / std(BP(u))) + img_bias)`. Unlike thresholding plain noise (which produces blobs and pinches), iterated band-pass relaxation settles into continuous interlocking corridors and Y-junctions of uniform width (~50 percent ridge, ~50 percent groove).
2. **Scene-form guidance (`--image-lock`, default `0.40`):** Band-pass the input frame's linear luminance `L` with the same kernel `BP(L)` and feed `0.40 * 0.45 * clip(BP(L) / std, -2, 2)` as `img_bias` into the Turing iterations. So the ridges are a **hybrid (partly on the picture's own forms, partly over them)**: foliage edges and moss clumps steer corridor orientation and anchor ridges to real contours, while smooth areas (sky, road) still grow continuous corridors without breaking into disconnected islands.
3. **Divergence-free curl domain warp:** Filter a low-frequency scalar potential `phi = LP(n0 + 0.5 * n1)` at `6.5 * repeat_px` and displace `u` by `0.52 * repeat_px * (dphi/dy, -dphi/dx) / std(|grad phi|)`. Because `(dphi/dy, -dphi/dx)` is divergence-free, it bends isotropic coral corridors into sweeping fingerprint-like arcs without pinching or inflating ridge spacing.
4. **Redrawing the outer picture (`apply_maze`):** Compute the unit ridge normal `(nx, ny) = grad(u) / (|grad(u)| + 1e-4)` and warp the linear-light input frame by `-warp * repeat_px * mask * (0.6 + 0.4 * u) * (nx, ny)` (`--warp 0.28`), then blend `0.55 * warped + 0.45 * lowpass(warped)` (`sigma_f = 1 / (1.8 * repeat_px)`) so busy leaves and radial streaks melt into the maze channels instead of showing through behind flat lines.
5. **Dark grooves and subtle R/G/B ridge iridescence:** Sample `u` at `+d` (red), `0` (green), and `-d` (blue) along `(nx, ny)` with `d = 0.17 * repeat_px`. Map each to a linear-light relief gain `g(val) = (1 - darkness) + (darkness + 0.10) * smoothstep((val + 0.55) / 1.15)` (`--darkness 0.64`), blend `(1 - iridescence) * g(ug) + iridescence * [g(ur), g(ug), g(ub)]` (`--iridescence 0.34`), multiply by `0.88`, and add a muted flank tint scaled by local luminance.
6. **Organically wobbling elliptical advancing front (`front_mask`):** For each pixel, compute normalized elliptical radius `ell = hypot(dx / rx, dy / ry)` where `rx = 0.5 * clear_width * wobble(theta, t)` and `ry = 0.5 * clear_height * wobble(theta, t)` with `wobble = 1 + 0.065 sin(5 th + p1 + 0.35 t) + 0.045 sin(9 th + p2 - 0.25 t) + 0.025 sin(14 th + p3 + 0.15 t)`. The mask is `smoothstep((ell - 1) / df)` (`feather = 0.15 H`). Inside `ell <= 1`, `mask == 0` strictly and input pixels are copied unchanged. In clips, each border creeps inward by `--speed * t` (`0.10 H/s`, shrinking `clear_width` and `clear_height` by `2 * speed * t`).

## 2. Figures beside the reference (`gp08-reference-psilocybin-state.mp4`, `00:26` to `00:29`)

| Measure | `maze_try.py` (default settings on `docs/images/source.png`, `640x360`) | Reference (`gp08-reference-psilocybin-state.mp4`, `960x540`, `00:26` to `00:29`) | How obtained |
|---|---|---|---|
| **Ridge repeat** | Band-pass centre `0.024 H` (range shown `0.018` to `0.032 H`). Measured zero-crossing scanline repeat: `0.0160 H` (`repeat 0.018`), `0.0206 H` (`repeat 0.024`), `0.0269 H` (`repeat 0.032`); isotropic perpendicular spacing (`2 / pi` factor): `0.0102`, `0.0131`, and `0.0171 H`. | `0.018` to `0.032 H` repeat. | `maze_try.py`: counted zero crossings on `build_maze_field`; reference: estimated by eye on `00:27.5` snapshot (reply 018). |
| **Dark groove width and share** | Groove share `50.5%` (`u < 0`); mean perpendicular groove width `0.0066 H` at `repeat 0.024` (`0.0051` to `0.0086 H` across `0.018` to `0.032`). | Ridge/groove width `0.005` to `0.010 H`. | `maze_try.py`: measured from `u < 0` and zero-crossing spacing; reference: estimated by eye (reply 018). |
| **Inward advance speed** | `0.10 H/s` from each border (configurable via `--speed`). | `0.08` to `0.12 H/s`. | `maze_try.py`: set in `render_progression_clip`; reference: counted across `00:26.0` to `00:29.0` at 4 fps (reply 018). |
| **Outer-border darkening** | On `docs/images/source.png` (`clear_width 0.55, clear_height 0.42`): `out_luma` drops from `0.304` to `0.260` (**`-14.2%`**); whole-frame `luma` drops from `0.289` to `0.256` (**`-11.6%`**); `chroma` nudges from `0.223` to `0.210`. | `out_luma` drops from `0.359` to `0.289` (**`-19.5%`**); whole-frame `luma` drops from `0.424` to `0.342` (**`-19.3%`**). | Measured from pixels in sRGB luminance (`0.2126 R + 0.7152 G + 0.0722 B`). |
| **Untouched central oval** | `core_max_diff = 0` (`ctr_luma 0.289` unchanged to the last bit inside the clear oval). | Clear oval `0.90 x 0.62 H` (`00:26.5`) shrinking to `0.52 x 0.38 H` (`00:28.5`), crisp leaves inside. | `maze_try.py`: measured pixel max abs diff; reference: estimated by eye on `00:26.5` to `00:28.5` stills. |
| **Determinism and speed** | Identical SHA-256 across two runs (`4f6700bf46677d54...`); `301.1 ms` per `640x360` frame on CPU. | N/A | Measured in Python (`hashlib.sha256`, `time.perf_counter`). |

## 3. Flash counts (`uv run sensorium flash FOLDER --fps 30`, run before watching)

Both 3-second 30-fps creeping-inward clips (`90` frames, `--speed 0.10 --repeat 0.024 --seed 0`) stayed far below the 3 flashes/s limit:

- **On `docs/images/source.png` (`maze_clip_src`):**
  ```text
  90 frames at 30 frames a second (3.0 s)
  most flashes any one block makes in a second: 0.5, in the second from 0.00 s
  largest share of blocks with more than 3 flashes in one second: 0.0%, in the second from 0.00 s
  most flashes of the whole frame in a second: 0.0
  the area rule (a quarter of the blocks or more over 3 flashes a second): kept
  within the limit: no block flashes more than 3 times in a second
  ```
- **On synthetic `scene` (`maze_clip_scene`):**
  ```text
  90 frames at 30 frames a second (3.0 s)
  most flashes any one block makes in a second: 0.5, in the second from 0.00 s
  largest share of blocks with more than 3 flashes in one second: 0.0%, in the second from 0.00 s
  most flashes of the whole frame in a second: 0.0
  the area rule (a quarter of the blocks or more over 3 flashes a second): kept
  within the limit: no block flashes more than 3 times in a second
  ```

## 4. What it would take to make this an effect of the package

- **Suggested effect name and metadata:** plain name `creeping-maze` (or `labyrinth-ridges`), `index_entry = False` (or under `geometry` / `environmental-patterning`), `flicker = False` if `drift_speed` is capped low (`<= 0.03 H/s`, verified with `sensorium flash`).
- **Parameters and ranges:**
  - `solidity` (`0.0` to `1.0`, default `0.0`, strength): blends the maze in and leaves the frame unchanged at `0.0`.
  - `reach` (`0.0` to `1.0`, default `0.5`): how far inward from the borders the elliptical front has advanced (0 = corners only, 1 = whole frame; a profile's curve on `reach` over rising intensity produces the `0.08` to `0.12 H/s` creep naturally with no extra state).
  - `repeat` (`0.012` to `0.08`, default `0.024`): ridge repeat as a fraction of frame height.
  - `darkness` (`0.0` to `0.9`, default `0.64`): linear-light depth of the dark grooves.
  - `iridescence` (`0.0` to `1.0`, default `0.34`): R/G/B ridge phase-shift tinting.
  - `warp` (`0.0` to `0.6`, default `0.28`): picture warp along ridge normals so underlying rays/leaves redraw into corridors.
  - `image_lock` (`0.0` to `1.0`, default `0.40`): how strongly the input luminance steers corridor orientation.
  - `speed` (`0.0` to `0.04`, default `0.012`, `steady=True`): slow organic writhing speed in H/s, capped to keep flashing well below 3/s.
- **What the WebGL 2 page would need:** `maze_try.py` uses `np.fft.rfft2` for the band-pass filter and low-pass blur, which WebGL 2 does not have natively. For real-time browser rendering, replace each FFT band-pass pass with a **separable Difference-of-Gaussians (DoG) ping-pong pass** (`G(sigma_1) - G(sigma_2)` with `sigma_1 = 0.22 * repeat_px`, `sigma_2 = 0.44 * repeat_px`) across two `RGBA16F` textures (7 iterations = 28 tiny 1D separable passes, well under 3 ms at 1080p on a GPU), use the existing `hash-glsl.js` / `lattice-glsl.js` noise instead of `np.random`, and relax WebGL-vs-Python parity for this multi-step nonlinear shader (since 16-bit half-float Turing iterations can diverge slightly at corridor bifurcations compared to 64-bit NumPy FFT).
