# Reference replications

Other people's replication videos that the owner supplied as references, and what a description of each says
is on screen. The videos themselves are linked and never committed (`CLAUDE.md`).

## How far to trust this

- The owner gave four videos to a video-reading model with a brief written by the orchestrator, and attached
  its report on 2026-12-01. The full report is `docs/references/video-descriptions-2026-12-01.txt`.
- No session of this project has seen the videos. Nothing here was checked against them.
- The model looked at one to two frames a second, and four in one short stretch. Anything faster than that it
  could not see, and it says so. Its figures for trails, flicker and anything that pulses are the weakest.
- Every figure is the model's estimate by eye. A figure taken from here into a profile is "guessed", with
  this file as its source, until someone measures the frames or the owner tunes it.
- The owner called the first video good. What the owner thinks of the other three, and what each gets right,
  has not been said.
- A description says what an artist put on screen. It does not say the artist was right.

## The four videos

| | Link | Credit, as the report gives it | Length | What it is |
|---|---|---|---|---|
| 1 | <https://youtu.be/vHluVgSyNK8> | Symmetric Vision | 05:05 | One locked-off shot of a woodland path, shown unaltered and then as seven labelled states in turn: lysergamides, psilocybin, mescaline, ketamine, "deliriants, sleep deprivation, stimulant abuse", DMT and alcohol. |
| 2 | <https://www.youtube.com/watch?v=vZ3MS5itfmE> | Stas Constantine | 01:00 | A dim room with things added to it: pages scrolling on a wall, a drawn face, shadow figures, tiny walking figures. Titled as deliriant open-eye visuals. |
| 3 | <https://www.youtube.com/watch?v=qQ3xIf5BGAA> | not given | 00:50 | A flight down a grey tunnel, made wholly by computer with no footage under it. Titled as a dissociative "hole". |
| 4 | <https://www.youtube.com/watch?v=apeH0Cw2H-4> | not given | 01:30 | A dim empty room with scrolling pages on the back wall, pale spiders, shadow figures and smoke at the borders. Titled as a deliriant replication. |

## Video 1, state by state

Each state starts from the unaltered shot and builds for 30 to 40 seconds. Sizes are fractions of the frame's
height. All figures are the report's estimates.

| State | Effects on the footage, in the order they build | How it ends |
|---|---|---|
| Lysergamides | Drifting from the first seconds (points move 0.01 to 0.06, in patches 0.10 to 0.30 across, swelling about every 2 seconds). Colour enhancement (20 to 45 percent more vivid). Mild sharpening. Then texture liquidation, colour fringes at edges (0.01 to 0.02), leaf texture repeating in tiles (0.06 to 0.12) and patterns woven into the foliage. | The footage gives way to dim swirling coloured lines around a black centre. |
| Psilocybin | Mild drifting (0.01 to 0.03). Then the outer part of the frame stretches away from the centre (up to 0.08 to 0.15 at the corners, the middle third untouched), with doubled copies and trails out there (offset 0.02 to 0.05, 30 to 50 percent solid) and colour fringes. A maze of fine lines creeps in from the borders. | A rainbow maze, then a symmetric mandala on black. |
| Mescaline | Drifting and colour enhancement. Then the picture curls into packed spirals 0.12 to 0.22 across, turning up to a turn and a half, with colour cycling along their ridges. | Thick neon spirals fill the frame. |
| Ketamine | Doubled copies of the whole frame (offset 0.03 to 0.08, 30 to 50 percent solid) with 2 to 4 trailing copies that fade in half a second to a second. Contrast surges. The path seems to stretch away or flatten. Then colour drains by 20 to 40 percent under a milky haze and a mild blur. | A dark, colourless tunnel of rings nested toward the centre. |
| Deliriants and the like | Slight loss of colour and sharpness. Bursts of smeared blur, doubling and overexposure. Then haze, a dark edge all round, and one added thing: a dark bush on the path that is not in the shot, about 0.30 tall, for some 44 seconds. | A one-second snap to harsh sharpness. |
| DMT | Every leaf and branch redrawn into eyes and veins in replaced, cycling colours, with harsh sharpening. The forest's outline stays readable. | A black ground with ribbed arches and rows of glowing dots that flash, then mirror left to right. |
| Alcohol | Blur (up to 0.02 to 0.06), doubling (0.04 to 0.10), haze, the whole view rolling and swaying by 10 to 25 degrees, and slow blinks that close to black for 1 to 4 seconds. | Black. |

The report's reading of how the layers stack, which is a guess: warps first, then colour fringes, then colour
and haze, then vignettes and blinks on top.

## What the other three show

- **Videos 2 and 4** are built almost wholly from things added to the room: pages and drawings on the walls at
  15 to 70 percent solidity, shadow figures 0.25 to 0.60 tall that last 1 to 4 seconds, small walking figures,
  pale spiders that stay 6 to 13 seconds, and dark smoke rolling in from the borders (in video 4 on a loop of
  10 seconds). Under them the room is drained of colour by half or more and kept dark. Both add mild drifting,
  and video 2 adds sudden violent warps lasting under half a second.
- **Video 3** has no footage under it. It is a grey, blurred tunnel with fog, one passing triangular frame, a
  quarter turn, and a corridor split down the middle and mirrored.

## What this changes for sensorium

- **Most of what video 1 does to footage is plain image work.** Warps, doubled copies, colour fringes, loss of
  colour, haze, vignettes and blur need no trained model. The exception is the DMT state's redrawing of every
  leaf into eyes.
- **The peaks leave the footage behind.** In five of the seven states the last seconds are a full-frame
  pattern on black with nothing of the shot in it. Geometry at its upper levels can therefore be drawn by a
  procedure and faded over the footage. That also needs no trained model.
- **Seven effects in the reference are not built and suit builders:** `double-vision`, `chromatic-aberration`,
  `colour-suppression`, `visual-haze`, `colour-shifting`, `brightness-alteration` and the stretch away from
  the centre (`visual-stretching`, with `field-of-view-alteration` and `perspective-distortion`).
- **Five more share one missing part.** `drifting`, `visual-twisting`, `texture-liquidation`,
  `symmetrical-texture-repetition` and the stretch all move pixels to new places. They need one shared routine
  for sampling a picture at shifted points. It belongs to the renderer's core, so the orchestrator builds it.
- **A state builds over time.** Each state ramps from nothing to its peak. A profile holds one intensity for a
  whole clip today (`docs/PROFILES.md`, "What the format does not do yet"). Showing a build needs intensity
  that changes over a clip.
- **Ranges already built cover the reference's figures.** Blur goes to 0.05 of the height, the reference to
  about 0.06. Trails that fade in half a second to a second sit inside the 0.05 to 5 seconds of `tracers`.
  Colour enhancement of 20 to 45 percent sits inside a vividness of 0 to 2.
- **The reference flashes.** The report lists flashing dots in the DMT state, overexposure bursts in the
  deliriant state and contrast surges in the ketamine state. Any effect built to match them sets `flicker`,
  and the measurement of flashing in a finished render moves up the list.
- **The deliriant videos are compositing more than filtering.** Nearly everything in them is an added thing.
  That agrees with `BRIEF.md`, section 3: deliriants need things put into the scene.

## Where the reference and the written sources differ

| Substance | The video shows, and PsychonautWiki's page does not list (examples) | The page lists, and the video does not show (examples) |
|---|---|---|
| Psilocybin mushrooms | the stretch away from the centre, doubled copies, colour fringes | diffraction, visual haze, recursion |
| Ketamine | trails, loss of colour, haze | frame rate suppression, environmental cubism, scenery slicing |
| LSD | colour fringes, texture liquidation | tracers, after images, recursion, scenery slicing |

The report could not tell whether the ketamine state holds frames, so frame rate suppression may be there
unseen. Neither source outranks the other. A profile says which one each of its effects comes from.
