# Reply 033: the new drafts beside the references

**Answered:** 2026-12-02 (complete: all four drafts rendered and compared beside their references; four kept tuned drafts pushed on build branch `gm-033-tuned-drafts`). **Clips used:** two original 8-second 640 by 360 moving clips at 15 frames a second, reused across every round:
- *Outdoor walk* (`lsd-5`, `psilocybin-5`, `dmt-1`): slow dolly-in (`1.00` to `1.15x`), gentle horizontal pan (`+/- 0.06 W`), and `1.2 Hz` handheld walk bob across a sunlit countryside footpath with a weathered dry-stone wall on the left, sandy dirt path in the centre, green grass and trees on the right, and pale-blue sky with light clouds above. Input flash count: worst block `1.5` flashes a second (from `0.00 s`), whole frame `0.0`.
- *Dim room* (`deliriants-3`): slow handheld pan (`+/- 0.07 W`, `1.00` to `1.08x` zoom, `0.7 Hz` sway) across a dim moonlit residential hallway with a framed wall picture, open pitch-dark central doorway, plaster walls, and wooden staircase railing on the right. Input flash count: worst block `<= 1.0` flash a second, whole frame `0.0`.

Nothing here says whether any render or reference resembles what a person sees; every note compares only what differs between the renders and the named reference videos. No substance amounts are given.

---

## 1. `lsd-5.json` beside videos 8 (Phosform) and 14 (DonnyDynamic)

### Flash counts (`outdoor_walk.mp4`, 640 by 360, 15 fps, seed 0)
- **`lsd-5.json` at intensity 0.6:** worst block `2.0` flashes a second (from `4.07 s`), whole frame `0.0` (input `1.5`, limit `3`).
- **`lsd-5.json` at intensity 1.0:** worst block `1.5` flashes a second (from `0.00 s`), whole frame `0.0` (input `1.5`, limit `3`).
- **Tuned `lsd-6.json` at intensity 0.6:** worst block `1.5` flashes a second (from `0.00 s`), whole frame `0.0`.
- **Tuned `lsd-6.json` at intensity 1.0:** worst block `1.5` flashes a second (from `0.00 s`), whole frame `0.0`.

### Three differences an eagle-eyed person sees first (most visible first)

1. **Thick neon-pastel contour rings bleeding `0.05..0.10 H` into the empty sky along the treeline and hills, plus heavy dark contour puddles on the bright dirt path.**
   - *Kind:* **Change to a built effect** (`environmental-patterning`) plus **settings** (`radius`, `depth`, `detail`, `bands`).
   - *Why it happens:* With `radius 0.02` (and `4x` = `0.08 H` for `detail`), blurring across the sharp dark-trees / bright-sky horizon creates a wide lightness ramp extending `0.05..0.10 H` up into the empty sky where both `lightness > 0.5` and `slope` are high, so `environmental-patterning` draws 3 to 5 glowing wavy zebra halos floating in open air above the trees. On the stone wall itself, `radius 0.02` is too wide to sit cleanly inside individual stones, while `depth 0.45` makes dark topographic lines rather than video 8's fine embossed ridges (`0.008..0.013 H` wide) inside each stone face.
   - *What mends it:* In `environmental_patterning.py`, gate `allowed` by **high-frequency local texture** (not wide-blurred boundary slope) and roll `allowed` down to `0` above bright sky lightness (`lightness > 0.78`). As settings today: cut `radius` from `0.02` to `0.006`, raise `bands` from `10` to `16`, trim `detail` from `0.5` to `0.3`, cut peak `depth` from `0.45` to `0.22`, and trim `tint` from `0.35` to `0.25`.

2. **Round pastel pink/yellow/cyan polka-dot bubbles floating in the bright sky, while landscape hues look mottled in screen-fixed patches rather than shifting together.**
   - *Kind:* **Change to a built effect** (`colour-shifting`) plus **settings** (`size`, `tint`).
   - *Why it happens:* `colour_shifting.py` weights `tint` by `(1 - coloured) * grey`. Because bright overcast/pale-blue sky has low saturation (`coloured` near `0`) and high luminance (`grey` `0.75..0.95`), the sky gets tinted *more* strongly than the midtone neutral path and stones, producing glowing round pink/peach disks (`~0.25 H` wide) in the clouds. Video 8 (`01:12..01:22`) does the opposite: it keeps the bright sky natural blue-white and puts pink-magenta washes only on the midtone dirt path and grey stones. Meanwhile, compared to video 14 (`+9.2 deg/s` global hue wheel), `size 0.7` tints neighbouring patches of green grass olive vs teal across a screen-fixed grid as the camera walks.
   - *What mends it:* In `colour_shifting.py`, add a highlight roll-off on `tint` so bright sky (`grey > 0.70`) fades smoothly to zero tint (peaking on midtones `grey 0.25..0.60`), and add an optional whole-frame steady hue-drift mode for video 14's look. As settings today: widen `size` from `0.7` to `1.6` and lower peak `tint` from `0.5` to `0.20`.

3. **Heavy curl-folding and screen-fixed rosette churn melting the foreground stone wall into liquid blobs, paired with nearly invisible chromatic aberration (`spread 0.003`).**
   - *Kind:* **Settings** (`drifting`, `symmetrical-texture-repetition`, `chromatic-aberration`, `visual-acuity-enhancement`) plus **changes to built effects** (clear-middle dead zone on `chromatic-aberration`; breathing / broad wave-drift mode on `drifting`).
   - *Why it happens:* At intensity `1.0`, `drifting` (`amount 0.04` + `0.01` wave = `0.05 H` at tight `size 0.12`) plus `symmetrical-texture-repetition` (`solidity 0.40 + 0.12 = 0.52`, `outward 0.5`) churns the rough dry-stone wall into unreadable liquid swirls during camera motion, whereas video 8 keeps every stone recognizable (`drifting` `0.010..0.018 H`) and video 14 uses broad horizon waves (`1.3..1.9 H`). Conversely, `chromatic-aberration` `spread 0.003` is 7 to 9 times smaller than video 8's outer horizontal fringes (`0.020..0.027 H`).
   - *What mends it:* Lower `drifting` peak `amount` to `0.020` (`wave 0.005`), widen `size` to `0.18`; pull `symmetrical-texture-repetition` peak `solidity` down to `0.16` (`wave 0.06`) with `outward 0.8` so foreground walking textures stop boiling; trim `visual-acuity-enhancement` peak `amount` from `1.2` to `0.6`; and raise `chromatic-aberration` peak `spread` from `0.003` to `0.012` (`outward 0.8`, holding below video 8's `0.024` until a flat-topped clear central dead zone exists so centre foliage does not fringe).

### Verdict on the two new effects in `lsd-5.json`
- **`environmental-patterning`:** **Not yet made the way video 8 makes it.** The core idea (drawing ridges from the picture's own lightness so they stay locked on surfaces without tracking, and cutting them off in dark mortar shadows) works on the stones once `radius` is tightened (`0.006`), and the speed (`0.12` ridges/s) feels right. What is wrong in the code is **where the ridges sit**: smoothing across high-contrast silhouettes (`radius 0.02`, `detail` `4x`) leaks bright neon contour halos `0.05..0.10 H` into empty sky and onto smooth clouds, and `depth 0.45` is about twice too strong (reading as posterized zebra contours instead of fine embossed texture). Gating on local high-frequency texture and fading out bright sky (`lightness > 0.78`) will fix where they sit.
- **`colour-shifting`:** **Partly right, but `tint` sits in the wrong brightness range.** Keeping pixel luminance fixed works cleanly (zero extra flashing), and the speed (`0.12`) is smooth and natural. What is wrong is **where `tint` lands** and **region size**: multiplying `tint` by `* grey` paints giant pastel bubbles in the bright sky instead of midtone stone and earth (the opposite of videos 8 and 10), and `size 0.7` is small enough that washes look like screen-fixed spots on moving foliage. Adding a bright-sky roll-off on `tint` and an optional global hue-rotation mode will bring it right in line with videos 8 and 14.

### Kept copy (`lsd-6.json`)
- **Kept** (committed to build branch `gm-033-tuned-drafts` with a `docs/drafts/README.md` row): `lsd-6.json` applies the setting-only adjustments above (`environmental-patterning` `depth 0.22`, `bands 16`, `radius 0.006`, `detail 0.3`, `tint 0.25`; `colour-shifting` `size 1.6`, `tint 0.20`; `drifting` `amount 0.020`, `wave 0.005`, `size 0.18`; `symmetrical-texture-repetition` `solidity 0.16`, `wave 0.06`, `outward 0.8`; `chromatic-aberration` `spread 0.012`, `outward 0.8`; `visual-acuity-enhancement` `amount 0.6`). Watching `lsd-6` at `0.6` and `1.0` removes almost all horizon halo bands, removes the sky polka-dot orbs, keeps the stone wall intact during walking, adds visible outer edge fringes, and lowers worst-block flashing at `0.6` from `2.0` to `1.5` (matching input `1.5`). Subtle ripples and pink tint still remain in pale clouds, confirming the two code fixes above are still needed.

---

## 2. `deliriants-3.json` beside videos 12 (FEETMAN100) and 4 (Stas Constantine)

### Flash counts (`dim_room.mp4`, 640 by 360, 15 fps, seed 0)
- **`deliriants-3.json` at intensity 0.6:** worst block `1.0` flash a second (from `0.47 s`), whole frame `0.0` (limit `3`).
- **`deliriants-3.json` at intensity 1.0:** worst block `1.0` flash a second (from `0.40 s`), whole frame `0.0` (limit `3`).
- **Tuned `deliriants-4.json` at intensity 0.6:** worst block `1.0` flash a second (from `1.07 s`), whole frame `0.0`.
- **Tuned `deliriants-4.json` at intensity 1.0:** worst block `1.0` flash a second (from `2.33 s`), whole frame `0.0`.

### Three differences an eagle-eyed person sees first (most visible first)

1. **Straight doorway frames, picture frames, and stair rails bend into rapid swimming-pool S-curves.**
   - *Kind:* **Settings** (`drifting`: `amount`, `size`, `speed`).
   - *Why it happens:* `drifting` runs full-frame (`reach 1.0`) at `amount 0.02`, `size 0.12`, `speed 0.4`. On crisp architectural verticals in a dim hallway, `0.02 H` curl eddies make every doorframe and wooden baluster wiggle continuously like rubber spaghetti. Video 4 keeps room architecture straight (at most faint surface tremor), and video 12 confines its swirl to localized ceiling/stair patches rather than waving the whole hallway geometry.
   - *What mends it:* Cut `drifting` peak `amount` from `0.02` down to `0.005` (`0.3` at `0.002`) and tighten `size` from `0.12` to `0.06` (`speed 0.35`), turning the rubber S-waves into subtle creepy plaster tremor while keeping doorways straight.

2. **Rhythmic bright milky vertical-smear flashes (`00:01` and `00:07`, every `6.0 s`) interrupt the dim hallway.**
   - *Kind:* **Settings** (`brightness-alteration`, `visual-haze`, `visual-acuity-suppression`).
   - *Why it happens:* `deliriants-3` keeps video 1's daylight overexposure burst waves (`brightness` `+0.59/+0.29` stops, bright `visual-haze` `lightness 0.72` pulsing to `0.08`, and vertical blur `0.013` at `across 0.08`). On a dark hallway, those waves suddenly wash the room in bright vertical-streaked fog for `1..1.5 s` and snap back dark. Neither video 12 nor video 4 has periodic bright vertical glare bursts: both stay continuously dim and smoky (`meanY 0.08..0.11` in video 12), with mild round softness and slow gloom dips.
   - *What mends it:* Remove the bright `6.0 s`/`3.0 s` glare waves; set `brightness-alteration` to a dim steady base (`-0.25` at `0.35`, `-0.55` at `1.0`) with a slow subtle gloom swell (`period 8.0`, `depth 0.12`); replace the bright `0.72` veil with steady dim smoky `visual-haze` (`lightness 0.25`, `density 0.04..0.14`); and replace the vertical streak bursts with gentle steady round `visual-acuity-suppression` (`blur 0.0015..0.0035`, `across 1.0`, `place -0.4`).

3. **Heavy uniform salt-and-pepper TV snow (`visual-noise` `amount 0.14`) in place of slow-rolling dark smoke clouds and added dark orbs / shadows.**
   - *Kind:* **Settings** (`visual-noise` `amount`, `size`, `colour`) plus **change to a built effect** (scrolling smoke in `visual-haze`/`dark-edge`) and **new effect** (`shadow-orbs` / non-face added figures).
   - *Why it happens:* At `amount 0.14`, `visual-noise` coats the entire hallway evenly in crisp bright television static. Video 4 uses a slow-rolling 10-second dark border smoke cloud over much fainter grain, and video 12 has almost no pixel grain (`dY_std = 0.0025`, measured in reply 032) and relies instead on rolling pale floor mist plus sudden bursts of 5 to 8 soft black floating orbs (`0.04..0.14 H`).
   - *What mends it:* Lower `visual-noise` peak `amount` from `0.14` to `0.055` (`size 0.003`, `colour 0.45`) and deepen `dark-edge` (`darkness 0.65`, `reach 0.65`) as settings; add scrolling fractal smoke to `visual-haze`/`dark-edge` and a new `shadow-orbs` effect to close the gap with videos 4 and 12.

### Verdict on the two new effects in `deliriants-3.json`
- Neither `colour-shifting` nor `environmental-patterning` is used in `deliriants-3.json`, which matches videos 4 and 12 (neither reference shifts hues or draws surface contour ridges).

### Kept copy (`deliriants-4.json`)
- **Kept** (committed to build branch `gm-033-tuned-drafts` with a `docs/drafts/README.md` row): `deliriants-4.json` applies the setting-only fixes above (`drifting` `amount 0.005`, `size 0.06`, `speed 0.35`; dim steady `brightness-alteration` `-0.55` with slow `8 s` `0.12` wave; dim smoky `visual-haze` `lightness 0.25`, `density 0.14`; mild round `visual-acuity-suppression` `blur 0.0035`, `across 1.0`; steady `colour-suppression` `0.75`; `dark-edge` `0.65`; `visual-noise` `amount 0.055`, `size 0.003`, `colour 0.45`). Watching `deliriants-4` at `0.6` and `1.0` removes the swimming-pool doorway wiggle, eliminates the jarring daylight vertical-smear flashes, and replaces blinding TV snow with subtle dark-room gloom at `1.0` flash a second worst block (`0.0` whole frame).

---

## 3. `psilocybin-5.json` beside video 13 (`SHROOMS`, voidmanbg)

### Flash counts (`outdoor_walk.mp4`, 640 by 360, 15 fps, seed 0)
- **`psilocybin-5.json` at intensity 0.6:** worst block `1.5` flashes a second (from `0.00 s`), whole frame `0.0` (input `1.5`, limit `3`).
- **`psilocybin-5.json` at intensity 1.0:** worst block `1.5` flashes a second (from `0.40 s`), whole frame `0.0` (input `1.5`, limit `3`).
- **Tuned `psilocybin-6.json` at intensity 0.6:** worst block `1.5` flashes a second (from `0.00 s`), whole frame `0.0`.
- **Tuned `psilocybin-6.json` at intensity 1.0:** worst block `1.5` flashes a second (from `0.00 s`), whole frame `0.0`.

### Three differences an eagle-eyed person sees first (most visible first)

1. **Heavy red/cyan radial anaglyph fringing and long radial ray copies smearing the stone wall and right hedgerow every `4.3 s`.**
   - *Kind:* **Settings** (`chromatic-aberration` `spread`, `stepped-copies` `reach` and `solidity`) plus **change to built effects** (clear central oval dead zone on `chromatic-aberration` and `stepped-copies`).
   - *Why it happens:* `chromatic-aberration` peaks at `spread 0.014 + 0.010 = 0.024` right before `stepped-copies` (`reach 0.075 + 0.050 = 0.125`, `5` copies, `solidity 0.38`). On every `4.3 s` crest (`00:00`, `00:04`, `00:05`), the left wall and right trees break into bold red/cyan 3D-glasses stripes. Video 13's `SHROOMS` section has almost no rainbow radial fringing or long outward ray stepping: it stays warm, bright, and unified across the autumn woods.
   - *What mends it:* Pull `chromatic-aberration` `spread` down to `0.005` (`wave 0.002`) and `stepped-copies` `reach` down to `0.025` (`wave 0.012`, `solidity 0.12..0.20`), keeping a gentle `4.3 s` outer swell without breaking the outer two-thirds into red/cyan stripes.

2. **Localized green-to-magenta and blue-to-mint `colour-shifting` blobs turning the right hedgerow neon pink and the upper-right sky cyan-green.**
   - *Kind:* **Settings** (`colour-shifting`: `amount`, `size`, `speed`) plus **change to a built effect** (optional warm-range / bounded hue shift or whole-frame colour shift).
   - *Why it happens:* `colour-shifting` (`amount 0.25`, `size 0.7`, `tint 0`) swings green foliage up to `+/- 90 deg` around the hue loop in mid-sized screen-fixed regions, turning the right bushes hot bubblegum-pink while shifting the pale sky above them mint-green. Video 13 (`SHROOMS`) keeps a cohesive warm golden sunlit palette (`meanY` lifting `+14%`) with subtle hue drift rather than neon pink foliage patches.
   - *What mends it:* Trim `colour-shifting` peak `amount` from `0.25` to `0.10`, widen `size` from `0.7` to `1.8`, and slow `speed` from `0.08` to `0.06` so colour shifts remain broad, gentle, and natural across moving trees.

3. **Crunchy edge sharpening and dark corners (`dark-edge 0.3`) where video 13 (`SHROOMS`) has a bright sunlit lift (`+14%` luma) and smooth oily painterly texture.**
   - *Kind:* **Settings** (`brightness-alteration`, `visual-acuity-enhancement`, removing `dark-edge`, softening `drifting` and `symmetrical-texture-repetition`) plus **new effect** (bilateral / oily painterly smoothing).
   - *Why it happens:* `visual-acuity-enhancement` (`amount 0.8`), `dark-edge` (`0.3`), and `symmetrical-texture-repetition` (`solidity 0.40 + 0.10`) make the outer foliage gritty and darken the frame border, opposite to video 13's luminous golden wash (`meanY 0.495` to `0.566`, `edge/mid = 1.218`, measured in reply 032) and smooth glossy `Oil Paint` brushwork.
   - *What mends it:* Remove `dark-edge`, add a warm `brightness-alteration` lift (`stops 0.06` at `0.3` up to `0.18` at `1.0`), trim `visual-acuity-enhancement` peak `amount` to `0.35`, pull `drifting` peak `amount` to `0.022` (`size 0.20`), and lower `symmetrical-texture-repetition` peak `solidity` to `0.18` (`outward 0.75`). The glossy `Oil Paint` / bilateral smoothing itself is a new effect (shared with video 16).

### Verdict on the two new effects in `psilocybin-5.json`
- **`colour-shifting`:** **Closer than in `lsd-5` because `tint` is `0` (so no sky polka dots), but `amount 0.25` at `size 0.7` is too strong and too patchy for video 13.** Lowering `amount` to `0.10` and widening `size` to `1.8` removes the neon-pink hedge and mint-green sky while keeping gentle golden-green shimmer.
- **`environmental-patterning`:** Not used in `psilocybin-5.json` (which avoids the horizon contour halo seen in `lsd-5` and matches video 13, which has painterly smoothing rather than contour maze ridges).

### Kept copy (`psilocybin-6.json`)
- **Kept** (committed to build branch `gm-033-tuned-drafts` with a `docs/drafts/README.md` row): `psilocybin-6.json` applies the setting-only fixes above (`chromatic-aberration` `spread 0.005` + `0.002` wave; `stepped-copies` `reach 0.025` + `0.012` wave, `solidity 0.12..0.20`; `colour-shifting` `amount 0.10`, `size 1.8`, `speed 0.06`; `visual-acuity-enhancement` `amount 0.35`; `drifting` `amount 0.022`, `size 0.20`; `symmetrical-texture-repetition` `solidity 0.18`, `outward 0.75`; `dark-edge` removed; `brightness-alteration` `stops 0.18` added). Watching `psilocybin-6` at `0.6` and `1.0` removes the neon-pink foliage and heavy red/cyan wall stripes, adds video 13's warm bright lift, and stays at `1.5` flashes a second worst block (`0.0` whole frame).

---

## 4. `dmt-1.json` beside video 16 (Salt-Garlic-2696, low-intensity DMT sunset)

### Flash counts (`outdoor_walk.mp4`, 640 by 360, 15 fps, seed 0)
- **`dmt-1.json` at intensity 0.6:** worst block `1.5` flashes a second (from `0.00 s`), whole frame `0.0` (input `1.5`, limit `3`).
- **`dmt-1.json` at intensity 1.0:** worst block `1.5` flashes a second (from `0.00 s`), whole frame `0.0` (input `1.5`, limit `3`).
- **Tuned `dmt-2.json` at intensity 0.6:** worst block `1.5` flashes a second (from `0.00 s`), whole frame `0.0`.
- **Tuned `dmt-2.json` at intensity 1.0:** worst block `1.5` flashes a second (from `0.00 s`), whole frame `0.0`.

### Three differences an eagle-eyed person sees first (most visible first)

1. **Extreme topographic zebra contour stripes and glowing sky halos swallowing the entire landscape.**
   - *Kind:* **Change to a built effect** (`environmental-patterning`, sky/texture gating) plus **settings** (`depth`, `radius`, `bands`, `detail`).
   - *Why it happens:* Pushing `environmental-patterning` to `depth 0.55`, `bands 14`, `radius 0.02` turns the footpath, hills, and trees into bold concentric black-and-white map contours with 5 to 8 stripes bleeding `0.08..0.12 H` into the sky. Video 16 has no hard black-and-white topographic contour lines at all: its ripples are subtle, soft, and glassy.
   - *What mends it:* Fix sky/texture gating in `environmental_patterning.py` (as in section 1); as settings today, drop peak `depth` from `0.55` to `0.10`, tighten `radius` from `0.02` to `0.006`, raise `bands` to `16`, and trim `detail` to `0.25` and `tint` to `0.20`.

2. **Wild electric cyan, magenta, pink, and acid-yellow patchwork across sky, grass, and path.**
   - *Kind:* **Settings** (`colour-shifting` `amount`, `size`, `tint`; `colour-enhancement` `vividness`) plus **change to a built effect** (`colour-shifting` bright-sky roll-off on `tint`).
   - *Why it happens:* `colour-shifting` (`amount 0.4`, `tint 0.6`, `size 0.7`, `speed 0.2`) stacked with `colour-enhancement` (`vividness 0.7 + 0.12` wave) turns green trees electric cyan-blue, the dirt path neon pink/teal, the stone wall acid yellow/violet, and the sky cotton-candy pink. Video 16 holds its warm natural sunset palette almost steady (`sat 0.304` to `0.293`, `meanY 0.311` to `0.312`, measured in reply 032) with only a soft luminous highlight glow.
   - *What mends it:* Cut `colour-shifting` peak `amount` from `0.4` to `0.08`, widen `size` to `2.0`, slow `speed` to `0.08`, cut `tint` from `0.6` to `0.08`, trim `colour-enhancement` peak `vividness` to `0.25` (`wave 0.06`), and add a subtle luminous `visual-haze` highlight bloom (`density 0.04`, `lightness 0.85`).

3. **Harsh sharpened clutter and screen-churning rosettes (`visual-acuity-enhancement 1.2`, `symmetrical-texture-repetition 0.60`, `drifting 0.03`) in place of smooth oily breathing and subtle zoom.**
   - *Kind:* **Settings** (`visual-acuity-enhancement`, `symmetrical-texture-repetition`, `drifting`, `magnification`, `tracers`) plus **new effects** (oily/bilateral smoothing for low-intensity video 16, and feathered bilateral mirror / full geometry for higher-intensity videos 10 and 17).
   - *Why it happens:* Stacking strong sharpening (`1.2`), dense 8-fold rosettes (`solidity 0.50 + 0.10`), and tight curl eddies (`0.03` at `size 0.12`) makes foliage look noisy and crunchy during camera motion, opposite to video 16's smooth glossy surface breathing (`0.008..0.015 H`).
   - *What mends it:* Lower `visual-acuity-enhancement` peak `amount` to `0.30`, lower `drifting` peak `amount` to `0.014` (`wave 0.004`, `size 0.22`, `speed 0.14`, `reach 0.8`), lower `symmetrical-texture-repetition` peak `solidity` to `0.12` (`wave 0.04`, `outward 0.85`), trim `magnification` `zoom` to `0.05`, and soften `tracers` (`opacity 0.35`, `persistence 0.35`).

### Verdict on the two new effects in `dmt-1.json`
- Both `environmental-patterning` (`depth 0.55`, `radius 0.02`) and `colour-shifting` (`amount 0.4`, `tint 0.6`, `size 0.7`) are pushed far past where they break on real outdoor footage: `environmental-patterning` turns the sky edge into thick black-and-white zebra bands and `colour-shifting` paints neon pink/cyan clouds and teal trees. Both need the same two code fixes identified in section 1 (high-texture gating + bright-sky cutoff on `environmental-patterning`; bright-sky roll-off on `colour-shifting`'s `tint`) before either can safely run at higher strength.

### Kept copy (`dmt-2.json`)
- **Kept** (committed to build branch `gm-033-tuned-drafts` with a `docs/drafts/README.md` row): `dmt-2.json` applies all setting-only fixes above. Watching `dmt-2` at `0.6` and `1.0` removes the zebra contour halos and neon cyan/pink patchwork completely, leaving gentle smooth breathing, luminous highlight bloom, faint surface shimmer, and smooth trails at `1.5` flashes a second worst block (`0.0` whole frame).

---

## Summary of the two new effects and kept drafts

- **`environmental-patterning` (`sensorium/effects/environmental_patterning.py`):** Good concept (self-tracking ridges cut by dark crevices), but currently breaks on outdoor scenes with sky because wide smoothing (`radius 0.02`, `detail` `4x`) leaks high slope `0.05..0.12 H` into empty sky and draws neon/black contour rings in open air. Fix: gate `allowed` by **local high-frequency texture** rather than wide-blurred boundary slope, fade `allowed` to `0` above bright sky lightness (`~0.78`), and default `radius` nearer `0.006..0.008` with lighter default `depth` (`0.15..0.25`).
- **`colour-shifting` (`sensorium/effects/colour_shifting.py`):** Luminance-preserving rotation works cleanly with zero added flashing, but `tint` multiplies by `* grey` (`linear` luminance), which makes low-saturation bright sky take *more* pastel tint than midtone stone and earth (creating pink/yellow clouds in the sky, opposite to videos 8 and 10). Fix: multiply `tint` by a midtone bell / highlight roll-off (peaking around `grey 0.25..0.60`, fading to `0` above `0.72`), and add a wide/global hue-rotation mode for video 14's look.
- **Kept tuned drafts on build branch `gm-033-tuned-drafts`:** `docs/drafts/lsd-6.json`, `docs/drafts/deliriants-4.json`, `docs/drafts/psilocybin-6.json`, and `docs/drafts/dmt-2.json`, each verified with `uv run sensorium check`, rendered at `0.6` and `1.0` with flash counts well under the limit of `3`, and recorded in `docs/drafts/README.md`.



