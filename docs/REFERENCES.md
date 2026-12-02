# Reference replications

Other people's replication videos that the owner supplied as references, and what a description of each says
is on screen. The videos themselves are linked and never committed (`CLAUDE.md`).

## How far to trust this

- The owner gave four videos to a video-reading model with a brief written by the orchestrator, and attached
  its report on 2026-12-01. The full report is `docs/references/video-descriptions-2026-12-01.txt`.
- The owner then shared the four video files. On 2026-12-01 the orchestrator measured every frame of each and
  looked at twelve frames of the first. "What was measured from the files" below holds that. Where a measured
  figure and the description differ, the measured one stands.
- The description's model looked at one to two frames a second, and four in one short stretch. Anything faster
  than that it could not see, and it says so.
- Every figure in the description is the model's estimate by eye. A figure taken from it into a profile is
  "guessed", with this file as its source, until it is measured or the owner tunes it.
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

The description's rows for the deliriant and DMT states rest on a damaged copy of the file. "What was measured
from the files" below corrects them.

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

## What was measured from the files

The files are the owner's copies. They are kept outside the repository and their links are not recorded here.
All four are 1920 by 1080 at about 30 frames a second. The scripts are in `tools/`.

**The first copy of the first video was damaged from 03:13 to 03:56,** and so was the copy its description
was made from: for those 43 seconds every frame decoded as one picture. The owner supplied an intact copy on
2026-12-01 and everything below is measured from that one. It changes the timeline of that stretch:

- The deliriant state ends at 03:35, not 03:56. After its bursts of blur and overexposure it sinks, from 03:13,
  into a heavy smeared blur that darkens and loses its colour. A dark red-brown edge closes in from top and
  bottom at 03:26. By 03:28 the frame is black. Around 03:32 it is a field of grey, cloudy grain with nothing
  of the shot in it. By 03:34 the unaltered shot is back.
- The DMT state begins at 03:36 from the unaltered shot, as every other state does, and builds for some twenty
  seconds. The redrawing of leaves into eyes and veins grows gradually and is complete by about 03:54. The
  description had it arrive all at once at 03:57.
- The dark bush that the description says was added to the path was not found. At 03:14 the path, at full
  size, shows what the unaltered shot shows. The description saw only the one frozen picture there.

**Each state against the video's own unaltered opening (00:16 to 00:30).** The first figure is the mean over
the stretch. The range is its weakest and strongest single second. Colourfulness is the mean gap between a
pixel's largest and smallest channel. Sharpness is the mean difference between a pixel and its neighbours, on
frames reduced to 320 by 180.

| State, on the footage | Colourfulness | Sharpness | Luminance |
|---|---|---|---|
| Lysergamides, 00:32 to 01:01 | 1.03 (0.89 to 1.13) | 0.69 (0.54 to 0.90) | 0.89 (0.74 to 1.01) |
| Psilocybin, 01:08 to 01:37 | 0.93 (0.47 to 1.01) | 0.69 (0.51 to 0.98) | 0.88 (0.38 to 0.98) |
| Mescaline, 01:44 to 02:13 | 1.05 (0.86 to 1.16) | 0.75 (0.66 to 0.97) | 0.86 (0.65 to 1.01) |
| Ketamine, 02:20 to 02:49 | 0.87 (0.56 to 1.30) | 0.90 (0.66 to 1.25) | 0.89 (0.65 to 1.12) |
| Deliriants, 02:56 to 03:35 | 0.69 (0.00 to 1.31) | 0.50 (0.03 to 1.02) | 0.87 (0.02 to 2.37) |
| DMT, the forest being redrawn, 03:36 to 04:01 | 0.86 (0.80 to 0.98) | 0.91 (0.81 to 0.99) | 0.88 (0.75 to 1.02) |
| Alcohol, 04:10 to 04:37 | 0.77 (0.02 to 1.18) | 0.26 (0.01 to 1.22) | 1.17 (0.00 to 2.20) |

What the figures say:

- **Colour enhancement in the reference is small.** The lysergamide and mescaline states are at most 13 and 16
  percent more colourful than the unaltered shot in their strongest second. The description's estimate was 20
  to 45 percent. Much of the vivid look comes from the warps and the colour fringes, not from stronger colour.
- **Every warping state is softer than the shot,** by about a quarter to a third on average. Bending a picture
  blurs it. An effect that warps may need to give some sharpness back, or the profile will read as blurred.
- **Ketamine loses colour by 13 percent on average** and by up to 44 percent in its greyest second.
- **No state holds frames.** In the ketamine state no frame repeats the one before. Frame rate suppression is
  on PsychonautWiki's list for ketamine and is not in this video.
- **Brightness moves slowly.** In every state the luminance rises and falls about once every two to five
  seconds (0.2 to 0.6 times a second).

**Flashing.** A swing is a rise or fall of at least 0.1 in relative luminance. Two opposite swings make one
flash. The common limit is three flashes in any one second (WCAG 2.x, 2.3.1).

| Video | Whole-frame flashes in the worst second | Largest share of blocks with more than three flashes in a second |
|---|---|---|
| 1 | 1.5 | 2 percent |
| 2 | 0 | 1 percent |
| 3 | 0 | 0 |
| 4 | 0 | 0 |

None of the four comes near the limit. The first video has 36 whole-frame swings in five minutes, at its cuts,
its blinks to black and its overexposed bursts, and never more than three in a second. The flashing dots at
the end of its DMT state are smaller than a block of this grid, so this count does not see them. Standing of
the method: a first try, on a grid of 32 by 18 blocks standing in for the rule's area test.

**Doubled copies.** The offset of a doubled copy shows up clearly in two places: 0.013 of the height, straight
down, in the deliriant state's bursts (03:03 to 03:04), and 0.015 to 0.044 sideways in the alcohol state. In
the ketamine state the same method found no steady offset. The description's 0.03 to 0.08 for ketamine is not
confirmed and not refuted.

**What the twelve frames show,** next to the description: they agree with it. The lysergamide state is the shot
bent into flowing folds with colour fringes. The psilocybin state is a fine rippled pattern that radiates from
the centre and covers the outer frame. The mescaline state is the foliage curled into packed spirals. The
ketamine state at 02:30 is close to the unaltered shot, and at 02:45 it is flat and greyed. The DMT state is
the forest redrawn as eyes and veins, and it ends in rows of glowing beads on black, mirrored left to right.
The alcohol state is a heavy blur, zoomed and tilted.

**How the footage is moved.** Measured on 2026-12-01. The shot is hand-held: in the unaltered opening the whole
picture shakes by up to 0.03 of the height, so an altered frame cannot be compared with one still picture of
the scene. But every state replays the same footage from its start. An altered frame and the unaltered frame
of the same moment differ only by what the state did to it, and before a state begins the two match to 0.0001
of the height. The unaltered opening is 15.4 seconds long, so this reaches the first 15.4 seconds of each
state and no further. The states' strongest stretches come later and are not measured. Sizes are fractions of
the frame's height. The method is `tools/warp_pair.py`: patches of 0.09, every 0.04, each looked for within
0.09 of where it was.

| State | When movement starts | What moves, in the first 15 seconds |
|---|---|---|
| Lysergamides | 9 seconds in | Small eddies that come in from the frame's edges. At 15 seconds a third of the frame has moved, by 0.008 at the middle of the range and 0.02 to 0.025 at most. Nothing has moved more than 0.3 in from an edge. Within 0.1 of an edge two thirds has. Neighbouring patches move alike up to about 0.05 apart and not at all alike 0.09 apart. A patch keeps its direction for seconds: after 1 second it is 0.84 alike, after 3 seconds 0.65. The picture is also smeared into short strokes along the eddies, and those strokes are not measured. |
| Psilocybin | 6 seconds in | Only a band along the edges, about 0.15 deep. The middle does not move. The band moves mostly outward, away from the centre, by 0.011 at the middle of the range. It swells and relaxes: a moved patch is most like itself again 4.3 seconds later (0.94 alike). |
| Mescaline | at once | The whole picture is enlarged about its centre, steadily, by 0.66 percent a second: 0.8 percent after 1 second and 9.2 percent after 14. An even enlargement explains all but 0.0003 of the movement up to 4 seconds and all but 0.003 at 14. |
| Ketamine | 1.5 seconds in | The whole picture is enlarged about its centre and let go again, slowly, and more sideways than up and down: 3.5 percent sideways and 2.6 percent up and down at 8 seconds, back to 0.9 and 0.7 percent at 12.5 seconds, and growing again after. Up to 0.008 of the movement is not an even enlargement. |
| Deliriants | 6 seconds in | The whole picture is enlarged about its centre, growing all the while and more sideways than up and down: 5.6 percent sideways and 3.7 percent up and down at 14 seconds. Up to 0.012 of the movement is not an even enlargement. |
| DMT | not in the first 15 seconds | Nothing moves. Every patch stays where it was to 0.0001. The redrawing of the forest comes later. |

What this says:

- **Three of the six states enlarge the picture,** and two of those stretch it more sideways than up and
  down. That may be `visual-stretching` or `perspective-distortion` by the Effect Index's names as much as
  `magnification`.
- **Each state moves the picture in its own way.** The description called all of it drifting. By the Effect
  Index's names the lysergamide state shows `drifting` of the flowing kind with `texture-liquidation`, the
  psilocybin state `drifting` of the breathing kind at the edges, and the mescaline, ketamine and deliriant
  states `magnification`. Standing of that naming: guessed, by the orchestrator.
- **The early movement is small.** The description gave 0.01 to 0.06 for drifting in patches of 0.10 to 0.30.
  In the first 15 seconds the measured figures are 0.008 to 0.025, in patches of about 0.05 to 0.1. The later,
  stronger stretches may reach the description's figures.
- **It starts at the edges.** In the lysergamide and psilocybin states the middle of the frame is untouched
  for the first 15 seconds.
- **The ketamine state's slow enlargement** fits the description's "the path seems to stretch away or flatten".
  It is one more slow swell of the kind a profile cannot make yet (`docs/work-orders/PF-01-values-over-time.md`).

Not measured yet: the alcohol state by this method (its footage could not be lined up with the opening), the
doubled copies of the ketamine state by this method, how long a trail lasts and how many copies it has, the warps after the first 15 seconds of a
state, and anything in videos 2 to 4 beyond flashing.

## What a second model saw and heard in video 1

On 2026-12-02 Gemini 4 Neon, at High thinking, watched the first video and listened to it, through the
exchange of `docs/EXCHANGE.md`. Its full reply is `docs/exchange/001-first-video-late-movement-and-sound.reply.md`.
Everything in this section is "described by a second model". It watched in clips at one to six frames a second,
not at the file's thirty, and it marks each figure as counted, estimated by eye or by ear, or measured from the
file. It passed the check that it could see the picture move and hear the sound. Sizes are parts of the
frame's height.

**How far its figures hold.** The orchestrator checked what it could against the same file on 2026-12-02. The
loudest and mean levels of the opening and of five states came out the same to the tenth of a decibel
(`ffmpeg`'s `volumedetect`, the tool the second model said it used). The lysergamide state's swell, which it
counted at 2.0 to 2.1 seconds, came out at 2.13 seconds from the sharpness of each frame at 15 frames a
second. So its measured and counted figures agree with an independent measurement where one was made. Its
sizes "by eye" have no such check, and neither has anything faster than it could watch.

**After the first 15 seconds of each state,** which the orchestrator's own method cannot reach:

| State | What moves late in the state | How far, at most | Rhythm |
|---|---|---|---|
| Lysergamides | Flowing waves, eddies and painted strokes, strongest in the outer 0.35 and reaching nearly the whole frame by 00:56 | 0.06 to 0.10 at the peaks (by eye) | Swells and relaxes every 2.0 to 2.1 seconds (counted over 7 swells) |
| Psilocybin | The outer 0.35 to 0.40 stretches away from the centre and fans into rays with colour fringes. The middle third holds still. | 0.10 to 0.15 at the corners (by eye) | One swell, then one long build from 01:26 with no repeat |
| Mescaline | The foliage curls into packed spirals 0.12 to 0.22 across, from 02:02, over the steady enlargement | 0.08 to 0.14 along a spiral's arm (by eye) | Steady, no repeat |
| Ketamine | One see-through echo across the centre, then only the slow enlargement under haze and loss of colour | 0.04 to 0.08 for the echo (by eye) | No repeat |
| Deliriants | Bursts of smear and glare, then a heavy smear straight up and down that spreads in from every edge while the view darkens | 0.10 to 0.18 (by eye) | Two bursts 7 seconds apart, then one long sink |
| DMT | Nothing slides. Leaves, bark and sky edges are redrawn as eyes 0.04 to 0.12 across and as coloured veins that crawl. | 0.01 to 0.04 of crawling (by eye) | A shimmer every 0.5 to 1 second, no slow swell |
| Alcohol | The whole frame blurs, doubles, enlarges and rolls by 10 to 25 degrees, with slow blinks to black | 0.15 to 0.25 at the edges from the roll (by eye) | Uneven lurches. Blinks 2 to 5.5 seconds apart, each 0.5 to 3 seconds |

**The ketamine state, 02:20 to 02:49.** The first description on record gave doubled copies of the whole frame
with trailing copies. The orchestrator found no steady offset. The second model's account settles why:

- There is no doubled picture that holds. There are four short bursts of stepped, see-through copies, three
  to five of them one behind another and 30 to 50 percent solid (by eye). Each burst swells out and clears
  back to one sharp picture in 1 to 3.5 seconds (counted). They come at 02:23, 02:27, 02:30 to 02:35 (two
  waves) and 02:36.5. Their reach is 0.04 to 0.16. One runs up and down in the middle of the frame, two run
  slantwise over the outer foliage, and the last crosses the centre.
- The copies are not trails. They do not follow the camera's shake or anything that moves.
- No slide and snap of the whole picture was seen beyond the hand-held sway. A tremble faster than three
  times a second could not be ruled out at the speed it watched.
- Brightness, contrast and colour surge three times, at about 02:29, 02:31.5 and 02:37, which is 2.5 to 5.5
  seconds apart and not a fixed beat. From 02:40 the colour drains steadily under a milky haze.

**The sound,** beside the unaltered opening, whose loudest moment is -23.3 dB and whose mean is -43.7 dB
(measured from the file by the second model):

| State | What is done to the birdsong | What is added | Loudest moment beside the opening's |
|---|---|---|---|
| Lysergamides | Slightly quieter and duller from 00:47, with short ringing tails and a hollow sweep | A soft breathy swell about every 2 seconds, in step with the picture | 4 dB quieter |
| Psilocybin | Quieter and warmer from 01:23, in a wide echoing space | A soft low hum from 01:35 | 4 dB quieter |
| Mescaline | Crisp ringing echoes and a sweeping sheen from 02:00 | A bright shimmer from 02:13 | the same |
| Ketamine | From 02:27 quieter, duller, hollow as if through a tube, and far off. From 02:40 heavily muffled. | A deep hollow rumble from 02:49 | 4 dB quieter |
| Deliriants | Muffled and cut down in each burst, then all but gone from 03:17 | Three bursts of a high ringing tone, then layered rasping whispers from 03:17 | 4 dB louder |
| DMT | Drowned from 03:46 | A rising high whine, then from 04:01 a loud deep buzzing drone | 12 dB louder |
| Alcohol | Heavily muffled from 04:13 | A slowed, lowered, slurred voice | 6 dB louder |

What this changes:

- **The ketamine profile is built on the wrong picture of its reference.** It has a steady doubled image and
  steady trails. The reference has bursts of stepped copies that come and go, surges of brightness and
  colour, a slow enlargement, and a late drain. Waves can make an effect come and go, and the enlargement is
  built. Stepped copies, several one behind another, are not built yet.
- **The reference shows no sliding, snapping picture in the ketamine state.** The nystagmus effect
  (`docs/work-orders/FX-12-nystagmus.md`) rests on clinical papers alone.
- **Two states pulse and the others do not.** The lysergamide state's picture and sound both swell every 2
  seconds. That is the shortest period a wave may have in a profile.
- **The loud states are the deliriant, DMT and alcohol ones,** by 4 to 12 dB over the opening, and two of
  them add a high ringing tone. That is what the loudness guard is for (`docs/work-orders/AU-02a-sound-guard-and-render.md`).
- **The ketamine state's sound is the plainest to build:** quieter, duller and further off, which is
  `auditory-suppression` (`docs/SOUND.md`).

## What a second model saw in the other states of video 1

On 2026-12-02 the second model watched the busiest ten seconds of each state at four to six frames a second,
with full-size crops for sizes. Its reply is `docs/exchange/005-first-video-each-state-closely.reply.md`.
Everything here is "described by a second model": sizes by eye as parts of the height, times counted.

| State | What it adds to the first description and the measurements above |
|---|---|
| Lysergamides | The eddies stay where they are and swell and relax in place every 2.0 seconds: they do not travel. They grow from 0.06 to 0.12 across early to 0.14 to 0.28 late. Strokes are 0.05 to 0.14 long and 0.015 to 0.035 wide and follow the eddy's curve. Colour fringes are 0.010 to 0.025 wide, nearly absent on the middle of the path and strongest in the outer quarter. The "tiles" of leaves are the warp pinching foliage into pockets 0.07 to 0.12 across, not copies. |
| Psilocybin | The outer rays point straight away from the frame's centre, and each is 5 to 8 stepped copies 0.012 to 0.025 apart, 25 to 45 percent solid, with the colours parted along the ray. From 01:34.5 a fine maze of ridges (lines 0.005 to 0.010 wide, one repeat 0.018 to 0.032) creeps in from the borders at about 0.1 of the height a second and redraws the rays. The untouched middle narrows from about 1.0 wide to 0.55 in ten seconds and then closes. |
| Mescaline | Spirals packed without order, neighbours turning opposite ways so that their flows join, each winding up from a quarter turn to one and three quarters in nine seconds (0.15 to 0.20 turns a second), an arm 0.025 to 0.045 wide. Late, colours run along the ridges and cycle every 1.5 to 2.5 seconds. |
| Deliriants | Two bursts of 3.5 seconds: an up-and-down smear with a slight doubling, and a milky glare, which arrive in one order in the first burst and the other order in the second. Then a smear 0.10 to 0.18 long over the whole frame, an eyelid closing from the top and the bottom in under half a second, and behind it not fine static but soft grey clouds 0.04 to 0.12 across that churn over a quarter to half a second, with a face fading in and out three times. |
| DMT | Leaves are redrawn in steps over 14 seconds: edges sharpen and take coloured lines, shaded gaps round into eyes, stems lengthen into veins. Eyes grow from about 10 (0.03 to 0.08 across) to about 40 (up to 0.14) and stay where they formed. Veins are 0.006 to 0.018 wide and follow the footage's own edges. The picture's coarse light and colour stay: the path stays bright, the bushes dark. |
| Alcohol | A blink closes in half a second, stays shut 1.5 to 3 seconds, opens in half a second, and the picture comes back soft and takes over a second to clear. The roll is 15 to 25 degrees with one sway in about four seconds, and the picture slides and enlarges by a third to a half with it. The doubling is two or three copies 0.03 to 0.08 apart, 35 to 50 percent solid, wider during a roll and just after a blink. |

What this changes:

- **Drifting's eddies should be able to swell in place.** The built effect moves its flow over time. The
  lysergamide state's flow stays put and its strength swings every two seconds, which a wave on `amount`
  gives without new code, though two seconds is the shortest period a profile allows.
- **Stepped copies along rays from the centre** is the psilocybin state's outer part. The built effect steps
  its copies along one angle for the whole frame. An angle that points away from the centre at each pixel is
  a small addition to it.
- **The cloud behind the deliriant state's eyelid is not the grain effect.** It is soft and slow. With the
  two rooms and the compilation, no reference shows fine moving grain at all.
- **The DMT state keeps the picture's coarse light and colour and replaces its fine texture,** with shapes
  that stay on the things they formed on. That is what the guided dream carried along the picture's
  movement does (`docs/reports/GP-05.md`). Whether the two look alike is for request 017.
- **A blink that reopens soft, and doubling that widens after it,** are orders of events over seconds: a
  profile's waves cannot say "after". An effect that blinks would carry that order inside itself.

## What a second model saw and heard in the two deliriant rooms

On 2026-12-02 the second model watched videos 2 and 4 and listened to them. Its full reply, with every added
thing as a row of a table, is `docs/exchange/002-deliriant-rooms.reply.md`. Everything here is "described by a
second model": sizes by eye, times counted, levels measured from the files. It watched at one frame a second,
and at 6 to 15 around the moments its own scan of frame-to-frame change picked out. Sizes are parts of the
frame's height.

**The rooms under the additions.**

| | Video 2 | Video 4 |
|---|---|---|
| Light and colour | Very dim, a muted brown, steady | Very dim, grey-brown, steady |
| Moving grain | None: three frames one after another show the same wall | None |
| Dark edge | Soft and still, 0.12 to 0.20 deep | Thick moving smoke, 0.18 to 0.30 deep, at the top and both sides |
| Smoke or haze | A low mist along the floor, no loop found | Dark smoke that surges in and pulls back every 10.0 seconds, counted over the whole clip, over pale wisps like cobweb |
| Do the surfaces move | A gentle sway of 0.005 to 0.015 | The same |
| Sharpness | Soft all over, softer toward the edges | Soft all over |

**The added things are of two kinds.**

- **Projections that stay.** Scrolling pages of writing, drawings and faces on a wall, 0.5 to 0.85 tall and 15
  to 65 percent solid, with the wall showing through. They are there from the first frame to the last and are
  not lit like the room.
- **Things that come and go.** Each fades in over 0.5 to 1 second, stays 1 to 10 seconds, and fades out as
  fast. Dark shadow figures are 0.26 to 0.55 tall and 50 to 80 percent solid, and keep to the dark corners and
  side walls. Pale spiders are 0.12 to 0.18 across and 25 to 45 percent solid, on the dim edges of a wall,
  five of them in 90 seconds. Small dark insects, 0.015 to 0.035, dart in and out in under half a second,
  one to four at a time. Small walking figures are 0.14 to 0.20 tall and 70 to 85 percent solid, and walk
  away toward a wall.
- Four or five added things are on screen at the busiest moments, and never none. The things that come and
  go keep to the dark parts of the frame, not its lit middle.

**Sudden events.** Video 2 has five: the whole picture is torn or pinched by 0.25 to more than 0.40 for 0.1 to
0.4 seconds and snaps back. Each is one jolt with no flicker. Video 4 has none.

**Sound.** Video 2 is composed music that does not follow the picture. Video 4 is a collage on a loop of about
39 seconds: overlapping distant voices, then bursts of harsh static whose level sits within a decibel of
full scale with its peaks cut off. Neither sound keeps step with the things appearing.

What this changes:

- **Neither room has moving grain.** `visual-noise` is built to videos 1 and 5. The first description of
  video 5, the compilation that holds both rooms, reports grain like television static. Watched frame by
  frame, the two rooms have none. Whether the compilation's other clips have it waits for the second model's
  reply to request 004. The effect stands as built until then.
- **A deliriant picture is mostly things added,** as the research says of the class
  (`docs/research/neural-models/report.md`). What is built covers the room: dimness, loss of colour, a dark
  edge, softness. The edge as moving smoke, the gentle sway, the jolts and every added thing are not built.
- **The things that come and go give figures for a first try:** how large, how solid, how long, and where.
  They would be drawn or generated, placed in the dark parts of the frame, and faded in and out.
- **The static in video 4 is near full scale.** It is what the loudness guard exists for.

## Where the reference and the written sources differ

| Substance | The video shows, and PsychonautWiki's page does not list (examples) | The page lists, and the video does not show (examples) |
|---|---|---|
| Psilocybin mushrooms | the stretch away from the centre, doubled copies, colour fringes | diffraction, visual haze, recursion |
| Ketamine | trails, loss of colour, haze | frame rate suppression, environmental cubism, scenery slicing |
| LSD | colour fringes, texture liquidation | tracers, after images, recursion, scenery slicing |

The report could not tell whether the ketamine state holds frames, so frame rate suppression may be there
unseen. Neither source outranks the other. A profile says which one each of its effects comes from.

## The sound of the four videos

The owner also attached a description of each video's sound, made the same way as the description of the
pictures. It is `docs/references/audio-descriptions-2026-12-01.txt`. Nothing in it was checked against the
files, and every figure in it is an estimate by ear.

Sound is in scope since 2026-12-01, by the owner's decision. `sensorium render` carries a video's sound to the
output unchanged, and changing it is not built yet (`docs/SOUND.md`). This section records what the references do.

| Video | What its sound is |
|---|---|
| 1 | One woodland recording of birdsong, processed state by state as the picture is. |
| 2 | A composed dark piece of music with a spoken sample. It does not follow the picture. |
| 3 | Silent. |
| 4 | A collage of distant overlapping voices, deep growls and bursts of harsh static, on a loop of about 40 seconds. |

What video 1 does to its birdsong, by state:

| State | Sound |
|---|---|
| Lysergamides | A slow sweeping, hollow comb effect, short metallic echoes on each chirp, and a soft hum under the final pattern. |
| Psilocybin | A gentle wavering of pitch, a lush reverb and soft repeating echoes, then a warm low drone. |
| Mescaline | A sweeping comb effect and ringing echo tails, ending in a bright shimmer. |
| Ketamine | A strong metallic, tube-like hollowness, growing muffling of the high notes and a distant-room reverb, then a deep hollow rumble. |
| Deliriants and the like | A high ringing tone with sudden muffling during the bursts. Then garbled chattering and giggling, and deep, unintelligible mumbling voices over the muffled wood. |
| DMT | A rising high whine that overtakes the birdsong and turns into a buzzing tone. |
| Alcohol | Heavy muffling that swells and fades with the blur and the blinks. |

What it would mean for sensorium, if sound comes into scope:

- **Most of it is ordinary sound processing,** as most of the picture work is ordinary image work: short
  swept delays, filters that cut the high notes, reverb, wavering pitch, and added tones.
- **The voices are added things.** Like the deliriant pictures, they need material put in, and that material
  must be made here or be freely licensed.
- **The Effect Index has six auditory entries:** auditory distortion, auditory enhancement, auditory
  hallucination, auditory misinterpretation, auditory suppression and tinnitus.
- **Sound needs a guard of its own.** High ringing tones and bursts of harsh, loud static can hurt, as flashing
  can. A cap on loudness would come before anyone listens.
- **The description of video 1's sound covers 03:14 to 03:55,** where the owner's copy of the picture is
  damaged. So that stretch has content that the picture file does not show.

## The reference sound, measured by a second model

On 2026-12-02 the second model measured the sound of video 1's states and of video 4 with code of its own
(band energies, echoes found in the 2 to 6 kHz part, the time a bird's call takes to fall by 15 dB, slow
swells of loudness, peaks that stand out as tones, levels second by second) and checked each by ear. Its
reply, with every figure and how it was got, is `docs/exchange/006-sound-measured.reply.md`. Standing:
measured by a second model from the files. The orchestrator has not repeated the measurements, apart from
the levels and the swell it checked in reply 001. The unaltered opening is the measure for the rest: no
echo, a call dying away in 0.63 seconds, a loudest second of -41 dB of full scale.

| State of video 1 | Echoes | A call dies away in | Highs | Slow swell | Added sound | Loudest second |
|---|---|---|---|---|---|---|
| Lysergamides | 2 or 3 copies, 178 ms apart, each about 6.5 dB under the last | 0.71 s | half lost above 3.8 kHz | every 2.2 s | a soft airy hum at 240 to 425 Hz, 15 to 19 dB under the birdsong | -45 dB |
| Psilocybin | 2 or 3 copies, 300 ms apart, about 6 dB a copy, in a wide wash | 1.22 s | half lost above 3.6 kHz | none found | a soft low drone drifting from 673 down to 207 Hz | -46 dB |
| Mescaline | 3 or 4 ringing copies, the first at 134 ms, 4 to 5 dB a copy | 0.62 s | kept (half lost only above 11 kHz) | a sweeping comb every 2.4 s | a bright sheen near 7 to 8 kHz | -42 dB |
| Ketamine | none: a smooth cavernous wash | 1.27 s | half lost above 4.5 kHz, more after 02:40 | every 2.6 s | late, a low rumble at 41 to 49 Hz | -43 dB, falling to -59 dB by 02:48 |
| Deliriants | none clean: the birdsong ducks under bursts | over 1.5 s | half lost above 3.1 kHz | none regular | three ringing bursts of 3 to 4 s at 2.5 to 6.4 kHz, 10 to 19 dB under the birdsong, then whispering voices | |
| DMT | none | 0.69 s | swamped by what is added | a strong rise | a whine near 3.8 to 4.7 kHz, then a buzzing drone that locks onto 118 Hz and ends 10 to 20 dB louder than the opening | |
| Alcohol | on the added voice only | | half lost above 2.4 kHz | irregular | a slowed, slurred voice | |

Video 4's sound is a loop of 39 seconds: a growl near 44 Hz, 30 seconds of overlapping voices climbing by
10 dB, then 6 seconds of harsh static at full scale with its peaks cut off flat.

What this gives the sound effects, all of it not built yet:

- **Suppression has three parts that can be told apart:** the highs rolled off above 3 to 4.5 kHz, the level
  falling by up to 15 dB over some 20 seconds (ketamine), and a longer dying-away that doubles a call's tail
  (ketamine, psilocybin). AU-03 is the order for it.
- **Echo is a thing of its own,** in the three psychedelic states and not in ketamine's: 2 to 4 copies, 130
  to 300 ms apart, each 4 to 6.5 dB under the last. With mescaline's sweeping comb it belongs to an effect
  of auditory distortion, not to suppression.
- **A slow swell of loudness every 2.2 to 2.6 seconds** runs through three states, beside the picture's own
  swell of about 2 seconds in the lysergamide state.
- **The added tones are what the loudness guard does not yet cover.** The deliriant bursts ring at 2.5 to
  6.4 kHz for 3 to 4 seconds, and DMT's drone ends far louder than the footage's own sound. No effect that
  adds a tone is ordered before a guard for held tones exists (`sensorium/sound/guard.py` says so).

## The second batch of videos

On 2026-12-01 the owner attached a description of two more videos and shared the files of three. The
description is `docs/references/batch-2-descriptions-part-1-2026-12-01.txt`. Its model looked at one frame a
second and listened to the sound. Nothing in this section has been checked against the files yet, apart from
their lengths.

| | Link | Credit, as the description gives it | Length | What it is |
|---|---|---|---|---|
| 5 | <https://youtu.be/H0K23848ICw> | Feetman100, Stas Constantine, AzrielKekker; music by Human Centerpiece | 14:21 | A compilation of deliriant replications. It includes videos 2 and 4 and footage from a film and a television programme. |
| 6 | <https://youtu.be/ik8OoyCGeF0> | Written and narrated by Emily Kins, directed by Josie Kins; visuals by LOKA, hypnagogist, Symmetric Vision and others | 21:03 | "Psychedelic Geometry Explained": a spoken account of geometry in four levels, with replications as examples. |
| 7 | <https://youtu.be/WoIkZ9lWRIs> | Woodfield, Loka, Symmetric Vision, Bear From Void, Ben Ridgeway, Pluralist Visuals, Gydravlik, TAS Visuals; music by Will Tuckwell | 36:06 | "Ultimate Psychedelic Geometry Simulation": some 55 replication clips by eight artists, ordered from level 1 to level 4, with eyes open and eyes closed apart. |

The two description files give the links of videos 5 and 7 the wrong way round. The titles on the pages
themselves settle it (read 2026-12-01), and the table above is right. The second description is
`docs/references/batch-2-descriptions-part-2-2026-12-01.txt`. All three videos are on the channel of the
Effect Index's author.

Video 6 is directed by the Effect Index's author. Where it and the Effect Index's older entry on geometry
differ, it is the later statement.

### What video 6 says about geometry

All of this is "described": it is what the video's narration says, as the description reports it.

**Two kinds of effect.** Some effects change what is in front of the eyes and add nothing: drifting, tracers,
colour shifting, symmetrical texture repetition. Others add what is not there. Of those, hallucinations show
things and geometry shows patterns.

**Four levels,** where the Effect Index's entry has seven:

| Level | With eyes open | With eyes closed |
|---|---|---|
| 1 | A faint shimmer of pattern over textures. It shows when staring and goes when the gaze moves. | Dim, low-contrast shapes. |
| 2 | Clear patterns that stay on surfaces wherever one looks, stronger in dark and shadowed areas. | Brighter and clearer, over more of the field. |
| 3 | Patterns mix with the scene and begin to hide it, most in dim light. The scene can still be made out. | Nearly the whole field, complex and detailed. |
| 4 | The scene is heavily hidden. | Everything, as a space one is inside. |

**Six ways a pattern's style varies:** simple or complex, ordered or disordered, sharp or soft edges, angular
or flowing shapes, muted or vivid colour, and flat or deep.

**LSD against psilocybin, from polls of the video's audience.** The description gives thousands of answers on
two sites and these shares:

| Question | LSD more so | Psilocybin more so | Other answers |
|---|---|---|---|
| Sharper, more defined edges | 84.3 percent | 9.35 percent | 6.35 percent neither |
| More angular, geometric shapes | 81.7 percent | 9.8 percent | 8.5 percent neither |
| More vivid colour | 57.2 percent | 19.7 percent | 19.7 percent equal, 3.4 percent neither |
| More synthetic or digital in feel, against natural or organic | 85.7 percent | 3.2 percent | 11.1 percent neither |

These polls are the nearest thing to ratings this project has read. They are not blind and the people chose
to answer, and they reach this file third hand. Their standing is "described".

**Where geometry meets other effects.** Mirrored textures (symmetrical texture repetition) are where patterns
are said to start. Hallucinated things can be built out of pattern. Music can drive a pattern's shape, colour
and movement.

**How the patterns are said to arise.** Four basic forms recur: lattices, cobwebs, tunnels and spirals. One
account maps plain stripes in the brain's own layout of vision onto tunnels and spirals in the field of view.
Another makes them from the spot-and-stripe patterns that two spreading, reacting quantities form.

### What the second batch changes for sensorium

- **Geometry gets its parameters from video 6:** a level from 1 to 4 and the six style dimensions.
- **The difference between an LSD profile and a psilocybin one now has three sources that agree.** The polls,
  PsychonautWiki's pages (`docs/SUBSTANCES.md`) and the first reference video all put LSD's patterns as
  sharper, more angular and more synthetic, and psilocybin's as softer, rounder and more organic.
- **Geometry can be drawn by a procedure.** Stripes, honeycombs and spot-and-stripe patterns, drawn in a
  layout that turns straight bands into tunnels and spirals, give the four basic forms. No trained model is
  needed. Not built yet.
- **Geometry at level 2 is stronger in dark areas.** A pattern laid over the picture more strongly where the
  picture is dark is a small thing to build, and the video says it outright.
- **Level 1 depends on where the eyes rest.** A picture cannot know that.
- **Music can drive the picture.** With sound in scope, a pattern that follows the sound is possible later.
- **Video 5's deliriant pictures are again mostly added things:** shadow figures, insects and specks, hands,
  pages and words on walls. Under them lie a few plain image changes that could be built first: grain like
  television static, a pull toward sepia, a heavy dark edge, blur, doubling, smearing and blinks. Its sound is
  a low drone with muffled whispers, sudden knocks and a slow heartbeat.
- **`docs/EFFECTS.md` said the Effect Index names visual noise only as the lowest level of geometry.** Video 5
  shows it throughout its deliriant scenes. The reference and the entry differ, and a deliriant profile would
  follow the reference.

### What a second model saw in video 5

On 2026-12-02 the second model read the compilation end to end, as six clips at one frame a second with
their sound. Its reply lists the thirty-five parts by maker and has a table of the added things in each:
`docs/exchange/004-deliriant-compilation.reply.md`. Everything here is "described by a second model": sizes
by eye, times counted. The compilation's own credits name three makers, and it also holds parts of a film
and of a television programme.

What recurs across makers, which is the nearest thing these references have to agreement:

| What | In how many of the five sources | Its figures |
|---|---|---|
| Dark human shapes, some wearing a hat | all five, twenty appearances | 0.55 to 0.85 tall and 75 to 95 percent solid where they stand in a doorway or in fog; they come out of haze over 2 to 4 seconds |
| Red points of light for eyes on such a shape | three | |
| Insects, spiders or swarming dark specks | three | 0.02 to 0.20, 50 to 85 percent solid, crawling out of a wall in under a second |
| Dark or brown smoke along walls and edges | three | |
| Writing that shifts or scrolls | two | 0.15 to 0.30 tall, 20 to 40 percent solid, on walls |

What the rooms themselves have under the additions, in the parts of the maker with the most footage: heavy
softness, a thick dark or brown smoky edge, colour drained toward grey-brown or sepia, walls that breathe
and smear slowly, and the picture closing to black from the top and the bottom like an eyelid, eight times
in fourteen minutes. Only that one maker uses the blink.

- **Grain is not in the rooms.** Coarse dark static shows once, in a stretch with eyes closed (03:43 to
  04:04). So with video 2 and video 4, no reference shows moving grain over a room. The grain effect's
  place in a deliriant profile is with eyes closed, if anywhere.
- **Most of the added things are photographs and drawings of people and faces,** laid over the room. This
  project commits no picture of a person and draws no face. What it can draw of this class is what has no
  face: dark standing shapes, specks, legs, smoke, and writing.
- **The sound is one dark piece of music throughout,** with a spoken voice once. It says nothing for sound
  effects.

### Flashing in the second batch, measured

Measured from the files on 2026-12-01 in the same way as the first four ("What was measured from the files").

| Video | Whole-frame flashes in the worst second | Largest share of blocks with more than three flashes in a second | Time over the limit |
|---|---|---|---|
| 5 | 2.0 | 16 percent | none |
| 6 | 3.5 | 44 percent | 3.1 seconds of 21 minutes, in five places: 02:43, 12:04 to 12:08, 15:01 and 15:11 |
| 7 | 1.5 | 17 percent | none |

"Over the limit" here means a quarter or more of the blocks flashing more than three times in one second.

- **Video 6 goes over the limit, briefly.** Its worst second has 3.5 whole-frame flashes, and at 12:05 nearly
  half the frame flashes more than three times in a second. Those moments are in its geometry examples. So
  geometry built to match such references can flash past the limit, and the measurement of flashing in a
  finished render is needed before any geometry is shown to anyone.
- **Videos 5 and 7 stay under it,** though single blocks flash up to 7 times a second in video 5, where the
  description reports grain like television static.

Standing of the method: a first try, as before. It has not been checked against any established flash tester.

### What video 7 shows, level by level

Video 7 follows video 6's four levels, so it shows what each level looks like in many artists' hands. Its
description looked at one frame every 4 to 20 seconds, and at two a second in six short stretches. Every
figure below is that description's estimate. None has been measured from the file yet.

| | Level 1 | Level 2 | Level 3 | Level 4 |
|---|---|---|---|---|
| How solid the patterns are over the scene | 10 to 25 percent | 25 to 55 percent | 50 to 90 percent | the scene is gone |
| Where the patterns sit | on flat, textured surfaces | on surfaces, now and then floating | from surfaces into the air and the frame's border | a space with no scene behind it |
| Depth | flat shimmer | flat to slightly raised | raised, with tunnels | fully lit spaces one is inside |
| Edges | soft, easy to miss | soft whorls or crisp lattices, by artist | sharp, angular, with strong colour fringes | sharp and glossy |
| How far drifting moves a point | under 0.005 to 0.015 of the height | 0.01 to 0.04 | 0.03 to 0.08 | |

What else the description gives:

- **Patterns on surfaces** (environmental patterning) are the main thing that grows from level 1 to level 3.
  Their lines are 0.004 to 0.015 of the height wide and their cells 0.03 to 0.12 across. They sit above the
  drifting and under the colour fringes.
- **Mirrored textures** (symmetrical texture repetition) come in two forms: a left-right mirror, and a wheel
  of 6 to 8 mirrored wedges. They keep the material's own colour and grain, and fade into the unmirrored
  scene around a centre 0.35 to 0.75 across.
- **Level 3 changes what things are made of.** Rock, foliage and food are redrawn as interlocking blocks or
  facets 0.02 to 0.08 across, or as painted webs of contour. The description guesses a trained model made
  these.
- **Patterns with eyes closed, and level 4, have no footage under them.** Their symmetry is two-fold most
  often, and also 4, 5, 6, 8 and 16-fold.
- **Trails** show once, on a moving hand: 2 to 3 separate copies over 0.04 to 0.06 of the height, each with
  colour fringes, gone within half a second to a second. Light and dark parts both trail.
- **The stretch away from the centre** pulls the corners out by 0.05 to 0.15, with colour fringes of 0.01 to
  0.05.
- **Its sound is one piece of music** with nothing done to it and nothing tied to the picture. It says nothing
  for sound effects.

### What a second model saw in video 7

On 2026-12-02 the second model read video 7: contact sheets of the whole length, sixteen clips of 10 to 17
seconds at one frame a second, the second around each title card, and its own scan for flicker at every
frame. Its reply, with a table of four clips a level, is `docs/exchange/003-geometry-by-level.reply.md`.
Everything here is "described by a second model": sizes by eye as parts of the height, times counted.

- **The levels' times,** from the video's own title cards: level 1 from 00:15 to 02:02, level 2 to 16:58,
  level 3 to 31:42, level 4 to 35:46. Each of the first three ends with a stretch of eyes-closed patterns.
- **It agrees with the first description** on how solid the patterns are (10 to 30 percent at level 1, 25 to
  60 at level 2, 45 to 90 at level 3) and on the size of one repeat (0.04 to 0.12 at levels 1 and 2).
- **Patterns at levels 1 and 2 are fixed to surfaces, seen as the camera moves.** They lie flat on a carpet,
  a road or a wall in the scene's own perspective, shrink toward the vanishing point, and stay on the thing
  as the camera walks or zooms. They are on textured things only and absent from plain sky, smooth metal
  and skin.
- **Level 1 fades when the camera moves briskly** and comes back when it slows, in two of four clips. Its
  colours are the surface's own, or pale rainbow bands that shift over 2 to 4 seconds.
- **The patterns come and go in slow waves.** At level 2 they swell every 3 to 4 seconds in two clips and
  every 9 to 10 in one, from 40 to 60 percent solid down to nearly nothing. At level 3 one clip swells
  every 5 to 6 seconds, from 60 to 90 percent solid back to nearly the plain scene.
- **Level 3 is the first with patterns fixed to the screen over footage:** rings of glowing dots round the
  vanishing point that grow from 0.15 across to over 0.80 in 2 to 3 seconds, 12 to 18 repeats round, while
  other patterns in the same clip stay on the road and the hedges. It is also where surfaces are redrawn in
  relief, as carved rosettes 0.20 to 0.35 across on a path.
- **Level 4 is a flight down a tunnel.** A feature travels from the centre to the edge in 2 to 3 seconds
  and is 0.02 to 0.05 across near the centre and 0.20 to 0.35 near the edge. The symmetry round the centre
  is 2, 5, 6 or 8-fold. One clip brightens over the whole frame every 2.0 seconds.
- **Flicker:** no whole-frame flicker over three a second anywhere. One level 4 clip, round 34:42 to 34:50,
  reaches 3.5 to 4.5 flashes a second over 6 to 10 percent of the frame, by its scan on a grid of 8 by 6
  blocks. The orchestrator's own count of the same file, on a finer grid, found at most 17 percent of the
  blocks over three a second in any one second ("Flashing in the second batch, measured"). The two agree
  that the flicker is local and under a quarter of the frame.

What this adds for sensorium: a pattern's strength is a wave, not a level (which the profile format's waves
now give); a first geometry effect can follow level 1 and 2 with a pattern gated by the picture's own
texture, low in solidity, 0.04 to 0.12 to a repeat, coloured from the surface under it; and holding it to a
surface as the camera moves needs the picture's movement between frames, which `tools/dream_clip.py`
already works out for the carried dream. None of this is built yet.

### What video 7 changes for sensorium

- **It gives intensity something to follow.** The table above is four rungs with figures on each: how solid
  the patterns are and how far drifting moves a point. A profile's curves for geometry, for patterns on
  surfaces and for drifting can start from these. They are "guessed" until measured or tuned.
- **Levels are not dose ranges.** The four levels are levels of one effect. PsychonautWiki's five ranges are
  about the whole state (`docs/SUBSTANCES.md`). Nothing read so far says which level goes with which range
  for which substance.
- **Patterns belong on textured surfaces first.** At levels 1 and 2 they show on asphalt, stone, bark and
  cloth, and not on plain areas. A pattern laid on more strongly where the picture has fine texture, and where
  it is dark (video 6), can be built with plain image work.
- **A pattern that stays on a surface while the camera moves needs the movement of the picture between
  frames.** That is not built yet. For a still camera it is not needed. About half of video 7's clips are
  still.
- **Tracers now have two references that agree:** 2 to 4 copies that fade within a second, in videos 1 and 7,
  with dark parts trailing as well as light ones. The built effect does the second. Its trail is one smooth
  fade, not separate copies, and separate copies are not built yet.
- **The split of the work is confirmed.** Levels 1 and 2 with eyes open are overlays and warps. Level 3 adds
  the redrawing of things, which may need a trained model. Eyes-closed patterns and level 4 are drawn from
  nothing and cross-fade over the footage.
