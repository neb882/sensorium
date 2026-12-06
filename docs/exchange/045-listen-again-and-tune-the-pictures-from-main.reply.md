# Reply 045: listening again, tuning the pictures from `main`, and the top of DMT

**Date:** 2026-12-06.
**Branches:** `exchange` (this reply) and `gm-045` (branched from `origin/main` `085f1e5`, holding changed profile copies under `docs/drafts/gm-045/`).
**Note:** Parts are pushed as they are finished. Part A is below; Parts B and C follow.

---

## Part A: listen to the published page

### How Part A was listened to

All renders used the published page's exact JavaScript sound engine (`web/lib/sound/render.js`, `guard.js`, `compose.js`, `versionSeed` at version `0`, and the four LibriVox FLAC files in `web/sounds/voices/`) at `48000 Hz` stereo with `"Level the sound"` on, over two clips:

1. **Forest walk (`postfire2.webm`, 30.00 s):** levelled gain `+15.91 dB`, RMS `-25.93 dB`, peak `-1.00 dB`. Looped 4 times (`120.00 s`) for the two-minute voice listen so `auditory-hallucination` generated two full continuous minutes of phrases.
2. **Indoor hum clip (120.00 s):** because `out/clips/` held no indoor recording, a steady two-minute indoor room-hum clip (60/120/180/240 Hz appliance hum with slow drift plus filtered 380 Hz room ventilation air) was generated and levelled (`+16.40 dB`, RMS `-23.00 dB`, peak `-14.28 dB`).

All WAV listening copies were kept temporarily in scratch storage and not committed.

### A.1. The deliriant draft's voices (two minutes at intensity 1)

**Overall verdict (correcting reply 037):** Over two full minutes on both the forest walk and the indoor hum, the voices are **almost entirely chopped, garbled, half-reversed speech-like syllables that cannot be written down as English**. No names and no multi-word English phrases were carried whole from the readings. In reply 037, hearing only a short 8-second snippet where loud, crisp English-phoneme voices jumped out right at the ear made them register at first glance as intelligible English; a full two-minute listen confirms the 60 to 150 ms grain slicer and reversal keep sentences broken up.

Because `auditory-hallucination` is seeded deterministically from its profile slot, the exact same phrases fall at the same timestamps on both clips. Every moment across `0:00` to `2:00` where an isolated short syllable briefly sounded like an English word (either a single forward 100 to 150 ms monosyllable grain or speech pareidolia) is listed below:

| Time | Heard fragment | Confidence | Nature |
|---|---|---|---|
| `0:04` | "see" or "people" at end of phrase | Low-medium | Single clipped tail syllable after garble |
| `0:27` | "remember" or "number" cadence | Low-medium | Speech-like rhythm, consonants garbled |
| `0:29` | "night" | Medium | Isolated whispered monosyllable |
| `0:38` | "three" | Low-medium | Clipped syllable at phrase tail |
| `0:46` | "light" or "like" | Medium | Bright single forward grain inside garble |
| `1:14` | "something" | Medium | Muffled two-syllable match inside gibberish |
| `1:20` | "right" or "trade" | Low-medium | High brief syllable inside garble |
| `1:24` | "like" or "life" | Medium | Brief bright male syllable inside garble |
| `1:36` | "only" cadence | Low | Speech-like contour, not a clear word |
| `1:42` | "did" or "what did" | Low | Brief whispered fragment |
| `1:57` | "take" or "that" | Low | Low brief syllable burst |

**How the voices come in (what IS wrong):**
Even though they are wordless gibberish, reply 037 was right about their delivery: they jump in **far too loud, bright, close, and dry**. Because `auditory-suppression` pushes the scene far behind a wall while `auditory-hallucination` scales against the un-muffled input (`SoundContext.source`) at `amount = 0.7`, with `near = 0.35` and `vary = 0.4` (letting individual phrases jump up to `near = 0.95`, near 8 kHz brightness) and `talk = 0.5`, phrases burst right up against the ear over quiet forest gaps and dominate the indoor hum hard enough to force the guard down (`levelGain = 0.68`, `peakGain = 0.38`, `toneGain = 0.35` on the indoor hum).

**Proposed changes in `docs/drafts/gm-045/deliriants-draft.json` (on branch `gm-045`, commit `52dc907`):**

| Effect / Parameter | Before (`main`) | After (`gm-045`) | What the change did by ear |
|---|---|---|---|
| `auditory-hallucination.amount` | `0.35` at `0.6`, `0.7` at `1` | `0.22` at `0.6`, `0.38` at `1` | Pulls the voices down ~5.3 dB so they sit inside the dark room beside knocks and heartbeat instead of shouting in the foreground; on the indoor hum, guard gains recover from `(0.68, 0.38, 0.35)` to `(1.00, 0.70, 0.95)`. |
| `auditory-hallucination.near` | `0.35` | `0.20` | Drops the wall filter corner from ~1320 Hz to ~870 Hz, removing brittle close-mic presence so voices read as coming from an adjacent room or dark corner. |
| `auditory-hallucination.vary` | `0.40` | `0.28` | Keeps phrase-to-phrase distance movement without letting individual phrases jump all the way to crisp 8 kHz close-mic dryness. |
| `auditory-hallucination.whisper` | `0.60` | `0.72` | Shifts the mix slightly more toward breathy whispers, blending better into the dark room and softening stray voiced monosyllables. |
| `auditory-hallucination.talk` | `0.50` | `0.35` | Adds uneasy quiet gaps between voice bursts so the muffled room, knocks and heartbeat can breathe instead of nonstop overlapping chatter. |
| Trailing `auditory-distortion.room` | `0.18` at `0.6`, `0.30` at `1` | `0.28` at `0.6`, `0.45` at `1` | Washes the voices into the same 3-second dark room tail so they stop sounding dryly pasted on top. |

Measured after tuning at `1`: forest 30 s RMS `-35.55 dB` (`-9.62 dB` vs levelled input, peak `-11.94 dB`, all guard gains `1.00`); indoor 30 s RMS `-32.06 dB` (`-9.06 dB` vs levelled input, peak `-14.31 dB`, guard gains `L=1.00, P=0.70, T=0.95`). Voices remain plainly audible throughout on both clips.

### A.2. The DMT draft's sound as it is now on `main`

**Is it what was tuned?** Yes. Playing the full 30-second course (`rise = 10 s`, `fall = 10 s` at `1`) over both `postfire2.webm` and the indoor hum matches reply 044 Part A round 2 cleanly: bright sharpened air and rising shimmer whine (`0` to `4 s`), brief rapid pulse and threshold crackle rush (`4` to `8 s`), opening into a wide, rich `118 Hz` harmonic cathedral drone in the bright `5.5 s` hall (`10` to `20 s`) with no piercing whine fatigue and no dry Geiger-counter clicks, then smoothly gliding back down through the threshold (`21` to `28 s`) into the unaltered clip.

**Measured levels against the levelled clip (comparing with reply 037):**

| Setting / Clip | RMS | Delta vs levelled clip | Peak | Guard gains (L / P / T) | Reply 037 (before) |
|---|---|---|---|---|---|
| Forest 30 s, steady `0.5` | `-31.02 dB` | `-5.10 dB` | `-3.89 dB` | `1.00 / 1.00 / 1.00` | `-13.7 dB` |
| Forest 30 s, steady `0.8` | `-33.03 dB` | `-7.10 dB` | `-5.90 dB` | `1.00 / 1.00 / 1.00` | (not measured) |
| Forest 30 s, steady `1.0` | `-32.92 dB` | `-6.99 dB` | `-6.95 dB` | `1.00 / 1.00 / 1.00` | `-20.2 dB` |
| Forest 30 s, whole course (`rise=10, fall=10`) | `-27.83 dB` | `-1.91 dB` | `-1.01 dB` | `1.00 / 1.00 / 1.00` | (not measured) |
| Indoor hum 30 s, steady `0.5` | `-31.16 dB` | `-8.19 dB` | `-17.07 dB` | `1.00 / 1.00 / 1.00` | (not measured) |
| Indoor hum 30 s, steady `0.8` | `-33.44 dB` | `-10.47 dB` | `-20.53 dB` | `1.00 / 1.00 / 1.00` | (not measured) |
| Indoor hum 30 s, steady `1.0` | `-33.73 dB` | `-10.76 dB` | `-21.26 dB` | `1.00 / 1.00 / 1.00` | (not measured) |

- **Where it is quiet or loud:** Nothing is ever too loud (all guard gains stay `1.000`). Across the 30 s forest course, overall RMS sits only `-1.9 dB` under the levelled clip: the rise (`0` to `4 s`) is `+0.8` to `+2.2 dB`, quiet forest pauses during the top (`14` to `16 s`, `18` to `20 s`) are lifted `+5.0` to `+8.3 dB` by the `118 Hz` drone, while loud muffled bird-chirp windows at the top (`10` to `12 s`, `16` to `18 s`) drop `-7.9` to `-9.8 dB`. Over a continuous `-23 dB` indoor hum held steadily at `1.0`, it sits `-10.8 dB` under the hum because `auditory-suppression` cuts the continuous hum while `tinnitus.drone` is capped at `-20 dB` under source.
- **Does `1.0` sound weaker than `0.8`?** **No in loudness, slightly calmer in texture.** Measured RMS at `1.0` (`-32.92 dB` forest, `-33.73 dB` indoor) is virtually identical to `0.8` (`-33.03 dB` forest, `-33.44 dB` indoor). Listening to `0.8` and `1.0` back to back, `0.8` carries a bit more high-end urgency and shimmer fizz from the residual `whine` (`0.15`), `crackle` (`0.08`), and `pulse` (`0.30`), whereas `1.0` (`crackle 0.0`, `whine 0.08`, `pulse 0.20`) opens into a purer, calmer, cathedral-like `118 Hz` harmonic space. It reads as a clean shift from threshold tension into a still, vast space rather than a volume drop.

### A.3. Leaving one profile for another at intensity 1

Overall levels of all five published `origin/main` drafts at `1.0`:
- **Forest 30 s (`postfire2.webm`, levelled RMS `-25.93 dB`):** `lsd-draft` `-26.92 dB` (`-1.0 dB`), `psilocybin-draft` `-28.32 dB` (`-2.4 dB`), `deliriants-draft` `-30.39 dB` (`-4.5 dB`), `dmt-draft` `-32.92 dB` (`-7.0 dB`), `ketamine-draft` `-33.89 dB` (`-8.0 dB`).
- **Indoor hum 30 s (levelled RMS `-23.00 dB`):** `lsd-draft` `-23.44 dB` (`-0.4 dB`), `psilocybin-draft` `-23.53 dB` (`-0.5 dB`), `ketamine-draft` `-28.05 dB` (`-5.1 dB`), `deliriants-draft` `-31.38 dB` (`-8.4 dB`), `dmt-draft` `-33.76 dB` (`-10.8 dB`).

#### Forest 30 s: overall RMS change (To minus From, in dB)

Leaving `dmt-draft` for `lsd-draft` dropped from `+18.1 dB` in reply 037 to `+6.0 dB` overall. The largest overall jump on the forest clip is now `ketamine-draft` to `lsd-draft` (`+7.0 dB`).

| From \ To | `psilocybin` | `lsd` | `dmt` | `deliriants` | `ketamine` |
|---|---|---|---|---|---|
| `psilocybin` | --- | `+1.4` | `-4.6` | `-2.1` | `-5.6` |
| `lsd` | `-1.4` | --- | `-6.0` | `-3.5` | `-7.0` |
| `dmt` | `+4.6` | `+6.0` | --- | `+2.5` | `-1.0` |
| `deliriants` | `+2.1` | `+3.5` | `-2.5` | --- | `-3.5` |
| `ketamine` | `+5.6` | `+7.0` | `+1.0` | `+3.5` | --- |

#### Forest 30 s: `compose.js` crossfade at `t = 15.0 s` (same-window `RMS(xf[15.05..17.05]) - RMS(from[15.05..17.05])`, in dB)

Because `15.05` to `17.05 s` contains a loud bird call while `deliriants-draft` has no voice speaking during that slice and muffles the bird behind its wall, switching out of `deliriants-draft` during a quiet room gap still jumps sharply (`+16.7` to `+19.3 dB`) on an exposed transient; leaving `dmt-draft` jumps `+6.8 dB` into `lsd` and `+9.5 dB` into `psilocybin`.

| From \ To | `psilocybin` | `lsd` | `dmt` | `deliriants` | `ketamine` |
|---|---|---|---|---|---|
| `psilocybin` | --- | `-2.7` | `-9.5` | `-19.3` | `-6.1` |
| `lsd` | `+2.7` | --- | `-6.8` | `-16.7` | `-3.4` |
| `dmt` | `+9.5` | `+6.8` | --- | `-9.8` | `+3.4` |
| `deliriants` | `+19.3` | `+16.7` | `+9.8` | --- | `+13.2` |
| `ketamine` | `+6.1` | `+3.4` | `-3.4` | `-13.2` | --- |

#### Steady indoor hum 30 s: `compose.js` crossfade jump at `t = 15.0 s` (`RMS[15.05..17.05] - RMS[13.0..15.0]`, in dB)

On a continuous indoor sound, leaving `dmt-draft` for `psilocybin` or `lsd` still jumps `+10.7` to `+10.8 dB` (much smaller than the earlier `+18 dB`, though still noticeable on continuous hums).

| From \ To | `psilocybin` | `lsd` | `dmt` | `deliriants` | `ketamine` |
|---|---|---|---|---|---|
| `psilocybin` | --- | `+0.2` | `-10.4` | `-10.9` | `-4.6` |
| `lsd` | `+0.6` | --- | `-10.1` | `-10.6` | `-4.3` |
| `dmt` | `+10.8` | `+10.7` | --- | `-0.4` | `+5.9` |
| `deliriants` | `+6.2` | `+6.1` | `-4.4` | --- | `+1.4` |
| `ketamine` | `+4.9` | `+4.7` | `-5.8` | `-6.3` | --- |

---

## Part B: tune the pictures from today's `main`

Baseline five-scene sheets (`moss`, `forest`, `dusk`, `night`, `room`) were generated with `uv run python tools/scenes.py` and rendered with `tools/fx48_look.mjs` at intensity `1` and intensity `0.5`. Changed profile copies and before-and-after sheets are on branch `gm-045` (commit `0d546c4`), and `dmt-draft`'s `geometry`, `tunnel`, and `closed` entries were left untouched.

### B.1. What is wrong on `main` across the five scenes (at 1 and 0.5, most serious first)

1. **`deliriants-draft` (most serious on `moss`, `forest`, `night`):**
   - **`moss` (at `1` and `0.5`):** Almost nothing of the draft shows beyond dim, desaturated grey-brown moss and corner vignette. The writing panel placed over busy moss is blurred and darkened into invisibility; no legible writing, head drawing, or clear figures read on the busy ground.
   - **`forest` (at `1` and `0.5`):** Same problem on open hillside with no wall: only a dark blurred edge figure and faint floor wire frames appear, with no readable writing.
   - **`night` (at `1`):** The writing page on the left is smeared and barely readable, `stops = -1.2` crushes the ground nearly to black, and the standing figures' bright pale `RIM_LIGHT` outline looks noticeably outlined against the black background.
   - **`dusk` and `room` (at `1` and `0.5`):** Better structure, but the writing on the wall (`room` and `dusk`) is still washed out and soft-blurred (`solid = 0.35`, blurred after drawing), reading as a faint grey smudge rather than crisp eerie text.
2. **`lsd-draft` (most serious on `night` and `dusk`):**
   - **`night` (at `1` and `0.5`):** Looks almost unaltered (even darker than the raw `night` scene because `contrast` at `pivot = 0.5`, `amount = 0.35` pushes every dark pixel further down toward black). Almost no patterning, rosettes, or chromatic shift read in the dark.
   - **`dusk` (at `1` and `0.5`):** Barely altered beyond a faint teal cast and weak edge fringing on the upper tree trunks; the hillside shows almost no rosettes or electric ridges.
   - **`moss`, `forest`, `room` (at `1` and `0.5`):** Work well already (vivid green/magenta moss, clean spared sky on `forest`, crisp bent lines on `room`), so fixes for dark scenes must not degrade them.
3. **`psilocybin-draft` (most serious on `night` and `dusk`):**
   - **`night` (at `1` and `0.5`):** Almost unaltered dark moss with only a very faint hint of purple on the path and no visible organic patterning or rosettes.
   - **`dusk` (at `1` and `0.5`):** Mostly looks like a dull green-tinted dim hillside with faint echoes near the outer left/right edges (`clear = 0.33`) and almost no visible surface ridges or rosettes.
   - **`moss`, `forest`, `room` (at `1` and `0.5`):** Warm golden-pink palette, melting moss, and gentle room drift read cleanly; `forest` sky turns fairly strong green-teal at `1` (acceptable, should not get harsher).
4. **`ketamine-draft` (minor, concentrated on `night` and `dusk`):**
   - **`night` and `dusk` (at `1` and `0.5`):** `visual-haze` (`lightness = 0.45`, `density = 0.36`) lays a flat pale grey fog over the dark scenes, washing out `night` into milky `#323232` grey so the scene beneath almost disappears.
   - **`moss`, `forest`, `room`:** Tunnel-like `visual-disconnection`, horizontal `scenery-slicing`, and blur read clearly on all three.
5. **`dmt-draft` (left untouched per request):**
   - **At `1`:** Full-frame wheel fills all five scenes identically (by design at the breakthrough top; `geometry`, `tunnel`, and `closed` are left alone while FX-50 and follow-ups work on them).
   - **At `0.5`:** `moss`, `forest`, `dusk`, and `room` show strong eyes, veins, and emerging honeycomb cells, whereas **`night` at `0.5` is nearly black** because `veins` and pre-breakthrough `geometry` both scale with the scene's own linear light (`0.04x` on `night`).

### B.2. Why psilocybin and LSD die in `dusk` and `night` (and what mends them)

Inspecting the shaders explains exactly which effects have nothing to work on in the dark (`dusk` at `0.15x` linear light, `night` at `0.04x` linear light):

- **`environmental-patterning` (nothing to work on in `night`, very little on `dusk` ground):** The shader hard-gates on `lightness = pow(luminance, 1/3)` with `DARK_FROM = 0.25` and `DARK_FULL = 0.50`, which is strictly zero below linear luminance `L = 0.0156`. On `night` (`0.04x` linear moss), nearly every pixel sits below `0.0156`, so `environmental-patterning` outputs zero regardless of profile parameters. On `dusk`, lowering `texture` from `1.0` to `0.35` to `0.40` and raising `depth` and `tint` recovers ridges on the lighter slope and sky transition, but `night` cannot wake up `environmental-patterning` without a shader-side change to `DARK_FROM`.
- **`texture-liquidation` (nothing to work on in `night`):** Its linear-light flatness floor is `FLAT = 1 / 255 = 0.00392`. On `night`, actual sector spreads in linear light fall below `0.00392`, clamping every sector to `FLAT` and turning the Kuwahara filter into a plain uniform blur with no painterly edges.
- **`symmetrical-texture-repetition` (choked in the dark, MENDABLE by figures):** Its texture gate computes `log(L + 0.02)`. Where `L < 0.02` (`night` and `dusk` shadows), the `0.02` floor flattens local contrast and drops `uGate` near `0`. Because `psilocybin-draft` sets `texture = 0.9` and `lsd-draft` sets `texture = 0.85`, 85 to 90 percent of the rosettes disappear in the dark. Lowering `texture` to `0.30` and `outward` to `0.30` restores clear rosettes across `dusk` and `night` while keeping `room` walls gentle.
- **`contrast` in `lsd-draft` (actively crushing `night`, MENDABLE by figures):** `pivot = 0.5` with `amount = 0.35` pushes every dark pixel below `0.5` closer to black. Lowering `pivot` to `0.26` (and `amount` to `0.28`) lifts dark-scene texture into crisp contrast instead of burying it.
- **`colour-shifting` (underused in dark scenes, MENDABLE by figures):** `tint` works at full strength below sRGB `0.6` and drops to `0` above `0.85`, which makes it ideal for lighting up dark low-chroma `dusk` and `night` surfaces while leaving bright `forest` skies and `room` windows untouched (`spare = 0.85` to `1.0`). `psilocybin-draft` had `tint = 0` (unset).
- **Important note on effect order:** Reordering `brightness-alteration` earlier shifted `colour-shifting`'s slot index (`defaultSeed(position, name)`), which flipped `psilocybin-draft`'s warm golden-magenta moss palette to cold cyan-blue. Keeping each profile's original effect order intact preserves the exact original seeds and keeps every parameter change small and independent.

### B.3. Why `deliriants-draft` writing vanished on `moss` and `night` (and what mends it)

In `web/profiles/deliriants-draft.json`, `projections` sat at slot 2, **before** `visual-acuity-suppression` (`blur = 0.015`), `brightness-alteration` (`stops = -1.2`), and `contrast` (`amount = -0.18`). That meant the page of writing was drawn first, then smeared by a heavy blur, darkened by more than a full stop, and flattened in contrast, leaving it unreadable on busy ground (`moss`, `forest`, `night`) and smudged even on `room`.

Moving `projections` after `contrast` (right before `visual-haze` and `apparitions`), raising `solid` from `0.35` to `0.46`, `panels` to `2.0`, `drawing` and `frames` to `1.0`, lowering `apparitions.dark` from `0.5` to `0.2` and `blur` from `0.01` to `0.005`, and easing `brightness-alteration.stops` from `-1.2` to `-0.95` made two legible pages of writing, the pale line-drawn head, standing figures, and floor wire frames read sharply on `moss`, `forest`, `dusk`, `night`, and `room`, while the room itself keeps its dim, warm, blurred look.

### B.4. Changed copies, parameter tables, and before-and-after sheets (on `gm-045`, commit `0d546c4`)

All four drafts pass `uv run sensorium check` and `tests/test_rules.py` (8 passed). Sheets are committed under `docs/drafts/gm-045/` (all under 200 KB).

#### 1. `docs/drafts/gm-045/psilocybin-draft.json` (sheet: `docs/drafts/gm-045/psilocybin-compare-sheet.jpg`, 148 KB)

| Effect / Parameter | Before (`main`) | After (`gm-045`) | Why | What was seen on the 5 scenes at 1 |
|---|---|---|---|---|
| `environmental-patterning.texture` | `1.0` | `0.35` | Reduce fine-texture gating so ridges survive dim `dusk` slopes | Soft organic ridges appear on `dusk` hillside; `forest` sky stays clean under `ceiling 0.72` |
| `environmental-patterning.depth` / `tint` | `0.30` / `0.12` | `0.45` / `0.30` (`0.04` at `0.5`) | Stronger warm ridge contrast on mid/dim surfaces | Richer organic surface flow on `moss` and `dusk`; `room` stays gentle |
| `stepped-copies.clear` / `solidity` | `0.33` / `0.35` | `0.12` / `0.45` | Bring trailing echoes closer to the centre where dark scenes have detail | Clear soft echoes on `dusk` tree trunks and `room` window/door |
| `symmetrical-texture-repetition.texture` / `outward` / `solidity` | `0.90` / `0.75` / `0.45` | `0.30` / `0.30` / `0.65` | Overcome `LUMINANCE_FLOOR = 0.02` gate drop in `dusk` and `night` | Soft 4-fold rosettes now clearly read across `dusk` and `night` moss without cluttering `room` wall |
| `colour-shifting.amount` / `tint` / `spare` | `0.32` / `0` / `0` | `0.46` / `0.24` / `0.85` | Add dark-friendly colour drift while sparing bright highlights | `night` path glows warm magenta-violet and `dusk` warms into emerald/gold; `moss` keeps warm golden-pink palette |
| `colour-enhancement.vividness` | `1.4` at `1` (`1.0` at `0.5`) | `1.7` at `1` (`1.1` at `0.5`) | Pull colour out of dim `dusk` and `night` shadows | Deeper greens and violets in `night` and `dusk` without clipping `moss` |
| `brightness-alteration.stops` / `warmth` | `0.30` / `0.16` | `0.48` / `0.20` | Lift `dusk` and `night` shadows out of black mud | `night` and `dusk` read clearly; `moss`, `forest`, and `room` stay warm and unclipped |

#### 2. `docs/drafts/gm-045/lsd-draft.json` (sheet: `docs/drafts/gm-045/lsd-compare-sheet.jpg`, 198 KB)

| Effect / Parameter | Before (`main`) | After (`gm-045`) | Why | What was seen on the 5 scenes at 1 |
|---|---|---|---|---|
| `environmental-patterning.texture` / `depth` / `tint` | `1.0` / `0.40` / `0.35` | `0.40` / `0.50` / `0.50` | Recover crisp electric ridges on `dusk` without hitting `forest` sky | Crisp fine pastel ridges show on `dusk` slope; `forest` sky stays clean (`ceiling 0.85`) |
| `chromatic-aberration.clear` / `outward` | `0.33` / `0.45` | `0.15` / `0.30` | Let RGB edge fringes reach the centre on dark scenes | Electric cyan/magenta fringing now marks central trunks in `dusk` and window/door in `room` |
| `symmetrical-texture-repetition.texture` / `outward` / `solidity` | `0.85` / `0.80` / `0.70` | `0.30` / `0.30` / `0.78` | Overcome `LUMINANCE_FLOOR = 0.02` gate drop in `dusk` and `night` | Crisp 6-fold geometric rosettes emerge across `dusk` and `night` without hurting `room` |
| `brightness-alteration.stops` | `0.32` at `1` | `0.45` at `1` (`0.18` at `0.5`) | Raise dark-scene headroom | `night` and `dusk` lift cleanly; `moss`, `forest`, `room` stay unclipped |
| `contrast.pivot` / `amount` | `0.50` / `0.35` | `0.26` / `0.28` | Stop `contrast` from crushing `night` and `dusk` pixels below `0.5` into black | Immediate rescue of `night` shadow texture; `moss` and `forest` stay crisp |
| `colour-shifting.amount` / `tint` | `0.28` / `0.20` | `0.44` / `0.38` (`spare 1.0` kept) | Drive chromatic shifting in dark low-chroma scenes while sparing highlights | Unmistakable green/magenta shifting on `dusk` and `night`; `forest` sky and `room` window stay white |

#### 3. `docs/drafts/gm-045/deliriants-draft.json` (sheet: `docs/drafts/gm-045/deliriants-compare-sheet.jpg`, 110 KB; also includes Part A's sound changes)

| Effect / Parameter | Before (`main`) | After (`gm-045`) | Why | What was seen on the 5 scenes at 1 |
|---|---|---|---|---|
| `projections` position in `effects` | Slot 2 (before blur, dimming, contrast) | Slot 6 (after `contrast`, before `visual-haze` and `apparitions`) | Stop blur (`0.015`), dimming (`-1.2`), and `-0.18` contrast from wiping out the writing | Writing strokes jump from unreadable smudge to razor-sharp legibility on all five scenes (`moss`, `forest`, `dusk`, `night`, `room`) |
| `projections.solid` | `0.35` | `0.46` | Make writing readable over busy moss and dark night without looking like an opaque sticker on `room` | Clean legible pages on `moss`, `forest`, `dusk`, and `night`, still blending naturally onto the `room` wall |
| `projections.panels` / `drawing` / `frames` | `1.5` / `0.9` / `0.8` | `2.0` / `1.0` / `1.0` | Populate wall-less busy scenes with two full pages, clear head drawing, and floor wire frames | Two pages, pale head, and wire frames all read on `moss`, `dusk`, and `night` |
| `apparitions.dark` / `blur` | `0.50` / `0.01` | `0.20` / `0.005` | Allow placement on mid-tone busy ground (`moss`, `forest`) with readable silhouettes | Standing shadow figures stay legible without heavy white-halo outlines on `night` and `dusk` |
| `brightness-alteration.stops` | `-0.9` at `0.5`, `-1.2` at `1` | `-0.75` at `0.5`, `-0.95` at `1` | Keep dark ground visible in `night` while preserving dim dreary mood | `night` keeps mossy ground texture; `room`, `moss`, and `forest` stay dim and brown |

#### 4. `docs/drafts/gm-045/ketamine-draft.json` (sheet: `docs/drafts/gm-045/ketamine-compare-sheet.jpg`, 85 KB)

| Effect / Parameter | Before (`main`) | After (`gm-045`) | Why | What was seen on the 5 scenes at 1 |
|---|---|---|---|---|
| `visual-haze.lightness` / `density` | `0.45` / `0.36` at `1` (`0.22` at `0.55`) | `0.30` / `0.26` at `1` (`0.16` at `0.55`) | Remove flat milky pale grey wash over `night` and `dusk` | Dark moss and forest trunks stay readable through haze and tunnel frame on `night` and `dusk`; lit scenes look virtually unchanged |
