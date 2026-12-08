# AU-23: a sound for each place at the top

> **Status 2026-12-08:** written by the main session at 21:58, from exchange reply 047 part E.3 (its second of three things); read, and revised at 22:06 from the reader's findings; for a builder. Built (ef3e9d2, CI run 48176803242 passed); merged into the session branch at 23:06 (96caf77); a listening file sent to the owner.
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
for each kind of change. While a place is shown, the parameter's value is multiplied by that place's factor. Over a
change, the change's part is added. A place or a change it does not name has the factor 1. It is written beside the
curve, as `spread` is:

```json
"drone": { "curve": [[0, 0], [0.52, 0.48], [1, 1.0]], "places": { "hall": 0.8, "being": 0.5, "black": 0.3 } }
```

- **The names.** The five places are `geometry`'s `WHOS` (`web/effects/geometry.js`, about line 263) with spaces
  replaced by `-`: `wheel`, `being`, `hall`, `being-over-hall`, `chamber`. The three changes are its `CHANGES`: `flare`,
  `black`, `dissolve`. An empty `places` is allowed and does nothing.
- **A factor** is a finite number from 0 to 4 (guessed). The value it gives is held to the parameter's own range, as a
  value that hears the sound is. It applies to the value however it was set: from the curve with its spread and waves,
  or by hand, as `hears` treats a value set by hand.
- **Refused,** with the same words in the page's loader and the Python's:
  - another name: `places: "tunnel" is not a place or a change; the names are wheel, being, hall, being-over-hall,
    chamber, flare, black, dissolve`;
  - a factor out of range: `places: the factor for "flare" is a number from 0 to 4, not 5`;
  - `places` on a picture effect's parameter: `places is for a parameter of a sound entry`, as `hears` is refused where
    it does not belong (`web/lib/profile.js`, about line 163).
- **The factor at a time.** Let `p` be the place's factor and `c` the change's. With no change under way, `p`. Over a
  flare or a fall to black, `p` is the factor of `placeAt`'s `place` (it switches half way) and the weight `w` is
  `placeAt`'s own `cover`. Over a dissolve (only where `placeAt` gives `other` and `mix`, inside the change), `p` is
  `f(from) * (1 - mix) + f(to) * mix` with `from` and `to` as the picture takes them (`geometry.js`, about line 2018:
  `[from, to] = mix < 0.5 ? [place, other] : [other, place]`), and `w` is `4 * mix * (1 - mix)`. The factor is
  `max(0, p + (c - 1) * w)`. The change's part is added and not multiplied, so that a change can be heard where its places
  make no sound: a factor of 0 for every place and 4 for a flare is a rush under each flare alone.
- **While `places` comes in.** Where the `geometry`'s own `places` value `q` is between 0 and 1 (the DMT draft: 0.8 to
  0.84), the factor used is `1 + (factor - 1) * q`, so that it eases in with the slider and makes no step where the
  places begin.
- **Where the places come from.** The picture's own schedule, drawn as `viewClosed` draws the blinks
  (`web/lib/sound/render.js`, about lines 114 to 131 and 310), at the sound's control times:
  - the `geometry` is the first in the profile's `effects` for which `placeAt` gives a place (not null: it is null where
    its `places` or its `visits` is 0);
  - its values at a time are read at the picture's intensity, `courseDark(...).intensity` as `viewClosed` reads it, with
    `pictureFixed[index]` as its fixed values, the version's spreads and choices, the hold at that intensity and nothing
    heard;
  - its `info` is `{ seconds: t, ...courseInfo({ rise, fall, length }, t) }`, as `web/app.js` (about line 432) and
    `web/lib/save-video.js` (about line 1405) build it, so that a clip with no course still changes place by `seconds`;
  - its seed is a new option of `renderSound`, `geometrySeed`, which defaults to the seed a page Session gives that
    `geometry`, `versionSeed(version, index, 'geometry')`, and which the page's callers leave at its default.
  Where no `geometry` gives a place, every factor is 1. Where one does, its place's factor holds, the wheel's before the
  hold included.
- **Intensity 0** is the input unchanged, as now: a factor multiplies a value that is already 0 or off, and the change's
  part is weighted by `q`, which is 0 there.
- **The Python.** `places` follows a page-only effect's schedule, so it is page only. The Python's profile loader accepts
  the key (a field on the sound parameter beside its `hears`; `_param`'s return widens, as the page's `checkParam`
  does), checks the names and factors with the words above, and does not use it in a render. `sensorium check` adds
  `places` to the words after `page only:` (`sensorium/cli.py`, about lines 380 to 385), after any others there.
- **The camera.** The camera's live sound reads a sound entry's values by `valuesOf` (`web/lib/sound/stream.js`, about
  lines 336 to 341), with no place schedule. There, a parameter with `places` takes its `wheel` factor at all times (1
  where it names none), weighted by `q` as above. So the DMT draft's new floors at the top stay silent in the camera
  instead of playing a held noise. `web/README.md` says the camera's sound does not follow the places yet.
- **Kept with the rest.** The "Matched" copy of a profile (`web/lib/settings.js`, about line 71) keeps `places` on a
  parameter moved by hand. The slider's read-out shows the value before the factor; leave it, and say so in the README.

### 2. The DMT draft's sound list takes it

Add `places` to these parameters of `web/profiles/dmt-draft.json`'s `sound` list, and change two curves at the top so
that a place or a change has something to raise. Every figure is guessed, after reply 047 part E.2's eight places, read
as a character for each of our five: a slow throb and a closer, darker room in the chamber, clicks and the fast buzz where
the being stands, a calmer beat and a wider room in the hall, a rush under a flare and a drop under a fall to black. Nobody
has listened to any of it. Add a sentence to each touched entry's `source` that says so.

| Entry | Parameter | `places` |
|---|---|---|
| `tinnitus` | `drone` | `hall` 0.8, `being` 0.5, `black` 0.3 (its value at the top is 1.0, the top of its range, so it can only be lowered) |
| `tinnitus` | `crackle` | `wheel` 0, `hall` 0, `being` 4, `being-over-hall` 2, `chamber` 2, `flare` 3. Its curve's last point, `[1, 0.0]`, becomes `[0.84, 0.06], [1, 0.06]` |
| `tinnitus` | `whine` | `being` 2, `flare` 2.5, `hall` 0.5 |
| `pulse` | `pace` | `chamber` 0.1, `hall` 0.25 (28 a second at the top is a buzz; 2.8 in the chamber is a slow throb and 7 in the hall a beat; the being keeps the buzz) |
| `auditory-distortion` (the room, the second entry of that name) | `room` | `chamber` 1.6, `hall` 1.4, `being` 0.7, `black` 1.5 |
| `auditory-suppression` | `muffling` | `chamber` 1.6, `being` 0.6 |
| `static` | `amount` | `wheel` 0, `being` 0, `hall` 0, `being-over-hall` 0, `chamber` 0, `flare` 4, `dissolve` 3. Its curve's points `[0.84, 0], [1, 0]` become `[0.84, 0.12], [1, 0.12]`, so that under a flare it reaches 0.36 and is silent between changes |

No curve changes below 0.78, and the two that change differ from today only above it. `static` stays last in the list,
so the seeds of the entries before it are unchanged.

## Checks

1. **The factors follow the places.** A test on a profile made for it (one `geometry` with `places` 1 and a short `visits`,
   one `tinnitus` entry with `places` on `drone`). The test works out the `geometry`'s seed itself, from `versionSeed`, at
   version 0 and at version 3, and calls `placeAt` directly at the same control times. At times inside each stay the
   factor is that place's; across a flare and a fall to black it switches half way and the change's part rises and falls
   with the cover; across a dissolve it runs from the place before to the place after. Find seeds or versions that give
   all three kinds of change.
2. **Nothing moves without it.** Every draft other than the DMT draft, and the DMT draft with every `places` key deleted
   and its two old curves put back (written into the test), give the same samples as the same profiles did before, by the
   page's sound render over the test video at 0.5 and 1. The DMT draft as changed, at 0.75 (below the top, where its
   `geometry`'s `places` is 0 and no changed curve differs), gives the same samples as that old draft, to the bit.
3. **Intensity 0 and repeatability.** The DMT draft at intensity 0 gives the input. The same seed, course and version
   give the same samples twice.
4. **The loudness.** The DMT draft at 1 over the listening clip of check 7: `sensorium loudness --against` on the written
   file and its input, with the figures in the report.
5. **Refused.** A profile with `places: { "tunnel": 2 }`, with a factor of 5, and with `places` on a picture parameter is
   refused by the page's loader and the Python's, each with the words above.
6. **Breaks.** With `PYTHONDONTWRITEBYTECODE=1` for the Python: the factor left at 1 everywhere fails check 1; the factor
   applied where `places` is 0 fails check 2; the version left out of the `geometry`'s seed fails check 1 at version 3;
   the dissolve's `from` and `to` swapped fails check 1. Give each failure's message.
7. **A listening file and its spectrogram.** A Node script (in `out/`, not committed; say in the report how it was made)
   renders the page's sound of the DMT draft at 1 over the test video's sound tiled to 60 seconds, with a come-up of 10
   seconds and no come-down, for version 0 and version 2, and for more versions or a longer clip if needed, so that
   between them all five places and all three changes are heard. The reader found that version 0 gives only the wheel and
   one fall to black into the being over the hall, and version 2 the wheel, the being, the chamber, the hall and the
   being over the hall. Write each as a WAV in `out/` (not committed). Commit one picture,
   `docs/reports/AU-23/spectrogram.png`, under 400,000 bytes: for each version, the spectrogram before and after, with
   each stay's place and each change's kind marked along the time. Say in a plain sentence from the spectrogram how each
   place differs (not by ear: you cannot listen). The main session listens.
8. The touched test files and the quick Python tests pass. `docs/TESTS.md`'s rows, `docs/PROFILES.md` (a section after
   "Hearing the sound": what `places` is, its names, its factors and how a change adds) and `web/README.md`'s "Sound" say
   what is built, the camera's limit and the slider's read-out.

## Bounds

`web/lib/sound/render.js` and the module that reads a sound entry's values, `web/lib/sound/stream.js` for the camera's
wheel factor, `web/lib/settings.js` for the Matched copy, the page's profile loader, the Python's profile loader and
`sensorium/cli.py` for the words of `check`, `web/profiles/dmt-draft.json`'s `sound` list, their tests, the documents
named in check 8, and the report. Do not change `geometry.js` beyond exporting what the sound needs; if its place schedule
cannot be computed from outside it, stop and say why. The main session keeps `docs/PLAN.md`, `docs/PROGRESS.json` and
`docs/LOG.md`. Run the touched test files and the quick Python tests before each commit, push to `au-23`, and read the CI
run on your head.
