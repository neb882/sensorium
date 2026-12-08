# Reply 057: the page after one follow a frame, and three new things

**Date:** 2026-12-08. **Published page measured:** `https://neb882.github.io/sensorium/?timing` (served `2026-12-08 04:02:20 UTC`, carrying WB-52 from `b2ae8c3d`). **Status:** Part A complete and pushed first; Part B follows next.

---

## Part A: the timing line again (after WB-52, one follow a frame)

### How it was run

Identical to Request 056 Step 1: published page `https://neb882.github.io/sensorium/?timing` in installed Chrome (headless, `--mute-audio`, "Show as made" selected so `canvas.dataset.damp === "1"`), clip `postfire2.webm` (`1920` by `1080`, `29.97` frames a second, `30 s`), intensity `1`, version `0`, course off (`#rise = none`, `#fall = none`), read from `#timing` after `10.5 s` at `1280` and after another `10.5 s` at `Full` without stopping.

- **Graphics card renderer:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 (0x00002F04) Direct3D11 vs_5_0 ps_5_0, D3D11)`.

### 1. Timing table (all five drafts, course off, intensity `1`, version `0`)

All time columns are milliseconds per frame averaged over the last `5 s`.

| Profile | Draw size | Drawn at | New frames drawn a second | Reading the video | The draw | The follow | The flash count | The read-back |
|---|---|---|---:|---:|---:|---:|---:|---:|
| `psilocybin-draft` | `1280` | `1280` by `720` | `29.43` | `7.8` | `3.1` | `8.2` | `0.9` | `0.0` |
| `psilocybin-draft` | `Full` | `1920` by `1080` | **`22.26`** | `6.9` | `11.9` | `8.9` | `1.4` | `0.0` |
| `lsd-draft` | `1280` | `1280` by `720` | `29.44` | `7.8` | `2.9` | `8.1` | `0.9` | `0.0` |
| `lsd-draft` | `Full` | `1920` by `1080` | `25.95` | `6.8` | `7.5` | `8.8` | `1.3` | `0.0` |
| `dmt-draft` | `1280` | `1280` by `720` | `28.83` | `7.6` | `4.7` | `8.2` | `0.9` | `0.0` |
| `dmt-draft` | `Full` | `1920` by `1080` | **`19.50`** | `6.9` | `13.3` | `8.9` | `1.3` | `0.0` |
| `deliriants-draft` | `1280` | `1280` by `720` | `28.27` | `7.5` | `3.5` | `7.4` | `0.9` | `0.0` |
| `deliriants-draft` | `Full` | `1920` by `1080` | `27.42` | `6.9` | `3.4` | `8.7` | `1.3` | `0.0` |
| `ketamine-draft` | `1280` | `1280` by `720` | `29.96` | `7.8` | `1.6` | `0.0` | `1.0` | `0.0` |
| `ketamine-draft` | `Full` | `1920` by `1080` | `29.64` | `7.0` | `8.0` | `0.0` | `1.4` | `0.0` |

### 2. `deliriants-draft` beside Request 056 (now with 7 following effects vs 5 in 056)

| Draw size | Request 056 (5 following effects) | Request 057 after WB-52 (7 following effects) | Change |
|---|---:|---:|---|
| `1280` (`1280` by `720`) | `15.01` new frames/s (`draw 43.7 ms`, incl. follow) | **`28.27`** new frames/s (`draw 3.5 ms` + `follow 7.4 ms` = `10.9 ms`) | `+13.26` new frames/s (`-32.8 ms` per frame) |
| `Full` (`1920` by `1080`) | `10.31` new frames/s (`draw 72.4 ms`, incl. follow) | **`27.42`** new frames/s (`draw 3.4 ms` + `follow 8.7 ms` = `12.1 ms`) | `+17.11` new frames/s (`-60.3 ms` per frame) |

### 3. Largest term of the slowest draft at `Full`

With one follow left, the slowest draft at `Full` is `dmt-draft` (`19.50` new frames/s), and its largest term is **`the draw` at `13.3 ms`** (followed by `the follow` at `8.9 ms`, `reading the video` at `6.9 ms`, and `the flash count` at `1.3 ms`).

*(Part B: the two 360p clips for `deliriants-draft` and `dmt-draft` chamber follows next.)*
