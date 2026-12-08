# Reply 056: the page on the graphics card today, and the misheard speech

**Date:** 2026-12-08. **Published page measured:** `https://neb882.github.io/sensorium/?timing` (as served 2026-12-08, `01:00 UTC`). **Part B rendered from:** `origin/main` (`49910ec`). **Status:** complete (Parts A and B).

---

## Part A: the timing line, draft by draft

### How it was run

As in GP-12 (`docs/reports/GP-12.md`), the published page (`https://neb882.github.io/sensorium/?timing`) ran in installed Chrome driven by Playwright, with `--mute-audio`, and "Show as made" (`#flash-made`) chosen on the flash notice so intensity `1` drew as tuned without the flash guard damping it (`canvas.dataset.damp === "1"` verified on every run).

- **Clip used:** `postfire2.webm` (GP-11's CC0 forest walk clip, `1920` by `1080`, `29.97` frames a second, `30 s`).
- **Graphics card renderer (Steps 1 to 4):** `ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 (0x00002F04) Direct3D11 vs_5_0 ps_5_0, D3D11)` (identical headless and headed).
- **Processor's own graphics renderer (Step 5, via Chrome flag `--force_low_power_gpu`, no system settings changed):** `ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164E) Direct3D11 vs_5_0 ps_5_0, D3D11)`.

### 1. Course off, intensity `1`, version `0` (RTX 5070, headless)

Come-up (`#rise`) and come-down (`#fall`) set to `none`. Read from `#timing` after `10.5 s` of play at `1280`, then switched to `Full` without stopping and read after another `10.5 s` (as GP-12 did). All times are milliseconds per frame averaged over the last `5 s`.

| Profile | Draw size | Drawn at | New frames drawn a second | Reading the video | The draw | The flash count | The read-back |
|---|---|---|---:|---:|---:|---:|---:|
| `psilocybin-draft` | `1280` | `1280` by `720` | `29.79` | `8.3` | `11.8` | `1.1` | `0.0` |
| `psilocybin-draft` | `Full` | `1920` by `1080` | **`20.22`** | `7.5` | `21.3` | `1.4` | `0.0` |
| `lsd-draft` | `1280` | `1280` by `720` | `29.56` | `8.7` | `11.8` | `1.2` | `0.0` |
| `lsd-draft` | `Full` | `1920` by `1080` | **`24.36`** | `8.5` | `18.3` | `1.6` | `0.0` |
| `dmt-draft` | `1280` | `1280` by `720` | `28.60` | `8.7` | `14.0` | `1.2` | `0.0` |
| `dmt-draft` | `Full` | `1920` by `1080` | **`18.79`** | `7.6` | `23.7` | `1.4` | `0.0` |
| `deliriants-draft` | `1280` | `1280` by `720` | **`15.01`** | `7.9` | `43.7` | `1.1` | `0.0` |
| `deliriants-draft` | `Full` | `1920` by `1080` | **`10.31`** | `7.4` | `72.4` | `1.4` | `0.0` |
| `ketamine-draft` | `1280` | `1280` by `720` | `30.00` | `8.5` | `1.3` | `1.1` | `0.0` |
| `ketamine-draft` | `Full` | `1920` by `1080` | `30.07` | `7.7` | `7.5` | `1.5` | `0.0` |

### 2. Default course (`rise = third`, `fall = third`), intensity `1`, version `0` (RTX 5070, headless)

Each row run in a fresh page and read from `#timing` at `16.0 s` (`0:15 / 0:30`, middle of the `10` to `20 s` plateau).

| Profile | Draw size | Drawn at | New frames drawn a second | Reading the video | The draw | The flash count | The read-back |
|---|---|---|---:|---:|---:|---:|---:|
| `psilocybin-draft` | `1280` | `1280` by `720` | `29.76` | `8.8` | `12.4` | `1.2` | `0.0` |
| `psilocybin-draft` | `Full` | `1920` by `1080` | `25.10` | `8.1` | `19.7` | `1.6` | `0.0` |
| `lsd-draft` | `1280` | `1280` by `720` | `29.99` | `8.4` | `11.4` | `1.1` | `0.0` |
| `lsd-draft` | `Full` | `1920` by `1080` | `27.94` | `8.5` | `17.5` | `1.6` | `0.0` |
| `dmt-draft` | `1280` | `1280` by `720` | `29.63` | `8.0` | `12.7` | `1.0` | `0.0` |
| `dmt-draft` | `Full` | `1920` by `1080` | **`21.09`** | `7.9` | `20.9` | `1.5` | `0.0` |
| `deliriants-draft` | `1280` | `1280` by `720` | **`12.41`** | `8.2` | `53.4` | `1.1` | `0.0` |
| `deliriants-draft` | `Full` | `1920` by `1080` | **`11.17`** | `8.0` | `65.1` | `1.5` | `0.0` |
| `ketamine-draft` | `1280` | `1280` by `720` | `29.99` | `8.8` | `4.0` | `1.3` | `0.0` |
| `ketamine-draft` | `Full` | `1920` by `1080` | `29.89` | `8.4` | `8.9` | `1.7` | `0.0` |

### 3. What is slow (ablations via `#profile-file` for every row under `25` fps)

Measured on copies of the live published JSONs loaded through `#profile-file` (course off, intensity `1`, version `0`, RTX 5070, headless).

#### Root cause found by halving, leave-one-out, and code check

The WebGL effect shaders themselves remain fast (`0.9` to `7.5 ms` total at `Full` once motion tracking is removed, matching GP-12's `1.5` to `6.7 ms`). **Almost the entire slowdown since GP-12 comes from `lib/follow.js` (`createFollow`):** each call to `follow.at(...)` draws a downscaled frame, runs a synchronous `gl.readPixels` GPU-to-CPU stall, and runs a coarse-to-fine + Lucas-Kanade search on the main thread, costing **`~9` to `12 ms` per frame per instance** (all of which is counted inside `the draw` while `the read-back` still displays `0.0`).

Across the five drafts on the published page:
- **`ketamine-draft`** triggers **`0`** `follow` runs (`follows: []`, `dims: []`, `createFollow: []`, no `settle`) and stays at `30.0` fps (`1.3` / `7.5 ms`).
- **`psilocybin-draft`**, **`lsd-draft`**, and **`dmt-draft`** each trigger **`1`** session-level `follow` run (`lib/render.js` creates `this.follow` whenever any effect declares `follows: true` or `dims: true`, or when `settle` is present: `drifting`, `symmetrical-texture-repetition`, `environmental-patterning`, plus `settle` in `psilocybin-draft` and `lsd-draft`). That single `~10` to `12 ms` stall plus `environmental-patterning`'s full-resolution Gaussian blurs (`~2` to `5 ms` at `Full`) pushes total frame time (`grab + draw + count`) over `30` to `33 ms` at `Full`.
- **`deliriants-draft`** triggers **`5` separate `follow.at()` runs every single frame**: one session-level `follow` for `drifting` (`follows: true`), PLUS **four private `createFollow(gpu)` instances** inside `long-shadows`, `twitches`, `projections`, and `apparitions` (`5 x ~10 to 12 ms = ~50 to 60 ms/frame`). That alone explains why `deliriants-draft` fell from `1.2` / `2.4 ms` in GP-12 to `43.7` / `72.4 ms` (`15.0` / `10.3` fps) today.

#### Measured ablation table

| Draft & size | Variant loaded via `#profile-file` | New frames/s | The draw (ms) | Delta vs file baseline |
|---|---|---:|---:|---|
| `deliriants-draft` `1280` | Baseline (file) | `13.93` | `48.6` | baseline |
| `deliriants-draft` `1280` | Without `closed` | `13.94` | `47.3` | `-1.3 ms` (negligible) |
| `deliriants-draft` `1280` | Drop first half (`0..5`: `drifting`, `long-shadows`, `twitches`, `visual-acuity-suppression`, `projections`, `colour-suppression`) | `28.00` | `10.1` | `-38.5 ms` (removes 4 of 5 `follow`s) |
| `deliriants-draft` `1280` | Drop second half (`6..12`, incl. `apparitions`) | `14.71` | `38.5` | `-10.1 ms` (removes 1 of 5 `follow`s) |
| `deliriants-draft` `1280` | Drop `projections` alone | `14.58` | `35.7` | `-12.9 ms` |
| `deliriants-draft` `1280` | Drop `long-shadows` alone | `14.56` | `36.3` | `-12.3 ms` |
| `deliriants-draft` `1280` | Drop `apparitions` alone | `14.29` | `36.8` | `-11.8 ms` |
| `deliriants-draft` `1280` | Drop `visual-haze` alone | `13.98` | `46.0` | `-2.6 ms` |
| `deliriants-draft` `1280` | Drop the 4 private-`createFollow` effects (`long-shadows`, `twitches`, `projections`, `apparitions`), keeping `drifting` (`1` `follow`) | **`30.03`** | **`9.1`** | **`-39.5 ms`** |
| `deliriants-draft` `1280` | Drop all 5 `follow` effects (the 4 above + `drifting`, `0` `follow`s) | **`29.19`** | **`0.9`** | **`-47.7 ms`** (all 8 remaining effects take `0.9 ms`) |
| `deliriants-draft` `Full` | Baseline (file) | `10.31` | `57.8` | baseline |
| `deliriants-draft` `Full` | Without `closed` | `10.19` | `57.4` | `-0.4 ms` (negligible) |
| `deliriants-draft` `Full` | Drop first half (`0..5`) | `28.60` | `11.5` | `-46.3 ms` |
| `deliriants-draft` `Full` | Drop second half (`6..12`) | `14.17` | `45.6` | `-12.2 ms` |
| `deliriants-draft` `Full` | Drop `apparitions` alone | `14.51` | `44.4` | `-13.4 ms` |
| `deliriants-draft` `Full` | Drop `twitches` alone | `14.10` | `45.1` | `-12.7 ms` |
| `deliriants-draft` `Full` | Drop `drifting` alone | `14.21` | `45.5` | `-12.3 ms` |
| `deliriants-draft` `Full` | Drop `long-shadows` alone | `14.01` | `46.1` | `-11.7 ms` |
| `deliriants-draft` `Full` | Drop `projections` alone | `14.60` | `47.3` | `-10.5 ms` |
| `deliriants-draft` `Full` | Drop `visual-acuity-suppression` alone | `13.01` | `52.7` | `-5.1 ms` |
| `deliriants-draft` `Full` | Drop `colour-suppression` / `visual-haze` alone | `11.07` / `10.14` | `56.4` / `57.9` | `-1.4` / `+0.1 ms` |
| `deliriants-draft` `Full` | Drop the 4 private-`createFollow` effects (`1` `follow` left) | **`28.58`** | **`12.2`** | **`-45.6 ms`** |
| `deliriants-draft` `Full` | Drop all 5 `follow` effects (`0` `follow`s) | **`29.19`** | **`1.7`** | **`-56.1 ms`** (all 8 remaining effects take `1.7 ms`) |
| `dmt-draft` `Full` | Baseline (file) | `15.91` | `22.4` | baseline |
| `dmt-draft` `Full` | Without `closed` | `15.70` | `22.2` | `-0.2 ms` |
| `dmt-draft` `Full` | Drop first half (`0..7`, removes all `follows`/`dims` effects) | **`29.96`** | **`6.3`** | **`-16.1 ms`** |
| `dmt-draft` `Full` | Drop second half (`8..15`, `choices` also removed so it loads) | `28.55` | `15.5` | `-6.9 ms` (`geometry` + `tunnel` + `transformations`) |
| `dmt-draft` `Full` | Drop `drifting` + `symmetrical-texture-repetition` (`environmental-patterning` still triggers `this.follow`) | `20.04` | `20.6` | `-1.8 ms` (`this.follow` still active via `dims: true`) |
| `dmt-draft` `Full` | Drop `drifting` + `symmetrical-texture-repetition` + `environmental-patterning` (`0` `follow`s) | **`29.80`** | **`7.5`** | **`-14.9 ms`** |
| `psilocybin-draft` `Full` | Baseline (file) | `23.62` | `19.8` | baseline |
| `psilocybin-draft` `Full` | Without `closed` / without `settle` (each alone) | `22.40` / `23.96` | `20.0` / `19.9` | `+0.2` / `+0.1 ms` (other effects still trigger `this.follow`) |
| `psilocybin-draft` `Full` | Drop `environmental-patterning` alone | `27.76` | `14.7` | `-5.1 ms` (Gaussian blur cost at `Full`) |
| `psilocybin-draft` `Full` | Drop `symmetrical-texture-repetition` / `texture-liquidation` / `visual-acuity-enhancement` alone | `27.01` / `26.76` / `27.21` | `18.6` / `18.5` / `18.7` | `-1.1` to `-1.3 ms` each |
| `psilocybin-draft` `Full` | Drop `drifting` + `symmetrical-texture-repetition` + `environmental-patterning` (`settle` still triggers `this.follow`) | `27.31` / `29.59` | `13.4` | `-6.4 ms` (`this.follow` still active via `settle`) |
| `psilocybin-draft` `Full` | Drop `drifting` + `symmetrical-texture-repetition` + `environmental-patterning` + `settle` (`0` `follow`s) | **`30.00`** | **`3.2`** | **`-16.6 ms`** (`-10.2 ms` from removing `this.follow`!) |
| `lsd-draft` `Full` | Baseline (file) | `28.01` | `16.8` | baseline (Step 1 was `24.36` fps / `18.3 ms`) |
| `lsd-draft` `Full` | Without `closed` / without `settle` (each alone) | `26.38` / `26.78` | `17.1` / `17.1` | `+0.3 ms` each |
| `lsd-draft` `Full` | Drop `environmental-patterning` alone | `28.43` | `14.8` | `-2.0 ms` |
| `lsd-draft` `Full` | Drop `drifting` + `symmetrical-texture-repetition` + `environmental-patterning` (`settle` still triggers `this.follow`) | `30.03` | `12.0` | `-4.8 ms` (`this.follow` still active via `settle`) |
| `lsd-draft` `Full` | Drop `drifting` + `symmetrical-texture-repetition` + `environmental-patterning` + `settle` (`0` `follow`s) | **`30.00`** | **`2.2`** | **`-14.6 ms`** (`-9.8 ms` from removing `this.follow`!) |

*(Note on `dmt-draft`: leaving any single effect out of `dmt-draft` while `environmental-patterning` remained kept `this.follow` running and drew `27.0` to `29.9 ms`, `15.0` fps; dropping all three `follows`/`dims` entries together immediately dropped `draw` to `7.5 ms` and restored `29.80` fps.)*

### 4. Headed window check (RTX 5070, course off, intensity `1`, `180 Hz` desktop display)

Measured in a visible headed Chrome window (`1360` by `840` viewport) over `6 s` of play after `4 s` warmup, recording both `#timing` and main-thread `requestAnimationFrame` frame-to-frame intervals (`p50`, `p95`, `max`, and count of stalls `> 50 ms`).

| Profile | Draw size | `#timing` new frames/s | `#timing` draw / grab (ms) | `rAF` rate / `p50` / `p95` / `max` (ms) | Stalls `> 50 ms` (in `6 s`) | Visual / cadence check |
|---|---|---:|---:|---|---:|---|
| `psilocybin-draft` | `1280` | `30.00` | `12.2` / `8.4` | `90.8 Hz` / `5.6` / `22.3` / `27.7` | `0` | Smooth; no stutter (`max 27.7 ms < 33.3 ms`). |
| `psilocybin-draft` | `Full` | **`16.76`** | `23.0` / `8.1` | `99.1 Hz` / `5.6` / `33.4` / `39.0` | `0` | **Worse headed than headless** (`16.76` vs `20.22` fps): total frame time (`32.6 ms`) crosses the `33.3 ms` frame period and drops nearly every other video frame. |
| `lsd-draft` | `1280` | `30.03` | `11.6` / `8.3` | `97.8 Hz` / `5.6` / `22.3` / `27.8` | `0` | Smooth; no stutter. |
| `lsd-draft` | `Full` | `25.50` | `17.6` / `7.6` | `84.8 Hz` / `5.6` / `27.8` / `33.5` | `0` | Borderline (`max 33.5 ms` clips an occasional frame; a second headed read gave `28.02` fps). |
| `dmt-draft` | `1280` | `28.39` | `14.0` / `8.5` | `89.8 Hz` / `5.6` / `27.7` / `27.9` | `0` | Smooth; no stutter (`max 27.9 ms`). |
| `dmt-draft` | `Full` | **`15.71`** | `23.0` / `7.4` | `108.0 Hz` / `5.6` / `33.3` / `38.9` | `0` | **Worse headed than headless** (`15.71` vs `18.79` fps): crosses `33.3 ms` and halves to `~15` fps. |
| `deliriants-draft` | `1280` | **`14.21`** | `43.6` / `7.9` | `57.5 Hz` / `5.6` / `55.6` / `61.2` | **`53`** | Visible heavy stutter (`53` main-thread stalls `> 50 ms` in `6 s`; plays at half rate). |
| `deliriants-draft` | `Full` | **`9.80`** | `78.8` / `7.7` | `35.8 Hz` / `5.6` / `88.9` / `100.0` | **`59`** | Severe slideshow (`59` stalls `> 50 ms`, up to `100 ms` per frame; `~10` fps). |
| `ketamine-draft` | `1280` | `29.99` | `1.2` / `8.4` | `150.6 Hz` / `5.6` / `11.2` / `11.5` | `0` | Completely smooth (`max 11.5 ms`). |
| `ketamine-draft` | `Full` | `29.86` | `8.8` / `8.0` | `114.8 Hz` / `5.6` / `16.8` / `27.8` | `0` | Smooth; no stutter. |

**Is `#timing` honest?** Yes for the frame rate: every draft whose `#timing` read `28` to `30` fps had `0` `rAF` stalls over `28 ms` and kept up cleanly in the headed window, while every draft that stuttered (`deliriants-draft` at `1280` and `Full`, and `psilocybin-draft` and `dmt-draft` at `Full`) showed the drop right in `#timing`. The one misleading label in `#timing` is **`the read-back 0.0`**, which times only the whole-frame canvas readback (`read: false`) and hides `lib/follow.js`'s per-frame `gl.readPixels` stalls inside `the draw`.

### 5. Processor's own graphics (AMD Radeon(TM) Graphics, Step 1 settings, headless)

Launched with `--force_low_power_gpu` (no system settings changed). Renderer: `ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164E) Direct3D11 vs_5_0 ps_5_0, D3D11)`.

| Profile | Draw size | Drawn at | New frames drawn a second | Reading the video | The draw | The flash count | The read-back |
|---|---|---|---:|---:|---:|---:|---:|
| `psilocybin-draft` | `1280` | `1280` by `720` | **`5.81`** | `12.7` | `135.1` | `3.9` | `0.0` |
| `psilocybin-draft` | `Full` | `1920` by `1080` | **`1.57`** | `13.2` | `593.3` | `6.2` | `0.0` |
| `lsd-draft` | `1280` | `1280` by `720` | **`7.34`** | `13.2` | `94.6` | `4.0` | `0.0` |
| `lsd-draft` | `Full` | `1920` by `1080` | **`2.31`** | `11.4` | `356.1` | `5.4` | `0.0` |
| `dmt-draft` | `1280` | `1280` by `720` | **`4.61`** | `12.3` | `174.5` | `3.9` | `0.0` |
| `dmt-draft` | `Full` | `1920` by `1080` | **`1.55`** | `11.5` | `604.0` | `5.5` | `0.0` |
| `deliriants-draft` | `1280` | `1280` by `720` | **`5.69`** | `13.0` | `139.6` | `3.9` | `0.0` |
| `deliriants-draft` | `Full` | `1920` by `1080` | **`3.14`** | `11.1` | `287.8` | `5.3` | `0.0` |
| `ketamine-draft` | `1280` | `1280` by `720` | **`14.99`** | `13.3` | `20.7` | `4.1` | `0.0` |
| `ketamine-draft` | `Full` | `1920` by `1080` | **`8.02`** | `12.1` | `86.0` | `5.8` | `0.0` |

### Summary and proposal for `WB-51` (judgment, separate from measurements)

1. **Fix `lib/follow.js` first (biggest win on discrete GPUs):**
   - **Immediate one-line-scale win in `deliriants-draft`:** `long-shadows`, `twitches`, `projections`, and `apparitions` currently create four private `createFollow(gpu)` instances instead of sharing the session's `info.moved` (unlike `drifting` and `symmetrical-texture-repetition`). Sharing the session's single `follow` recovers **`~40` to `46 ms/frame`** immediately (`10.3` to `28.6` fps at `Full`, `15.0` to `30.0` fps at `1280` on RTX 5070).
   - **Next win across all four drafts (`psilocybin`, `lsd`, `dmt`, `deliriants`):** a single `follow.at()` still costs **`~10` to `12 ms/frame`** on RTX 5070 because its synchronous `gl.readPixels` stalls the D3D11 pipeline. Making that readback asynchronous via a WebGL2 pixel buffer object (PBO, 1-frame-lagged readback) or moving the coarse shift check onto the GPU removes the remaining `~10` to `12 ms` stall and restores `Full` (`1920` by `1080`) on RTX 5070 to `~29` to `30` fps on all five drafts (`environmental-patterning`'s `2` to `5 ms` Gaussian blur at `Full` is secondary once `follow` stops stalling).
2. **Keep `WB-51` for integrated / weak GPUs:** on the AMD Radeon(TM) Graphics iGPU, even `ketamine-draft` (`0` `follow`s) runs `8.02` fps at `Full` and `14.99` fps at `1280`, and the other four drafts run `1.55` to `3.14` fps at `Full` (`4.61` to `7.34` fps at `1280`). Auto-downscaling (`WB-51`) is genuinely needed for weak/integrated GPUs, while mending `lib/follow.js` fixes discrete-GPU playback without shrinking the picture.

---

## Part B: the misheard speech (`auditory-misinterpretation`)

### 1. Clips rendered, flash counts, and loudness figures

- **Input clip:** `out/gm-056/indoor_room_ambient.mp4` (`640` by `360`, `24.000 fps`, `20.00 s`, empty dim indoor hallway video with no people, paired with synthesized ordinary indoor room sound at `48 kHz` stereo: steady `60/120/180/240 Hz` refrigerator/HVAC hum, broadband ventilation airflow spanning `120` to `3500 Hz`, and a faint `1 Hz` wall-clock tick; zero speech in the input; overall RMS `-26.7 dBFS`, peak `-12.4 dBFS`, spectral centroid `555.3 Hz`).
- **Render settings:** `tools/page_clip.mjs` from `origin/main` (`49910ec`) at intensity `1`, version `0`, `20.00 s` (`480` frames), `360` lines. Output folder: `out/gm-056/`.
  1. `deliriants-main-100-360p.mp4`: `web/profiles/deliriants-draft.json` as on `main` (`auditory-misinterpretation` `amount = 0.8` at `1.0`, `every = 6.5 s`, `length = 2.2 s`, `bands = 14`).
  2. `deliriants-no-misinterp-100-360p.mp4`: identical copy with only `sound[1]` (`auditory-misinterpretation`)'s `amount` curve set to `[[0, 0], [1, 0]]`, leaving the entry in its second slot so no other sound entry's seed moved.

| Clip (`out/gm-056/`) | Page flash count | `sensorium flash` worst window / block / share | `sensorium loudness --level` (input raised `+3.77 dB`, level cap `-21.86 dB`, ch cap `-21.71 dB`, peak `-8.84 dB`, high `0.4 s` `-30.50 dB`, `8 s` `-31.55 dB`) |
|---|---|---|---|
| `deliriants-main-100-360p.mp4` | `0.50` flashes/s (input `0.50`), share `0.000`, over rule: no | `0.5` (`11.54 s`) / `1.0` (`7.29 s`) / `0.0%` (within limit) | **Within caps:** largest sample `-9.09 dB`, loudest `0.4 s` all `-23.16 dB`, one ch `-22.04 dB`, high `0.4 s` `-30.83 dB`, high `8 s` `-36.39 dB` |
| `deliriants-no-misinterp-100-360p.mp4` | `0.50` flashes/s (input `0.50`), share `0.000`, over rule: no | `0.5` (`11.54 s`) / `1.0` (`7.29 s`) / `0.0%` (within limit) | **Within caps:** largest sample `-9.09 dB`, loudest `0.4 s` all `-23.16 dB`, one ch `-22.05 dB`, high `0.4 s` `-30.83 dB`, high `8 s` `-36.39 dB` |

### 2. Measured burst timings, levels, and spectrum (`main` minus `no-misinterp`)

Subtracting the two rendered WAV tracks (`diff = main - no_misinterp`) isolates `auditory-misinterpretation` cleanly (`overall RMS = -43.1 dBFS`, `peak = -17.1 dBFS`) into **three `2.25 s` bursts** over the `20 s` clip:

| Burst | Active time (s) | Duration | `diff` RMS (dBFS) | `main` vs `no-misinterp` RMS in burst (dBFS) | `diff` vs `no-misinterp` / vs original room sound | What overlaps it |
|---|---|---:|---:|---:|---|---|
| **Burst 1** | `4.50` to `6.75` | `2.25 s` | `-39.6` (peak `-37.6` at `6.50 s`) | `-28.6` vs `-28.3` | `-11.3 dB` / `-11.2 dB` | Active `auditory-hallucination` voices (`-28.3 dBFS`) completely mask it. |
| **Burst 2** | `10.75` to `13.00` | `2.25 s` | `-39.6` (`-39.5` in `10.75` to `12.00 s` gap; peak `-37.3` at `12.50 s`) | `-40.0` vs `-36.9` in quiet gap (`-31.6` vs `-31.1` full burst) | `-2.6 dB` in gap (`-8.5 dB` full) / `-11.8 dB` vs orig | First `1.25 s` (`10.75` to `12.00 s`) sits in a quiet muffled-room gap; voices re-enter at `12.0 s`. |
| **Burst 3** | `16.75` to `19.00` | `2.25 s` | `-38.1` (`-37.3` in `17.00` to `18.50 s` gap; peak `-35.2` at `17.50 s`) | `-37.3` vs `-35.5` in quiet gap (`-31.9` vs `-31.3` full burst) | `-1.9 dB` in gap (`-6.8 dB` full) / `-10.5 dB` vs orig | Quiet muffled-room gap across `17.00` to `18.50 s`; voices re-enter at `18.5 s`. |

**Spectral measurement of why the bursts sound dark and quiet:** `auditory-suppression` (`muffling 0.85`, `cutoff 800 Hz`, `quieting 0.35`) runs *before* `auditory-misinterpretation` and collapses the room sound's spectral centroid from `555.3 Hz` (`15.1%` in `1.0` to `3.5 kHz`) down to `181.5 Hz` (`63.2%` in `50` to `300 Hz`, only `1.0%` in `1.0` to `3.5 kHz`). Consequently, `auditory-misinterpretation`'s isolated difference retains `64.2%` to `65.3%` of its energy below `300 Hz` and only `4.0%` to `4.2%` in `1.0` to `3.5 kHz` (centroid `328` to `438 Hz`), while chopping energy out of the room bed drops `main` by `1.8` to `3.1 dB` below `no-misinterp` during the quiet gaps (`-40.0` vs `-36.9 dBFS` in Burst 2; `-37.3` vs `-35.5 dBFS` in Burst 3).

### 3. Listening findings (heard directly on full mixes, `3 s` A/B slices around Bursts 2 and 3, and `+12 dB` isolated difference)

1. **Can any word be understood in the first clip, and at which seconds?**
   - **From `auditory-misinterpretation`:** no intelligible word at any second. Across all three bursts (`4.50` to `6.75`, `10.75` to `13.00`, `16.75` to `19.00 s`), even when isolated and boosted `+12 dB`, it produces zero recognizable words, only a soft, dark, choppy syllabic flutter (`~3` to `5` soft envelope pulses a second) in the low-mid hum.
   - **From `auditory-hallucination` (identical in both clips):** the separate wordless voice bursts (`~0.5` to `7.5`, `12.0` to `15.2`, `18.5` to `20.0 s`) produce murmured/whispered speech-cadence fragments (closest to syllable-like babble around `1.0` to `3.0 s` and `18.6` to `19.8 s`), with no clear full words or sentences.
2. **Does it read as speech heard through a wall, as someone speaking in the room, or as the clip's sound put through a filter?**
   - In the full unboosted mix, it reads primarily as **the clip's muffled room hum put through a rhythmic low-pass / choppy envelope filter**, and only at the very edge of **extremely faint, thick-wall muffled murmur** during the silent-voice gaps (`10.75` to `12.00 s` and `17.00` to `18.50 s`). It never reads as someone speaking in the room.
3. **When it is heard, for how long, and how loud against the room's own sound:**
   - Heard only during the quiet gaps of Burst 2 (`10.75` to `12.00 s`, `~1.25 s` exposed) and Burst 3 (`17.00` to `18.50 s`, `~1.50 s` exposed); Burst 1 (`4.50` to `6.75 s`) and the tails of Bursts 2 and 3 are completely masked by `auditory-hallucination`.
   - Against the **muffled room bed** (`-35.5` to `-36.9 dBFS`), the difference sits `-1.9` to `-2.6 dB` below the bed (`-0.4 dB` at its single loudest `0.25 s` window at `17.50 s`), while making the room hum audibly dip `1.8` to `3.1 dB` quieter rather than rising above it. Against the **original room sound** (`-26.8` to `-28.4 dBFS`), it sits `10.5` to `11.8 dB` quieter.
4. **Can `auditory-hallucination` and `auditory-misinterpretation` be told apart by ear?**
   - **Yes, immediately.** `auditory-hallucination` sits `~10` to `12 dB` louder (`-25` to `-28 dBFS`), stereo-wide, crisp-consonant, and strongly mid-band (`65.3%` in `300` to `1000 Hz`), reading unmistakably as whispered/murmured voices in a reverberant room. `auditory-misinterpretation` sits `10` to `12 dB` quieter, narrow/centered, heavily bass-weighted (`64%` to `65%` below `300 Hz`), and sounds like a brief rhythmic pumping/flutter of the background HVAC hum itself rather than a speaker.

### 4. Proposals in words only (judgment; nothing further drawn)

Because `auditory-misinterpretation` currently reads mostly as a **filtered, dipping hum** rather than recognizable misheard speech, three changes to try in a later pass (all guessed):

1. **Place `auditory-misinterpretation` before `auditory-suppression` (or raise `auditory-suppression`'s `cutoff` at `1.0` from `800 Hz` to `1200` to `1400 Hz`):** `auditory-suppression`'s `800 Hz` low-pass strips `94%` of the `1.0` to `3.5 kHz` band before `auditory-misinterpretation` runs, starving its upper speech-formant bands (F2 and F3). Shaping the room air *before* wall-muffling lets vowel/consonant contours form first and then be warmed by the muffling rather than trying to vocode a `181 Hz` rumble.
2. **Use `bands: 10` to `12` (slightly wider formant bands than `14`) and `length: 2.6` to `3.0 s`:** slightly wider bands preserve more mid-band energy per syllable (avoiding the `-2` to `-3 dB` bed dip during bursts), and a `2.6` to `3.0 s` phrase gives enough syllable contour for the ear to hear a speech cadence before it dissolves back into hum.
3. **Keep `every: 6.5` to `8.0 s` and `amount: 0.8` (up to `0.85` at `1.0`):** burst pacing (`2.25 s` every `~6.2 s`) is already natural; fixing the band starvation ahead of it is the main lever.

