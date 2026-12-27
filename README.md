# sensorium

**What hallucinogens are reported to look and sound like, drawn over any picture, any video, or the room you are
sitting in.**

### [Open the page](https://neb882.github.io/sensorium/)

It runs in a browser with nothing to install, and what you load into it stays on your device unless you share it. It can flash: it says so
first, and nothing plays until you have chosen the pictures as made or reduced flashing.

[![Two panes side by side, looping every nine seconds. Left, the video: a drone flies low over a burnt hillside with bare trunks. Right, the same seconds through the LSD draft: the ground and trunks break into fine coloured ridges that crawl, hold, and settle back into the plain video.](docs/images/hero.webp)](https://neb882.github.io/sensorium/)

sensorium makes *replications*: recreations of the visual and auditory effects people report under hallucinogens. The aim
is to match what the reports describe, not to look "trippy". The output is an approximation: it is built from people's
reports, and nobody has rated it. The project gives no information on taking anything.

## Five substances, one slider each

![A grid of one frame of a burnt hillside, five rows of five. Each row is a draft, from the plain frame on the left to intensity 1 on the right. Psilocybin breaks the ground into coiling ridges, and LSD into fine, straight ones and small six-sided tiles, both in its own colours. DMT scatters small cells of every colour over it, opens on a space of nested bubbles, and ends in a jewelled thing with many eyes. With deliriants a woman who was not there stands on the hillside. Ketamine draws the scene away down a dark hall.](docs/images/profiles.jpg)

One frame of the flight through each draft, unaltered and then at intensity 0.25, 0.5, 0.75 and 1.

| Draft | What it does as the slider climbs |
|---|---|
| Psilocybin | Surfaces breathe, break into rounded ridges that coil and creep, and glow in their own colours. |
| LSD | Everything sharpens. Fine, straight ridges run over each surface, edges fringe with colour, and moving things leave trails. |
| DMT | Surfaces break up in many colours, small cells of every colour take them over, a way in opens, and the view flies through a vast jewelled space that differs with each version. It comes down by way of black. |
| Ketamine | The world draws away until it is the only light left, down one of three dark halls or adrift in an endless dark. In about a third of the versions it stays where it is, doubles and sinks into black until only its lights are left. |
| Deliriants | The room keeps its light and colours, and sight goes soft at the edges. Writing comes on the walls, people who were not there stand near or walk by, and a thing is found moved after a blink. |

They are called drafts because that is what they are. Every figure in them is a guess, made from written reports and from
artists' replications, and nobody has rated them.

## What you can do with it

- **Use your own picture, video or camera.** With the camera it draws the room you sit in as you look round it, and
  patterns stick to the surfaces they are on. A tick box lets the picture hear the room through the microphone, which is
  heard on the device and never played, kept or sent. A button records ten seconds of the camera, without sound, only when you press
  it: they stay in the page until you close it or open another picture or video, and the film you save is drawn again from them. With nothing of your own at hand, start from the burnt hillside the
  page opens on, a mossy path or a bedroom.
- **Hear it.** Over a video, each draft changes the sound or adds to it: a wavering pitch, echoes, a ringing, voices with no
  words, knocks, a heartbeat. The sound can move the picture too.
- **Close your eyes.** A button shuts the view on what the draft draws behind the eyelids.
- **Never see the same one twice.** Every visit is a version of its own, and so is each new picture or video you put in. A button
  takes another: where the patterns and figures fall, which way the DMT draft goes in and what it finds there. A copied link
  brings a version back.
- **Ask what you are seeing.** A fold under the picture names the effects changing it now, each with a link to its entry in
  the [Effect Index](https://effectindex.com) where it has one.
- **Save it**, as a picture or a video with sound, with the original beside it if you like. A photo can be saved as a 10-second video.
  Videos are MP4 files where your browser can make them, and a button opens your device's own list of where to send one.

![The page on a computer. The burnt hillside through the LSD draft fills most of it, with a strip of six small pictures down the right side, one for each substance and one for none. Below are an intensity slider at 0.75 and buttons to use your own picture, save and tune.](docs/images/page.jpg)

<details>
<summary>The page on a phone</summary>

![The page on a phone. The picture is at the top, the six substance pictures are under it in two rows of three, and below them are the intensity slider, three buttons and one line that says what the LSD draft does.](docs/images/phone.jpg)

</details>

## Have you been there?

If you know one of these states, you can help more than any code can. The
[rating page](https://neb882.github.io/sensorium/rate.html) shows five short clips and asks which is closest, without
saying which is which. It saves a file on your device and sends nothing. No rating has been handed in yet.
[`docs/RATING.md`](docs/RATING.md) says how they are counted.

## How it is built

- **A substance is a file, not code.** A profile is a list of effects, each with curves over the slider
  ([`docs/PROFILES.md`](docs/PROFILES.md)). Every entry says where its figures stand: described in a source, matched or
  rated by a person, or guessed. Today all of them are guessed.
- **Effects share a vocabulary.** They are named after the entries of the Effect Index. [`docs/EFFECTS.md`](docs/EFFECTS.md)
  and [`docs/SOUND.md`](docs/SOUND.md) say what each does and what it is built to.
- **The same input gives the same pixels.** A Python library and command line are the reference for the effects they have,
  and the page is tested against them. Twenty-four effects are drawn by the page only: `adrift`, `after-images`,
  `apparitions`, `climbing-figures`, `closed-forms`, `colour-cells`, `corridor`, `geometry`, `hanging-lights`, `insects`,
  `internal-hallucination`, `long-shadows`, `melting`, `object-alteration`, `peripheral-information-misinterpretation`, `projections`, `receding`,
  `shards`, `surface-geometry`, `surface-relief`, `swarm`, `transformations`, `tunnel` and `twitches`.
- **It warns and it guards.** Flashing is warned of before anything plays. Changed sound is never louder than the loudest
  moment of the sound before the effects.
- **The page is plain files.** WebGL 2, no build step, no framework and nothing from another site
  ([`web/README.md`](web/README.md)).

[![A grid of one photograph of a mossy path: first unaltered, then through twenty-four effects one at a time, each named under its tile with the setting used, from brightness-alteration to visual-noise.](docs/images/effects.jpg)](docs/EFFECTS.md)

Twenty-four of the effects the Python has, one at a time, each set only to be plain to see at this size. Five more do
nothing much to a still and are seen in video only: tracers, frame-rate-suppression, blinks, jolts and nystagmus.

The pictures here are made from a photograph and a drone flight that are both CC0 and show no people.
[`docs/images/README.md`](docs/images/README.md) has their sources and how each is made.

## The command line

```sh
uv sync --locked
uv run sensorium synth scene out/scene.png
uv run sensorium render out/scene.png -p tests/profiles/ketamine.json -i 0.5 -o out/scene-0.5.png
uv run sensorium effects     # the effects, their parameters and ranges
```

`-i` is the intensity, from 0 (the input unchanged) to 1. Input is a picture, a folder of PNG frames or a video file
(`.mp4`, `.mov`, `.mkv`, `.webm`), which needs `ffmpeg` on the machine. The page's five drafts use effects that only the page
draws, so the command line cannot render them. `tests/profiles/ketamine.json`, the first ketamine profile, is one it can.
[`CLAUDE.md`](CLAUDE.md) lists every command.

**Sound.** A video's sound is carried to the output unchanged, unless a profile's `sound` list changes it, and then it goes
through the loudness guard. In a `.mp4`, `.mov` or `.webm` file the level over 0.4 seconds is held to the input's and the
largest single sample is not; a `.mkv` file holds both. In all, eleven sound effects are built: `auditory-suppression`,
`auditory-distortion`, `auditory-hallucination`, `auditory-misinterpretation`, `auditory-enhancement`, `tinnitus`, `knocks`,
`heartbeat`, `orbit`, `pulse` and `static`. The voices are cut from four public-domain LibriVox readings into grains shorter
than a word ([credits](web/sounds/voices/SOURCES.md)).

**Flashing.** Each clip is counted for flashing as it is written, against
[WCAG 2.2's general flash threshold](https://www.w3.org/TR/WCAG22/#dfn-general-flash-and-red-flash-thresholds), and a clip
over it is written with a warning. The count has not been checked against an established flash tester, does not look for
saturated red, and misses patterns finer than its blocks ([how it counts](docs/page/flashing.md)).

## Related work

Nothing found does the whole of this (looked for on 2026-12-01 and 2026-12-06). The nearest things:

- [The Effect Index](https://effectindex.com): the vocabulary used here, with replications made by hand. Not a tool.
- [The Hallucination Machine](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081) (Suzuki et al., 2017): DeepDream over
  panoramic video in a headset, one look for every substance.
- [Suzuki et al., 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10791985/): still pictures of hallucinations from neural
  networks, chosen between by people who had seen the real thing. It is ahead of this project there: it has ratings.
- [QRI's tracer tool](https://qri.org/blog/psychophysics-toolkit) and
  [EPFL's visual snow simulator](https://visualsnowsim.epfl.ch/): one effect each, tuned by a person until it matches.

## More

[What sources say of each substance](docs/SUBSTANCES.md) · [the reference videos, linked and never copied](docs/REFERENCES.md)
· [what is next and what is undecided](docs/PROGRESS.json) · [the log](docs/LOG.md) · [how work is run](docs/PIPELINE.md)

The code is under the MIT licence (`LICENSE`), the documents and the project's own pictures under CC BY 4.0
(`LICENSE-DOCS.md`). Files made by others keep the licence noted beside them.
