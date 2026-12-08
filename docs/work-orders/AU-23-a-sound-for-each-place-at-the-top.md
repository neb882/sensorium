# AU-23: a sound for each place at the top

> **Status 2026-12-08:** written by the main session at 21:58, from exchange reply 047 part E.3 (its second of three things); for a reader.
> **2026-12-08:** for a builder. The page's sound render and the profile format; the DMT draft's sound list. One round. A
> short report with a listening file and its spectrogram.

**Branch:** `au-23`, from the commit this order is on.

## Why

At the top of the DMT draft, `geometry`'s `places` (FX-49, FX-57, FX-63) shows a run of places chosen by the seed: the
wheel, the being, the hall, the being over the hall and the chamber, each change under a flare, a fall to black or a
dissolve. The sound does not know any of it. One bed of sound plays under every place, set by the slider alone.

Exchange reply 047 part E.2 followed one long replication through eight places (described by a second model, not
measured by us). Each place had a sound of its own: a dark watery drone in a coiled chamber, wet clicks and chatter where
a being stood, a calmer hum and bell-like ring in a pillared hall. At each change the sound changed with it: a rising
whine into the first chamber, a deep whoosh at a change, a long breathy exhale as a being went. Its part E.3 names this
as one of three things that would most make two visits differ. The other two (a world of colour for each version, FX-57,
and a way in chosen by the version, PF-02) are built.

## What to build

### 1. The profile format: a parameter of a sound entry follows the place

A parameter of an entry in a profile's `sound` list may hold `places`: a factor for each of the places it names, and one
for each kind of change. While a place is shown, the parameter's value (after its curve, spread and waves) is multiplied by
that place's factor. Over a change, the change's factor adds to it. A place or a change it does not name has the factor 1.

```json
"drone": { "curve": [[0, 0], [0.52, 0.48], [1, 1.0]], "places": { "chamber": 1.4, "being": 0.5, "flare": 1.6 } }
```

- **The names.** The five places are `geometry`'s `WHOS` (`web/effects/geometry.js`, about line 263) with spaces
  replaced by `-`: `wheel`, `being`, `hall`, `being-over-hall`, `chamber`. The three changes are its `CHANGES`: `flare`,
  `black`, `dissolve`. Any other name is refused when the profile is read, with a message that lists the eight.
- **A factor** is a finite number from 0 to 4 (guessed). The value it gives is held to the parameter's own range, as a
  value that hears the sound is.
- **Over a change.** The factor is the place's factor plus `(c - 1) * w`, held at 0 from below, where `c` is the change's
  factor and `w` its weight. A flare or a fall to black: the place's factor switches where the place switches (half way),
  and `w` is `coverShape`'s cover. A dissolve: the place's factor is the two places' factors mixed by its `mix`, and `w`
  is `4 * mix * (1 - mix)`. The change's part is added, not multiplied, so that a change can be heard where its places
  make no sound (a factor of 0 for every place and 4 for a flare is a rush under each flare alone).
- **Where the places come from.** The same functions that draw them: `placeAt` with the frame's `sinceTop` and
  `topLasts` (`web/lib/profile.js`, about line 947), the first `geometry` entry of the profile whose `places` is above 0 at
  that time, its values at that time and version, and the seed the page gives that `geometry` (as `viewClosed` takes the
  seed the page gives the blinks, `web/lib/sound/render.js`, about line 310). Follow `viewClosed`: one array over the clip
  at the sound's control times. With no such `geometry`, or `places` 0, or before the top (`placeAt` gives the wheel with
  no cover), as follows. Where `placeAt` gives null (no such `geometry`, or its `places` is 0 then), every factor is 1. Where
  it gives a place, that place's factor holds, the wheel's before the hold included.
- **Intensity 0** is the input unchanged, as now: a factor multiplies a value that is already 0 or off.
- **The Python.** `places` follows a page-only effect's schedule, so it is page only. The Python's profile loader accepts
  the key, checks the names and factors as above, and ignores it; `sensorium check` says `page only: places` for a profile
  that uses it, as it names a prototype. Read how `check` builds its "page only" words (`sensorium/cli.py`, about line
  385) and follow it.
- **The camera.** Say whether the camera's live sound (AU-20, AU-21) reads a sound entry's values by the same path. If it
  does not, it takes the factor 1 everywhere, and `web/README.md` says so: not built yet for the camera.

### 2. The DMT draft's sound list takes it

Add `places` to these parameters of `web/profiles/dmt-draft.json`'s `sound` list, and change two curves at the top so
that a place or a change has something to raise. Every figure is guessed, after reply 047 part E.2's eight places, read as
a character for each of our five: a dark drone and slow pulse in the chamber, clicks and fast chatter where the being
stands, a calmer hum and a wider room in the hall, a rush under a flare and a drop under a fall to black. Nobody has
listened to any of it. Add a sentence to each touched entry's `source` that says so.

| Entry | Parameter | `places` |
|---|---|---|
| `tinnitus` | `drone` | `chamber` 1.5, `hall` 1.2, `being` 0.6, `black` 0.3 |
| `tinnitus` | `crackle` | `wheel` 0, `hall` 0, `being` 4, `being-over-hall` 2, `chamber` 2, `flare` 3. Its curve's last point, `[1, 0.0]`, becomes `[0.84, 0.06], [1, 0.06]` |
| `tinnitus` | `whine` | `being` 2, `flare` 2.5, `hall` 0.5 |
| `pulse` | `pace` | `being` 1.4, `chamber` 0.4, `hall` 0.6 |
| `auditory-distortion` (the room, the second entry of that name) | `room` | `chamber` 1.6, `hall` 1.4, `being` 0.7, `black` 1.5 |
| `auditory-suppression` | `muffling` | `chamber` 1.6, `being` 0.6 |
| `static` | `amount` | `wheel` 0, `being` 0, `hall` 0, `being-over-hall` 0, `chamber` 0, `flare` 4, `dissolve` 3. Its curve's points `[0.84, 0], [1, 0]` become `[0.84, 0.12], [1, 0.12]`, so that under a flare it reaches 0.36 and is silent between changes |

No curve changes below 0.78, and the two that change differ from today only above it. `static` stays last in the list, so
the seeds of the entries before it are unchanged.

## Checks

1. **The factors follow the places.** A test on a profile made for it (one `geometry` with `places` 1 and a short `visits`,
   one `tinnitus` entry with `places` on `drone`) and a seed whose places are known: at control times inside each stay the
   factor is that place's; across a flare and a fall to black it switches half way and the change's factor rises and
   falls with the cover; across a dissolve it mixes. Compare with `placeAt` called directly at the same times.
2. **Nothing moves without it.** Every draft other than the DMT draft gives the same samples as before, to the bit (the
   page's sound render, the test video, each at 0.5 and 1). The DMT draft at 0.75 (below the top, where `places` is 0 and
   no changed curve differs) gives the same samples as before, to the bit.
3. **Intensity 0 and repeatability.** The DMT draft at intensity 0 gives the input. The same seed, course and version
   give the same samples twice.
4. **The loudness guard holds.** The DMT draft at 1 over the test video, with a come-up of 10 seconds: the guard's
   checks pass, and the report gives the largest level against the input's cap.
5. **Refused names.** A profile with `places: { "tunnel": 2 }` or a factor of 5 is refused by the page's loader and the
   Python's, each with the message.
6. **Breaks.** With `PYTHONDONTWRITEBYTECODE=1` for the Python: the factor left at 1 everywhere fails check 1; the factors
   applied before the top fails check 2; the version's seed swapped for another fails check 1 or 3. Give each failure's
   message.
7. **A listening file and its spectrogram.** The DMT draft at 1 over the test video looped to 60 seconds, with a come-up
   of 10 seconds and no come-down, version 0: a WAV in `out/` (not committed) and one picture,
   `docs/reports/AU-23/spectrogram.png`, under 400,000 bytes: the spectrogram of before and after, with each stay's place
   and each change's kind marked along the time. Say which places version 0 shows, and how each sounds in a plain sentence
   from the spectrogram (not by ear: you cannot listen). The main session listens.
8. The touched test files and the quick Python tests pass. `docs/TESTS.md`'s rows, `docs/PROFILES.md` (a section after
   "Hearing the sound": what `places` is, its names and its factors) and `web/README.md`'s "Sound" say what is built.

## Bounds

`web/lib/sound/render.js` and the module that reads a sound entry's values, the page's profile loader, the Python's
profile loader and `sensorium/cli.py` for the words of `check`, `web/profiles/dmt-draft.json`'s `sound` list, their tests,
the documents named in check 8, and the report. Do not change `geometry.js` beyond exporting what the sound needs; if its
place schedule cannot be computed from outside it, stop and say why. The main session keeps `docs/PLAN.md`,
`docs/PROGRESS.json` and `docs/LOG.md`. Run the touched test files and the quick Python tests before each commit, push
to `au-23`, and read the CI run on your head.
