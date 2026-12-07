# Reply 055: the deliriant draft's new smear measured on video 1's scale

**Date:** 2026-12-07. **Code rendered from:** `origin/main` (`94f41e7`, carrying `deliriants-draft` from `0576fca`). **Part:** complete (one part; two clips drawn, no second round needed since every measured figure sits within half of video 1's).

## 1. Clips rendered and flash counts

- **Input clip:** `indoor_room_speech.mp4` (`960` by `540`, `24.000 fps`, `20.01 s`, dim empty indoor hallway with stairs, doorway trim, and framed picture; no people).
- **Render settings:** `tools/page_clip.mjs` at intensity `0.85`, version `0`, `20.00 s` (`480` frames), `540` lines. Output folder: `out/gm-055/`.
  1. `deliriants-main-085.mp4`: `web/profiles/deliriants-draft.json` from `origin/main` (`14` open-eye effects, ending with `stepped-copies`).
  2. `deliriants-no-smear-085.mp4`: exact copy with only the 14th and final open-eye entry (`stepped-copies`) removed (`13` open-eye effects), keeping every earlier effect's index and seed identical.

Both clips pass `uv run sensorium loudness --level` (within the levelled input's caps).

| Clip (`out/gm-055/`) | Page worst window (flashes/s) | Page worst share | Over rule | `sensorium flash` worst window / block / share |
|---|---:|---:|---|---|
| `deliriants-main-085.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` (from `11.54 s`) / `1.0` (from `7.33 s`) / `0.0%` (within limit) |
| `deliriants-no-smear-085.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` (from `11.54 s`) / `1.0` (from `7.33 s`) / `0.0%` (within limit) |

Adding the `stepped-copies` smear changes neither the page flash count nor `sensorium flash` (`0.50` flashes/s, `0.0%` share on both).

## 2. Measurements (method of Reply 052 Part B plus paired pixel differences)

On this clip, open eyes run from `0.00` to `13.8 s`, followed by a closed-eye blink from `13.8` to `20.0 s` where open-eye `stepped-copies` is inactive (`|diff| = 0.00` across the whole frame). Between open-eye bursts (`2.0` to `4.0 s` and `8.0` to `10.3 s`), codec quantization between the two MP4s sets a uniform noise floor of `mean |diff| = 0.49` to `0.55` levels (`p95 = 2.00`, `max = 5.7` to `9.0` levels) across both outer and central regions.

### A. Burst timing and durations

Using `outer p95 >= 3.0` or `outer max >= 12.0` levels (cleanly above the codec noise floor), three bursts appear during the `0.00` to `13.8 s` open-eye span, matching the two `reach` waves (`period 5.3 s`, `depth 0.06`, `phase 0.1` plus `period 8.9 s`, `depth 0.04`, `phase 0.6` at intensity `0.85`):

- **Burst 1:** `0.29` to `1.46 s` (**`1.21 s`** measured; wave active `0.00` to `1.50 s`, `1.54 s`), peaking at `0.67 s` (`reach = 0.0237 H`, outer `mean = 2.38`, `p95 = 9.00`, `max = 71.0` levels).
- **Burst 2 (strongest):** `4.46` to `7.54 s` (**`3.12 s`** measured; wave active `4.46` to `7.58 s`, `3.17 s`), peaking at `6.08 s` (`reach = 0.0991 H`, outer `mean = 4.95`, `p95 = 16.33`, `max = 62.3` levels).
- **Burst 3:** `10.71` to `12.83 s` (**`2.17 s`** measured; wave active `10.67` to `12.88 s`, `2.25 s`), peaking at `11.71 s` (`reach = 0.0357 H`, outer `mean = 2.85`, `p95 = 11.00`, `max = 39.7` levels).
- **Quiet gaps between bursts:** `3.00 s` (`1.46` to `4.46 s`) and `3.17 s` (`7.54` to `10.71 s`). A fourth theoretical lobe (`14.79` to `17.71 s`, `2.96 s`, peak `0.0705 H`) falls inside the closed-eye stretch (`13.8` to `20.0 s`) and is not drawn.

### B. Radial streak length at strongest burst (`t = 6.08 s`)

Measured along 8 well-separated high-contrast outer-border rays (`r > 0.35 H`, contiguous span where `|diff| >= max(3.0, 0.15 * peak_diff)`):

- **Median radial streak length:** **`0.052 H`** (`28 px` at `H = 540`).
- **Range across the 8 rays:** **`0.022` to `0.098 H`** (`12` to `53 px`, bounded above by the constructive wave peak `reach = 0.0991 H = 53.5 px`).
- On the two weaker bursts, theoretical peak `reach` is `0.0237 H` (Burst 1) and `0.0357 H` (Burst 3).

### C. Spatial reach into the frame and middle baseline (`t = 6.08 s`)

Because `span(540, 960) = 540 = H`, `clear = 0.3` sets a circular clear zone of radius `0.30 H` (`162 px`), ramping smoothly across `CLEAR_RAMP = 0.25 H` (`135 px`) and multiplied by `place = -1` (`0` at center, `1` on all four borders):

- **Inner circle (`r <= 0.30 H`) and inner-third box (`[33%..67%]`):** `mean |diff| = 0.45` (`0.48` for inner-third box), `p95 = 2.00`, `max = 5.3` levels, identical to the between-burst codec floor (`mean = 0.54`, `p95 = 2.00`, `max = 6.0`). **The middle third stays completely at its baseline (`0.00` smear above noise).**
- **Optical flow (`0.2 s` and `1.0 s` Farneback steps, Reply 052 Part B method) during Burst 2 (`4.8` to `7.2 s`):** middle-third speed is `0.0009 H/s` with smear vs `0.0009 H/s` without smear; `1.0 s` `mid p90` displacement is `0.0080 H` with smear vs `0.0080 H` without smear (identical to four decimal places).
- **Transition zone (`r = 0.30` to `0.40 H`):** `r = 0.30` to `0.35 H` has `mean = 0.84`, `max = 7.7`; `r = 0.35` to `0.40 H` has `mean = 1.70`, `max = 24.7`.
- **Outer active ring (`r > 0.35 H`, outside the central ~`37%` circle; outer ~`25%` to `30%` of each border):** `mean = 4.96`, `p95 = 16.33`, `max = 62.3` levels (`42.3%` of the whole frame has `|diff| >= 3.0` levels; `54.2%` has `|diff| >= 2.0` levels).
- **Middle-half rectangular box (`[25%..75%]`):** `mean = 1.19`, `p95 = 4.00`, `max = 28.7` levels. Because a `16:9` middle-half box extends horizontally to `+-240 px = 0.444 H` from center (outside the `0.30 H` clear circle), bright doorway edges at `r = 0.43 H` pick up moderate smear near the left and right edges of the middle-half box even while the central third remains completely untouched.

### D. How each burst fades (measured + watched)

- **Measured ray profile across Burst 2 (`4.50` to `7.75 s`):** as `reach(t)` falls from `0.0991 H` (`6.08 s`) through `0.0882 H` (`6.50 s`), `0.0548 H` (`7.00 s`), `0.0325 H` (`7.25 s`), `0.0084 H` (`7.50 s`), to `0.0000 H` (`7.75 s`), the streak span contracts continuously (`45 px`, `36 px`, `40 px`, `26 px`, `24 px`, `10 px`) while `solidity` stays fixed at `0.7` (`ray_max` stays `44.0` to `54.7` levels through `7.25 s` before dropping steeply from `26.3` at `7.50 s` to `3.0` at `7.75 s`).
- **Watched in full-frame (`burst_strip.jpg`) and `2x` zoomed outer-border strips (`border_zoom.jpg`, upper-left picture frame and right staircase across `3.00`, `5.50`, `6.08`, `6.79`, `7.29 s`):** on all photographic surfaces (the framed picture, hallway shadows, wooden handrail, balusters), the `8` closely spaced copies with `fade = 0.1` fuse into a **single continuous hazy radial smear** with no discrete stair-step copies, and pull smoothly back into the edges as one wash rather than fading copy by copy. Only on razor-thin `1 px` wireframe lines drawn earlier by `projections` (faint text and wireframes near the lower-left border) does a faint `~6.7 px` copy spacing peek out right at the `0.099 H` peak.

## 3. Side-by-side table: `deliriants-draft` (`main`, `0.85`) vs Video 1

| Measure | Video 1 deliriant state (Reply 052 Part B) | `deliriants-draft` on `main` at `0.85` (measured) | Difference |
|---|---|---|---|
| **Burst timing & durations** | Two bursts (`189.5` to `191.5`, `195.0` to `199.5 s`): **`1.5` to `4.5 s`** each; `3.5 s` gap | Three open-eye bursts (`0.29` to `1.46`, `4.46` to `7.54`, `10.71` to `12.83 s`): **`1.21` to `3.12 s`** measured (`1.54` to `3.17 s` wave-active); `3.00` to `3.17 s` gaps | Close match. Opening burst is clipped slightly below `1.5 s` by `t = 0`, and peak burst (`3.12 s`) sits right in the middle of Video 1's `1.5` to `4.5 s` band. |
| **Radial streak length (`H`) at strongest** | **`0.03` to `0.07 H`** across outer borders (strongest `190` to `191` and `196` to `199 s`) | Median **`0.052 H`** across 8 outer rays at Burst 2 peak (range `0.022` to `0.098 H`; theoretical peak `reach = 0.099 H`; Bursts 1 and 3 peak at `0.024` and `0.036 H`) | Median (`0.052 H`) sits dead center of `0.03` to `0.07 H`. Constructive wave overlap at Burst 2 peak (`0.099 H`) briefly overshoots `0.07 H` by ~`0.03 H` (still under `0.10 H`), while Bursts 1 and 3 sit at the lower end. |
| **Outer share covered & middle baseline** | Heavy smear in **outer `~35%`** border ring; middle third stays at baseline (`0.0078 H/s`, `mid p90 = 0.014 H`) | Active outside `r > 0.35 H` (**outer `~42%` to `54%` of frame area**, outer `25%` to `30%` of each border); inner circle `r <= 0.30 H` and inner third box completely untouched (`0.00` above noise; `mid` flow `0.0009` vs `0.0009 H/s`, `mid p90 = 0.0080` vs `0.0080 H`) | Middle third holds baseline cleanly. On `16:9`, the circular `clear = 0.3` leaves horizontal mid-half edges (`r = 0.43 H`) slightly inside the smear ramp (`max = 28.7` levels at `x = 0.25 W` / `0.75 W`), covering a slightly wider share of the horizontal borders than Video 1's outer `35%` ring. |
| **How each burst fades** | Smoothly **all at once as a hazy blur wash**, not copy by copy | Smooth **continuous hazy wash** contracting back into edges as `reach(t)` returns to `0` (not copy by copy; no discrete steps on photo edges; tiny `~6.7 px` step visible only on `1 px` `projections` lines at `0.099 H` peak) | Matches the continuous hazy-wash character and avoids copy-by-copy stepping. Differs slightly in mechanism: `solidity` stays fixed at `0.7` while `reach` contracts elastically to `0`, whereas Video 1's wash dissolves more in opacity across its length. |

## 4. Judgment and words-only proposals (no second render needed)

Because **every measured figure sits well within half of Video 1's target** (bursts `1.21` to `3.12 s` vs `1.5` to `4.5 s`; median streak `0.052 H` and peak `0.099 H` vs `0.03` to `0.07 H`; middle third completely at baseline; continuous hazy wash rather than stepped copies), per Step 4 no `gm-055` profile copy or second render was made.

Three small adjustments to try in a later pass if polishing the entry further (all proposals/guesses):

1. **Trim constructive peak `reach` from `0.099 H` down to `~0.070 H` at `0.85`:** lower Wave 1 `depth` from `[0.7, 0.05], [1, 0.07]` to `[0.7, 0.04], [1, 0.055]` and Wave 2 `depth` from `[0.7, 0.03], [1, 0.05]` to `[0.7, 0.025], [1, 0.035]` (peaking at `~0.077 H` at `0.85` and `0.090 H` at `1.0`). That keeps constructive overlaps inside Video 1's `0.03` to `0.07 H` band and tightens `step = reach * H / 8` from `6.7 px` down to `~5.2 px`, hiding the slight step on `1 px` `projections` lines.
2. **Nudge `clear` from `0.3` to `0.35`:** expands the circular clear zone from `0.30 H` to `0.35 H`, keeping the bright left/right edges of the `16:9` middle-half calmer and matching Video 1's outer `~35%` border ring more tightly.
3. **Soften the end of each burst in opacity:** lower `solidity` slightly from `0.7` to `0.58` (or modulate `solidity` in phase with the `5.3 s` wave from `0.25` to `0.70`) so each burst dissolves smoothly in opacity as well as contracting in reach, avoiding the abrupt final drop between `7.50` and `7.60 s`.
