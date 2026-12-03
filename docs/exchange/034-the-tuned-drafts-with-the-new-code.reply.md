# Reply 034: the tuned drafts with the new code changes

**Answered:** 2026-12-02 (complete: all three drafts rendered at intensity 1.0 and evaluated beside their references). **Clips used:** the same two original 8-second 640 by 360 moving clips at 15 frames a second from reply 033 (`outdoor_walk.mp4` for `lsd-8` and `psilocybin-7`, input worst block `1.5` flashes a second from `0.00 s`, whole frame `0.0`; `dim_room.mp4` for `dph-datura-5`, input worst block `<= 1.0` flash a second, whole frame `0.0`), rendered at intensity `1.0` with `--seed 0`. No tuned copies were made. Nothing here says whether any render or reference resembles what a person sees, and no substance amounts are given.

---

## 1. `lsd-8.json` beside videos 8 (Phosform) and 14 (DonnyDynamic)

### Flash count (`outdoor_walk.mp4`, intensity 1.0, seed 0)
- Worst block: `1.5` flashes a second (from `0.00 s`); whole frame: `0.0` (input `1.5`, limit `3`).

### Did the new code changes do what reply 033 asked?
- **`environmental-patterning` `texture` (`1.0`) and `ceiling` (`0.8`) (FX-24):** Yes; the empty sky, pale clouds, and treeline silhouette are completely free of the neon contour halos that appeared in `lsd-5`.
- **`colour-shifting` `tint` highlight roll-off (FX-24):** Yes; the round pink and yellow polka-dot orbs in the bright sky are completely gone at `00:00`.
- **`colour-shifting` `march` (`9.2 deg/s`) (FX-24):** Yes, it smoothly rotates hues across the whole frame at video 14's measured rate, though on a blue-sky shot it rotates the pale blue sky into pink within `4..7 s`.
- **`chromatic-aberration` `clear` (`0.33`) (FX-21):** Yes; the central footpath and middle stone wall stay crisp with zero colour fringing while bold outer fringes appear cleanly toward the edges.

### Three differences an eagle-eyed person sees first (most visible first)

1. **The pale blue sky turns bright cotton-candy pink by `00:04..00:07` as `colour-shifting` `march` (`9.2 deg/s`) rotates sky blue alongside the grass.**
   - *Kind:* **Change to a built effect** (`colour-shifting`: optional highlight roll-off on `march`, just like `tint` has, so bright blue sky can stay neutral when desired) plus **setting** (`march` set to `0` for video 8's selective ground-only look, or slowed to `3..5 deg/s` so an 8-second clip does not push sky all the way into pink).
   - *Why it stands out:* Video 8 keeps its blue-white sky untouched throughout (`01:17` sky stays natural blue-white), and video 14's sky only avoids turning pink because video 14's overcast sky is clipped to pure white (`zero` saturation). On a normal blue-sky outdoor walk, `march 9.2` shifts the entire upper half of the frame magenta-pink while grass turns mint-cyan.

2. **The stone wall's `environmental-patterning` ridges (`depth 0.22`) are now too faint to read beside video 8's crisp embossed stone contours (`00:32..00:51`).**
   - *Kind:* **Settings** (`environmental-patterning`: raise `depth` from `0.22` back up to `0.38..0.45`, lower `bands` from `16` to `12..14`, raise `radius` slightly to `0.008`, and `tint` to `0.35`).
   - *Why it stands out:* `depth 0.22` was pulled down in reply 033 solely to suppress sky halos before FX-24 existed. Now that `texture 1.0` and `ceiling 0.8` cleanly protect the sky, `depth` can safely return near video 8's prominence so the wavy ridges actually show on the weathered stones.

3. **Outer chromatic fringes look slightly harsh and diagonal across the foreground stones (`spread 0.02`, `outward 0.8`), and `lsd-8` still lacks video 14's broad horizontal wave drift and discrete stepped trail copies.**
   - *Kind:* **Settings** (`chromatic-aberration`: lower `outward` from `0.8` to `0.35..0.50` with `angle 0.0` and `spread 0.015..0.018` to match video 8's horizontal-dominant shift; turn on built `tracers` `copies 3` from FX-20 and `drifting` `breathe 0.4..0.6` from FX-19) plus **change to a built effect** (a broad horizontal `Wave Warp` mode in `drifting` for video 14's undulating horizon).

---

## 2. `dph-datura-5.json` beside videos 12 (FEETMAN100) and 4 (Stas Constantine)

### Flash count (`dim_room.mp4`, intensity 1.0, seed 0)
- Worst block: `1.0` flash a second (from `2.20 s`); whole frame: `0.0` (limit `3`).

### Did the new code changes do what reply 033 asked?
- **`external-hallucination` (FX-22):** Yes; distinct dark shapes bloom in bursts across the left wall (`00:00..00:01`) and near the staircase (`00:05..00:06`), drift across the hallway, and fade away cleanly in `~2.5 s`, giving the render the missing deliriant added-shape layer from videos 12 and 4.
- **`visual-haze` `patchy` (`1.0`) and `rise` (`0.04`) (FX-23):** Yes; soft smoky banks now drift slowly upward across the dark doorway and floor rather than coating the room in a flat static veil.
- **`visual-noise` `patchy` (`0.7`) (FX-23):** Yes; faint chromatic grain sits gently in drifting patches instead of uniform television static.

### Three differences an eagle-eyed person sees first (most visible first)

1. **The `external-hallucination` dark shapes look slightly sharp-rimmed and stencil-like on the lit plaster wall (`00:00..00:01`), whereas video 12's dark orbs are deeper-feathered, cloudier black smoke puffs.**
   - *Kind:* **Change to a built effect** (`external-hallucination`: wider, softer Gaussian feathering so the blob rims melt smoothly into shadows instead of reading like dark grey splats) plus **settings** (`darkness 0.75..0.85`, `size 0.14..0.18`, and `every` raised from `6.0` to `10..14 s` so bursts feel eerie and sparse rather than rhythmic).
   - *Why it stands out:* On the pale left wall at `00:00.4`, four to five overlapping grey-black blotches (`0.06..0.14 H`) show clearly defined scalloped rims, whereas video 12's bursts (`00:13..00:17`, `00:44..00:47`) have pitch-black cores surrounded by wide smoky halos.

2. **A faint fine serrated wobble still runs down the vertical doorway jamb (`drifting` `amount 0.005`, `size 0.06`, visible on the central doorway's right frame at `00:04..00:07`), whereas video 4 keeps vertical walls straight and video 12 confines its swirl to localized ceiling and stair patches.**
   - *Kind:* **Settings** (`drifting`: trim `amount` from `0.005` to `0.0025..0.003` or widen `size` to `0.10` and slow `speed` to `0.25`) or **change to a built effect** (localized patch masking / radial ripple mode on `drifting` for video 12's staircase ripples and swirling ceiling).

3. **The rising `visual-haze` bank reads as a very broad, faint uniform mist over the doorway (`lightness 0.25`, `rise 0.04`) rather than video 12's wispy pale floor mist or video 4's darker, swirling turbulent border smoke.**
   - *Kind:* **Change to a built effect** (`visual-haze`: finer turbulent smoke wisps and optional bottom-floor or outer-border placement) plus **settings** (`rise` raised from `0.04` to `0.06..0.08` so the upward motion is unmistakable within a few seconds, and `lightness 0.35..0.45` if targeting video 12's pale floor mist).

---

## 3. `psilocybin-7.json` beside video 13 (`SHROOMS`, voidmanbg)

### Flash count (`outdoor_walk.mp4`, intensity 1.0, seed 0)
- Worst block: `1.5` flashes a second (from `0.00 s`); whole frame: `0.0` (input `1.5`, limit `3`).

### Did the new code changes do what reply 033 asked?
- **`chromatic-aberration` `clear` (`0.33`) and `stepped-copies` `clear` (`0.33`) (FX-21):** Yes; the central footpath, distant stone wall, and middle trees stay razor-crisp throughout the `4.3 s` cycle while the outer edges carry all the gentle radial swell and faint colour separation.

### Three differences an eagle-eyed person sees first (most visible first)

1. **Photographic micro-detail stays sharp (`visual-acuity-enhancement 0.35`) where video 13 (`SHROOMS`) smooths leaves and bark into a glossy oily painterly surface with soft dark contour halos.**
   - *Kind:* **New effect** (light bilateral / oily painterly smoothing, shared with video 16) plus **setting** (drop `visual-acuity-enhancement` from `0.35` down to `0.0..0.10` when matching video 13's smooth look).

2. **Very subtle overall change during the `4.3 s` troughs (`00:02..00:03`, `00:06..00:07`), where `psilocybin-7` at intensity `1.0` reads almost unaltered beside video 13's continuous golden warmth and organic canopy breathing.**
   - *Kind:* **Settings** (raise `colour-enhancement` peak `vividness` from `0.45` to `0.55..0.65`, nudge `colour-shifting` `amount` from `0.10` to `0.14..0.16` at `speed 0.10`, enable built `drifting` `breathe 0.5..0.7` from FX-19 with wider `reach 0.75..0.85` so the whole canopy breathes gently rather than only the outer border, and turn on built `tracers` `copies 3` from FX-20).

3. **Outer radial `stepped-copies` streaks (`00:00`, `00:04`, `00:05` across the outer left stone wall and upper-right tree) still add periodic outward ray-smear pulsing inherited from video 1 rather than video 13 (`SHROOMS` has no radial ray smearing).**
   - *Kind:* **Settings** (if tuning specifically to video 13, set `stepped-copies` `reach` to `0.0` and `chromatic-aberration` `spread` to `0.002`; if keeping a combined video 1 and video 13 psilocybin look, the current `reach 0.025` with `clear 0.33` is already a clean, unobtrusive middle ground).


