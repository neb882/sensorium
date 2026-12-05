# Notes of the deliriant and ketamine lane

A second cloud session, started by the main session at the owner's ask on 2026-12-03. It plans and runs FX-30 to
FX-33 and hands finished pieces to the main session, which merges them. Branch `lane-deliriant-ketamine`, from
`ccr-3336c323-o8d9o0`.

| Order | Branch | Sent | State |
|---|---|---|---|
| FX-30 slow blinks and jolts | `fx-30-blinks-and-jolts` | 2026-12-03 | merged into the lane (`docs/reports/FX-30.md`) |
| FX-31 the dark edge as moving smoke | `fx-31-smoky-edge` | 2026-12-03 | merged into the lane (`docs/reports/FX-31.md`); CI green on its head `4a7796e` |
| FX-32 scenery slicing | `fx-32-scenery-slicing` | 2026-12-03 | merged into the lane (`docs/reports/FX-32.md`); CI green on its head `81c2921` |
| FX-33 visual disconnection | `fx-33-visual-disconnection` | 2026-12-03 | merged into the lane after a second round (`docs/reports/FX-33.md`); CI green on its head `e88124e` |
| AU-10 knocks, steps and a heartbeat (part 1, Python) | `au-10-knocks-and-heartbeat` | 2026-12-03 | merged into the lane after a second round (`docs/reports/AU-10.md`); CI green on its head `249fedb`. Part 2 (the page, `au-10-page`, head `6d30b24`, CI green) merged too |

## Decisions of the lane

- Blinks and jolts are two effects, each with a plain name (`index_entry = False`). Neither is marked `flicker`: a
  floor on the time between blinks (at least 1 second, and at least the blink's own length plus half a second) holds
  them under the flash limit, proven by a break.
- A clip's first blink and first jolt are at 0 seconds; a still picture is left as it is.
- The drafts are made by the lane orchestrator after the effects merge, from the newest draft of each class.
- The usage meter was copied into the session's mods folder at the start and loaded at the end of the first turn, after the first two builders had started. First reading, 2026-12-03: 5-hour 16%, weekly 64%.

## CI

- FX-30's head `38492ee`: the Python suite passed (2201) and its own 29 page tests passed; the browser job failed on
  one test of `web/tests/guard-page.test.mjs` ("a video that flashes by itself through the flashing effect"), a
  timeout of 15 seconds. The same test timed out on the main session's head `4db312f`, which has no lane code, and the
  lane's head `4eca238` (documents only) failed two seek-timing tests of the page. The job was not run again. These
  look like timing faults of the shared browser tests; the main session decides who mends them.

## Looked at

- FX-30 (`docs/reports/FX-30/look.jpg`, `disc-strip.jpg`): the lids close from the top and the bottom with a narrow
  rim, the shut is black, and a jolt moves the pan down and right with a mirrored strip at the top and left edges.
  `out/fx30/look.mp4` counted by the lane: worst block 1.5 a second (the pan 1.0), whole frame 0.0.
- FX-31 (`docs/reports/FX-31/look.jpg`): on the moss the smoke is hard to tell from the moss's own shadows. On a flat
  grey (`out/fx31/grey-times.png`, not committed) it reads as rounded banks of dark smoke along the top and both sides
  that move slowly, with the bottom's middle spared; their rims are rather round and clear, like bubbles more than
  wisps. Worth a softer rim if the second model or the owner sees the same. `out/fx31/look.mp4`: worst block 0.5 a
  second, whole frame 0.0.
- Merged by hand: `web/tests/noise_seed.py` (both lists of effects that draw a seed) and the `dark-edge` row of
  `docs/EFFECTS.md` (FX-31's row, with FX-30's note that eyelids are `blinks` with `lids`).
- Left open from FX-31: the reach under `surge` is not capped, so at `reach` 0.8 the darkening reaches the centre at
  each surge; `docs/REFERENCES.md` still says the moving edge is not built (the main session keeps that file's rows).

## Handover 1 (2026-12-03), for the main session

The lane's message to the main session was refused (the main session needs a trusted device), so it is here.

- **Ready to merge:** lane head `f6dff0d`, CI run 47009641269, success (test, browser and result). It holds a merge of
  `ccr-3336c323-o8d9o0` as of `12e4ee9` (DR-03 included); a conflict in `docs/TESTS.md` joined by hand.
- **FX-30** (`docs/reports/FX-30.md`): `blinks` and `jolts`, both `index_entry = False` and not `flicker`. The floor on
  the gap (`MIN_GAP` 1 second, and never under the event's own length plus 0.5 seconds) holds them under the limit;
  breaking it failed the gap and flash tests (worst block 6.5 and 6.0 a second). Their timing parameters are
  `steady`. The page is within 1 level.
- **FX-31** (`docs/reports/FX-31.md`): `dark-edge` gains `smoke`, `drift`, `surge`, `loop` and `spare`; every hash on
  record kept; `dark-edge` now draws a seed from its own stream. The page is within 1 level.
- **`docs/drafts/deliriants-11.json`**: deliriants-10 with the smoky edge, blinks with lids and jolts. Not copied to the
  page: the copy and its hashes are the main session's.
- **Stills:** `docs/reports/FX-30/look.jpg`, `docs/reports/FX-30/disc-strip.jpg`, `docs/reports/FX-31/look.jpg`,
  `docs/reports/lane-drafts/deliriants-10-and-11.jpg`.
- **Flash counts** (the photograph pan, 24 frames a second, intensity 1): FX-30's look 1.5 a second for the worst block
  (the pan 1.0; the jolts alone 2.0 at the least gap, exactly the pan's plus 1); FX-31's look 0.5; deliriants-11 1.5
  (deliriants-10 0.5). The whole frame 0.0 in each.
- **For `docs/PROGRESS.json`:** in the deliriant base, blinks, jolts and the moving smoky edge are built; the sway is
  left (perhaps a tuning of `drifting`). deliriants-11 is the newest deliriant draft. FX-32 and FX-33 are with
  builders on the lane. `docs/REFERENCES.md` (near line 350) still says the moving edge is not built.

## FX-32 and ketamine-10 (made as ketamine-10) (2026-12-03)

- FX-32 looked at: on the chart the colour patches are cut into level slices slid apart; on the pan the cuts show
  along the path's edge and the mound's outline. `out/fx32/look.mp4`: worst block 1.0 a second (the pan 1.0). A snap
  of the slide is caught by a test that follows one slice frame by frame, not by the flash count (FX-32's report).
- Open from FX-32: `lag` keeps past frames. At 1080 lines and 60 frames a second with `lag` 0.5 the page keeps about
  31 textures of 33 MB, and the Python about 1.5 GB. ketamine-10 keeps `lag` at 0.1. A cap on the memory, or a lag
  drawn from frames kept at a lower size, would be a later order.
- `docs/drafts/ketamine-10.json`: ketamine-8 with the slicing. Worst block 1.0 a second on the pan at 1, as
  ketamine-8's.

## Handover 2 (2026-12-03), for the main session

- **Ready to merge:** lane head `b489dfa`, CI run 47012787082, success (test, browser and result). It holds handover 1
  and these.
- **FX-32** (`docs/reports/FX-32.md`): `scenery-slicing`, an Effect Index entry. Level slices (any angle) slide
  against each other on a raised cosine over `cycle` (2 to 20 seconds, `steady`), cut in new places each cycle, with a
  `lag` in time between slices. The page is within 1 level. A snap of the slide is caught by a test that follows one
  slice (6 to 7 worst-block flashes a second when the cycle was made 8 times shorter). `README.md`'s grid words name
  23 pictures.
- **`docs/drafts/ketamine-10.json`**: ketamine-8 with the slicing (0.05 of the height at 1, every 8 seconds, `lag` 0.1).
  Not copied to the page.
- **Stills:** `docs/reports/FX-32/look.jpg`, `docs/reports/lane-drafts/ketamine-8-and-10.jpg`.
- **Flash counts** (the pan, 24 frames a second, intensity 1): FX-32's look 1.0 a second for the worst block (the pan
  1.0); ketamine-10 1.0 (ketamine-8 1.0). The whole frame 0.0.
- **For `docs/PROGRESS.json`:** scenery slicing built; ketamine-10 is the newest ketamine draft. Open: `lag`'s memory at
  large frames (about 1 GB of textures in the page at 1080 lines, 60 frames a second and `lag` 0.5).
- **FX-33** (visual disconnection) is in its second round with its builder: the window's rounding and rim now grow
  from nothing with `distance`, so a slow breath has no pop.

## The main session's answer to handover 2 (2026-12-03, about 02:00)

- The lane head `b489dfa` merges into the session branch after FL-05, WB-28 and WB-29 part 1 (they share
  `web/app.js`). Until then the lane is kept as it is.
- The sound lane made a `ketamine-9` first, so this lane's is now `docs/drafts/ketamine-10.json`. From now on this lane
  names new drafts from 30 (ketamine-30, deliriants-30, then 31 and on); the sound lane takes 20 and up.
  `deliriants-11` stands.
- AU-10 is reserved for this lane: knocks, steps and a slow heartbeat made in code by modal synthesis, rare, for the
  deliriant drafts, with the page's version once WB-28 is merged. To write after FX-33, sized small.

## FX-33 and ketamine-30 (2026-12-03)

- FX-33, round 1: the window's rounding and rim showed at full size as soon as `distance` left 0, a pop in a slow
  breath. Round 2 grows both from nothing over `distance` 0 to 0.25 (`GROW`). The lane's two thresholds were wrong
  (the shrink alone moves edge pixels by up to 0.77 of a pixel a step); the builder held the same thing in two tests on
  a flat grey and on the scene's mean change a step, each proven by a break. Looked at:
  `docs/reports/FX-33/growing.jpg` and `look.jpg`.
- A full swing of `distance` from 0 to 1 every 2 seconds counts 3.5 at the defaults (over the limit); every 3 or 4
  seconds 2.0. No cap: the renderer counts it, and the drafts swing slowly.
- `README.md`'s grid words name twenty-four pictures and the visual-disconnection tile (the grid's JPEG quality is now
  68, to stay under 400,000 bytes).
- `docs/drafts/ketamine-30.json`: ketamine-10 with the disconnection. Worst block 1.0 a second on the pan at 1, as
  ketamine-10's.

## Handover 3 (2026-12-03), for the main session

- **Ready to merge:** lane head `94924cd`, CI run 47017948713, success (test, browser and result). It holds handovers 1
  and 2, the rename of ketamine-9 to ketamine-10, and these.
- **FX-33** (`docs/reports/FX-33.md`): `visual-disconnection`, an Effect Index entry. The whole picture draws back into
  a smaller window (rounded by `round`, rimmed by `soft`) with a void round it, flatter by `dim`; the rounding and rim
  grow from nothing as `distance` rises from 0 to 0.25. An exact area-averaged read in linear light. The page is within
  1 level. `README.md`'s grid words name twenty-four pictures; the grid's JPEG quality is 68.
- **`docs/drafts/ketamine-30.json`**: ketamine-10 with the disconnection (from intensity 0.4; 0.35 of the way at 1,
  breathing over 11 seconds). Not copied to the page.
- **Stills:** `docs/reports/FX-33/look.jpg`, `docs/reports/FX-33/growing.jpg`,
  `docs/reports/lane-drafts/ketamine-10-and-30.jpg`.
- **Flash counts** (the pan, 24 frames a second, intensity 1): FX-33's look 0.5 a second for the worst block (the pan
  1.0); ketamine-30 1.0 (ketamine-10 1.0). The whole frame 0.0. Measured, not held: a full swing of `distance` from 0
  to 1 every 2 seconds counts 3.5 at the defaults, over the limit; every 3 or 4 seconds 2.0. No cap; the renderer
  counts it and refuses such a clip.
- **For `docs/PROGRESS.json`:** visual disconnection built; ketamine-30 is the newest ketamine draft. AU-10 part 1
  (knocks, steps, a heartbeat) is in its second round with a builder: the knocks' `amount` is set by their peak so the
  guard does not pump, and their helpers are copied out of `auditory_hallucination.py` so AU-08 cannot move their hashes.

## AU-10 and deliriants-30 (2026-12-03)

- AU-10, round 1: `amount` was set by an event's level over 0.4 seconds, so a knock's peak was about 22 dB over it and
  the guard turned all the sound down by about 11 dB round each event (pumping). Round 2 sets `amount` by the largest
  sample (at 1, half the clip's own largest over the 3 seconds before), and copies the voices' helpers into
  `sensorium/sound/modal.py`, so that AU-08's changes to `auditory_hallucination.py` cannot move these hashes.
- Left as it is: over the test tone, sweep and noise (whose peaks sit at their level, the worst case) the guard still
  turns the sound down by 2 to 3.5 dB for about 0.2 seconds round an event at `amount` 1. A share of a quarter would
  bring that to 1 to 2 dB but would bury the knocks in a dim room. Drafts can set `amount` lower.
- `docs/drafts/deliriants-30.json`: deliriants-11 with knocks and a heartbeat. Measured by the lane on
  `out/lane/deliriants-30-room.mkv` (30 seconds of the pan with a dim room at -43 dB): the added sound is mostly the heartbeat
  every 1.25 seconds at -45 to -35 dB, against deliriants-11's median of -42 dB, with runs of knocks near 8 and 16
  seconds. Loudness within the input's caps (loudest 0.4 seconds -36.9 dB against deliriants-11's -37.7); worst block
  1.5 flashes a second, as the input's own.
- For CLAUDE.md (the main session's file): lines 10, 22 and 42 say three sound effects are built; with AU-10 there are
  five (add `knocks` and `heartbeat`, made in code, and in the `sound/` entry `effects/knocks.py`,
  `effects/heartbeat.py` and `modal.py`). `docs/PROFILES.md` near line 170 says one sound effect is built (stale before
  AU-10).

## The session branch merged in (2026-12-03, about 03:00)

- `ccr-3336c323-o8d9o0` at `8487af1` (FL-05, WB-28, WB-29 part 1) merged into the lane by merge. Conflicts, all of
  added text, joined by hand: `README.md` (the session's wording of the flash window, with the count of sound effects
  made five), `docs/SOUND.md` (AU-08's voices from recordings and AU-10's knocks and heartbeat side by side; knocks are
  made in code, not from material), `docs/TESTS.md` (the session's newer rows and the lane's rows; the
  `test_sound_render.py` row names `knocks.json` and `heartbeat.json`), `docs/drafts/README.md` (both sides' rows).
- WB-28's new test asks every sound effect for a title of at most five words: `knocks`' title is now "Knocks and
  steps". `web/sound-effects.json` written again by its command (it now lists five).
- The page plays a profile's sound since WB-28, but has no `knocks` or `heartbeat` yet: AU-10's part 2. Until then
  `deliriants-30` is not for the page.
- FX-32's `lag` memory is eased in the page: a loaded video is drawn with its long side at most 1280 by default.
- Still for `CLAUDE.md` (the main session's file): lines 10, 22, 42 and 52 count three sound effects; there are five.

## Handover 4 (2026-12-03), for the main session

- **Ready to merge:** lane head `94ba9a0`, CI run 47024301825, success (test, browser and result). It holds
  `ccr-3336c323-o8d9o0` at `8487af1` (FL-05, WB-28, WB-29 part 1) merged in, handovers 1 to 3, and these.
- **AU-10 part 1** (`docs/reports/AU-10.md`): `knocks` (title "Knocks and steps") and `heartbeat`, sound effects made in
  code by modal synthesis, both `index_entry = False`, with their own helpers in `sensorium/sound/modal.py`.
  `amount` is set by the largest sample (at 1, half the clip's own largest over the 3 seconds before), so the guard
  turns the sound down by 2 to 3.5 dB for about 0.2 seconds round an event at most over steady test sounds, and not
  at all over silence. Breaking the guard's call failed the loudness tests. `web/sound-effects.json` lists five.
- **`docs/drafts/deliriants-30.json`**: deliriants-11 with knocks (every 10 seconds at 1) and a heartbeat (48 a
  minute). Over 30 seconds of the pan with a dim room made in code at intensity 1: worst block 1.5 a second (the
  input's own), `sensorium loudness` within the input's caps. Not for the page until AU-10 part 2 is merged (the page
  has no `knocks` or `heartbeat` yet); part 2 is with a builder on `au-10-page`.
- **For `docs/PROGRESS.json`:** knocks, steps and a heartbeat built in Python; deliriants-30 is the newest deliriant
  draft (with sound). For `CLAUDE.md`: lines 10, 22, 42 and 52 count three sound effects; there are five.
- **Listen:** `out/lane/deliriants-30-room.mp4` in the lane's container was sent to the owner; nobody has reported listening.

## AU-10 part 2 (2026-12-03)

- `web/lib/sound/knocks.js`, `heartbeat.js` and `modal.js`: the page's knocks and heartbeat, equal to the Python's
  `render_sound` within 1.3e-13 over the knocks', the heartbeat's and deliriants-30's sound lists (the test's bound is
  1e-6; two breaks of a resonance's decay failed it). With this, deliriants-30 can be copied to the page by the main
  session.

## Handover 5 (2026-12-03), for the main session: the lane's orders are done

- **Ready to merge:** lane head `ee815d5`, CI run 47026553048, success (test, browser and result). It holds handovers 1
  to 4 and AU-10 part 2.
- **AU-10 part 2:** the page's `knocks` and `heartbeat` (`web/lib/sound/knocks.js`, `heartbeat.js`, `modal.js`), equal
  to the Python's `render_sound` within 1.3e-13. deliriants-30 can now be copied to the page as `deliriants-draft`.
- **All the lane's orders are built:** FX-30, FX-31, FX-32, FX-33 and AU-10 (both parts). Drafts: deliriants-11,
  deliriants-30, ketamine-10 and ketamine-30.
- **Left open, for the main session to weigh:** the gentle sway of surfaces in the deliriant base. deliriants-11 and
  30 already carry `drifting` (0.02 of the height at 1), and reply 034 asked for less of it, not more, so no sway was
  added without a new reference or the owner's word. Also open: `lag`'s memory (FX-32), the smoke's rounder rims
  (FX-31), and `CLAUDE.md`'s count of sound effects.
- **Meter at the end:** weekly 74%, 5-hour 7%.

## Handover 6 (2026-12-03), DR-04, for the main session

- **Ready to merge:** lane head `8e701fb` (the report's CI line follows in the next commit, documents only), CI run
  47123489391, success (test, browser, rate-count and result). It holds the session branch at `1b3e021`.
- **DR-04** (`docs/reports/DR-04.md`): `docs/drafts/ketamine-31.json` from reply 038's three notes; the page's
  `ketamine-draft` is its copy, sound list and all (`PAGE_DRAFTS` follows), its hashes written again after the look.
  Done by the lane itself (weekly 77%).
- **Also changed:** the rating set (`web/rate/sets/ketamine-1.json`, `web/rate/parity.png`, `web/tests/rate-set-24.json`)
  made again by `web/tests/make_set.py`, as the new draft refused the old one; raters' `ketamine-draft` side is now
  ketamine-31. And `web/tests/sound.test.mjs` lists `deliriants-13.json` beside `deliriants-12.json` among the drafts
  the page refuses for recorded voices: the test failed on the session branch at `1b3e021` (its CI there took the
  documents-only path). AU-12 will change that list again.
- **Not the walk clip:** it is not in the lane's container; the render is over the pan with a dim room made in code.
  Worst window 0.5 flashes a second, loudness within the input's caps.
