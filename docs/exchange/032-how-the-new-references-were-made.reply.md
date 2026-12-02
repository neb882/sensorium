# Reply 032: the gaps, and how the new references made them

**Answered:** 2026-12-02 (Part A pushed first; Part B appended video by video). **Scope:** compares the current drafts on `main` (`docs/drafts/lsd-1.json`, `psilocybin-3.json`, `ketamine-6.json`, `dph-datura-2.json`, and `web/profiles/ketamine.json`) against all 17 reference videos in `docs/REFERENCES.md` (videos 1 to 7 plus the ten newly kept videos 8 to 17) and the source lists in `docs/SUBSTANCES.md` and `docs/SOUND.md`. Faces are left out because the project draws none. Nothing here says whether any render or video resembles what a person sees, and no amounts of any substance are given.

---

## Part A: the gaps, class by class

### Ranked gaps across all classes

Ranked from largest visible or audible change to what a person experiences to smallest. Difficulty key: **easy** = settings or adding an already-built effect to a draft; **medium** = changing a built effect; **hard** = a new effect (or one needing a trained model).

| Rank | Class | Kind | Gap | Difficulty | References and makers |
|---:|---|---|---|---|---|
| 1 | Psychedelics (LSD, psilocybin, DMT) | Staple missing | **Colour shifting (`colour-shifting`)**: slow hue drift or partial-scene hue wash, listed in `docs/SUBSTANCES.md` for all three psychedelics and absent from every psychedelic draft | Hard (new effect) | 6 videos, 5 makers: videos 8 and 11 (Phosform), 14 (DonnyDynamic), 13 (voidmanbg), 10 (No_Resort_5697), 17 (brainbutter3), plus video 1 mescaline and DMT (Symmetric Vision) |
| 2 | Psychedelics (LSD, psilocybin, DMT) | Staple missing / Built wrong | **Surface-bound geometric patterning and full-frame geometry (`geometry`, `environmental-patterning`)**, plus `symmetrical-texture-repetition` churning on moving footage because its rosettes stay fixed to the screen | Hard (new effect / surface tracking) | 8 videos, 7+ makers: videos 1, 6, 7 (Symmetric Vision, Loka, Woodfield/Phosform, Bear From Void and others), 8 and 11 (Phosform), 10 (No_Resort_5697), 17 (brainbutter3) |
| 3 | All three classes | Staple missing | **Changed sound in every substance profile**: `auditory-suppression` is built (AU-03) and used by zero profiles; `auditory-distortion` (flanging, comb sweep, reverb, pitch/echo tails), `tinnitus` (DMT carrier-wave tone), and deliriant phantom voices/whispers are not built yet | Easy (wire `auditory-suppression`) to Hard (distortion, reverb, held-tone guard, phantom audio) | 9 videos, 7 makers: video 1 (Symmetric Vision), 4 (Stas Constantine), 8 and 11 (Phosform), 9 (Stas Constantine), 10 (No_Resort_5697), 12 (FEETMAN100), 13 (voidmanbg), 16 (Salt-Garlic-2696) |
| 4 | Psychedelics (LSD, psilocybin) | Built wrong | **Warp-only and edge-only colour fringes**: `chromatic-aberration` fringes fine unwarped foliage across the whole frame, whereas the references keep the unwarped middle clean and put fringes only along warped strokes or outer radial rays | Medium (add `fringe` to `drifting` + clear-middle dead zone on `chromatic-aberration` / `stepped-copies`) | 4 videos, 3+ makers: video 1 lysergamides and psilocybin (Symmetric Vision), 7 (Loka, Woodfield), 8 (Phosform) |
| 5 | Deliriants (DPH, datura) | Staple missing | **Non-face added things (`shadow-people`, drifting dark orbs, crawling specks, whirling surface lines)**: listed in `docs/SUBSTANCES.md` as the defining effect of the class, absent from `dph-datura-2.json` | Hard (new effect) | 4 videos, 3 makers: videos 2 and 4 (Stas Constantine), 5 (FEETMAN100, Stas Constantine, AzrielKekker), 12 (FEETMAN100) |
| 6 | Psychedelics (DMT) | Staple missing | **No DMT draft at all**: neither a low-intensity real-footage draft (gentle drift, warm colour enhancement, carrier drone) nor a staged come-up / full-frame symmetrical chamber exists | Easy (low-intensity draft over built effects) to Hard (spiral pull, full-frame geometry, staged build) | 4 videos, 4 makers: video 1 (Symmetric Vision), 10 (No_Resort_5697), 16 (Salt-Garlic-2696), 17 (brainbutter3) |
| 7 | Psychedelics (LSD, psilocybin, DMT) and Dissociatives | Staple missing / Built wrong | **Trails (`tracers`) absent from `lsd-1` and `psilocybin-3`, wrong in `web/profiles/ketamine.json`, and smooth-fading instead of discrete copies**: `docs/SUBSTANCES.md` lists `tracers` for all three psychedelics (and notes them as DMT's longest-lasting effect), yet both psychedelic drafts omit them because video 1 has no moving subject; meanwhile `web/profiles/ketamine.json` runs steady `tracers` where video 1 has static spatial copies; and built `tracers` draws one flat fade rather than 2 to 4 separate copies | Easy (add to psychedelic drafts; zero in video-1 ketamine) + Medium (discrete multi-copy stepping in `tracers`) | `docs/SUBSTANCES.md` (LSD, psilocybin, DMT) plus video 17 (brainbutter3) and Effect Index trail entries |
| 8 | Psychedelics (LSD, psilocybin, DMT) | Built wrong | **`drifting` is curl-only (no breathing/pinching or broad wave-drift mode) and folds into blobs above half strength**: references show equal swirl and pinch (video 1 LSD), smooth radial edge breathing (video 1 psilocybin, video 16 DMT), and broad horizontal wave drift (video 14 LSD) | Medium (add pinch/breathing and wave modes to `drifting`, soften high-amount folding) | 6 videos, 5 makers: video 1 (Symmetric Vision), 8 and 11 (Phosform), 13 (voidmanbg), 14 (DonnyDynamic), 16 (Salt-Garlic-2696) |
| 9 | Dissociatives (ketamine) | Staple missing | **Perspective distortion / inward wall pull, `frame-rate-suppression`, and `scenery-slicing`**: listed in `docs/SUBSTANCES.md` for ketamine, while `ketamine-6.json` has only flat centered `magnification` (`zoom` + `widen`) | Hard (new effects) | 3 videos, 3 makers: video 9 (Stas Constantine, far wall pulled inward while room edges stretch), 13 (voidmanbg, stepped horizontal slicing and choppy frame rate), 3 (dissociative tunnel), plus `docs/SUBSTANCES.md` |
| 10 | Deliriants (DPH, datura) | Staple missing / Built wrong | **Dark-room static/grain, subtle jittery drift, moving smoky haze, and slow blinks to black**: `dph-datura-2.json` is tuned solely to video 1's bright daylight bursts and omits `visual-noise` and subtle `drifting` completely, while built `visual-haze` and `dark-edge` are static instead of rolling smoke | Easy (add `visual-noise`, faint `drifting`, and darker base to a deliriant draft) + Medium (moving smoke in `visual-haze`/`dark-edge`, slow eyelid blinks) | 5 videos, 4 makers: video 1 (blinks), videos 2 and 4 (Stas Constantine: dark rooms, drifting, 10 s border smoke loop), 5 (FEETMAN100: blinks, dark haze), 12 (FEETMAN100: rolling pale floor mist), 15 (TwoSetViolaLol: dark-room chromatic static clouds and faint blur) |
| 11 | Psychedelics (psilocybin) and Dissociatives (ketamine) | Built wrong | **`stepped-copies` lacks a flat-topped clear central oval and localized off-centre patches**: `psilocybin-3` blurs/copies too close to the middle third where video 1 stays crisp; `ketamine-6` forces bursts across the whole centre or whole edge at one angle where video 1 masks localized patches (left, right, middle) at different angles | Medium (flat-topped dead zone in `place_weight` + off-centre feathered mask) | 2 videos, 2 makers: video 1 psilocybin and ketamine (Symmetric Vision), video 9 horizontal window doubling (Stas Constantine) |
| 12 | Deliriants (DPH, datura) | Built wrong | **Glare curve and burst doubling in `dph-datura-2.json`**: linear `brightness-alteration` clips highlights instead of reproducing video 1's concave shadow-and-midtone-lifting milky glare (`3.6..4.2x` shadows vs `1.2..1.3x` highs), and `dph-datura-2.json` still runs `double-vision` during bursts where video 1's PSF is smooth vertical blur with no discrete doubled peak | Easy (remove/lower burst `double-vision`, raise vertical blur to `0.013`) + Medium (concave gamma/screen glare curve) | Video 1 deliriant bursts (Symmetric Vision, measured in reply 030) and `docs/SUBSTANCES.md` (wide-pupil photophobia/glare) |
| 13 | Psychedelics (LSD, psilocybin, DMT) | Staple missing | **`visual-acuity-enhancement` (FX-18) is built on `main` but not yet in any draft**: listed in `docs/SUBSTANCES.md` for all three psychedelics (LSD, low-intensity psilocybin, DMT) and clear in both video 1 and video 8 | Easy (add built `visual-acuity-enhancement` to `lsd-1` and low-intensity `psilocybin-3`) | 2 videos, 2 makers: video 1 lysergamides and DMT (Symmetric Vision), video 8 stone wall and grass (Phosform), plus `docs/SUBSTANCES.md` |
| 14 | Dissociatives (ketamine) | Built wrong / Staple missing | **Stale `web/profiles/ketamine.json`, contrast ceiling in `ketamine-6`, and late coloured static specks**: the default ketamine profile still uses steady `tracers` and steady `double-vision` rather than `ketamine-6`'s bursts/surges/zoom; `contrast` caps below video 1's `+36%` surge; and `ketamine-6` omits the faint late ceiling static (`visual-noise`) seen in video 9 | Easy (promote `ketamine-6`, add low `visual-noise`) + Medium (wider `contrast` curve) | 2 videos, 2 makers: video 1 (Symmetric Vision), video 9 (Stas Constantine, faint coloured static `01:25..02:00`) |

### Class-by-class summary

- **Psychedelics (`lsd-1.json`, `psilocybin-3.json`, and missing DMT draft):**
  - *Staples missing:* `colour-shifting` (hard), surface-locked `environmental-patterning` and full-frame `geometry` (hard), `tracers` (easy to add, medium to make discrete copies), `visual-acuity-enhancement` (easy; already built as FX-18), `auditory-distortion` and DMT `tinnitus` (hard), and a DMT draft (easy at low intensity, hard at peak).
  - *Built but wrong:* `chromatic-aberration` fringes unwarped foliage instead of following warped strokes or outer radial rays (medium); `symmetrical-texture-repetition` stays screen-fixed and churns on moving footage (hard); `drifting` is curl-only with no breathing/pinch or wave-drift mode (medium); `stepped-copies` lacks a flat-topped clear central oval (medium).
- **Dissociatives (`ketamine-6.json` and `web/profiles/ketamine.json`):**
  - *Staples missing:* sound (`auditory-suppression` is easy to wire now; hollow metallic resonance and distant room reverb are medium/hard), `perspective-distortion` / inward wall pull, `frame-rate-suppression`, and `scenery-slicing` (hard), plus faint late `visual-noise` (easy).
  - *Built but wrong:* `web/profiles/ketamine.json` still runs steady `tracers` and steady `double-vision` where video 1 has localized spatial copy bursts (easy); `stepped-copies` cannot place bursts in localized left/right/middle masks at distinct angles (medium); `contrast` cannot reach video 1's `+36%` surge without clipping (medium).
- **Deliriants (`dph-datura-2.json`):**
  - *Staples missing:* non-face added things (`shadow-people`, drifting dark orbs, specks, whirling surface lines; hard), `visual-noise` and subtle jittery `drifting` (easy; already built), moving smoky haze / border smoke (medium), slow eyelid blinks to black (medium), and sound (`auditory-suppression` easy; phantom whispers and ringing hard).
  - *Built but wrong:* `dph-datura-2.json` chases video 1's bright daylight bursts rather than the gloomy dark-room static/haze common to videos 2, 4, 5, 12, and 15 (easy to rebalance), uses linear `brightness-alteration` where video 1's glare is a concave shadow/midtone-lifting gamma/screen wash (medium), keeps `double-vision` where video 1's burst PSF is smooth vertical blur (easy), and uses static `visual-haze`/`dark-edge` instead of rolling smoke (medium).

---

## Part B: how the new references made them

*(Appended video by video in separate pushes; the combined effect table, shared-technique summary, and prioritized build list will follow after video 17.)*

---

### 1. Video 8: *Stone Cold Sober ( LSD )* (Phosform, LSD, 114.4 s, 1280x720 at 30 fps)

A handheld countryside walk along a grassy footpath and dry-stone wall, opening unaltered (`00:00..00:12`), ramping through textured stone patterning (`00:32..00:51`), a selective pink-magenta ground wash (`01:12..01:22`), and heavy outer edge fringing and smearing (`01:36..01:41`), then returning cleanly to unaltered footage (`01:45..01:54`).

#### Effect 8.1: Outer-masked horizontal chromatic aberration and late edge smear (sure)
- **How it was made:** Red and blue channels are shifted apart mostly horizontally (a small radial component is also present) through a soft inverted radial mask that leaves the middle third completely untouched. In the late peak (`01:36..01:41`), a stepped directional edge smear / chromatic echo stacks on top of the outer fringe along the stone wall top.
- **Evidence in the frames:** Unaltered opening (`00:05`) and closing (`01:50`) have outer 90th-percentile red-blue offset `|R-B| = 0.0002 H` (measured). Once active, outer `|R-B|` rises to `0.0197 H` at `00:20`, `0.0231 H` at `00:40`, `0.0236 H` at `01:05`, and `0.0275 H` at `01:38`, while the middle third of the frame stays at `0.0001..0.0005 H` throughout (all measured). The offset vector is strongly horizontal (`|cos x| = 0.952..0.968`, mean angle `0` to `+4` deg from horizontal, radial alignment `cos_rad = +0.72..+0.78`, measured). At `01:38`, the upper-left wall top shows multi-step cyan/magenta horizontal edge smearing spanning `0.03..0.06 H` (estimated by eye) while the footpath in the centre remains crisp.
- **Settings in the technique's own terms:** After Effects `VR Chromatic Aberrations` or three-channel `Shift Channels` + `Transform` (`R` shifted `+0.010..+0.014 H` horizontally, `B` shifted `-0.010..-0.014 H`, `G` anchored) masked by a feathered inverted ellipse with a clear inner radius of `0.33 H` (measured) and soft feather out to the frame corners; plus a late outer-masked directional/radial blur or echo (`0.03..0.06 H`, `01:36..01:41`, estimated by eye).
- **Order of layers:** Sits near the top of the visual stack, after the surface patterning, drifting, and colour wash, and below the bottom-right Phosform watermark (which never fringes or shifts).
- **In this project's terms:** `chromatic-aberration` with `spread` `0.020..0.027`, `angle` `0.0` (or `outward` `0.3..0.5`), `place` `outer` (once `chromatic-aberration` has a flat-topped clear central dead zone of radius ~`0.33 H` so the middle third stays at `0.000`). Late outer smear maps to `stepped-copies` (`copies 3..4`, `step 0.012..0.015`, `angle 0.0`, `place outer`, `mix 0.35..0.5`, `chroma 0.6..0.8`) with the same clear-middle mask.
- **What could not be told:** Whether the small radial component (`cos_rad = 0.72..0.78`) came from a single lens-aberration plugin (such as `VR Chromatic Aberrations` with horizontal bias) or a plain horizontal RGB shift paired with slight corner pincushion warp.

#### Effect 8.2: Surface-locked contour / fingerprint patterning on stones (likely)
- **How it was made:** Fine wavy concentric ridge and maze lines (similar to Turing / reaction-diffusion or embossed contour lines) are locked onto the stone wall faces and masked by local brightness so the dark shadow mortar gaps between stones cut cleanly through the pattern. Faint pastel pink, violet, and cyan tint flecks shimmer along the bright ridges.
- **Evidence in the frames:** Clearest at `00:32..00:51` (`00:40` still and `00:36..00:44` motion clip). Spatial FFT on the stone wall shows dominant ripple power at wavelengths `0.013..0.032 H` and `0.059 H` (measured); individual dark/light contour ridges are `0.008..0.013 H` wide (estimated by eye). During handheld camera sway across `00:36..00:44`, the ridges stay glued to each stone rather than sliding across the screen, and vanish cleanly inside every dark crack between stones.
- **Settings in the technique's own terms:** Either an image-driven stylize/reaction-diffusion pass (or DeepDream / style-transfer texture pass) driven directly by the video's own luminance/edges, or a planar-tracked / optical-flow-warped contour-maze texture blended onto the footage (`Overlay` / `Soft Light` at `0.35..0.55` opacity, estimated by eye) through a luma key / dark-shadow matte that masks out pixels below ~`0.18` luminance (estimated by eye).
- **Order of layers:** Applied directly to the source footage (underneath the drifting warp, pink colour wash, and outer chromatic aberration).
- **In this project's terms:** New effect (`environmental-patterning`, surface-locked contour maze): (1) track or flow-warp a 2D coordinate field from frame to frame (or derive ridges directly from the frame's own smoothed luminance gradients so they stay attached to surfaces automatically); (2) generate band-pass relaxed contour ridges at wavelength `0.015..0.035 H` (along the lines of `docs/research/geometry/maze_try.py`); (3) multiply the pattern mask by a smooth luminance threshold so dark crevices stay dark; (4) blend both subtle luminance relief and faint pastel chroma tint along the ridges.
- **What could not be told:** Whether Phosform generated the contour ridges procedurally inside After Effects (for example feedback `Find Edges` / `Turbulent Displace` / `CC Glass`) or blended a neural / reaction-diffusion texture pass tracked onto the wall.

#### Effect 8.3: Selective pink-magenta colour shifting on ground and stones (sure)
- **How it was made:** A drifting pink-magenta (with traces of pastel green and warm orange) colour wash is blended onto the neutral dirt path and grey stone stile in colour/chroma mode while masked away from the sky and strong green foliage.
- **Evidence in the frames:** At `01:12..01:22` (peaking at `01:17`), the path/stone region shifts from unaltered RGB `(0.397, 0.424, 0.125)` (`R/G = 0.94`, `B/G = 0.30` at `00:05`) to `(0.649, 0.478, 0.315)` (`R/G = 1.36`, `B/G = 0.66` at `01:17`, measured), while the sky stays natural blue-white (`(0.806, 0.836, 0.906)` at `01:17` vs `(0.725, 0.739, 0.737)` at `00:05`, measured). Visually at `01:17`, the sandy footpath and grey stone stile carry soft blotchy magenta-pink patches (`0.15..0.35 H` wide, estimated by eye) while surrounding green grass blades keep their green hue.
- **Settings in the technique's own terms:** Animated low-frequency `Turbulent Noise` colourised via `Colorama` (magenta/pink/warm-amber stops) blended in `Color` or `Overlay` mode at `0.30..0.45` opacity (estimated by eye), masked by a luma/blue-sky key (excluding bright sky) and low-saturation weighting (hitting neutral stone and earth hardest).
- **Order of layers:** Above the stone patterning and drifting, below the outer chromatic aberration.
- **In this project's terms:** New effect (`colour-shifting`, partial-scene mode): (1) generate a slowly drifting low-frequency colour field (scale `0.25..0.5 H`, speed `0.1..0.25 Hz`) or slow hue rotation; (2) optionally weight it by a luminance and/or low-saturation mask (leaving bright sky neutral); (3) apply the tint in perceptual chroma space (`Lab` or `Oklab` `a/b` offset) so surface brightness and texture stay intact.
- **What could not be told:** Whether the sky was protected by a hand-drawn sky mask or a luma/blue-channel key.

#### Effect 8.4: Mild sharpening and gentle surface breathing (likely)
- **How it was made:** Subtle high-frequency unsharp masking crisps grass blades and stone grain during the ramp-up, paired with low-amplitude slow `Turbulent Displace` breathing across foliage and wall edges.
- **Evidence in the frames:** Stone grit and foreground grass edges appear crisper at `00:20..00:50` than in the unaltered opening (`00:05`), while rock edges breathe gently by `0.008..0.018 H` (estimated by eye) across `00:36..00:44`.
- **Settings in the technique's own terms:** `Unsharp Mask` (radius `0.003..0.005 H`, modest amount) plus slow `Turbulent Displace` (displacement `0.010..0.018 H`, scale `0.10..0.18 H`, evolution `0.2..0.4 Hz`, estimated by eye).
- **Order of layers:** Sharpening right after the footage / stone texture; drifting right after sharpening.
- **In this project's terms:** `visual-acuity-enhancement` (`amount 0.25..0.40`, `radius 0.004`, `place all`) and `drifting` (`amount 0.012..0.020`, `size 0.12..0.16`, `speed 0.25..0.40`).
- **What could not be told:** Exact sharpening radius vs YouTube/MP4 compression sharpening because the clip is 720p H.264.

#### Video 8 sound
- **How the scene sound was changed:** Real outdoor footsteps, rustling grass, and light wind are kept at almost constant overall level (mean RMS `-36.4 dB` unaltered at `00:05`, `-37.1 dB` at `00:40`, `-35.8 dB` at `01:38`, `-35.4 dB` return at `01:50`, all measured) with **no muffling at all**. Instead, the `4..16 kHz` upper bands surge by `+9` to `+15 dB` during the visual peaks (`4 kHz`: `-26.1 dB` unaltered to `-17.4 dB` at `00:40` and `-14.1 dB` at `01:38`; `8 kHz`: `-32.7 dB` to `-21.6 dB` and `-17.6 dB`, while `125..500 Hz` drops `-4` to `-11 dB`, all measured). Cepstral analysis detects a sharp short-delay comb/flanger peak at **`1.56 ms`** (~`640 Hz` harmonic spacing, `37..41x` above median, measured) that sweeps smoothly into a metallic, shimmering flanger/phaser tail.
- **Project mapping:** `auditory-distortion` (not yet built; `docs/SOUND.md`) with a short swept comb/flanger delay (`1..3 ms`, moderate-to-high feedback `0.45..0.65`, wet mix `0.35..0.55`, estimated) plus a bright high-shelf / `4..12 kHz` resonance boost (the opposite direction of built `auditory-suppression`, which cuts highs).

#### Video 8: same as another reference
- **Clear-middle outer chromatic aberration** and **mild sharpening** match **video 1 (lysergamides, Symmetric Vision)**, which also leaves the middle third unfringed and boosts edge crispness.
- **Surface-locked stone contour patterning** matches **video 7 (Woodfield / Phosform mossy-log bark patterns)**, by the same maker.
- **Metallic sweeping comb-filter shimmer on outdoor ambience** matches **video 1 (lysergamides, Symmetric Vision)**, which applies a similar short swept comb (`1..8 ms`) to outdoor birdsong.

---

### 2. Video 9: *Ketamine Visuals* (Stas Constantine, dissociatives, 120.1 s, 1920x1080 at 29.97 fps)

A locked-off room view facing a pale brick wall with a tall gridded window on the left and dark overhead pipes. It starts nearly unaltered (`00:00..00:15`), builds smoothly through oscillating multi-copy double vision, slow perspective swelling and wall tilt, drifting clouds of coarse coloured static, and a faint late radial streak across the brick wall (`01:45..02:00`).

#### Effect 9.1: Oscillating multi-copy horizontal (and slight vertical) double vision (sure)
- **How it was made:** Two to four translucent copies of the room layer are shifted horizontally (and slightly vertically) against the base image, with their horizontal offsets drifting slowly back and forth rather than sitting at one fixed distance. Averaging the offset copies also softens fine brick mortar detail while keeping large window mullions doubled or tripled.
- **Evidence in the frames:** Deconvolving the left window's horizontal edge profile against `00:02` shows one crisp peak at `00:02`, weak early copies at `00:45` (`+0.0074 H` at `w = 0.19`, `+0.1296 H` at `w = 0.17`, measured), strong multi-copy splitting at `01:05..01:20` (`-0.0815 H`, `-0.0231 H`, `+0.0481 H`, `+0.0519 H`, `+0.0602 H`, weights `0.38..0.65`, measured), and wide high-weight splitting at `01:52` (`-0.0481 H` at `w = 1.00`, `+0.0824 H` at `w = 0.91`, `0.000 H` at `w = 0.74`, measured). Visually in the 1080p window crops (`00:45` and `01:52`), 2 to 4 separate dark vertical mullions and a faintly offset horizontal crossbar (`0.005..0.015 H` vertically, estimated by eye) are countable. Global luma standard deviation falls from `0.1812` (`00:02`) to `0.1422` (`01:05..01:20`, measured) as the overlapping copies average out the brick texture.
- **Settings in the technique's own terms:** 2 to 3 duplicate footage layers set to `0.25..0.45` opacity (estimated by eye) with animated `Position` `x` offsets oscillating slowly (`0.1..0.2 Hz`, amplitude `0.02..0.08 H`, measured/estimated) and slight `y` drift (`0.005..0.015 H`, estimated by eye), or After Effects `CC RepeTile` / `Transform` echo layers blended evenly.
- **Order of layers:** Runs directly on the room plate together with (or right above) the perspective warp, underneath the drifting coloured static clouds.
- **In this project's terms:** `double-vision` (`offset 0.025..0.060`, `angle 0.0`, `mix 0.45..0.60`) or `stepped-copies` (`copies 3..4`, `step 0.025..0.045`, `angle 0.0`, `mix 0.55..0.70`, `place all`) with the offset modulated slowly over time.
- **What could not be told:** Whether all copies are plain translated duplicates or whether one copy is also slightly scaled differently to enhance the depth-splitting feel.

#### Effect 9.2: Slow perspective swelling, inward wall pull, and room tilt (sure)
- **How it was made:** The locked-off room plate undergoes a slow, continuous zoom and perspective/mesh warp starting after `01:00`: the brick wall expands vertically downward toward the floor and subtly sways left-right as if the camera's focal length and angle are breathing.
- **Evidence in the frames:** Measuring the horizontal baseboard edge, overhead pipe edge, and left wall-window corner across time shows total stability from `00:02` to `01:00` (`top_pipe_y = 0.108..0.112 H`, `baseboard_y = 0.818..0.819 H`, wall height `0.707..0.710 H`, `corner_x = 0.1557 W`, all measured). From `01:15` to `01:55`, the baseboard drops sharply to `0.868..0.897 H` while the ceiling pipe edges up to `0.100 H`, stretching the far wall's apparent height to `0.756..0.797 H` (`+12.4%`, measured) and rocking `corner_x` across `0.141..0.175 W` (measured). Global `edge/mid` brightness ratio also dips slightly from `0.783` (`00:02`) to `0.732` (`01:20`, measured), consistent with mild edge darkening.
- **Settings in the technique's own terms:** Animated After Effects `Mesh Warp` / `Bezier Warp` or `Optics Compensation` (expanding vertical scale by `1.07..1.13x` with downward-biased anchor near `y = 0.25 H` and slow horizontal sway `+/- 0.015..0.020 W` at `0.05..0.15 Hz`, measured/estimated) plus faint radial vignette (`-6%` at outer corners, measured).
- **Order of layers:** Base geometric deformation of the room plate (paired with the offset copies; below the static clouds).
- **In this project's terms:** Partially approximated by built `magnification` (`zoom` oscillating `+0.06..+0.13`, `widen` `-0.05..+0.05`) + mild `dark-edge` (`amount 0.10..0.15`), but true wall-tilt / non-uniform perspective pull needs a new effect (`perspective-distortion`): apply a slowly oscillating 2D homography (keystoning / tilt) or off-centre radial pincushion/barrel warp (`k1` oscillating between `-0.12` and `+0.12`).
- **What could not be told:** Whether the maker used 2D `Mesh Warp` / `Corner Pin` on a still photo or animated a 3D camera projection inside Blender/After Effects.

#### Effect 9.3: Drifting patches of coarse coloured static (sure)
- **How it was made:** Softly masked patches of coarse pastel coloured block/speckle noise (pink, green, cyan, yellow) drift across the ceiling pipes, left wall corner, and lower-right brick wall, shimmering on every frame.
- **Evidence in the frames:** Visible in the upper pipes and left wall edge by `00:45`, shifting to the window border and lower-right wall at `01:20` and `01:52`. Consecutive-frame differencing on the upper-right ceiling patch shows per-frame RGB RMS rising from `0.008..0.012` at `00:02` to `0.021..0.024` at `01:50`, while chroma temporal jitter surges `7x` (`dRG_std` from `0.0027` to `0.0209`, `dBG_std` from `0.0033` to `0.0220`, all measured), updating on every frame (`diff_rms` ~`0.022` on every consecutive step). Spatial energy sits in mid frequencies (`med_freq` doubles from `0.10` to `0.18`, measured), matching visible colour speckles `0.010..0.025 H` wide (estimated by eye).
- **Settings in the technique's own terms:** Animated `Noise HLS` / `Fractal Noise` (or downscaled RGB random noise upscaled `8..16x` into `0.01..0.02 H` colour blotches, changing every frame) masked through a slowly drifting feathered `Turbulent Noise` luma matte so only patchy clouds (`0.15..0.35 H` wide, estimated by eye) show at `0.20..0.35` opacity (`Screen` or `Normal` blend, estimated by eye).
- **Order of layers:** Above the warped and doubled room plate.
- **In this project's terms:** `visual-noise` at low strength (`amount 0.08..0.15`, `chroma 0.8..1.0`) if given a coarser `size` parameter (`0.010..0.020 H`) and a slowly drifting patchy alpha mask rather than uniform full-frame grain.
- **What could not be told:** Whether the coloured blotches were generated with After Effects `Noise` + `Mosaic`/`Blur` or overlaid from a pre-rendered coarse chroma-noise stock clip.

#### Effect 9.4: Faint late radial zoom streak (likely)
- **How it was made:** Near the end (`01:45..02:00`), faint pale streaks radiate outward from just left of the brick wall's centre (`x ~ 0.45 W, y ~ 0.55 H`, estimated by eye), giving a subtle tunnel-pull feel.
- **Evidence in the frames:** Visible across the middle of the brick wall at `01:52` as pale diagonal rays emanating from a central vanishing point while absent at `00:02` and `00:45`.
- **Settings in the technique's own terms:** Low-opacity (`0.15..0.25`, estimated by eye) `CC Radial Fast Blur` or `Radial Blur` (`Zoom`, centred near `(0.45 W, 0.55 H)`) blended in `Screen` or `Lighten` mode.
- **Order of layers:** Near the top of the visual stack, below or alongside the coloured static patches.
- **In this project's terms:** New effect or radial mode on `visual-acuity-suppression` / `stepped-copies`: radial zoom-blur pass blended at `0.15..0.25` mix.
- **What could not be told:** Whether the radial streaks come from a `Radial Blur` on the wall itself or a subtle overlaid smoky tunnel texture.

#### Video 9 sound
- **How the scene sound was changed:** There is no speech or outdoor sound to filter; the entire soundtrack is a single synthesized or layered low-mid hollow resonant drone/room-roar whose overall level fades smoothly up by `+20 dB` from `-53.2 dB` (`00:01..00:07`) to `-38.1 dB` (`00:25..00:35`), `-34.9 dB` (`00:45..00:55`), and peaking at `-33.2 dB` (`01:15..01:25`, `-35.1 dB` at `01:42..01:54`, all measured). Crucially, every octave band from `63 Hz` to `16 kHz` rises by the same `+15..+20 dB` and keeps identical narrow spectral peaks (`52.7 Hz`, `58.6 Hz`, `64.5 Hz`, `82.0 Hz`, `574.2 Hz`) and a fixed cepstral resonance peak at `5.50 ms` (`~182 Hz` spacing, `24..27x` above median, all measured) from start to finish. That proves it is a pre-shaped resonant drone track faded up in gain rather than a live filter sweeping across scene audio.
- **Project mapping:** Closest to `auditory-distortion` (hollow `5.5 ms` fixed comb resonance) plus an added low room drone (`index_entry = False` in `docs/SOUND.md`), rather than `auditory-suppression` (since nothing gets quieter or progressively more low-passed over time).

#### Video 9: same as another reference
- **Multi-copy horizontal splitting** echoes **video 1 (ketamine, Symmetric Vision)**, except video 9 runs it continuously and smoothly oscillating across the whole frame while video 1 fires short localized bursts.
- **Hollow `~5.5 ms` tube-like metallic resonance** matches **video 1 (ketamine, Symmetric Vision)**, which `docs/SOUND.md` estimates at a `2..12 ms` comb resonance.
- **Drifting patchy visual noise and gloomy low-contrast softness** share Stas Constantine's general compositing style from **videos 2 and 4 (deliriants)**, here shifted to pastel coarse chroma blotches rather than dark smoky shadow clouds.

---

### 3. Video 10: *DMT Simulation* (No_Resort_5697, DMT, 98.6 s, 1280x670 at 30 fps)

A staged four-part DMT arc over a mossy forest stream: subtle real-footage colour shifting and zoom-in (`00:00..00:14`), a brief fade to black (`00:15`) into a recursive spiralling forest tunnel (`00:16..00:23`), a full-frame dark symmetrical geometric chamber replacing the footage completely (`00:24..01:22`), and a dissolve back to the sunlit stream (`01:24..01:38`).

#### Effect 10.1: Early rock colour shifting, colour enhancement, and gradual darkening (likely)
- **How it was made:** Before the spiral pull, the forest footage gets saturated green boost, subtle slow zoom-in, and soft violet/magenta/amber colour tinting over the neutral wet stream rocks, followed by an overall brightness drop into a `0.5 s` fade to black at `00:15`.
- **Evidence in the frames:** At `00:08`, the rocks in the lower right and middle show distinct violet-magenta and warm ochre blotches (`0.08..0.18 H` wide, estimated by eye) while mossy foliage stays vivid green (`RGB = (0.122, 0.262, 0.158)`, `sat = 0.155`, measured). Between `00:08` and `00:15`, mean luma drops by more than half (`0.208` to `0.089`, measured) before dipping to black (`00:15`).
- **Settings in the technique's own terms:** Moderate `Hue/Saturation` boost (`+20..+30%`, estimated by eye), a masked or low-saturation-weighted `Colorama` / tint overlay on the rocks, slow `Scale` ramp (`1.00..1.10x`), and opacity/exposure dip to black at `00:15`.
- **Order of layers:** Colour enhancement and rock tinting on the stream footage, then exposure dip.
- **In this project's terms:** `colour-enhancement` (`boost 0.25..0.35`) + `magnification` (`zoom` ramping `0.0..0.10`) + new effect `colour-shifting` (low-saturation rock tint) + `brightness-alteration` dip.
- **What could not be told:** Whether the rock tint used a hand mask or an automatic colour-key/desaturated-surface matte.

#### Effect 10.2: Recursive zoom-and-rotate spiral tunnel pull (sure)
- **How it was made:** Immediately after the `00:15` dip to black, the mossy forest image is pulled into a dark spiralling tunnel made by stacking stepped, shrunk, and rotated copies of the frame (recursive feedback / Droste spiral) around an off-centre vanishing hole.
- **Evidence in the frames:** In the `00:16..00:22` motion clip, discrete stepped frame boundaries are plainly visible rotating and shrinking inward along a spiral arc (each nested copy rotated ~`5..8 deg` and scaled ~`0.92..0.95x`, estimated by eye), while overall luma falls to `0.038` at `00:22` (measured) as the dark vortex swallows the real scene.
- **Settings in the technique's own terms:** After Effects `Echo` / recursive nested `Transform` feedback loop (or `Polar Coordinates` / `Droste` spiral plugin) with per-step scale `0.92..0.95`, per-step rotation `5..8 deg`, darkened feedback decay (`0.85..0.92`), ramping depth over `6..7 s`.
- **Order of layers:** Replaces the straight stream footage after `00:15` and cross-fades into the dark geometric chamber around `00:23..00:25`.
- **In this project's terms:** New effect (`spiral-tunnel` / recursive zoom-rotate feedback): maintain a feedback buffer (or iterate `12..20` composited steps) where each step scales by `0.93`, rotates by `6 deg`, decays brightness slightly, and composites behind or over the warped source frame.
- **What could not be told:** Whether it was built with a recursive feedback shader / `Echo` plugin or hand-nested precomp copies in After Effects.

#### Effect 10.3: Full-frame dark symmetrical geometric chamber (sure)
- **How it was made:** From `00:24` to `01:22`, the real forest disappears completely and is replaced by a very dark, morphing 2D symmetrical fractal/domain-warped chamber: curved vaulted rib/arch forms filled with high-frequency swirling green, indigo, crimson, and gold interference bands, mirrored cleanly left-to-right (and later 4-way).
- **Evidence in the frames:** Left-right mirror correlation jumps from `-0.060` (`00:02` forest) to `+0.898` (`00:35`) and `+0.939` (`00:50`, measured), then shifts to 4-way symmetry at `01:10` (`LR_sym = +0.785`, `TB_sym = +0.543`, measured), before dropping back to `+0.208` on return (`01:35`, measured). The entire chamber stays unusually dark (`meanY = 0.066..0.091` vs `0.205` sunlit forest, measured), with fine repeating mandala cells (`0.03..0.06 H`, estimated by eye) flowing continuously along the curved arch surfaces.
- **Settings in the technique's own terms:** Procedural domain-warped / fractal or kaleidoscope generator (such as a GLSL shader, `TouchDesigner`, `Milkdrop`, or After Effects `Turbulent Displace` + `Colorama` + `Polar Coordinates` + `Mirror` / `CC Kaleida`), locked to vertical bilateral symmetry (shifting to 4-way mirror around `01:05..01:15`), dimmed to ~`0.07..0.09` average brightness (`Curves`/`Exposure` darkened).
- **Order of layers:** Full-frame synthetic generator cross-faded in over the spiral tunnel (`00:24`) and cross-faded back out to the real stream (`01:24..01:28`).
- **In this project's terms:** New effect (`geometry`, full-frame breakthrough mode): (1) fold screen coordinates by bilateral mirror (`|x|`) or `N`-way kaleidoscope; (2) apply polar-log tunnel/arch coordinate warping; (3) drive domain-warped multi-octave sinusoidal/band-pass interference patterns mapped through a rich dark green/indigo/crimson palette; (4) cross-fade smoothly over the footage as intensity peaks.
- **What could not be told:** Which exact generator produced the raw animated rib/mandala textures (GLSL shader, `Electric Sheep` / fractal flame render, or After Effects `CC Kaleida` + `Colorama` feedback).

#### Video 10 sound
- **How the scene sound was changed:** Real rushing stream noise (`300..1500 Hz` peaking near `500..720 Hz` at `00:00..00:06`, RMS `-44.2 dB`, measured) is heavily ducked/muffled in the midrange (`300..3200 Hz` falls by `-13` to `-19 dB` across `00:16..00:54`, measured) while a piercing, glassy high-frequency DMT carrier-wave tone fades in at `00:08..00:14` and holds throughout the chamber (`00:16..01:18`). Spectrum measurements pinpoint a sharp narrowband tone cluster centered at **`7.35..7.41 kHz`** (`+37..+42 dB` above spectral median, measured) flanked by AM/FM sidebands at **`6.68 kHz` and `8.05 kHz`** (~`680 Hz` sideband spacing, giving it a shimmering harmonic whine). During `00:56..01:10`, a deep low-end thrum (`108..111 Hz`, `+39..+41 dB` above median, measured) swells underneath, then both fade away as the natural stream returns at `01:20..01:34` (rising back to `-32.0 dB`).
- **Project mapping:** `auditory-suppression` (`muffling 0.65..0.85`, `cutoff 400..800 Hz`, `quieting 0.5..0.7`) on the stream audio, layered with `tinnitus` (not yet built; `docs/SOUND.md`; requires the held high-tone loudness guard first, here centered at `7.38 kHz` with subtle `~680 Hz` shimmer sidebands, plus a low `~110 Hz` drone during the chamber peak).

#### Video 10: same as another reference
- **Piercing high-pitched carrier-wave whine replacing muffled outdoor ambience** matches **video 1 (DMT, Symmetric Vision)**, which also muffles outdoor ambience under a steady high ringing/buzzing tone (though video 1 sweeps up from `~1.5 kHz` past `4 kHz`, whereas video 10 locks steadily near `7.38 kHz`).
- **Early selective magenta/purple tinting on grey stones** uses the same partial-scene surface-tinting approach as **video 8 (LSD, Phosform)**.
- **Full-frame mirrored dark chamber** shares the bilateral mirror construction of **video 1 (DMT, Symmetric Vision)** and **video 17 (DMT, brainbutter3)**.

---

### 4. Video 12: *Black Hole* (FEETMAN100, deliriants, 59.3 s, 1920x1080 at 29.97 fps)

A dim, nearly colourless hallway still photograph looking toward a pitch-black doorway between an ornate chair/painting on the left and a staircase on the right. Multiple animated distortion, smoke, double-exposure, and dark-orb layers cycle over the still while darkening gradually across the minute.

#### Effect 12.1: Dim desaturation, progressive darkening, and black-hole doorway mask (sure)
- **How it was made:** The hallway photograph is heavily dimmed and stripped of almost all colour, darkened further over time, and overlaid with a feathered black matte expanding and breathing over the central doorway.
- **Evidence in the frames:** Global `meanY` starts dark at `0.1138` (`00:02`) and drops smoothly to `0.0767` (`00:56`, `-33%`, measured); colour saturation stays near greyscale (`sat = 0.0290` down to `0.0240`, measured). Because the central doorway is masked nearly pure black (`p10 = 0.012..0.014`, measured), the outer-to-middle brightness ratio stays inverted (`edge/mid = 1.44..1.85`, measured).
- **Settings in the technique's own terms:** `Hue/Saturation` (`-75..-85%` saturation, estimated by eye), `Exposure`/`Brightness` ramp (`-0.5` EV over `60 s`, measured), and an animated feathered black solid (`Scale` breathing by `15..25%`) centered on the doorway.
- **Order of layers:** Colour grading on the base plate; animated doorway matte sits above the hallway warp and below the pale floor mist and floating dark orbs.
- **In this project's terms:** `colour-suppression` (`amount 0.75..0.85`) + `brightness-alteration` (`shift -0.25..-0.40`). The localized doorway black-out is scene-specific (`mask` over a dark opening), not a generic full-frame filter.
- **What could not be told:** Whether the base hallway photograph was already dimly lit or darkened entirely in grading.

#### Effect 12.2: Concentric ripple rings on the staircase and swirling turbulent warp on the ceiling (sure)
- **How it was made:** Two separate localized displacement effects run on the hallway plate: pulsing concentric circular ripples radiate across the right staircase balusters, while a strong swirling `Turbulent Displace` warps the upper plaster ceiling and hanging chandelier. A translucent offset duplicate of the chandelier/furniture (`0.25..0.35` opacity, estimated by eye) also sits double-exposed across the lower left.
- **Evidence in the frames:** At `00:18`, `00:25`, and `00:45`, 6 to 8 concentric circular waves (ring spacing `0.03..0.04 H`, estimated by eye) bow the staircase spindles on the right (`x = 0.72..1.00 W`). In the `00:08..00:22` clip, the chandelier arms and upper wall churn by `0.04..0.08 H` (estimated by eye) with slow boiling twists, while consecutive-frame differencing at `00:20` confirms there is no pixel grain (`dY_std = 0.0025`, `dRG_std = 0.0009`, measured; smooth animation only).
- **Settings in the technique's own terms:** After Effects `Ripple` / `Radio Waves` feeding a `Displacement Map` (wavelength `0.03..0.04 H`, centre near `(0.92 W, 0.50 H)`, masked to the right staircase), paired with masked `Turbulent Displace` (`Amount 0.04..0.08 H`, `Size 0.10..0.20 H`) on the ceiling/chandelier, plus a softly masked duplicate layer in `Screen`/`Normal` (`0.25..0.35` opacity) on the lower left.
- **Order of layers:** Displacement effects run directly on the hallway plate, underneath the mist and dark orbs.
- **In this project's terms:** Built `drifting` (`amount 0.04..0.07`, `size 0.12..0.18`, `speed 0.4..0.7`) covers the swirling ceiling warp; the concentric staircase rings need a radial-wave / ripple mode in `drifting` (`sin(k * r - w * t)` radial displacement around an off-centre point).
- **What could not be told:** Whether the faint lower-left chandelier ghost is a cropped copy of the same room's chandelier or a second blended photograph.

#### Effect 12.3: Bursts of floating dark smoke orbs and rolling pale floor mist (sure)
- **How it was made:** Two opposite-polarity smoke/particle overlays run over the warped hallway: a pale cool-grey smoke clip rolls continuously upward across the lower-middle floor, while bursts of 5 to 8 soft-edged black orbs/blotches bloom suddenly around the doorway and drift outward across the walls before fading in `2..3 s`.
- **Evidence in the frames:** Pale floor mist (`y = 0.65..1.00 H`, `x = 0.40..0.75 W`) drifts upward continuously in both motion clips (`00:08..00:22` and `00:41..00:56`). Sudden dark-orb bursts appear at `00:13..00:17` and `00:44..00:47` (counted 5 to 8 distinct fuzzy black blobs per burst, diameters `0.04..0.14 H`, estimated by eye), sweeping over both the walls and staircase.
- **Settings in the technique's own terms:** Stock smoke footage or animated `Fractal Noise` tinted cool blue-grey, masked to the floor and blended in `Screen` at `0.20..0.35` opacity (estimated by eye); plus animated feathered black circle/cloud particles (`CC Particle World` or keyframed dark masks, diameter `0.04..0.14 H`, `0.60..0.85` opacity in `Normal`/`Multiply`, bursting every `25..30 s`).
- **Order of layers:** Top of the visual stack, above the hallway warps and doorway matte.
- **In this project's terms:** Floor mist maps to `visual-haze` upgraded with scrolling fractal smoke (medium change from Part A); the dark orbs map to a new deliriant added-object effect (`shadow-orbs` / `hallucinations`, spawning feathered drifting dark blobs `0.04..0.14 H` in short bursts).
- **What could not be told:** Whether the dark orbs were drawn with a particle emitter (`CC Particle World`) or individually keyframed feathered shapes.

#### Video 12 sound
- **How the scene sound was changed:** No real room sound is present; the track is an authored soundscape built from a heavy, steady sub-bass rumble (`41..56 Hz` peaking `+68..+79 dB` above spectral median, plus a `293..352 Hz` hollow low-mid drone, overall RMS `-23.7` to `-28.3 dB`, measured) layered with overlapping, muffled, heavily reverberated phantom voices, close whispers, sudden deep mumbles, and eerie distant groans (`180..2500 Hz`, sharply rolled off above `3 kHz` with `6..16 kHz` down `-18` to `-25 dB`, measured).
- **Project mapping:** `auditory-hallucination` (external partly defined voices/whispers, `docs/SOUND.md`, needing source voice recordings) processed through `auditory-suppression` (`muffling 0.65..0.80`, `cutoff 1200..2200 Hz`) and dark hall reverb, sitting over an added `~44 Hz` sub-bass rumble (`index_entry = False`).

#### Video 12: same as another reference
- **Gloomy desaturated room, rolling smoky haze, dark drifting orbs/shadows, low bass rumble, and muffled phantom whispers** match **videos 4 and 5 (deliriants, Stas Constantine and FEETMAN100)**, with video 5 also by FEETMAN100.
- **Concentric circular warp rings** are unique to this maker in this batch (not seen in video 1 or Stas Constantine's deliriant videos).

---

### 5. Video 14: *Just a walk in the park* (DonnyDynamic, LSD, 164.8 s, 1280x720 at 30 fps)

A continuous walking POV down a wide park path and past reed-lined water, opening nearly natural (`00:00..00:05`), then running a steady full-wheel hue cycle, escalating saturation, broad sinusoidal horizon waves, and soft trailing double-exposure echoes through `02:45`.

#### Effect 14.1: Constant-rate global hue rotation and late saturation boost (sure)
- **How it was made:** The entire frame's colour wheel rotates linearly at a steady speed around all `360 deg` (`Hue/Saturation` Master Hue ramp), shifting grass smoothly through cyan, violet, magenta, crimson, orange, and back to green, while saturation roughly doubles in the second half (`01:10..02:44`). The blown-out white overcast sky stays neutral because it has zero saturation.
- **Evidence in the frames:** Saturation-weighted circular mean hue measured every `2 s` across `00:14..00:34` advances monotonically at **`+9.2 deg/s`** (`+8.1` to `+9.8 deg/s`, measured; one full `360 deg` cycle every `~39 s`), shifting green grass (`88.6 deg` at `00:03`) cleanly through violet-magenta (`261.2 deg` at `00:22`) while blue park structures simultaneously rotate to yellow-gold. Global mean saturation rises from `0.16..0.20` (`00:03..00:50`) to `0.33..0.41` (`01:10..02:39`, measured).
- **Settings in the technique's own terms:** After Effects / Premiere `Hue/Saturation` (`Master Hue` keyframed linearly at `+9.2 deg/s`, `Master Saturation` ramped from `0` to `+40..+55%` after `01:00`), plus lifted exposure/highlights clipping the overcast sky to pure white (`skyTop8Bins = 1.000` across `00:15..00:50`, measured).
- **Order of layers:** Global colour grading applied across the full frame after geometric warping and temporal echoing (so trailed ghosts shift hue together with the scene).
- **In this project's terms:** New effect (`colour-shifting`, global rotation mode): rotate hue linearly in HSL/HSV or Oklch (`rate` `5..12 deg/s`, or oscillating `+/- 40..90 deg`) paired with built `colour-enhancement` (`boost 0.30..0.55`).
- **What could not be told:** Whether the bright blown-out sky was baked into the original smartphone exposure or pushed further with a `Brightness/Contrast` highlight lift.

#### Effect 14.2: Broad horizontal sine-wave drifting (sure)
- **How it was made:** A single large-wavelength vertical sine wave travels smoothly across the whole frame, undulating the distant horizon line, pond shore, and reed bank like rolling water, layered over finer choppy waving on the foreground reeds.
- **Evidence in the frames:** At `02:00..02:10` (`02:04` still and motion clip), the flat horizon and opposite shoreline bend into a textbook smooth sine wave spanning roughly one full cycle across the width of the frame (horizontal wavelength `1.3..1.9 H`, vertical crest-to-trough amplitude `0.04..0.06 H`, wave drift speed `0.3..0.5 Hz`, estimated by eye).
- **Settings in the technique's own terms:** After Effects / Premiere `Wave Warp` (`Wave Type: Sine`, `Direction: 0` or `90 deg` vertical displacement across horizontal `x`, `Wave Height: 0.04..0.06 H`, `Wave Width: 1.3..1.9 H`, `Wave Speed: 0.3..0.5 Hz`, estimated by eye), layered with a smaller-scale `Turbulent Displace` (`Size 0.08..0.15 H`, `Amount 0.015..0.025 H`) on the reeds.
- **Order of layers:** Runs directly on the camera footage (below or alongside the temporal echo and global hue rotation).
- **In this project's terms:** Needs a broad wave-drift mode in built `drifting` (`dy = amp * sin(2 * pi * x / wavelength - w * t)` with `amp 0.04..0.06`, `wavelength 1.3..1.9 H`, `speed 0.3..0.5 Hz`), since current curl-only `drifting` produces closed swirls rather than rolling horizon waves.
- **What could not be told:** Whether the finer reed ripple was a second `Turbulent Displace` pass or an interaction between `Wave Warp` and the temporal echo trails.

#### Effect 14.3: Soft motion trails and slow cross-dissolve double exposures (likely)
- **How it was made:** Moving roadside shrubs and foreground reeds leave faint, translucent motion ghosts trailing behind them, and scene cuts use multi-second overlapping cross-dissolves that briefly double-expose two viewpoints.
- **Evidence in the frames:** In the `00:18..00:28` clip, every dark roadside bush casts a soft doubled/tripled trailing edge (`0.02..0.04 H` behind the moving shrub, estimated by eye) as the camera walks forward; in the `02:00..02:10` clip, wind-blown reeds leave pale overlapping motion wisps, and at `02:09` the reed bank slowly double-exposes into the next walking shot.
- **Settings in the technique's own terms:** After Effects `Echo` (`Echo Time: -0.08..-0.12 s`, `Number of Echoes: 2..3`, `Decay: 0.45..0.60`, `Composite` or `Screen` blend, estimated by eye) or `CC Wide Time` / frame-blended feedback, plus `2..4 s` opacity cross-dissolves between clips.
- **Order of layers:** Above the camera footage / wave warp, below global hue rotation.
- **In this project's terms:** Built `tracers` (`mix 0.30..0.45`, `decay 0.50..0.65`) once upgraded to discrete stepped echoes rather than one smooth exponential smear.
- **What could not be told:** Whether the bush trails used `Echo` (discrete past frames) or `CC Force Motion Blur` / optical-flow frame blending at an artificially long shutter angle.

#### Video 14 sound
- **How the scene sound was changed:** None. The original park audio is completely replaced by a slow, dreamy ambient synthesizer pad soundtrack (maps to `none`, like videos 2, 6, and 7 in `docs/SOUND.md`).

#### Video 14: same as another reference
- **Global hue-wheel rotation (`colour-shifting`)** contrasts sharply with **video 8 (Phosform)** (which tints only neutral stones/ground while leaving sky and grass alone), showing the two distinct ways makers build `colour-shifting`: full-frame hue rotation (video 14, plus video 1 mescaline) versus selective surface tinting (videos 8 and 10).
- **Soft walking-motion trails** echo the psychedelic `tracers` listed in `docs/SUBSTANCES.md` and seen in **video 17 (DMT, brainbutter3)**.

---

### 6. Video 11: *LSD Trip in Nature* (Phosform, LSD, 65.6 s, 1280x720 at 30 fps)

Same maker as video 8 (bottom-right Phosform watermark, handheld outdoor footage, surface-locked rock texture, gentle drifting, mild sharpening). Listed below are only the four ways video 11 differs from video 8.

#### Difference 11.1: Neural / DeepDream swirling spiral surge on canyon walls (sure)
- **How it was made:** Rather than video 8's clean fingerprint/contour maze ridges, video 11 fades in a dense neural DeepDream / style-transfer pass across the dark rocky canyon walls, filling them with swirling dark-centred spirals and ornamental eye-like whorls (`0.03..0.06 H` wide, estimated by eye) for ~`5 s` before pulling back.
- **Evidence in the frames:** At `00:42..00:46` (`00:44` still and `00:38..00:54` clip), dozens of tightly packed dark violet-gold spirals bloom over both shadowed canyon walls while the bright blown-out sky slit in the centre stays plain white, then recede cleanly by `00:47`.
- **Settings in the technique's own terms:** Pre-rendered DeepDream / neural style-transfer pass of the canyon clip composited over the original footage with animated opacity (`0.0` up to `0.55..0.75` and back down over `5 s`, estimated by eye), luma-masked off the bright sky slit.
- **Order of layers:** Directly on top of the canyon footage, below the later kaleidoscope/mirror fold and watermark.
- **In this project's terms:** Hard new effect (needs a trained model, as noted in Part A) or approximated procedurally with multi-scale spiral/rosette Gabor tiling driven by local image gradients and luminance-masked onto mid-dark textured surfaces.
- **What could not be told:** Which specific DeepDream or style-transfer checkpoint/tool produced the swirl pass.

#### Difference 11.2: Scattered high-frequency crevice colour flecks instead of broad ground wash (sure)
- **How it was made:** Instead of video 8's large smooth pink patches over the dirt path, video 11 scatters tiny shimmering magenta, violet, and green colour flecks (`0.01..0.03 H` wide, estimated by eye) inside the shadowed rock pores and crevices.
- **Evidence in the frames:** Plainly visible across both shadowed walls at `00:32` (`sat` rises from `0.067` at `00:18` to `0.082` at `00:32`, measured) as crisp pinpoint colour glints rather than broad washes.
- **Settings in the technique's own terms:** High-frequency animated `Turbulent Noise` + `Colorama` (magenta/violet/green) blended in `Color`/`Lighten` mode at `0.25..0.40` opacity through a dark-crevice / high-contrast edge matte.
- **Order of layers:** Above the rock footage, alongside the neural swirl surge.
- **In this project's terms:** Fine-scale mode of new effect `colour-shifting` (noise scale `0.02..0.04 H`, masked to high-texture mid-dark surfaces).
- **What could not be told:** Whether the crevice flecks came from a separate procedural layer or from early low-opacity frames of the neural pass.

#### Difference 11.3: Octagonal canyon tunnel mirror / kaleidoscope fold (sure)
- **How it was made:** Unlike video 8 (which never mirrors the frame), at `00:50..00:57` video 11 folds the narrow vertical canyon gap across both vertical and horizontal mirror axes (and nested tunnel copies), turning the vertical sky slit into a shrinking bright octagonal opening framed by symmetrical dark rock walls.
- **Evidence in the frames:** At `00:53` (and clip `00:50..00:54`), the canyon slit collapses inward into a centered bright polygon with exact left-right symmetry along the bottom rock bed (`LR_sym = +0.555`, `meanY` drops from `0.287` at `00:44` to `0.179` at `00:53`, measured), before cutting cleanly back to bright natural unmirrored footage at `01:01` (`meanY = 0.383`, `LR_sym = +0.136`, measured).
- **Settings in the technique's own terms:** Animated `Mirror` (horizontal + vertical) combined with `CC Kaleida` / recursive zoom-out tunnel framing (`00:50..00:57`), cross-faded in over `2..3 s`.
- **Order of layers:** Near the top of the visual stack, below the bottom-right Phosform watermark (which stays unmirrored).
- **In this project's terms:** New effect (`kaleidoscope` / `tunnel-mirror` fold) or full-frame mirror mode on `symmetrical-texture-repetition`, cross-faded in during peak moments.
- **What could not be told:** Whether the octagonal inner rings were built with `CC Kaleida` (`Starlish`/`Octagonal`) or manually mirrored masked strips of the canyon walls.

#### Video 11 sound (where it differs from video 8)
- **How the scene sound was changed:** Whereas video 8 holds steady overall volume (`-36 dB`) and boosts only `4..12 kHz` metallic comb shimmer, video 11 turns a quiet trickling canyon creek (`-36.2 dB` at `00:01..00:08`, measured) into a massive, roaring, overdriven metallic waterfall/jet-engine swell that climbs **`+21.8 dB`** to `-14.4 dB` by `00:50..00:58` (measured). The `40..120 Hz` low bass surges **`+31.5 dB`** (`+9.8 dB` to `+41.3 dB`, measured) while `3.2..16 kHz` rises `+16..+20 dB`, driven through heavy saturation/distortion, wide sweeping flanger/phaser resonance, and dense cavernous reverb.
- **Project mapping:** `auditory-distortion` (heavy swept flanger + cavernous reverb + soft-clipping distortion) plus a deep low-end roar boost (`index_entry = False` in `docs/SOUND.md`); note that raising RMS by `+22 dB` would need the project's loudness guard to cap final output level.

#### Video 11: same as another reference
- **DeepDream swirling rock spirals** match **video 7 (Woodfield / Phosform and other psychedelic compilations)**.
- **Peak canyon tunnel mirror fold** uses the same bilateral/4-way mirroring family as **video 10 (DMT, No_Resort_5697)** and **video 17 (DMT, brainbutter3)**.

---

### 7. Videos 13, 15, 16, and 17 (briefly)

#### Video 13: *SOBER / KETAMINE / SHROOMS* (voidmanbg, ketamine and psilocybin, 40.3 s, 1280x720 at 30 fps)
- **Ketamine (`~00:13..00:26`):**
  - *Scenery slicing (sure):* 6 to 10 crisp horizontal strips (`0.08..0.15 H` tall, estimated by eye) across the autumn tree trunks slide sideways (`0.03..0.06 H`) relative to adjacent strips (`Displacement Map` fed by horizontal rectangular bands). Maps to a new effect (`scenery-slicing`: horizontal band shift of `0.03..0.06 H`).
  - *Dark edge vignette, dimness, and slight choppiness (sure):* Outer-to-middle brightness falls from `0.737` (sober at `00:03`) to `0.498` (ketamine at `00:18`, measured), `meanY` drops `0.495` to `0.364`, and `sat` falls `0.417` to `0.308` (measured), with brief repeated-frame stutters (`MAE = 0.0` on held steps). Maps to `dark-edge` (`amount 0.40..0.55`), `colour-suppression` (`amount 0.25`), `brightness-alteration` (`shift -0.15`), plus new effect `frame-rate-suppression`.
  - *Sound:* Real woodland birdsong (`4.5..7.2 kHz`) stays audible underneath a sudden **`47 Hz` low bass hum** (`40..120 Hz` band surges `+18.0 dB` from `+0.8 dB` sober to `+18.8 dB`, measured) plus a slow swooshing phaser/flanger and reverb tail (`auditory-distortion` + low rumble).
- **Shrooms (`~00:27..00:40`):**
  - *Bright warm glow, oily smoothing, and soft haloed outlines (likely):* `meanY` lifts from `0.495` to `0.566` (measured), and tree trunks and leaves take on a smooth painterly `Oil Paint` / bilateral-smoothed look with soft dark contour halos and gentle drifting. Maps to `brightness-alteration` (`shift +0.10`), mild `drifting`, and a new painterly smoothing / `acuity` pass.
  - *Sound:* Birdsong turns slightly quieter (`-37.7 dB` vs `-33.9 dB` sober, `3.2..7 kHz` down `-4.8 dB`, measured) with soft reverberant echoes (`auditory-distortion`).
- **Same as another reference:** Dark edge framing and flanged woodland sound match **video 1 (ketamine, Symmetric Vision)**; oily painterly smoothing matches **video 16 (DMT, Salt-Garlic-2696)**.

#### Video 15: dark-bedroom DPH (TwoSetViolaLol, deliriants, 80.5 s, 472x720 at 30 fps)
- **Visual (sure):** Pitch-dark phone shot of a bedroom ceiling fan and red digital clock (`meanY = 0.002` opening, `0.039..0.046` at `00:40..01:18`, measured) overlaid with faint drifting **magenta/violet/blue chromatic static clouds** across the dark ceiling (temporal chroma noise exceeds luma noise: `dRG_std = 0.0027`, `dBG_std = 0.0027` vs `dY_std = 0.0024`, measured) and soft blocky blur, with **zero added creatures or figures**. Maps to built `visual-noise` (high `chroma`, low `amount` in dark rooms) + mild `visual-acuity-suppression`.
- **Sound:** Quiet dark-room floor only (no altered scene sound; maps to `none`).
- **Same as another reference:** Dim low-light room colour-noise clouds echo **video 9 (Stas Constantine)** (in a darker room) and the gloomy dark-room palette of **videos 2, 4, 5, and 12 (Stas Constantine, FEETMAN100)**.

#### Video 16: low-intensity DMT sunset (Salt-Garlic-2696, DMT, 46.0 s, 720x1280 at 30 fps)
- **Visual (likely):** A warm orange sunset over lake ripples with very gentle oily/bilateral texture smoothing (`Oil Paint` / soft denoiser), subtle low-amplitude breathing on the horizon and water, and a slowly swelling golden highlight bloom (`Glow`), while global brightness and saturation stay steady (`meanY = 0.310..0.312`, `sat = 0.293..0.304`, measured). Maps to subtle `drifting` (`amount 0.008..0.015`) + mild `visual-haze` / highlight bloom + optional oily smoothing.
- **Sound (sure):** Synthesized harmonic low drone locked onto **`55 Hz`** (`A1`, peaking `+99..+106 dB` above spectral median; cepstral period `18.19 ms = 1/55.0 Hz`, `30.9x` above median, measured) and its `110 Hz` octave, whose upper harmonics (`700..3200 Hz`) sweep open by **`+24..+27 dB`** across `00:01..00:44` (measured, like opening a low-pass filter on an organ/sawtooth drone). Maps to `tinnitus` / low harmonic drone (`docs/SOUND.md`).
- **Same as another reference:** Oily painterly water smoothing matches **video 13 (shrooms, voidmanbg)**; rising harmonic drone parallels the DMT carrier tones of **videos 1 and 10 (Symmetric Vision, No_Resort_5697)** at a much lower pitch (`55 Hz` vs `1.5..7.4 kHz`).

#### Video 17: DMT woods (brainbutter3, DMT, 60.2 s, 1280x720 at 30 fps; first 22 s real footage)
- **Visual (`00:00..00:22`, sure):** Three clean layered tricks over handheld sunlit trees: (1) a **softly masked left-right vertical mirror** fades into the central tree canopy (`LR_sym` climbs from `+0.418` at `00:02` to `+0.551` at `00:10` and `+0.694` at `00:18`, measured) while outer sky stays unmirrored; (2) a **pale translucent offset ghost copy** (`0.25..0.40` opacity, estimated by eye) drifts slightly upward-left behind the moving canopy (`Echo` / offset duplicate); (3) foliage **colour saturation triples** (`sat = 0.053` at `00:02` to `0.168` at `00:18`, measured) as brightness dips (`0.523` to `0.362`). After `00:22`, the clip dissolves into full-frame colourful symmetrical mosaics (any face-like forms in the second half are left out per project rules). Maps to `colour-enhancement` (`boost 0.35..0.50`) + `tracers` (`mix 0.30`) + new feathered-centre `mirror` / `symmetrical-texture-repetition` mode.
- **Sound (sure):** Quiet outdoor breeze (`-60.5 dB` at `00:01..00:08`, measured) is overlaid with a rising **deep bass hum (`97..120 Hz` surging `+16..+18 dB` at `00:12..00:20`, RMS `-44.6 dB`, measured)** as the canopy symmetry locks in (`tinnitus` / low drone).
- **Same as another reference:** Masked bilateral symmetry matches **videos 10 (No_Resort_5697) and 11 (Phosform)**; pale offset foliage trails echo **video 14 (DonnyDynamic)**; rising low bass drone (`~100 Hz`) echoes **video 10's `110 Hz` chamber hum** and **video 16's `55/110 Hz` drone**.
