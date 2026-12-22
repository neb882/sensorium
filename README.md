# sensorium

**What hallucinogens are reported to look and sound like, drawn over any picture, any video, or the room you are
sitting in.**

sensorium takes ordinary images and video and renders them as *replications*: recreations of the visual and auditory
effects reported under hallucinogens. The goal is phenomenological fidelity, not a "trippy" filter, with selectable
profiles for psychedelics, dissociatives and deliriants.

**[Open the page](https://neb882.github.io/sensorium/).** It runs in a browser with nothing to install, and what you
load into it stays on your device. It can flash. It says so first, and nothing plays until you have chosen the
profiles as made or reduced flashing.

[![An animation in two panes that loops every nine seconds. On the left, labelled the video, a drone flies low over a burnt hillside with dead standing trunks and fallen ones under a grey sky. On the right, labelled through the LSD draft, the same flight: over three seconds the sky turns a stronger blue and ripples, the trunks bend into wavy lines with coloured fringes and the ground takes on purple and bands of rainbow colour, it holds so for three seconds, and over the last three it settles back into the plain video.](docs/images/hero.webp)](https://neb882.github.io/sensorium/)

Nine seconds of a drone flight over a burnt hillside, and the same seconds through the LSD draft as it comes up, holds
and comes down. The animation was counted for flashing and has none: 0.0 flashes in a second, against a limit of 3.

The output is an approximation: it is built from people's reports, and nobody has rated it. The project gives no
information on taking anything.

## What it does

- **It draws your own room.** Give the page the device's camera and it draws the room you sit in through a profile,
  as you look round it. Patterns and figures follow the scene as the camera pans, turns and zooms (guessed). A tick
  box lets the picture hear the room through the microphone, which is heard on the device and never played, kept or
  sent.
- **Five drafts, each over a whole slider.** Psilocybin, LSD, DMT, ketamine and deliriants, from the first change to
  the top. The DMT draft goes in through a tunnel, an opening light or a wheel that blooms through the frame, stays in
  places that differ from one version to the next, and comes down by way of black. The deliriant draft dims the room
  and puts things in it: figures that stand, walk and scuttle, a shadow that reaches out, a thing found moved after a
  blink. The ketamine draft draws the scene back into a shrinking window and cuts it into slices.
- **Sound as well as picture.** Eleven sound effects change a video's sound or add to it, among them a wavering
  pitch, echoes, a ringing, voices with no words, knocks and a heartbeat. A clip's sound can move the picture too.
- **Closed eyes.** A button shuts the view on what the profile draws behind the eyelids. Each draft has its own, and
  closes its eyes by itself for a few seconds now and then.
- **A course.** Over a video the effects can come up over the first part and go down over the last.
- **Another version, and the same one again.** "Another version" takes every chance afresh: where the grain, the
  blinks and the figures fall, and which way the DMT draft goes in. Any version can be had again by its number.
- **Save it.** A picture or a video, with the original beside it if asked.

## What makes it more than a filter

- **It shares a vocabulary.** Effects are named after the entries of the [Effect Index](https://effectindex.com). A
  fold under the picture, "What am I seeing", lists the effects changing it now, each with a link to its entry where
  it has one.
- **A substance is a file, not code.** A profile is a list of curves over shared effects
  ([`docs/PROFILES.md`](docs/PROFILES.md)), and every entry says where its figures stand: described in a source,
  matched or rated by a person, or guessed. Today all of them are guessed.
- **It warns and it guards.** Flashing is warned of before anything plays, and every clip the command line writes is
  counted for it. Changed sound goes through a loudness guard: it is never louder than the loudest moment of the sound
  before the effects.
- **It is built to be checked.** A page for rating renders blind is built (`web/rate.html`,
  [`docs/RATING.md`](docs/RATING.md)). No rating has been handed in yet, so every profile is called what it is: a
  draft.
- **It has a reference.** A Python library and command line render the effects that have a Python version, a picture,
  a folder of frames or a video in and the same out. The same input gives the same pixels, and the page's pixels are
  checked against it.

## The five drafts

The page lists five profiles (`web/profiles/index.json`): working drafts for psilocybin, LSD, DMT, ketamine, and
deliriants. Each draft is being tuned, and
every figure in it is a guess that nobody has rated. Here is one frame of the drone flight through
each, drawn by the page as the profiles are made (not with reduced flashing), at intensity 0.25, 0.5, 0.75 and 1:

![A grid of twenty-five small pictures of one frame of a burnt hillside with dead trunks under a cloudy sky, in five rows of five. Each row is one profile, and its first picture is the frame unaltered. Psilocybin draft: the sky turns cyan and the colours stronger, the trunks wave a little and the ground blurs in places, more at each step. LSD draft: the sky turns a stronger blue with ripples in it, the ground keeps its own colours, and the trunks bend into wavy lines with coloured fringes, strongest at 1. DMT draft: at 0.25 the sky turns cyan, green and violet and a fine coloured mesh lies over the ground; at 0.5 the sky is green and violet, round ringed shapes like eyes sit over the ground and small white hexagonal cells come in at the top of the frame; at 0.75 a wheel of patterned pods in pink, orange and cyan round a small star fills a disc with a bright white rim, which covers all of the frame but its corners; at 1 the scene is gone, and a web of violet lines on black runs in toward the middle, like a hall seen down its length. Deliriants draft: the frame turns brown and grey and darker at each step, its edges blur and darken, and at 0.75 and 1 a large dark shape like a shadow stands at the top right. Ketamine draft: at 0.25 the frame is hazy and dimmer inside a narrow soft dark rim; at 0.5 it sits in a slightly smaller window with rounded corners and a soft rim in black, and the trunks are cut into slices that have slid apart; the window shrinks at 0.75 and 1, and the frame inside it is hazier and greyer.](docs/images/profiles.jpg)

Eleven effects are drawn by the page only (`web/prototypes.json`): `apparitions`, `corridor`, `geometry`, `long-shadows`,
`object-alteration`, `peripheral-information-misinterpretation`, `projections`, `surface-relief`, `transformations`, `tunnel` and
`twitches`. The Python renderer cannot draw them, so the grid of effects below cannot show them. In the grid of
profiles, `geometry` makes the DMT row's white cells at 0.5, its wheel at 0.75 and its web of lines at 1, and
`transformations` its round shapes at 0.5. In the deliriant row at 0.75 and 1, `apparitions` makes the large dark shape
at the top right, which moves in video. The others do not show in the grid. `tunnel` is one of the DMT draft's ways
into its top, and `corridor` is the dark hall behind the ketamine draft's closed eyes. The deliriant draft's
`long-shadows`, `twitches`, `object-alteration`, `peripheral-information-misinterpretation` and `projections` come and
go over time or need a wall or a dark thing in the scene.

A version of the page takes its chances from a number: where the grain, the blinks and the figures fall, and, within
bounds a profile sets, how strong some of its figures are and which of several ways a passage goes (guessed). The grid
is version 0, the profiles as written. The DMT draft's top differs most from version to version: the seed chooses the
places it shows and one of five worlds of colour.

## The page

The page opens on its own test video, made in the page from a photograph of moss. A visitor can use their own picture
or video, or the device's camera, pick a substance and move the intensity, and tune each effect. Four buttons on the
picture show the original while one is held, close the eyes, draw another version of the same settings, and fill the
screen. Over a video the page plays a profile's sound. These two pictures are the page with "Reduce flashing" chosen,
the forest frame chosen as the picture, and the LSD draft at intensity 0.75, on a computer and on a phone:

![The page on a computer, dark grey with light words. The name sensorium is at the top left over a line saying what the page is, and About at the top right. The forest frame fills most of the page: a burnt hillside with dead trunks under a pale sky, drawn through the LSD draft, with the sky a stronger blue with ripples in it, the ground in its own browns and greens with purple in its shadows, the trunks bent into wavy lines with coloured fringes, and bands of rainbow colour along the edges at the right. Four small round buttons sit over its bottom right corner: compare with the original, close your eyes, another version and full screen. Below it, a row of substance buttons (Psilocybin, LSD picked in yellow, DMT, Deliriants, Ketamine and None), an intensity slider at 0.75, and buttons to use your own picture, to save and to tune.](docs/images/page.jpg)

![The page on a phone, dark grey with light words. The forest frame through the LSD draft is at the top, with a stronger blue sky, a hillside in its own colours and wavy trunks, and four small round buttons over its lower edge. Below it are the substance buttons in two rows with LSD picked, the intensity slider at 0.75, the buttons Use your own, Save and Tune, a line on the LSD draft with a link to more, the line What am I seeing: 11 effects, and a line saying it is an approximation that nobody has rated and that nothing leaves the device.](docs/images/phone.jpg)

## The effects, one at a time

Twenty-four of the effects the Python renderer has, each alone on one photograph, with its setting chosen only to be
plain to see at that size:

[![A grid of twenty-five small pictures of the same photograph of a mossy path in a spruce wood, in rows of four. The first is the photograph unaltered. The other twenty-four each show one effect, named under the picture with its setting: brightness-alteration dims it, chromatic-aberration fringes edges in red and blue, colour-enhancement makes the colours stronger, colour-shifting turns the moss on the left teal and blue and the path at the bottom right purple, colour-suppression turns it nearly grey, contrast deepens the shadows and brightens the light parts, dark-edge darkens the corners, double-vision shows two shifted copies, drifting bends the moss into short wavy strokes, environmental-patterning draws fine ridges over the moss that are faint at this size, external-hallucination lays a few small dark smudges over the left half that are faint at this size, magnification enlarges the middle, perspective-distortion stretches the picture downward and leans its top to the right, recursion pulls it into a spiralling tunnel of smaller, turned copies of the frame, scene-mirroring shows the left side again on the right of the middle so that the mounds of moss there are alike on both sides, scenery-slicing cuts it into level bands that stand shifted sideways against each other, stepped-copies follows it with several see-through copies stepped along a line, symmetrical-texture-repetition scatters small round rosettes with rings like mandalas over the moss, most along the top, texture-liquidation smooths the moss into soft flat patches, visual-acuity-enhancement sharpens the edges of the moss and twigs, visual-acuity-suppression blurs it, visual-disconnection draws the whole photograph back into a smaller window with rounded corners and a soft rim in near-black, visual-haze lays a pale veil over it and visual-noise adds fine speckle.](docs/images/effects.jpg)](https://neb882.github.io/sensorium/)

Five effects are not in the grid. Tracers, frame-rate-suppression (which holds frames and drops the ones between), blinks (which now and then close the view to black) and jolts (which now and then knock the whole picture aside) do nothing to a still picture. Nystagmus slides the picture over time, and a still picture is only softened by under a pixel. All five are seen in video only.

The grid of effects is of one photograph of a path through moss in a spruce wood. The animation, the grid of drafts
and the two pictures of the page are of one drone flight over a burnt hillside. Both are CC0 and show no people; their
sources are written in [`docs/images/README.md`](docs/images/README.md), with how each picture is made.

## Status

Early. Built: the renderer, the profile format, the effects listed in `docs/EFFECTS.md` ("What is built") and their
tests; eleven effects that only the page draws; the five profiles the page lists, whose figures are guesses that nobody has
rated; eleven sound effects (`docs/SOUND.md`); the page, which plays a profile's sound over a video and puts it in a
saved video; and a page for rating renders blind, which the main page does not link yet. Output is an approximation:
nobody has rated it.

## The command line

```sh
uv sync --locked
uv run sensorium synth scene out/scene.png
uv run sensorium render out/scene.png -p tests/profiles/ketamine.json -i 0.5 -o out/scene-0.5.png
uv run sensorium effects     # the effects, their parameters and ranges
uv run pytest                # the tests
```

`-i` is the intensity, from 0 (the input unchanged) to 1. Input is a picture, a folder of PNG frames or a video file
(`.mp4`, `.mov`, `.mkv`, `.webm`), which needs `ffmpeg` on the machine. [`CLAUDE.md`](CLAUDE.md) lists every command.

`tests/profiles/ketamine.json` is the first ketamine profile (2026-12-01). It left the page's list when the draft replaced it,
and it stays as the one substance profile that both the page and the Python renderer draw whole, so the tests hold the
page to the Python render through it. Its figures are guesses that nobody has rated.

**Sound.** A video's sound is carried to the output unchanged, unless a profile's `sound` list changes it, and then it
goes through the loudness guard. In a `.mp4`, `.mov` or `.webm` file the level over 0.4 seconds is held to the input's
and the largest single sample is not; a `.mkv` file holds both ([`docs/SOUND.md`](docs/SOUND.md)).

**Flashing.** A clip (a video or a folder of frames) is counted for flashing as it is written, and the count is
printed. The limit follows
[WCAG 2.2's general flash threshold](https://www.w3.org/TR/WCAG22/#dfn-general-flash-and-red-flash-thresholds): a
quarter of a window of the frame flashing more than 3 times in a second. Where the effects put a clip over it, the command prints a warning and
writes the clip all the same. The count has not been checked against an established flash tester, does not look for
saturated red, and misses patterns finer than its blocks ([`web/README.md`](web/README.md), "Counting flashes", has
how it is counted).

## Documents

- [`BRIEF.md`](BRIEF.md): project brief. Goal, prior art, feasibility, proposed
  design, open questions.
- [`docs/PROGRESS.json`](docs/PROGRESS.json): where things stand and the
  questions waiting on the owner.
- [`docs/PLAN.md`](docs/PLAN.md): the plan for the profiles and the queue of work orders.
- [`docs/LOG.md`](docs/LOG.md): what happened, day by day, newest first.
- [`docs/PIPELINE.md`](docs/PIPELINE.md): how work is run with agents.
- [`docs/EFFECTS.md`](docs/EFFECTS.md): the effects, what the Effect Index says of each, and which are built.
- [`docs/SOUND.md`](docs/SOUND.md): the sound effects, and the loudness guard.
- [`docs/PROFILES.md`](docs/PROFILES.md): the shape of a profile file.
- [`docs/SUBSTANCES.md`](docs/SUBSTANCES.md): what the sources say of each substance, and of deliriants as a class.
- [`docs/REFERENCES.md`](docs/REFERENCES.md): the reference videos, linked and described, never copied.
- [`docs/RATING.md`](docs/RATING.md): how renders are rated blind, and how the files handed in are counted.
- [`docs/TESTS.md`](docs/TESTS.md): what each test file proves.
- [`web/README.md`](web/README.md): the page, and how its pixels are held to the Python render.
- [`docs/images/README.md`](docs/images/README.md): the pictures above, and their sources and licences.
- [`CLAUDE.md`](CLAUDE.md): the commands, and the rules for sessions working in this repository.

## Related work

Nothing found does the whole of this (looked for on 2026-12-01 and again on 2026-12-06; `BRIEF.md`, "Prior art", has
the longer list and what each lacks). The nearest things:

- [The Effect Index](https://effectindex.com): the vocabulary of effects this project uses, with replications made
  by hand. Not a tool.
- [The Hallucination Machine](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081) (Suzuki et al., 2017): DeepDream over
  panoramic video in a headset, one look for every substance.
- [Suzuki et al., 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10791985/): pictures of psychedelic and neurological
  hallucinations from neural networks, chosen between by people who had seen the real thing. Stills, no sound.
- [QRI's tracer tool](https://qri.org/blog/psychophysics-toolkit) and
  [EPFL's visual snow simulator](https://visualsnowsim.epfl.ch/): one effect each, tuned by a person until it matches
  what they see.
- Artists who make replications by hand, a clip at a time, and filters built for looks, which do not say they follow
  reports.

The research is ahead of this project on one point: it has ratings from people, and nobody has rated these profiles.

## Scope

sensorium approximates what is seen and what is heard. A profile can change a video's sound under the loudness guard, and eleven sound effects are built (`auditory-suppression`, `auditory-distortion` in four parts, the voices of `auditory-hallucination`, `auditory-misinterpretation`, `tinnitus` in three parts, `knocks`, `heartbeat`, `auditory-enhancement`, `orbit`, `pulse` and `static`). The drafts use all eleven between them, and nobody has rated them. Those voices are cut from four LibriVox readings into grains shorter than a word (`web/sounds/voices/SOURCES.md` credits them), and none is made in code. It is not a
source of dosing or usage information, and its substance profiles are approximations built from subjective
reports, not measurements.

## Licence

The code is under the MIT licence (`LICENSE`). The documents and the pictures the project made are under CC BY 4.0
(`LICENSE-DOCS.md`). Files made by others, such as the test photograph, keep the licence noted beside them.
