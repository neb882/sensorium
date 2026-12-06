# Reply 042: how the pictures follow the sound in the references

All audio-to-picture timings below were checked both by direct watching and listening and by frame-aligned audio envelope/bandpass cross-correlation against per-frame visual metrics (radial blur ratio, frame-to-frame motion, luminance, chroma, and edge energy).

---

## Part A: Video 23, all 43 seconds (`https://www.youtube.com/watch?v=be33NO33eh4`, Symmetric Vision)

- **Check first:** Length `0:43` (`42.9 s`, 23.98 fps). At its middle second (`00:21.5`), a narrow brown dirt trail winds straight ahead between lush green sword ferns and tall mossy conifers right as an outward radial blur and faint iridescent ripple sweep across the outer foliage; in the sound, sharp stereo birdsong trills and a loud bird call ring out over soft woodland air.

1. **Does the picture follow the sound at all?** **Yes**, unmistakably throughout the clip (the maker's description explicitly calls it "psychedelic visuals controlled by sound"). Three side-by-side times:
   - **`00:07.8` (sound) and `00:08.1` (picture):** A sharp mid-to-high bird call peaks at `00:07.8 s` (initial high-frequency start at `00:07.3 s`); outer ferns and tree trunks smear radially outward in a concentric zoom-blur pulse peaking at `00:08.1 s`.
   - **`00:21.7` (sound) and `00:22.1` (picture):** A loud bird call peaks at `00:21.7 s`; radial streaking and pale lime-gold swirling ripples surge across the outer foliage peaking at `00:22.1 s`.
   - **`00:34.8` (sound) and `00:35.1` (picture):** A raspy crow caw hits across `0.6` to `4.5 kHz` at `00:34.8 s`; a strong radial blur and dark-edged tunnel-like pulse peaks across the outer ferns at `00:35.1 s` (with a similar crow-triggered pulse at `00:40.0 s`).
2. **What in the sound the picture follows:** **Sudden starts (`onset`) and burst loudness in the mid-to-high band (`0.6` to `4.5 kHz`)**, specifically bird calls and crow caws. Cross-correlation of radial streak energy peaks strongest on the `0.6` to `2.5 kHz` band (`r = +0.243` at `+37.5` hundredths of a second lag) and full-band level (`r = +0.222` at `+33.4` hundredths of a second). Low-frequency air/footstep rumble (`< 400 Hz`) does not trigger pulses.
3. **What in the picture answers:** Primarily **outward radial zoom-blur and peripheral smear** (measured tangential-to-radial gradient ratio rises `+0.09` to `+0.14` above resting baseline; visually, outer blur depth swells by roughly `+1.0` to `+2.0` of its mild resting edge softness), paired with a subtle **outward zoom/breathing surge** (`+0.02` to `+0.04` scale) and **brief chromatic fringe / iridescent patch flares** (`+0.4` to `+0.8` above resting). **Only the outer ~60 to 70 percent ring of foliage and canopy answers strongly**; the central dirt trail stays comparatively sharp and anchored.
4. **The timing:** Visual swell begins roughly `0.05` to `0.15 s` after the call starts, reaches its peak **`33` to `42` hundredths of a second** (`0.33` to `0.42 s`, rise time `0.3` to `0.7 s`) after the sound peak, and falls back **slower than it rises** (`0.6` to `1.8 s` recovery). Quiet stretches between bird calls do not freeze the picture: slow forward walking, mild leaf drifting, and soft corner blur continue at a gentler resting pace.
5. **What does not follow:** The steady walking pace, overall green saturation (`colour-enhancement`, correlation `-0.08`), average frame brightness, and slow continuous background leaf drift keep their own pace regardless of bird calls.

---

## Part B: The two Symmetric Vision DMT replications (one minute of each where the sound changes most)

Both files described in `docs/REFERENCES.md` were matched on Symmetric Vision's YouTube channel by exact length and frame content:
- **Clip B1 (71.5 s):** "Memory from Dead Mans Trip (DMT visuals experiment v9) [SEIZURE WARNING]", <https://www.youtube.com/watch?v=VT5yitYUt-g> (analysed `00:10` to `01:10`).
- **Clip B2 (212.6 s):** "Memory from Dead Mans Trip (DMT visuals experiment v11) [EPILEPSY WARNING]", <https://www.youtube.com/watch?v=4yl4COV5FOw> (analysed `00:50` to `01:50`, where the rising whine breaks into the sub-bass wheel of pods, vocal-like formant swoops, and two bright yellow-white climaxes).

### Clip B1 (`VT5yitYUt-g`, `00:10` to `01:10`)

- **Check first:** Total length `1:12` (`71.5 s`, 30 fps). At its middle second (`00:36`), the sunny woodland trunks have stretched radially outward into glowing golden-white iridescent peacock-eye rings right as the rising high whine merges into a loud booming harmonic swell.

1. **Does the picture follow the sound at all?** **Yes**, strongly on both macro stage transitions and rhythmic brightness/pattern pulses. Three side-by-side times:
   - **`00:13.0` (sound) and `00:14.0` (picture):** A thin high rising whine enters over quiet woodland birdsong at `00:13.0 s`; fine pink/cyan/green scale mesh begins creeping onto the bark at `00:14.0 s`.
   - **`00:35.7` (sound) and `00:36.0` (picture):** The rising chord/bass swell surges sharply at `00:35.7 s`; radial streaking and frame-to-frame motion jump to `2.78x` median at `00:36.0 s` (`+0.3 s`) as the scene dissolves into the blinding yellow-white cellular field (`luma 252/255 = 2.46x` median at `00:39.3 s`, `+0.33 s` behind the `00:39.0 s` low-band peak).
   - **`00:45.0` to `00:49.0` (sound and picture):** Inside the black-and-gold spiked mandala with two red eyes (`00:42` to `00:50`), booming low-mid throbs roughly every `1.5` to `2.0 s` (`00:43.0`, `00:45.0`, `00:47.0`, `00:48.8`) make the central gold mandala flare bright gold-white (`+1.2` to `+1.5` of its dark resting brightness) and shrink back into black shadow in tight rhythm.
2. **What in the sound the picture follows:** **Loudness (`level`) and low-to-mid rhythmic beats (`low`, `< 350 Hz` and low-mid throbs)** drive the breakthrough white-outs and mandala brightness swings; the **rising high whine (`high`, `~2` to `4 kHz`)** tracks the come-up surface mesh and come-down fade (`00:54` to `01:02`).
3. **What in the picture answers:** Whole-frame **brightness/exposure** (`+1.2` to `+1.5` of resting luminance during flashes and mandala throbs), **pattern density / radial streaking** (`fdiff` jumps to `1.5x` to `2.8x` median on major sound surges), and **surface-mesh contrast** during `00:21` to `00:32` (bark flashes between dark glittering mesh and bright vivid green on each drone pulse). The **whole frame** answers during breakthrough; during come-up (`00:14` to `00:28`), mainly the **patterned bark and leaves** pulse.
4. **The timing:** Visual brightness and motion peaks trail audio swells by **`10` to `35` hundredths of a second** (`+0.33 s` at the `00:39.3` white-out peak), rise quickly (`0.15` to `0.35 s`), and fall back slightly slower (`0.4` to `0.9 s`). Quiet birdsong stretches (`00:00` to `00:12` and `01:02` to `01:11`) leave the picture completely normal/still aside from gentle handheld camera sway.
5. **What does not follow:** Handheld camera motion during the open-eye walk, the steady background rotation/breathing of the peacock rings, and fine micro-shimmer on the gold shards keep their own continuous motion between beats.

### Clip B2 (`4yl4COV5FOw`, `00:50` to `01:50`)

- **Check first:** Total length `3:33` (`212.6 s`, 30 fps). At its true middle second (`01:46.5`), glowing vertical rainbow-striped columns flare rapidly toward a bright yellow-white blowout right as a loud rising resonant chord climax swells over deep bass (and at the middle of the analysed minute, `01:20`, a 7-pod neon-dotted wheel turns on pitch black with a small symmetrical mask-face emerging at its centre under a deep sub-bass drone and shimmering chimes).

1. **Does the picture follow the sound at all?** **Yes**, very tightly across breakthroughs, vocal-like formant swoops, and chord climaxes. Three side-by-side times:
   - **`00:58.7` (sound) and `00:59.0` (picture):** Right as the rising high whine cuts into the loud sub-bass breakthrough drop (`< 400 Hz`) at `00:58.7` to `00:59.0 s`, the flooded stream bed snaps into the dark 7-pod neon wheel (`luma` peak `2.50x` median at `00:58.9 s`, `+0.20 s` after the low-band surge).
   - **`01:22.5` to `01:34.5` (sound and picture):** Eerie curved vocal/whistle formant swoops (`600` to `1500 Hz`) erupt at `01:23.0`, `01:26.0`, `01:28.5`, `01:32.0`, and `01:34.0 s`; on each swoop, the 7 pods and central mask snap colour palettes (cyan/green to neon pink/red to gold/blue) and swell outward in brightness and saturation (`low` to saturation correlation `r = +0.50` at `+10` hundredths of a second lag across the full minute).
   - **`01:36.3` and `01:47.5` (sound) and `01:36.6` / `01:47.9` (picture):** Loud rising resonant chord climaxes peak at `01:36.3 s` and `01:47.5 s`; the entire frame blows out into a blinding yellow-white flash (`luma 241/255 = 3.3x` median) peaking at `01:36.6 s` (`+0.27 s` lag) and `01:47.9 s` (`+0.37 s` lag), bridging directly into the striped columns (`01:39`) and the central being (`01:49`).
2. **What in the sound the picture follows:** **Low-band loudness (`low`, `< 350 Hz`)** drives overall colour saturation and geometry presence (`r = +0.50` at `+10 cs`); **mid-band vocal/formant swoops and sudden starts (`onset`, `0.6` to `1.5 kHz`)** drive rapid palette shifts and central-face morphs; **full-band chord climaxes (`level`)** trigger the yellow-white full-frame blowouts.
3. **What in the picture answers:** **Colour saturation and palette switching** (saturation swings `+0.5` to `+1.0` with `low`, and palettes flip every `0.25` to `0.5 s` during vocal swoops), **whole-frame brightness/glare** (`+1.5` to `+2.3` above resting during chord climaxes), and **pod expansion / glow** (`+0.3` to `+0.6` size/glow swell on swoops). The **whole frame** answers (as there is no scene underneath after `00:59`).
4. **The timing:** Saturation tracks `low` almost immediately (**`+10` hundredths of a second** lag); climax white-outs peak **`+27` to `+37` hundredths of a second** after the sound peak (fast rise `0.2` to `0.4 s`, slower fade-down `0.8` to `1.5 s` as the new geometry emerges). Calmer drone-only stretches (`01:04` to `01:20`) do not freeze the wheel: it keeps turning and undulating smoothly, just with darker black gaps and fewer rapid palette snaps.
5. **What does not follow:** The steady continuous rotation of the 7-pod wheel, the inward/outward flow of dots inside each pod, and the underlying structural metamorphosis from wheel to columns to being keep moving continuously through quieter drone stretches.


---

## Part C: Videos 8, 9, and 12 (scene's own sound changed, no music)

### Video 8 (`https://effectindex.com/replications/stone-cold-sober-lsd-14l00d7`, Phosform, analysed `00:25` to `01:25`)

- **Check first:** Total length `1:54` (`114.4 s`). At its middle second (`00:57`), a first-person walker follows a grassy ridge path beside a dry-stone wall toward a standing stone under blue sky and white clouds, with strong outward red/cyan edge fringes, shimmering fingerprint-like patterns across the stones, and a soft rose-pink tint spreading across the grass and rocks; in the sound, outdoor wind and soft footsteps are wrapped in a steady hollow metallic shimmer/flange.

1. **Does the picture follow the sound at all?** **No beat-by-beat or transient following** (all audio-to-visual cross-correlations across the analysed minute stay below `0.20`). **Only a slow shared macro envelope:** when the walker pauses near the stone wall (`00:34` to `00:50`), stone patterns and the hollow metallic wind shimmer build together over roughly `10 s`, hold through the rose-pink colour swell (`00:55` to `01:18`), and ease down together (`01:20` to `01:25`). Three side-by-side times showing lack of transient coupling:
   - **`00:46.3` (sound) and `00:46.3` to `00:46.8` (picture):** Wind and footstep loudness hits a clear local peak; the shimmering stone patterns and edge fringes show no jump or surge.
   - **`01:12.5` (sound) and `01:12.5` to `01:13.0` (picture):** A wind gust lifts the flanged hiss; the rose-pink wash and grass drift stay completely steady.
   - **`01:19.9` (sound) and `01:19.9` to `01:20.4` (picture):** A footstep/wind burst briefly lifts the sound level while the visual colour tint and stone patterns smoothly continue fading down.
2. **What in the sound the picture follows:** **None of the four fast features (`level`, `onset`, `low`, `high`) drive frame-by-frame changes.** Only the slow `10` to `25 s` wet-mix / loudness arc of the metallic flange rises and falls over the same broad section as the visual intensity curve.
3. **What in the picture answers:** On that slow `10` to `25 s` macro arc only, **surface patterning on the stone wall** (rising from near zero at `00:25` to moderate textured shimmer at `00:50` to `01:15`), **rose-pink hue/tint wash** (whole frame), and **outward red/cyan chromatic aberration** (frame edges). On individual sound peaks: `0` change.
4. **The timing:** Not locked to transients; the shared macro swell rises over roughly `8` to `12 s` and falls over roughly `5` to `8 s`. Quiet wind stretches leave the patterns, drifting, and edge fringes continuing smoothly at their current macro strength.
5. **What does not follow:** Stone fingerprint patterns, chromatic edge fringes, slow grass/cloud drifting, and the rose-pink hue shift all ignore individual footsteps, wind gusts, and distant birdsong.

### Video 9 (`https://effectindex.com/replications/low-moderate-dose-dissociative-dxm-ketamine-mxe-pcp-n20-oevs-replication-simul`, Stas Constantine, analysed `00:30` to `01:30`)

- **Check first:** Total length `2:00` (`120.1 s`). At its middle second (`01:00`), a locked-off camera looks across an empty brick loft with a tall gridded window on the left showing strong horizontal doubled/stepped ghost frames, mild blur/haze, and faint coloured specks near the dark ceiling pipes; in the sound, a continuous hollow metallic flanged room hum sweeps slowly in timbre every `8` to `12 s`.

1. **Does the picture follow the sound at all?** **No** (all audio-to-visual cross-correlations across the analysed minute stay below `0.20`). Three side-by-side times:
   - **`01:17.9` (sound) and `01:17.9` to `01:18.4` (picture):** The flanged metallic hum reaches a local volume crest; frame luminance (`1.01x` median) and ghost-frame offset stay completely flat.
   - **`01:21.3` (sound) and `01:21.3` to `01:21.8` (picture):** Another hollow resonance peak passes in the room hum; doubled window mullions and mild haze keep their own steady drift (`luma` ratio `1.00x`).
   - **`01:24.5` (sound) and `01:24.5` to `01:25.0` (picture):** A third loudness peak arrives in the drone; ceiling specks and perspective sway show no synchronized jump (`luma` ratio `1.02x`).
2. **What in the sound the picture follows:** **Nothing.** The flanged room drone and the visual double-vision/haze run as parallel atmospheres rather than a coupled signal.
3. **What in the picture answers:** **Nothing** (`0` measurable sound-driven delta in brightness, blur, ghost spacing, or specks).
4. **The timing:** Not applicable (unlinked). Quieter troughs in the metallic flange sweep do not slow or still the doubled window copies or haze.
5. **What does not follow:** Everything on screen: horizontal ghost doubling, subtle perspective sway, soft room blur/haze, and faint coloured specks near the ceiling pipes all run on independent cycles.

### Video 12 (`https://effectindex.com/replications/black-hole-deliriant-replication-feetman100`, FEETMAN100, all 59 seconds)

- **Check first:** Total length `0:59` (`59.3 s`). At its middle second (`00:30`), a dimly lit, nearly monochrome hall shows a staircase on the right, a framed picture on the left, a dark central doorway, pale floor haze, and swirling warped shadows along the ceiling; in the sound, a brooding low room drone and metallic groan sit beneath muffled, garbled whispering voices.

1. **Does the picture follow the sound at all?** **Only in places, and only as a slow `12` to `20 s` shared atmospheric arc rather than transient following.** Across the full 59 seconds, `low` and overall `level` correlate with frame luminance (`r = +0.56` to `+0.57`) and edge sharpness (`r = +0.60`), but at **negative lag (`-10` to `-33` hundredths of a second)**, reflecting a shared slow macro progression (brighter hazy hall with louder low rumble from `00:00` to `00:25`, shifting to deeper gloom with quieter, sparser groans from `00:35` to `00:58`) rather than sound peaks driving picture jumps. Three side-by-side times:
   - **`00:13.8` (sound) and `00:13.8` to `00:14.3` (picture):** Garbled whispering syllables mutter in the mid band while a dark orb-like smudge sweeps across the upper wall (`fdiff` peaks at `2.12x` median), though individual spoken syllables do not make the room twitch or flash.
   - **`00:21.0` (sound) and `00:21.0` to `00:21.5` (picture):** The drone dips into a brief trough and the whispering pauses; the pale floor haze and ceiling warping continue drifting without slowing.
   - **`00:44.5` to `00:47.0` (sound and picture):** A low metallic groan swells slowly across `2.5 s` while dark blotches and shadows bloom gradually across the central doorway in the same multi-second mood swell.
2. **What in the sound the picture follows:** **No short-term `onset` or `high` tracking.** Only the **slow multi-second low-frequency room drone (`low` / `level`)** shares the broad bright-to-dark atmospheric curve with the scene.
3. **What in the picture answers:** On the broad `12` to `20 s` arc, **whole-frame dimming/gloom** (average brightness drops roughly `0.3` to `0.4` from the early hazy hall to the late dark doorway) and **dark shadow blooms** around the ceiling and doorway. Individual voice bursts produce `0` reliable frame-locked jump.
4. **The timing:** Not transient-locked (the macro envelope shifts over `5` to `15 s` in both sound and picture, with visual darkening slightly preceding rather than lagging audio drops). Quieter stretches between groans and whispers do not freeze the picture: ceiling shadow swirl and floor haze keep moving steadily.
5. **What does not follow:** Individual garbled voice syllables (`00:13.8`, `00:24.8`), fine monochrome grain, slow floor haze, and continuous ceiling shadow warping keep their own pace regardless of momentary audio transients.


---

## Part D: Video 14, from `00:30` to `01:30` (`https://effectindex.com/replications/just-a-walk-in-the-park-on-lsd-a5saq1`, DonnyDynamic)

- **Check first:** Total length `2:45` (`164.8 s`). At its true middle second (`01:22`), the camera approaches a stone statue on a mossy park mound while hues rotate smoothly from emerald green through cyan toward electric blue-violet under a slow beatless ambient synthesizer pad (and at the middle of the analysed minute, `01:00`, a paved park path bordered by grass and overhanging trees is washed in vivid neon purple-magenta with wide horizontal wave-drifting while the ambient pad holds a sustained chord swell).

1. **Does the picture follow the sound at all?** **No.** Although a raw 60-second correlation between `high` and colour saturation reads `r = +0.81`, direct watching and listening shows this is a coincidental macro overlap: at `00:56`, a scene cross-fade enters the shaded tree path right as a continuous `45` to `55 s` full-circle hue wheel reaches saturated purple-magenta and the beatless ambient pad happens to brighten. Three side-by-side times:
   - **`00:49.3` (sound) and `00:49.3` to `00:49.8` (picture):** A sustained ambient synthesizer chord swells gently; the wide horizontal wave-drift (`4` to `6 s` sine period) and steady green-to-cyan hue rotation stay completely unchanged (`fdiff` at `0.57x` median).
   - **`00:58.4` (sound) and `00:58.4` to `00:59.0` (picture):** The cross-fade settles onto the vividly magenta-tinted tree path with strong horizontal swaying even though there is no musical beat, onset, or sudden volume jump.
   - **`01:25.0` (sound) and `01:25.0` to `01:25.6` (picture):** As the camera circles the mossy stone statue, hues keep turning steadily from cyan into electric blue-violet at the exact same constant speed regardless of slight rises or dips in pad volume.
2. **What in the sound the picture follows:** **Nothing.** The backing track is a smooth, beatless ambient synth pad with no rhythmic transients, and neither its chord changes nor its gentle swells steer the visuals.
3. **What in the picture answers:** **Nothing** (`0` sound-driven change in hue speed, wave amplitude, or brightness).
4. **The timing:** Not applicable (unlinked). Quieter ambient transitions between sustained chords do not slow or stop the hue wheel or horizontal wave-drift.
5. **What does not follow:** Everything on screen: the continuous `45` to `55 s` full-spectrum hue rotation, the wide `4` to `6 s` horizontal wave-drift across paths and foliage, and the slow cross-fades between park shots all run at fixed independent rates.

---

## Summary across all four parts

### 1. Comparison table

| Part | Clip | What follows what | By how much (as a part of resting value) | How late (lag) | How long the fall |
|---|---|---|---|---|---|
| A | Video 23 (`be33NO33eh4`, psilocybin) | Outer radial zoom-blur, slight outward zoom, and brief iridescent fringes follow bird/crow calls (`onset` and `0.6` to `4.5 kHz` mid-to-high burst loudness) | Outer blur `+1.0` to `+2.0` (tangential-to-radial ratio `+0.09` to `+0.14`); outward zoom `+0.02` to `+0.04` scale; edge fringes `+0.4` to `+0.8` | `+33` to `+42` hundredths of a second (`0.33` to `0.42 s` to peak; starts at `0.05` to `0.15 s`) | `0.6` to `1.8 s` (clearly slower than `0.3` to `0.7 s` rise) |
| B1 | Symmetric Vision DMT v9 (`VT5yitYUt-g`, `00:10` to `01:10`) | Whole-frame brightness, radial streaking, and bark-mesh contrast follow `level` and low-mid throbs; come-up mesh tracks the rising high whine | Brightness `+1.2` to `+1.5` during flashes/mandala throbs; pattern motion `fdiff` `+0.5` to `+1.8` (`1.5x` to `2.8x` median) | `+10` to `+35` hundredths of a second (`+33` cs at `00:39.3` climax) | `0.4` to `0.9 s` (slightly slower than `0.15` to `0.35 s` rise) |
| B2 | Symmetric Vision DMT v11 (`4yl4COV5FOw`, `00:50` to `01:50`) | Saturation tracks `low` (`r = +0.50`); palette snaps and pod glow follow mid-band (`0.6` to `1.5 kHz`) vocal swoops (`onset`); white-outs follow full-band chord peaks (`level`) | Saturation `+0.5` to `+1.0`; pod glow/expansion `+0.3` to `+0.6`; climax brightness `+1.5` to `+2.3` | `+10` hundredths of a second for `low` to saturation; `+27` to `+37` cs for climax white-outs | `0.8` to `1.5 s` (much slower than `0.2` to `0.4 s` rise) |
| C | Video 8 (`stone-cold-sober-lsd`, LSD) | No transient following; only a slow `10` to `25 s` shared macro arc between flanged wind wet-mix and stone patterns / pink tint | `0` on transients | Not transient-locked (`8` to `12 s` shared macro rise) | `5` to `8 s` shared macro fade |
| C | Video 9 (Stas Constantine, dissociative) | Nothing follows sound (ghost frames, haze, and flanged hum are independent) | `0` | Not applicable | Not applicable |
| C | Video 12 (FEETMAN100, a deliriant) | No transient following (voices do not trigger jumps); only a slow `12` to `20 s` shared bright-to-dark macro arc with low room rumble | `0` on transients (broad macro dimming `-0.3` to `-0.4` over the clip) | Negative lag (`-10` to `-33` cs) from shared macro curve, not sound-driven | `5` to `15 s` atmospheric drift |
| D | Video 14 (`just-a-walk-in-the-park-on-lsd`, LSD) | Nothing follows sound (beatless ambient pad; continuous hue wheel and wave-drift run at fixed rates) | `0` | Not applicable | Not applicable |

### 2. Draft `hears` review (first-try suggestions only; all figures remain guessed)

- **`web/profiles/dmt-draft.json`:**
  - **`geometry.shine` (`curve: 1.1` at 1, `hears: level`, `depth: 0.6` = `+0.55` of resting) and `geometry.glow` (`curve: 1.6` at 1, `hears: level`, `depth: 0.4` = `+0.25` of resting):** Right parameters and right feature (`level`, or `low` for `glow`, since `v11` shows saturation and pod glow tracking `low` closely). As a first try, keep `geometry.shine` depth around `0.5` to `0.7` of resting (`0.55` to `0.75`), and raise `geometry.glow` depth modestly to `0.35` to `0.55` of resting (`0.55` to `0.85`).
  - **`colour-shifting.amount` (`curve: 1.0` at 1, `hears: onset`, `depth: 0.25` at 1):** Right parameter and right feature (`onset`, matching `v11`'s rapid palette flips on vocal swoops), **but clipped at intensity 1 in the current draft**: because resting `curve` at intensity 1 is already `1.0` (the top of the parameter's range), adding `+0.25` has nowhere to go. Lower resting `curve` at 1 to roughly `0.65` to `0.70` and try an `onset` depth of roughly `0.45` to `0.55` of that resting value (`0.30` to `0.35`) so sudden sound starts visibly snap the palette.
  - **`brightness-alteration.stops` (`curve: -0.15` at 1, `hears: onset`, `depth: 0.5`):** Right parameter and feature (`onset` or `level`/`low` for `v9`/`v11` brightness flares). Both DMT references swing far wider (`+1.2` to `+2.3` resting brightness), but those clips carry epilepsy/seizure warnings; keeping the first-try depth conservative at roughly `0.35` to `0.5` stops (about `0.25` to `0.4` relative luminance lift) stays well inside the `3 Hz` flash guard.
- **`web/profiles/lsd-draft.json`:**
  - **`colour-shifting.amount` (`curve: 0.28` at 1, `hears: onset`, `depth: 0.16` = `+0.57` of resting):** Neither LSD reference (Video 8 or Video 14) snaps colour on `onset`, and `+0.57` of resting on every sudden sound is much jumpier than either reference. If LSD keeps a mild sound-reactive colour response, switch the feature from `onset` to `level` (or `high`) with a gentler first-try depth around `0.20` to `0.30` of resting (`0.06` to `0.08`), or move a subtle `high`/`onset` link (`0.30` to `0.45` of resting) onto outward `chromatic-aberration.spread` instead of snapping hue.
- **`web/profiles/psilocybin-draft.json`:**
  - **`drifting.amount` (`curve: 0.038` at 1, `hears: level`, `depth: 0.014` = `+0.37` of resting):** Parameter is reasonable and `+0.37` of resting is a sensible first-try magnitude (`0.30` to `0.50` of resting), **but `level` is the wrong feature**: in outdoor footage like Video 23, `level` reacts to low footsteps and wind rumble rather than birdsong. Switch the feature to **`high` or `onset`** so sharp calls trigger the swell, and consider pairing it with **edge blur (`visual-acuity-suppression`)** (`+0.8` to `+1.2` of a mild resting blur) and a small **outward zoom (`magnification.zoom`)** (`+0.02` to `+0.04` scale), which are the strongest visual answers in Video 23.

### 3. What a profile cannot say today (`docs/PROFILES.md`, "Hearing the sound")

1. **A fall slower than the rise (asymmetric attack and release):** Every strongly sound-reactive reference swells quickly and decays noticeably slower: Video 23 rises in `0.3` to `0.7 s` and falls over `0.6` to `1.8 s`; DMT `v9` rises in `0.15` to `0.35 s` and falls over `0.4` to `0.9 s`; DMT `v11` rises in `0.2` to `0.4 s` and falls over `0.8` to `1.5 s`. Without separate rise and release times (a slow decay tail), reacting directly to `onset` or `high` looks twitchy rather than wave-like.
2. **An answer that waits (deliberate lag):** In every coupled clip, the visual peak arrives **`10` to `42` hundredths of a second** after the sound peak (`+33` to `+42` cs in Video 23, `+33` cs at `v9`'s climax, `+27` to `+37` cs at `v11`'s climaxes, `+10` cs for `v11`'s `low`-to-saturation). A short configurable delay (`0.10` to `0.35 s`) is part of why the ripples feel like an organic aftershock of a call or chord rather than an audio meter.
3. **Features and shaping the four signals do not cover:**
   - **A mid-band feature (`0.6` to `2.5 kHz`):** Both Video 23's strongest driver (bird/crow calls, `r = +0.243`) and DMT `v11`'s palette-flipping vocal swoops (`600` to `1500 Hz`) sit squarely between `low` and `high`.
   - **A slow macro-envelope (`5` to `15 s` rolling level):** Video 8 and Video 12 ignore individual transients completely and only share slow multi-second intensity arcs with the sound.
   - **A floor/threshold gate and spatial mask:** Video 23 ignores quiet woodland air below a loudness floor and limits its radial blur pulse to the **outer ~60 to 70 percent ring** of the frame while keeping the central trail clear. Today a `hears` binding drives the whole parameter linearly from `0` with no noise-floor gate or edge-only weighting.
