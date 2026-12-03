# sensorium

A tool that takes ordinary images and video and renders them as *replications*:
recreations of the visual effects reported under hallucinogens. The goal is
phenomenological fidelity, not a "trippy" filter, with selectable profiles for
psychedelics, dissociatives and deliriants.

The output is an approximation: it is built from people's reports, and nobody has rated it. The project gives no
information on taking anything.

[![A grid of twenty-five small pictures of the same photograph of a mossy path in a spruce wood, in rows of four. The first is the photograph unaltered. The other twenty-four each show one effect, named under the picture with its setting: brightness-alteration dims it, chromatic-aberration fringes edges in red and blue, colour-enhancement makes the colours stronger, colour-shifting turns the green moss teal and blue in one broad patch and the brown path purple in another, colour-suppression turns it nearly grey, contrast deepens the shadows and brightens the light parts, dark-edge darkens the corners, double-vision shows two shifted copies, drifting bends the moss into short wavy strokes, environmental-patterning draws fine ridges round the mounds of moss like the rings of a map's contours, external-hallucination lays a few soft dark smudges over the moss, magnification enlarges the middle, perspective-distortion stretches the picture downward and leans its top to the right, recursion pulls it into a spiralling tunnel of smaller, turned and darker copies of the frame, scene-mirroring shows the left side again on the right of the middle so that the mounds of moss there are alike on both sides, scenery-slicing cuts it into level bands that stand shifted sideways against each other, stepped-copies follows it with several see-through copies stepped along a line, symmetrical-texture-repetition mirrors patches of moss into small rosettes, texture-liquidation smooths the moss into soft flat patches like daubs of paint, visual-acuity-enhancement sharpens the edges of the moss and twigs, visual-acuity-suppression blurs it, visual-disconnection draws the whole photograph back into a smaller window with rounded corners and a soft rim in near-black, visual-haze lays a pale veil over it and visual-noise adds fine speckle.](docs/images/effects.jpg)](https://neb882.github.io/sensorium/)

Five effects are not in the grid. Tracers, frame-rate-suppression (which holds frames and drops the ones between), blinks (which now and then close the view to black) and jolts (which now and then knock the whole picture aside) do nothing to a still picture. Nystagmus slides the picture over time, and a still picture is only softened by under a pixel. All five are seen in video only.

## What it looks like

The page runs in a browser and is published at <https://neb882.github.io/sensorium/>. Choose a picture or a video,
pick a profile or one effect, and move the sliders. This is the page with the photograph chosen, the effect
`chromatic-aberration` picked and its `spread` slider moved, on a computer and on a phone:

![The page on a computer. The title and a short notice are at the top. On the left are the buttons to choose a picture and to save, a profile list set to No profile, a button to load a profile file, an effect list set to chromatic-aberration and its sliders, spread and outward. On the right is the photograph of a mossy path, with red and blue fringes along every edge.](docs/images/page.png)

![The page on a phone. Under the title and notice the photograph of a mossy path sits at the top with red and blue fringes along its edges, and the buttons, the lists and the first slider of chromatic-aberration are stacked below it.](docs/images/phone.png)

The first substance profile is ketamine, which has strengths that are guesses set against one reference video and
are being reworked. Here is the photograph through it at intensity 0, 0.5 and 1:

![Three copies of the photograph of a mossy path, side by side. The first, at intensity 0, is the photograph unaltered. The second, at 0.5, is slightly darker. The third, at 1, is darker and greyer, with less colour in the moss.](docs/images/profile.png)

The pictures are of one photograph of a path through moss in a spruce wood, which is CC0 and shows no people. Its
source and author are written in [`docs/images/README.md`](docs/images/README.md). `uv run python tools/readme_pictures.py`
makes the first and last pictures again, and `node tools/readme_screenshots.mjs` the two of the page (after `npm ci`).
Each effect's setting in the grid was chosen only to be plain to see at that size.

## Status

Early. The renderer, the profile format and the effects listed in `docs/EFFECTS.md` ("What is built") are built. The page offers a ketamine
profile and bold drafts for psilocybin, LSD, DMT, ketamine, and diphenhydramine and datura together, and their strengths are guesses. Output is an approximation:
nobody has rated it. The page draws most of them; one it does not draw yet is left out of its list of effects.

```sh
uv sync --locked
uv run sensorium synth scene out/scene.png
uv run sensorium render out/scene.png -p web/profiles/ketamine.json -i 0.5 -o out/scene-0.5.png
uv run sensorium effects     # the effects, their parameters and ranges
uv run pytest                # the tests
```

`-i` is the intensity, from 0 (the input unchanged) to 1. Input is a picture, a folder of PNG frames or a video file (`.mp4`, `.mov`, `.mkv`, `.webm`), which
needs `ffmpeg` on the machine. A video's sound is carried to the output unchanged, unless a profile's `sound` list changes it, and then it goes through the loudness guard (ten sound effects are built, `auditory-suppression`, `auditory-distortion` in four parts (a wavering pitch, a swept comb, echoes and a distant room), voices with no words, a part of `auditory-hallucination`, the clip's own sound shaped into the rhythm of speech with no words (`auditory-misinterpretation`), `tinnitus` in three parts (a drone or buzz, a wavering whine and a crackle), knocks and steps (`knocks`) and a slow heartbeat (`heartbeat`), made in code, and three that change the clip's own sound: clearer, warmer and wider (`auditory-enhancement`), circling the head (`orbit`, which makes a mono sound two-channel) and throbbing (`pulse`); the drafts in `web/profiles/` use all but `tinnitus` and the last three, and nobody has listened to them). In a `.mp4`, `.mov` or `.webm` file the level over 0.4 seconds is held to the input's and the largest single sample is not; a `.mkv` file holds both. A clip (a video or a folder of frames) is counted for flashing as it is written and the worst window's figure is printed: a window is 6 by 6 blocks of an 18 by 32 grid, and it flashes as often as its 9th most-flashing block, so that at least a quarter of it flashes that often. By visual angle, a quarter of a 10-degree field on a frame that fills a 24-inch screen at 60 cm is about 10 blocks of the 576, and on a 27-inch screen about 7.9, so the window holds 36 blocks and counts its 9th. The window follows [WCAG 2.2's general flash threshold](https://www.w3.org/TR/WCAG22/#dfn-general-flash-and-red-flash-thresholds), for a frame that fills the screen, and the count has not been checked against an established flash tester. A second, fine count sees patterns smaller than a block (FL-06): cells of a 270th of the height (4 pixels at 1080 lines, about 0.1 degree), fine blocks of 2 by 2 cells at every cell, and the same rule over a window of 90 by 90 cells. It sees stripes 8 pixels wide or more at 1080 lines that reverse, and not a balanced pattern whose elements are 4 pixels or less, which WCAG excuses under 0.1 degree. If the effects made a window flash more than 3 times in a second, more than the input's worst window did, or made a quarter of all the blocks or more do so, a larger share than the input's, or made a quarter of a fine window's blocks or more do so, more often than in the input's worst fine window, the clip is kept as `NAME.flashing` (not under the name asked for) and the command ends with status 3, unless `--allow-flicker` is given. A folder of frames is written only to a new or empty folder. The count is of the frames rendered, so `uv run sensorium flash FILE` on the written file can differ a little.

## Documents

- [`BRIEF.md`](BRIEF.md): project brief. Goal, prior art, feasibility, proposed
  design, open questions.
- [`docs/PROGRESS.json`](docs/PROGRESS.json): where things stand and the
  questions waiting on the owner.
- [`docs/PIPELINE.md`](docs/PIPELINE.md): how work is run with agents.
- [`docs/EFFECTS.md`](docs/EFFECTS.md): the effects, what the Effect Index says of each, and which are built.
- [`docs/PROFILES.md`](docs/PROFILES.md): the shape of a profile file.
- [`web/README.md`](web/README.md): the page, and how its pixels are held to the Python render.
- [`docs/images/README.md`](docs/images/README.md): the pictures above, and the photograph's source and licence.
- [`CLAUDE.md`](CLAUDE.md): the commands, and the rules for sessions working in this repository.

## Scope

sensorium approximates what is seen, and later what is heard. A profile can change a video's sound under the loudness guard, and ten sound effects are built (`auditory-suppression`, `auditory-distortion` in four parts, the voices of `auditory-hallucination`, `auditory-misinterpretation`, `tinnitus` in three parts, `knocks`, `heartbeat`, `auditory-enhancement`, `orbit` and `pulse`, which nobody has listened to). Those voices are made in code, or, where a profile asks, cut from four LibriVox readings into grains shorter than a word (`web/sounds/voices/SOURCES.md` credits them). It is not a
source of dosing or usage information, and its substance profiles are approximations built from subjective
reports, not measurements.

## Licence

The code is under the MIT licence (`LICENSE`). The documents and the pictures the project made are under CC BY 4.0
(`LICENSE-DOCS.md`). Files made by others, such as the test photograph, keep the licence noted beside them.
