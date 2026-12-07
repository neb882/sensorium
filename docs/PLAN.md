# The plan from 2026-12-03: perfect the profiles

Written on 2026-12-03 by the main session while it ran on Fable 5.2, at the owner's ask: look at what can be done
better, lift the restrictions the profiles do not need, flesh out the sound of every profile, bring DMT up, and
add what makes the page pleasant to use. The orchestrator on Opus 5.5 carries it out. This file stands over
`docs/PROGRESS.json`'s `next` list where they differ. Mark each order here as it lands.

## What is going wrong, with the evidence

Each item below was found or measured on 2026-12-03 (`scratchpad` measurements over CC0 clips; the figures are
measured, the readings of them are the main session's).

1. **The sound is pinned under the clip's own quiet.** The loudness guard holds the output to the input's loudest
   0.4-second window, with a floor of -30 dB (`sensorium/sound/guard.py`, `caps`). The CC0 clips in `out/clips/`
   average -41 to -47 dB. Every voice, knock, drone and room is held to the level of quiet wind, and a listener
   has turned the volume up to hear the clip at all. Order AU-16 levels the clip first.
2. **The distortion's parts make sound quieter.** The comb, the echo and the room mix copies whose weights add to
   at most 1, so that no sample can be larger than the input's largest (`auditory_distortion.py`, "No louder by
   itself"). On broadband sound that costs the average level: on `out/au08/room.mkv`, ketamine-draft at intensity
   1 came out 13.2 dB under its input (the comb -5.1, the room -4.7, its intended suppression -3.5), and 14.8 to
   18.6 dB under on two other clips. Video 1's ketamine state is 4 dB under its opening (`docs/REFERENCES.md`). The
   guard exists to hold peaks; the parts need not. Order AU-15.
3. **Two profiles never got the sound that was built for them.** The sound lane made `psilocybin-21` (waver,
   echoes, room, a warm drone, following the sound) and `lsd-20` (echoes and a hum). They waited on "the owner's
   listen", but the owner listens in the page, and the page kept `psilocybin-10` and `lsd-12`, which have only
   the comb. Nothing could break that wait. `psilocybin-22` and `lsd-21` (written today) put them on the page.
4. **The sound below the middle of the slider was barely there.** At intensity 0.5, where the page opens, the
   deliriant took 1.2 to 4.2 dB off the clip's highs and 0.2 to 2.7 dB off its level: the owner heard "the normal
   audio just plays". The convention that kept every draft's fainter tuning up to 0.5 (DR-03) was made for the
   look and had no reason to hold for the sound. It is retired for both (below).
5. **DMT has none of its signature.** The references' DMT (video 1's DMT state; videos 10, 16 and 17) redraws
   leaves and bark into eyes and crawling coloured veins in cycling colours, and goes over into full-frame
   symmetrical geometry: ribbed arches, rows of glowing dots, a tunnel. `dmt-draft` stacks the warps the
   psychedelics use (mirroring, recursion, patterning, haze, colour). The surface redrawing was left to the
   neural renders on the owner's card, outside the page, and the geometry waited on an open question about the
   flash limit that no order answered. Orders FX-36 and FX-37, and the answer to that question, are below.
6. **The picture and the sound do not know about each other.** Every wave has its own period (3.1, 3.5 and 9
   seconds in dmt-draft), unrelated to the sound, and nothing in the picture answers what is heard. Synaesthesia
   is among the most reported psychedelic effects (Effect Index entry `synaesthesia`). Order FX-35 lets any
   picture parameter follow the sound; AU-13 lets the deliriant's sound follow its blinks.
7. **Nobody has tuned anything by eye or ear, because nobody can capture it.** The standing "matched" (a rater
   tuned it against their own experience) is defined in `CLAUDE.md` and has never been used. The second model
   could not finish request 037. The owner can move every slider in the page, and cannot keep what they set.
   Order WB-32 makes the page's settings into a profile the owner can paste to the orchestrator. That is the
   project's rating loop until the rating page has raters.
8. **The process spends its effort on bookkeeping.** A change of a few numbers in one draft makes a numbered
   draft, a README row with each figure's standing, a page copy, an entry in `PAGE_DRAFTS`, new golden hashes and
   a main deploy of about 25 minutes. `docs/PROGRESS.json`'s `next` holds 28 entries, most of them history.
   Profile `source` fields run to 1,500 characters. The rules below cut this.
9. **The orchestrator answered asks literally and in small steps.** Asked about the deliriant's own sound, it
   proposed three cautious steps, the first of which left intensity 0.5 as it was, where the owner had heard the
   fault. It did not ask why the sound felt thin in every profile, and it did not measure the level of what it
   shipped. The section "How the orchestrator works" is written against this.

## Rules lifted on 2026-12-03

The owner's word of 2026-12-03: "Remove any restrictions that we might not need in order to perfect the
profiles." These go, and `docs/PROGRESS.json` (`retired_rules`, `decisions_in_force`) records them.

| Rule | What replaces it | Why it held, and why that no longer holds |
|---|---|---|
| A draft keeps its earlier, fainter tuning below intensity 0.5 (DR-03) | Each profile is tuned over its whole slider. 0.5 is a plain, common experience; 1 is as bold as the boldest replications. | It kept the second model's reference tuning somewhere on the slider. That tuning is in `docs/drafts/` and in git, and the page opens at 0.5, where it hid every change. |
| Every tune is a new numbered draft, a README row and a page copy equal to it (`PAGE_DRAFTS`) | The page's profile in `web/profiles/` is the working draft. A numbered snapshot goes into `docs/drafts/` only when the owner is sent a clip of it. | Git keeps every version. Six files a tune slowed tuning to a crawl (HK-02). |
| The page's drafts have golden hashes in `tests/golden/` | Only the test profiles of single effects (`tests/profiles/`) are hashed. | Repeatability is a property of the effects, and their hashes guard it. A draft's hash only proved the numbers had not changed, which is the point of tuning (HK-02). |
| A profile entry's `source` gives every figure's standing and history in prose | `standing` plus one or two sentences of source. The history is the commit log. | The standing rule stays for documents and claims. Repeating it in JSON made 1,500-character fields nobody reads. |
| Every effect is settled in Python before the page has it | An effect may land in the page first as a prototype, with page tests (unchanged at 0, repeatable in the test browser, its flash counted as the page counts), and is not owed a Python port (the owner's word of 2026-12-04; until then it was to be ported once the owner kept its look). A profile that uses one is drawn only by the page (HK-02). | Two implementations held within 2 levels doubled the cost of every effect and delayed every look. A page-only effect has no exact hashes: its page tests hold it. |
| No faces (`docs/PIPELINE.md`) | No real people in any input, frame or picture committed. Eyes, masks and figures drawn in code may be drawn: the DMT and deliriant references are made of them. | The rule's reason is privacy and the public history. Drawn forms touch neither. |
| A sound effect may not make the sound louder by itself | The loudness guard holds every output; an effect may make up its own level (AU-15). | The guard runs on every changed sound and no argument turns it off. |

These stay, because their reasons stand: the flash count before a person sees a render, and the page's flash guard;
the loudness guard before a person hears one; intensity 0 is the input; renders are repeatable; no dosing content;
nobody else's work; no personal details; `main` merged locally after CI; GitHub's policies.

## The bar for each profile

What a profile must do before the owner is asked whether it is right. Picture and sound are planned together.
Every item is guessed until the owner matches it, except where a source is named.

| Profile | Picture: the signature | Sound: the signature |
|---|---|---|
| psilocybin | Breathing, flowing surfaces; warm vivid colour; trails; mirrored rosettes in textures. Breathing that swells on the sound (FX-35). | Warmer and clearer at the low end (enhancement, AU-17); a pitch that wavers; soft echoes and a long room; a warm drone; a slow swell locked to the picture's breathing. |
| LSD | Crisp, sharpened; patterning on surfaces; colour washes that answer each new sound (FX-35); drifting. | Bright and wide (enhancement, AU-17); sounds that move round the head (orbit, AU-17); short metallic echoes that start over on each sound; a sweeping comb; a hum. |
| DMT | An arc: shimmer and harsh sharpening; surfaces redrawn into crawling veins and eyes (FX-37); geometry growing from the edges; at the top, full-frame geometry that keeps the scene's coarse light (FX-36), pulsing on the sound. | The scene drowned under a rising whine; a pulsing that quickens into a buzz on 118 Hz (pulse, AU-17; video 1, measured by the second model); a rising tear of noise at the top, then a vast bright room. |
| ketamine | Grey, soft, hazy, slowed; trails; disconnection; slow swings (PR-01's 'A second look'). | Muffled and distant, a tube-like comb, a room, but about 4 dB under the clip at the top, not 13 to 18 (AU-15); a slow pulsing; at the top the scene falls away under a deep drone. |
| Deliriants | Dim smoky room, dark shapes, blinks, jolts, static. | The clip's own sound muffled and ducked with each blink (AU-13); wind and hum heard as whispering (AU-14); voices, knocks, a heartbeat, in one dark room. |

The DMT draft's arc, for DR-05 once FX-36 and FX-37 land: up to 0.3, shimmer, sharpening and colour cycling;
0.3 to 0.6, veins and eyes on the surfaces with patterning; 0.6 to 0.85, geometry grows in from the edges; 0.85
to 1, the geometry takes the frame. Recursion's peak at 0.9 and fall at 1 in dmt-23 goes.

## The flash question the geometry waited on, answered

A moving pattern flashes when a point's light swings up and down fast. A pattern of period P pixels moving at v
pixels a second swings each point v / P times a second. So FX-36's rule: no part of the geometry whose light
contrast is above 0.1 swings any point more than 2 times a second (v / P at most 2, for rotation and zoom as
well as sliding), and a part that pulses its light does so at most twice a second. The page's flash count
cannot see stripes finer than its blocks (`CLAUDE.md`, "No render reaches a person"), so FX-36 carries its own
test: the share of pixels whose light crosses its mean more than 6 times in a second, on the page's render of
the test clip at intensity 1, must be 0.

## The queue

Lanes are the cloud sessions of `docs/PROGRESS.json`'s `decisions_in_force`. Each lane is sent its next two
orders at once, so that it is never idle waiting for the orchestrator. Astra (ChatGPT 6.2 Astra) was let onto the project on 2026-12-03 and left the same day without pushing; its orders
went back to the project's builders. The lanes finish what they hold and take nothing more, since each carries a large
context. New orders go to fresh `sn-builder` agents started by the orchestrator, on Sonnet for mechanical orders and
on Opus for orders that change how a picture or a sound is computed, paced against the weekly usage. The owner
renewed the week's usage on 2026-12-03 and lifted the limit on how many run at once: from then, each order whose
work it builds on has landed runs at once, in a cloud session of its own (each has its own machine), and the
orchestrator reviews and merges. RV-01 is dropped.

| Order | What | Who | After |
|---|---|---|---|
| done | `deliriants-15`, `psilocybin-22`, `lsd-21` onto the page (measured 2026-12-03: at 0.5 the deliriant's highs -10 dB, psilocybin's level -4 dB, LSD's change 11 dB under the signal; guard gains 1.0) | orchestrator | |
| done | HK-02: lighter drafts and page-first prototypes (on main 2026-12-03) | builder (Sonnet) | |
| done | TL-04: `sensorium inspect`, one sheet of frames, spectrograms and level for a render beside its input (session branch 2026-12-03) | builder session (Sonnet) | |
| done | AU-16: level the clip (on main 2026-12-03; the page's box on by default) | sound lane | |
| done | AU-14: `auditory-misinterpretation` (on main 2026-12-03, in `deliriants-17` only) | builder (Opus) | |
| done | AU-17: `auditory-enhancement`, `orbit` and `pulse`, used by no profile yet (session branch 2026-12-03) | builder session | |
| done | AU-15: the distortion keeps the level, `keep`'s scale made cheap in round 2; the page's ketamine draft is ketamine-32 (main 2026-12-04) | deliriant lane | |
| done | AU-13: the deliriant's sound follows its blinks (`deliriants-16`, the page's deliriant draft; session branch 2026-12-03) | builder session | |
| done | FX-35: the picture hears the sound (`hears`, main 2026-12-04) | builder | |
| done | WB-32: keep my settings (on main 2026-12-03) | page lane | |
| done | WB-31: compare, keys, memory, full screen (session branch 2026-12-03) | builder (Sonnet) | |
| done | WB-33: the camera as the input; the video bar faded while a video plays, its buttons at least 40 px (main 2026-12-04) | builder | |
| done | FX-36: `geometry`, a page prototype: honeycomb, tunnel, spiral and cobweb lit by the scene's coarse light, at most 1.5 bright passes a second at a point (session branch 2026-12-03) | builder session | |
| done | FX-37: surfaces redrawn into veins and eyes, a page prototype (`transformations`; three rounds, session branch 2026-12-04) | builder | |
| done | DR-05: the DMT profile rebuilt on the arc above: sharpened vivid colour, veins and eyes, a honeycomb from the edges, a white field, a neon tunnel and a golden mandala with a face; `tools/page_clip.mjs` draws a page-only profile into an MP4 (session branch 2026-12-04, `docs/reports/DR-05.md`; kept as `docs/drafts/dmt-24.json`) | builder session | |
| done | DR-06: a sound pass over psilocybin, LSD and ketamine: enhancement, orbit, pulse and drones, and two `hears` links (session branch 2026-12-04, `docs/reports/DR-06.md`) | builder session | |
| done | FX-40: things that come and go, shadow figures, small walkers, pale spiders and darting insects in the dark parts of the frame (`apparitions`, a page prototype, session branch 2026-12-04) | builder session | |
| done | FX-41: projections that stay, pages of wordless writing, diagrams, a line drawing and a row of wire frames on a wall (`projections`, a page prototype; two rounds, session branch 2026-12-04) | builder session | |
| done | DR-07: the deliriant rebuilt on Stas Constantine's rooms: no grain or blinks, smoke in the corners that surges, apparitions and projections after the haze, static in bursts (session branch 2026-12-04, `docs/reports/DR-07.md`) | builder session | |
| done | DR-08: psilocybin's warm colour back, `warmth` on `brightness-alteration` (Python and page), 0.3 at 1 in the psilocybin draft (main 2026-12-04) | main session | |
| done | WB-36: the page redesigned, the picture first, substance buttons and one slider, everything else under "Tune", with FL-07's flash notice (session branch 2026-12-04, `docs/reports/WB-36.md`) | builder session | |
| done | HK-03: the flash tests cut to size (main 2026-12-04) | builder session (Sonnet) | |
| done | FL-07: flashing is warned of, not capped. The command line warns and writes the clip (main 2026-12-04); the page's first-visit notice came with WB-36 (session branch 2026-12-04) | two builder sessions | |
| done | HK-04: two browser tests on a slow runner. The camera test holds "nothing is softened" at 10 frames a second or more, and below it that the picture and the page's words agree; the frame reader tries a third video after a pause (session branch 2026-12-04, `docs/reports/HK-04.md`) | builder session (Sonnet) | |
| done | WB-37: a saved video without flat 8 by 8 patches on dim, smooth surfaces: AV1 at a fixed quantizer with a fixed dither under a level, then VP9, then VP8; 0.025 of a dim wall's blocks flat, against 0.429 with VP8 (session branch 2026-12-04, `docs/reports/WB-37.md`) | builder session | |
| FX-42 | The top of the DMT arc: a wheel of nested pods and a being that never holds still, in place of the golden emblem, built to the owner's second Symmetric Vision reference (`docs/work-orders/FX-42-the-top-of-the-dmt-arc.md`) | builder session, started 2026-12-04 11:38 UTC; reported 12:11, the wheel passes the look, the being sent back for a round at 12:13 (one egg with one fill, large shapes still, one hue, a cartoon read); round 2 (8ff1a99) passes the look check at 12:27. **Done:** merged into the session branch at a45346a on 2026-12-04; `main` with the batch once CI passes. As made the top flashes over the limit (worst window 4.5 a second on the test video; 2.0 with "Reduce flashing") | DR-05 |
| WB-38 | A come-down to match the come-up, and a course (up a third, down a third, over at least 30 seconds of loops) on by default for a video; the number beside Intensity shows where the picture is (`docs/work-orders/WB-38-a-come-down-and-a-default-course.md`) | done: reported 12:20 (`docs/reports/WB-38.md`), merged into the session branch at 19d95e2 | |
| AU-18 | The voices are recorded only: the code that made a voice from numbers and the `recorded` parameter removed from `auditory-hallucination` and `auditory-misinterpretation`, Python and page, at the owner's word of 2026-12-04 (`docs/work-orders/AU-18-the-voices-are-recorded-only.md`) | **Done:** the builder reported on 2026-12-04 (`docs/reports/AU-18.md`); the main session read the diff, found the page's deliriant track the same sample for sample before and after, mended one page test the builder had not run, and merged it into the session branch. On `main` at f54fd3c (CI passed on 0b6ad1a) | |
| AU-19 | The voices keep their level when the room is muffled: `auditory-hallucination` takes its level from the input, before the profile's first sound effect, in the Python and the page, and the page's deliriant draft lists the voices last, louder, nearer and speaking more often. The owner's word of 2026-12-04 that the voices could not be heard (`docs/work-orders/AU-19-the-voices-keep-their-level.md`) | **Done 2026-12-04** by the main session, a change smaller than its order. A 16-second listening file was sent with its counts, and the owner said "The voices are good now". On `main` at 53bf9bf (CI passed on 9e59363). A trial clip with a light room after the voices was sent at the owner's question; the draft waits for the owner's pick | |
| WB-39 | The page opens on the test video on every visit, playing once the flash notice is answered (paused where the device asks for reduced motion), and the come-up and come-down are on by default for everyone once; the tests keep the still picture. The owner's word of 2026-12-04 (`docs/work-orders/WB-39-open-on-the-video-with-the-course-on.md`) | On `main` at a4b4cc6 (2026-12-04, CI green on 70582fe, deploy passed, published page opened) | |
| DR-09 | The psychedelic profiles, agreed with the owner on 2026-12-04: LSD's top end builds (its second half), then a side-by-side clip of psilocybin and LSD at four intensities with sound and a few plain questions for the owner, then DMT's 0.75 reads as geometry growing out of the scene, then the first reference's trails and warps measured | Step 1 done 2026-12-04 (LSD's top half raised in place, `docs/LOG.md` 16:26); step 2, the side-by-side clip, sent to the owner 2026-12-04 (`docs/LOG.md` 16:53), who said both look good; step 3 begun: the fog at 0.75 cleared in the draft (940bafe), the honeycomb's small cells ordered as FX-43 | |
| FX-43 | Geometry that grows out of the scene: a flat honeycomb of small cells (0.03 to 0.05 of the height early, reference 4's level 4) that come one at a time, first over textured surfaces, and a white field that fills cell by cell (`docs/work-orders/FX-43-geometry-that-grows-out-of-the-scene.md`) | builder session, started 2026-12-04 17:12 UTC; round 2 asked for at 17:40. **Done:** on `main` at d9914a0 on 2026-12-04 (CI green on 8af2447, deploy passed, the published page opened; `docs/reports/FX-43.md`). The owner then found a box at about 0.65 to 0.7; round 3 (`fx-43b`) took it away and is merged into the session branch at 8f7c4df | DR-09 |
| TL-05 | A sweep of a draft's whole slider as a finished tool, with marks for a flat stretch, a jump and a step back, and `tools/page_clip.mjs --max-mb` for a clip under a size (`docs/work-orders/TL-05-a-sweep-of-the-slider.md`) | Done 2026-12-04 by a builder session and merged into the session branch at 81b42b2 (`docs/reports/TL-05.md`). Run `node tools/sweep.mjs NAME` after every change to a draft | |
| DR-10 | Room at the top of DMT's arc (the wheel and the being each get a sixth of the slider), the sudden change at 0.30 found, and a ketamine window that arrives gradually (`docs/work-orders/DR-10-room-at-the-top-of-dmt-and-ketamines-window.md`) | the main session, at the owner's word of 2026-12-04. Done (`docs/reports/DR-10.md`), on `main` at dfd44a1 since 2026-12-04, deployed and the published page opened. The owner was sent its clip on 2026-12-04 with its flash count (over the limit) | |
| FX-44 | At the top of DMT the wheel and the being take turns, the wheel first, with a flare of yellow and white as the being arrives: `geometry`'s `visits` and `burst`, page only (`docs/work-orders/FX-44-the-top-takes-turns.md`) | done 2026-12-04, merged into the session branch: `docs/reports/FX-44.md` (the main session read the diff and looked at the three strips) | |
| WB-40 | A come-down of its own: a profile's `comedown` key sends the come-down by way of black and brings the picture back low on the slider, as the second Symmetric Vision reference comes down; the Python and the page (`docs/work-orders/WB-40-a-come-down-of-its-own.md`) | done 2026-12-04, merged into the session branch after two rounds and on `main` since 509cfb5 (round 1): `docs/reports/WB-40.md` (a reviewer broke the code: no wrong pixel; round 2 added three tests) | |
| FX-45 | A thing put on a wall stays on the wall when the camera moves: the page measures how far the picture has moved, and `apparitions` and `projections` move their things with it (`docs/work-orders/FX-45-things-stay-on-the-wall.md`, after `docs/reports/look-room.md`) | done 2026-12-04, merged into the session branch after two rounds: `docs/reports/FX-45.md` (read, looked at and reviewed; at a cut a thing keeps its place on the screen, not ordered) | |
| FX-46 | The window's rim is soft from its first appearance: since DR-10 the ketamine draft's window opens as a thin hard black frame from 0.2 to 0.3, a fault the main session missed in DR-10's look (`docs/work-orders/FX-46-the-windows-rim-is-soft-from-the-first.md`) | done 2026-12-04, merged into the session branch after two rounds: `docs/reports/FX-46.md` (round 2: a corner at least as round as its rim is wide). The ketamine draft's window then opens more gently to 0.5, and the README's grid is drawn again | |
| HK-06 | Two page tests that fail now and then on CI (the guard on a video that flashes by itself, and two saves of one clip that differ by a frame), and whether a save can lose or gain a frame (`docs/work-orders/HK-06-two-page-tests-that-wait-on-the-videos-clock.md`) | done 2026-12-04: the save lost its first frame when the browser told it of that frame late (mended in the page, with a test), and the guard test's clip is now made frame by frame (`docs/reports/HK-06.md`) |
| HK-07 | The first ketamine profile leaves the page's list and the README's grid and stays under `tests/profiles/` for the tests that use it; the page opens on the first listed profile when a remembered one is gone (`docs/work-orders/HK-07-the-first-ketamine-profile-leaves-the-page.md`) | done: merged into the session branch on 2026-12-05 (4d436d1) after two rounds; `docs/reports/HK-07.md` |
| WB-41 | The rating page: a list of sets, a choice for each substance with "Skip: I do not know this one", a sitting that runs the substances not skipped, an optional comment after each, and a saved file of format 2 (`docs/work-orders/WB-41-a-rater-skips-a-substance-they-do-not-know.md`). The owner's asks of 2026-12-05 | done: merged into the session branch on 2026-12-05 (1d13e08); `docs/reports/WB-41.md` |
| WB-43 | A tool that counts the rating files handed in, one vote a comparison a sitting, and prints counts with no label or comment; a test keeps a rating file out of the repository (`docs/work-orders/WB-43-count-the-rating-files-handed-in.md`) | done: merged into the session branch on 2026-12-05; `docs/reports/WB-43.md` |
| WB-42 | Rating sets for ketamine, psilocybin and LSD, which the Python draws whole; each set with its own parity frame; the rating page follows the rule that flashing is warned of and not capped, with the main page's two choices; CI counts each set in its own job (`docs/work-orders/WB-42-rating-sets-for-every-profile.md`). The owner's ask of 2026-12-05 | done 2026-12-05: sets `ketamine-2`, `psilocybin-1` and `lsd-1`, merged at 7bb0656; `docs/reports/WB-42.md` |
| HK-08 | The guard test that still times out on CI now and then ("a video that flashes by itself through the flashing effect"): the reader found its clip's levels stand on the edge of the count's threshold (`docs/work-orders/HK-08-the-guard-test-that-still-times-out.md`) | done 2026-12-05, merged at fd3023b: passes at 7 and 11 draws a second, still fails below about 5; `docs/reports/HK-08.md` |
| HK-09 | A press made while the opening sample picture is fetched was dropped or replaced: the come-up test met it on CI (`docs/work-orders/HK-09-the-come-up-test-whose-test-video-never-showed.md`) | done 2026-12-05 by the main session: `start` in `web/app.js` gives way to a later choice, with a test in `web/tests/opening.test.mjs` |
| HK-10 | One browser shard took 28 minutes 43 of its 35 on CI, because `web/tests/rate-page.test.mjs` alone took most of it: the file is split in four with a module of helpers, changing no test (`docs/work-orders/HK-10-one-browser-shard-takes-most-of-its-time-limit.md`, `docs/reports/HK-10.md`) | done 2026-12-06: the slowest shard took 18 minutes 38 in the builder's last run, over the order's 15, and 15 minutes 51 in the run before it. Left there: the runner's own variation is as large as what a fifth file would win |
| HK-11 | The deliriant profile becomes "Deliriants" and no deliriant substance is named anywhere in the tree, records and file names included: the owner's word of 2026-12-05 (`docs/work-orders/HK-11-the-deliriant-profile-names-no-substance.md`) | done 2026-12-06: parts A and B by two builders, the rule and its test by the main session; on `main` at 4b258a9 and published (the pages were opened and searched) |
| WB-44 | Rating sets for DMT and for deliriants, whose drafts name effects only the page draws: figures on record made by the page, seeds and a parity frame for a side with those effects taken out, and what a sitting does where its count differs from the record | done 2026-12-05: sets `dmt-1` and `deliriants-1`, merged into the session branch; `docs/reports/WB-44.md` |
| WB-45 | "What am I seeing": a fold under the picture that lists the effects in play, each with our own line and a link to its Effect Index entry where it has one (`docs/work-orders/WB-45-what-am-i-seeing.md`) | done 2026-12-06: merged into the session branch at af3e772 |
| WB-46 | A saved video, or picture, with the original beside it (`docs/work-orders/WB-46-a-saved-video-beside-its-original.md`) | done 2026-12-06: merged into the session branch at af3e772 |
| FX-47 | Closed eyes: a profile's `closed` key holds a list of what is drawn behind the eyelids, seen in its own blinks and spells and while a visitor holds a button; page only (`docs/work-orders/FX-47-closed-eyes.md`). The drafts' lists are the main session's, afterwards | done 2026-12-06: merged into the session branch at af3e772; each draft has its list and its spells since the same day (guessed) |
| FX-48 | The DMT passage (the owner's word of 2026-12-06): a new page-only effect `tunnel` bends the scene onto the walls of a round tunnel the view flies down, `geometry` gains an opening (`iris`) so that the top is first a light at the far end and then widens over the viewer, and the DMT draft's way in is retuned to cells, tunnel, light, top, with `recursion` out (`docs/work-orders/FX-48-the-dmt-passage.md`). Guessed: no document cites a source for a tunnel yet, and exchange request 043 asks for sources and clips | built 2026-12-06 (`docs/LOG.md`); on `main` at 5e42d34 since 03:56 UTC, after the whole CI run on bfda58b |
| WB-47 | A profile may slow a stretch of its come-up: a key `comeup` gives a stretch of the slider a share of a course's rise, on the page and in the Python to the last bit, by arithmetic alone (`docs/work-orders/WB-47-a-come-up-that-slows-over-a-stretch.md`). At intensity 1 with a 10-second come-up the slider crosses the DMT passage (0.52 to 0.76) in about 1.7 seconds, and PsychonautWiki gives that stage 10 to 20 seconds (as read by the second model) | built 2026-12-06 (`docs/LOG.md`); on `main` at 5e42d34 since 03:56 UTC, after the whole CI run on bfda58b |
| WB-48 | "Another version" (the owner's word of 2026-12-06, `docs/PROGRESS.json`, `decisions_in_force`, "Versions by seed"): a seed for the visit that a button changes, from which every seeded thing on the page takes its chance (picture, closed eyes, sound), kept in the link and in a saved file's name; the first version is today's page to the last pixel (`docs/work-orders/WB-48-another-version.md`). Step 1 of three: step 2 gives the profiles spreads so that a version's character varies within bounds, with a tool that draws a sheet of many seeds (not built yet); step 3 is the owner's decision on whether a visit starts on a fresh version | built (the builder's head 5e4f617, its whole CI run passed) and merged into the session branch on 2026-12-06 with a mend of the row under the picture by the main session; `main` after CI. Steps 2 and 3 are not started On `main` since 2026-12-06 (2f2bd69, with the row's mend; the published page opened, the button works). |
| HK-12 | A saved video can come out one frame short on a loaded machine: CI run 47600601059 caught the smaller save of `save-panel.test.mjs` with 27 frames of the clip's 28, a second cause after HK-06's. Find which frame and where, mend it in the page with a test that fails without the mend, or, with no cause found, make the test name the missing frames' times (`docs/work-orders/HK-12-a-save-that-lost-a-frame.md`) | one cause mended and merged into the session branch on 2026-12-06 (a last frame that arrives late is tried again); the cause of the CI failure itself was not found, and the two counts now name the missing frames by time. Open: a frame the browser skips with no count is still lost silently (`docs/LOG.md`, 04:16) On `main` since 2026-12-06 (2f2bd69). |
| FX-49 | More places at the top of the DMT draft, picked by the seed (the owner's word of 2026-12-06: "should we have more variation with the DMT breakthrough-dose visuals?"), and sound tied to the passage and to each visit. Reply 042 gives the references' figures: saturation follows the low band, the palette snaps on sudden starts between 0.6 and 1.5 kHz, white-outs follow full chords by about a third of a second Reply 043's part A says the ways in vary too (a tunnel in about a tenth of written reports), so the way in is picked by the seed as well. The second model is asked to design the places and the ways in (request 044, part D) The page gains a way to choose the seed (told to the owner 2026-12-06: a button "Another version" that picks a new seed, kept in the link; the first visit stays the same for everyone), since today the page always draws with its built-in seeds and only the command line has `--seed` | first part ordered 2026-12-06 and read by a reader (`docs/work-orders/FX-49-places-at-the-top.md`): the seed chooses each stay's place from what `geometry` can draw (the wheel, the being, the hall alone, the being over the hall), with every change under a flare or a fall to black; a builder next. New scenes, ways in other than the tunnel (they need a profile to offer alternatives that the version picks, step 2 of versions) and the sound of each place are later parts First part built and merged into the session branch on 2026-12-06 (`docs/work-orders/FX-49-places-at-the-top.md`, the builder's head 96ef476, its whole CI passed): `geometry`'s `places`, by which the seed chooses each stay's place at the top, each change under a flare or a fall to black; the main session's mend lets no being follow a being. On `main` since 2026-12-06 (d6c1984), and the owner was sent two clips (`docs/drafts/dmt-31.json`). Open: a hall stay is a soft web of lines, plainly simpler than the wheel and the being; the closed-eyes list has no `places`, so the old turns hold behind the eyelids. Both are first in the next part. Later parts: new scenes, ways in other than the tunnel, the sound of each place. |
| DR-11 | The deliriant draft: more to see and hear (the owner's word of 2026-12-06: "more depth in general"). Aimed at named gaps: misreadings at the edge of sight, objects that change or move, after-images, light that hurts the eyes, and the clip's own sound heard as speech (`auditory-misinterpretation`, built and not used by the draft) | first part ordered 2026-12-06 and read by a reader (`docs/work-orders/DR-11-seen-over-a-busy-or-dark-scene.md`): a page with no wall, writing on busy ground, a page on dark ground, a rim round a dark thing; built but for the check of writing on busy ground, which is not met, and merged into the session branch on 2026-12-06 (the builder's head 4589f1e, its whole CI run passed); `main` after CI. Open for the owner's eye: the rim reads as a glowing outline over a dark scene. New things to see and the sound are later parts, after request 044 The first part is on `main` since 2026-12-06 (96e958a). |
| FX-50 | A hall stay at the top of DMT gets a look of its own (black ground, crisp lines, something inside the cells, depth), and closed eyes see the open view's place and arrive sooner (`docs/work-orders/FX-50-a-hall-worth-staying-in.md`). The second part of FX-49 | on `main` since 2026-12-06 (085f1e5; deploy passed, published page opened) |
| WB-49 | Five small faults a first-time visitor meets, from a second model's look at the published page (reply 037, part 6): two Tune rows with one name, no line on what the page is, a credit's address broken mid-word, no way back from the rating page, a Save line about a size not offered (`docs/work-orders/WB-49-first-visit-faults.md`) | on `main` since 2026-12-06 (085f1e5; deploy passed, published page opened) |
| FX-51 | A view that builds at rest and falls back at a blink or a move, and one swell for picture and sound (`docs/work-orders/FX-51-a-view-that-builds-at-rest.md`, from three outside searches and reply 048) | merged into the session branch 2026-12-07 (abe605c) after round 2 (CI passed on c73c3ca), an independent review, round 3's tests and a look; `main` after the whole suite passes | |
| FX-55 | Surface effects stick to the scene while the camera moves, dim on a fast move and come back at rest; FX-51's measure of a move becomes the camera's own shift (`docs/work-orders/FX-55-surface-effects-that-stick-to-the-scene.md`, from reply 051). The owner's first pick, motion half | built on `fx-55` (round 1 at 4222974); its CI failed on the rating sets, which hold the page to the Python where the page now sticks and dims. Round 2 (the main session's decision): the sides that name an effect with `follows` or `dims` are held to page figures, as WB-44's are. The main session's look at the psilocybin draft on the drone clip at 0.7: trunks snake less while the view moves, nothing broken, flash 0.5 before and after | |
| FX-56 | How a value follows the sound: a lag, a slow fall, a floor, a middle band and a slow level (`docs/work-orders/FX-56-how-a-value-follows-the-sound.md`, from reply 042). The drafts' `hears` are set after it | merged into the session branch 2026-12-07 (41c9c75; the builder's head 1eb3769, its whole CI run passed). Check 1 asks of `middle` alone: with the two-pole filters the order keeps, `low` and `high` are 0.6 and 0.7 over a 1 kHz tone. `main` after the whole suite passes | |
| FX-57 | Each version of the DMT top a world of its own: colours, pace and changes by version, the first stay drawn too, no hall under 12 folds, a dissolve between places, the being over a hall showing the hall (`docs/work-orders/FX-57-each-version-a-world-of-its-own.md`, from replies 045 part C and 047 part E) | live on `main` at 0576fca 2026-12-07 (deploy passed, published page opened); two rounds, round 2 (2453b84) closed five test gaps and blends the world's looks in by `places`, so a change of count from 0.80 to 0.84 is a cut between two blended looks (accepted) | |
| HK-13 | A saved video keeps a frame the browser skipped with no count: the save goes back where a gap between two frames is more than 1.5 times the smallest step seen (guessed). The session branch's CI run 47835748388 saved 12 of 13 frames so (`docs/work-orders/HK-13-a-frame-skipped-with-no-count.md`) | ordered 2026-12-07; round 1 stopped: on a clip with uneven frame times the move back for the frame on show landed on the next frame. The builder's trace showed every false alarm gets back to its own frame; what fails is a move that shows the frame before, since Chrome takes a frame's length as the average step. Round 2 (revised): a move that shows an earlier frame is made again, later; its CI failed when a move showed the frame after (0.697 for 0.681). Round 3: the frame is searched for from both sides. Merged into the session branch at 712b47e (its CI passed on 31a4a0c); `main` after the whole suite passes there. Left open: a 19 ms frame given while playing can be saved with the next frame's picture | |
| HK-14 | A short frame is saved with its own picture, not the next one's: the save learns which frame it read (`new VideoFrame(video).timestamp`) and goes back for a frame read late (`docs/work-orders/HK-14-a-short-frame-read-late.md`, from HK-13's "Left open") | ordered 2026-12-07 | |
| AU-20 | The picture hears the room: in camera mode a tick box lets the microphone move the picture by the same features as a clip's sound, worked out live and from the past only; the sound is never played, kept or sent (`docs/work-orders/AU-20-the-picture-hears-the-room.md`). The owner's pick "the microphone with the camera", first half; sound out for headphones is AU-21, not written yet | live on `main` at e53b27b 2026-12-07 (deploy passed, published page opened); merged into the session branch at e0bdccc from the builder's head 30a2d4d. One departure: the filter step is its own in `live.js`, since FX-56's `chainEnergies` starts each call from silence; the test holds it to both | |
| FX-58 | Patterns lie on the ground: below a horizon guessed from the profile, symmetry and drifting are drawn smaller and flatter the further off, with no depth model (`docs/work-orders/FX-58-patterns-lie-on-the-ground.md`, from reply 051 part B). The owner's first pick, depth half; a model made by others waits on the owner | ordered and read 2026-12-07 (twelve findings written in); a builder once FX-55 is merged | |
| 044 | Exchange request 044 (the owner's word of 2026-12-06: "should we let gemini do some research, decision-making and designing?", and "how about for the other profiles?"): the second model tunes each of the five drafts' sound by ear and how its picture follows the sound, mends what figures can mend, tunes what is behind closed eyes, and designs what cannot be tuned. It changes copies of profiles only, on the branch `gm-044`; psilocybin's and LSD's pictures, which the owner has approved, change only as a side-by-side for the owner to choose from. Its judgment makes proposals and is not evidence | asked 2026-12-06; after request 043 |
| dropped | FL-06: the flash count that sees patterns smaller than a block. Built on the branch `fl-06`, not merged: the owner's word of 2026-12-04 | | |
| done | FX-38: the oldest faults in the picture. `fx-38a`: a read beyond the frame drops out, grain keeps the mean light, no jolt found at the end of a rise. `fx-38b`: haze and blur in even steps, highlights that roll off, colour within its room; the vivid drafts' vividness doubled after it (session branch 2026-12-03). Carrying a pattern with the picture's movement (faults 1 and 3) is a proposal in `docs/reports/FX-38a.md`, not built yet | two builder sessions | |
| done | FX-39: tracers with a soft threshold (`soft` 0.5), and fault 9 (session branch 2026-12-03) | builder session | |
| done | WB-34: 32-bit textures between effects, and a saved video one frame short (session branch 2026-12-03) | builder session | |
| done | WB-35: a rating set keeps its own copies of the profiles it was made from (session branch 2026-12-03) | builder session (Sonnet) | |

## How the orchestrator works from here

- **Start each session with the bar, not the log.** Read this file, then `docs/PROGRESS.json`. Ask of each
  profile: which item of its signature is missing? That is the next work.
- **Answer the cause, not the ask.** When the owner reports a fault in one profile, measure it in all five
  before proposing anything, and look for the cause they share.
- **Measure what ships.** Before a profile goes to the page, run `scratchpad`'s level measure or TL-04's sheet
  on two clips with sound, at 0.25, 0.5 and 1. Look at the sheet. A profile that is 10 dB quieter than its
  reference, or unchanged at 0.5, does not ship.
- **Take big steps.** Propose the full fix with its trade-offs, not the smallest safe step. The owner asked for
  bold, and has said so twice.
- **Pace the builders against the meter.** Read it before starting each builder. Since the owner renewed the week's
  usage on 2026-12-03, as many at a time as have work ready, each in its own cloud session; hold the rest when the
  week's usage passes 95 percent, so that what is built can still be read and merged.
- **Merge to `main` at most twice a day,** batching what is green, unless the owner is waiting on one change.
  Each deploy costs about 25 minutes of CI.
- **Write less.** A PROGRESS entry is two sentences: what landed and where its report is. Prune `next` to what
  is next. A profile's `source` is two sentences.
- **Use the owner's ears and eyes well.** Send a clip when a profile changes what a person would notice, with
  one line on what to listen and look for, and ask them to tune it in the page and paste the settings back
  (WB-32). Their pasted settings become the profile, marked "matched".
- **Ask the adviser only for designs** (a new family of effects, a change to how renders are computed), one
  question at a time. FX-35 and FX-36 qualify if the lane's design differs from the order.

## The owner's picks of 2026-12-06

The owner chose what is built next from two lists the main session offered (`docs/PROGRESS.json`,
`decisions_in_force`). Each lands in the page only, as a prototype with page tests. The orders of step 1 were written on
2026-12-06: WB-45, WB-46 and FX-47 (`docs/work-orders/`).

| Step | What | Standing |
|---|---|---|
| 1 | **"What am I seeing":** a list beside the picture of the effects in play at the current intensity, each with a plain line and a link to its Effect Index entry | built 2026-12-06 (WB-45) |
| 1 | **A saved video with the original beside it** (the main session's call) | built 2026-12-06 (WB-46): a tick box in the Save panel, for a picture too |
| 1 | **Closed eyes** (FX-47): a profile may hold a list of what is drawn behind closed eyelids. It is seen in the profile's own blinks and longer spells (the owner's word of 2026-12-06: "maybe include intermittent blinking/closed eyes in the profiles") and while a visitor holds a button. The builder builds the machinery; the main session then writes each draft's list from the Effect Index, the kept references and exchange reply 041, looking at frames | built 2026-12-06 (FX-47); each draft has its list and closes its eyes for a few seconds now and then from part-way up its slider, every figure guessed from the second model's reply 041. Owed: the owner's look |
| 2 | **Effects that follow the sound.** The means is built (FX-35: a parameter may hear the sound's level, its sudden starts, its low part or its high part, `docs/PROFILES.md`, "Hearing the sound") and three drafts use it, with depths guessed without ears. What is left is tuning: exchange request 042 asks the second model how the references' pictures follow their sound, then each draft's depths are set and the owner looks at a clip with music. What a draft hears goes through the flash count and the "reduce flashing" choice | the means built; the tuning not done. Reply 042 is whole (2026-12-06, `docs/REFERENCES.md`, "How the references' pictures follow their sound"): three clips follow their sound and four do not, and a profile cannot yet say a fall slower than the rise, an answer that waits, a middle band, or a slow level |
| 3 | **Effects that stay on the scene.** First every surface effect follows the camera's shift, turn and zoom (today `web/lib/follow.js` gives one shift of the whole picture, and two effects use it). Then a trial of depth from one picture, shown to the owner before anything is kept: it needs a model of tens of megabytes kept in the repository, and it may not run on a phone | not built yet |
| 4 | **The microphone with the camera,** for headphones. The page makes changed sound ahead of time for a whole clip, so this needs the sound effects on a stream, a loudness guard that does not know the loudest moment ahead, and a stop for howl through speakers. It starts with the added sounds and the muffling | not built yet |
| later | **An offline page,** after depth: a kept page must not serve an old version after a fix | not built yet |
| no | **A headset view:** a warping world that moves with the head invites sickness, flashing is closer to the eye, and nothing here can test it. Looked at again once effects stay on the scene | not built |

Not chosen: tuning by people, dropping the Python renderer for pictures, a way for ratings to reach the owner without
email, and a check of the flash count against an established tester. The main session asked the owner for a look at
each new mode when it is ready, and for the flash check before effects that follow the sound are on by default.

## Waiting on the owner

- Nothing new. The owner allowed drawn eyes on 2026-12-03 (FX-37).
- The earlier questions in `docs/PROGRESS.json`, `open_questions`, still stand.
