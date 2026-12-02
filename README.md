# sensorium

A tool that takes ordinary images and video and renders them as *replications*:
recreations of the visual effects reported under hallucinogens. The goal is
phenomenological fidelity, not a "trippy" filter, with selectable profiles for
psychedelics, dissociatives and deliriants.

**Status:** early. The renderer, the profile format and twelve effects are built. There is one substance
profile, ketamine, and its strengths are guesses set against one reference video. Output is an approximation:
nobody has rated it. A page that runs in the browser is published at <https://neb882.github.io/sensorium/>. It
draws nine of the twelve effects so far.

```sh
uv sync --locked
uv run sensorium synth scene out/scene.png
uv run sensorium render out/scene.png -p web/profiles/ketamine.json -i 0.5 -o out/scene-0.5.png
```

`-i` is the intensity, from 0 (the input unchanged) to 1. Input is a picture, a folder of PNG frames or a video file (`.mp4`, `.mov`, `.mkv`, `.webm`), which
needs `ffmpeg` on the machine. A video's sound is carried to the output unchanged.

- [`BRIEF.md`](BRIEF.md): project brief. Goal, prior art, feasibility, proposed
  design, open questions.
- [`docs/PROGRESS.json`](docs/PROGRESS.json): where things stand and the
  questions waiting on the owner.
- [`docs/PIPELINE.md`](docs/PIPELINE.md): how work is run with agents.
- [`docs/EFFECTS.md`](docs/EFFECTS.md): the effects, what the Effect Index says of each, and which are built.
- [`docs/PROFILES.md`](docs/PROFILES.md): the shape of a profile file.
- [`CLAUDE.md`](CLAUDE.md): the commands, and the rules for sessions working in this repository.

## Scope

sensorium approximates what is seen, and later what is heard. Changing a video's sound is not built yet. It is not a
source of dosing or usage information, and its substance profiles are approximations built from subjective
reports, not measurements.
