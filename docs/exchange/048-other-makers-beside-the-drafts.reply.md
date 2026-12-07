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

---

## Part B: opening the eyes

- **Works watched and listened to:**
  1. LOKA, `"Entropy (Open/Close eyed visuals + Auditory Hallucinations)"`, long cut, <https://www.youtube.com/watch?v=KG2BKayo1nQ>. **Measured length:** `124.06 s` (`2:04`, four identical `31.0 s` seamless loops). **Seen and heard at `0:20`:** Looking closely at a weathered wooden log resting on green grass (`0:19.5` to `0:20.5`), fine curling woodgrain ripples and bright iridescent filaments hug the outer edges of the frame just as a deep resonant synth swell rises (`+10.8 dB`) over echoing birdsong, right before the eyelids shut at `0:20.5`.
  2. Oracle Emissary, `"Memories from Metocin"`, <https://www.youtube.com/watch?v=QmEEU0CyRqo>. **Measured length:** `26.35 s` (`0:26`). **Seen and heard at `0:20`:** Six seconds after the eyes closed (`0:13.8`), the screen is near-black (`mean luma ~2.9 / 255`) filled with fine, symmetrical, slowly morphing neon-edged geometric tendrils radiating from a dark central octagon, while the sunlit waterfall splash and processed birdsong continue unchanged in the background.
- **Comparison against outside-search descriptions (`docs/research/outside-searches/gemini-chat.md`):**
  - LOKA (`KG2BKayo1nQ`): **As described** on focal woodgrain drift, peripheral iridescent edge filaments, dark-ground layered symmetrical CEV, and synchronized audio switch. Measured correction/precision: the long YouTube cut is four `31.0 s` loops; on opening (`27.7` to `27.9 s`), LOKA does **not** hold the CEV pattern over the sunlit log (which is why a Reddit commenter asked for that), but instead applies an anatomical horizontal eyelid-slit wipe followed by a **`~2.0` to `2.2 s`** bright light-adaptation glare that settles back to crisp contrast while the woodgrain starts clean and rebuilds.
  - Oracle Emissary (`QmEEU0CyRqo`): **As described** on the sunlit mossy waterfall turning dark; measured clarification: the eyes **never reopen** in this `26.35 s` clip (closed from `13.8 s` through the end at `26.35 s`).

### B.1. How the closed-eye picture begins and leaves (measured at `10 fps`)

- **LOKA, `"Entropy"` (`KG2BKayo1nQ`, first loop `0:00` to `0:31`, repeating identically at `0:31`, `1:02`, `1:33`):**
  - **Closing (`20.5` to `20.6 s`, `~0.10` to `0.15 s` lid drop):** Drops abruptly from sunlit log (`luma 95.1` at `20.5 s`) into a warm reddish-brown backlit eyelid tone (`luma 29.9` at `20.6 s`) with faint symmetrical CEV geometry **already dimly visible on the first closed frame**. Over the next **`~1.5` to `2.0 s`** (`20.6` to `22.2 s`), the warm backlit tone darkens (`luma 29.9` down to `16.9`) as the crisp layered kaleidoscope emerges and then swells to its brightest symmetrical bloom (`luma 51.0` at `27.0 s`).
  - **Opening (`27.7` to `27.9 s`, `~0.15` to `0.20 s` eyelid-slit wipe, followed by `~2.0` to `2.2 s` light adaptation):** At `27.7 s`, an almond-shaped horizontal eyelid slit opens across the middle of the CEV, revealing the log while the top and bottom borders still hold the CEV. By `27.9 s` the lids are fully open and **no CEV geometry remains overlaid on the scene**; instead the scene flashes slightly bright and washed out (`luma 121.2` at `27.9` to `28.0 s` vs baseline `96.7`) and smoothly adapts back to normal contrast and sharpness over **`~2.0` to `2.2 s`** (`27.9` to `30.0 s`), with the log's woodgrain curls temporarily reset before rebuilding.
- **Oracle Emissary, `"Memories from Metocin"` (`QmEEU0CyRqo`):**
  - **Closing (`13.6` to `13.9 s`, `~0.25` to `0.30 s` fast fade):** Cross-fades smoothly and rapidly from the mossy waterfall (`luma 72.2` at `13.6 s`, `68.6` at `13.7 s`, `15.9` at `13.8 s`) into near-black (`luma 2.6` at `13.9 s`) where faint dark-ground geometric beams are already visible immediately at `13.9 s`, brightening slightly over `~1.5 s` (`luma 3.2` by `15.4 s`).
  - **Opening:** None (remains closed through `26.35 s`).

### B.2. What the sound does at each change

- **LOKA (`KG2BKayo1nQ`):**
  - **Pre-close build (`16.5` to `20.5 s`):** A deep low-mid resonant synth swell rises underneath the echoing birdsong (`-27.7 dBFS` open ambience up to `-16.9 dBFS` across the close).
  - **While closed (`20.6` to `27.7 s`):** Sound shifts cleanly to a lush, reverberant, bass-heavy synth pad (`-15.5 dBFS`, `+12.2 dB` louder than open-eye ambience; low-band share rises from `0.68` to `0.87`, high-band birdsong drops from `0.07` to `0.02`).
  - **On opening (`27.7` to `30.2 s`):** The reverberant pad does not hard-cut; it decays smoothly over **`~2.0` to `2.5 s`** (`-15.5 dBFS` through `-22.5 dBFS` back to `-27.7 dBFS`) while echoing birdsong and outdoor breeze cross-fade back in.
- **Oracle Emissary (`QmEEU0CyRqo`):**
  - **Across closing (`13.6` to `13.9 s`) and while closed (`14.0` to `26.35 s`):** The real waterfall splash and processed birdsong continue essentially unchanged (`-32.0 dBFS` open, `lo=0.34 mid=0.45 hi=0.20` vs `-30.9 dBFS` closed, `lo=0.32 mid=0.46 hi=0.23`).

### B.3. Beside the page's `"Close your eyes"` button on the LSD draft at `0.75` (`origin/main` `0ac5359`)

Inspected `web/app.js` (`EYES_RAMP = 0.25 s`, `eyesState`), `web/lib/render.js` (`buttonWeight`, `closedPicture`, `MIX`), and `web/profiles/lsd-draft.json` (`closed.light = 0.012` to `0.03`, `closed.arrive = 0.8 s`):

1. **Flat fade vs anatomical lid & backlit warmth:** The page fades uniformly across the whole rectangle over `0.25 s` to flat dark neutral grey (`0.0255` sRGB at `0.75`), with no horizontal eyelid-slit wipe and no warm reddish-brown backlit adaptation (`~1.5 s` in LOKA).
2. **Pause before closed-eye picture begins:** Because `since` stays `0` until `p` reaches `1` (`0.25 s`) and then eases in over `arrive = 0.8 s`, the visitor sees a brief flat dark pause before geometry appears. In both LOKA and Oracle Emissary, faint dark-ground geometry is already visible the instant the lids close (`0.15` to `0.25 s`) and grows in richness over `1.5` to `2.0 s`.
3. **Abrupt `0.25 s` exit on opening (relevance to `WB-50`):** Releasing `"Close your eyes"` ramps both the dark field and the closed-eye picture linearly to `0` in `0.25 s` and snaps back to full open-eye intensity. Adding `WB-50`'s `1.5 s` shadow-weighted `linger` (closely matching LOKA's `~2.0 s` post-opening recovery window, especially if paired with a brief open-eye reset via `FX-51` and optional soft bright light-adaptation glare) removes that abrupt snap without washing out bright skies.
4. **Audio invariance:** The page's button makes no change to sound (matching Oracle Emissary's continuous scene audio, differing from LOKA's `+12 dB` reverberant low-mid closed-eye swell and `~2.0` to `2.5 s` decay on opening).

---

## Part C: deliriant rooms

- **Works watched and listened to (local downloads in `out/gm-048/`, not committed):**
  1. FEETMAN100, `"My Eyes Deceive Me"`, <https://www.youtube.com/watch?v=LdUoONhLQ7w>. **Measured length:** `29.79 s` (`0:30`). **Seen and heard at `0:20`:** Looking across a dim, brownish-grey living room with a brown leather sofa, ceiling fan, TV, and kitchen bar behind, dark vignetting and smoky patches soften the room edges while the ceiling fan's dark shadows sit stretched across the upper-left ceiling and faint micro-jitters twitch the wicker ottoman and TV edges; audio carries muffled, choppy, low-mid conversational voice fragments murmuring steadily over quiet room noise.
  2. FEETMAN100, one-minute dark stairwell deliriant replication, <https://www.youtube.com/watch?v=f_9hQKKnySI>. **Measured length:** `60.42 s` (`1:00`). **Seen and heard at `0:20`:** Inside a dim sepia-brown grungy stairwell with an ornate white railing on the right, dark doorway on the left, and hazy yellow light at the top of the stairs, smoky dark blotches drift across the doorway and steps while tiny erratic shadow flecks skitter across the lower floor; audio at `0:20` carries a loud, heavy, anxious lub-dub heartbeat (`~70 BPM` at that second) pounding steadily beneath a piercing high tinnitus whine.
- **Comparison against outside-search descriptions (`docs/research/outside-searches/gemini-chat.md`):** Both works hold **as described** on dingy desaturated room tone, long fan shadows, erratic micro-twitches, smoky blotches, muffled voices, piercing tinnitus, and prominent heartbeat. Measured refinements below give exact rates, durations, and levels beside `origin/main` (`0ac5359`) `web/profiles/deliriants-draft.json` rendered at `0.6` and `1.0` over `room.png` and `night.png`, plus `deliriants-draft.json` sound rendered at `1.0` over a `30 s` `-42 dBFS` quiet room-tone bed.

### C.1. Shadows that grow long and small twitches (and nearest existing draft effects)

- **Long shadows:**
  - In `LdUoONhLQ7w`: the ceiling fan's dark radial shadows slowly lengthen and darken across the upper-left ceiling over **`~10` to `15 s`** (`0:02` to `0:16`, local ceiling-shadow luminance dropping from `82.7` to `77.4`, stretching outward by **`~0.10` to `0.16`** of frame height), retract smoothly over **`~2` to `4 s`** (`0:16` to `0:18`, luma back to `83.4`), and begin lengthening again toward `0:28`. This lines up closely with `FX-52`'s proposed `grow = 14 s`, `reach = 0.18`, `retract = 3 s`.
  - In `f_9hQKKnySI`: dark smoky shadow masses both creep across the left doorway and lower stairs (`~4` to `8 s` swells) and surge darkly on loud bang jolts (`0:09`, `0:24`, `0:30`, `0:41`, `0:50`).
  - **Nearest existing effect in `deliriants-draft`:** `visual-haze` (`lightness 0.08`, `patchy 1.0`, `rise -0.02`, roaming dark brown-black smudges over `room 0.6` and `1.0`) and `apparitions` (standing dark figure). Neither stretches an existing cast shadow outward along one direction.
- **Small twitches of ordinary things:**
  - In `LdUoONhLQ7w`: individual room objects (wicker ottoman, TV stand edges, hanging pendant lights, sofa corner, left wall frames) snap briefly by **`~0.005` to `0.015`** of frame height for **`~0.10` to `0.25 s`** (`2` to `6` frames) with abrupt onset and return. Localized `15 fps` block-difference spikes cluster irregularly (`1.53 s`, `2.73` to `3.87 s`, `5.93 s`, `8.47 s`, `12.67 s`, `14.67` to `14.93 s`, `16.20 s`), about **`1` twitch burst every `2.5` to `4.0 s`** (slightly more frequent than `FX-52`'s guessed `every = 6 s`, while `size = 0.12`, `far = 0.012`, `2` to `4` frames without easing matches well).
  - In `f_9hQKKnySI`: the white railing and doorway frame give abrupt `0.1` to `0.2 s` micro-jolts synchronized with the loud reverberant bangs (`0:03`, `0:09`, `0:24`, `0:30`, `0:37`, `0:41`, `0:50`, `0:55`), alongside small skittering floor flecks.
  - **Nearest existing effect in `deliriants-draft`:** `drifting` (`amount 0.008` to `0.012`) bends room edges continuously and smoothly rather than snapping abruptly; `apparitions` enters abruptly but draws new translucent silhouettes rather than twitching real objects.

### C.2. The voices: two references vs `origin/main` `deliriants-draft` at `1.0`

| Metric | `LdUoONhLQ7w` (`"My Eyes Deceive Me"`) | `f_9hQKKnySI` (1-min stairwell) | `origin/main` `deliriants-draft` at `1.0` (over `-42 dBFS` room bed) |
|---|---|---|---|
| **Level vs clip / room** | Active voices `-39.3 dBFS` (**`+0.7 dB`** vs `-40.0 dBFS` clip, **`+9.8 dB`** over `-49.1 dBFS` floor) | Sparse distant murmurs (`~0:38`, `0:47`, `0:53`) buried **`~10` to `15 dB` below** loud `-5.4 dBFS` bangs | Active voices `-34.1 dBFS` isolated (`-34.9 dBFS` in full mix: **`+3.6 dB`** vs `-38.5 dBFS` clip, **`+7.1` to `+7.9 dB`** over `-42 dBFS` room) |
| **Muffledness** | Heavily band-limited low-mid vocal band (`400 Hz` to `2.5 kHz` share `0.15`, `2.5` to `8 kHz` share **`0.03`**); sounds like muted talk from another room, with choppy spliced edges | Heavily muffled and hollow, soaked in stairwell reverb | Nearly identical spectral rolloff (`400 Hz` to `2.5 kHz` share `0.17`, `2.5` to `8 kHz` share **`0.02`**), **but** by ear the synthetic formant bursts carry a slightly hollow/nasal vocoded cadence compared with real human speech snippets |
| **Time someone speaks** | **`~58%`** of the `29.79 s` clip (overlapping bursts with short `0.5` to `2 s` gaps) | **`~10` to `15%`** (brief scattered whispers between bangs and tinnitus) | **`~41%`** of the `30 s` render (`2` to `4 s` bursts with clean `2` to `4 s` pauses between them) |
| **Room placement vs on top** | Mostly sits muted in an adjacent room, though hard edit cuts make a few snippets feel slightly pasted on top | Placed clearly down the reverberant stairwell | Sits noticeably inside a dark echoey room thanks to the trailing `3.0 s` `auditory-distortion` tail (`keep 1`, `damping 0.7`), though the deeper close voice (`near 0.35`, `deep 7`) still occasionally feels slightly nearer the ears than `LdUoONhLQ7w`'s behind-the-wall chatter |

### C.3. The heartbeat in `f_9hQKKnySI`

- **When it comes in:** Enters clearly at **`14.2 s`** (in the tense quiet after the second loud bang), pounds steadily until `18.2 s`, pauses `~1.4 s`, resumes from **`19.6` to `23.8 s`** (interrupted by the `24.1 s` bang), and returns briefly and quieter in lulls around **`34` to `38 s`** and **`50` to `55 s`**.
- **Rate:** **`~76 BPM` mean** (`~1.27 Hz`), fluctuating organically between **`67` and `92 BPM`** (`0.65` to `0.90 s` beat-to-beat with `0.25` to `0.30 s` lub-dub spacing), an anxious, elevated pulse (notice `origin/main`'s `deliriants-draft.json` slows its `heartbeat.rate` down from `55` to `48 BPM` at `1.0`, the opposite direction).
- **Level:** Loud and physical: during the `14` to `23 s` heartbeat passage, RMS measures **`-11.0 dBFS`** (**`-1.3 dB`** against the clip's `-9.6 dBFS` overall level, and **`+20 dB`** above the `-31.0 dBFS` quiet room floor).

---

## Part D: the rising tone on the way into DMT

- **Works listened to and measured (local downloads in `out/gm-048/`, not committed):**
  1. `/u/Hyperactive_Filly`, `"DMT Drone"`, <https://effectindex.com/replications/audio> (`https://dose.wiki/audio/Auditory%20Hallucinations%20-%20DMT%20Drone.mp3`). **Measured length:** `40.06 s` (`0:40`). **Heard at `0:20`:** Audio-only; at `0:20` a rich, shimmering synthetic tone glides smoothly upward past **`908 Hz`** (with strong 3rd harmonic at `2,716 Hz` and faint sideband flutter), loud and steady (`-12.8 dBFS`, `-2.0 dB` under peak).
  2. The Master Beater, `"DMT Carrier Wave and Breakthrough Sound"`, <https://www.youtube.com/watch?v=WfHwN1sFSrM>. **Measured length:** `68.06 s` (`1:08`). **Heard at `0:20`:** Audio-only (static black/title frame); at `0:20` a very high piercing carrier wave sweeping past **`4,822 Hz`** sits over an emerging deep `88 Hz` rumble and a hollow metallic `1,680 Hz` resonance just four seconds before the high carrier drops away into the breakthrough chord.
- **Comparison against outside-search descriptions (`docs/research/outside-searches/gemini-chat.md`):** `"DMT Drone"` holds **as described** (our FFT at `0:20` gives `908 Hz` / `2,716 Hz`, matching their `~891 Hz` / `2,676 Hz`). `WfHwN1sFSrM` was not watched/heard by the outside models; full acoustic measurements follow below.

### D.1. Measured pitch, duration, step shape, beating/buzzing, and ending

| Metric | `"DMT Drone"` (`effectindex.com`, `40.06 s`) | `WfHwN1sFSrM` (`The Master Beater`, `68.06 s`) |
|---|---|---|
| **Start pitch to end pitch** | **`68 Hz`** (`0.0 s`, odd-harmonic synth: `68` / `202` / `336 Hz`) to **`4,186 Hz`** (`C8`, reached at `32.0 s`, held flat `32.0` to `35.5 s`) | Starts silently (`0` to `3.5 s`), fades in at `4.0 s` already high at **`3,460 Hz`** (pure sine-like carrier), rising to **`5,490 Hz`** at `24.0 s` |
| **Duration of rise** | **`32.0 s`** (`0.0` to `32.0 s`) | **`20.0 s`** (`4.0` to `24.0 s`) |
| **Even or stepped** | Completely **even, continuous exponential glide** (`~2.0` octaves every `10.5 s`, no steps) | Completely **even, continuous smooth glide** (no steps; starting at `3,460 Hz` explains the listener's note that the initial tone is pitched too high) |
| **Beating or buzzing** | Yes: odd-harmonic electric buzz (`3x`, `5x`) throughout the lower half, plus **`~2.2` to `2.7 Hz`** pulsing amplitude beat and subtle `~80` to `120 Hz` ring-mod flutter across the climb | The initial `3.46` to `5.49 kHz` rise is clean/pure until `18 s`, where a low `78` to `88 Hz` rattle enters; after `24 s` the breakthrough chord (`1,680 Hz` + `202` / `398` / `492 Hz`) pulses with a rapid **`~97 Hz`** metallic rattle and **`~1.5` to `2.3 Hz`** slow swell |
| **What ends the rise** | At `35.5` to `36.5 s`, the `4,186 Hz` peak **cuts/fades down `-14.4 dB` into soft broadband rushing hiss** (`-25.0 dBFS`, `36.5` to `40.06 s`) with faint `126` to `158 Hz` hum | At **`24.0 s`**, the `5,490 Hz` carrier **drops out cleanly** into a resonant, hollow **metallic/bell-like FM harmonic chord** (`1,680` / `202` / `492` / `2,074 Hz`, `24` to `58 s`) with ringing metallic pings (`28` to `37 s`), fading to silence by `65 s` |
| **Loudness of rise vs clip's own loudest moment** | Loudest `0.5 s` is `-10.8 dBFS` (the `4,186 Hz` top, `32` to `35.5 s`). Throughout the `32 s` climb, level sits at **`-2.2` to `-0.7 dB`** below loudest moment (and `0.0 dB` at plateau); ending hiss sits `-14.4 dB` below peak | Loudest `0.5 s` is `-10.2 dBFS` (`16.0 s`, during the `4,218 Hz` climb). Peak of the rise sits **`-1.1` to `0.0 dB`** against loudest moment; breakthrough chord (`24` to `56 s`) sits **`-3.6` to `-0.7 dB`** below peak |

### D.2. What `origin/main`'s DMT draft (`web/profiles/dmt-draft.json`) has over `0.52` to `0.78`

Over the tunnel and opening light (`0.52` to `0.78` of the slider):

- **`tinnitus.pitch` is already nearly flat:** Its curve (`[[0, 1500], [0.28, 3100], [0.48, 4200], [1, 4400]]`) finishes almost its entire climb **before** the tunnel begins, crawling only from `4,215 Hz` (`0.52`) to `4,315 Hz` (`0.78`), under a quarter-semitone.
- **`tinnitus.whine` is actually falling through the tunnel:** Its curve peaks at `0.48` (`0.90`) and drops steadily through the passage (`0.55` at `0.62`, `0.15` at `0.78`), so no rising carrier wave leads up to the opening light.
- **What plays in its place:** A fixed `118 Hz` harmonic buzz (`tinnitus.drone` climbing `0.48` to `0.95`, `edge 0.58` to `0.75`, `beat 1.4 Hz`), an accelerating `pulse` (`12 Hz` at `0.52` up to `28 Hz` buzz at `0.72`), brief `crackle` (`0.28` at `0.60`), `auditory-distortion` combing (`mix 0.55`), and a `5.5 s` `room` tail (`0` to `0.38`).

### D.3. Proposal in today's sound effects (`sensorium effects --sound`), and what they cannot reach

- **What today's `tinnitus` CAN do right now (proposal for `dmt-draft.json`):** Shift `tinnitus.pitch` and `tinnitus.whine` forward onto the tunnel span (`0.52` to `0.76`) so the whine genuinely climbs across the passage and drops away sharply as the top opens at `0.78`:
  - `tinnitus.pitch`: `[[0, 1000], [0.45, 1100], [0.55, 1600], [0.68, 2800], [0.76, 4200], [1, 4200]]`
  - `tinnitus.whine`: `[[0, 0], [0.25, 0.12], [0.52, 0.45], [0.72, 0.90], [0.78, 0.20], [0.85, 0.08], [1, 0.05]]` (`wobble 25`, `trill 5.0`), paired with `tinnitus.drone` rising at `0.68` to `0.95` on arrival (matching how both `WfHwN1sFSrM` and the passage clips drop the high carrier into a lower resonant hall/chord on breakthrough).
- **What none of today's sound effects can make without code:**
  1. **A multi-octave sweep starting below `1,000 Hz`** (like `"DMT Drone"`'s `68` to `4,186 Hz` glide): `tinnitus.pitch` is clamped to `1,000` to `8,000 Hz` and `tinnitus.hum` to `40` to `160 Hz`, leaving a `160` to `1,000 Hz` gap that no built effect can sweep through. Lowering `tinnitus.pitch`'s minimum to `~120 Hz` (with optional odd-harmonic `edge`) would also let the lower half of the climb read clearly **below** `guard.py`'s `1,250 Hz` high-band filter (`tone_cap` / `held_cap`), keeping high frequencies comfortably safe under the loudness guard while preserving the unmistakable rising sensation.
  2. **The relative loudness of the reference tones (`0` to `-2 dB` of clip peak):** In both works the rising tone is the loudest element in the recording; `tinnitus.whine` is intentionally capped at `-20 dB` under the clip and under half of `guard.py`'s held high-tone cap (a safety boundary that should stay in place).
  3. **The hollow metallic bell/FM breakthrough chord (`WfHwN1sFSrM` `24` to `58 s`):** `tinnitus.drone` generates a harmonic buzz from one fundamental (`40` to `160 Hz`), not inharmonic/metallic resonant chords with struck pings.

---

## Part E: dissociatives (what request 047 part D left open)

- **Works watched and listened to (local downloads in `out/gm-048/`, not committed):**
  1. Stas Constantine, `"Low/Moderate dose Dissociative OEVs Replication Simulation (HD)"`, <https://www.youtube.com/watch?v=bVzzxzR2E_4>. **Measured length:** `120.14 s` (`2:00`). **Seen and heard at `0:20`:** Looking into an empty beige-brick loft room with tall black-mullion windows on the left and overhead dark ceiling pipes, the black window mullions split horizontally into crisp offset double copies (`~2` to `3%` of frame width) as the room sways sluggishly with faint desaturation; audio is a steady, hollow, mechanical mid-low hum (`-32.2 dBFS`, peaks at `26.2 Hz`, `52.4 Hz`, and hollow comb-like resonances at `407` to `572 Hz`).
  2. FEETMAN100, `"Lattice"`, <https://www.youtube.com/watch?v=P0AFnbctLE4>. **Measured length:** `88.47 s` (`1:28`). **Seen and heard at `0:20`:** Inside a dim, blurred, heavily vignetted hotel room with two navy beds, a hand waves across the foreground leaving `4` to `6` soft translucent trailing copies fanned across `~20%` of frame width; audio is a cavernous, reverberant slow synth drone.
- **Comparison against outside-search descriptions (`docs/research/outside-searches/gemini-chat.md`):** Both hold **as described** on diplopia, frame-lag/hand tracers, mild desaturation, steady hollow mechanical hum (measured exact peaks below), and `"Lattice"`'s dark slate-teal 3D closed-eye spaces. Compared beside `origin/main` (`0ac5359`) `web/profiles/ketamine-draft.json` rendered at `0.4` and `0.8` (open eyes over `room.png`, and closed eyes at `0.4`, `0.8`, and `1.0`).

### E.1. The five open points beside `origin/main` `ketamine-draft` at `0.4` and `0.8`

1. **Doubled edges:**
   - Stas Constantine (`bVzzxzR2E_4`) puts clean horizontal-diagonal diplopia (`~2` to `4%` frame width, `~30` to `45%` solid, `~4` to `7 s` breathing drift) prominently on high-contrast structural edges (window mullions, ceiling pipes). `"Lattice"` (`P0AFnbctLE4`, `0:00` to `0:33`) applies stronger radial/directional edge doubling (`~3` to `5%` offset, `~40` to `55%` solid) across lamp glow, headboards, and dresser edges.
   - `origin/main` `ketamine-draft` at `0.4` leaves `room`'s window mullions completely single (`stepped-copies` is near `0`), and at `0.8` stays faint (`solidity ~0.11`) while `scenery-slicing` cuts the mullions into jagged stair-steps instead of clean doubled lines (our `gm-046` proposal from reply 047 part D already raises `stepped-copies` and cuts `scenery-slicing`).
2. **Lag of the picture behind the camera (and motion):**
   - Stas Constantine shows smooth, sluggish eye-tracking smear (`~0.15` to `0.30 s` inertia) during gentle camera sway without stop-motion freezing. `"Lattice"` (`0:18` to `0:23`) adds strong persistent motion drag (`~0.3` to `0.5 s` decay, `4` to `6` soft ghost copies trailing behind a waving hand) plus soft swimming camera inertia.
   - `origin/main` `ketamine-draft` relies solely on `frame-rate-suppression` (`hold 0.08 s` at `0.4`, `0.17 s` at `0.8`), which produces discrete hard freezes rather than smooth trailing lag, and includes no `tracers` layer at all. Adding a gentle soft-threshold `tracers` layer (and lowering `frame-rate-suppression` `hold`) would capture the swimming hand/camera drag much more closely.
3. **Loss of colour:**
   - Stas Constantine holds mild flat cool-tan desaturation (`~15` to `25%`, plus faint patchy pastel visual-snow clouds `~10` to `20%` solid drifting near the upper brick wall and pipes from `0:40` onward without shifting the brick's hue). `"Lattice"` holds `~20` to `30%` desaturation with open eyes and `~85` to `95%` dark slate-teal monochrome with closed eyes.
   - `origin/main` `ketamine-draft` at `0.4` has `colour-suppression.greyness = 0.06` (hardly visible on `room 0.4`) and `0.18` at `0.8` (still weak under milky `visual-haze`).
4. **The steady hum (sound):**
   - Stas Constantine runs a continuous, flat, mechanical room hum (`-32.2 dBFS`) across the full two minutes: sub-bass peaks at **`26.2 Hz`** and **`52.4 Hz`** (`-11.0 dB` rel) plus hollow mid-band tube/comb resonances at **`572 Hz`** (`-11.9 dB`), **`520 Hz`** (`-17.4 dB`), and **`407 Hz`** (`-18.1 dB`). `"Lattice"` pairs a reverberant low synth drone with a hollow resonant whoosh (`0:11` to `0:15`) before shifting into a sparse reverberant CEV chord motif (`0:38` to `1:18`).
   - `origin/main` `ketamine-draft` keeps `tinnitus.drone` at **`0` all the way through `0.6`** (`[[0, 0], [0.6, 0], [0.8, 0.4], [1, 1.0]]`), so at `0.4` there is no steady hum at all. At `0.8`, its `45 Hz` `tinnitus.drone` (`0.4`, `edge 0.3`) plus `auditory-distortion` (`delay 7.0 ms`, `mix 0.45`, `feedback 0.76`) sits in the right tonal neighbourhood; bringing `tinnitus.drone` in gently from `0.25` to `0.4` (say `0.18` at `0.4`, `0.50` at `0.8`) would close the gap at low-to-moderate settings.
5. **Closed-eye spaces in `"Lattice"` (`0:35` to `1:18`) beside `ketamine-draft`'s closed eyes (`0.4`, `0.8`, `1.0`):**
   - In `"Lattice"`, shutting the eyes (`0:32` to `0:34`) drops into `~3 s` of near-black before drifting slowly in 3D POV through vast, foggy, dimly lit **monochrome slate-teal architectural voids** (`0:38` to `1:18`): looming matte slabs, hazy cloud-walls, and dim curved lattices sliding past inside **`~70` to `85%` pitch-black void**, soft-edged and asymmetric, never neon-bright or centered.
   - `origin/main` `ketamine-draft`'s closed eyes render a **bright, centered, flat `6`-fold radial spoke wheel** (`geometry`, `form 1`, `folds 6`, `neon 1`, `glow 0.35` to `0.55`, `colour-suppression.greyness 0.9`, `warmth -0.5`) sheared vertically by **obvious `90`-degree `scenery-slicing` glitch seams** (`shift 0.05` to `0.09`). Beside `"Lattice"`, the draft's closed eyes are (a) too symmetrically centered and mandala-like rather than drifting asymmetric 3D architectural slabs in a dark void, (b) too bright and crisp (`neon 1`, `glow 0.55`) instead of foggy, dim, mostly-black slate-teal silhouettes, and (c) visibly broken by vertical slicing seams that do not occur in `"Lattice"`'s smooth drifting voids.
