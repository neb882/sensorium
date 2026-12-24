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
| 4 | <https://www.youtube.com/watch?v=apeH0Cw2H-4> | not given in the report; video 5 credits its excerpt of it to Stas Constantine (`docs/exchange/004-deliriant-compilation.reply.md`) | 01:30 | A dim empty room with scrolling pages on the back wall, pale spiders, shadow figures and smoke at the borders. Titled as a deliriant replication. |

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
  quarter turn, and a corridor split down the middle and mirrored. A second model's closer reading is in
  "What a second model saw in video 3, the tunnel".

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
  That agrees with `docs/history/BRIEF-2026-12-01.md`, section 3: deliriants need things put into the scene.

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

## What a second model saw in video 3, the tunnel

On 2026-12-02 the second model watched the whole of video 3, again at a quarter speed over three stretches, and
measured it frame by frame from the decoded pixels and sound. Its reply is
`docs/exchange/008-tunnel-and-four-levels.reply.md`. Each figure is "measured by a second model" from the file,
"counted" on the slowed clip, or "described by a second model" when estimated by eye, as the row says. Sizes
are parts of the frame's height. The file is 50.22 seconds at 30 frames a second, 1920 by 1080.

| What | Figure | Standing |
|---|---|---|
| Cross-section | A four-walled square corridor, with four faint dark seams from the corners toward the centre. Not a round tube, and with no rings, tiles or ribs | described |
| Wall texture | Coarse, soft, irregular light-grey blotches on near-black, like stretched cellular noise laid on the walls in perspective. They boil and change as they move outward | described |
| Drift of the walls | 0.09 to 0.10 of the height a second outward, at 0.63 of the height from the centre, over the first 9 seconds | measured, by following patches over half-second steps |
| The far end | A small dark square or cross, 0.06 to 0.08 across, at the centre | described |
| Fog | A flat murky grey over the middle 0.25 to 0.35 of the height, at a luminance of about 0.085 on a scale of 0 to 1, while the gaps between wall blotches are 0.00 to 0.02. It dims to about 0.06 between 00:29 and 00:31 | luminance measured; the size of the fog described |
| Colour | None. The mean difference between colour channels is 0.001 on a scale of 0 to 1, and at most 6 levels of 255 anywhere, which is the video's compression | measured |
| Brightness | A mean luminance of 0.088 over the whole video. Early tunnel 0.084, the late split corridor 0.083, rising to 0.099 in the last second. The darkest moment is 0.059 at 00:38.9 | measured |
| Sound | None. The file has a stereo track whose samples are all exactly zero over all 50.22 seconds | measured |

What happens, in order:

| Time | What is on screen | Standing |
|---|---|---|
| 00:00 to 00:10 | Straight flight down the mottled corridor into the fog | described |
| 00:10 to 00:14.5 | A hollow triangular frame comes out of the fog about 0.10 across, turns clockwise by 60 to 90 degrees and grows until its edges pass the frame's borders at 00:12.8 to 00:13.0 (2.75 to 3.0 seconds). The camera then passes inside its pale speckled three-walled interior for about 1.5 seconds, and its far rim leaves at 00:14.4 to 00:14.5. The whole frame's mean luminance peaks at 0.342 at 00:13.17 | times counted and luminance measured; the turn by eye |
| 00:14.5 to 00:30 | Straight flight again. The central opening narrows and dims from about 00:24 | described |
| 00:30 to 00:33.5 | The corridor turns and pitches until a horizontal seam crosses the middle of the frame, with two dark openings side by side by 00:32.5 to 00:33.5 | counted |
| 00:33.5 to 00:38.5 | A smooth roll clockwise of about 90 degrees over some 4.5 seconds, turning the seam from horizontal (00:34.0) to about 35 degrees (00:35.5), 60 degrees (00:36.5) and vertical (00:37.5 to 00:38.0) | by eye on the slowed clip |
| 00:38.6 to 00:39.2 | A short diagonal swoop and darkening that settles into a crisp vertical divider | luminance measured |
| 00:39.2 to 00:50.2 | Two mirrored corridors side by side, split by a dark wall 0.04 to 0.06 of the frame's width. The left and right halves differ by 0.023 to 0.030 in mean absolute luminance, against 0.045 to 0.050 in the early tunnel, so each side keeps its own noise | wall by eye, difference measured |

Flashing, measured by the second model: no whole-frame flash (a swing of 0.10 or more in light, up and back) in
all 1503 frames, and the largest step from one frame to the next is 0.066 at 00:50.00. On a grid of 16 by 9
blocks the worst one-second window holds at most 3 swings, at 00:48.83 on the outer walls, which is at the
limit and not over it. The orchestrator has not counted this file.

What this changes:

- **The reference's tunnel is made from soft noise streaming outward in perspective, with fog at its centre.**
  The sections below on video 7 describe level 4 tunnels as many-layered and crisp. This one, titled as a
  dissociative "hole", has no crisp pattern at all, and it is a different thing from the geometry family.
- **It is a flight with a few events in it:** a passing frame, a turn, a roll and a split that mirrors. The
  roll is slow (4.5 seconds) and the divider settles in under a second. None of it is built.
  `symmetrical-texture-repetition` is a cell effect and does not make a mirrored corridor.
- **Colourless and dark agree with the ketamine state of video 1,** whose last seconds are "a dark, colourless
  tunnel". The two are not the same picture: that one is rings nested toward the centre.
- **It is silent, as the first description said, and now measured.** Its flashing reaches the limit in a few
  blocks of its outer walls. A tunnel built from it would need its outward speed counted, as the cortex try
  already says (`docs/research/geometry/README.md`).
- **Nothing here is rated.** Whether a soft grey corridor looks like the state it is titled as is not known.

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

Sound is in scope since 2026-12-01, by the owner's decision. What is built is in `docs/SOUND.md`. This section records what
the references do.

| Video | What its sound is |
|---|---|
| 1 | One woodland recording of birdsong, processed state by state as the picture is. |
| 2 | A composed dark piece of music with a spoken sample. It does not follow the picture. |
| 3 | Silent. A second model measured it: every sample of the stereo track is exactly zero over the 50.22 seconds. |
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

### What a second model saw and heard in video 6

On 2026-12-02 the second model watched and heard all of video 6 in seven slices, looked closely at the clips
that illustrate the four levels (05:07 to 06:56, at half and quarter speed and at four frames a second for the
cuts), and measured the file. Its reply is `docs/exchange/008-tunnel-and-four-levels.reply.md`. The file is
1264.21 seconds, which is 21:04 where the table above says 21:03, at 23.976 frames a second. Sizes are parts of
the frame's height. Everything below is "described by a second model", by eye, unless it says counted or
measured. Its table of clips has eleven columns, and the reply has the ones cut here (colours, and how see-through
each is in words).

The title cards of the four levels come at 05:07, 05:30, 06:01 and 06:30, and the "Types of Geometry" card at
06:56. The clips the video shows while it describes each level:

| Level | Clip | Form | Repeats round a centre | Size of one repeat | Fixed to | How it moves | How solid | Where strongest |
|---|---|---|---|---|---|---|---|---|
| 1 | Peeling painted wall, eyes open | Very faint mottled shimmer, no clear lattice | none | 0.04 to 0.10 | the paint flakes (still camera) | slow breathing, 4 to 6 seconds | 10 to 20 percent | on the flaking paint |
| 1 | Dark field, eyes closed | Dim blurry clouds and soft broken arcs | none | 0.15 to 0.30 | the screen | slow drift | very dim | scattered |
| 2 | Stone wall, camera panning, eyes open | Pale and dark concentric circles and scrollwork medallions | 6 to 8 petals each | 0.12 to 0.25 | the stones: it goes with them as the camera pans | slow drift and ripple | 25 to 40 percent | on the stone faces and mortar |
| 2 | Charred stump on grass, eyes open | Lace and floral curls on the bark, faint arcs over the grass | none | bark 0.05 to 0.12, arcs 0.10 to 0.20 | the wood | slow crawl and breathing | 30 to 45 percent on the stump | on the dark bark |
| 2 | Dark field, eyes closed | Glowing dotted rosettes in a lattice | 6-fold | 0.08 to 0.18 | the screen | slow zoom and pulse | solid lines, dim | even |
| 3 | Wooden fence, eyes open | Left-right mirrored etched web with colour fringes | 2-fold mirror | 0.04 to 0.08 centre, 0.08 to 0.15 edge | the plank grain (still camera) | builds and drifts over 8 seconds | 25 rising to 50 to 65 percent | on the wood, fringes at the corners |
| 3 | Brick street under clouds, eyes open | Painted swirls, eye-like loops and nested whorls over walls and sky | many local centres | 0.04 to 0.10 on brick, 0.06 to 0.15 in cloud | the surfaces, which stay readable | slow crawl and undulation | 60 to 80 percent | everywhere that is textured |
| 3 | Dark field, eyes closed | Layered glowing kaleidoscope web | mirror plus 6-fold, then 12 to 18 spokes | 0.04 to 0.08 centre, 0.15 to 0.25 edge | the screen | spreads outward, centre to edge in 1.5 to 2 seconds (counted) | solid on black | densest at the centre |
| 3 | Dark field, rotating sphere of black ribbons with neon glyphs, eyes closed | Four corner conduits round a central sphere | 2-fold mirror, 4-fold corners | sphere 0.75 across | the screen | sphere churns; pulses every 1.7 to 2.0 seconds (luminance peaks measured at 06:27.00, 06:29.00 and 06:30.50) | solid | everywhere |
| 4 | Mirrored green trees, eyes open to covered | Honeycomb cells from the edges, then a radial lace web of 20 or more spokes | 2-fold mirror, and the web | cells 0.03 to 0.05 early, lace 0.02 centre to 0.06 to 0.08 edge | the screen | closes in over 7 seconds, blooms at 06:39 to 06:40, then shimmers | 35 percent rising to 95 to 100 | begins at the edges |
| 4 | Branching coral arms, eyes closed | Mirrored cluster of jointed tubes with glowing scales | 2-fold mirror, about 20 limbs | 0.02 to 0.04 centre, 0.06 to 0.10 outside | the screen | writhes and zooms in depth | solid | even |
| 4 | Vaulted scaly chamber, eyes closed | Honeycomb ceiling, ribbed pillars, glowing central portal | 2-fold mirror | 0.02 to 0.04 far, 0.08 to 0.12 near | the screen | glides forward down the aisle | solid | even |
| 4 | Woven orange tunnel, eyes closed | Interlocked diamond-tiled ribbons toward a central star | 5-fold | 0.02 to 0.04 centre, 0.12 to 0.35 edge | the screen | flies forward, slow turn, glare every 1.9 to 2.0 seconds (peaks measured at 06:53.00, 06:55.00, 06:56.75 and 06:58.75) | solid | even |

Colours in the clips: the eyes-open clips at levels 1 to 3 keep the surface's own colours, with little change,
and the brick clip echoes its scene's brick, ochre and slate. The eyes-closed clips glow in magenta, violet,
teal, gold, green and cyan, changing over 3 to 5 seconds at level 2 and every 1 to 2 seconds at levels 3 and 4.

What the narration says that bears on a profile, in the project's words and not the video's, with the times
it is said:

- **Substances differ in style, and it varies by person and situation** (07:00 to 07:05, 09:27 to 09:35). DMT
  tends to the brightest and most vivid colours and psilocybin to more muted, earthy ones (08:39 to 08:48). In
  the audience's answers LSD is sharper, more angular, more vivid and more synthetic, and psilocybin softer,
  rounder and more organic (10:00 to 10:58), the shares already in the table above. The answer on synthetic
  against organic was nearer to unanimous than the others, and the narrator suggests it may reflect what
  people know of where each substance comes from (10:59 to 11:08). Some people get more colourful geometry on
  psilocybin than on LSD (19:24 to 19:35). More is still to learn (11:24 to 11:28).
- **Some geometry cannot be shown.** Complex geometry can layer in ways that make no sense in the physical
  world and can seem to have four dimensions (07:30 to 07:41, 09:07 to 09:18). A card says it is not yet
  possible to show geometry of four dimensions or more on a flat screen (09:16 to 09:22, written on screen and
  not spoken).
- **Colour is a range,** from unfathomably bright and saturated to dark and desaturated (08:28 to 08:35).
- **The first minutes' sound** is soft sustained synthesiser pads under a calm female narrator, as the second
  model heard it.

What this changes:

- **Thirteen clips now say what the pattern is fixed to.** All five eyes-open clips at levels 1 to 3 keep to
  surfaces, and the stone clip shows it: the camera pans and the scrollwork goes with the stones. The
  eyes-open clip at level 4 and all seven eyes-closed clips are fixed to the screen. That agrees with the
  second model's reading of video 7 below.
- **Repeats round a centre are few in the clips:** 2-fold mirror, 4, 5, 6, or 12 to 20. The cortical papers'
  30 to 40 repeats (`docs/research/geometry/README.md`) are not what these clips show. The two do not
  conflict, since the clips are art made for a screen and the papers' figure is about reports. Neither is rated.
- **Mirror symmetry is on from level 3,** often a 2-fold left-right mirror with other symmetries on it.
  `symmetrical-texture-repetition` builds cells and not a whole-frame mirror. A whole-frame mirror is not
  built yet.
- **Two clips, one at level 3 and one at level 4, pulse every 1.7 to 2.0 seconds,** about 0.5 a second, well
  under the limit on flashing. Their blocks were not counted.
- **Eyes-open level 3 is 60 to 80 percent solid with the buildings still readable,** which fits the 45 to 90
  percent of video 7 below.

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
| Dark human shapes, some wearing a hat | all five, twenty appearances; but two of the five are the film and the television programme, one passage is a work on a mixture, and the hat is one maker's | 0.55 to 0.85 tall and 75 to 95 percent solid where they stand in a doorway or in fog; they come out of haze over 2 to 4 seconds. A wider count, 65 works by 34 makers, is in `docs/research/people-who-are-not-there.md` |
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
  **Corrected on 2026-12-02 for video 1.** Reply 030 measured video 1's file frame by frame and found no trail
  that follows motion in its lysergamide, psilocybin or ketamine states: the shot has nothing moving, and the
  copies do not follow the camera's sway. What the description called trails there are copies of the current
  frame, offset in place inside soft masks (`stepped-copies`). The description of video 7 has not been checked
  against its file. Trails still rest on the written sources (`docs/SUBSTANCES.md`) and on video 17 by the
  second model's eye.
- **The split of the work is confirmed.** Levels 1 and 2 with eyes open are overlays and warps. Level 3 adds
  the redrawing of things, which may need a trained model. Eyes-closed patterns and level 4 are drawn from
  nothing and cross-fade over the footage.

## The third batch of videos

On 2026-12-02 the second model looked for more replications (request 031). Its reply is
`docs/exchange/031-find-more-reference-videos.reply.md`, on the branch `exchange`. It gave thirteen candidates and
watched twelve of them, with their sound. The owner watched the candidates and kept the ten below on 2026-12-02.
This file records which videos are kept. What the owner thought of each one is not recorded here (`docs/PROGRESS.json`,
`decisions_in_force`).

Everything in the table is "described": what the second model saw and heard, at 2 frames a second, with times
and sizes by eye. Lengths come from the files. Flashing was counted with this project's method (blocks of 18 by
32, a swing of 0.1, more than 3 in a second). It is given so that a person can choose before watching. None of
the ten has strobing. Where a count passes 3, the reply traced it to a camera pan over bright detail.

| | Link | Credit, as the page gives it | Length | Labelled | What it is | Flashing |
|---|---|---|---|---|---|---|
| 8 | <https://effectindex.com/replications/stone-cold-sober-lsd-14l00d7> | Phosform | 01:54 | LSD | One uncut walk along a grass path beside a stone wall. It opens and closes unaltered. Between, the reply saw colour fringes, sharpening, patterns that stay on the stones' faces, colour shifting to pink and magenta, and drifting. The sound of wind and footsteps is changed: a metallic, hollow shimmer rises and falls with the picture. | none seen; a pan at 00:52 counts 7 |
| 9 | <https://effectindex.com/replications/low-moderate-dose-dissociative-dxm-ketamine-mxe-pcp-n20-oevs-replication-simul>, also <https://www.youtube.com/watch?v=bVzzxzR2E_4> | Stas Constantine | 02:00 | dissociatives, ketamine among them | One locked-off shot of an empty loft, unaltered for its first five seconds. The reply saw doubled copies that spread sideways, blur, haze, duller colour, the far wall drawn in while the edges stretch, and faint coloured specks near the end. The room's hum gains a hollow metallic ring. | none seen; specks on 3 percent of blocks count 4 at 01:49 |
| 10 | <https://effectindex.com/replications/the-dmt-experience-119s9cs> | No_Resort_5697 | 01:39 | DMT | A forest stream that goes into full-frame symmetrical geometry and comes back. The water's sound turns into a ringing tone and back. | none seen; at most 2 |
| 11 | <https://effectindex.com/replications/lsd-trip-in-nature-1ctl66u> | Phosform | 01:06 | LSD | A shaded canyon wall with patterns on the rock and a four-way mirroring. It opens unaltered and comes back. The water's sound is changed. | none seen; a tilt at 01:01 counts 4.5 |
| 12 | <https://effectindex.com/replications/black-hole-deliriant-replication-feetman100>, also <https://www.youtube.com/watch?v=mZJP4HUK6d0> | FEETMAN100 | 00:59 | deliriants | One uncut dim room with pale moving haze, faint dark orbs and a brief shadow figure. The sound has garbled voices that are not there. | none seen; at most 0.5 |
| 13 | <https://effectindex.com/replications/tried-to-compare-high-dose-shroom-effects-to-those-of-high-dose-of-ketamine-can-m466a6> | voidmanbg | 00:40 | sober, then ketamine, then psilocybin | One autumn forest walk shown in three labelled states in turn, with the birdsong changed. The maker's title says they have little experience of either. | none seen; at most 3 |
| 14 | <https://effectindex.com/replications/just-a-walk-in-the-park-on-lsd-a5saq1> | DonnyDynamic | 02:45 | LSD | Several outdoor scenes, cross-faded, with colour shifting through every hue and wide, wave-like drifting. A music track, not the scene's own sound. A stone statue of a figure is seen from 01:23 to 01:42. | none seen; a pan at 02:11 counts 5.5 on a tenth of the blocks |
| 15 | on the Effect Index's replications pages, under TwoSetViolaLol's name (address not kept) | TwoSetViolaLol | 01:20 | one deliriant | A dark room, uncut, changed only by grain, patches of static and a little blur, with no added things. Upright phone video, silent. | none seen; at most 0.5 |
| 16 | <https://effectindex.com/replications/low-dose-dmt-at-sunset-1tlrjge> | Salt-Garlic-2696 | 00:46 | DMT, low intensity | A gentle, uncut sunset scene with a resonant drone. Upright video. | none seen; at most 1.5 |
| 17 | <https://effectindex.com/replications/meeting-a-dmt-entity-in-the-woods-ds9h6k>, also <https://www.youtube.com/watch?v=3on6lnlJdtE> | brainbutter3 (Brain Butter on YouTube) | 01:00 | DMT | Real woodland for the first 22 seconds, then a symmetrical pattern like a mask at the centre. The project draws no faces, so the second half is of less use. The sound is very quiet. | none seen; 3.5 on 0.2 percent of blocks at 00:42 |

What they add, by the reply's reading:
- LSD: videos 8, 11 and 14, nearly six minutes from two makers, against video 1's 37 seconds.
- DMT: videos 10, 16 and 17, from three makers.
- Deliriants: videos 12 and 15. Video 12's maker is among those credited in video 5, but video 12 itself is not
  in it. Video 15's maker is new to the references.
- Ketamine and the other dissociatives: videos 9 and 13. Video 9's maker also made video 2. Psilocybin: video 13.
- The scene's own sound changed rather than replaced by music: videos 8, 9, 10, 11, 12 and 13, by the reply's
  ear.

Nothing in this section has been measured from the files by the orchestrator. The second model is to be asked
how each video's effects were made, as request 030 asks for video 1, as far as its allowance goes.

## The fourth batch: candidates for the tops of the psilocybin and LSD profiles

On 2026-12-04 the owner asked for more references for psilocybin and LSD, whose drafts draw no patterning on
surfaces. A search from the main session found the three Effect Index entries below (18 to 20) by title only. The
second model then searched YouTube (request 039) and opened and watched every video it lists. Its reply is
`docs/exchange/039-find-psilocybin-and-lsd-reference-videos.reply.md`.

These are candidates. The owner has not said which are kept. Everything in the table is "described": what the
second model saw and heard, with times and shares by eye. Nothing was measured from a file, and flashing was not
counted, so a person who opens one does so without a count. A level is given in the maker's own words, and where a
title holds an amount the amount is left out.

| | Link | Credit, as the page gives it | Length | Labelled | What it is | Steady shot |
|---|---|---|---|---|---|---|
| 18 | <https://effectindex.com/replications/beholder-of-the-flame-high-dose-lsd-t42sxi> | Oneeiro | 00:24 | LSD, "high dose" | A still indoor shot of a seated person who holds a candle. A crisp mandala and paisley lattice in rose, magenta, pale gold and teal sits on the wall and the dark corners and mostly spares the lit figure. It swells every 5 to 6 seconds. A person is on screen throughout, so no frame of it can be used here. | 00:00 to 00:24 |
| 19 | <https://effectindex.com/replications/lsd-peak-replication-1h8w6ar>, also <https://www.youtube.com/watch?v=xc4nMSLInDI> | Phosform (Wooodfield on YouTube) | 01:12 | LSD, "peak" | A shaded spring pool under a mossy rock wall. It goes from sharper and warmer into left-right mirroring, then a fine angular lattice in cyan, magenta, violet and gold that locks onto water, moss and rock and shimmers, and comes back unaltered by 00:58. At its strongest 55 to 65 percent of the scene still reads. The water's sound takes a rising high ringing and a sweep. | 00:05 to 00:59 |
| 20 | <https://effectindex.com/replications/when-you-start-seeing-math-in-nature-on-acid-1t8plzs> | Symmetric Vision | 00:45 | "acid", no level | A slow arc round a tree in a garden at dusk. Fine angular repetition in the leaves, which stays on leaves and earth and off the sky, slow breathing every 4 to 6 seconds, and fringes and blur at the frame's left and right edges. No strong change of colour. | none locked off; 00:05 to 00:44 is one slow arc |
| 21 | <https://www.youtube.com/watch?v=IE2WBQHQx50> | Wooodfield | 01:11 | LSD, "peak" | A locked-off autumn pond. From about 00:22 to 00:58 a fine, half see-through lacework of diamonds and mandalas in cyan, violet and rose sits mostly on leaves and the water's reflection, with a faint veil over the pale sky. Wide red and cyan fringes along every branch. Mild purple-pink shifting in the sky and shadows. Breathing every 4 to 6 seconds. 85 to 90 percent of the scene still reads. The water's sound takes a sweeping metallic pulse. | 00:02 to 01:00 |
| 22 | <https://www.youtube.com/watch?v=n4DYtyGXBQk> | Symmetric Vision | 01:21 | "psychedelics", substance and level not stated | A sunlit meadow ringed by trees. Dense, rounded, flowing relief patterns in the scene's own mossy greens, gold and bronze come out of the grass and leaves and keep to them. The blue sky and the clouds stay clean. The texture crawls and breathes every 3 to 5 seconds. 70 to 85 percent of the scene still reads. A light echo on birdsong. | 00:18 to 00:40 and 00:45 to 01:20 |
| 23 | <https://www.youtube.com/watch?v=be33NO33eh4> | Symmetric Vision | 00:43 | mushrooms, "high-dose" (in the description) | An uncut slow walk down a forest path. Rounded, flowing swirls and rainbow-edged patches in magenta, cyan, lime and amber keep mostly to leaves and a mossy log and pulse outward every 2 to 4 seconds in time with birdsong. Soft trails on passing ferns and a blur at the borders. | none |
| 24 | <https://www.youtube.com/watch?v=3BxiYkCPZwI> | Loka | 07:46 | "shrooms", "high dose" | A long first-person video. Only 00:30 to 01:00 was looked at. | pauses of 4 to 7 seconds in the part looked at |
| 25 | <https://www.youtube.com/watch?v=H_uA2_iQvrA> | Gtrippin | 00:39 | "shroom"; the title's amount is left out | An uncut walk forward along a trail. Not looked at closely. | none |
| 26 | <https://www.youtube.com/watch?v=A8Doz2smmYE> | Wormhole Logic | 00:27 | "Mushrooms/LSD", "strong" | A brick building, in an upright frame with a caption bar and a spoken commentary. Not looked at closely. | 00:10 to 00:26 |
| 27 | <https://www.youtube.com/watch?v=cRiJ0De1s2k> | Gtrippin | 00:21 | "shrooms", no level | A hand-held walk and pan, with changed sound. Not looked at closely. | none |
| 28 | <https://www.youtube.com/watch?v=Y6K_nVrljMI> | Gtrippin | 01:31 | "shrooms", "mega dose" | A walk for 23 seconds, then geometry that fills the frame. | none |

Video 19 and the YouTube video "LSD Peak Simulation Replication 2" are one clip, by the reply's word. Videos 20, 22
and 23 are by the maker of the two DMT replications below.

What they add, by the reply's reading. None of it changes a figure's standing from "guessed".
- **Patterning on surfaces at a high level, with the scene still readable** (videos 18, 19, 21, 22 and 23): what
  both drafts lack. In the LSD videos it is fine, angular and half see-through. In the mushroom videos it is rounded
  and flowing and takes the scene's own colours. In both it keeps to textured surfaces and leaves the sky.
- **Colour in the LSD videos** (18 to 21): none turns the hues of the whole picture. Colour sits in wide fringes at
  edges and in the patterning, with one mild purple-pink shift in sky and shadows (video 21). Video 14 of the third
  batch is the one LSD reference described with colour shifting through every hue.
- **Steady shots** for measuring breathing and drift: 54 to 58 seconds locked off in videos 19 and 21, and 22 and 35
  seconds in video 22.
- **Not found:** a video that steps through levels on one scene (video 6 is still the only one), and one that sets
  psilocybin's look beside LSD's.

Request 040 asks the second model how the patterning and the sound of videos 21 and 22 are made, with figures.

## A Symmetric Vision DMT replication

On 2026-12-03 the owner shared a DMT replication whose frames carry the mark "Symmetric Vision", and said its maker
makes some of the most accurate replications they have seen. The file is kept out of the repository, and its public
link is still to be found. It is 71.6 seconds long, 3840 by 2160, 30 frames a second, with sound.

Everything below is "described": what the main session saw in one frame a second. Its sound has not been listened
to, and its flashing has not been counted; the light swings from dark to bright within a second in places, so it
may flash.

| Seconds | What is on screen |
|---|---|
| 0 to 13 | A walk among tree trunks in a sunny wood, unchanged. |
| 14 to 20 | A fine mesh like scales grows over the bark and follows the trunks. Thin lines of pink, green and cyan run in it. The scene stays sharp. |
| 21 to 28 | The picture swings between dark with glittering bark and bright with vivid greens. The mesh covers the bark and reaches the leaves. |
| 29 to 36 | The scene streaks outward from the centre and blooms to white. Iridescent rings like the eyes of peacock feathers fill it, the same left and right. |
| 37 to 41 | A white field of yellow cells. |
| 42 to 50 | A black field. A golden, spiked mandala with a face and two red eyes sits in the middle, with coloured shards round it, the same left and right. It swings between dark and bright. |
| 51 to 53 | The white field of yellow cells again. |
| 54 to 71 | The wood returns, the mesh fades from the bark, and the last ten seconds are unchanged. |

What it changes for sensorium: the real scene is never mirrored, which agrees with the owner's word of the same day
that took `scene-mirroring` out of the DMT draft. Symmetry belongs to the geometry, after the scene has gone. The
come-up belongs to the surfaces (FX-37). `docs/work-orders/DR-05-dmt-rebuilt-on-its-arc.md` carries the list.

## A second, longer Symmetric Vision DMT replication

On 2026-12-04 the owner shared a second DMT replication with the mark "Symmetric Vision" and called it excellent. They
shared it after seeing the DMT draft's top on a phone, and said of the draft's golden face that it "should be a lot more
fractal, moving and disorienting". The file is kept out of the repository, and its public link is still to be found. It is
213 seconds long, 3840 by 2160, 30 frames a second, with sound.

Everything in the table is "described": what the main session saw in one frame every 4.5 seconds, and in strips of 2 to 4
frames a second at 62 to 66 and 117 to 125 seconds. Nobody has listened to its sound.

| Seconds | What is on screen |
|---|---|
| 0 to 27 | One locked-off shot of a stream bed under trees. Unchanged at first; from about 18 seconds the leaves and stones soften and streak a little. |
| About 31 | The top and bottom of the frame close in dark, as eyelids do, and open again. |
| 36 to 45 | Colour fringes on the stones. Thin curved sheets of bright lines and dots hang over the scene. |
| 49 to 54 | Small cells of every colour cover the leaves and stones and thicken until the scene is only its coarse light, which whitens. |
| 58 to 94 | The scene is gone. A wheel of about seven pods turns round the middle, with smaller pods inside it and smaller ones inside those, down to a star at the centre. Each pod is filled with a pattern of its own: a grid of dots, a lattice of cells, or fine curved stripes. Thin bright lines edge every pod. The whole changes its colours every quarter to half of a second (green and magenta, then cyan, then blue, then outlines alone on black, then red and green), while it turns and the pods swell and shrink. From about 81 seconds small faces and eyes sit at the centre. |
| About 94 | The whole frame goes yellow and white for about a second, with the pods' dots still showing. |
| 99 to 105 | The picture is now the same left and right and no longer the same all round. Tall curved columns filled with fine stripes and weaves stand at each side, and a small spiked thing sits in the middle. |
| 108 to 140 | A being fills the middle, the same left and right: one eye or a pair, parts like a mask, jaws, feelers and a tongue, under an arch, with a band of square spirals (a meander) at each side and a lattice of diamonds behind. Every half second its colours and its drawing change whole (pink lines on black, then filled green and blue, then yellow, then a dim blue glow, then dark red), and its parts swell, slide and change into other parts. It never holds still, and it is never the same picture twice in the strips. |
| 144 to 158 | Dense line drawings in neon on black, the same left and right: creatures, feelers and rows of marks. For a moment the whole is one colour (red). |
| About 162 | A fade to black. |
| 166 to 180 | The stream bed comes back with small shards of pink and teal scattered over its leaves and stones. They thin out over about 15 seconds. |
| 180 to 213 | The scene, with a faint streaking that goes on to the end. |

What was measured from the file:

- **Flashing.** `sensorium flash` on a copy scaled to 480 by 270: the worst quarter of a window flashes 6.0 times in the
  second from 93.7 s (the yellow and white second), and the worst block 8.5 times. It is over the limit of 3. A clip built
  to this reference will be over it too, and goes with its count and a line that says it flashes (the rule in `CLAUDE.md`).
- **Sound**, from a spectrogram, not from listening. The stream and birds alone until about 33 seconds. A thin tone that
  rises from about 2 kHz at 33 seconds to about 3 kHz at 63. At 63 seconds a loud, low body of sound comes in at once,
  nearly all of it under 400 Hz, with a steady line near 900 Hz, and stays until about 165 seconds, when it stops at once
  and the stream is back. Between 85 and 105 seconds bright curved lines rise and fall between 600 and 1500 Hz, as a voice
  or a whistle would.

What it changes for sensorium:

- **The top of the DMT arc is not one emblem.** It is a wheel of nested pods and then a being, both made of parts within
  parts, both changing colour and drawing several times a second and never still. The draft's golden face is one clean
  drawing that only glows. `docs/work-orders/FX-42-the-top-of-the-dmt-arc.md` rebuilds it.
- **It comes down.** The last 50 seconds are a come-down with its own look: shards over the surfaces that thin out, then
  a faint streaking. The page has a come-up and no come-down yet (not built yet; asked of the owner on 2026-12-04).
- **Its eyelids close once on the way up** (about 31 seconds). `blinks` (FX-30) draws that, and no DMT draft uses it.

## Behind closed eyes

Exchange request 041 asked a second model what the eyes-closed clips show, for the `closed` lists of the drafts
(`docs/PROFILES.md`, "Closed eyes"). Its reply is `docs/exchange/041-what-is-behind-closed-eyes.reply.md`. Everything in
this section is described: one model's account of clips it watched, with figures it measured from frames in levels of
255. Each clip is its maker's own picture of an experience, and a maker's style and a substance cannot be told apart
from one clip. None of the clips is kept here.

| Clip | Its maker says | The dark | What is drawn | How it moves |
|---|---|---|---|---|
| Video 7, level 1 | geometry, level 1 | clouded indigo, a tenth of the frame at 2 or under | soft clouds a tenth to a quarter of the height across, the brightest twentieth at 11 | drifts at 0.03 to 0.06 heights a second, breathes about every 5.5 seconds |
| Video 7, level 2 | geometry, level 2 | black | a turning rosette, a dotted lattice of 6 or 12 folds in two pale hues, beaded rings; the brightest twentieth near 60 | swells every 1.8 to 2 seconds, turns 8 to 40 degrees a second |
| Video 7, levels 3 and 4 | geometry, levels 3 and 4 | black in most clips, bright in a few | tubes, tunnels, corridors and beings in three dimensions, 27 clips | flies forward at 0.2 to 0.4 heights a second, swells every 2 to 3 seconds |
| [A 52-second clip](https://www.youtube.com/watch?v=I5YozsYOMEI) | psilocybin, closed eyes | dark red, not black | an afterimage of the scene, then mottled clouds and mirrored webs, then a crisp mirrored kaleidoscope; the brightest twentieth at 141 | streams outward, all hues turn every 5 to 6 seconds; eyes shut for 38 seconds |
| ["CEV's on LSD"](https://effectindex.com/replications/cev-s-on-lsd-g0o83p) by HSD_5 | LSD | fine grain, charcoal and purple | ribbons at the borders and a lacy rosette, only 3 to 7 levels above the dark | drifts at 0.03 to 0.06 heights a second; eyes shut for 16 seconds |
| ["High dose LSD CEV"](https://effectindex.com/replications/high-dose-lsd-cev-vnukez) by Damndaddydacus | LSD, a high level | dark magenta | a sharp mirrored web in green and magenta, the brightest twentieth at 72 | churns at 0.2 to 0.35 heights a second |
| "Into the void" by Oracle Emissary, in the Effect Index | DMT | near black with faint grain | sharp shards streaming outward from a dark oval, with coloured fringes; the brightest twentieth at 84 | 0.25 to 0.45 heights a second, a swell about every 7 seconds |
| "Geometric Spaces" by Stas Constantine, in the Effect Index | a dissociative | black | grey and slate slabs and pillars with grooves, one colour; the brightest twentieth at 44 | a steady glide forward, no pulsing |
| A closed-eye replication by Stas Constantine, in the Effect Index | a deliriant | grainy brown-grey | this row describes another work of the same maker, with the eyes open (found on 2026-12-24): a dim room with smoke surging in from the borders, faint figures and faces, scrolling page text, pale spiders. The closed-eye one has brown smoky texture, comic lettering, a moving skeleton and a web page | the smoke surges about every 3 seconds; no flashing |
| A closed-eye replication by a second maker | a deliriant | the lids close from top and bottom over half a second or more | a collage of screens, text and game scenes | flashes at up to 8.5 times a second |

The two deliriant clips are credited in words and not linked (the rule in `CLAUDE.md`, "No deliriant is named").

**Spells.** The clips that frame closed eyes with an open scene keep the eyes shut for 16, 38 and 123 seconds. Reference
video 5 cuts to closed eyes or black for 3 to 12 seconds between open stretches of 10 to 30. Three ways in are seen: lids
that close from top and bottom, a quick fade into an afterimage of the scene, and a cross-fade or cut onto dark grain.

**What this changes for sensorium.** Each draft's `closed` list is a guess from these rows (2026-12-06). What the built
effects cannot draw, by the reply's own list: slabs and corridors in three dimensions, the afterimage of the scene as the
eyes shut, and a red cast from light through the lids (not built yet). The ketamine draft's list stands a grey tunnel in
for the slabs.

## More of Symmetric Vision's replications

Found and described by a second model (`docs/exchange/046-more-symmetric-vision-replications.reply.md`, parts A and B,
2026-12-06), after the owner called this maker's videos the best psychedelic replications they can find. Nobody here has
watched them: every line below is that model's reading and a proposal, not a measurement. Nothing of the maker's is
committed. The reply's part A lists about seventy replications not on record before, with each one's address, length,
substance and level in the video's own words and scene, out of some 290 uploads on the maker's channel; it could not
reach the maker's Instagram or the paid pages. The maker's own account of the method, from a tutorial's description:
three layers over real footage, drifting, colour shifting and geometric patterns, set by trial with masks and blend
modes.

The six looked at closely:

| Video | In its own words | Scene | Colour, by the description | What is drawn, and its pace |
|---|---|---|---|---|
| <https://www.youtube.com/watch?v=urw0MFQU_es> (1:07) | "Psilo", a fast come-up | A sunlit path through coastal grass, sea and sky | No surface changes hue; colours a little stronger | Slow liquid drifting and fine patterning in the grass and sand's own colours, on a 4 to 6 second breath; a soft-focus bloom every 22 seconds; the sky left clean |
| <https://www.youtube.com/watch?v=0-X-5XW_JN0> (1:47) | mushrooms, "very intense" | A seated view over a volcanic ridge | No broad change; coloured fringes round the outer quarter of the frame; a shimmer of coloured noise for 2 to 3 seconds three times | Engraved scrollwork and eye-like curves in the gravel's own browns, swelling from nearly nothing to strong relief every 3.5 to 4 seconds; the sky spared |
| <https://www.youtube.com/watch?v=lQiDpTHVyi4> (1:05) | "acid" | A path between walls of jungle leaves | Leaves stay green and the path brown; a plum tint swells in the shadows between leaves for 1.5 to 2 seconds every 6.5 | Spirals and curls locked to the leaves, blooming and melting back every 6.5 seconds, in time with sweeps in the sound |
| <https://www.youtube.com/watch?v=LbTOX7l0t1M> (1:51) | "1p-acid" | A hotel corridor | Walls, doors and carpet keep their colour; colour is only in thin part-clear lines, pastel pink, green, gold and violet | Line patterns laid on every wall, floor and ceiling in true perspective; door frames sway; the whole builds and clears every 37 seconds |
| <https://www.youtube.com/watch?v=xReo9iIYNvs> (1:31) | psychedelics, at night | Clouds lit by a full moon over a black tree line | Cloud, sky and trees stay grey, silver and black; rainbow halos hug the bright cloud rims; faint pastel ripples on cloud edges | An outward pull and smear of the outer clouds from the moon, swelling and easing over 46 seconds |
| <https://www.youtube.com/watch?v=phZbEyG_itw> (0:12) | LSD with mushrooms, closed eyes | Black | Free of any scene: neon dots that change colour every 2 seconds on silver-white lines over pure black | Eight-fold feathered ribs round a dark centre, streaming outward |

What this says for the page's drafts, as that model reads it. With open eyes the scene's surfaces keep their hue in
all five videos, which agrees with the owner's word of the same day. Colour the scene does not hold comes in four
narrow ways only: fringes near the frame's edge and round bright rims, thin part-clear lines of pattern (LSD), a tint
that swells and fades in the shadows, and a burst of coloured noise for two or three seconds. The patterns of the two
psilocybin videos are in the ground's own colour, like engraving. Everything breathes: patterns swell and fade every
3.5 to 6.5 seconds, and three of the five build and clear over 22 to 46 seconds. The sky is left clean in each. Behind
closed eyes any colour is used, on black. Request 046's part C puts the drafts beside these, and request 047 asks about
the videos that touch questions open here.

## What three outside searches found

On 2026-12-06 the owner put the prompts of `docs/exchange/outside-search-prompts.md` to three outside models and
handed their answers on. The answers, cleaned of what the repository may not hold, are in
`docs/research/outside-searches/`. Each is a list of addresses and a model's reading. One model, a separate chat with
no way into the repository, says it watched and heard twelve works from their copies on Effect Index; the other two
read pages and comments and played nothing. Nobody here has watched or heard any of it. Everything below is
described by those models, and the main session's reading of it is a proposal.

**The makers found.** Beside Symmetric Vision: Phosform (also credited as Woodfield), LOKA, Oracle Emissary,
AndrewSet420, Stas Constantine, FEETMAN100, No_Resort_5697 (DMT, with sound), Hypnagogist, Bear From Void, and
Hyperactive_Filly and EmEx for sound alone. Effect Index's replication pages hold a copy of most of their work. The
search of X found little beyond Symmetric Vision's own account.

**The owner's colour rule, tested.** The owner's word of 2026-12-06 is that psychedelics make a colour stronger and
do not change it. The three answers agree for open eyes at the low and middle levels, and qualify it at the top:

| What | Where it is seen | Standing |
|---|---|---|
| No real surface changes hue: grass stays green, wood brown, the sky its own colour | all eleven open-eye videos the watching model saw, by seven makers | described |
| Stronger colour and contrast and nothing else | Phosform's LSD come-up; LOKA's "heaven on earth" | described |
| Colour the scene does not hold, as thin fringes on bright edges | four works, among them the "low dose" psilocybin piece | described |
| Colour the scene does not hold, as flecks woven into dark cracks and into the patterns | Phosform's "LSD Trip in Nature"; Oracle Emissary's piece, both at stronger levels | described |
| A surface's hue cycling | Effect Index lists colour shifting as an effect of its own; viewers of two strong LSD pieces say it matches them | described, by reports |
| Colours weaker, dimmer, with a dirty tint in the shadows | every dissociative and deliriant work watched | described |

The drafts stand with this: the psilocybin and LSD drafts keep each colour's hue, and the ketamine and deliriant
drafts lose colour. What is open is whether the top of the LSD slider should let a surface's hue cycle a little. The
owner's eye says no, and two viewers' comments say yes. Nothing is changed for it.

**What the works called best share,** by the watching model's reading and by the judges of a replication contest that
two answers cite:

- Effects are held to textured surfaces (grass, bark, wood grain, brick, rock) and leave the sky, smooth planes and
  bodies alone.
- They build while the view rests on one spot and fall part of the way back at a blink or a move of the view.
- The swells of the picture and the changes of the sound share one rise and fall, and the rhythm is uneven.
- The scene's own sound is changed (water, birds, a hum, breathing). Music laid over the top is not counted as
  accurate.
- Each class has its own means: no patterns of the psychedelic kind in a dissociative or a deliriant work.

**What viewers say replications get wrong,** most often first: too strong for the level named; too fast; layers that
move with no tie to one another; one class's look used for another; sound that is too high, too "digital" or laid
on top; and no change at the moment the eyes open.

**Sound.** For the way into DMT the best-attested sound is a rising high tone or buzz (by one answer's account, not looked up here, ringing is named in 583 of
3,778 written reports in one content analysis; no source gives a pitch that all agree on). For ketamine one listener
says the clip's own sound turned into a distorted loop is nearer than ringing, and three case reports have a
scanner's noise heard as music and voices. For deliriants the commenters ask for speech-like sounds over industrial
ones, faint whispers, sounds that pass for real ones, and a heartbeat. The watching model measured a throb of 3.5 to
4.5 a second in one nitrous oxide work.

**What follows here.** Request 048 asks the second model to put the most useful of these beside the drafts. For
orders after the weekly reset: a view that builds at rest and falls back at a blink or a move (it joins the owner's
pick that effects follow the camera's motion); one shared swell for picture and sound (it joins the pick that effects
follow the sound); a rising tone on the way into DMT, under the loudness guard; a trial of
`auditory-misinterpretation` in the ketamine draft; and for the rating page, a question for each of colour, motion,
strength and sound, and a guess of the level with its name hidden. Eight sounds marked CC0 on Freesound (murmurs,
talk through a wall, knocks) are listed in the answer; using sound made by others needs the policies read again
first, and none is used.

## How the references' pictures follow their sound

Described by a second model that watched and listened (`docs/exchange/042-how-the-pictures-follow-the-sound.reply.md`,
2026-12-06). Every figure is its reading of one minute of each clip, not checked by anyone here. Videos 23 and the two
DMT replications carry music or made sound; the rest change the scene's own sound.

| Clip | Does the picture follow the sound | What follows what | How late, and how it falls |
|---|---|---|---|
| Video 23 (psilocybin, a walk) | Yes | A blur along lines from the centre over the outer 60 to 70 percent of the frame, a small zoom outward (0.02 to 0.04) and brief coloured fringes follow bird calls: sudden starts and loudness between 0.6 and 4.5 kHz. Saturation and brightness do not follow | Peaks 0.33 to 0.42 s after the sound, rises in 0.3 to 0.7 s, falls over 0.6 to 1.8 s |
| The first Symmetric Vision DMT replication | Yes | Whole-frame brightness, streaking and the contrast of the mesh on the bark follow the level and low throbs every 1.5 to 2 s; the mesh of the come-up follows a rising high whine (2 to 4 kHz) | 0.10 to 0.35 s late, rises in 0.15 to 0.35 s, falls over 0.4 to 0.9 s |
| The second, longer one | Yes, closely | Saturation follows the low band (under 350 Hz); the palette snaps and the pods swell on voice-like swoops between 0.6 and 1.5 kHz; the frame whites out on full chords. The wheel's turn and the flow of dots keep their own pace | Saturation 0.10 s late; white-outs 0.27 to 0.37 s late, rising in 0.2 to 0.4 s and falling over 0.8 to 1.5 s |
| Video 8 (LSD, a ridge walk) | No | Only a shared slow swell over 10 to 25 s of the sound's hollow shimmer and the patterns on the stones | none |
| Video 9 (a dissociative, a loft) | No | Nothing: the doubled window and the hum run apart | none |
| Video 12 (a deliriant, a hall) | No | Only a shared slow arc over 12 to 20 s from a brighter hall with a louder low drone to gloom; the voices move nothing | none |
| Video 14 (LSD, a park) | No | Nothing: the hue wheel (a turn in 45 to 55 s) and the sideways wave (4 to 6 s) keep fixed rates under a pad with no beat | none |

What the reply says of the drafts' own `hears` (suggestions, not taken yet): the DMT draft's colour-shifting is already
at the top of its range at intensity 1, so what it hears cannot show; neither LSD reference snaps its colour on a sudden
sound, as the LSD draft does; the psilocybin draft's drifting hears the level, which outdoors is footsteps and wind,
where video 23 answers the high part and sudden starts.

What a profile cannot say today (`docs/PROFILES.md`, "Hearing the sound"; not built yet): a fall slower than the rise,
an answer that waits a tenth to a third of a second, a middle band (0.6 to 2.5 kHz), a slow level over 5 to 15 seconds,
a floor under which quiet sound moves nothing, and an answer kept to the outer part of the frame.

## What written sources say of the way into the top of DMT

Read by a second model (`docs/exchange/043-the-dmt-passage-and-what-two-drafts-lack.reply.md`, part A, 2026-12-06). The
figures of the largest study were then checked against the paper's own text by the main session's reader. The rest is
the second model's reading, not checked here. These are counts of what people wrote or said, not measurements of
anything seen.

| What | How often, and where it is said |
|---|---|
| A tunnel or a tunnel-like structure | 390 of 3,778 written reports, 10.3 percent (Lawrence, Carhart-Harris, Griffiths and Timmermann 2022, *Scientific Reports*, [PMC9130218](https://pmc.ncbi.nlm.nih.gov/articles/PMC9130218/), table 6; checked). In 36 interviews, 7 at the start and 10 during the main part (Michael, Luke and Robinson 2021 and 2025, [PMC8716686](https://pmc.ncbi.nlm.nih.gov/articles/PMC8716686/); not checked) |
| What such a tunnel is like | Made of fast-changing, interlocking geometry, lasting about 10 to 20 seconds, and ending suddenly ([PsychonautWiki, DMT](https://psychonautwiki.org/wiki/DMT); not checked). Colourful, curved or angular, and unlike the dark tube leading to a light of near-death accounts (Michael and others; not checked) |
| Other ways in, which are more common | Fractals or geometric shapes in 1,218 reports (32.2 percent), another or a higher dimension in 952 (25.2 percent), rooms in 582 (15.4 percent), a "waiting room" in 105 (2.8 percent), a void in 233 (6.2 percent), a veil or curtain lifting or falling in 26 (0.7 percent) (Lawrence and others, tables 3 and 6; checked). The second model gave the first as 1,231, which is the paper's wider row "fractals, shapes or patterns" |
| A sound as it begins | A ringing kind of sound in 583 reports, 15.4 percent: ringing, buzzing, humming or vibrating in 474; static, crackling or popping in 69; a high tone in 40 (Lawrence and others, table 2; checked) |
| Beings | In 1,719 reports, 45.5 percent (Lawrence and others; checked) |
| Places at the top | Many kinds, none of them the rule: rooms, other dimensions, landscapes, outer space, machinery, old buildings, voids (Lawrence and others, table 6, and the interviews; the kinds' own counts are in the reply and not checked) |

What this means for the DMT draft (the main session's reading): a tunnel is one described way in and a minority one,
so it is right to build and wrong to make the only way. The Effect Index has no entry for a tunnel. Where a tunnel is
described its walls are geometry, which is what FX-48 builds (geometry's cells lying along walls made of the scene).
The way in should come to vary with the seed, as the top will (FX-49, not built yet).

## Clips that show a way into the top of DMT

Reply 043's part B (2026-12-06) is the second model's watch of five replications by five makers that show a passage
from a scene, or from a dark field, into a top. Its reply is
`docs/exchange/043-the-dmt-passage-and-what-two-drafts-lack.reply.md`. Standing: described and measured by a second
model, and not checked by the main session. Brightness is the mean of the picture's pixels from 0 to 255. Speed is how
fast the walls stream outward, in frame heights a second. None of the five is committed: each is linked.

| Clip | The passage | Its walls and cross-section | Speed | The far end | How it opens | Its sound |
| --- | --- | --- | --- | --- | --- | --- |
| Symmetric Vision, ["Changa (DMT) Breakthrough experiment v3"](https://www.youtube.com/watch?v=XirQ_P3PP_o) | 31 s from a woodland, 0:17 to 0:48; the round tunnel is 20 s of it | first a pinched mirrored corridor made of the scene's own colours, then a round six-spoked tunnel of beads, then dark coils | 0.22 to 0.31, growing to a peak of 0.56 and then slowing to near 0 | a bright pinhole of 0.06 to 0.14 of the height, widening to 0.22 as it slows | no flash: the coils widen and brighten at the sides | a high whine climbs 12 dB as the scene tears; a bass rumble comes under it; chirps arrive on the fastest second; the highs soften into a low hum on arrival |
| DMT Enlightenment, ["Most Realistic DMT Trip Simulation Yet!"](https://www.youtube.com/watch?v=Zbx1O9172Ss) | two: 30 s from a dark alley (1:05), and 11 s through an arched hall (2:36) | six-sided walls of fine green cells, then violet cells; the second is a hall of stone arches | 0.08 growing to 0.28, then 0.11 to 0.22; the hall 0.06 | a flat hexagon of 0.22 to 0.35; in the hall an arch that grows from 0.22 to over 0.85 | the last pillars slide past the edges | a low roar swells 8 dB as the tunnel blooms, then drops 12 dB into voices in a hall; a bass drone swells 10 dB on arrival |
| Loka, ["expand"](https://www.youtube.com/watch?v=RONAjJYB5bE) | 16 s of bright cells from a forest canopy (1:12), then 58 s of dark rings (1:29) | round: bright lace cells, then dotted rings in dark colours | 0.06, then 0.11 | a black hole of 0.3 to 0.42: the centre is darker than the walls | into black, and rings pulse out of the black | a roar rises 12 dB over 19 s; the mids and highs cut away as the bright dome falls into the dark tunnel |
| Amanite Studio, ["DMT breakthrough visuals - Entity encounter - POV trip 4k"](https://www.youtube.com/watch?v=1R5gMy-cVrk) | 18 s from rocks (0:57): 2 s of white, 6 s of columns, 8 s of square shaft; later a second, round, 8 s | a square shaft of golden beams; the second a round white mesh | 0.11 growing steadily to 0.53 | a square light growing from 0.06 to 0.45 | the light blooms over the frame | a roar builds to the white, cuts 6 dB, a beat runs through the shaft and drops out on arrival |
| Oracle Emissary, ["Into the void (DMT cev experiment)"](https://effectindex.com/replications/into-the-void-dmt-cev-experiment-ocb4br) | 7 s out of black, behind closed eyes | a round tunnel of fine fringed lines | a steady 0.06 | a soft dark oval of 0.2 to 0.28 | the oval fills with finer pattern | none: the clip is silent |

What the five share (the main session's reading, guessed from five clips):

- **The passage is long.** The core tunnels run 8 to 30 seconds. The DMT draft's passage (FX-48, with WB-47's slowed
  come-up) takes 5 seconds of a 10-second come-up.
- **The speed grows, then slows before the top.** Three of the four with a scene speed up through the tunnel, to about
  0.5 of the height a second at most, and two slow to near nothing before the far end opens.
- **The far end grows as the top nears,** from under a tenth of the height to a quarter or more. Four of five open with
  no flash.
- **The walls start as the scene.** The first clip's corridor is made of the woodland's own colours before any bead or
  cell appears, which is what FX-48 builds.
- **The sound leads.** In all four with sound a whine or a roar rises 8 to 12 dB into the passage, and something is
  taken away on arrival (the highs, the beat or the roar). No built sound effect can be tied to the passage yet
  (FX-49, not built yet).

## The published drafts beside the references: DMT and deliriants

Reply 043's part C is the second model's look at the published page's DMT and deliriant drafts over the page's test
video, at 0.6, 0.8, 1 and through the default course, and its listen to both drafts' sound over the quiet-room test
clip. It looked before "Close your eyes" was published. Standing: one model's opinion of what is lacking, which makes
proposals and is not evidence. The figures it gives of the drafts themselves can be measured, and are not yet.

| Draft | What it says the picture lacks | What it says the sound lacks | What it says no reference does |
| --- | --- | --- | --- |
| DMT | black behind the wheel and the being (the references' ground is 0 to 15 of 255, the draft's about 90 to 150); a being that reads as a figure in relief; fine streaming cells at the break in place of large flat hexagons at 0.6; a passage (FX-48 builds one); glowing beads in the wheel's pods | a low bed (it measured the draft 11.6 dB quieter than the room it started from); gliding voice-like tones and chimes; a swell at the break and at each change of place; the whine handed off after the break (it stays at full from 0.44 to 1); a swept comb and circling on the way up, which `auditory-distortion` and `orbit` can do | large white hexagons over the scene at 0.6; a striped olive ground behind the wheel; crackle through the whole top |
| Deliriants | figures and spiders that can be seen over a dark scene (it saw none in the forest video: `apparitions`' `dark` and `blur` hide them); pages and the drawn head (`projections` is drawn before the dimming and the haze); smoke along the whole top and sides; sudden large tears and blackouts; grain | distant muffled murmurs (it calls the voices too loud, close and clear); a low drone; bursts of roaring static in place of clicks; the room's sound heard as speech (`auditory-misinterpretation`, built and unused); a waver or a dip with each jolt or blink | almost nothing to see on a dark outdoor scene but a faint grid at the bottom and a smudge in one corner |

Notes from the main session:

- The deliriant draft was tuned on a lit room, where its figures and pages show. That they vanish over the dark forest
  video is a fault that can be measured, and DR-11 takes it.
- It calls the deliriant voices "whole clear English phrases". A voice is a run of grains of 60 to 150 ms
  (`docs/SOUND.md`), shorter than a word, and the owner has heard these voices and said they are good. Its figures for
  the voices are not taken. Request 044 tells it to leave them.
- What a profile's figures can mend goes to request 044, which hands back changed copies for the owner to see and hear.
  What needs new drawing goes to FX-49 (DMT) and DR-11 (deliriants).

## The sound at the top of DMT in three references

Reply 043's part D (2026-12-06) is the second model's listen to three replications at the top, with the level, the
share of low, middle and high bands and the strongest tones second by second
(`docs/exchange/043-the-dmt-passage-and-what-two-drafts-lack.reply.md`, part D, with each clip's address). Standing:
described and measured by a second model, not checked here.

| When | What it heard in all three |
| --- | --- |
| The ten seconds before the scene is gone | a thin tone that holds or climbs: about 1.7 kHz held in one clip, and climbing by 50 to 65 Hz a second in the other two (2.5 to 3.0 kHz, and 1.4 to 1.9 kHz) |
| The moment the scene is gone | the tone cuts out within a second or two; in one clip a low swell of about 9 dB covers it |
| At the top | a low drone or buzz near 52 to 58 Hz and 117 Hz, with swells of 6 to 13 dB when the top lights up; chimes, a hollow tone near 490 Hz or voice-like swoops between the swells |
| A change of place or being | the sound changes on every one: a new layer comes in or one drops out as the picture changes |

What the main session takes from it: FX-49's sound is to be tied to the passage and to each visit (a tone that climbs
and cuts at the break, a low bed at the top, a change of layer on each visit). None of that is built yet.

## The second model's own tuning of the five drafts (reply 044, parts A and B)

Reply 044 (2026-12-06, `docs/exchange/044-tune-and-design-the-five-drafts.reply.md`) is the second model's tuning of
the five drafts by ear and eye, on its branch `gm-044` (`docs/drafts/gm-044/` there, made from `main` at c19fb5c,
before the DMT draft's tunnel). Standing: one model's judgment, a proposal and not evidence. Nothing of it is on the
page. The owner hears and sees each change as a clip before any is kept: its clips are on the owner's computer, in
`out/gm-044/` of the checkout there, each with its flash count in the reply (both DMT clips are over the limit).

| Draft | Part A: what it changed in the sound | Part B: what follows the sound |
| --- | --- | --- |
| DMT | a swept comb and circling in the come-up, the whine made to peak and step back, less dry crackle, a rounder drone, and the level at the top raised (it measured the draft 21 dB under the input at 1) | its bindings retuned: the colour shift, the brightness, and the geometry's shine and glow (the glow now follows low sounds too) |
| Deliriants | a low room drone, the clip's own sound misheard as speech (`auditory-misinterpretation`), a little pitch unease, softer crackle | none, by its choice: the references show no tie of picture to sound |
| Ketamine | a warmer, higher drone, slow circling, a slower pulse (it measured the draft 10.6 dB under the input at 1) | none, by its choice |
| LSD | the comb and echoes no longer drop on every bird call, a breathing pulse, more circling and clarity | fringes follow high sounds; the colour shift follows the level smoothly and no longer jumps on sudden sounds |
| Psilocybin | echoes and waver kept through bird calls, a warmer and deeper room than LSD's, slow circling | fringes, drifting and the stepped copies' reach follow high sounds |

Parts C (the pictures) and D (designs for what figures cannot do) are owed.

## The second model's look at each draft's picture, and its designs (reply 044, parts C and D)

Proposed by a second model from its own watching of its own clips (`docs/exchange/044-tune-and-design-the-five-drafts.reply.md`).
Its changed profiles are on the branch `gm-044` (`docs/drafts/gm-044/`), made from `main` before the tunnel, the places at
the top and DR-11. Its clips are on the owner's computer in `out/gm-044/`. Nothing of it is on the page, and its judgment
is a proposal, not evidence.

| Draft | What it says the picture lacks or does that no reference does | What it changed in its own copy |
|---|---|---|
| DMT | No true black behind the wheel and the being; large cream cells at 0.6; behind the eyelids the view stays near black for two seconds (`closed`'s `arrive` of 3) | Finer cells that arrive less piecemeal, a slower `restyle`, a darker and harder top, `arrive` 1.1 and a brighter closed wheel. Its clip is still over the flash limit (4.5 a second, in the being's stay) |
| Deliriants | Pages and figures hidden under the dimming and haze; a row of wire frames along the bottom | `projections` moved after the dimming, firmer pages, fewer frames, sharper and paler figures, patchy grain; the room's sound muffled while the eyes are shut |
| Ketamine | A hard black keyhole where the first reference has a milky distance; tree trunks cut into steps; too little colour lost late; a bright six-spoked target behind the eyelids | A softer and nearer window, calmer slices, greyness to 0.42, faint tracers, a dim four-walled void behind the eyelids, the scene's sound further away while the eyes are shut |
| LSD | Thick red and cyan doubles on upright trunks near the centre; rubbery trunks; neon patches in dark bark | In a separate file (`lsd-draft-picture.json`): a smaller colour fringe kept to the edges, finer drifting, less vividness, finer patterning |
| Psilocybin | An overcast sky turned lime green; the centre blurred to paint | In a separate file (`psilocybin-draft-picture.json`): `colour-shifting` spares the highlights, less liquidation, stronger outer rays, an earlier border maze |

Its five designs for what tuning cannot reach, each with parameters and tests in the reply (all guessed, none built):

1. **Ways in and places at the top of DMT, picked by the seed.** Three ways in (a takeover by rosettes, a golden-white veil
   that parts, a tunnel of rings or beams) and five places (the wheel and being on true black, ribbed arches with rows of
   beads, a curved checkerboard room, a fine gold lattice on black, folded ribbons in black space), each with its sound.
   It also asks for a cap on how fast `geometry` may swing. The project warns of flashing and does not cap it
   (`CLAUDE.md`), so that part is not taken.
2. **Two deliriant effects.** Things misread at the edge of sight
   ([peripheral information misinterpretation](https://effectindex.com/effects/peripheral-information-misinterpretation)):
   a dark shape already in the scene, near the frame's edge, bends toward a figure or a spider and snaps back when the
   view turns to it. And objects that have changed when the eyes open again
   ([object alteration](https://effectindex.com/effects/object-alteration)): a patch of the scene tilts or stretches a
   little only while the eyes are shut.
3. **Ketamine behind the eyelids:** a slow glide between dark carved slabs and pillars in fog, drawn by marching rays,
   never bright and never pulsing.
4. **A sound of continuous static and of a rising rush,** which `tinnitus`'s clicks cannot make: bursts of radio static
   for the deliriant draft, a climbing wind and voice-like sweeps for DMT.
5. **A slower, later answer to the sound** for effects that follow it: a lag, a slower fall than rise, a middle band
   where birdsong lives, and a floor under which quiet wind moves nothing.

## Effects while the camera moves, and with depth (reply 051)

Reply 051 (2026-12-07, `docs/exchange/051-effects-and-the-moving-camera.reply.md`) is the second model's watching of
six works in which the camera moves while an effect is on screen: four psychedelic walks and gazes (LOKA's "heaven on
earth", a Phosform LSD come-up over a garden, and two Symmetric Vision works over moss and over stone tiles), a
Symmetric Vision walk down a volcano, and a deliriant walk down a hallway. Its figures are by eye from the clips, in
parts of the frame's width or height. Standing: described, by one model; its proposals are a proposal and not
evidence.

What it saw (part A, motion):

- **Patterns on surfaces stick to them.** On slow hand-held sway, tilts and walks, engraved patterns, textures that
  repeat, lattices, droops and breathing warps slip less than 0.01 to 0.02 of the width against the surface over
  stretches of 2 to 8 seconds. In the deliriant hallway every thing seen (a figure on the far door, a reaching hand at
  the door frame, insects on the panels, a face in the wood) sticks to its surface the same way.
- **On a fast move they dim or go, and come back when the camera settles.** Curls dimmed by 60 to 80 percent on pans
  of about 0.24 to 0.5 widths a second; droops stopped outright on pans of 0.3 widths a second and more and grew back
  on the new surface; a floor lattice dimmed by 30 to 55 percent on tilts of about 0.1 heights a second and sharpened
  again at rest.
- **What belongs to the eye stays on the screen:** colour and contrast, a dark border, a peripheral radial smear (which
  rose while the camera moved and cleared at rest), a rainbow shimmer at the edges, and brief mirrorings about the
  frame's middle.
- **In the hallway things fade as the camera nears them:** the figure on the door fades out over about a second as the
  walk closes in, and so do some of the insects.

What it saw (part B, depth):

- **Patterns are smaller on far ground,** 2.5 to 4 times smaller than on near ground: on a gravel plateau 0.08 to 0.11 of
  the height near the boots, 0.04 to 0.06 mid-plateau and 0.02 to 0.03 at the far lip.
- **They lie in the surface's plane,** foreshortened on a floor that recedes, and not square to the screen.
- **Nearer things hide them:** boots, shoes, trunks, posts, a passing car and a door frame cover the pattern behind
  them, and carry none of it.
- **Near things move faster than far ones** on a walk forward: in the hallway the door frame and the hand at it grew by
  about 100 percent while the far door grew by about 24.

What it saw in our drafts (part C): the psilocybin and LSD drafts from `main` at 8e2b31e, at 0.7, over 20 seconds of a
public-domain drone clip that flies sideways and forward over a burnt slope. Flash counts: 0.5 and 1.0 for a quarter of
a window, within the limit; sound within the levelled input's caps.

| Effect | What it does over the moving camera, by the reply |
| --- | --- |
| `symmetrical-texture-repetition` | stays on the screen: trunks and rocks slide through fixed cells, so the mirrored stars churn inside them |
| `environmental-patterning` | its contours follow edges, but its ripple field stays on the screen; in the LSD draft (ceiling 0.835) it ripples over the overcast sky for all 20 seconds |
| `drifting` | stays on the screen: trunks snake as they pass through fixed waves, like a view through wavy glass |
| `texture-liquidation` | follows the picture, since it is worked out from each frame |
| `stepped-copies`, `chromatic-aberration` | stay on the screen, at one strength whether the camera moves or not |
| `tracers` | trail moving edges, as they should |
| `colour-shifting` | its broad patches of hue stay on the screen while the slope slides under them, which no reference shows |

Its proposals (part D), kept apart: make `symmetrical-texture-repetition` (first), `drifting`, `environmental-patterning`
and the deliriant draft's things stick to the scene; let the surface effects dim on a fast move and come back at rest
(beside FX-51); keep colour, contrast, the dark edge, blur, noise, fringes and stepped copies on the screen, with the
stepped copies rising while the camera moves; make `colour-shifting` whole-frame or subtle; make patterns and things
smaller with depth; and fade a thing as the camera nears it. What it says no draft can do today: foreshortening on a
receding floor, hiding behind nearer things, near and far moving at different speeds, a fade on approach, a smear that
rises with motion, and keeping the sky clear while the horizon tilts.

What this says for sensorium, by the main session: it bears out the owner's pick (effects stick to the scene, first in
motion and then in depth) and gives the order its figures: stick on a slow move, dim on a fast one, come back at rest.
`lib/follow.js` follows one shift of the whole picture (FX-45). That is enough for pans, tilts and sway, but not for a walk
forward, where near and far move apart.

## A depth trial, and video 1's trails, copies and later warps (reply 052)

Reply 052 (2026-12-07, `docs/exchange/052-depth-trial-and-the-first-references-trails.reply.md`) is the second model's
trial of three depth models on the owner's computer (part A) and its measures of video 1's trails, the ketamine state's
doubled copies and each state's warps after its first 15 seconds (part B). Its sheet of the five scenes of
`tools/scenes.py` with each model's depth is `docs/exchange/052/depth-trial.jpg` (103,659 bytes; the scenes are the
project's own test pictures, and the depth maps are the models' output). No model file or runtime was committed.
Standing: measured, by one model on one machine; its proposal is a proposal and not evidence.

What it measured (part A, depth):

| Model | Licence | Smallest file | On the graphics card, in Chrome | On one processor thread, in Chrome | Where it is right and wrong |
| --- | --- | --- | --- | --- | --- |
| Depth Anything V2 Small | Apache-2.0 (the Base and Large models are not: CC-BY-NC) | 19.13 MB (`q4f16`); 49.64 MB at `fp16` | 10.7 ms a frame at 252 px and 21.7 ms at 518 px (`fp16`); 13.4 and 30.3 ms (`q4f16`) | about 0.36 to 0.70 s a frame at 252 px | picks out thin trunks, the room's table and its four legs, and keeps its depth on the dusk and night scenes; the steadiest from frame to frame |
| Intel DPT-SwinV2-Tiny-256 | MIT | 165 MB (no smaller file offered) | not tried in the browser | not tried in the browser | sees the room's table with softer edges; blurs most thin trunks |
| MiDaS v2.1 Small | MIT | 66.76 MB | 177 ms a frame at 256 px | 291 ms a frame | misses the table, puts the bright window nearer than the wall, erases thin trunks, and is the noisiest from frame to frame |

- The runtime is ONNX Runtime Web 1.31.1 (MIT): 14.93 MB for the processor alone, or 29.64 MB with the graphics card's
  path. It ran from local files with no request to another site, on one thread, so the page would need no change to how
  GitHub Pages serves it.
- The `q8` file of Depth Anything falls back to the processor on the graphics card's path and is about 50 times slower:
  not that one.
- Its proposal: a depth of no weight by default (lower in the frame is nearer, and a mask over a bright sky), with Depth
  Anything V2 Small at `q4f16` as a choice a visitor makes, at 252 px while playing and 518 px for a saved video. The
  two together are a download of about 37 to 49 MB, which runs at playing speed only with a graphics card the browser
  can use (WebGPU).

What it measured (part B, video 1, <https://youtu.be/vHluVgSyNK8>, Symmetric Vision), in parts of the frame's height:

- **Trails.** The lysergamide, mescaline and DMT states show none. Psilocybin shows 4 to 6 stepped copies round the
  outer 30 percent of the frame, 0.012 to 0.022 apart and reaching 0.06 to 0.11 at the corners, each 20 to 30 percent
  fainter than the one inside it, swelling on a 3 to 4 second cycle (88 to 96 s). Ketamine shows 2 or 3 soft copies in
  swells of 0.8 to 1.5 seconds, then a held double picture for about 7 seconds. The deliriant state shows a radial smear
  of 0.03 to 0.07 at the borders in bursts of 1.5 to 4.5 seconds, fading all at once. The alcohol state shows 1 or 2
  blurred copies behind each roll of the view.
- **The ketamine state's copies are not one shift.** They spread outward from near the middle: 0.015 to 0.03 near the
  middle's gap of sky and 0.04 to 0.07 at the left and right edges, mostly sideways. They come in swells with a
  breathing zoom and narrow the gap of sky from 0.11 to 0.03 to 0.05. That is why reply 047's search for one steady
  offset found none.
- **Warps after the first 15 seconds,** against the unaltered opening (0.008 a second in the middle and at the edges):
  the lysergamide state moves its edges 47 percent faster and its middle only late; psilocybin moves its edges 61
  percent faster and leaves its middle still until the maze; mescaline and ketamine move the middle too, ketamine more
  in the middle than at the edges; the deliriant state moves its edges and barely its middle; DMT barely moves anything
  and changes the picture by redrawing it in place.

What this says for sensorium, by the main session:

- **Depth.** Depth Anything V2 Small is the one worth having, and its licence allows it. A model file and a runtime made
  by others would be the first such thing under `web/`, about 37 to 49 MB, and that is a new kind of thing to read the
  policies for. It is the owner's call. The depth of no weight costs nothing and needs nobody's permission, so it comes
  first, with the effects that follow the camera (the owner's pick of 2026-12-06).
- **Trails.** The psilocybin draft's stepped copies were built to video 1 already (replies 018 and 021); this bears them
  out. The ketamine draft's stepped copies are bands with one shift, and video 1's are a radial spread that widens
  outward and swells with a zoom: a candidate for the ketamine draft beside reply 047's proposal, which waits on the
  owner. The deliriant draft has no radial smear in bursts: a candidate.
- **Warps.** Video 1's DMT state barely moves and redraws in place; the DMT draft's drifting, from 0.3 of its slider,
  is to be measured against that. Ketamine's middle moving more than its edges is a candidate for the ketamine draft's
  warp. The drafts' own figures on the same scale are not measured yet.

## The five drafts' warps and trails on video 1's scale (reply 053)

Reply 053 (2026-12-07, `docs/exchange/053-the-drafts-warps-and-trails-on-video-1s-scale.reply.md`) measures the five
drafts of `main` at 5ff055f the way reply 052 part B measured video 1: the `forest` still of `tools/scenes.py` held for
30 seconds, each draft at 0.5, 0.75 and 1 through `tools/page_clip.mjs`, optical flow over the last 15 seconds with the
blinks left out. Its sheet, an open frame and a map of the mean speed for each draft at 1, is
`docs/exchange/053/drafts-warps-at-1.jpg` (245,354 bytes, drawn from the project's own still). Standing: measured, by one
model on one machine, over a still (so no trail can show behind a moving thing); its proposals are guessed.

At 1, in parts of the frame's height (patch: the width of a moving patch; distance: how far the 98th percentile point
moves in a second):

| Draft | Patch | Distance in a second | Middle and edges | Trails and copies | Video 1's state |
| --- | --- | --- | --- | --- | --- |
| Psilocybin | 0.09 | 0.012 | the middle moves a little more than the edges | 5 radial copies, 0.016 to 0.018 apart, reaching 0.08 to 0.09, outermost fading first, a 4.3 s swell | patch 0.34, distance 0.039, the middle still and the edges swelling; 4 to 6 copies like the draft's |
| LSD | 0.09 | 0.022 | the edges about twice the middle | none | patch 0.22, distance 0.027, the edges 1.5 times the middle, a slow breathing zoom; no trails |
| DMT | 0.58 | 0.30 | the hub streams outward, 23 percent a second of zoom and 9 to 12 degrees a second of turn (the top) | none | patch 0.27, distance 0.023: the scene redrawn in place. At 0.5 the draft is beside it (patch 0.07, distance 0.009) |
| Ketamine | 0.53 | 0.051 | the middle strong, the outer 18 percent black (the window); 3.3 percent a second of zoom | at 0.5 none (the copies' curves are 0 there); at 1, 3 soft copies near-vertical, 0.04 to 0.06 apart, never held | patch 0.44, distance 0.041, zoom 0.8 percent a second; 2 or 3 copies spreading outward, mostly sideways, then held 7 s |
| Deliriants | 0.09 | 0.029 (nearly all from one jolt) | calm between jolts | none | patch 0.39, distance 0.047, the edges moving; radial smear in bursts of 1.5 to 4.5 s |

Its page flash counts: every draft within the limit at 0.5, 0.75 and 1 but DMT at 1 (4.0 flashes a second in the worst
window, from 1.27 s), which it puts down to `geometry` changing its colours whole 2.5 times a second.

Its proposals (guessed, in the reply's section 3): wider and slower-to-the-middle drifting for psilocybin, LSD and the
deliriant draft (`size` near 0.32 to 0.38); ketamine's copies kept at 0.5, nearer video 1's reach at 1, and turned
sideways, with less zoom and a smaller black window; DMT's top slowed (`restyle` 1.4, `turn` and `tunnel` halved) and its
drifting at 0.5 lowered.

What this says for sensorium, by the main session:

- **Psilocybin and LSD.** The copies of psilocybin and the missing trails of LSD match. Both drafts' moving patches are a
  quarter to a half as wide as video 1's, and psilocybin's middle moves where video 1's holds still. The owner approved
  both pictures, so wider patches go to the owner as a side-by-side, not into the drafts.
- **Ketamine.** No copies at 0.5 and near-vertical copies at 1 differ from video 1's sideways spread; they join the
  ketamine copies order, which waits on the owner's choice of reply 047 D's side-by-side. The black window is the
  draft's own design (`visual-disconnection`), kept.
- **DMT.** The top is a breakthrough and video 1's DMT state is not, so the speeds are not compared like for like; the
  draft at 0.5 sits beside video 1's state. Nothing changes from this. The flash count at 1 stays warned of.
- **Deliriants.** The draft moves less than video 1's state and has no smear in bursts; the smear is the candidate
  already named (reply 052), and wider, edge-led drifting goes with it.

## Dreamed pictures beside the references

On 2026-12-02 the second model looked at everything the dreaming scripts have made so far and set it beside the
references. Its reply is `docs/exchange/017-dreamed-pictures-and-clips-beside-the-references.reply.md`. It
looked at the 40 stills of GP-03, the 15 clips of GP-05, the 12 of GP-06 and the 4 of GP-07 (`docs/reports/GP-03.md`
and the later reports), and at video 1's DMT state and video 7 for the comparisons. The clips are 8 seconds, or
14 for GP-07, at 24 frames a second, and the second model watched them at 2 frames a second.

Standing: sizes are parts of the frame's height and are "described by a second model", by eye. Mean differences
from the input picture (`MAD`, on a scale of 0 to 1), the shift in the picture's colourfulness (`d_chroma`), the
pan-compensated errors and the boil figures are "measured by a second model" from the files. How solid a
pattern is and which reference a dream is nearest to are by eye. Everything rests on one photograph, one piece
of footage and one seed (`docs/PROGRESS.json`), and nobody has rated any of it.

### The five networks, three layers each, no guide (GP-03)

| Network | Shallow to deep: what is drawn, and the reference it is nearest to |
|---|---|
| `dinov2-small` (trained without labels) | A raised lattice of branching ribs 0.08 to 0.16 across, with one colour-checker flaw (`block3`, 0.059, nearest to level 3); then a very faint diagonal hatch with a pastel sheen (`block7`, 0.058, nearest to level 1); then almost the photograph with blotchy colour along edges (`block11`, 0.054) |
| `googlenet-imagenet` | Dense small dark eye-spots 0.04 to 0.08 across with neon highlights (`inception3b`, 0.071, level 2 to 3); rounded dark honeycomb pockets 0.06 to 0.12 on the moss in its own colours (`inception4c`, 0.059, level 2); a faint mosaic of tiny tiles and arches in the shadows (`inception4e`, 0.054, level 1 to 2) |
| `resnet50-imagenet` | Glossy rainbow-fringed eye and feather medallions 0.10 to 0.20 over the whole scene (`layer2.3`, 0.079, level 3); animal faces 0.15 to 0.25 across replacing every mound (`layer3.3`, 0.065, no geometry reference); mostly intact with faint arches and lizard-like stripes (`layer4.1`, 0.051) |
| `resnet50-places` (trained on places) | Neon magenta and green spiral eddies and rings 0.08 to 0.18 (`layer2.3`, 0.101, level 3 and video 1's lysergamide state); fine comb-like terraces with rib spacing 0.02 to 0.04 (`layer3.3`, 0.072, level 2 to 3); terraced hedge rows 0.06 to 0.12 in natural colours, colourfulness shift -0.001 (`layer4.1`, 0.060, level 3) |
| `resnet50-robust` (at the default rate; much gentler at a quarter of it, 0.061 to 0.074) | Posterised neon ribbons and zebra stripes that wipe out the photograph (`layer2.3`, 0.214); oversized neon fins (`layer3.3`, 0.201); a sculpted topiary maze and blocky city with a colonnade (`layer4.1`, 0.163, level 3 but far too opaque) |

### The 24 guided dreams (GP-03)

The same photograph steered by a guide picture (cobweb, lattice, spiral or tunnel, in colour or grey) through the
first network's `inception3b` and `inception4c` and the robust network's `layer2.3` and `layer3.3`. The reply's
table has one row for each. In short:

| Network and layer | What the guide gives | Colour |
|---|---|---|
| `googlenet-imagenet` `inception4c` | Clean forms that lie along the moss ridges and hollows: honeycomb cells 0.06 to 0.10 across, multi-turn spirals 0.10 to 0.22, concentric cobweb medallions 0.25 to 0.45 across with ring spacing 0.02 to 0.04, nested tunnel rings 0.12 to 0.25. Between 45 and 75 percent solid (0.057 to 0.064) | Almost the surface's own. Colourfulness shift +0.004 to +0.014 |
| `googlenet-imagenet` `inception3b` | Finer and noisier: 0.04 to 0.10 across, breaking into noise in shadows, tunnel and cobweb weak. 35 to 65 percent solid (0.075 to 0.079) | Harsh neon red, magenta and cyan sparks. Shift +0.042 to +0.051 with colour guides, -0.018 to 0.000 with grey guides |
| `resnet50-robust` `layer2.3` | With a colour cobweb, lattice or tunnel guide, almost no shape (10 to 15 percent) and a broad magenta wash over shadows and path (shift +0.085 to +0.095). A colour spiral guide gives soft flowing lines 0.03 to 0.06 apart with the wash (+0.068). With a grey guide, smooth clay-like lobes 0.10 to 0.25 across (0.067 to 0.068) | The wash with colour guides, the surface's own with grey |
| `resnet50-robust` `layer3.3` | Fine cracked netting and ribs 0.02 to 0.08 across in dark hollows with a strong orange, magenta and cyan tint (shift +0.042 to +0.078). With a grey guide, large rounded pods and oval whorls 0.08 to 0.35 across (0.062 to 0.066) | The tint with colour guides, the surface's own with grey |

Where a pattern lies: the shapes that lie along the picture's forms are made of the surface's own material.

Five differences between the guided dreams and the references' levels 2 and 3, plainest first:

1. **No large single centre.** Tunnel and cobweb guides give several small circular centres across the hills,
   where video 7 shows one web or one rooted perspective grid (`17:14`, `24:22` and `27:15`).
2. **Harsh single-pixel colour sparks, or a flat magenta wash,** where video 7 has clean luminous colour bands
   along crisp line-work (`04:56` and `10:45`).
3. **No clean, thin, luminous line-work** of 0.004 to 0.015 across over intact surface grain. The dreams etch
   fuzzy grooves or build clay-like lobes, where video 7 and video 6 draw continuous scrollwork.
4. **Even tiling over every surface,** where video 7 keeps a pattern to one textured surface or to dark parts
   (and video 6 says dark areas first).
5. **Colour travels further than shape in the robust network,** and the first network's `inception4c` fixes the
   size of a cell by its own reach and does not shrink it toward the distance as the references' do.

The three dreams the second model would carry on with, and what to change in each (its opinion):

| Dream | Why | Change |
|---|---|---|
| `inception4c` with the grey lattice guide | The cleanest natural-coloured surface pattern, nearest to level 2 and the start of level 3 | Cells nearer 0.04 to 0.06 across, 4 to 6 steps or a lower rate for level 2, and try `inception4b` for crisper edges |
| `inception4c` with the grey spiral guide | The cleanest spirals that follow the contours with no colour noise, nearest to video 1's mescaline state and video 6's painted whorls | A finer guide or `inception4b` to mix scales, and weaker over bright highlights and bare path |
| `inception4c` with the colour cobweb guide | The only guided dream with real nested concentric webs over mounds | A grey cobweb guide to strip the pink and cyan blotches, 30 to 45 percent solid for level 2, tighter rings |

### Clips carried along the picture's movement (GP-05)

Fifteen clips, each at most 1.5 flashes a second in its worst block and none over in the whole frame, measured. In
the seven clips of a steady pan to the left (1.333 pixels a frame at 384 by 216), the second model measured, in
windows of 3 frames, how well the dream's change to the picture follows the surface (`surf_err`) against how well
it stays on the screen (`scr_err`). A ratio over 1.5 is strong locking to the surface.

| Clip | Ratio of screen error to surface error | What is seen |
|---|---|---|
| `pan-spiral` | 1.97 | The best lock. Each spiral rides its mossy bump and barely changes in 3 to 5 seconds |
| `pan-lattice-swell` | 1.95 | The same hexagons as `pan-lattice`, fading up to a peak at 4 s and out by 8 s |
| `pan-cobweb` | 1.89 | Large web hubs glide with their mounds and drift only softly inside, over 3 to 5 seconds |
| `pan-lattice` | 1.74 | Hexagons move steadily with the moss and path. A cluster of 5 or 6 keeps its walls for 4 seconds |
| `pan-places` | 1.73 | Terraced ribs follow the slopes, and the finer ribs in dark hollows reorganise every 1.5 to 2.5 s |
| `pan-plain` (no guide) | 1.67 | Dark curled scrollwork in the shaded hollow moves with the moss and rearranges every 1.5 to 2.5 s |
| `pan-lattice-alone` (`--no-carry`) | 1.27 | Cells follow the moss only roughly, and pop, jitter and are replaced with red and green flecks every 0.25 to 0.5 s |

Boiling, from the 1-frame difference after the pan is taken out (the input's own is 0.0285): the carried clips
are at 0.032 to 0.038 (`pan-lattice-swell` 0.0316, `pan-lattice` 0.0364, `pan-spiral` 0.0366, `pan-cobweb`
0.0368, `pan-plain` 0.0373, `pan-places` 0.0377), which is about +0.008 over the input. `pan-lattice-alone` is
0.0623, which is more than four times the carried lattice's excess. The carried clips look like wallpaper on the
moss with a soft crawl in the darkest hollows and at the right edge where new picture comes in.

The swell clips fade a finished lattice in and out by flat opacity over 8 seconds. The second model notes that
this is not how video 7's mossy log (about 9 to 10 seconds a swell) and woodland path (5 to 6 seconds) change:
there the curls and arches grow into relief out of the surface and melt back. The size, depth and relief of the
dream stay the same as it fades.

The footage clips (`footage-*`) beside video 1's lysergamide and psilocybin states:

- **What the footage clips have that those two states lack:** surface-mapped redrawing of the bushes as
  hexagons 0.14 to 0.20, webs 0.40 to 0.70 or spirals 0.14 to 0.25 across, kept on the moving bushes and sparing
  the sky gap and the path. `footage-spiral` is nearer to video 1's mescaline state than to these two.
- **What those two states have that the footage clips lack:** flowing liquid eddies that swell every 2 seconds,
  a radial stretch and stepped rays over the outer 0.35 to 0.40 of the frame, a calm middle window ringed by
  stronger outer distortion, red-orange and cyan-blue colour fringes along corners and rays, and a pattern that
  builds, winds or creeps in from the borders. The footage clips tile both banks evenly up to the path's edge,
  at one size and strength.

The unsteered `footage-plain` draws a small dog's head on the path around 3.5 to 7.5 seconds and arches in the
treetops, which video 1's two states do not have.

### Eyes and veins (GP-06)

Twelve clips. Their worst block makes 1.5 to 2.0 flashes a second, and the whole frame none, measured.

- **Video 1's DMT state against `footage-eyes` and `footage-eyes-veins`:** `footage-eyes` (channels 13 and 98)
  places dozens of round peacock-like eyes 0.04 to 0.07 across, evenly over both banks of bushes from the first
  frame, with no veins and no stages. `footage-eyes-veins` (channels 13, 98 and 130) is a failure on woodland:
  channel 130 overpowers the other two and redraws every bush as an illustrated branching tree, with neither
  eyes nor coloured veins. The coarse light and colour are kept in both, more literally than the DMT state, which
  shifts toward rose, orange-gold and violet.
- **Eyes stay where they formed.** In `footage-eyes` each eye stays anchored on the moving bushes, though its
  inside does not morph. On the mossy photograph `pan-eyes` and `pan-eyes-veins` look nearly the same (channel
  130 does not take over there), with a ratio of screen error to surface error of 1.80 for both, measured. The
  `pan-veins` clip alone draws fine vertical hair and fibre (ratio 1.50).
- **Nearest to level 2** (cells 0.04 to 0.12 across and 25 to 55 percent solid, `docs/REFERENCES.md`, video 7):

| Control | Setting nearest | What it gave |
|---|---|---|
| Guide size | 112 pixels (`pan-lattice-112`) | Fine diamond cells 0.08 to 0.12 across, crisp and open. The 224-pixel guide gives 0.14 to 0.20, and the 448 gives loose loops 0.22 to 0.35 |
| Later steps | 2 to 4 | 2 steps: 25 to 40 percent solid (`res_MAD` 0.0258). 4 steps: 45 to 60 percent (0.0378). 8 steps: 70 to 85 percent with rainbow-rimmed cavities, which is level 3 (0.0544) |
| Layer | `inception4b` | Hexagons 0.10 to 0.15 across hugging the relief. `inception4c` gives 0.14 to 0.20, and `inception4d` gets looser and fuzzier (0.16 to 0.24) |

### Eyes that build over 12 seconds (GP-07)

Four 14-second clips, each brought in over 12 seconds by `s = q * q * (3 - 2 * q)`, against video 1's DMT build
(03:47 to 04:01), at 3, 6, 9 and 12 seconds into it. The mix is 0.156, 0.500, 0.844 and 1.000 at those times.
Worst block 1.5 flashes a second in all four, and none in the whole frame.

| Seconds in | The DMT state | `eyes-s4-rise` (4 steps, 640 by 360), the nearest of the four |
|---|---|---|
| 3 | Edges sharpen and dark magenta and orange contours wrap the twigs on both banks. 8 to 12 almond eyes 0.03 to 0.08 across are plain in the shade (counted) | Nearly plain woodland, with the faintest dark dots in deep shadow |
| 6 | Magenta, rose, orange-gold and green veins trace trunks and boughs. 25 to 35 varied almond eyes 0.03 to 0.12 across reshape leaves, and the path and sky gap stay clear (counted) | 30 to 40 translucent round eyes 0.04 to 0.07 across over readable green bushes, with the path and sky gap mostly intact |
| 9 | An interlocking mosaic of 35 to 45 eyes 0.03 to 0.14 across woven with pink, violet, emerald and gold veins, silhouettes still readable | 80 to 100 round green, yellow and black eyes across both banks, with the sky gap and sunny grass faintly there |
| 12 | A full tapestry of sculpted eyes and colour-cycling veins with the coarse light and dark masses intact | A full field of round eyes 0.05 to 0.08 across, the sky gap and sunny path just seen through them |

The other three: with 8 steps (`eyes-s8-rise`) the 6-second frame is 60 to 80 bullseye dots and by 9 to 12
seconds 100 or more that swallow the bushes, path and sky gap. At 960 by 540 (`eyes-s8-540-rise`) the eyes are
smaller and more uniform, 100 or more at 6 seconds and over 200 at 12, because the network's reach is fixed in
pixels. With channel 130 (`eyes-veins-s8-rise`) there are no eyes at any time: the woodland becomes a storybook
forest of forked trees.

Five things the DMT state does that none of the four clips does, plainest first:

1. Almond eyes of varied size, 0.03 to 0.14 across, cut out of real shadow gaps and leaf clusters, and not round
   dots on a regular grid.
2. Curving coloured veins 0.006 to 0.018 wide that trace trunks, boughs and the sky gap, in magenta, pink,
   orange-gold, violet and cyan. No clip makes a coloured outline vein.
3. A shift of the whole palette away from plain leaf green to rose, amber, violet and emerald, with the coarse
   masses kept. All four clips stay forest green and yellow-green.
4. A build in stages: edges and contours at 3 seconds, eyes and lengthening veins at 6, a dense mosaic at 9 to
   12. The clips are a smooth fade of a finished dream, which is almost bare at 3 seconds and an opacity ramp of
   the same pattern from 6 to 12.
5. Large silhouettes kept while the inner eye and contour details keep changing every 0.5 to 1.0 seconds, where
   `s8` and `s8-540` bury the sky gap and path in even dots and all four carried clips freeze once faded in.

### What this changes for sensorium

- **The dreaming scripts reach the references' second level more nearly than the third, and the DMT state not
  yet.** The guided dream at `inception4c` with a grey guide is made of the surface's own colour and lies along
  its forms, and the references' level 2 is that. The DMT state's almond eyes, coloured veins, colour shift and
  staged build are what none of the four clips do. This is the second model's reading, and nobody has rated it.
- **The controls that matter, by the second model's reading:** the guide's size sets the cell's size (112, 224
  and 448 pixels gave 0.08 to 0.12, 0.14 to 0.20 and 0.22 to 0.35), the number of later steps sets the strength
  (2 steps about 25 to 40 percent solid, 8 steps 70 to 85), and a grey guide keeps the surface's colour where a
  colour guide stains it. GP-06's own measurements named the guide's size and the later steps as controls too (`docs/PROGRESS.json`).
- **Surface locking works,** as measured: a carried clip's ratio of screen to surface error is 1.67 to 1.97
  and the clip without carry is 1.27, with four times the boil. GP-05's own figures are a different
  measure (`docs/reports/GP-05.md`) and are not compared here.
- **Three things that need work before the dreamed clips match the references:** a swell that grows out of the
  surface and not a flat fade (video 7's mossy log and woodland path); a staged build for the DMT state; and a
  way to keep one pattern to one surface or to the dark parts. A mix over time, a swell and a rise are to be
  written as TL-03 (`docs/PROGRESS.json`). The staging, the veins and the palette are not built yet.
- **Channel 130 in `eyes-veins` is a trap on woodland footage:** it takes over from the eye channels. On the
  mossy photograph it does not.
- **Everything here is for renders made ahead of time.** The dreams cost seconds a frame and cannot hold exact
  hashes (`docs/research/neural-models/report.md`), so they are outside the package and the page.
