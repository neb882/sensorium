# Reply 053: the five drafts' warps and trails on video 1's scale

**Date:** 2026-12-07. **In reply to:** `docs/exchange/053-the-drafts-warps-and-trails-on-video-1s-scale.request.md`. **Code tested:** `origin/main` at `5ff055f`, rendered through `tools/page_clip.mjs` (`--rise 0 --fall 0 --seconds 30 --height 540`, `version 0`). **Sheet:** `docs/exchange/053/drafts-warps-at-1.jpg` on branch `gm-053` (`fb40035`, `245,354` bytes, drawn solely from the `forest` still).

---

## 1. Input, method, blink windows, and flash counts

- **Still input:** `forest` from `tools/scenes.py`, held for `30.00 s` at `30.000 fps`, `960 by 540`, no sound (`ffmpeg -loop 1`). Every measured motion is the draft's own (`0.0000 H/s` input floor).
- **Measurement window and method:** last `15 s` (`15.0` to `30.0 s`) of each clip, downsampled to `480 by 270`, Farneback dense optical flow on `0.2 s` steps (`dt = 0.2 s`, no camera stabilisation), plus `estimateAffinePartial2D` on tracked corners for whole-frame zoom (`%/s`) and roll (`deg/s`), 1-second accumulated displacement (`1 s p98` across the inner frame and `mid p90` in the middle third), and horizontal velocity autocorrelation half-height diameter (`patch` in `H`), matching reply 052 part B section 3.
- **Closed-eye blink spells excluded:** every draft on `main` has `blinks` with closed-eye patterns (`closed`), and in all 15 clips a blink spell falls inside `15.0` to `30.0 s` (and covers `20.0 s` in all five drafts at `1.0`). Using each draft's exact `web/effects/blinks.js` schedule (padded by `0.10 s` before closing and `0.35 s` after opening to exclude lid sweeps and post-blink linger), all closed-eye and transition steps are excluded from open-eye warp measurements:
  - `psilocybin-draft`: shut `18.0` to `22.0 s` (`0.5`), `17.5` to `22.0 s` (`0.75`), `17.0` to `22.0 s` (`1.0`).
  - `lsd-draft`: shut `20.35` to `23.9 s` (`0.5`), `20.0` to `23.9 s` (`0.75`), `19.6` to `23.9 s` (`1.0`).
  - `dmt-draft`: shut `19.0` to `24.3 s` (`0.5`), `18.25` to `24.3 s` (`0.75`), `17.5` to `24.3 s` (`1.0`).
  - `ketamine-draft`: shut `13.05` to `20.1 s` (`0.5`, half-closed `closed = 0.5`), `11.8` to `20.1 s` (`0.75`), `10.55` to `20.1 s` (`1.0`).
  - `deliriants-draft`: shut `14.35` to `20.0 s` (`0.5`), `13.6` to `20.0 s` (`0.75`), `12.85` to `20.0 s` (`1.0`).
- **Sheet note (`gm-053`):** because `20.0 s` lies inside each draft's blink or lid opening at `1.0`, `docs/exchange/053/drafts-warps-at-1.jpg` pairs an open-eye frame (`26.8 s` for `psilocybin-draft` at its `4.3 s` swell peak; `25.2 s` for the other four drafts) with each draft's mean open-eye optical-flow speed map over `15.0` to `30.0 s` (`0` to `0.025 H/s` scale for the four scene-preserving drafts; `0` to `0.250 H/s`, 10x scale, for `dmt-draft`).
- **Video 1 unaltered baseline reminder (reply 052 part B, `15.5` to `30.0 s`):** `patch ~ 0.37 H`, `1 s p98 = 0.025 H` (`mid p90 = 0.014 H`), `mid = 0.0081 H/s`, `edge = 0.0079 H/s`, `p95 = 0.0161 H/s`, `zoom = 0.48%/s`, `roll = 1.46 deg/s`. Video 1 carries a small locked-off camera and foliage floor of about `0.008 H/s`, whereas the `forest` still has a `0.000 H/s` floor.

### Page flash counts for all 15 clips

| Clip | Intensity | Page worst window (flashes/s) | Page worst share | Page over rule | `sensorium flash` worst window / single block / share |
|---|---:|---:|---:|---|---|
| `psilocybin-draft` | `0.50` | `0.50` (input `0.00`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `psilocybin-draft` | `0.75` | `0.50` (input `0.00`) | `0.000` | no | `0.5` / `0.5` / `0.0%` (within limit) |
| `psilocybin-draft` | `1.00` | `0.50` (input `0.00`) | `0.000` | no | `0.5` / `1.5` / `0.0%` (within limit) |
| `lsd-draft` | `0.50` | `0.50` (input `0.00`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `lsd-draft` | `0.75` | `1.00` (input `0.00`) | `0.000` | no | `1.0` / `1.0` / `0.0%` (within limit) |
| `lsd-draft` | `1.00` | `1.50` (input `0.00`) | `0.000` | no | `1.5` / `2.0` / `0.0%` (within limit) |
| `dmt-draft` | `0.50` | `1.50` (input `0.00`) | `0.000` | no | `1.5` / `2.0` / `0.0%` (within limit) |
| `dmt-draft` | `0.75` | `2.00` (input `0.00`) | `0.003` | no | `2.0` / `3.5` / `0.3%` (within limit) |
| `dmt-draft` | `1.00` | **`4.00`** (input `0.00`) | **`0.181`** | **yes** | **`4.0`** (from `1.27 s`) / `5.5` / `17.2%` (**over limit**) |
| `ketamine-draft` | `0.50` | `0.50` (input `0.00`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `ketamine-draft` | `0.75` | `0.50` (input `0.00`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `ketamine-draft` | `1.00` | `1.00` (input `0.00`) | `0.000` | no | `1.0` / `1.5` / `0.0%` (within limit) |
| `deliriants-draft` | `0.50` | `0.50` (input `0.00`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `deliriants-draft` | `0.75` | `0.50` (input `0.00`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `deliriants-draft` | `1.00` | `0.50` (input `0.00`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |

**Warning:** `dmt-draft` at intensity `1.0` exceeds the flash limit (`4.00` flashes/s in the worst 6 by 6 window, `5.5` in the worst single block) because `geometry` restyles palettes whole at `2.5 Hz`.

---

## 2. Measurements beside video 1's states

### 2.1 `psilocybin-draft` beside video 1's psilocybin state

| Row | Patch (`H`) | 1 s `p98` disp (`H`) | Mid / Edge / `p95` speed (`H/s`) | Whole-frame zoom / roll | Middle moves? (`mid p90`) | Trails and copies |
|---|---:|---:|---|---|---|
| Draft `0.50` | `0.10` | `0.008` | `0.0020` / `0.0022` / `0.0055` | `0.06%/s` / `0.02 deg/s` | Yes, uniform with edge (`0.006 H`) | `tracers` shows nothing over a still (first in chain). `stepped-copies`: 4 to 5 faint radial outward copies at peak, `0.006` to `0.007 H` apart, `0.028` to `0.033 H` reach, outermost fades first, `4.3 s` swell cycle (`< 0.011 H` at trough). |
| Draft `0.75` | `0.10` | `0.011` | `0.0025` / `0.0024` / `0.0069` | `0.06%/s` / `0.03 deg/s` | Yes, slightly faster than edge (`0.007 H`) | `tracers` none over still. `stepped-copies`: 5 distinct radial outward copies, `0.011 H` apart, `0.052` to `0.059 H` reach at peak (`0.019 H` trough), outermost fades first, `4.3 s` swell cycle. |
| Draft `1.00` | `0.09` | `0.012` | `0.0028` / `0.0025` / `0.0078` | `0.06%/s` / `0.03 deg/s` | Yes, slightly faster than edge (`0.008 H`) | `tracers` none over still. `stepped-copies`: 5 clear radial outward copies, `0.016` to `0.018 H` apart, `0.081` to `0.089 H` reach at peak (`0.028 H` trough), outermost fades first, `4.3 s` swell cycle. |
| Video 1 psilocybin (`83.2` to `96.0 s`) | `0.34` | `0.039` (visual corner fan `0.06` to `0.11`) | `0.0069` / `0.0127` / `0.0249` | `0.91%/s` / `1.47 deg/s` | No (below baseline, `0.015 H`) | 4 to 6 radial outward stepped copies in outer `30%`, `0.012` to `0.022 H` apart, `0.06` to `0.11 H` reach, outermost fades first, `3` to `4 s` swell cycle. |

**Comparison:** At `1.0`, `psilocybin-draft`'s radial `stepped-copies` closely match video 1's count, spacing, reach, outward fade and swell cycle, but its surface warp moves roughly one-third as far in patches one-quarter as wide (`0.09 H` vs `0.34 H`) and moves the middle third slightly more than the edges where video 1 holds the middle still and swells strongly in the outer ring.

---

### 2.2 `lsd-draft` beside video 1's lysergamide state

| Row | Patch (`H`) | 1 s `p98` disp (`H`) | Mid / Edge / `p95` speed (`H/s`) | Whole-frame zoom / roll | Middle moves? (`mid p90`) | Trails and copies |
|---|---:|---:|---|---|---|
| Draft `0.50` | `0.10` | `0.009` | `0.0014` / `0.0033` / `0.0077` | `0.04%/s` / `0.04 deg/s` | Barely (`0.004 H`; edge `2.4x` mid) | None (`tracers` is first in chain and sees a still input; no `stepped-copies`; `drifting` `smear = 0.002 H` only softens slightly). |
| Draft `0.75` | `0.09` | `0.016` | `0.0022` / `0.0048` / `0.0118` | `0.05%/s` / `0.06 deg/s` | Mildly (`0.006 H`; edge `2.2x` mid) | None (`tracers` silent over still; `smear = 0.005 H` soft blur along drift only). |
| Draft `1.00` | `0.09` | `0.022` | `0.0030` / `0.0059` / `0.0163` | `0.06%/s` / `0.07 deg/s` | Mildly (`0.009 H`; edge `2.0x` mid) | None (`tracers` silent over still; `smear = 0.008 H` directional softening only, no discrete copies). |
| Video 1 lysergamides (`47.0` to `58.5 s`) | `0.22` (visual `0.10` to `0.25`) | `0.027` (visual `0.03` to `0.05`) | `0.0076` / `0.0116` / `0.0233` | `0.51%/s` / `1.44 deg/s` | Slightly late (`0.020 H`; edge `1.5x` mid) | No discrete trails. |

**Comparison:** `lsd-draft` at `1.0` matches video 1's lack of trails and its stronger outer-than-middle split (`edge / mid` near `2x`), and comes within roughly 20 to 30 percent of video 1's peak displacement (`0.022 H` vs `0.027 H`), but its eddies are less than half as wide (`0.09 H` vs `0.22 H`) and have no whole-frame breathing zoom.

---

### 2.3 `dmt-draft` beside video 1's DMT state

| Row | Patch (`H`) | 1 s `p98` disp (`H`) | Mid / Edge / `p95` speed (`H/s`) | Whole-frame zoom / roll | Middle moves? (`mid p90`) | Trails and copies |
|---|---:|---:|---|---|---|
| Draft `0.50` | `0.07` | `0.009` | `0.0025` / `0.0031` / `0.0083` | `0.04%/s` / `0.03 deg/s` | Yes, even with edge (`0.006 H`) | None visible (`tracers` follows `drifting` and static `magnification`, whose `0.003 H/s` drift is too slow over a still to form separate copies; no `stepped-copies`). |
| Draft `0.75` | `0.43` | `0.251` | `0.0532` / `0.1667` / `0.2580` | `23.08%/s` / `12.28 deg/s` | Yes, hub streams outward (`0.092 H`) | None (scene replaced inside glowing iris by spinning, streaming `geometry` wheel and `tunnel`). |
| Draft `1.00` | `0.58` | `0.298` | `0.0541` / `0.1762` / `0.2656` | `22.93%/s` / `9.35 deg/s` | Yes, hub streams outward (`0.089 H`) | None (full-frame `geometry` breakthrough switching between wheel and neon hall, restyling at `2.5 Hz`). |
| Video 1 DMT (`227.4` to `238.5 s`) | `0.27` (visual redraw cells `0.04` to `0.12`) | `0.023` (near-zero physical warp) | `0.0086` / `0.0083` / `0.0175` | `0.45%/s` / `1.45 deg/s` | Redrawing covers center (`0.021 H`) | No trails. |

**Comparison:** `dmt-draft` at `0.5` sits right beside video 1's intact-scene DMT state (tiny `0.07 H` cell activity, near-zero warp, no trails, even center and edge), whereas `0.75` and `1.0` enter the draft's breakthrough tunnel, wheel and hall arc and move 10 to 15 times faster (`0.25` to `0.30 H` per second, `23%/s` radial zoom, `9` to `12 deg/s` spin) than video 1 ever does.

---

### 2.4 `ketamine-draft` beside video 1's ketamine state

| Row | Patch (`H`) | 1 s `p98` disp (`H`) | Mid / Edge / `p95` speed (`H/s`) | Whole-frame zoom / roll | Middle moves? (`mid p90`) | Trails and copies |
|---|---:|---:|---|---|---|
| Draft `0.50` | `0.79` | `0.031` | `0.0104` / `0.0071` / `0.0180` | `0.78%/s` / `0.17 deg/s` | Yes, stronger than edge (`0.020 H`) | **None:** `stepped-copies` `reach` and `solidity` curves and wave depths all hit `0` at intensity `0.5`. Horizontal `scenery-slicing` (`8 s` cycle) runs instead. |
| Draft `0.75` | `0.58` | `0.035` | `0.0138` / `0.0036` / `0.0274` | `2.20%/s` / `0.21 deg/s` | Yes, strong inside window (`0.027 H`); outer border dark void | `stepped-copies`: 2 to 3 very faint uniform-direction copies at constructive peaks (`25.2 s`), `0.022` to `0.033 H` apart, `0.075` to `0.10 H` reach, weak farther-first fade (`fade 0.1`), swinging angle (`55 +/- 40 deg` on `7.5 s` cycle), `2.6 s` and `4.7 s` bursts, never held. |
| Draft `1.00` | `0.53` | `0.051` | `0.0166` / `0.0005` / `0.0332` | `3.34%/s` / `0.16 deg/s` | Yes, very strong inside window (`0.038 H`); outer `18%` black void | `stepped-copies`: 3 soft uniform-direction copies at constructive peaks (`25.2 s`, near-vertical ~`85 deg`), `0.037` to `0.056 H` apart, `0.12` to `0.16 H` visible reach inside shrunk window (profile sums up to `0.21 H`), very even farther-first fade (`fade 0.1`), `2.6 s` and `4.7 s` bursts, never held. |
| Video 1 ketamine (`155.2` to `166.5 s`) | `0.44` | `0.041` | `0.0116` / `0.0095` / `0.0223` | `0.81%/s` / `1.45 deg/s` | Yes, strong (`0.025 H`, `+79%` over baseline) | 2 to 3 soft overlapping radial/horizontal copies (`0.015` to `0.03 H` near center, `0.04` to `0.07 H` edges), outermost fades first, `0.8` to `1.5 s` swells (`147` to `159 s`) then held `7.2 s` (`159.5` to `166.7 s`). |

**Comparison:** `ketamine-draft` at `0.5` nearly matches video 1's warp speed and zoom (`0.78%/s` vs `0.81%/s`) but drops `stepped-copies` completely to zero, while at `0.75` and `1.0` `visual-disconnection` and `magnification` drive `3x` to `4x` more zoom (`2.20` to `3.34%/s`) and black out the outer border (`edge = 0.0005 H/s`), and its `stepped-copies` shift uniformly at a steep near-vertical angle twice as far as video 1's horizontal/radial copies without ever holding.

---

### 2.5 `deliriants-draft` beside video 1's deliriant state

| Row | Patch (`H`) | 1 s `p98` disp (`H`) | Mid / Edge / `p95` speed (`H/s`) | Whole-frame zoom / roll | Middle moves? (`mid p90`) | Trails and copies |
|---|---:|---:|---|---|---|
| Draft `0.50` | `0.09` | `0.004` | `0.0030` / `0.0028` / `0.0045` | `0.01%/s` / `0.02 deg/s` | Barely (`0.002 H`) | None (no `tracers`, `stepped-copies`, or radial smear effect in draft). |
| Draft `0.75` | `0.09` | `0.026` | `0.0059` / `0.0047` / `0.0098` | `0.04%/s` / `0.08 deg/s` | Calm (`~0.001 H/s`) except single `jolts` knock (`0.039 H`) | None (no trails or radial smear bursts; `dark-edge` smoke surges on `10 s` loop). |
| Draft `1.00` | `0.09` | `0.029` | `0.0082` / `0.0041` / `0.0127` | `0.05%/s` / `0.12 deg/s` | Calm (`~0.0012 H/s`) except single `jolts` knock at `26.6` to `26.8 s` (`0.15` to `0.17 H/s`, `mid p90 = 0.038 H`) and local apparitions/twitches | None (no trails or radial smear bursts; `dark-edge` smoke surges on `10 s` loop; `twitches` every `3.5 s`; `jolts` every `12 s`). |
| Video 1 deliriant state (`191.4` to `202.5 s`) | `0.39` | `0.047` | `0.0078` / `0.0127` / `0.0254` | `0.88%/s` / `1.44 deg/s` | Barely (`0.014 H`, at baseline) | `1.5` to `4.5 s` radial/zoom smear bursts (`189.5` to `191.5`, `195.0` to `199.5 s`), `0.03` to `0.07 H` streak length, fades all at once as a hazy wash. |

**Comparison:** Between jolts, `deliriants-draft` moves far less than video 1's deliriant state (`~0.0012 H/s` steady middle, `0.005 H/s` `p95`, `0.09 H` patches, `0.05%/s` zoom) and has none of video 1's `1.5` to `4.5 s` outer radial smear bursts, while its single `jolts` knock drives almost all of its measured middle-third displacement (`0.038 H`) where video 1 keeps the middle still and moves the edges (`edge = 0.0127 H/s`).

---

## 3. Proposals (kept apart from measurements)

Every proposal below is **guessed** and leaves open-eye hue untouched in `psilocybin-draft` and `lsd-draft`.

1. **`psilocybin-draft` (guessed):**
   - `drifting`: raise `size` from `0.2` to `0.38` (broader patches nearer video 1's `0.34 H`), lower `reach` from `0.8` to `0.45` (so the middle third stays calm while the outer ring carries the swell), raise `amount` at `0.5 / 0.75 / 1.0` from `0.022 / 0.030 / 0.038` to `0.035 / 0.055 / 0.075` with its `4.3 s` wave depth raised from `0.006 / 0.008 / 0.010` to `0.012 / 0.018 / 0.024`, and raise `speed` from `0.15` to `0.22`.
   - `stepped-copies`: keep `copies` at `5` and `reach` at `0.06` (`0.03` wave) at `1.0`, raise `clear` from `0.12` to `0.28` so copies stay primarily in the outer ring, and shorten the swell wave `period` from `4.3` to `3.6` seconds (inside video 1's `3` to `4 s` cycle).

2. **`lsd-draft` (guessed):**
   - `drifting`: raise `size` from `0.18` to `0.32` (closer to video 1's `0.22 H` eddies), keep `reach` at `0.6`, raise `amount` at `0.75 / 1.0` from `0.038 / 0.060` to `0.045 / 0.070`, and raise `speed` from `0.25` to `0.28`. Keep `stepped-copies` absent.

3. **`dmt-draft` (guessed):**
   - Open-eye stage (`0.5` and below, corresponding to video 1's intact-scene DMT state): lower `drifting` `amount` at `0.4375` to `0.5` from `0.020` to `0.023` down to `0.008` to `0.010` so surfaces redraw in place rather than drifting.
   - Breakthrough stage (`0.75` to `1.0`, both to bring `dmt-draft` at `1.0` back under the 3 flashes/s limit from `4.00` flashes/s and to ease its `23%/s` zoom and `9` to `12 deg/s` spin): lower `geometry` `restyle` at `1.0` from `2.5` to `1.4`, lower `geometry` `inward` from `-0.5` to `-0.25` and `turn` from `8` to `4`, and lower `tunnel` `speed` from `0.4` to `0.22` and `turn` from `6` to `3`.

4. **`ketamine-draft` (guessed):**
   - `stepped-copies`: remove the dead zero at intensity `0.5` by setting `reach` curve at `0.5` to `0.025` (wave depths `0.015` on `2.6 s` and `0.010` on `4.7 s`) and `solidity` curve at `0.5` to `0.15` (wave depths `0.08` and `0.05`); at `1.0`, cap peak reach near video 1's `0.04` to `0.07 H` by setting `reach` curve to `0.045` with `2.6 s` wave depth `0.025` (was `0.12`) and `4.7 s` wave depth `0.015` (was `0.04`); change `angle` curve from `55` to `0` (horizontal) with wave depth `15` (was `40`) and set `rays` to `0.5` so copies spread horizontally/radially rather than streaking vertically.
   - `visual-disconnection` and `magnification`: bring combined whole-frame zoom down from `3.34%/s` toward video 1's `0.81%/s` and restore outer-edge visibility by lowering `visual-disconnection` `distance` at `0.75 / 1.0` from `0.18 / 0.25` to `0.10 / 0.16`, lowering its `11 s` wave depth at `1.0` from `0.10` to `0.035`, and lowering `magnification` `zoom` wave depth at `1.0` from `0.04` to `0.022`.

5. **`deliriants-draft` (guessed):**
   - `drifting`: lower `reach` from `1.0` to `0.55` (keeping the middle calm while letting the outer edges sway), raise `size` from `0.18` to `0.32`, and raise `amount` at `0.75 / 1.0` from `0.010 / 0.012` to `0.020 / 0.028`.
   - `jolts`: if single-frame whole-screen snaps should not dominate middle-third displacement against the calm room floor, lower `size` at `0.75 / 1.0` from `0.034 / 0.050` to `0.020 / 0.030`.
   - Video 1's `1.5` to `4.5 s` hazy radial smear bursts (`0.03` to `0.07 H` streak fading all at once) have no matching effect in `deliriants-draft` today; matching them would require adding a soft radial `stepped-copies` or radial-blur burst effect, only if the draft is meant to carry video 1's outdoor smear bursts alongside its dim indoor room design.
