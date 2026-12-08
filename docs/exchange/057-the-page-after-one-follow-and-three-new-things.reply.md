# Reply 057: the page after one follow a frame, and three new things

**Date:** 2026-12-08. **Published page measured:** `https://neb882.github.io/sensorium/?timing` (served `2026-12-08 04:02:20 UTC`, carrying WB-52 from `b2ae8c3d`). **Part B rendered from:** `origin/main` (`b2ae8c3d`). **Status:** complete (Parts A and B).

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

---

## Part B: three new things, two clips

### 1. Clips rendered, flash counts, and loudness figures

Both clips were rendered from `origin/main` (`b2ae8c3d`) with `tools/page_clip.mjs` at intensity `1`, version `0`, course off (`--rise 0 --fall 0`), `360` lines, into `out/gm-057/` (not committed):

1. **Clip 1 (`deliriants-pan-30s-360p.mp4`):** `web/profiles/deliriants-draft.json` (`30.00 s`, `720` frames at `24.000 fps`) over `out/gm-057/dim_room_pan_30s.mp4`, a smoothly panning `640` by `360` dim indoor hallway clip (no people; continuous sinusoidal horizontal pan across a framed wall picture, lit door trim, dark central doorway, and wooden staircase with balusters, carrying dark objects from outer borders into the middle and back over `2.5` full sweeps in `30 s`, paired with steady indoor room ambient sound).
2. **Clip 2 (`dmt-rooms-20s-360p.mp4`):** uncommitted copy of `web/profiles/dmt-draft.json` with `rooms` set to `[[0, 1]]` in both `effects[14]` (`geometry`) and `closed.effects[1]` (`geometry`), `20.02 s` (`599` frames at `29.970 fps`) over `postfire2.webm`.

| Clip (`out/gm-057/`) | Page flash count | `sensorium flash` worst window / block / share | `sensorium loudness --level` |
|---|---|---|---|
| `deliriants-pan-30s-360p.mp4` | `1.00` flashes/s (input `1.50`), share `0.000`, over rule: no | `1.0` (`0.33 s`) / `1.5` (`1.29 s`) / `0.0%` / whole frame `0.0` (within limit) | **Within caps** (input raised `+3.74 dB`, caps: level `-21.89 dB`, ch `-21.73 dB`, peak `-8.87 dB`, high `0.4 s` `-30.53 dB`, `8 s` `-31.55 dB`; file: peak `-9.10 dB`, `0.4 s` all `-23.15 dB`, one ch `-22.00 dB`, high `0.4 s` `-30.82 dB`, `8 s` `-36.38 dB`) |
| `dmt-rooms-20s-360p.mp4` | **`3.50`** flashes/s (input `0.50`), share `0.059`, over rule: **yes** | **`3.5`** (`18.95 s`) / `5.5` (`18.95 s`) / `4.5%` (`18.95 s`) / whole frame `1.0` (**over limit**, during the later wheel stay at `18.95 s`, not during the chamber stay) | **Within caps** (input raised `+15.93 dB`, caps: level `-13.75 dB`, ch `-11.25 dB`, peak `-1.00 dB`, high `0.4 s` `-13.88 dB`, `8 s` `-24.23 dB`; file: peak `-8.36 dB`, `0.4 s` all `-23.68 dB`, one ch `-22.25 dB`, high `0.4 s` `-24.76 dB`, `8 s` `-33.80 dB`) |

### 2. Clip 1 (`deliriants-draft`): `peripheral-information-misinterpretation` and `object-alteration`

In this `30 s` render, open eyes run from `0.5` to `7.6 s`, Blink 1 closes the view from `7.67` to `14.5 s` (reopening at `14.7 s`), open eyes run again from `14.7` to `23.7 s`, and Blink 2 closes at `23.79 s` and stays shut through `30.0 s`.

#### A. Things misread at the edge of sight (`peripheral-information-misinterpretation`)

- **Measured / observed occurrences:** two of the four scheduled windows fall during open eyes (the other two, `11.77` to `14.77 s` and `25.56` to `28.56 s`, fall inside Blinks 1 and 2):
  1. **`1.50` to `4.50 s` (`3.0 s` window; visible `~2.2` to `4.0 s`, cleared cleanly by `4.50 s`):** thin bent black **spider legs** sprout out of the top-left corner of the dark central doorway (`y ~ 15` to `95 px`), sticking cleanly to the doorway corner as the camera pans left (`info.moved`) and vanishing cleanly by `4.50 s`.
  2. **`18.98` to `21.98 s` (`3.0 s` window; visible `~19.8` to `21.5 s`, fading at `21.5 s`, cleared cleanly by `22.00 s`):** a dark rounded **head-and-shoulders silhouette** grows directly above the dark top edge of the framed wall picture as the picture pans into view from the left, riding with the picture frame and clearing cleanly as the pan brings the wall inward toward the center.
- **How they read (judgment):**
  - The **spider legs (`2.2` to `4.0 s`)** read well on a gamma-lifted check as the dark doorway corner itself misread into spider legs, **but on the raw dark `deliriants-draft` frame they are nearly invisible** because the effect only darkens (`1 - 0.9 * amount * shape`) thin black legs right next to a near-black doorway under heavy dimming and `dark-edge`.
  - The **head-and-shoulders (`19.8` to `21.5 s`)** is visible on the raw frame against the pale wall above the picture frame, and clears properly as the pan carries it inward; however, because it hugs the top border of the frame and sits right above `long-shadows`'s own dark rounded wall blobs (`21.0` to `22.0 s`), it reads halfway between the picture frame misread as a crouched shape and a dark border blob pasted onto the top edge.

#### B. Things moved while the eyes were shut (`object-alteration`)

- **Observed after Blink 1 (`14.7` to `23.7 s`; Blink 2 does not reopen within `30 s`):** comparing native `640` by `360` frames before and after Blink 1 (`2.0`, `5.0`, `15.2`, `18.0`, `21.0 s`) side by side with the unaltered input and inspecting a Canny edge overlay (`input` green vs `output` red at `15.2`, `17.5`, `20.5`, `22.5 s`), **no room object (framed picture, doorway trim, staircase handrail, or balusters) reads as visibly tilted, stretched, or shifted after Blink 1.** Every straight landmark stays aligned with the input apart from `drifting`'s continuous vertical sinusoidal ripple, which is identical before and after the blink.
- **Why it does not read (measured/code check + judgment):** the module's defaults (`tilt 6 deg`, `stretch 0.08`, `shift 0.03 H`, each randomly scaled by `1/3` to `1`, so as little as `2 deg` / `2.7%` / `3.6 px` at `360p`) act inside small `29` to `79 px` soft circular patches *before* `visual-acuity-suppression` blur and `drifting` wall sway, leaving the warp too subtle to register as a moved object in a dim, blurred room.
- **Does anything move while the eyes are open?** No `object-alteration` shift or creep was seen while eyes were open; open-eye motion is only the draft's continuous `drifting` sway plus brief `twitches` and `jolts`.

#### C. Are either in the watched references (`docs/REFERENCES.md`)?

- **Neither effect appears directly in the watched deliriant reference videos** (`Videos 1, 2, 4, 5, 12, 15`, or Reply 051's hallway walk). Both originate from the Effect Index entries (`peripheral-information-misinterpretation` and `object-alteration`) via Reply 044's designs (`docs/REFERENCES.md`, lines 1229 to 1234).
- Closest cousins in `docs/REFERENCES.md`: Reply 051's deliriant hallway walk (a dark figure on the far door and insects fade out over `~1 s` as the walk approaches them, though centered on the far door rather than peripheral) and Video 5's one maker who uses eyelid blinks (`8` times in `14` minutes, though changing added apparitions rather than silently tilting real room objects).

### 3. Clip 2 (`dmt-draft`, `rooms = 1` in both lists): a chamber at the top of DMT

With `course` off (`--rise 0 --fall 0`), `geometry.js` opens on Stay 1 (`0.0` to `~8.0 s`) as the new `FX-63` chamber (`chamberAt`, here with `uPillars = 1`), and because `placesOf` forbids two chambers in a row, Stay 2 (`~8.5` to `20.0 s`) crossfades into a flat concentric wheel (where the `3.50` flashes/s peak occurs at `18.95 s`).

- **Room with depth vs flat pattern:** **mixed, reading more as a swirling radial spiral tunnel behind two flat vertical pillars than as a 3D chamber seen down its length.** The helical twisted tubes and foreshortened diamond/eye cells around the middle create moderate tunnel pull, **and the central eye at the far end is unmistakably clear** (crisp white outer ring, blue/violet iris, black pupil at `r < 0.22`). However, the two braided vertical pillars run straight from top to bottom at constant screen width and uniform darkness (`mean luma 35.1` to `42.1`) with zero perspective taper, reading like two flat 2D decorative vertical banners in front of a spiral rather than architectural columns receding into a room.
- **Do the walls dim with depth?** Measured mean wall luminance (excluding the two pillars) falls only modestly from outer frame inward:
  - `t = 0.5 s`: `r[0.95..1.50] = 142.3`, `r[0.65..0.95] = 125.6`, `r[0.40..0.65] = 114.7`, `r[0.22..0.40] = 93.9` (`-34%`).
  - `t = 2.0 s`: `127.0`, `124.5`, `111.8`, `89.1` (`-30%`).
  - `t = 6.0 s`: `104.7`, `98.3`, `88.8`, `70.3` (`-33%`).
  - Visually, that `~30%` gradient is too shallow: bright glowing white helical ridges stay high-contrast right up against the central eye ring, so the far end reads bright and close rather than falling away into deep shadow.
- **Beside the chambers of the references (Reply 045 Part C: Videos 1, 10, and Reply 043's clips):**
  1. **Real 3D architectural surfaces:** the references show distinct tiled floors, vaulted ceilings, colonnades, and corridors with perspective-tapered walls meeting at receding corners, whereas `chamberAt` is a radially symmetric polar spiral with two untapered screen-space vertical bands.
  2. **Deep atmospheric falloff:** the reference chambers darken strongly into distance so the hall feels cavernous, whereas here the inner spiral stays bright (`70` to `94` luma) right up to the center eye.
  3. **Layered fractal surface ornament and off-axis presence:** the reference halls carry multi-scale filigree on solid surfaces and independent floating objects/beings inside the volume, rather than uniform helical stripes and one centered iris icon.

### 4. Proposals in words only (judgment; nothing further drawn)

1. **`peripheral-information-misinterpretation`:** thicken spider legs slightly (`~1.5x` width) and bias candidate selection toward dark objects framed by mid-lit background away from the top/bottom frame border (avoiding overlap with `long-shadows`'s dark border blobs), so misreadings are legible at native room brightness without gamma lift.
2. **`object-alteration`:** increase `deliriants-draft`'s overrides to `tilt: 10` to `12` degrees, `stretch: 0.14` to `0.18`, `shift: 0.04` to `0.05` (with a higher minimum random scale, `0.6` to `1.0` rather than `1/3` to `1`, and patch side `0.15` to `0.30 H`), and run it after `drifting` so a visibly crooked picture frame or leaning doorway stands out cleanly when the eyes reopen.
3. **`geometry` chamber (`FX-63`):** steepen radial depth dimming toward the center (`70%` to `85%` darker as `r` approaches the central eye) so the far end recedes into deep space, and replace the two untapered vertical screen-space pillars with perspective-tapered colonnade ribs or distinct vaulted floor/ceiling/wall planes that converge toward the vanishing point.

