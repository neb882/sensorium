# Reply 044: tuning the five drafts by eye and ear, and designs for what cannot be tuned

**Answered:** 2026-12-06. **Profile branch:** `gm-044` (made from `origin/main` `c19fb5c`, keeping `web/profiles/` untouched; Part A head commit `57c696e`). **Clips folder (local, uncommitted):** `out/gm-044/`. Every tuned figure below is a proposal with standing `guessed`; nothing here counts as evidence that a replication matches lived experience until a human rates it.

**Inputs used:**
- Forest walk with crisp birdsong every 2 to 4 seconds (`out/clips/postfire2.webm`, 30.0 s, 29.97 fps, stereo Opus 48 kHz; levelled RMS `-25.8 dB`, peak `-1.0 dB`): used for DMT, ketamine, LSD, and psilocybin (and cross-checked on deliriants).
- Dim indoor hallway with continuous speech and 60 Hz hum (`out/gm-044/indoor_room_speech.mp4`, 24.0 s, 24 fps, built from a synthetic hallway image plus public-domain `web/sounds/voices/poe-alone.flac` and 60 Hz room hum; levelled RMS `-23.0 dB`, peak `-4.7 dB`): used for deliriants (and cross-checked on ketamine).
- Page renders were made through `tools/page_clip.mjs` (run via `bun` with the local Chromium binary, at `--height 360`), which applies the page's own sound renderer, loudness guard, flash counter, and `sensorium flash` / `sensorium loudness` checks. Iterative listening rounds between page renders used `sensorium.sound.render.render_sound` with `sensorium.sound.guard.level` and direct WAV playback after every round (2 listening rounds per draft, well within the 6-round cap).

---

## Part A: the sound of each draft, by ear

### Part A page-render summary (flash counts and loudness)

All five tuned drafts pass `uv run sensorium check` and `uv run sensorium loudness --against INPUT --level` (`status 0`, within the levelled input caps). Every clip is stored under `out/gm-044/`:

| Draft | Clip file (24 s, `rise=8`, `fall=8`, `height=360`) | `sensorium flash` worst quarter-window | Page flash count | Flash rule | Loudness (`--level`) |
|---|---|---|---|---|---|
| DMT | `out/gm-044/dmt-partA-course.mp4` | `4.0` flashes/s (from `13.85 s`; worst block `6.5`, share `15.3%`) | `4.50` flashes/s (`0.167` share) | **OVER THE LIMIT** (warning: picture still untuned from `origin/main`; fixed in Part B/C) | Within caps (`status 0`, loudest 0.4 s `-14.80 dB` vs cap `-13.75 dB`) |
| Deliriants | `out/gm-044/deliriants-partA-course.mp4` | `0.5` flashes/s (from `0.12 s`; worst block `1.0`, share `0.0%`) | `0.50` flashes/s (`0.000` share) | Within limit | Within caps (`status 0`, loudest 0.4 s `-18.87 dB` vs cap `-17.29 dB`) |
| Ketamine | `out/gm-044/ketamine-partA-course.mp4` | `1.0` flashes/s (from `1.23 s`; worst block `1.0`, share `0.0%`) | `1.00` flashes/s (`0.000` share) | Within limit | Within caps (`status 0`, loudest 0.4 s `-17.05 dB` vs cap `-13.75 dB`) |
| LSD | `out/gm-044/lsd-partA-course.mp4` | `1.0` flashes/s (from `5.44 s`; worst block `1.0`, share `0.0%`) | `1.00` flashes/s (`0.000` share) | Within limit | Within caps (`status 0`, loudest 0.4 s `-14.67 dB` vs cap `-13.75 dB`) |
| Psilocybin | `out/gm-044/psilocybin-partA-course.mp4` | `0.5` flashes/s (from `2.40 s`; worst block `1.0`, share `0.0%`) | `0.50` flashes/s (`0.000` share) | Within limit | Within caps (`status 0`, loudest 0.4 s `-15.81 dB` vs cap `-13.75 dB`) |

---

### 1. DMT (`docs/drafts/gm-044/dmt-draft.json`)

**What was wrong in the baseline by ear (most serious first):**
1. **Severe volume collapse at 0.7 and 1.0:** On the levelled forest input (`-25.8 dB`), steady `0.4` measured `-33.8 dB`, `0.7` dropped to `-43.9 dB`, and `1.0` collapsed to `-46.6 dB` (`-20.8 dB` under the input). Entering breakthrough sounded as if the audio had died. Two stacked settings caused it: `auditory-suppression.quieting` (`0.85`, `-16.5 dB`) plus the final `auditory-distortion` `room` (`0.6`) with `keep` omitted (`0.0`), which dragged even the added `tinnitus` signals down another ~8 dB.
2. **Relentless dry Geiger-counter clicking across the peak:** `tinnitus.crackle` (`0.6` to `1.0` at `15` to `60` clicks/s) dominated `0.7` and `1.0` as dry mechanical plastic clicks, bearing no resemblance to Video 1's breakthrough buzz (`04:01` to `04:08`) or Videos 9 and 11's weighty sub-bass hall.
3. **Static piercing 4.3 kHz whine pinned at 1.0:** `tinnitus.whine` stayed flat at `1.0` from `0.44` all the way to `1.0`, acting like a glued-on mosquito tone instead of peaking at liftoff and stepping back once breakthrough opens (Video 1 `04:02`, Video 9 `00:41`, Video 11 `00:59`).
4. **No metallic comb sweep or stereo circling during come-up, and muddy 30 Hz chop pinned at 1.0:** The come-up (`0.2` to `0.65`) lacked the sweeping metallic shimmer and spatial swirl heard in Video 1 (`03:36` to `04:01`) and Video 9 (`00:15` to `00:35`), while `pulse` (`0.8` depth at `30 Hz`) stayed pinned at `1.0` and chewed the already-crushed scene into muddy rumble.
5. **Thin sawtooth drone and buried bright room:** `tinnitus.drone` (`edge: 1.0`) sounded thin and raspy over a room reverb whose missing `keep: 1.0` erased its bright cathedral tail.

**Changes made (2 listening rounds, verified in `dmt-partA-course.mp4`):**

| Effect / Parameter | Before (`web/profiles/dmt-draft.json`) | After (`docs/drafts/gm-044/dmt-draft.json`) | Why | What was heard after |
|---|---|---|---|---|
| `auditory-enhancement` (`amount`, `warm`, `wide`) | `amount` to `1` (`0.5` at `0.083`), `warm: 0.3`, `wide: 0.5` | `amount` to `1` (`0.55` at `0.083`, `0.85` at `0.25`), `warm: 0.45`, `wide: 0.7` | Give early birdsong fuller body and stereo width before the peak wash. | Crisp, gleaming opening forest that opens up smoothly into stereo space. |
| `auditory-distortion` (added pre-tinnitus scene comb/echo) | Absent | `mix` `0` at `0.15` to `0.55` at `0.66`, `0.35` at `1`; `delay: 3.2`, `feedback: 0.55` to `0.70`, `sweep: 0.65`, `rate: 0.25`; `echo` `0` to `0.30`, `gap: 140`, `repeats: 0.45`; `keep: 1.0` | Put sweeping metallic resonance and short ringing echoes on the scene during come-up without combing the `118 Hz` drone. | Natural bird calls turn unmistakably metallic and alien through `0.25` to `0.66` while holding full level. |
| `orbit` (added) | Absent | `orbit` `0` at `0.15` to `0.45` at `0.66`, `0.25` at `1`; `turns: 0.14` | Add gentle circling spatial disorientation during liftoff. | Birdsong and metallic comb sweep smoothly around the head through the come-up. |
| `auditory-suppression` (`quieting`, `muffling`, `cutoff`) | `quieting` `0` to `0.85`, no `muffling` | `quieting` `0` to `0.42`; `muffling` `0` to `0.42`; `cutoff: 2000` | Recede and soften natural transients without collapsing peak output by `20 dB`. | Steady `1.0` rose from `-46.6 dB` to `-33.9 dB` (`+12.7 dB` recovery); birds melt into the bright wash rather than poking through harshly. |
| `pulse` (`pulse`, `pace`, `wah`) | `pulse` to `0.8` at `1`; `pace` `2` to `30` held to `1`; `wah` to `0.5` | `pulse` peaks `0.7` at `0.62`, eases to `0.2` at `1`; `pace` `2` to `28` by `0.72`; `wah` peaks `0.5` at `0.65`, eases to `0.2` at `1` | Keep the accelerating breakthrough flutter while letting the peak open into a clean resonant hall instead of constant chop. | Dramatic accelerating tremor around `0.5` to `0.7` that releases cleanly into the vast vibrating peak. |
| `tinnitus` (`whine`, `pitch`, `wobble`, `drone`, `edge`, `beat`, `crackle`, `rate`) | `whine` `0.3` at `0.04` to `1` held to `1`; `drone` `edge: 1.0`, `beat: 1.5`; `crackle` to `1` at `60/s` | `whine` smooth ramp `0.15` at `0.08`, peaks `0.9` at `0.48`, steps down to `0.15` at `0.78` and `0.08` at `1`; `drone` `edge` `0.58` to `0.75`, `beat: 1.4`; `crackle` brief threshold rush (`0.28` at `0.60`, `0.0` at `1.0`, `rate` up to `48`) | Match the carrier-whine handoff into the `118 Hz` breakthrough drone, remove non-stop dry Geiger clicks at `1.0`, and warm the buzz. | Liftoff whine soars smoothly and hands off cleanly into a resonant `118 Hz` vibrating space; zero dry clicking at `1.0`; gentle downward glide on come-down. |
| `auditory-distortion` (peak room) | `room` to `0.6`, `decay: 6.0`, `damping: 0.1`, `keep` omitted (`0.0`) | `room` `0` at `0.45` to `0.50` at `1`, `decay: 5.5`, `damping: 0.12`, **`keep: 1.0`** | Preserve full energy in the bright cathedral tail after `tinnitus`. | Vast, gleaming, bright hall wrapping both the `118 Hz` drone and distant metallic bird tails; course RMS `-27.9 dB` (`-2.1 dB` vs input). |

**What built effects could not reach:**
- **True broadband white-noise rush / tearing wash** at breakthrough (Video 10/11): `tinnitus.crackle` only generates discrete `2` to `6 ms` clicks, not continuous band-limited roar.
- **Formant / vocal-like resonant synth swoops and crystalline harmonic chimes** (Videos 9 and 11, `600` to `1500 Hz` sweeps over sub-bass): `tinnitus` only synthesizes one fundamental drone plus one sine whine.
- **Full breakthrough level lift above the opening scene** (`+12 dB` in Video 1): the loudness guard intentionally caps output at the levelled input's peak/window ceilings, so the peak holds steady presence rather than surging louder than the forest.

---

### 2. Deliriants (`docs/drafts/gm-044/deliriants-draft.json`)

**Constraint kept verbatim:** Every parameter of `auditory-hallucination` (`amount`, `voices`, `whisper`, `talk`, `near`, `spread`, `vary`, `deep`) was left bit-for-bit identical to `web/profiles/deliriants-draft.json`.

**What was wrong in the baseline by ear (most serious first):**
1. **No brooding dark low room drone:** Between voice bursts the room fell back to thin air and heartbeat alone, missing the oppressive low `50` to `70 Hz` dread heard in Videos 2, 4, 5, and 12.
2. **Built `auditory-misinterpretation` was unused:** Real room air, hum, and speech never morphed into ghostly phantom speech cadence (explicitly noted in Request 044).
3. **Unscaled pre-voices room (`keep: 0`) plus heavy `quieting` (`0.35`) muddied and recessed the room:** The first `auditory-distortion` (`room: 0.6`, `keep` omitted) stacked with the final `room: 0.3` (`keep: 1`) and dropped `0.7` by `-5.8 dB`, leaving the underlying room dull and hollowed out.
4. **Dry popping crackle burst (`60/s` at `0.25` per wave):** Around `16 s` the periodic crackle sounded like crisp dry frying-pan pops sitting right on the ear rather than distant tape/room static.
5. **No subtle pitch unease on real room sound:** Real speech and room ambience stayed rock-steady in pitch while everything around them hallucinated.

**Changes made (2 listening rounds, verified on both indoor speech/hum and forest wind, and in `deliriants-partA-course.mp4`):**

| Effect / Parameter | Before (`web/profiles/deliriants-draft.json`) | After (`docs/drafts/gm-044/deliriants-draft.json`) | Why | What was heard after |
|---|---|---|---|---|
| `auditory-suppression` (`muffling`, `quieting`, `cutoff`) | `muffling` to `0.85`, `quieting` to `0.35`, `cutoff` `1500` to `800` | `muffling` to `0.72`, `quieting` to `0.18`, `cutoff` `1500` to `850` | Keep the room dull and enclosed without collapsing level before `auditory-misinterpretation`. | Steady indoor levels hold tightly (`-1.8`, `-1.9`, `-0.9 dB` across `0.4`, `0.7`, `1.0`). |
| `auditory-misinterpretation` (added) | Absent | `amount` `0` at `0.25`, `0.45` at `0.5`, `0.8` at `1`; `every` `11` to `6.5`; `length: 2.2`; `bands: 14` | Turn room hum, air, and outdoor wind into phantom speech rhythm so voices grow out of the scene itself. | On indoor speech/hum, ambient hum subtly mutters between lines; on forest wind, breeze and birds take on eerie ghostly vocal cadences. |
| `knocks` (`amount`, `every`, `steps`, `near`) | `amount` `0.5` at `0.5`, `0.9` at `1`; `every` `20` to `10`; `steps: 0.3`; `near: 0.4` | `amount` `0.55` at `0.5`, `0.9` at `1`; `every` `18` to `9`; `steps: 0.35`; `near: 0.45` | Slightly clearer spatial presence alongside the brooding hum and voices. | Distinct wooden knocks and soft footsteps sit naturally off-axis in the dark hallway. |
| `auditory-distortion` (pre-voices) | `room` `0.2` at `0.5`, `0.6` at `1`, `decay` `2.5` to `3.5`, `damping: 0.7`, `keep` omitted (`0.0`); `waver: 0` | `waver` `0` at `0.3`, `10` at `0.5`, `16` at `1`, `pace: 0.32`; `room` `0.15` at `0.5`, `0.3` at `1`, `decay: 2.8`, `damping: 0.75`, **`keep: 1.0`** | Stop double-muddying the room and add subtle uncanny pitch drift to real room speech. | Narrator's real voice subtly destabilizes while room ambience stays cohesive and full. |
| `heartbeat` (`amount`) | `0.4` at `0.5`, `0.8` at `1` | `0.35` at `0.5`, `0.75` at `1` (same `rate` `55` to `48`) | Leave low-end headroom for the added `56 Hz` dark room drone. | Slow, heavy thump sits cleanly beside the low hum without crowding peaks. |
| `tinnitus` (`drone`, `hum`, `edge`, `beat`, `crackle`, `rate`) | No `drone`; `crackle` 4 waves at `0.1` (`0.5`) and `0.25` (`1`), `rate: 60` | Added `drone` `0` at `0.25`, `0.45` at `0.5`, `0.85` at `1`, `hum: 56`, `edge: 0.22`, `beat: 0.35`; softened `crackle` waves to `0.04` (`0.5`) and `0.09` (`1`), `rate: 48` | Add oppressive low-frequency room dread (Videos 2, 4, 5, 12) and stop crackle bursts from sounding like dry plastic pops. | Dark continuous `56 Hz` undertone binds the hallway together; crackle blends softly into the final dark room tail as faint eerie static haze. |
| `auditory-hallucination` | Unchanged | **Unchanged verbatim** | Keep the voices exactly as approved. | Voices remain clearly audible and eerie, now anchored in a dark cohesive room rather than floating over thin silence. |
| `auditory-distortion` (post-voices room) | `room` to `0.3`, `decay: 3.0`, `damping: 0.7`, `keep: 1` | `room` to `0.32`, `decay: 3.0`, `damping: 0.7`, `keep: 1` | Keep unified dark 3 s hall tail over voices, knocks, and static. | Entire mix shares one believable dim space (`course` RMS `-24.1 dB`, `-1.1 dB` vs input). |

*(Note: `auditory-suppression` `blinks` and `dip` for closed-eye spells are evaluated and set in Part C.)*

**What built effects could not reach:**
- **Harsh roaring broadband static bursts** (Video 4's 6-second tape/TV static waves every ~39 s): `tinnitus.crackle` cannot produce continuous dense noise, only discrete clicks.
- **Unintelligible syllable-level warping of `auditory-hallucination`:** Kept untouched as instructed; even aside from that constraint, a granular/time-stretch smear does not exist among the ten sound effects.

---

### 3. Ketamine (`docs/drafts/gm-044/ketamine-draft.json`)

**What was wrong in the baseline by ear (most serious first):**
1. **Large `-10.6 dB` volume drop at `1.0`:** On the levelled forest clip (`-25.8 dB`), steady `1.0` fell to `-36.4 dB` (`-10.6 dB` under input), making the peak feel distant and thin rather than the planned ~`4 dB` under the input (`docs/PLAN.md`).
2. **Sub-low `45 Hz` growl (`beat: 0.8`) sat disconnected from sharp birdsong:** The drone sat too low for full mid-bass weight while `auditory-suppression` (`cutoff: 1200`) thinned out the upper spectrum without warm low-mid compensation.
3. **Missing detached pitch drift, slow cavernous echo wash, and slow spatial floating:** Without subtle `waver`, distant `echo`, and slow `orbit`, the comb and room sounded static rather than drifting away from the body (Video 1 ketamine `02:27` to `02:49`).
4. **Pulse pace (`0.8 Hz`, every `1.25 s`) was faster than Video 1's measured `2.6 s` swell (`0.38` to `0.40 Hz`).**

**Changes made (2 listening rounds, verified on both forest birdsong and indoor speech/hum, and in `ketamine-partA-course.mp4`):**

| Effect / Parameter | Before (`web/profiles/ketamine-draft.json`) | After (`docs/drafts/gm-044/ketamine-draft.json`) | Why | What was heard after |
|---|---|---|---|---|
| `auditory-enhancement` (added, warm-only) | Absent | `amount` `0` to `0.4` at `0.5`, `0.7` at `1`; `bright: 0.0`, `warm: 1.0`, `wide: 0.3` | Give low-mid body before muffling so high-cut does not drain overall level. | Indoor speech holds `-1.1 dB` course delta; forest birdsong course holds `-3.2 dB` delta (right beside Video 1's `-4 dB`). |
| `auditory-suppression` (`muffling`, `quieting`, `cutoff`) | `muffling` to `0.6`, `quieting` to `0.05`, `cutoff: 1200` | `muffling` `0.22` at `0.4`, `0.48` at `0.7`, `0.68` at `1`; `quieting: 0.0`; `cutoff` `1900` to `1500` at `0.6`, `1250` at `1` | Preserve the hollow distant character without double-cutting level via `quieting`. | Smooth progression from open air to muted, far-off cavern; speech stays softly recognizable yet disembodied. |
| `auditory-distortion` (`mix`, `feedback`, `delay`, `sweep`, `rate`, `waver`, `pace`, `echo`, `gap`, `repeats`, `room`, `decay`, `damping`, `keep`) | `mix` to `0.6`, `delay: 7.0`, `sweep: 0.7`, `rate: 0.15`, `room` to `0.45`, `decay: 3.0`, `damping: 0.6`, `keep: 1.0`; no `waver`, no `echo` | `mix` to `0.6`, `feedback` `0.65` to `0.82`, `delay: 7.5`, `sweep: 0.72`, `rate: 0.14`; added `waver` `0` to `22` (`pace: 0.22`), `echo` `0` to `0.26` (`gap: 340`, `repeats: 0.5`), `room` `0` to `0.52`, `decay: 4.0`, `damping: 0.58`, `keep: 1.0` | Deepen the metallic tube-like hollowness and add detached floating drift and cavernous tail. | Unmistakably hollow, floating, tunnel-like space on both birdsong and human voice, with slow detached pitch sag and long damped decay. |
| `pulse` (`pulse`, `pace`, `wah`) | `pulse` to `0.35`, `pace: 0.8`, `wah` to `0.3` | `pulse` to `0.28`, `pace: 0.4` (`2.5 s` period), `wah` to `0.26` | Match Video 1 ketamine's measured `2.6 s` swell and avoid crushing troughs. | Slow, narcotic breathing wave across the cavern wash instead of choppy `1.25 s` pulsing. |
| `orbit` (added) | Absent | `orbit` `0` at `0.3` to `0.22` at `1`; `turns: 0.05` (`20 s` per turn) | Subtle spatial detachment as intensity rises. | Gentle, barely-conscious drift across stereo space without gimmicky spinning. |
| `tinnitus` (`drone`, `hum`, `edge`, `beat`) | `drone` `0` at `0.6`, `0.4` at `0.8`, `1.0` at `1`; `hum: 45`, `edge: 0.3`, `beat: 0.8` | `drone` `0` at `0.5`, `0.45` at `0.75`, `1.0` at `1`; `hum: 54`, `edge: 0.2`, `beat: 0.45` | Shift slightly up from `45 Hz` to `54 Hz` with smoother beating so the deep cavern rumble has warm weight on ordinary speakers. | Smooth, enveloping low hollow rumble that carries the peak void cleanly. |

**What built effects could not reach:**
- **True time-stretching / pitch-down slowing of voices and transients** (dissociative slow-motion speech): `auditory-distortion.waver` swings pitch up and down around unison rather than pitching down steadily.
- **Steeper low-pass / underwater band-pass** at the top: `auditory-suppression` is a 12 dB/oct filter; on high-frequency-only birdsong, steep high-end attenuation still drops RMS more than on broadband indoor audio (`-10.4 dB` at steady `1.0` on birdsong vs `-1.6 dB` on indoor speech).

---

### 4. LSD (`docs/drafts/gm-044/lsd-draft.json`)

**What was wrong in the baseline by ear (most serious first):**
1. **`follow: 0.8` with `build: 3.0 s` crushed `auditory-distortion` on every bird chirp:** Whenever a bird sang (`> 8 dB` jump), `follow` reset the comb and metallic echoes down to `20%` strength for the next `3 s`, right on the very sound that should ring and echo. At `0.4` and `0.7` the forest sounded almost completely dry.
2. **Low `keep: 0.3` further buried the metallic ring and `150 ms` echoes.**
3. **Missing Video 1 lysergamide's `2.2 s` breathy swell (`pulse`) and bright shimmering `room` tail:** Birdsong stopped abruptly instead of blooming into a crisp sparkling acoustic space.
4. **Understated stereo enhancement and circling (`orbit: 0.3` at `0.08` turns/s, `enhancement: 0.4`):** Too faint to deliver LSD's signature bright, crystalline, moving-around-the-head clarity (`docs/PLAN.md`).
5. **Low `55 Hz` drone duplicated ketamine/psilocybin's bass register** instead of Video 1 lysergamide's higher, airier soft hum (`240` to `425 Hz` measured; `hum` caps at `160 Hz`).

**Changes made (2 listening rounds, verified in `lsd-partA-course.mp4`):**

| Effect / Parameter | Before (`web/profiles/lsd-draft.json`) | After (`docs/drafts/gm-044/lsd-draft.json`) | Why | What was heard after |
|---|---|---|---|---|
| `auditory-enhancement` (`amount`, `bright`, `warm`, `wide`) | `amount` to `0.4`, `bright: 0.5`, `warm: 0`, `wide: 0.4` | `amount` `0.3` at `0.25`, `0.55` at `0.5`, `0.8` at `1`; `bright: 0.85`, `warm: 0.1`, `wide: 0.85` | Give unmistakable crisp presence and wide stereo clarity from `0.25` upward. | Forest immediately opens up, sparkles, and widens cleanly with zero harshness or guard clipping. |
| `auditory-distortion` (`mix`, `feedback`, `delay`, `sweep`, `rate`, `echo`, `gap`, `repeats`, `room`, `decay`, `damping`, `follow`, `build`, `jump`, `keep`) | `mix` to `0.4`, `feedback` `0.45` to `0.6`, `delay: 4.0`, `echo` to `0.3`, `gap: 150`, `repeats: 0.35`, no `room`, `follow` to `0.8`, `build: 3`, `jump: 8`, `keep: 0.3` | `mix` to `0.48`, `feedback` `0.5` to `0.68`, `delay: 3.6`, `sweep: 0.65`, `rate: 0.32`; `echo` to `0.45`, `gap: 175`, `repeats: 0.45`; added bright `room` `0` at `0.25` to `0.3` at `1`, `decay: 2.0`, `damping: 0.2`; **`follow` lowered to `0.25`, `build: 1.0`, `jump: 12`, `keep: 0.85`** | Stop `follow` from killing the effect on every bird call; align `gap` (`175 ms`) to Video 1's measured `178 ms`; add bright airy shimmer tail. | Every bird chirp now blooms into crisp, crystalline, rhythmic metallic echoes and sweeping shimmer; steady levels hold within `-2.0` to `-0.7 dB` of input. |
| `orbit` (`orbit`, `turns`) | `orbit` to `0.3`, `turns: 0.08` | `orbit` `0.18` at `0.4`, `0.36` at `0.7`, `0.48` at `1`; `turns: 0.11` | Make sounds glide unmistakably around the head without jarring extremes (eased from `0.58` in Round 1 to `0.48` in Round 2). | Smooth, liquid stereo rotation around the listener that feels expansive rather than gimmicky. |
| `pulse` (added) | Absent | `pulse` `0` at `0.2`, `0.12` at `0.5`, `0.24` at `1`; `pace: 0.45` (`2.22 s`); `wah` to `0.18` | Add Video 1 lysergamide's measured `2.2 s` breathy swell. | Subtle rhythmic shimmer-breathing across the forest air without pumping. |
| `tinnitus` (`drone`, `hum`, `edge`, `beat`) | `drone` to `0.5`, `hum: 55`, `edge: 0.1`, default `beat` | `drone` `0` at `0.45`, `0.15` at `0.7`, `0.3` at `1`; `hum: 155`, `edge: 0.08`, `beat: 0.55` | Move to the highest airy fundamental `tinnitus` allows (`155 Hz`) and ease level from Round 1's `0.5` to `0.3` so it never sticks out as an organ note in quiet gaps. | Whisper-soft airy harmonic sheen supporting the crystalline space cleanly. |

**What built effects could not reach:**
- **Soft airy hum in the `240` to `425 Hz` band** (Video 1 lysergamide, measured): `tinnitus.hum` caps at `160 Hz` and `tinnitus.pitch` starts at `1000 Hz`, leaving a gap between `160` and `1000 Hz`.
- **Stereo ping-pong / Haas-spread echoes:** `auditory-distortion.echo` delays left and right together rather than bouncing reflections across ears (partially compensated by `orbit` after it).

---

### 5. Psilocybin (`docs/drafts/gm-044/psilocybin-draft.json`)

**What was wrong in the baseline by ear (most serious first):**
1. **`follow: 0.8` with `build: 3.0 s` suppressed the lush echoes, pitch waver, and warm reverb right when birds sang:** Just as in LSD, transients reset `auditory-distortion` down to `20%`, making `0.4` sound almost dry and flattening the course build.
2. **Too close in acoustic character to LSD:** Both read mainly as clean reverb over dry chirps. Psilocybin needed a clearly **warmer, deeper, rounder, organically pitch-wavering and breathing** woodland character distinct from LSD's crisp crystalline sparkle.
3. **Echo gap (`250 ms`) was slightly tighter than Video 1 psilocybin's measured `300 ms` wide echoing wash, and spatial movement (`orbit`) was absent.**

**Changes made (2 listening rounds, verified in `psilocybin-partA-course.mp4`):**

| Effect / Parameter | Before (`web/profiles/psilocybin-draft.json`) | After (`docs/drafts/gm-044/psilocybin-draft.json`) | Why | What was heard after |
|---|---|---|---|---|
| `auditory-enhancement` (`amount`, `bright`, `warm`, `wide`) | `amount` to `0.5`, `bright: 0.4`, `warm: 1.0`, `wide: 0.3` | `amount` `0.25` at `0.2`, `0.5` at `0.5`, `0.75` at `1`; `bright: 0.25`, `warm: 1.0`, `wide: 0.45` | Emphasize warm earthen low-mids over high sparkle, clearly separating psilocybin from LSD. | Rich, mellow, enveloping woodland tone even at `0.4`. |
| `auditory-distortion` (`mix`, `feedback`, `delay`, `sweep`, `rate`, `waver`, `pace`, `echo`, `gap`, `repeats`, `room`, `decay`, `damping`, `follow`, `build`, `jump`, `keep`) | `mix` to `0.35`, `delay: 5.0`, `waver` to `35` at `0.5 Hz`, `echo` to `0.35`, `gap: 250`, `repeats: 0.45`, `room` to `0.3`, `decay: 3`, `damping: 0.5`, `follow` to `0.8`, `build: 3`, `jump: 8`, `keep: 1` | `mix` to `0.26`, `feedback` `0.35` to `0.48`, `delay: 6.2`, `sweep: 0.55`, `rate: 0.2`; `waver` `0` at `0.15`, `18` at `0.5`, `30` at `1`, `pace: 0.35`; `echo` `0` at `0.15`, `0.26` at `0.5`, `0.36` at `1`, `gap: 300`, `repeats: 0.5`; `room` `0` at `0.2` to `0.36` at `1`, `decay: 3.6`, `damping: 0.5`; **`follow` lowered to `0.2`, `build: 1.2`, `jump: 12`, `keep: 1.0`** | Let birdsong bloom into warm `300 ms` echoes (Video 1 measured `300 ms`) and lush `3.6 s` woodland space; slow organic `0.35 Hz` pitch bend (`30 cents` max, eased from Round 1's `38` so it feels dreamy rather than seasick). | Unmistakably lush, warm, breathing forest wash: calls bend gently in pitch and float off into soft, long echoes. Course RMS `-27.4 dB` (`-1.6 dB` vs input); steady `1.0` `-32.7 dB` (`-6.2 dB`, recovered from Round 1's `-7.8 dB`). |
| `pulse` (`pulse`, `pace`, `wah`) | `pulse` to `0.3`, `pace: 0.3`, `wah` to `0.15` | `pulse` `0.06` at `0.2`, `0.16` at `0.5`, `0.28` at `1`; `pace: 0.3`; `wah` to `0.2` | Deepen warm low-pass breathing slightly while keeping overall level near `-4 dB` under input. | Gentle organic breathing wave across the forest air. |
| `orbit` (added) | Absent | `orbit` `0` at `0.3` to `0.25` at `1`; `turns: 0.06` (`16.7 s` per turn) | Subtle slow spatial warmth without LSD's faster circling. | Forest feels alive and softly shifting around the listener. |
| `tinnitus` (`drone`, `hum`, `edge`, `beat`) | `drone` curve to `0.6` + 8 s wave `0.25`; `hum: 70`, `edge: 0.15`, `beat: 0.3` | `drone` curve `0` at `0.25`, `0.3` at `0.5`, `0.65` at `1` + 8 s wave `0.2`; `hum: 72`, `edge: 0.12`, `beat: 0.35` | Keep a soft, slowly breathing warm earthen undertone that never pokes out harshly in quiet moments. | Warm low hum swells softly beneath the woodland echoes and recedes cleanly on come-down. |

**What built effects could not reach:**
- **Breathing pulse locked to the visual `4.3 s` period (`0.233 Hz`):** `pulse.pace` bottoms out at `0.3 Hz` (`3.33 s`), so the audio breath runs slightly faster than the picture's `4.3 s` breathing wave and cannot lock phase to it.
- **Slowly descending tonal drone (`673 Hz` down to `207 Hz` in Video 1 psilocybin):** `tinnitus.hum` caps at `160 Hz` and has no long non-repeating downward glide over time.


---

## Part B: how each draft's picture follows the sound (`hears`)

**Profile branch commit for Part B:** `2e6492d` on `gm-044`. All three updated profiles pass `uv run sensorium check` and were watched directly in `tools/page_clip.mjs` renders on `out/clips/postfire2.webm` (20 s, `--intensity 0.9 --rise 3 --fall 0 --height 360`, chosen so eyes stay open across the sudden bird calls at `0.5`, `2.0`, `4.9`, `11.4`, `13.8`, and `16.5 s`).

### Part B page-render summary (flash counts and loudness)

| Draft | Clip file (20 s, `intensity=0.9`, `rise=3`, `height=360`) | `sensorium flash` worst quarter-window | Page flash count | Flash rule | Loudness (`--level`) |
|---|---|---|---|---|---|
| DMT | `out/gm-044/dmt-partB-hears.mp4` | `4.0` flashes/s (from `15.75 s`; worst block `6.5`, share `10.9%`) | `4.50` flashes/s (`0.122` share) | **OVER THE LIMIT** (warning: caused by untuned `geometry.restyle` flipping whole-frame filled vs outline palettes at `~2/s`, fixed in Part C) | Within caps (`status 0`) |
| LSD | `out/gm-044/lsd-partB-hears.mp4` | `1.0` flashes/s (from `3.34 s`; worst block `1.0`, share `0.0%`) | `1.00` flashes/s (`0.000` share) | Within limit | Within caps (`status 0`) |
| Psilocybin | `out/gm-044/psilocybin-partB-hears.mp4` | `0.5` flashes/s (from `1.13 s`; worst block `1.0`, share `0.0%`) | `0.50` flashes/s (`0.000` share) | Within limit | Within caps (`status 0`) |

### Changes made and what was seen on the bird-call test clip

1. **DMT (`docs/drafts/gm-044/dmt-draft.json`):**
   - `colour-shifting.amount`: Lowered resting curve from `1.0` at `1` (`0.85` at `0.58`, `0.91` at `0.66`) down to `0.68` at `0.84` to `1.0` (`0.55` at `0.44`, `0.62` at `0.58`, `0.65` at `0.66`), and raised `onset` depth from `0.25` to `0.32` at `1` (`0.12` at `0.25`, `0.20` at `0.45`, `0.26` at `0.66`). Before, resting `1.0` clipped `onset` completely at the top of the range; now sudden chirps during the open-eye come-up (`00:01` to `00:02`) visibly snap hue palettes cleanly without ceiling-clipping.
   - `brightness-alteration.stops`: Kept `onset`, eased depth from `0.5` to conservative `0.38` stops at `1` (`0.28` at `0.44`, `0.34` at `0.66`) to give clear transient brightness pops without aggravating flash swings.
   - `geometry.shine`: Kept `level`, tuned depth slightly up from `0.6` to `0.65` at `1` (`0.30` at `0.58`, `0.42` at `0.74`).
   - `geometry.glow`: Split across **`low`** (`0.55` at `1`, tracking sub-350 Hz bass swells as measured in Video 11) plus **`level`** (`0.22` at `1`, total `+0.77` over resting `1.6`), so both bass-heavy music and outdoor birdsong visibly brighten the wheel pods and central being (`00:05`, `00:11` to `00:12`, `00:16` to `00:17` in `dmt-partB-hears.mp4`).

2. **LSD (`docs/drafts/gm-044/lsd-draft.json`):**
   - `colour-shifting.amount`: Switched from jumpy `onset` (`0.16` depth = `+57%` of resting `0.28`) to smooth **`level`** at half the depth (`0.08` at `1`, `0.05` at `0.5`, `0.02` at `0.25`), matching Reply 042's finding that neither LSD reference snaps hue on sharp transients.
   - `chromatic-aberration.spread`: Added a subtle **`high`** binding (`0.005` at `0.5`, `0.010` at `1`, leaving the resting picture curve untouched). Watched in `lsd-partB-hears.mp4`: on every bird chirp (`00:05`, `00:11` to `00:12`, `00:16` to `00:17`), outer red/cyan colour fringes fan crisply outward while the hillside colours breathe gently without jarring snaps.

3. **Psilocybin (`docs/drafts/gm-044/psilocybin-draft.json`):**
   - `drifting.amount`: Switched feature from `level` (which reacted to wind rumble and footsteps) to **`high`** (`0.004` at `0.25`, `0.009` at `0.5`, `0.016` at `1`), so crisp bird calls drive the organic ripples.
   - `stepped-copies.reach` and `chromatic-aberration.spread`: Added **`high`** bindings (`0.022` max on `stepped-copies.reach`, already edge-masked with `place: -1, clear: 0.33`; `0.004` max on outer `chromatic-aberration.spread`), leaving every resting picture curve unchanged. Watched in `psilocybin-partB-hears.mp4`: quiet wind stretches (`00:07` to `00:10`) stay calm, and each bird call (`00:05`, `00:11` to `00:12`, `00:16` to `00:17`) blooms the outer-ring rays and fringes while leaving the centre trail undisturbed (matching Video 23's outer-ring answer).

4. **Ketamine (`ketamine-draft.json`) and Deliriants (`deliriants-draft.json`), left empty:**
   - **Decision:** Neither profile should hear the sound (`hears` left out).
   - **Why:** Reply 042 measured and checked the kept ketamine and deliriant references (Videos 2, 4, 5, 12, and 16) and found no transient sound-to-picture coupling. Ketamine visuals drift in detached, slow internal swells unrelated to outside noises, and deliriant hallucinations intrude unpredictably independent of room audio. Coupling either to audio peaks makes them feel like an audio visualizer rather than detached or unbidden perceptual shifts.

*(What profiles cannot yet express for `hears`: asymmetric slower fall, short `0.10` to `0.35 s` lag, a `0.6` to `2.5 kHz` mid-band feature, and a noise-floor gate. These are designed in Part D without workarounds.)*
