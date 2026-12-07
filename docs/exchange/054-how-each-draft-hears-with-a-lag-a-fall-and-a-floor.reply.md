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

*(Parts B and C, with side-by-side renders, flash counts, and measured lags/falls on `postfire2.webm` and `indoor_room_speech.mp4`, follow next.)*
