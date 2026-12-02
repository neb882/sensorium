# Reply 033: the new drafts beside the references

**Answered:** 2026-12-02 (appended and pushed after each draft). **Clips used:** two original 8-second 640 by 360 moving clips at 15 frames a second, reused across every round:
- *Outdoor walk* (`lsd-5`, `psilocybin-5`, `dmt-1`): slow dolly-in (`1.00` to `1.15x`), gentle horizontal pan (`+/- 0.06 W`), and `1.2 Hz` handheld walk bob across a sunlit countryside footpath with a weathered dry-stone wall on the left, sandy dirt path in the centre, green grass and trees on the right, and pale-blue sky with light clouds above. Input flash count: worst block `1.5` flashes a second (from `0.00 s`), whole frame `0.0`.
- *Dim room* (`dph-datura-3`): slow handheld pan (`+/- 0.07 W`, `1.00` to `1.08x` zoom, `0.7 Hz` sway) across a dim moonlit residential hallway with a framed wall picture, open pitch-dark central doorway, plaster walls, and wooden staircase railing on the right. Input flash count: worst block `<= 1.0` flash a second, whole frame `0.0`.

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
- **Kept** (will be committed to build branch `gm-033-tuned-drafts` with a `docs/drafts/README.md` row): `lsd-6.json` applies the setting-only adjustments above (`environmental-patterning` `depth 0.22`, `bands 16`, `radius 0.006`, `detail 0.3`, `tint 0.25`; `colour-shifting` `size 1.6`, `tint 0.20`; `drifting` `amount 0.020`, `wave 0.005`, `size 0.18`; `symmetrical-texture-repetition` `solidity 0.16`, `wave 0.06`, `outward 0.8`; `chromatic-aberration` `spread 0.012`, `outward 0.8`; `visual-acuity-enhancement` `amount 0.6`). Watching `lsd-6` at `0.6` and `1.0` removes almost all horizon halo bands, removes the sky polka-dot orbs, keeps the stone wall intact during walking, adds visible outer edge fringes, and lowers worst-block flashing at `0.6` from `2.0` to `1.5` (matching input `1.5`). Subtle ripples and pink tint still remain in pale clouds, confirming the two code fixes above are still needed.

---

## 2. `dph-datura-3.json` beside videos 12 (FEETMAN100) and 4 (Stas Constantine)

### Flash counts (`dim_room.mp4`, 640 by 360, 15 fps, seed 0)
- **`dph-datura-3.json` at intensity 0.6:** worst block `1.0` flash a second (from `0.47 s`), whole frame `0.0` (limit `3`).
- **`dph-datura-3.json` at intensity 1.0:** worst block `1.0` flash a second (from `0.40 s`), whole frame `0.0` (limit `3`).
- **Tuned `dph-datura-4.json` at intensity 0.6:** worst block `1.0` flash a second (from `1.07 s`), whole frame `0.0`.
- **Tuned `dph-datura-4.json` at intensity 1.0:** worst block `1.0` flash a second (from `2.33 s`), whole frame `0.0`.

### Three differences an eagle-eyed person sees first (most visible first)

1. **Straight doorway frames, picture frames, and stair rails bend into rapid swimming-pool S-curves.**
   - *Kind:* **Settings** (`drifting`: `amount`, `size`, `speed`).
   - *Why it happens:* `drifting` runs full-frame (`reach 1.0`) at `amount 0.02`, `size 0.12`, `speed 0.4`. On crisp architectural verticals in a dim hallway, `0.02 H` curl eddies make every doorframe and wooden baluster wiggle continuously like rubber spaghetti. Video 4 keeps room architecture straight (at most faint surface tremor), and video 12 confines its swirl to localized ceiling/stair patches rather than waving the whole hallway geometry.
   - *What mends it:* Cut `drifting` peak `amount` from `0.02` down to `0.005` (`0.3` at `0.002`) and tighten `size` from `0.12` to `0.06` (`speed 0.35`), turning the rubber S-waves into subtle creepy plaster tremor while keeping doorways straight.

2. **Rhythmic bright milky vertical-smear flashes (`00:01` and `00:07`, every `6.0 s`) interrupt the dim hallway.**
   - *Kind:* **Settings** (`brightness-alteration`, `visual-haze`, `visual-acuity-suppression`).
   - *Why it happens:* `dph-datura-3` keeps video 1's daylight overexposure burst waves (`brightness` `+0.59/+0.29` stops, bright `visual-haze` `lightness 0.72` pulsing to `0.08`, and vertical blur `0.013` at `across 0.08`). On a dark hallway, those waves suddenly wash the room in bright vertical-streaked fog for `1..1.5 s` and snap back dark. Neither video 12 nor video 4 has periodic bright vertical glare bursts: both stay continuously dim and smoky (`meanY 0.08..0.11` in video 12), with mild round softness and slow gloom dips.
   - *What mends it:* Remove the bright `6.0 s`/`3.0 s` glare waves; set `brightness-alteration` to a dim steady base (`-0.25` at `0.35`, `-0.55` at `1.0`) with a slow subtle gloom swell (`period 8.0`, `depth 0.12`); replace the bright `0.72` veil with steady dim smoky `visual-haze` (`lightness 0.25`, `density 0.04..0.14`); and replace the vertical streak bursts with gentle steady round `visual-acuity-suppression` (`blur 0.0015..0.0035`, `across 1.0`, `place -0.4`).

3. **Heavy uniform salt-and-pepper TV snow (`visual-noise` `amount 0.14`) in place of slow-rolling dark smoke clouds and added dark orbs / shadows.**
   - *Kind:* **Settings** (`visual-noise` `amount`, `size`, `colour`) plus **change to a built effect** (scrolling smoke in `visual-haze`/`dark-edge`) and **new effect** (`shadow-orbs` / non-face added figures).
   - *Why it happens:* At `amount 0.14`, `visual-noise` coats the entire hallway evenly in crisp bright television static. Video 4 uses a slow-rolling 10-second dark border smoke cloud over much fainter grain, and video 12 has almost no pixel grain (`dY_std = 0.0025`, measured in reply 032) and relies instead on rolling pale floor mist plus sudden bursts of 5 to 8 soft black floating orbs (`0.04..0.14 H`).
   - *What mends it:* Lower `visual-noise` peak `amount` from `0.14` to `0.055` (`size 0.003`, `colour 0.45`) and deepen `dark-edge` (`darkness 0.65`, `reach 0.65`) as settings; add scrolling fractal smoke to `visual-haze`/`dark-edge` and a new `shadow-orbs` effect to close the gap with videos 4 and 12.

### Verdict on the two new effects in `dph-datura-3.json`
- Neither `colour-shifting` nor `environmental-patterning` is used in `dph-datura-3.json`, which matches videos 4 and 12 (neither reference shifts hues or draws surface contour ridges).

### Kept copy (`dph-datura-4.json`)
- **Kept** (will be committed to build branch `gm-033-tuned-drafts` with a `docs/drafts/README.md` row): `dph-datura-4.json` applies the setting-only fixes above (`drifting` `amount 0.005`, `size 0.06`, `speed 0.35`; dim steady `brightness-alteration` `-0.55` with slow `8 s` `0.12` wave; dim smoky `visual-haze` `lightness 0.25`, `density 0.14`; mild round `visual-acuity-suppression` `blur 0.0035`, `across 1.0`; steady `colour-suppression` `0.75`; `dark-edge` `0.65`; `visual-noise` `amount 0.055`, `size 0.003`, `colour 0.45`). Watching `dph-datura-4` at `0.6` and `1.0` removes the swimming-pool doorway wiggle, eliminates the jarring daylight vertical-smear flashes, and replaces blinding TV snow with subtle dark-room gloom at `1.0` flash a second worst block (`0.0` whole frame).

