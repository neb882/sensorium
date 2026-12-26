# Profiles

A profile is one JSON file that says which effects a substance gets and how strong each is at each intensity.
The renderer reads it and holds no substance's figures in its code.

Substance profiles live in `web/profiles/`, where the page and the command
line read the same files, and `web/profiles/index.json` lists them for the page. The first ketamine version,
`tests/profiles/ketamine.json` (`docs/reports/PR-01.md`), left that folder in HK-07: it is not in the page's list, and the
tests draw it in the page through the file chooser. The other profiles in `tests/profiles/` stand for no substance.

## The shape of a file

```json
{
  "format": 1,
  "name": "example",
  "class": "test",
  "about": "A profile for the tests. It stands for no substance and its figures mean nothing.",
  "effects": [
    {
      "effect": "colour-enhancement",
      "standing": "guessed",
      "source": "Chosen to exercise the renderer.",
      "params": {
        "vividness": [[0, 0], [0.5, 0.3], [1, 1.2]]
      }
    }
  ]
}
```

| Key | What it holds |
|---|---|
| `format` | `1`. It rises when the shape changes in a way old files do not fit. |
| `name` | Lower-case words joined by hyphens. It is the file's name without `.json`. |
| `class` | `psychedelic`, `dissociative` or `deliriant`. `test` is for the tests' own profiles. A test fails if one is put in `web/profiles/`. |
| `about` | What the profile is, in a sentence or two. |
| `effects` | The effects, applied to each frame in the order listed. |
| `comedown` | May be left out. How a course comes down (WB-40, below, "The come-down by way of black"): `{"from": F, "dip": D}`. |
| `comeup` | May be left out. A stretch of the slider that a come-up takes its time over (WB-47, below, "A come-up that slows over a stretch"): `{"from": A, "to": B, "share": S}`. |
| `settle` | May be left out. Read by the page only. A view that builds while it rests and falls back at a blink or a move, with one swell for picture and sound (FX-51, below, "A view that builds at rest"): `{"build": B, "floor": F, "swell": S, "period": P}`. |
| `opens` | May be left out: 0.5. Read by the page only. Where the slider stands when the profile is chosen (WB-69, below, "Where the slider opens"): a number above 0 and at most 1. |

Each entry of `effects`:

| Key | What it holds |
|---|---|
| `effect` | The effect's name, which is its Effect Index slug (`docs/EFFECTS.md`). |
| `standing` | Where this entry's figures come from: `described`, `matched`, `rated` or `guessed` (`CLAUDE.md`, "Writing the documents"). |
| `source` | One or two sentences: the entry, report or rating session behind the figures, or a plain statement that they are a guess. The history of a tune is the commit log, not this field (HK-02). Existing entries are not rewritten. |
| `params` | One curve, or one curve with waves (see "Waves"), what it hears of the sound (see "Hearing the sound") or both, for each parameter the profile sets. A parameter left out stays at its default. |

An entry may name a prototype, an effect that only the page draws (`web/prototypes.json`, `docs/EFFECTS.md`, "A
prototype"). The loader checks the entry's shape and takes any number for its parameters, whose ranges are the page's to
check. `sensorium check` says `page only: NAME`, and `sensorium render` refuses the profile in one line.

A key the loader does not know is refused, so a misspelt key cannot pass unnoticed. The loader lists every
problem it finds in one message. `uv run sensorium check <file>` runs it.

## Intensity and curves

Intensity is a number from 0 to 1. At 0 the render is the input, pixel for pixel. 1 is the strongest the
profile goes. It is an abstract level and stands for no dose (`CLAUDE.md`, "No dosing or usage content").

A curve is a list of `[intensity, value]` points with rising intensities.

- Between two points the value runs in a straight line.
- Below the first point it holds the first value, and above the last point it holds the last.
- Every value lies inside the parameter's range. `uv run sensorium effects` lists the ranges.

An effect's parameters are of two kinds. A strength parameter switches the effect on. A character parameter
sets a speed, a size or the like, and changes nothing on its own.

A strength parameter's curve must start at the parameter's default. That is what makes intensity 0 the input
unchanged. An effect that should appear only above some intensity starts later: `[[0.4, 0], [1, 0.8]]` leaves
the effect off up to 0.4.

## Waves

A parameter's entry in `params` is a curve, as above, or an object of a curve and slow waves. The waves make its
value swing about the curve as a clip plays. A still picture is at 0 seconds. Standing: guessed. The wave is
built to the first reference video, where the luminance rises and falls about once every two to five seconds
(`docs/REFERENCES.md`, measured), and its figures here set the format's limits and say nothing of any substance.

```json
"stops": {
  "curve": [[0, 0]],
  "waves": [
    {"period": 4.0, "depth": [[0, 0], [1, 0.5]], "phase": 0.25}
  ]
}
```

| Key | What it holds |
|---|---|
| `curve` | The curve, as above. Needed. An object with only `curve` means what the bare curve means. |
| `waves` | One to four waves. May be left out. |
| `period` | Seconds for one full swing, from 2 to 600. Needed. |
| `depth` | A curve over intensity, in the parameter's own units: how far the value swings to each side. Every value is from 0 to the width of the parameter's range (`high - low`). For a strength parameter its first value is 0. Needed. |
| `phase` | Where in its swing the wave is at 0 seconds, as a part of one swing from 0 up to but not including 1. May be left out: 0. |

In words: at an intensity and a time, the value of the parameter is its curve read at the intensity, plus for
each wave the wave's depth read at the intensity times the sine of where the wave is in its swing. That place
is the seconds divided by the period, plus the phase, taken as a part of a full turn. The sum is held to the
parameter's range. As a formula:

    clip(curve(i) + sum over the waves of depth(i) * sin(2 * pi * (t / period + phase)), low, high)

- The clip is to the parameter's own range. A wave whose low half is cut off at the range's edge is allowed:
  it is how an effect is made to come and go.
- A depth is a list of `[intensity, value]` points with the same rules for its intensities as any curve. Its
  values have rules of their own (the table), and not the parameter's range or the rule that a strength
  parameter's curve starts at its default.
- A strength parameter's depth starts at 0, so that intensity 0 is still the input unchanged.
- A parameter with no waves has the value its curve gives, to the last bit. Every profile written before waves
  loads and means what it did.
- The format stays `1`.

### The shortest period and flashing

The shortest period is a named constant in `sensorium/profile.py`, `MIN_PERIOD`, 2 seconds. At that period one
wave makes at most one rise and one fall in 2 seconds, which is half a flash a second against the limit of
three (WCAG 2.x, 2.3.1). That is a margin for one wave on its own.

It proves nothing about several waves through an effect together, or about a wave on a parameter that the
effect multiplies by something else. Two cases were measured and neither is a proof for others
(`docs/reports/PF-01.md`, "Measured"). The flashes of a finished render are still counted over the whole clip
(`CLAUDE.md`, hard rules). Measured: a wave of the shortest period and the deepest swing on `stops` of
`brightness-alteration` gave 0.5 flashes a second on a flat grey. The same wave together with that effect's own
swell at its shortest period gave 1.0, twice the single wave, because the effect's swell multiplies the wave.

## Hearing the sound

A picture parameter's entry may hold `hears` beside `curve` and `waves` (FX-35). The parameter then follows a feature
of the input's sound: the colour can swell on each new sound, or the surfaces flow further as it grows louder.
Synaesthesia is among the most reported psychedelic effects (<https://effectindex.com/effects/synaesthesia>): described.
How a parameter should follow the sound, and every figure below, is guessed.

```json
"vividness": {
  "curve": [[0, 0], [1, 0.5]],
  "hears": [{"feature": "onset", "depth": [[0, 0], [0.5, 0.1], [1, 0.25]]}]
}
```

| Key | What it holds |
|---|---|
| `hears` | One or two entries (`MAX_HEARS`). May be left out. |
| `feature` | `level`, `onset`, `low`, `high`, `middle` or `slow` (below). Needed. |
| `depth` | A curve over intensity, in the parameter's own units: how far the value moves when the feature is at 1. Every value is from minus to plus the width of the parameter's range; below 0 turns the parameter down as the feature rises. For a strength parameter its first value is 0. Needed. |
| `floor` | From 0 to 0.9 (FX-56). The feature less `floor`, over `1 - floor`, never under 0: sound under the floor moves nothing. May be left out: 0. |
| `fall` | From 0 to 3 seconds (FX-56). Each sample is the larger of itself and the sample before it, of the result, times `exp(-step / fall)`: the value falls slower than it rose. May be left out: 0, no hold. |
| `lag` | From 0 to 0.5 seconds (FX-56). Each sample is the straight line of the series before it `lag` seconds earlier, held at the first sample before the start: the value answers late. May be left out: 0. |

In words: the value is the curve, plus the waves, plus for each entry of `hears` its depth at the intensity times the
feature at the frame's seconds, held to the parameter's range:

    clip(curve(i) + waves + sum over hears of depth(i) * feature(t), low, high)

The features are worked out from the input's sound before any sound effect, after `--level` (and the page's "Level the
sound" box) where that is on, by `sensorium/sound/features.py` and, in the page, by `web/lib/sound/features.js` in the
sound worker. Each of the six runs from 0 to 1 and is worked out 100 times a second (every two of the guard's 5 ms blocks); a frame
between two samples takes the straight line between them. All guessed:

| Feature | What it is |
|---|---|
| `level` | The loudness of the 50 ms around the time, in dB, set from 0 at the clip's 10th percentile to 1 at its 99th (over at least 3 dB), and smoothed over 100 ms. |
| `onset` | How far that 50 ms rose over the mean of the half second before it: 1 at 6 dB or more, falling back to 0 over 0.3 seconds. The clip's 10th percentile is added to both, so that a rise out of the quiet floor counts for little. The start of a clip whose sound starts at once is an onset. |
| `low` | As `level`, of the sound under 300 Hz. |
| `high` | As `level`, of the sound over 2.5 kHz. 0 at a rate of 5000 or under. |
| `middle` | As `level`, of the sound between 600 Hz and 2.5 kHz: a high-pass of two poles at 600 Hz and then a low-pass of two poles at 2.5 kHz (FX-56). 0 at a rate of 5000 or under, as `high` is. |
| `slow` | The mean of `level` over the 10 seconds that end at the time (`round(10 / step)` samples, the mean of what there is at the start of a clip), worked out from what came before only (FX-56). |

How a value follows its feature (FX-56). An entry with `floor`, `fall` or `lag` follows its feature shaped, in that
order: the floor, then the fall, then the lag. With none of the three it follows the feature as it is, and gives the value
it gave before, to the last bit. The shaped series is worked out once for each sound, at the features' own samples, and a
frame between two samples takes the straight line between them. Each is worked out from what came before only. A clip
with no sound has every shaped series at 0.

In camera mode with the box "Let the picture hear the room" ticked (AU-20, `docs/page/camera.md`, "The camera"), the features are
those of the microphone's sound, worked out live by `web/lib/sound/live.js` from the past only. A live sound has no end and
no future, so the clip's rules change in these ways, and every figure among them is guessed:

| What | The clip | Live |
|---|---|---|
| The 50 ms window of sample `k` | Blocks `2k - 5` to `2k + 4`: it looks 20 ms ahead. | Blocks `2k - 8` to `2k + 1`: it ends with the sample's second block. |
| The 10th and 99th percentiles, and `onset`'s floor | Of the whole clip. | Of the last 30 seconds, worked out once a second; new ones apply from the sample that worked them out. |
| The first second | As the rest. | Every feature is 0 until the first percentiles; `onset`'s fall starts from 0 there. |
| The smoothing of `level`, `low`, `high` and `middle` | The 100 ms around the time. | The 100 ms that end at the time. |
| `slow` | The mean of `level` over the 10 seconds before. | The same, of the live `level`, the first second's zeros included. |
| `floor`, `fall` and `lag` | `shaped` over the whole series. | The same samples, one at a time. A profile chosen part-way is shaped from the kept history, the last 31 seconds. |

The draw reads the latest live sample, never one still to come. A room is scaled by its own last 30 seconds, so a sound
that stays the same for that long comes to read as the room's usual level.

The figures of FX-56 are guessed from the second model's reply 042 (`docs/REFERENCES.md`, "How the references' pictures
follow their sound"), whose own figures nobody here has checked: the band from 600 Hz to 2.5 kHz (palettes that snap on
voice-like swoops of 0.6 to 1.5 kHz, and sound of 0.6 to 4.5 kHz answered), the 10 seconds of `slow` (swells shared with
the sound over 10 to 25 seconds), and the ranges of the three keys (answers 0.10 to 0.42 s late that fall over 0.4 to 1.8
seconds). The loudness guard is not changed by any of them.

- A clip with no sound, a still picture, and a render through the library that is given no sound has every feature
  at 0: the parameter is its curve and waves. `sensorium render` reads the input's sound once for a profile that
  hears it, also with `--no-sound`, which only drops the sound from the output.
- A parameter with no `hears` has the value it had before, to the last bit.
- A steady parameter hears nothing, and neither does a parameter of the `sound` list.
- `sensorium check` warns of `hears` on an effect in `docs/EFFECTS.md`, "Effects that can flash", or on a parameter
  that sets brightness or contrast (`LIGHT_PARAMS` in `sensorium/profile.py`). A parameter that follows the sound can
  swing on every beat. The render's flash count and the page's guard hold the rest.
- `tests/profiles/hears.json` is the test profile: `vividness` of `colour-enhancement` and `amount` of `drifting`
  hearing `onset` and `level`. The tests of FX-56 shape its entries in copies of their own.

## A sound that follows the places at the top

A parameter of an entry in a profile's `sound` list may hold `places` (AU-23): a factor for each place the picture's
`geometry` shows at the top and for each kind of change between places (FX-49, FX-57, FX-63). It is written beside the
curve, as `spread` is:

```json
"drone": { "curve": [[0, 0], [0.52, 0.48], [1, 1.0]], "places": { "hall": 0.8, "being": 0.5, "black": 0.3 } }
```

- **The names.** The five places are `wheel`, `being`, `hall`, `being-over-hall` and `chamber` (`geometry`'s `WHOS`, with
  spaces made `-`). The three changes are `flare`, `black` (a fall to black) and `dissolve` (`geometry`'s `CHANGES`). A place
  or a change that `places` does not name has the factor 1. An empty `places` is allowed and does nothing.
- **A factor** is a number from 0 to 4 (guessed). The value it gives is held to the parameter's range. It applies to the
  value however it was set: from the curve with its spread and waves, or by a slider.
- **How a change adds.** Let `p` be the place's factor and `c` the change's. With no change under way the factor is `p`.
  Over a flare or a fall to black, `p` is the factor of the place before up to the middle and of the place after from there, and
  the weight `w` is the cover, 0 to 1. (The picture mixes the two places over the middle three tenths, FX-111; the sound does not.) Over a dissolve, `p` runs from the place before to the place after by the
  dissolve's mix, and `w` is `4 * mix * (1 - mix)`. The factor is `max(0, p + (c - 1) * w)`. The change's part is added, not
  multiplied, so that a change can be heard where its places make no sound: a factor of 0 for every place and 4 for `flare`
  is a rush under each flare alone.
- **Easing in.** Where the `geometry`'s own `places` is between 0 and 1, the factor used is `1 + (factor - 1) * q`, `q` being
  that `places` read at the picture's intensity at that moment. It eases in with the slider and over a come-up or a
  come-down, with no step where the places begin.
- **Where the places come from.** The page works out the picture's own place schedule at the sound's control times (every
  0.01 seconds): the first `geometry` in the `effects` list that gives a place, read at the picture's intensity with its
  steady parameters held at the intensity set (as the picture holds them), its sliders set by hand, and the seed the page
  gives it. Where no `geometry` gives a place (its `places` or its `visits` is 0), every factor is 1. Before the hold at the
  top the place is the wheel. Intensity 0 is the input unchanged: a factor multiplies a value that is already 0, and `q` is 0.
- **Refused,** with the same words by the page's loader and the Python's: another name (`places: "tunnel" is not a place
  or a change; the names are wheel, being, hall, being-over-hall, chamber, flare, black, dissolve`), a factor out of range
  (`places: the factor for "flare" is a number from 0 to 4, not 5`), and `places` on a picture parameter (`places is for a
  parameter of a sound entry`).
- **Page only.** The place schedule is a page-only effect's, so only the page follows it. The Python checks the key and
  does not use it in a render, and `sensorium check` names `places` after `page only:`.
- **The camera** has no place schedule. There a parameter with `places` takes its `wheel` factor at all times, eased in by
  `q` as above.

The DMT draft uses it on seven parameters of its `sound` list (guessed, from reply 047 part E.2's eight places read as a
character for each of our five; nobody has listened to it): the drone, crackle and whine of `tinnitus`, the pace of
`pulse`, the room of `auditory-distortion`, the muffling of `auditory-suppression` and the amount of `static`.

## Steady parameters

Some parameters set how fast time runs inside their effect: `period` of `brightness-alteration`, `rate` of
`visual-noise`, `speed` of `drifting` and `rate` of `nystagmus` (`tests/test_render.py` holds the list to the
code). Each effect multiplies the frame's time by them. If such a number changed during a render, the
effect would jump, and late in a clip a slow change would become a fast one, which could flash. They are marked
`steady` (`uv run sensorium effects` prints the word, and `web/effects.json` holds it for every parameter).

- A steady parameter takes no wave. The loader refuses one, and says which parameter and where.
- In a render with a rise, a steady parameter is read from its curve at the render's own intensity and not at
  the frame's.
- A steady parameter that is also a strength (`march` of `colour-shifting`, the only one) is held the same way, and
  its effect is handed its share as well, as `NAME_share`: its curve at the frame's intensity over its curve at the
  render's, held to 0 to 1. The effect weights what it does by the share, so that a fall comes down to the input.
  [Until 2026-12-04 the march turned whole to the end of a fall: a 30-second DMT course ended with every hue turned
  half round the loop.]
- The word is not "fixed": the page uses that word for a value the visitor has set by hand, which is another
  thing.

## The rise

A render may climb from intensity 0 to its intensity over some seconds, as the first reference video builds
from the unaltered shot over 30 to 40 seconds (`docs/REFERENCES.md`, measured). The library takes
`render(..., rise=SECONDS)` and the command line `--rise SECONDS`. Standing of the shape: guessed.

- With a rise above 0, the frame at `t` seconds is rendered at intensity `intensity * s(t / rise)`, where
  `s(x) = x * x * (3 - 2 * x)` for `x` from 0 to 1, and 1 above. From `rise` seconds on the frames are those of a
  render with no rise.
- A rise of 0 is no rise. A rise below 0, or one that is not a finite number, is refused.
- A still picture has no time to rise over. A rise above 0 for one is refused. Both refusals are a `ValueError`
  when `render` is called, and the command line ends with status 2 and the same message.
- The waves, the rise and the steady parameters together: a wave's depth is read at the frame's intensity, so
  waves also swell in with the rise.

## The come-down by way of black

A profile may hold one more key, `comedown` (WB-40): `{"from": 0.25, "dip": 0.12}`. Without it a come-down is the come-up run
backwards (`course` in `sensorium/render.py`). With it, and a come-down (`render(..., fall=SECONDS)`, `--fall`, or the page's
"Come down"), and an intensity set above `from`, the come-down goes by way of black (`course_dark`):

- `u` is the part of the come-down gone by, from 0 at its start to 1 at the clip's end, and `s(x) = x * x * (3 - 2 * x)`.
- While `u` is under `dip / 2` the effects stay at the intensity set and the finished frame darkens by `s(u / (dip / 2))`.
- While `u` is under `dip` the effects are at `from` and the frame lightens again by `s`: it is black at `dip / 2`.
- After the dip the effects come down from `from` to 0 by `s` over the rest, with no darkness. The last frame of a clip is the
  input.
- The frame takes the lower of that and the come-up's side. The steady parameters are read at the intensity set.
- The darkness is applied to the finished frame: its values are held to 0 and 1, multiplied by `1 - darkness` and rounded.
- The sound is not dipped (`course_heard`): over the dip its values slide in a straight line from the intensity set to `from`,
  and after it they follow the picture's intensity. The picture's blinks, which the sound follows, use the picture's.
- `from` is a number above 0 and under 1, and `dip` a number above 0 and at most 0.5. Anything else is refused:
  `comedown: must be an object with "from" and "dip"`, `comedown: unknown key 'NAME'`, `comedown.from: must be a number above
  0 and under 1` and `comedown.dip: must be a number above 0 and at most 0.5`. The page refuses the same in the same words.

Standing: the shape is built to the owner's second Symmetric Vision DMT reference (`docs/REFERENCES.md`), which fades to
black and comes back with a fine coloured mesh (described). Every figure a profile gives it is guessed.

## A come-up that slows over a stretch

A profile may hold one more key, `comeup` (WB-47): `{"from": 0.52, "to": 0.78, "share": 0.5}`. A come-up is one smooth climb, fastest
at its middle, so a stretch of the slider that matters to a profile can go by in a moment: at intensity 1 with a 10-second
come-up the slider crosses 0.52 to 0.78 in under 2 seconds. With `comeup` that stretch takes `share` of the come-up.

- It changes only the come-up (`rise` above 0), and only where the intensity set `I` is at or above `to`. Under `to`, with no
  come-up or with no `comeup`, every course is what it was, to the last bit.
- Today the come-up's side at a part `u` of the come-up gone by is `s(u)`. With `comeup` it is `s(g(u))`, `g` being three straight
  pieces: from 0 to `from` over the first part of the come-up, from `from` to `to` over `share` of it, and from `to` to 1 over
  the rest. `from` and `to` are read as parts of the plain climb (`ua = sinv(from / I)`, `ub = sinv(to / I)`, `ub` is 1 where
  `to` is `I`), `sinv` being the inverse of `s` worked out by halving 60 times. The key never makes a stretch quicker: where the
  plain climb already takes `share` or more of the come-up over it, `g(u)` is `u`.
- Every figure is worked out with `+ - * /` and a compare only, so that the page (`climb` in `lib/profile.js`) and the Python
  (`climb` in `sensorium/render.py`) give the same bit. `course`, `course_dark` and `course_heard` all read it, so the picture,
  the sound and the blinks stay in step. The come-down is untouched.
- `from` is a number above 0 and under `to`, `to` a number above `from` and at most 1, `share` a number above 0 and under 1.
  Anything else is refused: `comeup: must be an object with "from", "to" and "share"`, `comeup: unknown key 'NAME'`,
  `comeup.from: must be a number above 0 and under "to"`, `comeup.to: must be a number above "from" and at most 1` and
  `comeup.share: must be a number above 0 and under 1`. The page refuses the same in the same words.

Standing: guessed. The DMT draft has the key since 2026-12-06, `{"from": 0.52, "to": 0.78, "share": 0.5}`: its way into the top,
the tunnel and the opening light (FX-48), takes half the come-up, 5 seconds of a 10-second one. In five makers' clips the
passage runs 8 to 30 seconds (described by a second model, `docs/REFERENCES.md`, "Clips that show a way into the top of DMT").

## Where the slider opens

A profile may hold one more key, `opens` (WB-69): `0.95`. The page puts its slider there when the profile is chosen, until the
visitor has set the slider by hand ([page/settings.md](page/settings.md), "Where the slider stands"). Without the key the slider
stands at 0.5. It changes no render: the Python loader checks it, and `sensorium render` takes its intensity from `-i`.

- It is a number above 0 and at most 1. Anything else is refused: `opens: must be a number above 0 and at most 1`. The page
  refuses the same in the same words.
- Three drafts have it: DMT 0.95 (0.85 until 2026-12-25: its places have several colours from about there up, FX-98), ketamine 0.7 and deliriants 0.7. Psilocybin and LSD stand at 0.5 without it.

Standing: guessed. The main session chose the levels on 2026-12-23 after looking at three levels of each draft on two scenes.
DMT's place opens at about 0.62, which a slider at 0.5 never reached.

## A view that builds at rest

A profile may hold one more key, `settle` (FX-51): `{"build": 3.5, "floor": 0.8, "swell": 0.12, "period": 5}`. Only the page
reads it. The Python loader checks it, `sensorium check` names `settle` among what is page only, and the Python render ignores
it. It gives the profile one shared signal: the effects build while the view rests on one spot, fall part of the way back when
the view moves or the eyes open after a blink, and swell and fade together every few seconds, with the sound on the same swell.

| Key | Range | What it is |
|---|---|---|
| `build` | 1 to 60 | seconds for the view to climb from its least back to whole while it rests |
| `floor` | 0.3 to 1 | the share of the slider drawn with the view at its least, just after a move or a blink |
| `swell` | 0 to 0.5 | how deep the shared swell is |
| `period` | 1 to 30 | the swell's main period, in seconds |

- For each new frame the page works out `k = (floor + (1 - floor) * rest) * (1 - swell * (1 - wave(t)))`, `t` being the time
  in the course, and reads every effect of the `effects` list at `now * k` in place of the frame's intensity `now`. An effect
  named `blinks` is read at `now`, so the blinks are as they are without the key. So is a parameter whose module says `atNow: true`:
  `lead` of `surface-relief` and `surface-geometry`, which says where ridges stand and where tiles, and brought the ridges back over the tiles when a
  moving camera took it down (DR-23). The steady parameters are still read at the
  intensity set. The `closed` list, its grey, the darkness of a come-down by black, the sliders and "What am I seeing" keep
  `now`.
- `rest` runs from 0 to 1 (`web/lib/settle.js`). It starts at 1, and at 1 again after a move of the video's position, where the
  course starts again (at each loop of the video where it has no course over several loops; under one it goes on over them, FX-100),
  at another profile or another version. A clip that opens from closed, as the DMT draft's does, counts that
  opening as a blink: `rest` falls to 0.4 about 0.2 seconds in and builds back to 1 over about 2 seconds (guessed). The move
  of each new frame is the scene's speed, in frame heights a second, from the session's follow (FX-55, `web/lib/follow.js`):
  the distance the follow's shift of the whole picture has carried the scene over about the last half second, over those
  seconds and the height. `q` is 0 at a speed of 0.02 or less and 1 at 0.25 or more, a straight line between
  (`moving(speed)`). While `q` is above 0, `rest` falls at `1.5 * q` a second; while it is 0, `rest` climbs at `1 / build` a
  second, to 1. The first frame with the eyes open again after they were shut (a frame's eye weight, the blinks' or the
  visitor's button's, back under 0.5 after reaching 0.5) multiplies `rest` by 0.4, and so does a frame where the follow sees a
  cut, so that a cut to a new scene knocks the view back as a blink does. A frame is drawn with the `rest` the frames before
  it set.
- `wave(t)` runs from 0 to 1 and depends only on `t`, `period` and the version's seed: two sines, of `period` and of 1.618
  times it, with phases from the seed, mixed 0.6 and 0.4, then `1 - (1 - w)^2`, so it spends more time near 1 than near 0.
- The sound is drawn ahead of time, before anyone has moved, so it takes the swell and not `rest`: the course's intensity at
  each of its control points is multiplied by `1 - swell * (1 - wave(t))`, `t` being the sound's own time. The loudness guard
  comes after it, as always. The Python ignores the key, so a profile with a `swell` above 0 sounds otherwise there.
- At intensity 0 the factor changes nothing: the input is unchanged. With `floor` 1 and `swell` 0 the factor is 1 and every
  frame is the frame without the key, to the last level.
- The live page, the saved video and `window.sensorium.clip` with `settle: true` apply it; `window.sensorium.render` and a
  still picture never do.
- Each key is needed and none other is taken. Anything else is refused: `settle: must be an object`,
  `settle: missing key 'NAME'`, `settle: unknown key 'NAME'` and `settle.NAME: must be a number from LOW to HIGH` (with the
  table's figures). The page refuses the same in the same words.

Standing: guessed. The figures of a move, 0.02 and 0.25 heights a second, are guessed from a second model's readings by eye of
works in which the camera moves (reply 051, FX-55): slow sway did not knock its patterns back, and pans of 0.43 to 0.89 heights
a second dimmed them by 60 to 80 percent. A hand-held shake back and forth adds up to almost nothing over the half second, so
it does not knock the view back, and a pan does; in the first half second of a run fewer seconds are kept and a shake counts
a little more. A zoom or a walk forward gives a speed of about 0 from one shift of the whole picture, so it does not knock the
view back either, until the follow sees more than a shift (not built yet). [From FX-51 to FX-55 the move came from the change of
the input's 18 by 32 blocks from frame to frame, where a hand-held shake counted as much as a pan.] The psilocybin draft has `{"build": 3.5, "floor": 0.8, "swell": 0.12, "period": 6}` and the LSD draft the same with `"period": 5` since FX-51 (guessed,
from a second model's description of Symmetric Vision's pictures, which swell and fade every 3.5 to 6.5 seconds, reply 046).
The climb of 3.5 seconds, the fall of `1.5 * q` a second and the 0.4 a blink leaves are from a second model's measures of one
maker's clip (reply 048, part A.4, described): a view at rest reaches full in 2.5 to 4.5 seconds, a camera move drops what has
built by 75 to 90 percent smoothly over 1.0 to 1.5 seconds, and a short blink drops it by 50 to 70 percent at once.

## Closed eyes

A profile may hold one more key, `closed` (FX-47): what is seen behind the eyelids. Only the page draws it (a prototype, by
HK-02's rule). The Python loader checks it, `sensorium check` names `closed eyes` among what is page only, and the Python
render ignores it: a blink is black there. A profile without the key draws as it did before, and the page builds no closed
picture for it.

```json
"closed": {
  "light": [[0, 0.02], [1, 0.05]],
  "arrive": 0.6,
  "linger": 1.5,
  "effects": [ { "effect": "geometry", "standing": "guessed", "source": "...", "params": { } } ],
  "sound": [ { "effect": "auditory-suppression", "standing": "guessed", "source": "...", "params": { } } ]
}
```

| Key | What it holds |
|---|---|
| `effects` | A list in the shape of the profile's `effects` (curves, waves, `hears`), drawn in order over the field. Needed, and may be empty. A page-only effect in it makes the profile page only, as in `effects`. Its values are made as the main list's are, from the same intensity, time and sound; the sliders do not move them. |
| `sound` | What the closed eyes sound like (AU-28): a list in the shape of the profile's `sound`, checked by the same rules, except that a `spread` in it is refused: the versions do not reach this list. It is worked on what the open `sound` list gives with everything under 30 Hz taken off (AU-29). Left out or empty, the sound does not notice the eyes. No slider moves it. |
| `light` | The field behind the eyelids: one flat grey, sRGB-encoded, from 0 to 0.25, a number or a curve over intensity. Left out, 0.03. The page draws it as a flat 8-bit picture, the grey to the nearest level. The ketamine draft's is 0.04 from 0.2 to 0.45 and 0 from 0.6 (DR-21, guessed): under its corridor, which begins at 0.45, the view was wholly black, as a page that has stopped. |
| `arrive` | Seconds from the moment the view is fully shut until what is behind the eyelids is fully there, from 0 to 5. Left out, 0.6. At 0 it is there at once. |
| `linger` | Seconds the closed picture stays in the dark parts of the scene once the eyes open, from 0 to 5 (WB-50). Left out, 0: it leaves as the lids open. |

Every figure is guessed. What the page does with it:

- **The closed picture** is `effects` drawn over a flat picture of the field, by a second session of its own, each effect seeded
  by `defaultSeed(i, 'closed ' + name)` (`web/lib/seed.js`). So the same effect at the same place in both lists does not draw
  the same field, and a change to one list does not move the other. The rating sets carry no seeds for it. FX-50: an effect of
  the list whose name the open list has is also told a `placeSeed` in its frame's information, the seed of the first effect of
  that name in the open list (the seed given, or `versionSeed(version, i, name)`). Geometry chooses its places at the top
  (`places`) from it, so with the open list's `places` and `visits` the closed geometry is at the open view's place, in its own
  colours. With the visitor's button down the closed list is still told how long the top has lasted, so its place is the open view's there too.
- **How shut the view is.** Where the main list's first active `blinks` holds the view shut, `c` is how closed it holds it (its
  closedness times `closed`) and `e` the seconds since that blink became fully shut. Then `w = c * s(e / arrive)`, with
  `s(x) = x * x * (3 - 2 * x)` held to 0 to 1, and 1 where `arrive` is 0. The frame is the open frame mixed with the closed
  picture by `w`, on the sRGB-encoded numbers. So a blink goes black as before, the closed picture comes up out of the black
  over `arrive` seconds, and it leaves as the lids open.
- **The view that stays** (FX-101). With `after-images` as the last entry of `effects`, a blink does not go black. The view that was
  on show stays behind the lids, in dark turned colours, and each part of the closed picture waits for it to leave: the parts
  that were dark come first. Nothing comes earlier than by `arrive`, and from the entry's `stays` seconds after the eyes are
  shut (or `arrive`, where that is longer) every frame is as it is without the entry. It is drawn under the closed picture and
  not as a layer of it, so put it last: then it moves no other entry's seed. All its figures are guessed.
- **The linger** (WB-50). With `linger` above 0 the closed picture does not leave with the lids: it fades out of the dark parts
  of the scene over `linger` seconds from the moment the lids begin to open. The share that lingers, `L`, starts at the weight
  the closed picture had at that moment, `closed * s(shut / arrive)`, and falls as `1 - s(a / linger)`, where `a` is the
  seconds since the lids began to open. So a blink shorter than `arrive` lingers no more than it showed. Each pixel
  then moves toward the brighter of itself and the closed picture by `L * (1 - lum)`, where `lum` is the open scene's
  brightness at that pixel (0.2126 r + 0.7152 g + 0.0722 b of its sRGB-encoded numbers). So it never darkens a pixel, a bright
  sky takes almost none of it, and it starts where the closed picture already is, with no jump. After the visitor's button is
  let go it lingers the same way, `L` starting at the button's weight at the release, `p * s(e_p / arrive)`: a press let go
  before the closed picture had begun to arrive lingers not at all. While the button is held there is no
  linger, nor at intensity 0, nor while the camera warms up. The next blink ends a linger: its lids close over it. A saved
  video lingers after its blinks as the page does. The figures in the drafts are guessed: 1.5 seconds for psilocybin and LSD,
  1 for DMT, none for ketamine and the deliriant draft. A viewer of a replication asked for the closed-eye pattern to melt
  into the landscape for a couple of seconds on opening (`docs/research/outside-searches/gemini-chat.md`); that is one
  comment, and request 048 (`docs/exchange/048-other-makers-beside-the-drafts.request.md`) asks the second model to time it in two works.
- **The closed sound** (AU-28). `sound` is worked on what the profile's own `sound` list gives, before the loudness guard, or on
  the input where that list is left out or off. The two are mixed by one weight and the guard then holds the whole, once. In a
  blink the weight is the closed picture's own: `closed * s(e / arrive)` while the eyes are shut, and as they open the larger of
  the lids' closedness and the linger, times what it was as they began to open. It comes from the same `blinks`, seed and
  version, so the sound goes and comes with the picture, in a saved video too. Only the blinks and half a second before each are
  worked. Entry `i` is seeded by `versionSeed(version, i, 'closed ' + name)`, reads its curves at the clip's own seconds, and is
  handed the input as its `source`, as an open one is. At intensity 0 the result is the input. The Python render ignores the list,
  as it ignores the rest of `closed`. The five drafts have one each, and every figure is guessed: nobody has listened.
- A clip's first blink is at the end of its shut at 0 seconds (`blinks`), so a clip of a profile with blinks and a `closed`
  list opens on the closed picture. A still picture is open (`blinks` draws no blink on a still), so it shows the open picture.
- **The visitor's button**, "Close your eyes" or the `E` key, in live play only (`docs/page/closed-eyes.md`, "Closed eyes"). A saved
  video and a rating clip draw only the profile's own spells.
- An effect of `effects` that keeps memory between frames keeps it over a video, but not over a still picture: the page draws
  a still with a new session each time.
- The words `closed: must be an object with "effects", and optionally "sound", "light", "arrive" and "linger"`, `closed: unknown key 'NAME'`, `closed: missing key 'effects'`, `closed.effects: must be a list`,
  `closed.effects[N] ...` (as for `effects`), `closed.sound: must be a list`, `closed.sound[N] ...` (as for `sound`),
  `closed.sound[N] (EFFECT).PARAMETER.spread: the versions do not reach this list, so a spread here does nothing`, `closed.light: must be a number from 0 to 0.25, or a curve of such numbers over
  intensity`, `closed.light: a grey runs from 0 to 0.25`, `closed.arrive: must be a number of seconds from 0 to 5` and
  `closed.linger: must be a number of seconds from 0 to 5`. The page refuses the same in the same words.

Standing: built to the eyes-closed clips of reference videos 6 and 7 (geometry drawn from nothing, fixed to the screen) and the
blinks of video 5 into a closed-eye collage and back (`docs/REFERENCES.md`, `docs/exchange/004-deliriant-compilation.reply.md`):
described. Since 2026-12-06 each of the page's five drafts has a `closed` list and a `blinks` effect, last in its list, that
shuts the view for a few seconds now and then from part-way up the slider (`closed` 0 below that, so nothing blinks low
down). The lists are guessed from a second model's descriptions of eyes-closed clips
(`docs/exchange/041-what-is-behind-closed-eyes.reply.md`, `docs/REFERENCES.md`, "Behind closed eyes"), and nobody has rated
them. Since FX-91 the deliriant draft's list draws a waking dream
(`internal-hallucination`), and that draft and the ketamine draft open on their scene: `first` of their `blinks` puts the first
blink at about 6 and 5 seconds. Since DR-23 (2026-12-26) the LSD and psilocybin drafts do too, with `first` at about 12 seconds, so that a
course shows its scene first and its closed-eye pattern by second 18. A clip of the DMT draft at a steady intensity opens on the closed
picture, as said above.

## Versions: spreads and choices

Built in PF-02. Two keys let a profile differ from one version of the page to the next within bounds it sets (`docs/page/versions.md`,
"Versions"). Every figure a draft puts in them is a guess.

The DMT draft has one choice, its way into the top (2026-12-07; shares 0.3, 0.35 and 0.35, guessed): `tunnel` (the draft as
written), `a light opens` (no tunnel: the rimmed disc opens in the middle of the flat scene) and `the whole view opens` (no
tunnel, and `iris` 1: the space takes the whole frame at once from about 0.62).

The ketamine draft has two choices. The first is `place` (FX-96, FX-104, 2026-12-25; shares 0.33, 0.34 and 0.33, guessed): `hall` (the draft
as written, with `receding`), `lights` (no hall, no slices and no `stepped-copies`: the scene stays where it is, doubles and sinks
into black but for its lights, drawn by `hanging-lights`, with `under` and `falls` at 1 for a picture with a large sky (DR-21); the eyes first shut at 12 seconds and not at 5, so that the lights are
seen first) and `adrift` (no hall: the scene hangs in an endless dark, drawn by `adrift`). The spread of `receding`'s `distance`
acts in the hall only. The second is `vault` (FX-110, 2026-12-26; shares 0.33, 0.33 and 0.34, guessed), which shows where `place` is
`hall`: `arches` (the draft as written, a rounded vault with rows of columns), `bore` (a bare round tunnel) and `beams` (a flat
ceiling on shallow columns, sliding by at under half the pace).

The psilocybin draft has one choice, `the ridges` (FX-106, 2026-12-25; shares 0.34, 0.33 and 0.33, guessed): the width of a ridge
on surfaces is `fine` (the draft as written, 0.024 of the height), `middling` (0.029, with a spread of 0.05) or `broad` (0.036).

Each of the five drafts has spreads (guessed; as the drafts are since 2026-12-23): 8 to 10 figures a draft, each of a parameter whose curve is 0 at
intensity 0 or of an effect whose strength is 0 there, so that intensity 0 stays the input in every version. A spread is held
under the top of its parameter's range, so that it scales the figure both ways.

| Draft | Pictures (`effects`) | Sound |
| --- | --- | --- |
| psilocybin | tracers `opacity` 0.2; surface-relief `amount` 0.1; drifting `amount` 0.25 and `size` 0.2; stepped-copies `reach` 0.2; symmetrical-texture-repetition `solidity` 0.2; brightness-alteration `stops` 0.2; blinks `first` 0.15 | auditory-distortion `mix` 0.2; tinnitus `drone` 0.25 |
| LSD | tracers `opacity` 0.2; surface-relief `amount` 0.2; drifting `amount` 0.25 and `size` 0.2; chromatic-aberration `spread` 0.2; symmetrical-texture-repetition `solidity` 0.2; blinks `first` 0.15 | auditory-distortion `mix` 0.2; orbit `orbit` 0.25 |
| DMT | surface-relief `amount` 0.15; drifting `amount` 0.25; climbing-figures `amount` 0.15 and `size` 0.25; colour-cells `cover` 0.15 and `size` 0.25; magnification `zoom` 0.25; tracers `opacity` 0.2; chromatic-aberration `spread` 0.2; geometry `turn` 0.25 and `glow` 0.15; tunnel `speed` 0.2 | pulse `pulse` 0.2; tinnitus `whine` 0.1; orbit `orbit` 0.3 |
| ketamine | perspective-distortion `stretch` 0.15; scenery-slicing `shift` 0.2; tracers `opacity` 0.2; stepped-copies `reach` 0.25; visual-haze `density` 0.2; receding `distance` 0.15; frame-rate-suppression `hold` 0.25; blinks `first` 0.15 | auditory-distortion `mix` 0.2; pulse `pulse` 0.3 |
| Deliriants | visual-haze `density` 0.2; long-shadows `amount` 0.15; apparitions `cross` 0.4, `stir` 0.3 and `scuttle` 0.3; dark-edge `reach` 0.1; blinks `first` 0.15 | auditory-hallucination `amount` 0.25; knocks `every` 0.3; heartbeat `amount` 0.2 and `rate` 0.07 |

**A spread.** A parameter written as an object may hold `spread`, a number above 0 and at most 0.5:

```json
"amount": { "curve": [[0, 0], [1, 0.6]], "spread": 0.25 }
```

In a version other than the first, every value of the parameter's curve is multiplied by one factor `1 + spread * u`, with `u`
from -1 up to 1 chosen once for that version, that entry and that parameter, and the result is held to the parameter's range.
Only the curve is scaled: `waves` and `hears` stay as written. A curve that is 0 at intensity 0 is still 0 there, so intensity 0
is still the input unchanged. A spread may be written in `effects`, in `sound` and in `closed.effects`, and not in `closed.sound`.

**Choices.** A profile may hold `choices`, a list of 1 to 8 choices. Each has a `name` (a string that is not empty, unique in
the profile) and `options`, a list of 2 to 8. An option has a `name` (unique in its choice), a `share` (a number above 0) and
optionally a `set`. The shares of a choice sum to 1, within 1e-6. Each version takes one option of each choice, by its share.

```json
"choices": [
  { "name": "way in", "options": [
    { "name": "tunnel", "share": 0.4 },
    { "name": "cells close over", "share": 0.6,
      "set": [{ "effect": "tunnel", "param": "bend", "value": [[0, 0]] }] }
  ] }
]
```

| Key of a `set` entry | What it is |
| --- | --- |
| `list` | `effects` (left out), `sound`, or `closed` (only in a profile with `closed`) |
| `effect` | An entry of that list, the first of that name |
| `param` | A parameter of that effect |
| `value` | Anything that parameter may be written as: a curve, or an object with `curve` and the rest, `spread` included. It replaces the parameter's whole value |

- The first option has no `set`: it is the profile as written.
- An option cannot add, remove or move an entry, since each effect's seed depends on its place in its list.
- One `set` may not name a list, effect and parameter twice, and two choices may not set the same one.
- Each option is checked as a profile is, with its `set` written in. A fault found there is reported with
  `choices[k].options[j]: ` before the usual words, unless the profile as written has it too.
- The order of the stages along the slider is to be the same under every version. The loaders do not check that a `set` keeps
  it: whoever writes a draft's choices does.

**The first version** takes the first option of every choice and the factor 1 for every spread. It is the profile as written,
so a profile without these keys draws what it drew before them, to the last pixel and sample.

**Where the chance comes from.** From `versionSeed` (`web/lib/seed.js`) alone, so a version is had again by its number:

- a choice at place `k`: `versionSeed(version, k, 'choice ' + name)` over `2**31`, walked along the options' shares in order;
  the last option takes what is left;
- a spread on the entry at place `i` of its list: `u = 2 * versionSeed(version, i, 'spread ' + list + ' ' + effect + ' ' + param) / 2**31 - 1`,
  `list` being `effects`, `sound` or `closed`.

Choices are settled first and spreads after, so an option's value may carry a spread of its own. `versionedWith(data, version,
...)` in `web/lib/profile.js` gives the version as raw data with no `choices` and no `spread` left, with the option each choice
took and the factor of each spread.

**In the page.** A moved slider holds its parameter at the slider's value in every version: neither a spread nor a `set`
touches it. "Keep settings" keeps the version on show: the file it writes has no `choices` and no `spread`, and draws the same
in every version but for the effects' own seeds. "What am I seeing" names the options of the version on show for a profile
with choices (`This version: way in: tunnel`). A choice that changes nothing in that version is left out (FX-110): one where every
effect that any of its options sets is off at every level, as the ketamine draft's `vault` is where there is no hall.

**In the Python.** The Python has no versions. Its loader checks `spread` and `choices` and refuses what the page refuses, in
the same words, and the render draws the first version. Where a `set` names a page prototype, whose parameters only the page
knows, the Python checks the list and the effect's name only. `sensorium check` says one line more for a profile that holds
either key: `versions: N choices, M spreads (the Python draws the first version)`, a spread counted wherever it is written.

## Sound

A profile may have one more key, `sound`: a list of entries of exactly the shape of the entries of `effects`,
applied to the clip's sound in the order listed. The `effect` of an entry is looked up among the sound effects
only (`sensorium/sound/`), whose names are the Effect Index's auditory entries or plain names marked as having
none. A picture effect's name in `sound`, or a sound effect's name in `effects`, is refused.

```json
"sound": [
  {
    "effect": "auditory-suppression",
    "standing": "guessed",
    "source": "docs/REFERENCES.md, the ketamine state's sound, as a second model described it.",
    "params": {"muffling": [[0, 0], [1, 0.8]]}
  }
]
```

Eleven sound effects are built (`docs/SOUND.md`), and each of the page's five drafts has a `sound` list. The entry above
is `tests/profiles/muffled.json`, which holds one.

- `sound` may be left out, and then the profile does nothing to sound. Every file written before it loads and
  means what it did. The format stays `1`.
- `params` takes everything it takes under `effects`: a curve, or an object of a curve and waves, with the same
  checks and the same messages, except that a message that ends "leaves the picture unchanged" ends "leaves the
  sound unchanged" for an entry of `sound`. A place is named as `sound[0]` where `effects` says `effects[0]`.
- A strength parameter's curve starts at its default, and its waves' depths at 0. That is what makes intensity 0
  the input's sound unchanged: `render_sound` then gives back the very array it was handed and does not run the
  guard.
- Waves, the rise and steady parameters work as they do for the picture. A sound effect is handed one value of
  each parameter for each sample. The values are worked out every 0.01 seconds, with the formulas of the picture
  render, and run in straight lines between those points (standing of the 0.01: guessed).
- The loader lists the problems of both lists in one message, `effects` first.

### The guard on sound

Changed sound is held to the input's own loudest moment, which `render_sound` measures before the first effect
runs. Each effect is handed views of the sound and of its values that cannot be written into, so an effect that
tries to write into its input is refused by name, and an effect's result must be a float64 array of the input's
shape. After the last sound effect, `render_sound` runs the
loudness guard (`sensorium/sound/guard.py`) on the result: no window of 0.4 seconds of all channels together, no
window of 0.4 seconds of the loudest single channel and no single sample may be louder than the input's own
loudest, or than a fixed quiet level where the input is quieter. Anything over is turned down with a gain that
eases in and out over 5 milliseconds, as a limiter does, and a sample that is not a number is made silent. The
constants are `RELATIVE` 1.0 (decided on 2026-12-02, the owner may loosen it), `QUIET_LEVEL` at 30 dB under full
scale and `QUIET_PEAK` at 20 dB under full scale (both guessed) and `FULL` 1.0 (by definition). Nothing in a profile and no argument of
`render_sound` switches the guard off, and a profile key `guard` is refused as unknown. The guard does not
recognise a held high tone as any different from other sound (not built yet).

### Sound in files and on the command line

`sensorium render` changes the sound of a video where the profile's `sound` list changes it at this intensity. The
sound is decoded once (`io.read_sound`), cut to the picture, run through `render_sound` (so through the guard) and
written from samples (`io.write_video(..., sound_samples=...)`). Nothing is decoded where the profile changes
nothing, at intensity 0 included: the sound is then copied packet for packet as before. No option of the command line
switches the guard off, and `sensorium render` prints the guard's turn-down whenever either of its gains is below 1.

| Type | Changed sound is written as | Loses anything |
|---|---|---|
| `.mkv` | FLAC, 24 bits, the samples as they are | No: read back exactly, measured once |
| `.mp4`, `.mov` | AAC, 192 kb/s, the samples 0.25 dB down | Yes |
| `.webm` | Opus, 128 kb/s, the samples 0.25 dB down, and the rate becomes 48000 | Yes |

The 0.25 dB (`io.LOSSY_MARGIN`, standing: measured once, on one machine with one `ffmpeg`) is there because AAC and
Opus do not read back exactly: without it the loudest 0.4 seconds came back up to 0.107 dB over from AAC and
0.038 dB over from Opus, and with it at least 0.164 dB under. A sample of 1.0 is written as 8388607 of 24 bits and
reads back as 8388607 / 8388608. Where the output has no room for the changed sound it is dropped with a reason,
as an unchanged sound is: `--no-sound`, a changed `--fps` and a folder of frames as output.

`sensorium loudness FILE --against INPUT` measures every sound stream of a written file against the video it was made from, with the
guard's own measures (the input cut to the file's picture, at the input's own rate), and ends with status 1 if any stream is louder than the input's caps, or 2 for a stream of more than two channels. A file in AAC or Opus
can decode to a largest sample above the one it was written with (measured once: up to 5.0 times as large, which a
player cuts off at full scale), and the level holds there only through the margin. `sensorium render` says so on the line it prints for those types (and `render --help` says it): the level over
0.4 seconds is held there and the largest single sample is not, while `.mkv` holds both. The first files a person hears
should be `.mkv`, or be measured as written with `sensorium loudness`. `sensorium effects --sound` lists the sound
effects, and `sensorium check` counts a profile's sound entries.

Limits, none lifted yet: a sound of more than two channels, and a picture longer than 360 seconds
(`MAX_SOUND_SECONDS`, because the sound is held in memory whole), end `sensorium render` with status 2 when the
profile changes sound.

## What the format does not do yet

None of these is built yet.

- Changed sound is written to a file
  for `.mp4`, `.mov`, `.mkv` and `.webm` and is not built yet for a folder of frames, for a changed `--fps`, for more
  than two channels, for a picture longer than 360 seconds, for a silent video that is to be given sound, or with
  an encoder's lead-in allowed for in a stream that starts late.
- The page reads a profile's `sound` list and ignores it: it draws no sound, and it refuses only a `sound` that is
  not a list (`sound must be a list`), not what is in one.
- The page reads waves and does not do a rise yet (`docs/page/timing.md`, "Waves and time"). Its copy of the profile loader
  makes the Python's checks, and a video's frame is drawn with the values at the frame's own time. The page has no
  rise, so a steady parameter is read at the intensity there, as it is here when there is no rise.
- A profile cannot make one effect's strength depend on another's.
- There is no way to mark a single figure inside an entry with a standing of its own. The standing covers the
  entry.
