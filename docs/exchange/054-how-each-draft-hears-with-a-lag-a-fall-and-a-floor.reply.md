# Reply 054: how each draft's picture follows the sound, with a lag, a fall and a floor

**Date:** 2026-12-07. **In reply to:** `docs/exchange/054-how-each-draft-hears-with-a-lag-a-fall-and-a-floor.request.md`. **Base code:** `origin/main` at `e53554d` (FX-51 and FX-56). **Changed profile copies:** branch `gm-054` (`4ee06db`), under `docs/drafts/gm-054/` (`psilocybin-draft.json`, `lsd-draft.json`, `dmt-draft.json`, `deliriants-draft.json`; `web/profiles/` untouched).

This reply is pushed in three parts:
- **Part A (this commit):** the FX-56 `hears` tables for all five drafts, validation on `gm-054`, and what a profile still cannot say.
- **Part B (next):** side-by-side renders (`main` left, `gm-054` right) over the forest walk clip (`postfire2.webm`, `20 s`, `540p`), with flash counts and measured lags, falls, quiet-floor checks, and at-rest checks.
- **Part C (final):** side-by-side renders over the sudden-sound indoor voice clip (`indoor_room_speech.mp4`, `20 s`, `540p`), with flash counts and measured lags, falls, quiet-floor checks, and at-rest checks.

---

## Part A: the `hears` entries

In FX-56 (`web/lib/sound/features.js`), `floor` gates and rescales `(x - floor) / (1 - floor)` clamped at `0`, `fall` is an exponential decay time constant `tau` (`exp(-step / fall)`, reaching `50%` at `0.69 * fall` and `10%` at `2.30 * fall`), and `lag` delays the shaped series by `lag` seconds. Every value below is **guessed**.

Validation on `gm-054` (`4ee06db`): all four changed drafts pass `uv run sensorium check` (`ok`) and `tests/test_rules.py` (`8 passed`). Structural comparison confirms that `psilocybin-draft.json` and `lsd-draft.json` change **only** `hears` entries and leave every resting curve, wave, effect, and open-eye hue untouched.

### 1. `psilocybin-draft` (`docs/drafts/gm-054/psilocybin-draft.json`)

Only `hears` entries changed; no hue parameter touched (`chromatic-aberration` left unchanged to preserve open-eye colour). Replaced `drifting.amount`'s `level` link (which answered footsteps and wind) with `middle` and `onset`, and added the same mid-band/onset bird-call pulse to outward radial `stepped-copies.reach` (`rays = 1`).

| Effect | Parameter | Feature | Depth (`0.5` / `0.75` / `1.0`) | Floor | Fall (`s`) | Lag (`s`) | Reply 042 basis | Standing |
|---|---|---|---:|---:|---:|---:|---|---|
| `drifting` | `amount` | `middle` | `0.010` / `0.014` / `0.018` | `0.35` | `0.65` (`~1.5 s` to `10%`) | `0.36` | Video 23 (`be33NO33eh4`), bird/crow calls at `00:07.8`, `00:21.7`, `00:34.8` (`0.6` to `4.5 kHz`, `r = +0.243` on `0.6` to `2.5 kHz`, peak `+0.33` to `+0.42 s` late, fall `0.6` to `1.8 s`) | guessed |
| `drifting` | `amount` | `onset` | `0.006` / `0.008` / `0.010` | `0.40` | `0.55` (`~1.3 s` to `10%`) | `0.34` | Video 23 (`be33NO33eh4`), sudden bird call starts at `00:07.3`, `00:21.7`, `00:34.8`, `00:40.0` | guessed |
| `stepped-copies` | `reach` | `middle` | `0.020` / `0.0275` / `0.035` | `0.35` | `0.65` (`~1.5 s` to `10%`) | `0.36` | Video 23 (`be33NO33eh4`), outward radial streaking over outer foliage peaking `+0.33` to `+0.42 s` after bird/crow calls (`00:08.1`, `00:22.1`, `00:35.1`) | guessed |
| `stepped-copies` | `reach` | `onset` | `0.012` / `0.016` / `0.020` | `0.40` | `0.55` (`~1.3 s` to `10%`) | `0.34` | Video 23 (`be33NO33eh4`), sudden radial streak swell on call starts, quiet air below floor moves nothing | guessed |

### 2. `lsd-draft` (`docs/drafts/gm-054/lsd-draft.json`)

Only `hears` entries changed; no hue parameter touched. Removed `colour-shifting.amount`'s `onset` entry (neither LSD reference snaps colour on sudden sounds) and added a slow `10 s` macro swell on two non-hue parameters (`drifting.amount` and `environmental-patterning.depth`).

| Effect | Parameter | Feature | Depth (`0.5` / `0.75` / `1.0`) | Floor | Fall (`s`) | Lag (`s`) | Reply 042 basis | Standing |
|---|---|---|---:|---:|---:|---:|---|---|
| `colour-shifting` | `amount` | removed (was `onset`) | `0` | n/a | n/a | n/a | Videos 8 and 14 (`00:30` to `01:30`): `0` transient hue snapping; open-eye hue stays fixed | guessed |
| `drifting` | `amount` | `slow` | `0.005` / `0.0075` / `0.010` | `0.25` | `2.00` | `0.40` | Video 8 (`stone-cold-sober-lsd`): shared slow `10` to `25 s` macro swell with sound level, no transient lock | guessed |
| `environmental-patterning` | `depth` | `slow` | `0.05` / `0.065` / `0.08` | `0.25` | `2.00` | `0.40` | Video 8 (`stone-cold-sober-lsd`): stone patterning rises and fades along the same `8` to `12 s` rise / `5` to `8 s` fall macro arc | guessed |

### 3. `dmt-draft` (`docs/drafts/gm-054/dmt-draft.json`)

Resting ceilings of `colour-shifting.amount` (was `1.0` at `1.0`, lowered to `0.70` above `0.66`), `colour-enhancement.vividness` (was `2.0` at `1.0`, lowered to `1.50` above `0.66`), and `transformations.mesh` (was `1.0` at `1.0`, lowered to `0.72` above `0.66`) were eased so sound-driven surges have room below each parameter's upper bound.

| Effect | Parameter | Feature | Depth (`0.5` / `0.75` / `1.0`) | Floor | Fall (`s`) | Lag (`s`) | Reply 042 basis | Standing |
|---|---|---|---:|---:|---:|---:|---|---|
| `colour-shifting` | `amount` | `middle` | `0.14` / `0.17` / `0.20` | `0.40` | `0.35` (`~0.8 s` to `10%`) | `0.18` | DMT v11 (`4yl4COV5FOw`, `00:50` to `01:50`): palette snaps on `0.6` to `1.5 kHz` vocal swoops | guessed |
| `colour-shifting` | `amount` | `onset` | `0.08` / `0.10` / `0.12` | `0.45` | `0.30` (`~0.7 s` to `10%`) | `0.15` | DMT v11 (`4yl4COV5FOw`, `00:50` to `01:50`): sudden palette flips on sharp attacks | guessed |
| `colour-enhancement` | `vividness` | `low` | `0.32` / `0.40` / `0.48` | `0.35` | `0.35` (`~0.8 s` to `10%`) | `0.10` | DMT v11 (`4yl4COV5FOw`, `00:50` to `01:50`): saturation tracks `low` (`r = +0.50`) `+0.10 s` late | guessed |
| `brightness-alteration` | `stops` | `level` | `0.21` / `0.28` / `0.35` | `0.45` | `0.60` (`~1.4 s` to `10%`) | `0.30` | DMT v9 (`VT5yitYUt-g`, `00:39.3` climax `+0.33 s` late) and v11 (`01:33` to `01:35` white-outs `+0.27` to `+0.37 s` late, fall `0.8` to `1.5 s`) | guessed |
| `brightness-alteration` | `stops` | `onset` | `0.13` / `0.18` / `0.22` | `0.45` | `0.55` (`~1.3 s` to `10%`) | `0.28` | DMT v9 and v11 chord-peak brightness surges, kept modest to respect the `3 Hz` flash rule | guessed |
| `drifting` | `amount` | `low` | `0.010` / `0.015` / `0.020` | `0.35` | `0.35` (`~0.8 s` to `10%`) | `0.20` | DMT v9 (`VT5yitYUt-g`, `00:10` to `01:10`): streaking and motion follow low throbs `+0.10` to `+0.35 s` late, fall `0.4` to `0.9 s` | guessed |
| `transformations` | `mesh` | `low` | `0.20` / `0.24` / `0.28` | `0.35` | `0.35` (`~0.8 s` to `10%`) | `0.20` | DMT v9 (`VT5yitYUt-g`, `00:10` to `01:10`): bark-mesh contrast pulses on low-mid throbs | guessed |
| `geometry` | `shine` | `level` | `0.28` / `0.45` / `0.65` | `0.45` | `0.60` (`~1.4 s` to `10%`) | `0.28` | DMT v9 (`00:39.3`) and v11 (`01:33` to `01:35`): bright flares follow full-band chord peaks | guessed |
| `geometry` | `glow` | `low` | `0.25` / `0.40` / `0.55` | `0.35` | `0.35` (`~0.8 s` to `10%`) | `0.15` | DMT v11 (`4yl4COV5FOw`, `00:50` to `01:50`): pod glow and expansion pulse on sub-bass throbs | guessed |

### 4. `ketamine-draft` (unchanged: no `hears` entries)

Reply 042 Video 9 found zero coupling between sound and picture (`0` transient or macro link). Proposal (guessed): **`ketamine-draft` should keep no `hears` entries** so the dissociated view stays detached from the room's sound rather than pulsing in time with it. Because `ketamine-draft` is unchanged from `main`, no copy is added on `gm-054` and no duplicate side-by-side clip is rendered.

### 5. `deliriants-draft` (`docs/drafts/gm-054/deliriants-draft.json`)

Reply 042 Video 12 found zero transient coupling and only a slow `12` to `20 s` shared arc (a brighter hall during a louder sustained low drone). Added gentle `slow` (`10 s` rolling level) `hears` entries with `floor = 0.30` and `fall = 2.5 s` so quiet air and brief knocks/steps move nothing.

| Effect | Parameter | Feature | Depth (`0.5` / `0.75` / `1.0`) | Floor | Fall (`s`) | Lag (`s`) | Reply 042 basis | Standing |
|---|---|---|---:|---:|---:|---:|---|---|
| `brightness-alteration` | `stops` | `slow` | `0.16` / `0.205` / `0.25` | `0.30` | `2.50` | `0.45` | Video 12: slow `12` to `20 s` arc with a brighter hall during louder sustained drone, zero transient flicker | guessed |
| `visual-haze` | `density` | `slow` | `0.08` / `0.10` / `0.12` | `0.30` | `2.50` | `0.45` | Video 12: atmospheric mist deepens gently across the same slow arc, quiet air below floor moves nothing | guessed |

---

## Proposals: what a profile still cannot say (for the main session)

1. **Edge-only or centre-sparing sound response (`psilocybin-draft`, Video 23):** Video 23 confines its bird-call blur/streak pulse to the outer ~60 to 70 percent ring while keeping the central path crisp. A `hears` entry modulates a parameter globally, and `drifting` / `visual-acuity-suppression` only have a single static `reach` or `place` that applies to both resting and sound-driven states. An optional radial mask on `hears` (or a `hears` binding on an edge-only radial-blur effect) would match Video 23 without altering the resting center (guessed).
2. **Continuous outward radial zoom-blur (`psilocybin-draft`, Video 23):** Video 23's strongest answer to bird calls is continuous directional radial blur from the centre rather than discrete copies. `stepped-copies` (`rays = 1`) approximates radial pull with 5 discrete copies; a dedicated radial-blur strength parameter (or radial smear mode on `visual-acuity-suppression`) would match Video 23's smooth radial streak (guessed).
3. **Configurable rise (attack) time (`psilocybin-draft` and `dmt-draft`):** FX-56 adds `lag` and exponential `fall`, while rise stays at the feature's `100 ms` smoothing. Video 23 rises over `0.3` to `0.7 s` and DMT climaxes rise over `0.15` to `0.4 s`; adding an optional `rise` smoothing constant (`0` to `1.0 s`) alongside `fall` would turn sharp onset edges into smooth swells without blurring peak timing (guessed).
4. **Band-specific slow envelope (`deliriants-draft`, Video 12):** `slow` averages full-band `level` over `10 s`. Video 12's `12` to `20 s` arc follows a sustained **low** drone specifically; supporting a `slow-low` feature (or a `window` length on any band feature) would keep mid-band speech or room clatter from triggering a drone arc (guessed).
---

## Part B: side-by-side renders over the forest walk clip (`postfire2.webm`)

- **Clip folder:** `out/gm-054/postfire2/` (`16` renders plus `8` side-by-side MP4s: `sbs-psilocybin-075.mp4`, `sbs-psilocybin-100.mp4`, `sbs-lsd-075.mp4`, `sbs-lsd-100.mp4`, `sbs-dmt-075.mp4`, `sbs-dmt-100.mp4`, `sbs-deliriants-075.mp4`, `sbs-deliriants-100.mp4`, each with `main` on the left and `gm-054` on the right, `20.0 s`, `540p`, `29.97 fps`).
- **Five clear sudden bird calls in `postfire2.webm` (`0` to `20 s`):** call starts at `0.62 s`, `1.82 s`, `4.65 s`, `10.98 s`, and `16.05 s` (each call peaks in `0.6` to `2.5 kHz` roughly `0.15 s` after its start, rising `32` to `40 dB` above quiet woodland air). Quiet stretches checked: `2.8` to `4.4 s`, `7.0` to `10.5 s`, and `13.2` to `15.8 s`.

### 1. Flash counts (all 16 `postfire2.webm` clips)

All 16 clips pass `uv run sensorium loudness --level` (within the levelled input's caps).

| Clip (`out/gm-054/postfire2/`) | Page worst window (flashes/s) | Page worst share | Over rule | `sensorium flash` worst window / block / share |
|---|---:|---:|---|---|
| `psilocybin-main-075.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `psilocybin-gm054-075.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `psilocybin-main-100.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `psilocybin-gm054-100.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.5` / `0.0%` (within limit) |
| `lsd-main-075.mp4` | `1.00` (input `0.50`) | `0.000` | no | `1.0` / `1.0` / `0.0%` (within limit) |
| `lsd-gm054-075.mp4` | `1.00` (input `0.50`) | `0.000` | no | `1.0` / `1.0` / `0.0%` (within limit) |
| `lsd-main-100.mp4` | `1.00` (input `0.50`) | `0.000` | no | `1.0` / `1.0` / `0.0%` (within limit) |
| `lsd-gm054-100.mp4` | `1.00` (input `0.50`) | `0.000` | no | `1.0` / `1.0` / `0.0%` (within limit) |
| `dmt-main-075.mp4` | `2.00` (input `0.50`) | `0.002` | no | `2.0` / `3.5` / `0.2%` (within limit) |
| `dmt-gm054-075.mp4` | `2.00` (input `0.50`) | `0.002` | no | `2.0` / `3.5` / `0.2%` (within limit; whole-frame flashes fell from `1.0` to `0.5`) |
| `dmt-main-100.mp4` | **`4.50`** (input `0.50`) | **`0.194`** | **yes** | **`4.5`** (from `1.40 s`) / `6.0` / `17.5%` (**over limit**) |
| `dmt-gm054-100.mp4` | **`5.50`** (input `0.50`) | **`0.243`** | **yes** | **`5.5`** (from `1.40 s`) / `7.0` / `23.4%` (**over limit**) |
| `deliriants-main-075.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `deliriants-gm054-075.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `deliriants-main-100.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.5` / `0.0%` (within limit) |
| `deliriants-gm054-100.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.5` / `0.0%` (within limit) |

**Flash finding on `dmt-draft` at `1.0`:** both `main` (`4.50` flashes/s) and `gm-054` (`5.50` flashes/s) exceed the `3` flashes/s limit at `1.0`, and `gm-054` raises the worst window by `+1.0` flash/s at `1.40 s` because its stronger `geometry.shine` + `brightness-alteration.stops` surge stacks on top of `geometry`'s `2.5 Hz` palette restyling right after the `0.62 s` bird call. At `0.75`, `dmt-gm054-075` stays within the limit (`2.00` flashes/s) and halves whole-frame flashes from `1.0` to `0.5`.

### 2. Measured lags, falls, quiet air, and at-rest comparison on `postfire2.webm`

Lag is measured from the sound's start (`0.62`, `1.82`, `4.65`, `10.98`, `16.05 s`) to the visual peak; because each bird call peaks roughly `0.15 s` after its start, peak-to-peak lag is roughly `0.15 s` shorter than start-to-peak lag. Fall is measured from peak until the response drops to `15%` of peak height above resting baseline.

| Draft pair (`postfire2.webm`) | Lag from sound start, 5 calls (median; approx peak-to-peak) | Fall to `15%`, 5 calls (median) | Reply 042 reference target | Quiet air (`2.8` to `4.4`, `7.0` to `10.5`, `13.2` to `15.8 s`) and at-rest check |
|---|---|---|---|---|
| `psilocybin` `0.75` (`main` vs `gm-054`, MAD) | `0.45`, `0.58`, `0.55`, `0.55`, `0.42 s` (median **`0.55 s`**; peak-to-peak `~0.40 s`) | `0.77`, `0.37`, `1.00`, `0.30`, `1.43 s` (median **`0.77 s`**) | Video 23: `0.33` to `0.42 s` lag, `0.6` to `1.8 s` fall | Quiet `dluma` `+0.05` to `+0.11`. Visual strip at `4.50 s` and `9.00 s` confirms `main` and `gm-054` look identical in quiet woodland air; at `5.20 s` (`0.55 s` after the `4.65 s` call) `gm-054` fans radial copies and bends outer trunks (`amp +5.2` MAD) while `main` stays flat. |
| `psilocybin` `1.00` (`main` vs `gm-054`, MAD) | `0.51`, `0.51`, `0.48`, `0.55`, `0.62 s` (median **`0.51 s`**; peak-to-peak `~0.36 s`) | `0.70`, `0.43`, `1.03`, `1.90`, `0.57 s` (median **`0.70 s`**) | Video 23: `0.33` to `0.42 s` lag, `0.6` to `1.8 s` fall | Quiet `dluma` `-0.02` to `+0.11`. Clean calls (`0.62`, `4.65`, `10.98`, `16.05 s`) produce `+5.6` to `+6.0` MAD swells peaking `0.48` to `0.62 s` after start (`~0.33` to `0.47 s` after call peak) and relaxing over `0.57` to `1.90 s`; quiet woodland air moves nothing. |
| `lsd` `0.75` (`main` vs `gm-054`, MAD) | No transient pulse in `gm-054` (`amp` `+0.25` to `+0.45` at `+0.05` to `+0.15 s` is `main`'s old `onset` hue snap) | Not transient-locked (`slow` feature stays `<= 0.06` above `floor 0.25`) | Videos 8 and 14: `0` transient lag; slow `10` to `25 s` arc only | Quiet `dluma` `-0.04` to `+0.01`. `gm-054` stays visually identical to `main` at rest while eliminating `main`'s abrupt hue snap on bird calls. |
| `lsd` `1.00` (`main` vs `gm-054`, MAD) | No transient pulse in `gm-054` (`amp` `+0.37` to `+0.51` at `+0.05` to `+0.18 s` is `main`'s old `onset` hue snap) | Not transient-locked (`slow` feature stays `<= 0.06` above `floor 0.25`) | Videos 8 and 14: `0` transient lag; slow `10` to `25 s` arc only | Quiet `dluma` `+0.00` to `+0.01`. Quiet air and isolated bird calls leave `gm-054` calm and identical to `main` at rest. |
| `dmt` `0.75` (`main` vs `gm-054`, `dluma` surge) | `0.48`, `0.41`, `0.45`, `0.49`, `0.48 s` (median **`0.48 s`**; peak-to-peak `~0.33 s`) | `0.73`, `0.40`, `1.43`, `0.33`, `1.00 s` (median **`0.73 s`**) | DMT v9/v11: `0.10` to `0.37 s` lag, `0.4` to `1.5 s` fall | Quiet `dluma` `-0.83` to `-0.36` (calmer than `main` because `floor 0.35` to `0.45` gates out woodland air). Bird calls drive clean `+12` to `+21` luma swells (`+5.7` on the closely spaced `1.82 s` call) peaking `~0.33 s` after call peak and decaying smoothly over `0.40` to `1.43 s`. |
| `dmt` `1.00` (`main` vs `gm-054`, `dluma` surge) | `0.45`, `0.51`, `0.52`, `0.59`, `0.48 s` (median **`0.51 s`**; peak-to-peak `~0.36 s`) | `0.17`, `0.10`, `0.87`, `0.20`, `0.30 s` (median **`0.20 s`**; clipped by `2.5 Hz` `restyle` flips) | DMT v9/v11: `0.10` to `0.37 s` lag, `0.4` to `1.5 s` fall | Quiet `dluma` `-0.22` to `+0.25`. Calls drive `+14` to `+27` luma surges `~0.36 s` after call peak, though `geometry`'s `2.5 Hz` whole-palette restyling cuts across the smooth decay tail and pushes flashing from `4.50` to `5.50` flashes/s. |
| `deliriants` `0.75` (`main` vs `gm-054`, MAD) | None (`amp` `+0.04` to `+0.17`; `slow` stays below `floor 0.30`) | None on isolated bird calls | Video 12: `0` transient reaction; slow `12` to `20 s` arc only | Quiet `dluma` `+0.00` across all three quiet windows. Quiet woodland air and brief bird calls move nothing; `gm-054` matches `main` at rest. |
| `deliriants` `1.00` (`main` vs `gm-054`, MAD) | None (`amp` `+0.06` to `+0.22`; `slow` stays below `floor 0.30`) | None on isolated bird calls | Video 12: `0` transient reaction; slow `12` to `20 s` arc only | Quiet `dluma` `-0.00` across all three quiet windows. Quiet woodland air and brief bird calls move nothing; `gm-054` matches `main` at rest. |

---

## Part C: side-by-side renders over the indoor voice clip (`indoor_room_speech.mp4`)

- **Clip folder:** `out/gm-054/indoor/` (`16` renders plus `8` side-by-side MP4s: `sbs-psilocybin-075.mp4`, `sbs-psilocybin-100.mp4`, `sbs-lsd-075.mp4`, `sbs-lsd-100.mp4`, `sbs-dmt-075.mp4`, `sbs-dmt-100.mp4`, `sbs-deliriants-075.mp4`, `sbs-deliriants-100.mp4`, each with `main` on the left and `gm-054` on the right, `20.0 s`, `540p`, `24 fps`).
- **Sound profile of `indoor_room_speech.mp4` (`0` to `20 s`):** spoken voice phrases over soft indoor room hum (`level` `p10 = 0.04`, `p50 = 0.45`; `slow` rises smoothly from `0.00` to `0.74` across the clip, actively exercising the `slow` macro arcs in `lsd-draft` and `deliriants-draft`). Five clear phrase starts measured: `2.10 s`, `3.88 s`, `7.50 s`, `10.80 s` (cleanest pause-to-voice start), and `14.60 s`. Quiet stretches checked: `1.0` to `1.9 s` (initial room hum before speech), `6.5` to `7.3 s`, and `12.0` to `13.0 s`.

### 1. Flash counts (all 16 `indoor_room_speech.mp4` clips)

All 16 clips pass `uv run sensorium loudness --level` (within the levelled input's caps).

| Clip (`out/gm-054/indoor/`) | Page worst window (flashes/s) | Page worst share | Over rule | `sensorium flash` worst window / block / share |
|---|---:|---:|---|---|
| `psilocybin-main-075.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `psilocybin-gm054-075.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `psilocybin-main-100.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.5` / `0.0%` (within limit) |
| `psilocybin-gm054-100.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `lsd-main-075.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `lsd-gm054-075.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `lsd-main-100.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `lsd-gm054-100.mp4` | `1.00` (input `0.50`) | `0.000` | no | `1.0` / `1.0` / `0.0%` (within limit) |
| `dmt-main-075.mp4` | `2.00` (input `0.50`) | `0.002` | no | `2.0` / `3.5` / `0.2%` (within limit) |
| `dmt-gm054-075.mp4` | `2.00` (input `0.50`) | `0.002` | no | `2.0` / `3.5` / `0.2%` (within limit) |
| `dmt-main-100.mp4` | **`4.50`** (input `0.50`) | **`0.184`** | **yes** | **`4.5`** (from `1.42 s`) / `6.0` / `17.7%` (**over limit**) |
| `dmt-gm054-100.mp4` | **`4.50`** (input `0.50`) | **`0.174`** | **yes** | **`4.5`** (from `1.46 s`) / `6.0` / `15.5%` (**over limit**) |
| `deliriants-main-075.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `0.5` / `0.0%` (within limit) |
| `deliriants-gm054-075.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `deliriants-main-100.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |
| `deliriants-gm054-100.mp4` | `0.50` (input `0.50`) | `0.000` | no | `0.5` / `1.0` / `0.0%` (within limit) |

**Flash finding on `indoor_room_speech.mp4`:** every draft stays well within the `3` flashes/s rule except `dmt-draft` at `1.0`, where both `main` (`4.50` flashes/s, share `17.7%`) and `gm-054` (`4.50` flashes/s, share `15.5%`) exceed the limit from `geometry`'s `2.5 Hz` palette restyling; unlike `postfire2.webm` (where a sharp bird call hit right at `0.62 s`), `gm-054` on indoor speech does not worsen `dmt-100` flashing and trims its worst share slightly (`17.7%` down to `15.5%`).

### 2. Measured lags, falls, quiet air, and at-rest comparison on `indoor_room_speech.mp4`

| Draft pair (`indoor_room_speech.mp4`) | Lag from phrase start, 5 starts (median) | Fall to `15%`, 5 starts (median; cleanest pause-to-voice start at `10.80 s`) | Reply 042 reference target | Quiet room (`1.0` to `1.9`, `6.5` to `7.3`, `12.0` to `13.0 s`) and at-rest / slow-arc check |
|---|---|---|---|---|
| `psilocybin` `0.75` (`main` vs `gm-054`, MAD) | `0.77`, `0.49`, `0.60`, `0.53`, `0.50 s` (median **`0.53 s`**) | `0.30`, `0.33`, `0.10`, `1.60`, `0.03 s` (median `0.30 s`; **`1.60 s`** on clean `10.80 s` start, `amp +5.22`) | Video 23: `0.33` to `0.42 s` lag, `0.6` to `1.8 s` fall | Quiet `dluma` `+0.40`, `+0.63`, `+0.63`. Short falls on rapid mid-sentence phrases reflect the next syllable arriving within `0.3 s`; after the clean `10.80 s` voice burst, `gm-054` peaks at `+0.53 s` and relaxes smoothly over `1.60 s`. |
| `psilocybin` `1.00` (`main` vs `gm-054`, MAD) | `0.83`, `0.42`, `0.60`, `0.47`, `0.70 s` (median **`0.60 s`**) | `0.23`, `0.40`, `0.17`, `2.07`, `0.13 s` (median `0.23 s`; **`2.07 s`** on clean `10.80 s` start, `amp +5.31`) | Video 23: `0.33` to `0.42 s` lag, `0.6` to `1.8 s` fall | Quiet `dluma` `+0.45`, `+0.80`, `+0.80`. Clean `10.80 s` start peaks at `+0.47 s` (`amp +5.31`) and decays smoothly over `2.07 s` without snapping. |
| `lsd` `0.75` (`main` vs `gm-054`, MAD) | No transient snap in `gm-054` (removes `main`'s `+0.20` to `+0.52` `onset` hue snaps at `0.07` to `0.23 s`) | Smooth `slow` macro lift as speech lifts `slow` to `0.74` | Videos 8 and 14: `0` transient lag; slow `10` to `25 s` arc only | Quiet `dluma` `+0.04`, `+0.16`, `+0.12`. Across `0` to `20 s`, `dluma` stays flat (`+0.07` in `0` to `2 s`, `+0.13` to `+0.16` across `2` to `20 s`) while `gm-054` removes `main`'s syllable-by-syllable hue snaps and replaces them with a steady slow texture and drift arc. |
| `lsd` `1.00` (`main` vs `gm-054`, MAD) | No transient snap in `gm-054` (removes `main`'s `+0.29` to `+0.76` `onset` hue snaps at `0.07` to `0.20 s`) | Smooth `slow` macro lift as speech lifts `slow` to `0.74` | Videos 8 and 14: `0` transient lag; slow `10` to `25 s` arc only | Quiet `dluma` `+0.04`, `+0.14`, `+0.10`. `dluma` stays `+0.06` in initial room hum (`0` to `2 s`) and `+0.15` to `+0.22` over sustained speech (`2` to `20 s`), with zero syllable-locked snapping. |
| `dmt` `0.75` (`main` vs `gm-054`, `dluma` surge) | `0.57`, `0.59`, `0.63`, `0.37`, `0.70 s` (median **`0.59 s`**) | `0.03`, `0.20`, `0.07`, `0.13`, `0.20 s` (median `0.13 s`; syllables keep baseline lifted `+1.56` to `+1.62` during short pauses) | DMT v9/v11: `0.10` to `0.37 s` lag, `0.4` to `1.5 s` fall | Quiet `dluma` `+0.43` (`1.0` to `1.9 s`), rising to `+1.56` (`6.5` to `7.3 s`) and `+1.62` (`12.0` to `13.0 s`) as speech sustains the decaying bloom. Visual inspection of a 5-frame strip (`1.5`, `2.5`, `6.8`, `11.3`, `15.1 s`) confirms identical mandala structure at `1.5 s` and smoother rim glow and lattice brightness blooms behind voice starts (`amp +7.01` peaking at `+0.37 s` after `10.80 s`). |
| `dmt` `1.00` (`main` vs `gm-054`, `dluma` surge) | `0.00`, `0.55`, `0.63`, `0.37`, `0.73 s` (median **`0.55 s`**) | `0.07`, `0.23`, `0.13`, `0.10`, `0.03 s` (median `0.10 s`; clipped by `2.5 Hz` `restyle` flips) | DMT v9/v11: `0.10` to `0.37 s` lag, `0.4` to `1.5 s` fall | Quiet `dluma` `-0.85`, `+0.37`, `+0.97`. Clean `10.80 s` start drives a `+11.91` `dluma` surge peaking at `11.17 s` (`+0.37 s` lag). Raw MAD also peaks early at `+0.13` to `+0.20 s` (`amp +14.95` and `+19.91`) where `main` jumps immediately (`lag 0`) while `gm-054` waits `0.15 s` before blooming. |
| `deliriants` `0.75` (`main` vs `gm-054`, `dluma` slow arc) | None in `gm-054` (brief `0.03` to `0.17 s` MAD peaks reflect `1`-frame `479` vs `480` alignment plus `main`'s `lag 0` dips) | Monotonic slow darkening across `0` to `20 s` as `slow` builds | Video 12: `0` transient reaction; slow `12` to `20 s` arc only | `dluma` drifts smoothly from `+1.21` (`0` to `2 s`) to `+0.76` (`2` to `5 s`), `+0.67` (`5` to `10 s`), `+0.23` (`10` to `15 s`), and `+0.15` (`15` to `20 s`). In initial room hum (`0` to `2 s`), `gm-054` stays at resting brightness while `main` already dips on room noise (`floor 0`). |
| `deliriants` `1.00` (`main` vs `gm-054`, `dluma` slow arc) | None (`amp` `-0.07` to `+0.28` across all 5 phrase starts; zero syllable twitch) | Monotonic slow darkening (`-1.34` luma shift over `20 s`) as `slow` rises to `0.74` | Video 12: `0` transient reaction; slow `12` to `20 s` arc only | `dluma` drifts monotonically from `+1.36` (`0` to `2 s`) to `+0.88` (`2` to `5 s`), `+0.73` (`5` to `10 s`), `+0.32` (`10` to `15 s`), and `+0.02` (`15` to `20 s`). Visual inspection of a 5-frame strip (`1.5`, `4.0`, `8.0`, `12.5`, `18.0 s`) confirms a slightly clearer room in initial quiet hum (`1.5 s`), then a smooth, steady darkening and haze build across sustained speech with zero syllable-locked flicker and matching blink frames (`18.0 s`). |

### 3. Overall summary across both clips (`postfire2.webm` and `indoor_room_speech.mp4`)

- **What landed on target:**
  - `psilocybin-draft` (`gm-054`): stays identical to `main` in quiet woodland air (`dluma` `-0.02` to `+0.11`), responds to bird calls and clean voice starts with a `0.47` to `0.60 s` start-to-peak lag (`~0.33` to `0.47 s` peak-to-peak, matching Reply 042 Video 23's `0.33` to `0.42 s`), and relaxes over `0.57` to `2.07 s` (matching Video 23's `0.6` to `1.8 s`), with zero open-eye hue shift and `0.50` flashes/s across all renders.
  - `lsd-draft` (`gm-054`): removes `main`'s abrupt `onset` hue snaps on both bird calls and speech syllables, stays calm at rest (`floor 0.25` to `0.30`), and wakes a smooth `slow` macro texture and drift arc only when sustained sound builds (`indoor_room_speech.mp4`), within `0.50` to `1.00` flashes/s.
  - `deliriants-draft` (`gm-054`): completely ignores quiet room hum and isolated bird calls (`dluma = +0.00` on `postfire2.webm`), removes `main`'s zero-lag room-hum dimming in `0` to `2 s` of `indoor_room_speech.mp4`, and produces a monotonic `-1.34` luma slow-darkening and haze arc over `20 s` of sustained speech with zero syllable-locked flicker and `0.50` flashes/s.
  - `ketamine-draft`: kept unchanged from `main` (no `hears`), matching Reply 042 Video 9 (`0` audio coupling).
- **One item to watch before taking `dmt-draft` (`gm-054`) into `main`:**
  - At `0.75`, `dmt-gm054` hits Reply 042's target (`~0.33 s` peak-to-peak lag, `0.40` to `1.43 s` fall on bird calls, `2.00` flashes/s on both clips, halving whole-frame flashes on `postfire2.webm` from `1.0` to `0.5`).
  - At `1.0`, `dmt-draft` on `main` is already over the `3` flashes/s rule (`4.50` flashes/s on both clips from `geometry`'s `2.5 Hz` palette restyling), and on sharp transients (`postfire2.webm`) `gm-054`'s stronger `geometry.shine` (`+0.30`) and `brightness-alteration.stops` (`+0.55`) surge raises the worst window from `4.50` to `5.50` flashes/s (share `17.5%` to `23.4%`). Trimming `dmt-draft`'s `geometry.shine` and `brightness-alteration.stops` sound amounts (or slowing `geometry.restyle` at `1.0`) is worth doing before merging `dmt-draft`'s `hears` entries into `main`.

