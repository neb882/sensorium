# Reply 029: deliriants-2 with the stretched blur

**Answered:** 2026-12-02. **Branch:** `gm-029-deliriants-2` at commit `f7012cec0538a07c143eaf9845657ca80eb4ceea` (branched from `origin/main` at `704fd42`). **Files on the branch:** `docs/drafts/deliriants-2.json` and one new row in `docs/drafts/README.md`. **Checks run on that branch:** `uv run sensorium check docs/drafts/deliriants-2.json` passed (`ok (deliriant, 7 effects)`), and `uv run --offline pytest tests/test_profile.py tests/test_rules.py tests/test_golden.py` passed (`105 passed in 7.47s`).

**Measurement method.** Each round was rendered from `out/gp04/opening.mp4` (960 by 540, 30 fps, 14.00 s) with `-i 1 --rise 10 --no-sound`, flash-checked before watching, watched in full at 4 fps slowed 4 times stacked under video 1's deliriant state (`vHluVgSyNK8`, 02:56.00 to 03:10.00), and inspected as native 960 by 540 stills beside both `gm026-deliriants-1-round3.mp4` and video 1 at 7.50 s, 9.25 s and 13.50 s. Frame measures (`luma`, `std`, `chroma`, `sharp`, `sy/sx`, `c/ctr`, plus centre vs outer sharpness `ctr_sh / out_sh`) were computed at 4 fps over the top 85 percent of 320 by 180 frames across 0.25 to 13.75 s (55 frames, excluding the reference's single black cut-in frame at 0.00 s), matching reply 026. Nothing here says whether any render resembles what a person sees.

## 1. What was replaced, what was kept, and why `place` stayed at 0

- **Replaced:** the entire `stepped-copies` block (8 copies) and the round burst blur of `deliriants-1.json` were removed and replaced by FX-17's stretched `visual-acuity-suppression` (`angle 90`, low `across`, same 6.0 s and 3.0 s burst rhythm). This drops the profile from 8 effects to 7 and replaces the discrete 8-copy proxy with a true continuous vertical blur.
- **Kept:** `double-vision` (`0.013 H` straight down, `angle 90`) was kept alongside the stretched blur because doubling is described outside video 1 on all three PsychonautWiki pages in `docs/SUBSTANCES.md` and in `docs/research/neural-models/report.md`, and `docs/REFERENCES.md` ("Doubled copies") measured a distinct `0.013 H` straight-down offset during video 1's bursts. `magnification`, `brightness-alteration`, `visual-haze`, `colour-suppression` and `dark-edge` were kept as the starting frame from `deliriants-1.json` and tuned where needed.
- **Why `place` stayed at 0:** on the 14.00 s opening clip with `--rise 10`, frames 0.00 to 14.00 s map to 02:56.00 to 03:10.00 of video 1, which ends 3 seconds before the heavy centre-sparing sink starts at 03:13.00 (and 7.5 seconds before the 03:17.50 outer 0.032 / centre 0.063 frame). Measuring centre vs outer sharpness during video 1's bursts confirms both bursts smear the centre at least as strongly as the edges (`ctr_sh / out_sh` is `0.031 / 0.034` at 7.50 s and `0.054 / 0.059` at 13.50 s), so `place = 0` is right for the pre-sink stretch that this 14-second clip covers.

## 2. Rounds and evidence standing

Stopped after **2 rounds** (kept Round 2) because Round 2 matched Burst 1's sharpness, vertical-to-horizontal ratio and thin horizontal twigs to the eye at 960 by 540, and every remaining gap lies outside what periodic built filters over 14 seconds can reach.

| Round | What changed and why | Backed outside video 1 or video 1 only? | Overall 0.25 to 13.75 s means (MAE vs reference) | Nearer or not |
|---|---|---|---|---|
| **Baseline (`deliriants-1`)** | Final Round 3 of reply 026 (8 `stepped-copies` + round `blur 0.0022`). | Mixed (blur, doubling, haze, glare outside video 1; vertical copy proxy, burst waves, zoom, dip, dark edge from video 1). | `luma` 0.4821 (0.0164), `std` 0.1696 (0.0065), `chroma` 0.2486 (0.0183), `sharp` 0.0705 (0.0084), `sy/sx` 1.0086 (0.0784), `c/ctr` 0.7455 (0.0079). | Baseline |
| **Round 1 (`gm029-deliriants-2-round1.mp4`)** | Removed `stepped-copies`; switched `visual-acuity-suppression` to FX-17 stretched blur (`blur` peaking 0.0115 on an 88/12 6.0 s + 3.0 s wave, `across 0.14`, `angle 90`, `place 0`); kept `double-vision` (`0.013 H`, 88/12 wave); raised burst `visual-haze` to ~0.050 (`lightness 0.75`); trimmed `colour-suppression` dip (`0.195 / 0.085`) so dip floor lifts from 0.139 to 0.149. | Blur, doubling, haze and glare are **described outside video 1** (`docs/SUBSTANCES.md`, `docs/research/neural-models/report.md`, Effect Index); `across`, `angle`, 88/12 burst shape, `magnification`, colour dip and `dark-edge` are **seen only in video 1**. | `luma` 0.4838 (0.0171), `std` **0.1678 (0.0058)**, `chroma` **0.2480 (0.0181)**, `sharp` **0.0687 (0.0080)**, `sy/sx` **0.9745 (0.0755)**, `c/ctr` **0.7476 (0.0075)**. Burst 1 at 7.50 s: `sharp` 0.0304 vs 0.0326, `sy/sx` **0.47 vs 0.47**, `ctr/out` 0.031/0.031 vs 0.031/0.034; dip `chroma` **0.1486** vs 0.1529. | **Nearer** (beat `deliriants-1` MAE on 5 of 6 metrics and eliminated copy beading completely; at 960 by 540, `across 0.14` still slightly thickened thin vertical twigs and burst `std` 0.160 sat slightly above 0.145). |
| **Round 2 (`gm029-deliriants-2-round2.mp4`, kept)** | Tightened `visual-acuity-suppression` `across` from 0.14 to **0.08** (`blur` peaking 0.0110, `angle 90`) so vertical twigs stay razor-thin horizontally; raised burst `visual-haze` to peak ~0.075 (`lightness 0.72`) and trimmed `brightness-alteration` by -0.04 stops at peak so burst `luma` holds ~0.668 while `std` and `chroma` move nearer video 1. | `across 0.08` and glare trim chase **video 1 only**; `visual-haze` is **described outside video 1** (tuned to video 1's burst `std` and `chroma`). | `luma` 0.4813 (0.0168), `std` **0.1667 (0.0057)**, `chroma` 0.2447 (0.0189), `sharp` **0.0689 (0.0079)**, `sy/sx` 0.9716 (0.0767), `c/ctr` 0.7487 (0.0079). Burst 1 (7.00 to 8.00 s): `sharp` 0.0368, 0.0330, 0.0316, 0.0323, 0.0343 vs ref 0.0366, 0.0336, 0.0326, 0.0315, 0.0335; `sy/sx` 0.52, 0.47, 0.45, 0.46, 0.49 vs ref 0.50, 0.47, 0.47, 0.47, 0.50; Burst 1 `std` 0.1558 vs 0.1449 and `chroma` 0.2866 vs 0.2696. | **Nearer visually and on `std` / `sharp`** (thin dark vertical twigs at 960 by 540 now match `ref_b1.jpg` closely, Burst 1 `sharp` within 0.001 at every quarter-second, mean `std` within 0.0002 of reference). |

## 3. Final figures beside `deliriants-1` and the reference

| Measure (4 fps, top 85 percent of 320 by 180) | Reference (`vHluVgSyNK8`, 02:56.25 to 03:09.75) | `deliriants-1` (reply 026 Round 3) | `deliriants-2` (Round 2, kept) |
|---|---|---|---|
| Overall `luma` mean (MAE) | 0.4837 | 0.4821 (0.0164) | 0.4813 (0.0168) |
| Overall `std` mean (MAE) | 0.1669 | 0.1696 (0.0065) | **0.1667 (0.0057)** |
| Overall `chroma` mean (MAE) | 0.2565 | 0.2486 (0.0183) | 0.2447 (0.0189) |
| Overall `sharp` mean (MAE) | 0.0726 | 0.0705 (0.0084) | **0.0689 (0.0079)** |
| Overall `sy/sx` mean (MAE) | 0.9933 | 1.0086 (0.0784) | **0.9716 (0.0767)** |
| Overall `c/ctr` mean (MAE) | 0.7509 | 0.7455 (0.0079) | 0.7487 (0.0079) |
| Burst 1 peak `7.50 s` (`luma` / `std` / `chroma` / `sharp` / `sy/sx`) | 0.6733 / 0.1449 / 0.2696 / 0.0326 / 0.47 | 0.6729 / 0.1640 / 0.3115 / 0.0312 / 0.53 | **0.6681 / 0.1558 / 0.2866 / 0.0316 / 0.45** |
| Post-burst dip `9.25 s` (`chroma`) | 0.1529 | 0.1394 | **0.1484** |
| Native 960 by 540 burst texture | Continuous vertical streak, razor-thin dark twigs | Faint residual step-beading on bright edges | **Continuous vertical streak, razor-thin dark twigs, zero beading** |

## 4. Is the beading of reply 026 Round 2 gone?

**Yes, completely gone.** Inspecting native 960 by 540 frames of both Round 1 (`gm029-deliriants-2-round1.mp4`) and Round 2 (`gm029-deliriants-2-round2.mp4`) at 7.50 s and 13.50 s beside `gm026-deliriants-1-round3.mp4` and video 1 shows zero stepped dots or comb artifacts anywhere on bright foliage or sky edges. Tightening `across` to 0.08 in Round 2 kept thin vertical tree branches sharp horizontally while smearing foliage smoothly straight up and down, matching video 1's Burst 1 still closely.

## 5. What no built effect can reach now (in order)

Continuous vertical burst smear (item 1 of reply 026) is now **closed** by FX-17, and `place < 0` on `visual-acuity-suppression` can already draw the centre-sparing peripheral smear of the sink once a longer or non-periodic profile schedule reaches it. Remaining gaps, ordered by visual impact:

1. **Dark monochrome cloudy field with a pulsing shadowy face (03:26.27 to 03:32.25, 5.98 s):** full-frame scene replacement (`chroma` 0.000 to 0.001), coarse evolving grey cloud blobs (FWHM 0.07 to 0.08 H, `luma` 0.012 to 0.226) and a full-frame shadowy face (oval eyes ~0.25 to 0.30 H across spaced 1.18 H horizontally at `y = 0.28 H`, wide grin ~1.4 H across) pulsing 3 to 4 times at a 1.6 to 2.0 s rhythm.
2. **Formed, ordinary-looking added objects in the scene (clinical core of the class, videos 2 and 4; absent from video 1):** shadow figures 0.25 to 0.60 H tall lasting 1 to 4 s, pale spiders lasting 6 to 13 s, and wall pages/drawings at 15 to 70 percent solidity.
3. **Closing dark red-brown top and bottom eyelid bands (03:25.95 to 03:26.27, 0.32 s):** one-shot horizontal feathered dark bands with red-brown inner borders (`max row R - G = +0.067`) narrowing the lit horizontal band from 1.00 H to 0.65 H at 03:26.13 and shutting by 03:26.27.
4. **Non-periodic event timelines and the one-way post-03:13 sink transition:** Burst 2's glare leads smear by ~1.5 s (against 0.25 s in Burst 1), and the 12.75 s sink adds a third central glare wave (03:15.25 to 03:17.75) followed by a 1.25 s drop from `luma` 0.549 to 0.303 alongside a shift from `place 0` full-frame burst smear to `place < 0` centre-sparing sink smear.
5. **Highlight-biased glare bloom:** bright sky and sunlit grass blow out while shaded trunks hold depth (`std` rising to 0.194 at Burst 2's onset), whereas linear `brightness-alteration` scales shadows and highlights by the same factor.

## 6. Flash lines of every render watched

Both renders exited with status 0 and matched the input clip's own 1.5 flashes per second worst-block rate (limit 3):

- **Round 1 (`gm029-deliriants-2-round1.mp4`):**
  - `flashing counted in the frames rendered: the most flashes any one block makes in a second is 1.5, in the second from 3.57 s; the whole frame 0.5; the limit is 3`
  - `the input itself: the most flashes any one block makes in a second is 1.5, in the second from 3.57 s`
- **Round 2 (`gm029-deliriants-2-round2.mp4`):**
  - `flashing counted in the frames rendered: the most flashes any one block makes in a second is 1.5, in the second from 3.57 s; the whole frame 0.5; the limit is 3`
  - `the input itself: the most flashes any one block makes in a second is 1.5, in the second from 3.57 s`
