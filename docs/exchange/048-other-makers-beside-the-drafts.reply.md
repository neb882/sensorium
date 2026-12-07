# Reply 048: other makers' replications beside the drafts

**Date:** 2026-12-06.
**Note:** Parts are pushed one at a time in the order set by `QUEUE.md`. Local reference downloads are kept in `out/gm-048/` (not committed). Part A is below; Parts B through E follow.

---

## Part A: the low and middle of the slider, LSD and psilocybin

- **Works watched and listened to:**
  1. Phosform, `"Initial come up. Melting / drooping / dread (LSD)"`, <https://youtu.be/1AUI433EOzM>. **Measured length:** `38.96 s` (`0:39`). **Seen and heard at `0:20`:** Looking steadily at a sunlit brown horizontal-slat wooden garden fence backed by golden backlit trees, the dark wooden fence slats slowly sag and droop downward (`~1` to `2.5%` vertical displacement) while the vertical concrete posts and bright golden sun glare stay crisp and straight; audio is quiet outdoor street/wind ambience with a low, uneasy muffled hum.
  2. LOKA, `"heaven on earth"`, <https://www.youtube.com/watch?v=WCIr97yOzOs>. **Measured length:** `92.97 s` (`1:33`). **Seen and heard at `0:20`:** Immediately after a `0.20 s` blink (`0:19.4` to `0:19.6`), the viewer looks down at a bare brown mud-and-grass patch that opens nearly clean (`~5` to `10%` shimmer) before dense oily swirling curls begin building across the soil over the next three seconds; audio carries reverberant echoing birdsong, flanging outdoor breeze, and a deep rhythmic human inhale/exhale breath.
- **Comparison against outside-search descriptions (`docs/research/outside-searches/gemini-chat.md`):**
  - Phosform (`1AUI433EOzM`): **As described** on micro-contrast, localized downward drooping on grass and wooden fence slats, zero fractals, and natural colour/hue. Measured addition: the droop cycles slowly (`~6` to `8 s`) and drops away completely during camera pans (`0:12` to `0:14`, `0:32` to `0:36`).
  - LOKA (`WCIr97yOzOs`): **As described** on texture-masked oily curl-flow over asphalt, dirt, woodpile, bark, and grass, clean sky preservation, natural hues with stronger saturation, and synchronized echoing birdsong plus deep breathing. Measured additions: there are **four** eyelid closures (`7.7 s`, `19.4 s`, `63.4 s`, and a `2.20 s` eyes-closed hold at `90.2` to `92.4 s` showing dim symmetrical dark-ground closed-eye filigree), plus two brief translucent bilateral mirror-ghost flashes (`0:28` to `0:29` over grass and `1:05` to `1:06` over the tree trunk).
- **Drafts drawn beside them:** `origin/main` (`0ac5359`) `web/profiles/psilocybin-draft.json` and `web/profiles/lsd-draft.json` rendered at `0.15`, `0.3`, `0.5`, and `0.75` over `moss.png` and `forest.png` (from `tools/scenes.py` and `tools/fx48_look.mjs`).

### A.1. Nearest slider positions and differences

- **Phosform (`1AUI433EOzM`) beside the drafts:**
  - **Nearest position:** **`0.15`** on `lsd-draft` and **`0.15` to `0.20`** on `psilocybin-draft`. By `0.3`, both drafts are noticeably busier and more altered than Phosform's come-up.
  - **What the drafts show there that Phosform does not:** Even at `0.15`, `lsd-draft` already applies `environmental-patterning` (`depth 0.115`), `colour-enhancement` (`vividness 0.34`), and `colour-shifting` (`0.014`), tinting `forest`'s overcast sky cyan; `psilocybin-draft` at `0.15` to `0.3` adds early cyan sky lift (`stops 0.08` to `0.14`, `vividness 0.34` to `0.62`, `colour-shifting 0.013` to `0.02`), blurry `texture-liquidation` (`0.26` by `0.3`), `stepped-copies`, and faint rosettes. Phosform has none of these.
  - **What Phosform shows that the drafts do not:** Crisp, gravity-pulled **localized downward drooping/sagging** restricted strictly to dark wooden fence slats and grass blades while adjacent straight concrete posts and background structures stay completely rigid.
- **LOKA (`WCIr97yOzOs`) beside the drafts:**
  - **Nearest position:** **Split by gaze state.** While the camera is moving, LOKA sits near **`0.15` to `0.25`** on `lsd-draft` and **`0.25` to `0.30`** on `psilocybin-draft`. At peak gaze-rest (full swirling curls on wet asphalt, dirt, woodpile, roots, and bark), LOKA's textured-surface density sits near **`0.50` to `0.65`** on `lsd-draft` and **`0.55` to `0.70`** on `psilocybin-draft`.
  - **What the drafts show at `0.5` to `0.75` that LOKA does not:** Heavy red-cyan `chromatic-aberration` across `moss` and `forest` (`lsd-draft`), cyan hue-shift and faint artifacts leaking into the overcast sky (`forest 0.5` and `0.75` on both drafts), soft blurry smearing from `texture-liquidation` (`psilocybin-draft` `0.60` to `0.68`), and constant non-resting intensity while moving.
  - **What LOKA shows that the drafts do not:** Gaze-rest accumulation and motion/blink reset, razor-sharp painterly flow-curls that follow the grain of wood, bark, and cracks without blurring them, spotless bright sky right beside dense curling foliage (`1:26` to `1:30`), and picture swells coupled tightly to audible breathing and flanging ambience.

### A.2. Speed (measured swell periods)

- **Phosform (`1AUI433EOzM`):** **`~6` to `8 s`** per slow downward droop/breathing swell (measured visually across the steady fence gaze `0:14` to `0:32`).
- **LOKA (`WCIr97yOzOs`):** **`~4.5` to `6.0 s`** per swell (mean **`~5.3 s`** across 15 audible/visual breath cycles from `0:11` to `1:26`).
- **`origin/main` `psilocybin-draft`:** **`4.3 s`** wave period across `drifting`, `symmetrical-texture-repetition`, `stepped-copies`, `chromatic-aberration`, and `colour-enhancement` (`drifting.speed = 0.15`, `environmental-patterning.speed = 0.15`), slightly brisker than LOKA (`~5.3 s`) and about `1.6x` faster than Phosform.
- **`origin/main` `lsd-draft`:** **`2.1 s` to `2.4 s`** wave period (`drifting` and `symmetrical-texture-repetition` at `period = 2.4 s`, `brightness-alteration` and `colour-enhancement` at `period = 2.1 s`, `drifting.speed = 0.25`), **`2.2x` to `2.5x` faster than LOKA and `3x` faster than Phosform.** Proposal: slowing `lsd-draft`'s wave periods toward `4.5` to `6.0 s` (and `psilocybin-draft` toward `5.0` to `6.5 s`) directly addresses viewers' commonest complaint that replications pulse too fast.

### A.3. What is left alone

- **Phosform (`1AUI433EOzM`):** Vertical concrete fence posts, distant white house and conservatory roof, bright golden sun flare, garden chairs, patio pots, and the natural hues of grass and brown wood are left untouched; motion stays on textured grass and wooden fence planks.
- **LOKA (`WCIr97yOzOs`):** Overcast white sky between tree branches (`0:08`, `1:04` to `1:09`, `1:24` to `1:30`), smooth paved road edge while moving, passing car (`0:30`), yellow log-splitter (`0:12` to `0:15`), and the natural hues of grass, dirt, grey wet asphalt, and split golden wood are left alone; dense curls stick strictly to high-detail organic textures.
- **Drafts (`origin/main` `0ac5359`):** Do **not** leave the same things alone. On `forest.png` at `0.3` to `0.75`, both drafts push the grey overcast sky toward cyan-bright, low `texture` gating (`0.3` to `0.4`) lets faint fringes and pattern noise reach bare sky and thin tree silhouettes, and `drifting` bends straight architectural or rigid boundaries uniformly across the frame.

### A.4. Measured gaze-rest buildup, blink fallback, and camera-move fallback in LOKA (`WCIr97yOzOs`)

Measured from `10 fps` mean luminance and frame-difference traces plus `2 fps` inspection strips across all five gaze-rest stops and all four eyelid closures:

| Event | Timestamp | Measured behaviour |
|---|---|---|
| Gaze rest 1 (wet asphalt) | `1.5` to `5.5 s` | Gaze settles `1.5` to `2.0 s`; curls hit full `100%` peak by `4.0` to `4.5 s` (**`2.5` to `3.0 s` rest to full**) |
| Camera move 1 (tilt up off asphalt) | `5.5` to `7.0 s` | Curls fall back **`~80` to `90%`** smoothly over **`1.0` to `1.5 s`** back to a light moving baseline (`~10` to `15%`) |
| Blink 1 | `7.7` to `8.0 s` (`0.30 s`, min luma `2.3` at `7.8 s`) | Reopens onto upright driveway nearly clean (`~5` to `10%` baseline) |
| Blink 2 | `19.4` to `19.6 s` (`0.20 s`, min luma `2.3` at `19.4 s`) | Reopens onto mud/grass patch cleanly reset (`~5` to `10%` shimmer) |
| Gaze rest 2 (mud and grass) | `20.5` to `25.5 s` | Gaze settles `20.5` to `21.0 s`; curls reach full peak by `24.5` to `25.5 s` (**`3.5` to `4.5 s` rest to full**) |
| Camera move 2 (pull back off mud) | `26.0` to `27.5 s` | Curls fall back **`~80` to `90%`** smoothly over **`1.0` to `1.5 s`** |
| Gaze rest 3 (cut woodpile ends) | `42.5` to `48.0 s` | Gaze settles `42.5 s`; curls reach full melting peak by `46.5` to `48.0 s` (**`3.5` to `4.5 s` rest to full**) |
| Camera move 3 (pan off woodpile) | `48.5` to `50.5 s` | Curls fall back **`~85` to `95%`** smoothly over **`1.2` to `1.5 s`** |
| Gaze rest 4 + Blink 3 (tree trunk) | `60.5` to `64.0 s`; blink `63.4` to `63.7 s` (`0.30 s`, min luma `2.2` at `63.5 s`) | Bark curls build over `~2.5` to `3.0 s` to `~70%`; across the **`0.30 s` blink**, curls drop immediately by **`~50` to `60%`** (reopening at `~25` to `35%` residual waviness rather than `0%`) |
| Gaze rest 5 (tree roots) | `74.0` to `77.0 s` | Gaze settles `74.0 s`; dense oily curls hit full peak by `76.5` to `77.0 s` (**`2.5` to `3.0 s` rest to full**) |
| Camera move 4 (tilt up trunk) | `77.5` to `79.0 s` | Curls fall back **`~75` to `85%`** smoothly over **`1.0` to `1.5 s`** while gliding up the trunk |
| Gaze rest 6 (upper trunk & canopy) | `84.5` to `89.5 s` | Gaze settles `84.5` to `85.0 s`; dense bark/leaf curls hit full peak by `88.5` to `89.5 s` (**`3.5` to `4.5 s` rest to full**) while overcast sky stays clean white |
| Long blink 4 (eyes closed) | `90.2` to `92.4 s` (`2.20 s`) | Dark closed-eye filigree (`~15` to `20%` bright on black); reopens at `92.4 s` reset by **`~90%`** to clean driveway |

- **Takeaway for builders (`FX-51`):**
  - **Rest to full:** **`2.5` to `4.5 s`** (median **`~3.5 s`**), beginning to climb within `~0.5 s` of the view settling.
  - **Fallback depth:** A sustained **camera move** drops built-up patterning by **`~75` to `90%`** (leaving a `~10` to `20%` moving floor of subtle breathing and saturation, never flat `0%`); a **short blink (`0.2` to `0.3 s`)** while still looking at the same spot drops it by **`~50` to `70%`** (leaving `~25` to `35%` residual texture shimmer); a **long closure (`~2 s`)** resets **`~90%`**.
  - **Fallback duration:** A **camera move** decays smoothly over **`1.0` to `1.5 s`**; a **blink** resets **instantly during the `0.2` to `0.3 s` closure** with no slow post-opening tail.
  - **Camera move vs blink:** Same general reset-and-rebuild cycle, different shape: camera movement decays more smoothly (`1.0` to `1.5 s`) and slightly deeper (`75` to `90%`) for as long as motion continues, while a quick blink snaps down instantly during lid closure and leaves a slightly higher residual floor (`25` to `35%`) if the eye stays on the same target.
