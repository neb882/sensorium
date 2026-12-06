# Reply 037: the published page's sound (part 3) and first-time-visitor faults (part 6)

**Date:** 2026-12-06.
**Scope:** Per `docs/exchange/QUEUE.md`, GP-12 covers parts 1, 2, 4 and 5 on the graphics card, so this reply covers **part 3 (Sound)** and **part 6 (Faults)** only.

## Published build checked

Opened `https://neb882.github.io/sensorium/` and `https://neb882.github.io/sensorium/rate.html` fresh in a Chromium-based browser on 2026-12-06 (published build matching `origin/main` at `2f2bd69`; the subsequent commit `c8f0d3c` changed only `dmt-draft`'s picture `places` and description, not any profile's `sound` list).

- **First visible lines on `https://neb882.github.io/sensorium/`:**
  - Header: `sensorium` and `About`.
  - First line under the stage (`#test-video-note`): `Made in this page from "Path through moss into Gullmarsskogen ravine" by W.carter, CC0 1.0, commons.wikimedia.org/wiki/File:Path_through_moss_into_Gullmarsskogen_ravine.jpg`.
  - First line of the profile text (`#what`): `Deliriants, a draft.` followed by `Deliriants, a working draft, built on Stas Constantine's replications of a deliriant room.`
- **Exact Profile list (`#profile-list`):** `No profile`, `psilocybin-draft`, `lsd-draft`, `dmt-draft`, `deliriants-draft` (selected on fresh load), `ketamine-draft`.

## Part 3. Sound

### How this was checked (and what was not)

- The browser automation sandbox enforces a 50 MiB file-upload cap, which rejected the full 96.3 MB `postfire2.webm`, and headless browser audio output cannot be recorded directly.
- To listen to each published profile's sound on `postfire2.webm` directly, all five published `origin/main:web/profiles/*.json` sound lists were rendered on `postfire2.webm` (first 8 seconds at intensity `0.5`, next 8 seconds at intensity `1.0`, with `"Level the sound"` on: levelling gain `+15.92 dB`, levelled input RMS `-25.6 dB`, peak `-1.0 dB`) through the project's sound renderer and loudness guard, and heard directly.
- To test profile and intensity switches by ear, a stitched sequence (`dmt-draft` at `0.5`, to `dmt-draft` at `1.0`, to `lsd-draft` at `1.0`, to `deliriants-draft` at `1.0`) was crossfaded with the same 50 ms crossfade used by `web/lib/sound/compose.js` (`FADE = 0.05`) and heard directly.
- Live switching in the published page UI was tested on `https://neb882.github.io/sensorium/` using the built-in 10-second `640x360` test video while moving intensity from `0.50` to `1.00` and switching across all five profiles during playback, and cross-checked against `web/lib/sound/player.js`.
- **Not verified:** live audible speaker output directly from the browser on a 1080p clip under desktop playback load (for example, OS audio-buffer underruns during heavy video decoding).

### What each published profile does to `postfire2.webm` (at 0.5 and 1.0)

Measured levels are against the levelled `postfire2.webm` input (RMS `-25.6 dB`, peak `-1.0 dB`).

| Profile | At 0.5 (RMS / delta / peak) | At 1.0 (RMS / delta / peak) | Guard gains (0.5 / 1.0) | What the changed sound adds or changes that the clip's own sound does not |
|---|---|---|---|---|
| `deliriants-draft` | `-33.7 dB` (`-8.0 dB`) / `-13.8 dB` | `-29.6 dB` (`-2.8 dB`) / `-6.9 dB` | `1.00` / `1.00` | Muffles the outdoor scene into a distant dark room and places a slow heartbeat, distant knocks, short static crackle, and close-up intelligible English voices (`auditory-hallucination`) over it. |
| `dmt-draft` | `-39.4 dB` (`-13.7 dB`) / `-16.4 dB` | `-47.0 dB` (`-20.2 dB`) / `-22.0 dB` | `1.00` / `1.00` | Drops the scene far down in level while layering a held 4.3 kHz whine at 0.5 that turns into a rapid choppy buzz and dense dry clicks (`tinnitus.crackle`) under the same held whine at 1.0. |
| `ketamine-draft` | `-30.8 dB` (`-5.1 dB`) / `-10.5 dB` | `-36.0 dB` (`-9.2 dB`) / `-13.0 dB` | `1.00` / `1.00` | Pulls the forest backward into a hollow, metallic tube-like comb and distant room at 0.5, then sinks further at 1.0 with a slow 0.8 Hz pulse and a deep 45 Hz low rumble. |
| `lsd-draft` | `-27.9 dB` (`-2.2 dB`) / `-5.7 dB` | `-28.9 dB` (`-2.1 dB`) / `-5.7 dB` | `1.00` / `1.00` | Widens and brightens the bird calls into glassy, gently circling stereo shimmer and resonant echo tails that stay airy at 0.5 and become lush and swirling at 1.0. |
| `psilocybin-draft` | `-28.8 dB` (`-3.1 dB`) / `-7.9 dB` | `-27.1 dB` (`-0.3 dB`) / `-2.3 dB` | `1.00` / `tone 0.99` | Warms and rounds the bird calls with a soft wooden resonance and gentle stereo sway at 0.5, deepening at 1.0 into fuller reverberant tails over a slow warm ambient pulse. |

### Harshness, clicks, bursts and loudness jumps

- **`dmt-draft` (harsh and broken in loudness on the published page):**
  - **Held high tone:** a piercing, sustained `4.3 kHz` whine sits on top at both `0.5` and `1.0` without easing off.
  - **Relentless dry clicks:** at `1.0`, `tinnitus.crackle` reads as continuous hard Geiger-counter clicks on top of the choppy buzz.
  - **Severe loudness collapse:** overall RMS drops `-13.7 dB` below the levelled clip at `0.5` and `-20.2 dB` at `1.0` (`-47.0 dB` RMS), making the profile much quieter than every other draft and causing a huge loudness jump when leaving it.
- **`deliriants-draft` (abrupt speech jumps):**
  - No digital clipping or piercing tone, and the muffled room, knocks and heartbeat sit smoothly, but the close-up `auditory-hallucination` voices cut in dryly and much louder than the recessed `-33.7 dB` muffled forest behind them, producing sudden bursts whenever a voice phrase enters.
- **`ketamine-draft`, `lsd-draft`, `psilocybin-draft`:**
  - Smooth across both `0.5` and `1.0`: no harsh held tone, no clicks, no harsh bursts, and no sudden internal loudness jumps. (`psilocybin-draft` at `1.0` touches `tone_gain = 0.99` softly with no audible pumping.)
  - (The loudness drop and harshness in `dmt-draft` and the balance of the other drafts are already addressed in the proposed profiles on branch `gm-044` from Reply 044 Part A; this section documents what is currently published on `main`.)

### Switching profiles and moving the intensity slider while playing

- **In the live published page (tested on the `640x360` test video):**
  - Both sound boxes under Tune, Sound (`Level the sound` and `Change the sound as the profile does`) were checked by default.
  - Dragging intensity from `0.50` to `1.00` and switching across `dmt-draft`, `deliriants-draft`, `ketamine-draft`, `lsd-draft` and `psilocybin-draft` while playing kept video playback running continuously without freezing or dropping frames to a halt (`data-playing` stayed `"true"`, playhead progressed steadily, canvas `data-draws` incremented smoothly, and profile headers and effect counts updated immediately).
  - Per `web/lib/sound/player.js`, rapid slider drags do not pile up worker renders: `SoundPlayer.set()` coalesces intermediate changes (`this.again = true` while `this.busy` runs), renders the latest track in the worker, and swaps it in seamlessly at `LEAD = 0.75 s` ahead of playback via a 50 ms crossfade (`compose.js`, `FADE = 0.05`). That introduces a short lag (about `0.75 s` plus worker render time) before the heard sound catches up to a slider move, rather than dropping out or stuttering. On a short looping clip, a switch requested near the end of the loop waits for the wrap before committing (`seconds + FADE + AFTER > end`).
- **Heard across the 50 ms crossfade sequence:**
  - **No clicks or pops** at the 50 ms crossfade boundaries (`dmt-draft 0.5` to `dmt-draft 1.0`, to `lsd-draft 1.0`, to `deliriants-draft 1.0`).
  - **Large perceived loudness jump when leaving `dmt-draft`:** switching from published `dmt-draft` at `1.0` (`-47.0 dB` RMS) to `lsd-draft` at `1.0` (`-28.9 dB` RMS) produces a sudden `+18 dB` surge across 50 ms, and switching into `deliriants-draft` at `1.0` (`-29.6 dB`) jumps similarly if a voice burst is active. Until `dmt-draft`'s overall level is brought into line with the other profiles, switching out of `dmt-draft` while playing will startle a listener who turned volume up during `dmt-draft`.

## Part 6. Faults (first-time visitor check)

Tested `https://neb882.github.io/sensorium/` at `1280x800`, `800x800` and `430x932` (with `Use your own`, `Save`, `Tune` and `About` opened and scrolled, keyboard shortcuts `E` and `M` toggled, and profiles switched) and `https://neb882.github.io/sensorium/rate.html` at `1280x800` and `430x932`.

### Concrete faults a first-time visitor trips over

1. **Sticky video stage overlaps scrolled `About` and `Tune` headers (desktop `1280x800` and mobile `430x932`).**
   When scrolling down with `About` or `Tune` open in single-column/scrolled states, `#output` remains sticky at `y = 0` (`282.55 px` tall at `430x932`) and covers the top of the `About` heading and its `Close` button as well as the `Tune` header and tab strip. A visitor scrolling down to read `About` or adjust sliders loses sight of the panel's own close button and tabs under the pinned stage.
2. **Duplicate `"Sound warps and echoes"` rows in `deliriants-draft` (Tune, Sound).**
   `deliriants-draft.json` uses two separate `auditory-distortion` entries in its `sound` list (one before `heartbeat`/`tinnitus`/`auditory-hallucination` and one after `auditory-hallucination`). In Tune, Sound, both render with the exact same heading `"Sound warps and echoes"` and identical descriptions, with no indication of which stage is which, so it looks like a broken duplicate control.
3. **Icon-only stage toolbar buttons lack visible labels.**
   On the stage bar, `Compare`, `Close your eyes`, `Another version`, `The changed sound` and `Full screen` show only SVG icons (their text `<span class="words">` is hidden at normal widths, leaving only hover `title` tooltips). On first load, and especially on touch screens without hover, it is not obvious what distinguishes `Compare` from `Close your eyes` or `Another version`.
4. **No one-line orientation at the top of the page, and dense `Come up` / `Come down` wording.**
   On fresh load, the top of the page jumps straight from the word `sensorium` to the playing video and its Wikimedia attribution line; the visitor has to scroll below the controls or open `About` to learn what the site actually does. Inside Tune, Playback, the explanation (`"over 3 loops of this video (30 seconds), the fewest that last 30 seconds..."`) is wordy and hard to parse at a glance, and because `Come up` and `Come down` default to `"Over the first third"` and `"Over the last third"`, the intensity readout shows `"X of 1.00"` moving on its own without explaining near the slider why the value is changing.
5. **Mid-word Wikimedia URL wrapping (`index.html` and `rate.html`).**
   Aggressive word-breaking splits the Wikimedia Commons URL mid-token (`moss_into_Gullmarsskogen_ravine` at `430 px` on `index.html`, and `commons.wi` / `kimedia.org/...` at both `1280 px` and `430 px` on `rate.html`), making the attribution line look slightly broken.
6. **`rate.html` has no link back to the main page, and inconsistent substance capitalization.**
   Once on `https://neb882.github.io/sensorium/rate.html`, there is no header or footer link back to `sensorium` (`./`). Also, the set labels on `rate.html` mix lower and upper case (`ketamine`, `psilocybin`, `LSD`, `DMT`, `deliriants`), whereas the main page capitalizes all five consistently (`Psilocybin`, `LSD`, `DMT`, `Deliriants`, `Ketamine`).
7. **Controls that only appear on larger videos (`Drawn at` / `Another version`).**
   On the default `640x360` test video, `#draw-size-group` (`Drawn at`) is hidden (expected, since 640 is already the smallest cap), while `Save` still shows `"A smaller size, where one is offered, is quicker to save"`, which can briefly puzzle a visitor who sees no size control yet.

### Responsive layout checks (what did NOT break)

- **Zero horizontal overflow** at `1280x800`, `800x800` and `430x932` on both `index.html` (including with `Tune` open) and `rate.html`.
- At `800x800`, substance chips and action buttons fit cleanly on single rows.
- At `430x932`, `#time` hides cleanly to preserve scrub-bar width, substance chips wrap neatly into two rows (4 + 2), and action buttons remain on one row.
- Keyboard shortcuts `E` (`Close your eyes`) and `M` (sound toggle) updated `aria-pressed` cleanly in both directions.

### Browser console errors and network observations

- **`https://neb882.github.io/sensorium/`:** **0 console errors and 0 uncaught exceptions** across fresh load, opening `Use your own`, `Save`, `Tune` and `About`, moving intensity, switching all five profiles, pressing `E` and `M`, and resizing across `1280x800`, `800x800` and `430x932`.
  - Network note: all 50 initial-load requests, `sound-effects.json`, all 12 `lib/sound/*.js` modules, and all four LibriVox FLAC voice files (`lucretius-rerum-natura.flac`, `poe-alone.flac`, `rossetti-dream-land.flac`, `noyes-drake.flac`) returned HTTP `200`. One entry for `https://neb882.github.io/sensorium/lib/sound/worker.js` (`resourceType: "script"`) appeared with `status: 0` when the sound worker initialized (no console error was raised; worth checking whether a cancelled or opaque worker fetch occurs on load).
- **`https://neb882.github.io/sensorium/rate.html`:** **0 console errors and 0 uncaught exceptions** at `1280x800` and `430x932`.
  - Network note: `rate/sets/ketamine-2/ketamine-draft.json` and `rate/sets/ketamine-2/psilocybin-draft.json` each logged an initial `status: 0` entry followed immediately by HTTP `200`; all other JSON and `parity.png` requests returned HTTP `200`.
