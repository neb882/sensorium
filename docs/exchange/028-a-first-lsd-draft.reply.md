# Reply 028: a first draft for LSD

**Answered:** 2026-12-02. **Branch:** `gm-028-lsd-draft` at commit `1b59263c93697d030ae69b738d979aa061d9f024` (branched from `origin/main` at `7caf51e`). **Files on the branch:** `docs/drafts/lsd-1.json` and one new row in `docs/drafts/README.md`. **Checks run on that branch:** `uv run sensorium check docs/drafts/lsd-1.json` passed (`ok (psychedelic, 6 effects)`), and `uv run --offline pytest tests/test_profile.py tests/test_rules.py tests/test_golden.py` passed (`104 passed in 7.63s`).

## 1. What happens in video 1's lysergamide state (00:31 to 01:08)

**How the figures below were obtained.** Video 1 (`vHluVgSyNK8`, 960 by 540, 30 fps) was cut from 00:31.00 to 01:08.50 and watched in full at 4 fps slowed 4 times alongside native 960 by 540 stills (00:38, 00:44, 00:50, 00:55, 00:58, 01:01, 01:03, 01:05). Frame measures (`luma`, `std`, `chroma`, `sharp`, `ctr_sh` on the middle third by middle half, `out_sh` and `out_y` on the outer left and right quarters, and `fringe` as mean horizontal channel-gradient separation `0.5 * (|dR - dG| + |dB - dG|)`) were computed at 4 fps over the top 85 percent of 320 by 180 frames. The breathing period, phase lags, temporal change rate and eddy/tile spatial scales were measured at 10 fps over 00:40.00 to 01:01.00 via FFT, cross-correlation and 2D autocorrelation. Sizes are given as fractions of frame height `H`.

| Time in video 1 | What is on screen and measured figures |
|---|---|
| 00:31.25 to 00:31.75 | Soft dark vignette wipe to black (`luma` 0.0002 at 00:31.50, duration ~0.5 s) ending "Just a normal day". |
| 00:32.00 to 00:36.50 | Clear sunlit woodland opens (`luma` 0.428 to 0.431, `std` 0.160 to 0.164, `chroma` 0.248 to 0.256, `ctr_sh` 0.088 to 0.089). The label "Acid (Lysergamides)" fades in around 00:32.5. Mild outer softening begins (`out_sh` 0.071 to 0.064). |
| 00:37.00 to 00:45.50 | **Early build (14 s early mean 00:32 to 00:46: `luma` 0.4093, `std` 0.1618, `chroma` 0.2585, `sharp` 0.0682, `ctr_sh` 0.0850, `out_sh` 0.0613, `fringe` 0.0134):** a regular **2.10 s** (0.476 Hz, measured by 10-fps FFT, matching `docs/REFERENCES.md`'s 2.13 s) breathing cycle enters. Small flowing eddies spread inward from the edges (`docs/REFERENCES.md` measured 0.008 to 0.025 H displacement in patches of 0.05 to 0.10 H by 15 s, leaving the central path still). `luma` begins pulsing 0.363 to 0.416, `std` 0.136 to 0.188, and `chroma` up to 0.289. Faint outer colour fringes (`fringe` to 0.015) and repeating eye-like canopy tiles appear from ~00:41 to 00:44. |
| 00:46.00 to 01:01.50 | **Mature woodland plateau (14 s mature mean 00:46 to 01:00: `luma` 0.3957, `std` 0.1605, `chroma` 0.2720, `sharp` 0.0629, `ctr_sh` 0.0788, `out_sh` 0.0575, `out_y` 0.3399, `fringe` 0.0159):** continuous, lively 2.10 s breathing across four coupled changes: (1) `luma` swings 0.352 to 0.440 and `chroma` swings 0.248 to 0.297 in near-lockstep (lag -0.1 s, correlation 0.901); (2) `std` swings deeply from 0.129 to 0.195 leading the `luma` peak by ~0.6 s (correlation 0.879); (3) flowing liquid eddies and painted strokes fill the outer ~0.35 to 0.40 of the frame (10-fps frame-to-frame `|dluma|` 0.0475 outer, eddy difference FWHM 0.022 H on fast edges carried on larger ~0.10 to 0.15 H swirls) while the central grassy path holds cleaner detail (`ctr_sh` 0.073 to 0.084 vs `out_sh` 0.053 to 0.064); (4) repeating swirled eye/rosette tiles (upper-right 2D autocorrelation repeat peak 0.033 H by 0.050 H, larger eye motifs ~0.06 to 0.10 H by eye) and localized rainbow fringes (`fringe` 0.0145 to 0.0175, ~0.01 to 0.02 H wide at outer warped branches) pulse in and out on the same 2.10 s beat. No radial stepped-copy rays appear. |
| 01:01.75 | **Closing wipe (~0.30 s):** horizontal dark bands with wavy purple, magenta and green fringes close from top and bottom over the woodland. |
| 01:02.00 to 01:07.75 | **Dim swirling coloured lines around a black centre (duration 5.75 s):** the woodland is gone. A dark oval centre (0.58 H tall by 1.01 H wide where mean `luma < 0.015`) is framed by outer rings (0.25 to 0.40 H deep) of dim swirling dark purple, green and rainbow-veined paisley/eye lines (`luma` 0.043 to 0.084, `chroma` 0.015 to 0.055, `ctr_sh` 0.001 to 0.0026) pulsing three times (~2.0 s rhythm, peaks at 01:03.5, 01:05.5 and 01:07.5). |
| 01:08.00 | Clean one-frame cut back to the unaltered sunlit woodland (`luma` 0.4225, `chroma` 0.2445, `sharp` 0.0827). |

## 2. `docs/SUBSTANCES.md`: buildable effects left out, and "bright" vs "earthy"

- **Does video 1 show PsychonautWiki's "bright" (LSD) against "earthy" (psilocybin) contrast?** **Yes.** Throughout 00:32 to 01:01.5, video 1's lysergamides state keeps bright, luminous greens pulsing above the opening's colourfulness (mature mean `chroma` 0.2720, peaking 0.2973; `luma` still peaking 0.434 to 0.441 at 01:01.0; `docs/REFERENCES.md` mean colourfulness 1.03) with a brisk 2.10 s breathing rhythm and no dark border. Video 1's psilocybin state (reply 021) moves the opposite way: half the breathing speed (4.3 s), dark-grooved earthy borders closing in late (`out_y` dropping to 0.289, `luma` 0.342) and late colour draining below the opening (`chroma` 0.195 to 0.210, mean colourfulness 0.93).
- **Buildable effects listed for LSD in `docs/SUBSTANCES.md` that video 1 does not show (left out of `lsd-1.json`):**
  - **`magnification`:** listed on PsychonautWiki's LSD page, but absent in video 1's lysergamide state (`docs/REFERENCES.md`, "How the footage is moved", measured eddies from the edges with no whole-frame zoom, unlike mescaline, ketamine and deliriants). Left out.
  - **`tracers`:** listed on PsychonautWiki's LSD page, but the locked-off woodland shot has no moving subject leaving fading trails in video 1's lysergamide state. Left out.
- **Why `stepped-copies` was left out:** unlike video 1's psilocybin state (which radiates 5 to 8 crisp outward stepped copies), video 1's lysergamides state has no radial stepped rays; its outer smearing follows curved flowing eddies, which `drifting`'s `smear` parameter handles directly without imposing psilocybin's rigid radial ray geometry.

## 3. Tuning rounds (render with `-i 1 --rise 10 --no-sound` on `opening.mp4`)

All measures below are 4 fps on the top 85 percent of 320 by 180 frames. The render's full-intensity plateau (10.00 to 13.75 s) is set beside video 1's mature plateau (00:46 to 01:00). Stopped after **2 rounds** (kept Round 2) because Round 2 landed within 0.002 to 0.007 of the mature reference on `luma`, `std`, `chroma` and `out_y`, kept the outer/central sharpness split cleanly, and left only gaps that no built effect can draw.

### Summary of rounds (plateau 10 to 14 s vs mature reference 00:46 to 01:00)

| Clip | `luma` mean (range) | `std` mean (range) | `chroma` mean (range) | `sharp` mean (range) | `ctr_sh` mean | `out_sh` mean | `out_y` mean | `fringe` mean (max) | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| Ref mature (00:46 to 01:00) | 0.3957 (0.352 to 0.440) | 0.1605 (0.129 to 0.195) | 0.2720 (0.248 to 0.297) | 0.0629 (0.060 to 0.067) | 0.0788 | 0.0575 | 0.3399 | 0.0159 (0.0175) | target |
| Round 1 plateau | 0.4189 (0.389 to 0.444) | 0.1512 (0.119 to 0.182) | 0.3016 (0.231 to 0.376) | 0.0562 (0.041 to 0.074) | 0.0720 | 0.0499 | 0.3665 | 0.0341 (0.0484) | baseline |
| Round 2 plateau (final) | **0.4005** (0.367 to 0.431) | **0.1623** (0.135 to 0.188) | **0.2747** (0.227 to 0.331) | **0.0692** (0.058 to 0.081) | **0.0828** | **0.0636** | **0.3473** | **0.0232** (0.0329) | **much nearer; kept** |

*(Full 0 to 14 s means of Round 2: `luma` 0.4119, `std` 0.1644, `chroma` 0.2639, `sharp` 0.0749, `ctr_sh` 0.0847, `out_sh` 0.0710, `out_y` 0.3575, `fringe` 0.0185, sitting cleanly beside video 1's early 00:32 to 00:46 build means `0.4093`, `0.1618`, `0.2585`, `0.0682`, `0.0850`, `0.0613`, `0.3527`, `0.0134`.)*

### Round 1: initial build and evidence standing

- **Effects built and backing:**
  - `drifting` (`amount` 0.008 to 0.036, `smear` 0.004 to 0.024, `size` 0.12, `speed` 0.22, `reach` 0.35 to 0.55, 2.1 s wave): **described outside video 1** (`docs/SUBSTANCES.md` LSD drifting; Effect Index `drifting`), with the outer reach, painted strokes and 2.1 s swell from video 1.
  - `chromatic-aberration` (`spread` 0.004 to 0.018, `outward` 1.0, 2.1 s wave): **Effect Index psychedelic effect** (not on PsychonautWiki's LSD page); 2.1 s corner fringing from video 1.
  - `symmetrical-texture-repetition` (`solidity` 0.06 to 0.50, `cell` 0.065, `folds` 6, `share` 0.75, `texture` 0.85, `outward` 0.85, 2.1 s wave): **described outside video 1** (`docs/SUBSTANCES.md` LSD; Effect Index), with outer pulsing canopy placement from video 1.
  - `brightness-alteration` (`stops` -0.10 +/- 0.14, 2.1 s) and `contrast` (`amount` 0.05 +/- 0.65, `pivot` 0.50, 2.1 s leading by 0.25 cycle): **seen only in video 1**.
  - `colour-enhancement` (`vividness` 0.14 +/- 0.12, 2.1 s): **described outside video 1** (`docs/SUBSTANCES.md` LSD radiant colour enhancement; Effect Index), scaled to video 1's 1.03 mean / 1.13 peak.
- **What watching beside the reference showed:** the 2.1 s breathing cadence and bright sunlit green palette matched the reference's feel immediately, and `t = 7.0 s` looked close to `00:50` of video 1, but at full intensity (10 to 14 s) three things overshot: (1) `chromatic-aberration` was ~2.5 times too strong (`fringe` 0.0341 mean / 0.0484 max vs 0.0159 / 0.0175), splitting foreground leaves red/cyan and inflating `chroma` to 0.376 vs 0.297; (2) `drifting` `smear` (0.024) and `amount` (0.036) melted the outer foliage too soft (`sharp` min 0.0406 vs 0.0595, `out_sh` 0.0499 vs 0.0575); (3) `luma` mean sat +0.023 high (0.419 vs 0.396) and `std` mean sat -0.009 low (0.151 vs 0.161).

### Round 2 (final): cleaner drifting and fringes, calibrated 2.1 s tone breath

- **Changes made and backing:**
  - Trimmed `drifting` to `amount` 0.006 to 0.020 (inside `docs/REFERENCES.md`'s 0.008 to 0.025 H range), `smear` 0.002 to 0.010 and `reach` 0.35 to 0.42 (keeping outer eddies detailed and leafy without melting the centre; optics outside video 1, outer reach and stroke length from video 1).
  - Cut `chromatic-aberration` `spread` by more than half to 0.0020 to 0.0070 (Effect Index; video 1 fringe level), pulling `fringe` down from 0.0341 to 0.0232 and keeping foreground leaves clean.
  - Tuned `symmetrical-texture-repetition` (`cell` 0.06, `solidity` 0.08 to 0.44; outside video 1, canopy pulsing from video 1) so the 6-fold rosettes read clearly on the less-smeared outer branches while sky and path stay clear.
  - Calibrated `brightness-alteration` (`stops` -0.18 +/- 0.20) and `contrast` (`amount` 0.22 +/- 0.55, leading 0.25 cycle; both **video 1 only**) and trimmed `colour-enhancement` (`vividness` 0.08 +/- 0.06; **outside video 1**, scaled to video 1).
- **Measures and visual verdict (much nearer; stopped early):** every single measure moved markedly nearer to the mature reference (`luma` 0.4005 vs 0.3957, `std` 0.1623 vs 0.1605, `chroma` 0.2747 vs 0.2720, `out_y` 0.3473 vs 0.3399, `ctr_sh` 0.0828 vs 0.0788, `out_sh` 0.0636 vs 0.0575, `fringe` 0.0232 vs 0.0159). Watching the 4x stacked clip and 960 by 540 stills shows crisp sunlit central grass framed by flowing outer eddies, delicate rainbow edge glints and pulsing leaf rosettes, cleanly distinct from `psilocybin-3`.

## 4. What no built effect can reach (ranked by visual impact)

Ordered from largest to smallest impact on what a watcher sees, with figures for writing work orders:

1. **Dim swirling coloured paisley/eye lines around a black oval centre (01:02.00 to 01:07.75).**
   - **Figures:** lasts 5.75 s at the end of the state; replaces the woodland completely; dark black centre oval measures 0.58 H tall by 1.01 H wide (`luma < 0.015`); surrounding swirling patterned ring is 0.25 to 0.40 H deep with dim dark purple, green and rainbow-veined lines (`luma` 0.043 to 0.084, `chroma` 0.015 to 0.055), pulsing 3 times on a ~2.0 s cycle before cutting cleanly back to the woodland.
   - **Why built effects miss it:** no built effect generates full-frame dark-ground swirling line geometry or fades out the scene behind an oval black centre.
2. **Organic eye/paisley patterns woven seamlessly along curved liquid folds (00:44 to 01:01.5).**
   - **Figures:** outer 0.35 to 0.45 of the frame; repeating eye-like leaf motifs 0.033 to 0.08 H across (`lsd_ref_50.jpg`) morphing continuously with the 2.10 s eddy flow.
   - **Why built effects miss it:** `symmetrical-texture-repetition` places local mirrored rosettes on a scattered grid of fixed cells rather than continuously bending and weaving eye-like motifs along the curvature of `drifting`'s eddies (`environmental-patterning` / `texture-liquidation` are not built).
3. **Localized rainbow fringes restricted to warped fold edges.**
   - **Figures:** rainbow arcs ~0.01 to 0.02 H wide appearing only on the high-shear curved eddies in the outer corners (keeping whole-frame `fringe` at 0.0159 to 0.0175).
   - **Why built effects miss it:** `chromatic-aberration` splits red and blue uniformly outward by radius everywhere, which either under-fringes local swirls or over-splits crisp foreground leaves (giving `fringe` 0.0232 even after trimming `spread` to 0.007).
4. **Mild visual acuity enhancement (`visual-acuity-enhancement`).**
   - **Figures:** listed on PsychonautWiki for LSD (`docs/SUBSTANCES.md`) and visible in video 1's crisp central path (`ctr_sh` 0.085 to 0.089 early, holding 0.079 mature).
   - **Why built effects miss it:** no edge-sharpening effect is built; `contrast` partially lifts `ctr_sh` on the punchy half of the 2.1 s cycle, but lowers it on the soft half.
5. **Closing horizontal rainbow-bordered eyelid wipe (01:01.75).**
   - **Figures:** single ~0.30 s wipe closing top and bottom with wavy dark purple/magenta/green horizontal borders into the dark swirling geometry.
   - **Why built effects miss it:** `dark-edge` is an uncoloured radial corner vignette and cannot draw wavy coloured horizontal closing borders.

## 5. Flash lines of every render watched

Both renders exited with status 0 and matched the input clip's own 1.5 flashes per second worst-block count (limit 3):

- **Round 1 (`gm028-lsd-1-round1.mp4`):**
  - `flashing counted in the frames rendered: the most flashes any one block makes in a second is 1.5, in the second from 3.57 s; the whole frame 0.0; the limit is 3`
  - `the input itself: the most flashes any one block makes in a second is 1.5, in the second from 3.57 s`
- **Round 2 (`gm028-lsd-1-round2.mp4`):**
  - `flashing counted in the frames rendered: the most flashes any one block makes in a second is 1.5, in the second from 3.57 s; the whole frame 0.0; the limit is 3`
  - `the input itself: the most flashes any one block makes in a second is 1.5, in the second from 3.57 s`
